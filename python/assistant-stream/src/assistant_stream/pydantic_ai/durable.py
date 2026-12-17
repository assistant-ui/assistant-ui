"""Durable AG-UI threads for a Pydantic AI agent.

A run started by POST /agent keeps going when the browser goes away. Its AG-UI
frames are written to a resumable stream (`assistant_stream.resumable`), and the
thread transcript is written to a `ThreadStore`. A client that comes back reads
the transcript and, while the run is still going, replays its frames from the
first one and follows it to the end.

`DurableAGUI.routes()` mounts the default endpoints. To serve other paths, add
middleware or wrap responses, call the building blocks `start_run`,
`get_thread`, `list_threads`, `resume_stream` and `cancel` from your own routes.
"""

from __future__ import annotations

import asyncio
import hashlib
import inspect
import logging
import math
import time
from collections.abc import (
    AsyncGenerator,
    AsyncIterator,
    Awaitable,
    Callable,
    Mapping,
    Sequence,
)
from contextlib import AbstractAsyncContextManager, AsyncExitStack
from dataclasses import replace
from typing import Any, Generic, TypeVar, cast

from ag_ui.core import EventType, Message, RunAgentInput, RunErrorEvent
from pydantic import ValidationError
from pydantic_ai import CancellationToken
from pydantic_ai.agent import AbstractAgent
from pydantic_ai.messages import ModelMessage
from pydantic_ai.tools import AgentDepsT
from pydantic_ai.ui.ag_ui import AGUIAdapter
from starlette.requests import Request
from starlette.responses import JSONResponse, Response, StreamingResponse
from starlette.routing import Route
from starlette.types import Send

from assistant_stream.pydantic_ai.cloud import (
    AssistantCloudRuns,
    CloudRun,
    RunEndReason,
    trace_id_of,
)
from assistant_stream.pydantic_ai.threads import (
    InMemoryThreadStore,
    ThreadRecord,
    ThreadStore,
)
from assistant_stream.resumable import (
    ResumableStreamContext,
    ResumableStreamError,
    ResumableStreamRole,
    create_in_memory_resumable_stream_store,
    create_resumable_stream_context,
    validate_stream_id,
)
from assistant_stream.serialization.heartbeat import add_keepalive

logger = logging.getLogger(__name__)

SSE = "text/event-stream"
DEFAULT_STREAM_TTL_MS = 60 * 60 * 1000
DEFAULT_CANCEL_POLL_INTERVAL = 1.0
KEEPALIVE_LINE = b": ping\n\n"

_T = TypeVar("_T")
_MaybeAwaitable = Any | Awaitable[Any]
RunOptions = Callable[[Request, RunAgentInput], _MaybeAwaitable]
"""Returns keyword arguments for `AGUIAdapter.run_stream` (deps, model_settings, ...)."""
Owner = Callable[[Request], _MaybeAwaitable]
"""Returns the id of the user making the request, or None to refuse it."""
AdapterFactory = Callable[
    [Request, RunAgentInput],
    AGUIAdapter[Any, Any] | Awaitable[AGUIAdapter[Any, Any]],
]
"""Returns the `AGUIAdapter` (or a subclass) that runs one request's input."""
RunContextFactory = Callable[
    [Request, RunAgentInput],
    AbstractAsyncContextManager[Mapping[str, Any] | None],
]
"""Returns an async context manager entered around one run, in the task that
runs it. It may yield extra keyword arguments for `AGUIAdapter.run_stream`."""


class _Unauthorized(Exception):
    pass


async def _resolve(value: Any) -> Any:
    return await value if inspect.isawaitable(value) else value


def _interval(name: str, value: float | None) -> float | None:
    if value is None:
        return None
    seconds = float(value)
    if not math.isfinite(seconds) or seconds <= 0:
        raise ValueError(f"{name} must be a positive number of seconds, got {value!r}")
    return seconds


def _dump(messages: Sequence[Message]) -> list[dict[str, Any]]:
    return [
        message.model_dump(mode="json", by_alias=True, exclude_none=True)
        for message in messages
    ]


