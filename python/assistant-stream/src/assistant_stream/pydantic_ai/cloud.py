"""Assistant Cloud run leases held by the server that runs the agent.

A durable run lives in the server process, not in a browser tab. With
`DurableAGUI(cloud=AssistantCloudRuns(...))` the server opens the Cloud
thread's run lease for each run, heartbeats it, stores the reply under it
while the run streams and ends it when the run settles. No tab owns the run:
every tab reads the reply from Cloud or follows the run's stream. Once the
run settles, the server reports it to Cloud's runs, with its outcome, usage,
model and timings, as a tab reports the runs it owns.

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
from collections import OrderedDict
from collections.abc import AsyncIterator, Awaitable, Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from ag_ui.core import (
    EventType,
    RunAgentInput,
    TextMessageEndEvent,
    TextMessageStartEvent,
)
from pydantic_ai.messages import ModelMessage, ModelResponse

from assistant_stream.ag_ui_messages import AgUiMessageFolder, RunEndReason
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
_MAX_SEQUENCE = (1 << 53) - 1
_REQUEST_TIMEOUT = 10.0
_USER_AGENT = "assistant-stream-python"
_SEND_WORKERS = 16
# How many of a thread's newest messages are looked through for the run's user message.
_USER_MESSAGE_LOOKUP = 50
# As the assistant-ui client judges a quiet run interrupted: until then it may still write its reply.
_STALE_AFTER_MS = 30_000
# How many repaired replies are remembered, so loading their threads again asks Cloud nothing.
_REPAIRED_KEPT = 1024
# The longest error text and the longest time Cloud takes in a run report.
_MAX_RUN_ERROR = 2048
_MAX_RUN_MS = 7 * 24 * 60 * 60 * 1000
_USAGE_KEYS = ("input_tokens", "output_tokens", "reasoning_tokens", "cached_input_tokens")

_send_pool: concurrent.futures.ThreadPoolExecutor | None = None
# Runs whose Cloud work goes on after their `finish` returned, kept so they are not collected.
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


def _valid_sequence(sequence: int | None) -> int | None:
    if sequence is None:
        return None
    if (
        isinstance(sequence, bool)
        or not isinstance(sequence, int)
        or not (1 <= sequence <= _MAX_SEQUENCE)
    ):
        raise ValueError(f"sequence must be an integer between 1 and {_MAX_SEQUENCE}")
    return sequence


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


def _last_reply(
    messages: Sequence[Mapping[str, Any]], run_id: str | None
) -> tuple[str, str, AgUiMessageFolder, list[str]] | None:
    """The transcript's last user message id, the `external_id` of the reply
    that follows it, as `CloudRun` names it, the reply folded, and the ids of
    the assistant messages after the reply's first. `run_id` is the run that
    wrote the transcript.
    """
    start = next(
        (i for i in reversed(range(len(messages))) if messages[i].get("role") == "user"),
        -1,
    )
    parent = messages[start].get("id") if start >= 0 else None
    if not isinstance(parent, str) or len(parent) > _MAX_EXTERNAL_ID:
        return None
    output = messages[start + 1 :]
    reply = AgUiMessageFolder()
    for event in _reply_events(output):
        reply.add(event)
    reply_id = reply.message_id or run_id
    if reply.empty or not reply_id:
        return None
    assistants = [m.get("id") for m in output if m.get("role") == "assistant"]
    later = [id_ for id_ in assistants[1:] if isinstance(id_, str)]
    return parent, _external_id(reply_id), reply, later


def _reply_events(messages: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """A run's stored output, AG-UI messages, as the events that streamed
    it, for `AgUiMessageFolder`. Subagent messages are left out.
    """
    events: list[dict[str, Any]] = []
    interrupts = None
    for message in messages:
        id_, role = message.get("id"), message.get("role")
        if message.get("subagentRunId") or not isinstance(id_, str):
            continue
        content = message.get("content")
        if role in ("assistant", "reasoning") and isinstance(content, str) and content:
            kind = "TEXT_MESSAGE" if role == "assistant" else "REASONING_MESSAGE"
            events += [
                {"type": f"{kind}_START", "messageId": id_, "role": role},
                {"type": f"{kind}_CONTENT", "messageId": id_, "delta": content},
                {"type": f"{kind}_END", "messageId": id_},
            ]
        if role == "reasoning" and message.get("encryptedValue"):
            events.append({
                "type": "REASONING_ENCRYPTED_VALUE",
                "subtype": "message",
                "entityId": id_,
                "encryptedValue": message["encryptedValue"],
            })
        elif role == "assistant":
            for call in message.get("toolCalls") or []:
                function = call.get("function") or {}
                events += [
                    {
                        "type": "TOOL_CALL_START",
                        "toolCallId": call.get("id"),
                        "toolCallName": function.get("name"),
                        "parentMessageId": id_,
                    },
                    {
                        "type": "TOOL_CALL_ARGS",
                        "toolCallId": call.get("id"),
                        "delta": function.get("arguments") or "",
                    },
                    {"type": "TOOL_CALL_END", "toolCallId": call.get("id")},
                ]
            agui = ((message.get("metadata") or {}).get("custom") or {}).get("agui")
            interrupts = (agui or {}).get("interrupts") or interrupts
        elif role == "tool":
            events.append({
                "type": "TOOL_CALL_RESULT",
                "messageId": id_,
                "toolCallId": message.get("toolCallId"),
                "content": content,
                "role": "tool",
            })
    outcome = {"type": "interrupt", "interrupts": interrupts} if interrupts else {}
    events.append({"type": "RUN_FINISHED", "outcome": outcome})
    return events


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
        telemetry: Whether each run whose Cloud thread is found is reported
            to Cloud's runs once it settles, with its outcome, token usage,
            model and timings, for the dashboard and usage. On by default;
            the report is sent once.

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
        telemetry: bool = True,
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
        self._telemetry = telemetry
        # The runs of this process still storing a reply, by thread.
        self._busy: dict[str, set[asyncio.Future[None]]] = {}
        self._repairing: set[tuple[str, str]] = set()
        self._repaired: OrderedDict[tuple[str, str], None] = OrderedDict()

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
        sequence: int | None = None,
    ) -> CloudRun | None:
        """The Cloud side of one run, or None when the run stores nothing:
        the request has no Cloud identity, or its input holds no message
        Cloud can know by id. `is_current` tells whether the run is still
        its thread's newest; a run that is not opens no lease. `sequence`,
        when given, opens the lease conditionally so a late open never
        supersedes a newer run on the thread.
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
        if not parent_id or len(parent_id) > _MAX_EXTERNAL_ID:
            return None
        user_message_id = next(
            (
                getattr(message, "id", None)
                for message in reversed(run_input.messages or [])
                if getattr(message, "role", None) == "user"
            ),
            None,
        )
        return CloudRun(
            self,
            headers,
            thread_external_id=run_input.thread_id,
            parent=_parent_reference(parent_id),
            user_message_id=user_message_id,
            run_id=run_input.run_id,
            is_current=is_current,
            sequence=sequence,
        )

    def _repair_later(
        self,
        request: Request,
        thread_external_id: str,
        messages: Sequence[Mapping[str, Any]],
        run_id: str | None,
        current: Callable[[], Awaitable[bool]],
    ) -> None:
        """Repairs the thread's last reply in the background, once this
        process's runs on the thread stored theirs; see `_repair`. `current`
        tells whether the thread's transcript still holds `messages`.
        """
        found = _last_reply(messages, run_id)
        if found is None:
            return
        parent, external_id, reply, later = found
        key = (thread_external_id, external_id)
        if key in self._repaired or key in self._repairing:
            return
        self._repairing.add(key)
        writers = set(self._busy.get(thread_external_id, ()))

        async def repair() -> None:
            done = False
            try:
                if writers:
                    await asyncio.wait(writers)
                done = await self._repair(
                    request, thread_external_id, parent, external_id, reply, later, current
                )
            except Exception as error:
                # A refusal does not change on the next load, unless the parent is not stored yet.
                done = (
                    isinstance(error, _CloudError)
                    and 400 <= error.status < 500
                    and "Parent message" not in error.error
                )
                logger.warning("could not repair the reply in Assistant Cloud: %s", error)
            finally:
                self._repairing.discard(key)
            if done:
                self._repaired[key] = None
                if len(self._repaired) > _REPAIRED_KEPT:
                    self._repaired.popitem(last=False)

        task = asyncio.create_task(repair())
        _settling.add(task)
        task.add_done_callback(_settling.discard)

    async def _repair(
        self,
        request: Request,
        thread_external_id: str,
        parent: str,
        external_id: str,
        reply: AgUiMessageFolder,
        later: Sequence[str],
        current: Callable[[], Awaitable[bool]],
    ) -> bool:
        """Stores the reply that follows the transcript's last user message
        when Cloud has none of it or only a checkpoint: its run gave up after
        `retry_for`, its server stopped, or a newer run started after it. The
        write names the reply by `external_id`, so a repeat stores nothing
        new. Returns whether the reply needs no further look.
        """
        headers = await self._request_headers(request)
        if headers is None:
            return False
        listed = await self._call(
            headers,
            "GET",
            "/threads",
            params={"external_id": thread_external_id, "limit": "1"},
        )
        threads = listed.get("threads") or []
        if not threads:
            return False
        thread_id = str(threads[0]["id"])
        while True:
            listed = await self._call(
                headers,
                "GET",
                f"/threads/{thread_id}/messages",
                params={"limit": str(_USER_MESSAGE_LOOKUP)},
            )
            rows = {
                row.get("external_id"): row
                for row in listed.get("messages") or []
                if isinstance(row, dict)
            }
            stored = rows.get(external_id)
            content = stored.get("content") if stored is not None else None
            if stored is not None and (
                not isinstance(content, dict)
                or content.get("status") != {"type": "running"}
            ):
                return True
            if any(_external_id(id_) in rows for id_ in later):
                # Later replies stored on their own: the transcript holds more than one run here.
                return True
            run = listed.get("run")
            answers = (rows.get(parent) or {}).get("id", parent)
            if not (
                isinstance(run, dict)
                and run.get("status") == "running"
                and run.get("parent_id") == answers
            ):
                break
            interval = run.get("heartbeat_interval_ms") or DEFAULT_HEARTBEAT_INTERVAL * 1000
            quiet_for = max(_STALE_AFTER_MS, 2.5 * interval) - run.get(
                "last_heartbeat_ms_ago", 0
            )
            if quiet_for <= 0:
                break
            # The reply's run may still be writing it: look again once it would read as interrupted.
            await asyncio.sleep(quiet_for / 1000)
        if not await current():
            # A regenerated or edited run replaced the reply meanwhile.
            return True
        await self._call(
            headers,
            "POST",
            f"/threads/{thread_id}/messages",
            body={
                "parent_id": None,
                **_parent_reference(parent),
                "external_id": external_id,
                "format": "aui/v0",
                "content": reply.message("done"),
            },
        )
        return True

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
    `finish` stores the settled reply, ends the lease and reports the run.
    Every Cloud call happens in one background task, in order.
    """

    def __init__(
        self,
        cloud: AssistantCloudRuns,
        headers: Mapping[str, str],
        *,
        thread_external_id: str,
        parent: Mapping[str, str],
        run_id: str,
        user_message_id: str | None = None,
        is_current: Callable[[], Awaitable[bool]] | None = None,
        sequence: int | None = None,
    ) -> None:
        self._cloud = cloud
        self._headers = headers
        self._thread_external_id = thread_external_id
        self._parent = dict(parent)
        self._user_message_id = user_message_id
        self._run_id = run_id
        self._is_current = is_current
        self._sequence = _valid_sequence(sequence)
        self._reply = AgUiMessageFolder()
        self._reason: RunEndReason | None = None
        self._wake = asyncio.Event()
        self._task: asyncio.Task[None] | None = None
        self._thread_id: str | None = None
        self._lease_id: str | None = None
        self._message_id: str | None = None
        self._heartbeat_interval = DEFAULT_HEARTBEAT_INTERVAL
        self._written_version = -1
        self._signalled = False
        self._finished_at: float | None = None
        self._last_contact = 0.0
        self._last_write = 0.0
        self._finished = asyncio.Event()
        self._stored: asyncio.Future[None] | None = None
        self._messages: list[ModelMessage] = []
        self._trace_id: str | None = None
        self._started_at = 0.0
        self._started_wall = 0.0
        self._first_token_at: float | None = None

    def start(self, *, sequence: int | None = None) -> None:
        """Opens the lease in the background; the run does not wait for it."""
        if sequence is not None:
            self._sequence = _valid_sequence(sequence)
        if self._task is None:
            self._started_at = time.monotonic()
            self._started_wall = time.time()
            self._stored = asyncio.get_running_loop().create_future()
            self._cloud._busy.setdefault(self._thread_external_id, set()).add(
                self._stored
            )
            self._task = asyncio.create_task(self._work())

    async def follow(self, events: AsyncIterator[Any]) -> AsyncIterator[Any]:
        """Passes the run's events through, folding each into the reply. A run
        that fails before it named a message gets an empty one, named by the
        run's id, ahead of its error.
        """
        async for event in events:
            if (
                getattr(event, "type", None) == EventType.RUN_ERROR
                and self._reply.message_id is None
            ):
                # A tab that follows the run stores its failure too: without an id both know, Cloud would keep two replies.
                for named in (
                    TextMessageStartEvent(message_id=self._run_id),
                    TextMessageEndEvent(message_id=self._run_id),
                ):
                    self._reply.add(named)
                    yield named
            try:
                self._reply.add(event)
            except Exception:
                logger.warning("could not fold an event into the reply", exc_info=True)
            if (
                self._first_token_at is None
                and not self._reply.empty
                and not self._reply.error
            ):
                # A part starts with the first content the model streams for it.
                self._first_token_at = time.monotonic()
            if not self._signalled and self._reply.message_id is not None:
                # The first content is stored at once, so the reply's row exists early.
                self._signalled = True
                self._wake.set()
            yield event

    async def finish(
        self,
        reason: RunEndReason,
        messages: Sequence[ModelMessage] = (),
        *,
        trace_id: str | None = None,
    ) -> None:
        """Stores the settled reply and ends the lease, then reports the run
        from `messages`, the ones it added, and `trace_id`, the trace of its
        spans. Returns once Cloud has the reply and the end of the lease, the
        attempt failed, or `settle_timeout` passed; the rest goes on in the
        background.
        """
        if self._reason is not None:
            return
        self._reason = "error" if self._reply.error and reason == "done" else reason
        self._finished_at = time.monotonic()
        self._messages = list(messages)
        self._trace_id = trace_id
        self._finished.set()
        self._wake.set()
        task, stored = self._task, self._stored
        if task is None or stored is None:
            return
        # The task outlives this call, to report the run and to settle past `settle_timeout`.
        _settling.add(task)
        task.add_done_callback(_settling.discard)
        done, _ = await asyncio.wait({stored}, timeout=self._cloud._settle_timeout)
        if not done:
            logger.warning(
                "Assistant Cloud is slow; the run's reply is stored in the background"
            )

    @property
    def _reply_id(self) -> str | None:
        return self._reply.message_id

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
        send_sequence = self._sequence is not None
        while True:
            # Missing: the browser has not stored the thread or the message yet.
            missing = True
            try:
                if self._thread_id is None:
                    await self._find_thread()
                if self._thread_id is not None:
                    # Cloud lets the newest open win when unconditional, so a late open would end the lease of the run that replaced this one.
                    if self._is_current is not None and not await self._is_current():
                        logger.info("run %s is no longer current", self._run_id)
                        return False
                    body: dict[str, Any] = dict(self._parent)
                    if send_sequence and self._sequence is not None:
                        body["sequence"] = self._sequence
                    opened = await self._call(
                        "POST", f"/threads/{self._thread_id}/runs", body=body
                    )
                    self._lease_id = str(opened["lease_id"])
                    self._follow_interval(opened)
                    return True
            except Exception as error:
                status = error.status if isinstance(error, _CloudError) else None
                if status == 409:
                    logger.info(
                        "run %s was superseded before opening its Assistant Cloud lease",
                        self._run_id,
                    )
                    return False
                if (
                    status == 400
                    and send_sequence
                    and isinstance(error, _CloudError)
                    and error.error == "Schema validation error"
                ):
                    # Servers before v0.2.14 reject the unknown `sequence` field with 400.
                    send_sequence = False
                    continue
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
                deadline = started + self._cloud._open_timeout
                if ended is not None:
                    deadline = min(deadline, ended + _OPEN_GRACE_AFTER_END)
                if deadline - now <= _OPEN_RETRY_INTERVAL:
                    break
                delay = _OPEN_RETRY_INTERVAL
                await asyncio.sleep(delay)
                if time.monotonic() >= deadline:
                    break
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

    async def _find_thread(self) -> None:
        listed = await self._call(
            "GET",
            "/threads",
            params={"external_id": self._thread_external_id, "limit": "1"},
        )
        threads = listed.get("threads") or []
        if threads:
            self._thread_id = str(threads[0]["id"])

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
            await self._store()
        except Exception:
            logger.warning("Assistant Cloud run did not settle", exc_info=True)
        finally:
            if self._stored is not None and not self._stored.done():
                self._stored.set_result(None)
            writers = self._cloud._busy.get(self._thread_external_id, set())
            writers.difference_update({self._stored})
            if not writers:
                self._cloud._busy.pop(self._thread_external_id, None)
        # A run whose lease is gone or never opened still ran: it is reported once it ends.
        await self._finished.wait()
        if not self._cloud._telemetry:
            return
        if self._thread_id is None:
            # The browser may have stored the thread after the lease stopped waiting for it.
            try:
                await self._find_thread()
            except Exception as error:
                logger.warning("could not find the run's Assistant Cloud thread: %s", error)
        if self._thread_id is not None:
            await self._report()

    async def _store(self) -> None:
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

    async def _report(self) -> None:
        """Reports the settled run to Cloud's runs, once: a run Cloud already
        has could be stored twice by a retry.
        """
        try:
            report = run_report(
                thread_id=str(self._thread_id),
                reason=self._reason or "error",
                error=self._reply.error,
                message_id=self._message_id,
                user_message_id=await self._cloud_user_message_id(),
                messages=self._messages,
                trace_id=self._trace_id,
                started_at=self._started_wall,
                duration=(self._finished_at or time.monotonic()) - self._started_at,
                first_token=None
                if self._first_token_at is None
                else self._first_token_at - self._started_at,
            )
            await self._call("POST", "/runs", body=report)
        except Exception as error:
            logger.warning("could not report the run to Assistant Cloud: %s", error)

    async def _cloud_user_message_id(self) -> str | None:
        """The Cloud id of the run's user message: its own id when it was
        loaded from Cloud, else the id of the message stored under it as
        `external_id`, or None when Cloud has none.
        """
        message_id = self._user_message_id
        if message_id is None or message_id.startswith("msg_"):
            return message_id
        try:
            listed = await self._call(
                "GET",
                f"/threads/{self._thread_id}/messages",
                params={"limit": str(_USER_MESSAGE_LOOKUP)},
            )
        except Exception as error:
            logger.warning("could not find the run's user message in Cloud: %s", error)
            return None
        for message in listed.get("messages") or []:
            if not isinstance(message, dict):
                continue
            if message.get("external_id") != message_id:
                continue
            content = message.get("content")
            if isinstance(content, dict) and content.get("role") == "user":
                return str(message["id"])
        return None


def trace_id_of(result: Any) -> str | None:
    """The trace id of a Pydantic AI run's spans, or None when the run ran
    outside any trace. Pydantic AI keeps it only on a completed run's
    result, as `_traceparent`, which has no public accessor.
    """
    traceparent = getattr(result, "_traceparent", None)
    value = traceparent(required=False) if callable(traceparent) else None
    parts = value.split("-") if isinstance(value, str) else []
    return parts[1] if len(parts) == 4 else None


def _milliseconds(seconds: float | None) -> int | None:
    """Whole milliseconds, or None past the longest time Cloud takes, which
    would refuse the whole report."""
    if seconds is None:
        return None
    ms = max(0, round(seconds * 1000))
    return ms if ms <= _MAX_RUN_MS else None


def run_report(
    *,
    thread_id: str,
    reason: RunEndReason,
    error: str | None = None,
    message_id: str | None = None,
    user_message_id: str | None = None,
    messages: Sequence[ModelMessage] = (),
    trace_id: str | None = None,
    started_at: float = 0.0,
    duration: float | None = None,
    first_token: float | None = None,
) -> dict[str, Any]:
    """The body of `POST /v1/runs` for one settled run, in the shape
    `createRunReport` of the `assistant-cloud` package builds: one step per
    model response the run added, the usage summed over them, and the model
    of the last. `started_at` is the run's start as a Unix time; `duration`
    and `first_token` are seconds from it.
    """
    responses = [message for message in messages if isinstance(message, ModelResponse)]
    finish_reason = responses[-1].finish_reason if responses else None
    # As `deriveRunOutcome` maps a run's end and its last finish reason.
    if reason == "cancelled":
        status, outcome = "incomplete", "aborted"
    elif reason == "error" or finish_reason == "error":
        status, outcome = "error", None
    elif finish_reason in ("length", "content_filter"):
        status, outcome = "incomplete", finish_reason
    else:
        status, outcome = "completed", None
    report: dict[str, Any] = {"thread_id": thread_id, "status": status}
    trace_id = (trace_id or "").lower()
    if len(trace_id) == 32 and all(c in "0123456789abcdef" for c in trace_id):
        report["trace_id"] = trace_id
    if outcome is not None:
        report["outcome_type"] = outcome
    if status == "error" and error:
        report["error"] = error[:_MAX_RUN_ERROR]
    if message_id is not None:
        report["message_id"] = message_id
    if user_message_id is not None:
        report["user_message_id"] = user_message_id
    model = next((r.model_name for r in reversed(responses) if r.model_name), None)
    if model is not None:
        report["model_id"] = model
    provider = next(
        (r.provider_name for r in reversed(responses) if r.provider_name), None
    )
    if provider is not None:
        report["provider"] = provider
        report["provider_type"] = provider
    if responses:
        steps = []
        for response in responses:
            usage = response.usage
            step: dict[str, Any] = {
                "input_tokens": usage.input_tokens,
                "output_tokens": usage.output_tokens,
                "reasoning_tokens": usage.output_reasoning_tokens,
                "cached_input_tokens": usage.cache_read_tokens,
            }
            # Times a response kept from an earlier run fall outside this one and are left out.
            for key, moment in (
                # Pydantic AI 2.61 records only when a response arrived, not when its request was sent.
                ("start_ms", getattr(response, "request_timestamp", None)),
                ("end_ms", response.timestamp),
            ):
                ms = (
                    None
                    if moment is None
                    else _milliseconds(moment.timestamp() - started_at)
                )
                if ms is not None:
                    step[key] = ms
            if response.finish_reason is not None:
                step["finish_reason"] = str(response.finish_reason)[:32]
            steps.append(step)
        for key in _USAGE_KEYS:
            report[key] = sum(step[key] for step in steps)
        report["steps"] = steps
        report["total_steps"] = len(steps)
    for key, seconds in (("duration_ms", duration), ("first_token_ms", first_token)):
        ms = _milliseconds(seconds)
        if ms is not None:
            report[key] = ms
    return report
