"""Assistant Cloud run leases held by the server that runs the agent.

A durable run lives in the server process, not in a browser tab. With
`DurableAGUI(cloud=AssistantCloudRuns(...))` the server opens the Cloud
thread's run lease for each run, heartbeats it, stores the reply under it
while the run streams and ends it when the run settles. No tab owns the run:
every tab reads the reply from Cloud or follows the run's stream.

The browser stores the user's message, as it does without a durable server.
The run answers the last message of its input, which Cloud knows by the
message's id as its `external_id`.
"""

from __future__ import annotations

import asyncio
import concurrent.futures
import hashlib
import inspect
import json
import logging
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import AsyncIterator, Awaitable, Callable, Mapping
from dataclasses import dataclass
from typing import Any

from ag_ui.core import RunAgentInput

from assistant_stream.ag_ui_messages import AgUiMessageFolder, RunEndReason
from assistant_stream.pydantic_ai.cloud_report import create_run_report
from starlette.requests import Request

logger = logging.getLogger(__name__)

DEFAULT_CLOUD_BASE_URL = "https://backend.assistant-api.com"
DEFAULT_CHECKPOINT_INTERVAL = 5.0
DEFAULT_OPEN_TIMEOUT = 10.0
DEFAULT_SETTLE_TIMEOUT = 5.0
# As long as Cloud keeps a silent lease: past it Cloud refuses the write anyway.
DEFAULT_RETRY_FOR = 6 * 60 * 60.0
_MAX_RETRY_DELAY = 30.0
DEFAULT_HEARTBEAT_INTERVAL = 20.0
_OPEN_RETRY_INTERVAL = 0.25
_OPEN_GRACE_AFTER_END = 2.0
_MAX_EXTERNAL_ID = 255
_REQUEST_TIMEOUT = 10.0
_USER_AGENT = "assistant-stream-python"
_SEND_WORKERS = 16

_send_pool: concurrent.futures.ThreadPoolExecutor | None = None
# Runs that settle after their `finish` stopped waiting, kept so they are not collected.
_settling: set[asyncio.Task[None]] = set()



@dataclass(frozen=True)
class CloudUser:
    """The Assistant Cloud end user and workspace a run's thread belongs to."""

    user_id: str
    workspace_id: str


CloudUserResolver = Callable[[Request], "CloudUser | None | Awaitable[CloudUser | None]"]
"""Returns who a request's run writes to Cloud as, or None to store nothing."""
CloudSend = Callable[
    [str, str, Mapping[str, str], Any], Awaitable["tuple[int, Any]"]
]
"""Sends one Cloud request (method, URL, headers, JSON body or None) and
returns the status and the decoded JSON body, or the text when it is not
JSON."""
CloudHeadersResolver = Callable[
    [Request], "Mapping[str, str] | None | Awaitable[Mapping[str, str] | None]"
]
"""Returns the headers that authenticate a request's Cloud calls, or None to
store nothing."""


class _CloudError(Exception):
    def __init__(self, status: int, error: str) -> None:
        super().__init__(f"Assistant Cloud answered {status}: {error}")
        self.status = status
        self.error = error


def _send_blocking(
    method: str, url: str, headers: Mapping[str, str], body: Any
) -> tuple[int, Any]:
    request = urllib.request.Request(
        url,
        method=method,
        headers={"User-Agent": _USER_AGENT, **headers},
        data=None if body is None else json.dumps(body).encode(),
    )
    if body is not None:
        request.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(request, timeout=_REQUEST_TIMEOUT) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    text = raw.decode("utf-8", "replace")
    try:
        return status, json.loads(text)
    except ValueError:
        return status, text


async def _send(
    method: str, url: str, headers: Mapping[str, str], body: Any
) -> tuple[int, Any]:
    # The standard library keeps the package free of an HTTP dependency; a run makes a request every few seconds at most.
    # A pool of its own: a slow Cloud must never take the default pool's threads, which the thread store uses.
    global _send_pool
    if _send_pool is None:
        _send_pool = concurrent.futures.ThreadPoolExecutor(
            max_workers=_SEND_WORKERS, thread_name_prefix="assistant-cloud"
        )
    return await asyncio.get_running_loop().run_in_executor(
        _send_pool, _send_blocking, method, url, headers, body
    )


def _parent_reference(message_id: str) -> dict[str, str]:
    """How a write names the message with this client id. A message loaded
    from Cloud has its Cloud id; any other was stored under its own id as
    `external_id`.
    """
    key = "parent_id" if message_id.startswith("msg_") else "parent_external_id"
    return {key: message_id}