def _interrupts(run_finished: Any) -> list[dict[str, Any]] | None:
    """The interrupts a RUN_FINISHED event stops the run on, as wire JSON."""
    outcome = getattr(run_finished, "outcome", None)
    if getattr(outcome, "type", None) != "interrupt":
        return None
    return [
        interrupt.model_dump(mode="json", by_alias=True, exclude_none=True)
        for interrupt in outcome.interrupts
    ] or None


def _with_interrupts(
    messages: list[dict[str, Any]], interrupts: list[dict[str, Any]] | None
) -> list[dict[str, Any]]:
    """Puts a run's interrupts on its last assistant message, under
    `metadata.custom.agui.interrupts`, where `fromAgUiMessages` restores
    them as a pending approval.
    """
    if not interrupts:
        return messages
    for message in reversed(messages):
        if message.get("role") == "assistant":
            metadata = dict(message.get("metadata") or {})
            custom = dict(metadata.get("custom") or {})
            custom["agui"] = {**(custom.get("agui") or {}), "interrupts": interrupts}
            message["metadata"] = {**metadata, "custom": custom}
            break
    return messages


def _with_reply_id(
    messages: list[dict[str, Any]], reply_id: str | None
) -> list[dict[str, Any]]:
    """Gives a run's first assistant message the id its streamed reply had,
    the id Cloud stores the reply under.
    """
    for message in messages if reply_id else []:
        if message.get("role") == "assistant":
            message["id"] = reply_id
            break
    return messages


def _starts_with(
    messages: Sequence[dict[str, Any]], prefix: Sequence[dict[str, Any]]
) -> bool:
    """Whether `messages` begins with the messages of `prefix`, unedited."""
    return list(messages[: len(prefix)]) == list(prefix)


def _title(messages: Sequence[dict[str, Any]]) -> str:
    for message in messages:
        if message.get("role") == "user":
            content = message.get("content")
            if isinstance(content, str):
                return content[:80]
            if isinstance(content, list):
                for part in content:
                    if isinstance(part, dict) and part.get("type") == "text":
                        return str(part.get("text", ""))[:80]
    return "New thread"


async def _empty_stream() -> AsyncIterator[bytes]:
    return
    yield


class DurableAGUI(Generic[AgentDepsT]):
    """Serves a Pydantic AI agent over AG-UI with runs that outlive the request.

    Args:
        agent: The Pydantic AI agent.
        threads: Where thread transcripts live. In memory by default; use
            `SqliteThreadStore` or `PostgresThreadStore` to keep them.
        streams: Where each run's frames live while it runs. In memory by
            default; use a Redis store when more than one worker serves the app.
        owner: Returns the id of the user making a request (sync or async).
            Threads are then scoped to that user, and a request for which it
            returns None is refused with 401. Without it, every client sees
            every thread.
        run_options: Returns extra keyword arguments for
            `AGUIAdapter.run_stream`, such as `deps` (sync or async).
        adapter_options: Extra keyword arguments for `AGUIAdapter`.
        adapter_factory: Builds the adapter for a request from the request and
            its `RunAgentInput` (sync or async), for example an `AGUIAdapter`
            subclass. Replaces `adapter_options`; pass one or the other.
        run_context: Returns an async context manager that is entered when the
            run starts and exited when it ends, in the task that runs it, so a
            per-run resource such as an MCP session lives exactly as long as
            the run. It may yield a dict of extra `run_stream` keyword
            arguments (such as `toolsets`), which override `run_options`.
        keepalive_interval: Seconds of silence after which an SSE comment
            (`: ping`) is sent on the run stream and on resumed streams, so
            proxies and load balancers with idle timeouts keep the connection
            open during long tool calls. Off by default.
        cancel_poll_interval: How often, in seconds, a run checks its thread
            record for a cancel requested on another worker, or for a newer
            run that replaced it. None turns the check off, and cancel then
            reaches only this process.
        cloud: An `AssistantCloudRuns`. Each run then holds its Assistant
            Cloud thread's run lease and stores its reply there, so no
            browser tab owns the run. The reply and the end of the lease
            reach Cloud before the thread reads as not running, unless
            Cloud takes longer than `settle_timeout`; they are then
            written in the background. Then a run whose Cloud thread is
            found is reported to Cloud's runs, unless `telemetry=False`.
    """

    def __init__(
        self,
        agent: AbstractAgent[AgentDepsT, Any],
        *,
        threads: ThreadStore | None = None,
        streams: ResumableStreamContext | None = None,
        owner: Owner | None = None,
        run_options: RunOptions | None = None,
        adapter_options: dict[str, Any] | None = None,
        adapter_factory: AdapterFactory | None = None,
        run_context: RunContextFactory | None = None,
        keepalive_interval: float | None = None,
        cancel_poll_interval: float | None = DEFAULT_CANCEL_POLL_INTERVAL,
        cloud: AssistantCloudRuns | None = None,
    ) -> None:
        if adapter_factory is not None and adapter_options is not None:
            raise ValueError("pass adapter_factory or adapter_options, not both")
        self.agent = agent
        self.threads: ThreadStore = threads or InMemoryThreadStore()
        self.streams = streams or create_resumable_stream_context(
            store=create_in_memory_resumable_stream_store(),
            ttl_ms=DEFAULT_STREAM_TTL_MS,
        )
        self._owner = owner
        self._run_options = run_options
        self._adapter_options = adapter_options or {}
        self._adapter_factory = adapter_factory
        self._run_context = run_context
        self._keepalive_interval = _interval("keepalive_interval", keepalive_interval)
        self._cancel_poll_interval = _interval(
            "cancel_poll_interval", cancel_poll_interval
        )
        self._cloud = cloud
        self._tokens: dict[str, CancellationToken] = {}

    async def start_run(self, request: Request) -> Response:
        """Start a run from the request's AG-UI `RunAgentInput` body and stream
        its frames as SSE. Served as POST /agent by `routes()`.

        The run goes on after the response closes. Answers 401 when `owner`
        refuses the request, 422 for an invalid body, 400 for invalid ids, 404
        for another owner's thread, and 409 when the run id already exists.
        """
        try:
            owner = await self._request_owner(request)
        except _Unauthorized:
            return _unauthorized()
        try:
            run_input = AGUIAdapter.build_run_input(await request.body())
        except ValidationError as error:
            return JSONResponse(
                {"error": error.errors(include_url=False, include_context=False)},
                status_code=422,
            )

        thread_id = run_input.thread_id
        run_id = run_input.run_id
        previous = await self.threads.get(thread_id)
        if previous is not None and previous.owner != owner:
            return _not_found()

        # The ids follow the stream store's rules with or without an owner,
        # though an owned stream id is a digest of them.
        try:
            validate_stream_id(_stream_id(thread_id, run_id))
        except ResumableStreamError:
            return JSONResponse({"error": "invalid thread or run id"}, status_code=400)
        stream_id = _stream_id(thread_id, run_id, owner)
        status = await self._safe_status(stream_id)
        if status is None:
            return JSONResponse({"error": "invalid thread or run id"}, status_code=400)
        # The thread can outlive its replay stream, including across a restart.
        if status != "missing" or (
            previous is not None and previous.stream_id == stream_id
        ):
            return JSONResponse({"error": "run already exists"}, status_code=409)

        adapter = await self._adapter(request, run_input)
        options = (
            await _resolve(self._run_options(request, run_input))
            if self._run_options
            else {}
        )
        input_messages = _dump(run_input.messages)

        async def read_run_state() -> tuple[str | None, bool] | None:
            run_state = getattr(self.threads, "run_state", None)
            if run_state is not None:
                return await run_state(thread_id)
            record = await self.threads.get(thread_id)
            if record is None:
                return None
            return record.stream_id, record.cancel_requested

        async def is_current() -> bool:
            state = await read_run_state()
            return state is not None and state[0] == stream_id

        cloud_run: CloudRun | None = None
        if self._cloud is not None:
            # Only a run that continues the stored transcript: a reply stored now must not read as newer than the run's own.
            if (
                previous is not None
                and not previous.running
                and len(input_messages) > len(previous.messages)
                and _starts_with(input_messages, previous.messages)
            ):
                self._cloud._repair_later(
                    request,
                    thread_id,
                    previous.messages,
                    previous.run_id,
                    self._holds(thread_id, previous.messages),
                )
            try:
                cloud_run = await self._cloud.begin(
                    request, run_input, is_current=is_current
                )
            except Exception:
                logger.warning(
                    "Assistant Cloud run not set up for %s", stream_id, exc_info=True
                )
        token = CancellationToken()
        ready: asyncio.Future[asyncio.Task[bool] | None] = (
            asyncio.get_running_loop().create_future()
        )
        producer_started = asyncio.Event()
        producer_task: asyncio.Task[None] | None = None
        producer = False
        claimed = False
        settled = False
        run_sequence = 0

        on_acquire = self.streams._on_acquire
        wait_until = self.streams._wait_until

        def acquire(acquired_stream_id: str, role: ResumableStreamRole) -> None:
            nonlocal producer
            producer = role == "producer"
            if on_acquire is not None:
                on_acquire(acquired_stream_id, role)

        def track_producer(task: asyncio.Task[None]) -> None:
            nonlocal producer_task
            if producer_task is None:
                producer_task = task
                task.add_done_callback(lambda _: producer_started.set())
            if wait_until is not None:
                wait_until(task)

        async def settle(
            new_messages: Sequence[ModelMessage],
            reason: RunEndReason,
            interrupts: list[dict[str, Any]] | None = None,
            trace_id: str | None = None,
        ) -> None:
            nonlocal settled
            settled = True
            try:
                if cloud_run is not None:
                    # Cloud has the reply before the thread reads as not running, when it answers within `settle_timeout`.
                    try:
                        await cloud_run.finish(
                            reason, new_messages, trace_id=trace_id
                        )
                    except Exception:
                        logger.warning(
                            "Assistant Cloud run not settled for %s",
                            stream_id,
                            exc_info=True,
                        )
            finally:
                # Also when the wait on Cloud was cancelled: the transcript is saved and the thread stops reading as running.
                await self.threads.put_if_current(
                    thread_id,
                    ThreadRecord(
                        messages=input_messages
                        + _with_interrupts(
                            _with_reply_id(
                                _dump(AGUIAdapter.dump_messages(new_messages)),
                                None if cloud_run is None else cloud_run._reply_id,
                            ),
                            interrupts,
                        ),
                        stream_id=stream_id,
                        run_id=run_id,
                        running=False,
                        owner=owner,
                        run_sequence=run_sequence,
                    ),
                )

        # A finished run's messages, kept until its RUN_FINISHED event, which
        # comes after `on_complete` and carries the outcome (an approval
        # interrupt, the tool calls the run waits on) the reply stores.
        ended: tuple[Sequence[ModelMessage], RunEndReason, str | None] | None = None

        async def on_complete(result: Any) -> None:
            nonlocal ended
            ended = (result.new_messages(), "done", trace_id_of(result))

        async def on_cancel(cancelled: Any) -> None:
            # A cancelled run's RUN_FINISHED carries no outcome for a client
            # older than AG-UI 1.0, which would read as complete.
            await settle(cancelled.new_messages(), "cancelled")

        async def settle_at_finish(events: AsyncIterator[Any]) -> AsyncIterator[Any]:
            # Settles once RUN_FINISHED is folded into the reply and before
            # it reaches a client, so a client that sees the run end reads
            # the settled reply.
            async for event in events:
                if (
                    ended is not None
                    and not settled
                    and getattr(event, "type", None) == EventType.RUN_FINISHED
                ):
                    try:
                        messages, reason, trace_id = ended
                        await settle(
                            messages, reason, _interrupts(event), trace_id=trace_id
                        )
                    except Exception as error:
                        # As Pydantic AI reports an `on_complete` that raises.
                        logger.exception("run %s not saved", stream_id)
                        yield RunErrorEvent(message=str(error))
                        return
                yield event

        async def watch_for_cancel(interval: float) -> None:
            # A cancel sent to another worker, or a newer run started on
            # another worker, shows up only in the shared thread record.
            while not token.cancelled:
                await asyncio.sleep(interval)
                try:
                    state = await read_run_state()
                except Exception:
                    logger.warning(
                        "cancel check failed for %s", stream_id, exc_info=True
                    )
                    continue
                if state is None or state[0] != stream_id or state[1]:
                    token.cancel()

        async def make_stream() -> AsyncIterator[bytes]:
            try:
                self._tokens[stream_id] = token
                producer_started.set()
                interrupted_install = await _wait_without_cancelling(ready)
                if interrupted_install is not None:
                    await _wait_without_cancelling(interrupted_install)
                    return
                if not claimed:
                    return
                async with AsyncExitStack() as stack:
                    run_kwargs = dict(options)
                    if self._cancel_poll_interval is not None:
                        watcher = asyncio.create_task(
                            watch_for_cancel(self._cancel_poll_interval)
                        )
                        stack.push_async_callback(_stop, watcher)
                    if self._run_context is not None and not token.cancelled:
                        extra = await stack.enter_async_context(
                            self._run_context(request, run_input)
                        )
                        if extra is not None:
                            if not isinstance(extra, Mapping):
                                raise TypeError(
                                    "run_context must yield a mapping of run_stream"
                                    f" keyword arguments or None, got {type(extra)!r}"
                                )
                            run_kwargs.update(extra)
                    events = adapter.run_stream(
                        cancellation_token=token,
                        on_complete=on_complete,
                        on_cancel=on_cancel,
                        **run_kwargs,
                    )
                    if cloud_run is not None:
                        cloud_run.start(sequence=run_sequence)
                        events = cloud_run.follow(events)
                    events = settle_at_finish(events)
                    async for frame in adapter.encode_stream(events):
                        yield frame.encode("utf-8")
            finally:
                self._tokens.pop(stream_id, None)
                if claimed and not settled:
                    if ended is not None:
                        messages, reason, trace_id = ended
                        await settle(messages, reason, trace_id=trace_id)
                    else:
                        await settle([], "cancelled" if token.cancelled else "error")

        try:
            body = await replace(
                self.streams, _on_acquire=acquire, _wait_until=track_producer
            ).run(stream_id, make_stream)
            if producer:
                record = ThreadRecord(
                    messages=input_messages,
                    stream_id=stream_id,
                    run_id=run_id,
                    running=True,
                    owner=owner,
                )
                await producer_started.wait()
                claim = getattr(self.threads, "claim", None)

                async def write_if_stream(
                    new: ThreadRecord, current: ThreadRecord | None
                ) -> tuple[bool, ThreadRecord | None]:
                    expected = current.stream_id if current is not None else None
                    if claim is not None:
                        return await claim(thread_id, new, expected=expected)
                    if await self.threads.put_if_stream(
                        thread_id, new, expected=expected
                    ):
                        return True, current
                    return False, await self.threads.get(thread_id)

                def producer_stopped() -> bool:
                    return producer_task is not None and (
                        producer_task.done() or producer_task.cancelling() > 0
                    )

                async def install() -> bool:
                    nonlocal claimed, run_sequence
                    previous = await self.threads.get(thread_id)
                    while not ready.done():
                        prev_sequence = (
                            previous.run_sequence if previous is not None else 0
                        )
                        next_sequence = max(int(time.time() * 1000), prev_sequence + 1)
                        if producer_stopped():
                            if previous is None or (
                                previous.owner == owner
                                and not await self._is_running(previous)
                                and await self.threads.get(thread_id) == previous
                            ):
                                await write_if_stream(
                                    replace(
                                        record,
                                        running=False,
                                        run_sequence=next_sequence,
                                    ),
                                    previous,
                                )
                            return True
                        if previous is not None and previous.owner != owner:
                            return False
                        claimed, previous = await write_if_stream(
                            replace(record, run_sequence=next_sequence), previous
                        )
                        if claimed:
                            run_sequence = next_sequence
                            if previous is not None and previous.stream_id:
                                self._cancel_local(previous.stream_id)
                            if producer_stopped():
                                await settle([], "error")
                            return True
                    return False

                installing = asyncio.create_task(install())
                try:
                    accepted = await _wait_without_cancelling(installing)
                except asyncio.CancelledError:
                    installing.add_done_callback(
                        lambda task: None if task.cancelled() else task.exception()
                    )
                    ready.set_result(installing)
                    raise
                ready.set_result(None)
                if not accepted:
                    return _not_found()
        except BaseException as error:
            if producer and not ready.done():
                ready.set_exception(error)
                # A producer cancelled before entry never awaits ready.
                ready.exception()
            raise
        return SSEResponse(self._keepalive(body))

    def _holds(
        self, thread_id: str, messages: Sequence[dict[str, Any]]
    ) -> Callable[[], Awaitable[bool]]:
        """Whether the thread's stored transcript still starts with `messages`."""

        async def holds() -> bool:
            record = await self.threads.get(thread_id)
            return record is not None and _starts_with(record.messages, messages)

        return holds

    async def get_thread(
        self, thread_id: str, *, owner: str | None = None
    ) -> dict[str, Any] | None:
        """The thread as `{id, messages, running, runId}`, or None when it does
        not exist or belongs to another owner. Served as GET /threads/{id}.

        While `running` is true, `messages` holds only the run's input; the
        output comes from `resume_stream`.
        """
        record = await self._record(thread_id, owner)
        if record is None:
            return None
        while True:
            running = await self._is_running(record)
            if running:
                break
            latest = await self._record(thread_id, owner)
            if latest is None:
                return None
            if latest.stream_id == record.stream_id:
                record = latest
                break
            record = latest
        return {
            "id": thread_id,
            "messages": record.messages,
            "running": running,
            "runId": record.run_id,
        }

    async def list_threads(
        self, *, owner: str | None = None, limit: int = 100
    ) -> list[dict[str, Any]]:
        """The owner's threads as `{id, title, running, updatedAt}`, most
        recently updated first. Served as GET /threads.
        """
        return [
            {
                "id": thread_id,
                "title": _title(record.messages),
                "running": await self._is_running(record),
                "updatedAt": record.updated_at,
            }
            for thread_id, record in await self.threads.list(owner=owner, limit=limit)
        ]

    async def resume_stream(
        self, thread_id: str, *, owner: str | None = None
    ) -> AsyncIterator[bytes] | None:
        """The latest run's SSE frames from the first one, following it live,
        or None when the thread or its stream is gone. Served as
        GET /threads/{id}/stream. Sends keepalive comments when
        `keepalive_interval` is set.
        """
        record = await self._record(thread_id, owner)
        if record is None or not record.stream_id:
            return None
        try:
            stream = await self.streams.resume(record.stream_id)
        except ResumableStreamError:
            return None
        return None if stream is None else self._keepalive(stream)

    async def cancel(
        self, thread_id: str, run_id: str | None = None, *, owner: str | None = None
    ) -> bool:
        """Cancel the thread's run, or only run `run_id` when given, so a late
        cancel for a superseded run cannot stop its replacement. Served as
        POST /threads/{id}/cancel?run=.

        A run on this process stops at once. A run on another worker is marked
        in the thread store (`CancellableThreadStore.request_cancel`) and stops
        when that worker next checks, within `cancel_poll_interval`. A cancel
        that arrives while `run_context` is still being entered takes effect
        once entry finishes. Returns whether the
        cancel was delivered or recorded. The partial answer is kept.
        """
        record = await self._record(thread_id, owner)
        if record is None:
            return False
        if not record.running or not record.stream_id:
            return False
        if run_id is not None and record.run_id != run_id:
            return False
        if self._cancel_local(record.stream_id):
            return True
        if self._cancel_poll_interval is None or not await self._is_running(record):
            return False
        request_cancel = getattr(self.threads, "request_cancel", None)
        if request_cancel is None:
            return False
        return bool(await request_cancel(thread_id, record.stream_id))

    def routes(self, prefix: str = "") -> list[Route]:
        """Starlette routes for the AG-UI endpoint and the thread endpoints.

        POST {prefix}/agent, GET {prefix}/threads, GET {prefix}/threads/{id},
        GET {prefix}/threads/{id}/stream, POST {prefix}/threads/{id}/cancel.
        """

        def scoped(
            handler: Callable[[Request, str | None], Awaitable[Response]],
        ) -> Callable[[Request], Awaitable[Response]]:
            async def endpoint(request: Request) -> Response:
                try:
                    owner = await self._request_owner(request)
                except _Unauthorized:
                    return _unauthorized()
                return await handler(request, owner)

            return endpoint

        async def list_threads(request: Request, owner: str | None) -> Response:
            return JSONResponse(await self.list_threads(owner=owner))

        async def get_thread(request: Request, owner: str | None) -> Response:
            thread = await self.get_thread(
                request.path_params["thread_id"], owner=owner
            )
            if thread is None:
                return _not_found()
            if self._cloud is not None and not thread["running"]:
                self._cloud._repair_later(
                    request,
                    thread["id"],
                    thread["messages"],
                    thread["runId"],
                    self._holds(thread["id"], thread["messages"]),
                )
            return JSONResponse(thread)

        async def stream(request: Request, owner: str | None) -> Response:
            thread_id = request.path_params["thread_id"]
            if await self._record(thread_id, owner) is None:
                return _not_found()
            body = await self.resume_stream(thread_id, owner=owner)
            return SSEResponse(body or _empty_stream())

        async def cancel(request: Request, owner: str | None) -> Response:
            cancelled = await self.cancel(
                request.path_params["thread_id"],
                request.query_params.get("run"),
                owner=owner,
            )
            return JSONResponse({"cancelled": cancelled})

        threads = f"{prefix}/threads"
        return [
            Route(f"{prefix}/agent", self.start_run, methods=["POST"]),
            Route(threads, scoped(list_threads), methods=["GET"]),
            Route(f"{threads}/{{thread_id}}", scoped(get_thread), methods=["GET"]),
            Route(f"{threads}/{{thread_id}}/stream", scoped(stream), methods=["GET"]),
            Route(f"{threads}/{{thread_id}}/cancel", scoped(cancel), methods=["POST"]),
        ]

    async def _adapter(
        self, request: Request, run_input: RunAgentInput
    ) -> AGUIAdapter[Any, Any]:
        if self._adapter_factory is None:
            return AGUIAdapter(
                agent=self.agent,
                run_input=run_input,
                accept=SSE,
                **self._adapter_options,
            )
        return await _resolve(self._adapter_factory(request, run_input))

    def _keepalive(self, stream: AsyncIterator[bytes]) -> AsyncIterator[bytes]:
        if self._keepalive_interval is None:
            return stream
        # The resumable context hands out async generators.
        generator = cast(AsyncGenerator[bytes, None], stream)
        return add_keepalive(generator, self._keepalive_interval, KEEPALIVE_LINE)

    async def _request_owner(self, request: Request) -> str | None:
        if self._owner is None:
            return None
        owner = await _resolve(self._owner(request))
        if owner is None:
            raise _Unauthorized
        return str(owner)

    async def _record(self, thread_id: str, owner: str | None) -> ThreadRecord | None:
        record = await self.threads.get(thread_id)
        if record is None or record.owner != owner:
            return None
        return record

    async def _is_running(self, record: ThreadRecord) -> bool:
        if not record.running or not record.stream_id:
            return False
        # A run whose stream is gone died with its server and will not finish.
        return await self._safe_status(record.stream_id) == "streaming"

    def _cancel_local(self, stream_id: str) -> bool:
        token = self._tokens.get(stream_id)
        if token is None:
            return False
        token.cancel()
        return True

    async def _safe_status(self, stream_id: str) -> str | None:
        try:
            return await self.streams.status(stream_id)
        except ResumableStreamError:
            return None