def _external_id(value: str) -> str:
    if 1 <= len(value) <= _MAX_EXTERNAL_ID:
        return value
    return hashlib.sha256(value.encode()).hexdigest()


class AssistantCloudRuns:
    """Holds Assistant Cloud run leases for a `DurableAGUI` server's runs.

    Args:
        api_key: A project API key. Server-side only.
        user: Returns the `CloudUser` (end user and workspace) of a request,
            or None to store nothing for it (sync or async). Take both from
            your own authentication, never from the request body. They must
            be the user and workspace the browser reads the thread as.
        headers: Instead of `api_key` and `user`: returns the headers that
            authenticate a request's Cloud calls, or None to store nothing.
            The credentials must outlive the run.
        base_url: The Cloud API, without `/v1`. The hosted API by default.
        send: Sends one Cloud request, in place of the standard library's
            HTTP client: an async function of the method, URL, headers and
            JSON body that returns the status and the decoded body.
        checkpoint_interval: Seconds between writes of a reply that changed.
        open_timeout: How long to wait for the browser to store the thread
            and the message a run answers. A run whose message never shows
            up stores nothing in Cloud.
        settle_timeout: How long the end of a run waits for Cloud to store
            the settled reply and end the lease. Past it the run finishes
            for its clients, and Cloud is written in the background.
        retry_for: How long after a run ends its settled reply and the end
            of its lease are retried while Cloud fails.

    The Cloud thread is the one whose `external_id` is the AG-UI thread id.
    Needs Assistant Cloud v0.2.12 or newer. A Cloud failure is logged and
    never fails the run.
    """

    def __init__(
        self,
        *,
        api_key: str | None = None,
        user: CloudUserResolver | None = None,
        headers: CloudHeadersResolver | None = None,
        base_url: str = DEFAULT_CLOUD_BASE_URL,
        send: CloudSend | None = None,
        checkpoint_interval: float = DEFAULT_CHECKPOINT_INTERVAL,
        open_timeout: float = DEFAULT_OPEN_TIMEOUT,
        settle_timeout: float = DEFAULT_SETTLE_TIMEOUT,
        retry_for: float = DEFAULT_RETRY_FOR,
    ) -> None:
        if headers is None and (api_key is None or user is None):
            raise ValueError("pass api_key and user, or headers")
        if headers is not None and (api_key is not None or user is not None):
            raise ValueError("pass api_key and user, or headers, not both")
        if checkpoint_interval <= 0 or min(open_timeout, settle_timeout, retry_for) < 0:
            raise ValueError(
                "checkpoint_interval, open_timeout, settle_timeout and retry_for "
                "must be positive"
            )
        self._api_key = api_key
        self._user = user
        self._headers = headers
        self._base_url = base_url.rstrip("/") + "/v1"
        self._send = send or _send
        self._checkpoint_interval = checkpoint_interval
        self._open_timeout = open_timeout
        self._settle_timeout = settle_timeout
        self._retry_for = retry_for

    async def _request_headers(self, request: Request) -> dict[str, str] | None:
        if self._headers is not None:
            headers = self._headers(request)
            if inspect.isawaitable(headers):
                headers = await headers
            return None if headers is None else dict(headers)
        assert self._user is not None
        user = self._user(request)
        if inspect.isawaitable(user):
            user = await user
        if user is None:
            return None
        return {
            "Authorization": f"Bearer {self._api_key}",
            "Aui-User-Id": user.user_id,
            "Aui-Workspace-Id": user.workspace_id,
        }

    async def begin(
        self,
        request: Request,
        run_input: RunAgentInput,
        *,
        is_current: Callable[[], Awaitable[bool]] | None = None,
    ) -> CloudRun | None:
        """The Cloud side of one run, or None when the run stores nothing:
        the request has no Cloud identity, or its input holds no message
        Cloud can know by id. `is_current` tells whether the run is still
        its thread's newest; a run that is not opens no lease.
        """
        headers = await self._request_headers(request)
        if headers is None:
            return None
        # The reply's parent is the last user or assistant message of the input: tool results that follow belong to that assistant message.
        parent_id = next(
            (
                getattr(message, "id", None)
                for message in reversed(run_input.messages or [])
                if getattr(message, "role", None) in ("user", "assistant")
            ),
            None,
        )
        user_message_reference = next(
            (
                getattr(message, "id", None)
                for message in reversed(run_input.messages or [])
                if getattr(message, "role", None) == "user"
            ),
            None,
        )
        if not parent_id or len(parent_id) > _MAX_EXTERNAL_ID:
            return None
        cloud_run = CloudRun(
            self,
            headers,
            thread_external_id=run_input.thread_id,
            parent=_parent_reference(parent_id),
            run_id=run_input.run_id,
            is_current=is_current,
        )
        cloud_run._set_user_message_reference(user_message_reference)
        return cloud_run

    async def _call(
        self,
        headers: Mapping[str, str],
        method: str,
        path: str,
        *,
        body: Any = None,
        params: Mapping[str, str] | None = None,
    ) -> dict[str, Any]:
        url = self._base_url + path
        if params:
            url += "?" + urllib.parse.urlencode(params)
        if body is None and method == "POST":
            body = {}
        status, data = await self._send(method, url, headers, body)
        if status >= 400:
            error = (
                data.get("error") or data.get("message")
                if isinstance(data, dict)
                else data
            )
            raise _CloudError(status, str(error))
        return data if isinstance(data, dict) else {}


class CloudRun:
    """One run's Cloud lease and reply. `follow` folds the run's events;
    `finish` stores the settled reply and ends the lease. Every Cloud call
    happens in one background task, in order.
    """

    def __init__(
        self,
        cloud: AssistantCloudRuns,
        headers: Mapping[str, str],
        *,
        thread_external_id: str,
        parent: Mapping[str, str],
        run_id: str,
        is_current: Callable[[], Awaitable[bool]] | None = None,
    ) -> None:
        self._cloud = cloud
        self._headers = headers
        self._thread_external_id = thread_external_id
        self._parent = dict(parent)
        self._run_id = run_id
        self._is_current = is_current
        self._reply = AgUiMessageFolder()
        self._reason: RunEndReason | None = None
        self._wake = asyncio.Event()
        self._task: asyncio.Task[None] | None = None
        self._thread_id: str | None = None
        self._lease_id: str | None = None
        self._message_id: str | None = None
        self._user_message_reference: str | None = None
        self._user_message_id: str | None = None
        self._set_user_message_reference(next(iter(self._parent.values()), None))
        self._heartbeat_interval = DEFAULT_HEARTBEAT_INTERVAL
        self._written_version = -1
        self._signalled = False
        self._finished_at: float | None = None
        self._started_at: float | None = None
        self._first_token_ms: int | None = None
        self._result: Any = None
        self._last_contact = 0.0
        self._last_write = 0.0

    def start(self) -> None:
        """Opens the lease in the background; the run does not wait for it."""
        if self._task is None:
            self._task = asyncio.create_task(self._work())

    async def follow(self, events: AsyncIterator[Any]) -> AsyncIterator[Any]:
        """Passes the run's events through, folding each into the reply."""
        if self._started_at is None:
            self._started_at = time.monotonic()
        async for event in events:
            if self._first_token_ms is None and _has_generated_content(event):
                self._first_token_ms = round(
                    (time.monotonic() - self._started_at) * 1000
                )
            try:
                self._reply.add(event)
            except Exception:
                logger.warning("could not fold an event into the reply", exc_info=True)
            if not self._signalled and self._reply.message_id is not None:
                # The first content is stored at once, so the reply's row exists early.
                self._signalled = True
                self._wake.set()
            yield event

    def _set_user_message_reference(self, reference: str | None) -> None:
        self._user_message_reference = reference
        self._user_message_id = (
            reference if reference and reference.startswith("msg_") else None
        )

    def _set_report_result(self, result: Any) -> None:
        self._result = result

    async def finish(self, reason: RunEndReason) -> None:
        """Stores the settled reply and ends the lease. Returns once Cloud
        has both, the attempt failed, or `settle_timeout` passed; the write
        then goes on in the background.
        """
        if self._reason is not None:
            return
        self._reason = "error" if self._reply.error and reason == "done" else reason
        self._finished_at = time.monotonic()
        self._wake.set()
        task = self._task
        if task is None:
            return
        try:
            await asyncio.wait_for(
                asyncio.shield(task), timeout=self._cloud._settle_timeout
            )
        except asyncio.TimeoutError:
            if not task.done():
                _settling.add(task)
                task.add_done_callback(_settling.discard)
            logger.warning(
                "Assistant Cloud is slow; the run's reply is stored in the background"
            )
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.warning("Assistant Cloud run did not settle", exc_info=True)

    async def _call(self, method: str, path: str, **kwargs: Any) -> dict[str, Any]:
        data = await self._cloud._call(self._headers, method, path, **kwargs)
        self._last_contact = time.monotonic()
        return data

    def _follow_interval(self, answer: Any) -> None:
        """Beats on the interval Cloud last asked for."""
        interval = answer.get("heartbeat_interval_ms") if isinstance(answer, dict) else None
        if isinstance(interval, (int, float)) and interval > 0:
            self._heartbeat_interval = interval / 1000

    async def _open(self) -> bool:
        """Finds the thread and opens its lease, waiting for the browser to
        store the thread and the message the run answers.
        """
        started = time.monotonic()
        delay = _OPEN_RETRY_INTERVAL
        while True:
            # Missing: the browser has not stored the thread or the message yet.
            missing = True
            try:
                if self._thread_id is None:
                    listed = await self._call(
                        "GET",
                        "/threads",
                        params={"external_id": self._thread_external_id, "limit": "1"},
                    )
                    threads = listed.get("threads") or []
                    if threads:
                        self._thread_id = str(threads[0]["id"])
                if self._thread_id is not None:
                    # Cloud lets the newest open win, so a late open would end the lease of the run that replaced this one.
                    if self._is_current is not None and not await self._is_current():
                        logger.info("run %s is no longer current", self._run_id)
                        return False
                    opened = await self._call(
                        "POST", f"/threads/{self._thread_id}/runs", body=self._parent
                    )
                    self._lease_id = str(opened["lease_id"])
                    self._follow_interval(opened)
                    await self._resolve_user_message_id()
                    return True
            except Exception as error:
                status = error.status if isinstance(error, _CloudError) else None
                if status in (401, 403, 404):
                    raise
                if status != 400:
                    # Cloud is failing: it is tried again for as long as the reply could still be stored.
                    missing = False
                    logger.warning("could not open the Assistant Cloud run: %s", error)
            now = time.monotonic()
            ended = self._finished_at
            if missing:
                # A run that already ended waits a little longer for its message, then gives up.
                if now >= started + self._cloud._open_timeout or (
                    ended is not None and now >= ended + _OPEN_GRACE_AFTER_END
                ):
                    break
                delay = _OPEN_RETRY_INTERVAL
            else:
                if ended is not None and now >= ended + self._cloud._retry_for:
                    logger.warning(
                        "gave up opening the Assistant Cloud run; "
                        "the run's reply is not stored there"
                    )
                    return False
                delay = min(delay * 2, _MAX_RETRY_DELAY)
            await asyncio.sleep(delay)
        logger.warning(
            "Assistant Cloud has no thread %r with message %r; "
            "the run's reply is not stored there",
            self._thread_external_id,
            next(iter(self._parent.values())),
        )
        return False

    async def _resolve_user_message_id(self) -> None:
        reference = self._user_message_reference
        if self._user_message_id is not None or not reference:
            return
        after: str | None = None
        seen: set[str] = set()
        while True:
            params = {"limit": "200"}
            if after is not None:
                params["after"] = after
            try:
                listed = await self._call(
                    "GET",
                    f"/threads/{self._thread_id}/messages",
                    params=params,
                )
            except Exception:
                logger.warning(
                    "could not read the Assistant Cloud run parent", exc_info=True
                )
                return
            if after is None and self._parent.get("parent_external_id") == reference:
                run = listed.get("run")
                parent_id = run.get("parent_id") if isinstance(run, dict) else None
                if isinstance(parent_id, str) and parent_id.startswith("msg_"):
                    self._user_message_id = parent_id
                    return

            messages = listed.get("messages")
            messages = messages if isinstance(messages, list) else []
            for message in messages:
                if not isinstance(message, dict):
                    continue
                external_id = message.get("external_id")
                message_id = message.get("id")
                if external_id == reference and isinstance(message_id, str):
                    self._user_message_id = message_id
                    return

            has_more = listed.get("has_more")
            if has_more is False or (has_more is None and len(messages) < 200):
                return
            last_id = messages[-1].get("id") if messages else None
            next_cursor = listed.get("next_cursor") or last_id
            if not isinstance(next_cursor, str) or next_cursor in seen:
                return
            seen.add(next_cursor)
            after = next_cursor

    async def _write(self) -> None:
        version = self._reply.version
        content = self._reply.message(self._reason)
        if self._message_id is None:
            stored = await self._call(
                "POST",
                f"/threads/{self._thread_id}/messages",
                body={
                    "parent_id": None,
                    **self._parent,
                    # The id the run gave its first message: a tab that stores the reply uses the same, so Cloud keeps one row.
                    "external_id": _external_id(
                        self._reply.message_id or self._run_id
                    ),
                    "format": "aui/v0",
                    "content": content,
                    "lease_id": self._lease_id,
                },
            )
            self._message_id = str(stored["message_id"])
        else:
            await self._call(
                "PUT",
                f"/threads/{self._thread_id}/messages/{self._message_id}",
                body={"content": content, "lease_id": self._lease_id},
            )
        self._written_version = version
        self._last_write = time.monotonic()

    async def _pause(self, timeout: float) -> None:
        self._wake.clear()
        if self._reason is not None:
            return
        try:
            await asyncio.wait_for(self._wake.wait(), timeout=max(timeout, 0.01))
        except asyncio.TimeoutError:
            pass

    async def _work(self) -> None:
        try:
            if not await self._open():
                return
        except Exception:
            logger.warning("could not open the Assistant Cloud run", exc_info=True)
            return
        checkpoint = self._cloud._checkpoint_interval
        failures = 0
        while self._reason is None:
            now = time.monotonic()
            first = self._written_version == -1
            # The first write waits for the id the reply is stored under.
            dirty = (
                self._reply.version != self._written_version
                and self._reply.message_id is not None
            )
            write_at = (
                None if not dirty else now if first else self._last_write + checkpoint
            )
            beat_at = self._last_contact + self._heartbeat_interval
            if (write_at is None or write_at > now) and beat_at > now:
                # A reply with nothing new to store is looked at again at the next checkpoint.
                await self._pause(min(write_at or now + checkpoint, beat_at) - now)
                continue
            try:
                if write_at is not None and write_at <= now:
                    await self._write()
                else:
                    beat = await self._call(
                        "POST",
                        f"/threads/{self._thread_id}/runs/{self._lease_id}/heartbeat",
                    )
                    self._follow_interval(beat)
                failures = 0
            except Exception as error:
                if isinstance(error, _CloudError) and error.status == 409:
                    # A newer run took the thread's lease, or it was ended: this run writes no more.
                    logger.info("Assistant Cloud run lease is gone: %s", error.error)
                    return
                failures += 1
                logger.warning("Assistant Cloud write failed", exc_info=True)
                # The run goes on; the next write is tried after a pause.
                await self._pause(min(checkpoint, float(failures)))
        await self._settle()

    async def _settle(self) -> None:
        """Stores the settled reply and ends the lease, again while Cloud
        fails: nobody else stores the reply when no tab is open.
        """
        reason: RunEndReason = self._reason or "error"
        deadline = time.monotonic() + self._cloud._retry_for
        delay = 1.0
        stored = self._reply.empty and self._message_id is None
        while True:
            try:
                if not stored:
                    await self._write()
                    stored = True
                await self._call(
                    "POST",
                    f"/threads/{self._thread_id}/runs/{self._lease_id}/end",
                    body={"reason": reason},
                )
                await self._report(reason)
                return
            except Exception as error:
                status = error.status if isinstance(error, _CloudError) else None
                if status == 409:
                    # A newer run took the thread's lease: the reply is no longer this run's to write.
                    return
                logger.warning("could not settle the Assistant Cloud run: %s", error)
                if status in (401, 403, 404):
                    # As in `_open`: waiting does not bring back a key, a permission or a thread.
                    return
            if time.monotonic() + delay > deadline:
                logger.warning("gave up storing the run's reply in Assistant Cloud")
                return
            await asyncio.sleep(delay)
            delay = min(delay * 2, _MAX_RETRY_DELAY)

    async def _report(self, reason: RunEndReason) -> None:
        if self._thread_id is None:
            return
        duration_ms = (
            round((self._finished_at - self._started_at) * 1000)
            if self._finished_at is not None and self._started_at is not None
            else None
        )
        report = create_run_report(
            thread_id=self._thread_id,
            finish_reason=reason,
            result=self._result,
            message_id=self._message_id,
            user_message_id=self._user_message_id,
            duration_ms=duration_ms,
            first_token_ms=self._first_token_ms,
        )
        try:
            await self._call("POST", "/runs", body=report)
        except Exception:
            logger.warning("could not report the Assistant Cloud run", exc_info=True)


def _has_generated_content(event: Any) -> bool:
    kind = (
        event.get("type")
        if isinstance(event, dict)
        else getattr(event, "type", None)
    )
    kind = getattr(kind, "value", kind)
    if not isinstance(kind, str):
        return False
    delta = (
        event.get("delta")
        if isinstance(event, dict)
        else getattr(event, "delta", None)
    )
    return bool(delta) and kind in {
        "TEXT_MESSAGE_CONTENT",
        "REASONING_MESSAGE_CONTENT",
        "TOOL_CALL_ARGS",
    }