class SSEResponse(StreamingResponse):
    """An SSE response that closes its body when the response ends, also when
    the client is gone, so a pending keepalive read stops with the request.
    The run goes on. Use it to return `resume_stream` from custom routes."""

    def __init__(self, body: AsyncIterator[bytes]) -> None:
        super().__init__(body, media_type=SSE)

    async def stream_response(self, send: Send) -> None:
        try:
            await super().stream_response(send)
        finally:
            close = getattr(self.body_iterator, "aclose", None)
            if close is not None:
                await close()


async def _wait_without_cancelling(future: asyncio.Future[_T]) -> _T:
    if not future.done():
        await asyncio.wait({future})
    return future.result()


async def _stop(task: asyncio.Task[None]) -> None:
    task.cancel()
    await asyncio.wait({task})


def _stream_id(thread_id: str, run_id: str, owner: str | None = None) -> str:
    # The length prefix keeps the id unambiguous when either part contains ".".
    stream_id = f"{len(thread_id)}-{thread_id}.{run_id}"
    if owner is None:
        return stream_id
    # Two owners starting the same new thread and run at once each get their
    # own stream, so neither can read the other's run; the store then keeps
    # one of them and the other is refused. A digest keeps the id within the
    # stream store's length limit.
    digest = hashlib.sha256(f"{len(owner)}:{owner}:{stream_id}".encode())
    return f"o-{digest.hexdigest()}"


def _not_found() -> Response:
    return JSONResponse({"error": "thread not found"}, status_code=404)


def _unauthorized() -> Response:
    return JSONResponse({"error": "unauthorized"}, status_code=401)
