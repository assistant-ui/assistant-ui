"""DurableAGUI with `cloud=`: the server holds the Assistant Cloud run lease and stores the reply."""

from __future__ import annotations

import asyncio
import json
import logging
import threading
import time
import urllib.parse
from collections.abc import AsyncIterator
from typing import Any

import pytest

pytest.importorskip("pydantic_ai.ui.ag_ui", reason="needs the pydantic-ai extra")

import httpx
from pydantic_ai import Agent, DeferredToolRequests
from pydantic_ai.messages import ModelMessage
from pydantic_ai.models.function import (
    AgentInfo,
    DeltaThinkingCalls,
    DeltaThinkingPart,
    DeltaToolCall,
    DeltaToolCalls,
    FunctionModel,
)
from starlette.applications import Starlette
from starlette.requests import Request

from assistant_stream.ag_ui_messages import AgUiMessageFolder
from assistant_stream.pydantic_ai import (
    AssistantCloudRuns,
    CloudUser,
    DurableAGUI,
    SqliteThreadStore,
    ThreadStore,
)
from assistant_stream.pydantic_ai import cloud as cloud_module
from assistant_stream.pydantic_ai.cloud import (
    _USAGE_KEYS,
    _reply_events,
    _settling,
    run_report,
)
from assistant_stream.resumable import (
    create_in_memory_resumable_stream_store,
    create_resumable_stream_context,
)

WORDS = [f"w{index} " for index in range(6)]
TRACE_ID = "0af7651916cd43dd8448eb211c80319c"
GATE_AFTER = 2


class Model:
    """Streams WORDS, pausing after the first few until the test opens the gate."""

    def __init__(self) -> None:
        self.gate = threading.Event()

    async def stream(
        self, messages: list[ModelMessage], info: AgentInfo
    ) -> AsyncIterator[str]:
        for index, word in enumerate(WORDS):
            if index == GATE_AFTER:
                while not self.gate.is_set():
                    await asyncio.sleep(0.005)
            yield word


class FakeCloud:
    """Assistant Cloud's threads, messages and run leases, in memory."""

    def __init__(self, *, heartbeat_interval_ms: int = 20_000) -> None:
        self.threads: dict[str, str] = {"thread_1": "durable-1"}
        self.rows: list[dict[str, Any]] = []
        self.leases: dict[str, dict[str, Any]] = {}
        self.reports: list[dict[str, Any]] = []
        self.calls: list[tuple[str, str, Any, dict[str, str]]] = []
        self.heartbeat_interval_ms = heartbeat_interval_ms
        self.fail: int | None = None
        self.stall: asyncio.Event | None = None
        self.on_end: Any = None
        # When each lease last heard from its holder.
        self.heard: dict[str, float] = {}
        self.lease_sequences: dict[str, int | None] = {}

    def quiet(self, seconds: float) -> None:
        """Lets the leases go `seconds` without a heartbeat or a write."""
        for lease_id in self.heard:
            self.heard[lease_id] -= seconds

    def add_user_message(self, external_id: str = "u1") -> None:
        self.rows.append(
            {
                "id": f"msg_{len(self.rows) + 1}",
                "external_id": external_id,
                "parent_id": None,
                "content": {"role": "user", "content": []},
            }
        )

    def paths(self, method: str | None = None) -> list[str]:
        return [
            f"{call[0]} {call[1]}"
            for call in self.calls
            if method is None or call[0] == method
        ]

    @property
    def reply(self) -> dict[str, Any] | None:
        replies = [row for row in self.rows if row["content"]["role"] == "assistant"]
        assert len(replies) <= 1
        return replies[0] if replies else None

    @property
    def lease(self) -> dict[str, Any]:
        (lease,) = self.leases.values()
        return lease

    def _parent(self, body: dict[str, Any]) -> dict[str, Any] | None:
        if body.get("parent_id"):
            return next(
                (row for row in self.rows if row["id"] == body["parent_id"]), None
            )
        return self._row(body.get("parent_external_id"))

    def _row(self, external_id: str | None) -> dict[str, Any] | None:
        return next(
            (row for row in self.rows if row["external_id"] == external_id), None
        )

    async def send(
        self, method: str, url: str, headers: dict[str, str], body: Any
    ) -> tuple[int, Any]:
        parsed = urllib.parse.urlsplit(url)
        path = parsed.path.removeprefix("/v1")
        # What goes over the wire is JSON.
        body = None if body is None else json.loads(json.dumps(body))
        self.calls.append((method, path, body, dict(headers)))
        if self.stall is not None:
            await self.stall.wait()
        if self.fail is not None:
            return self.fail, {"error": "unavailable"}
        parts = path.strip("/").split("/")
        if method == "GET" and path == "/threads":
            external_id = urllib.parse.parse_qs(parsed.query)["external_id"][0]
            return 200, {
                    "threads": [
                        {"id": thread_id, "external_id": external}
                        for thread_id, external in self.threads.items()
                        if external == external_id
                    ]
                }
        if method == "POST" and parts[2:] == ["runs"]:
            has_sequence = isinstance(body, dict) and "sequence" in body
            sequence = body["sequence"] if has_sequence else None
            if has_sequence and (
                isinstance(sequence, bool)
                or not isinstance(sequence, int)
                or not (1 <= sequence < 2**53)
            ):
                return 400, {"error": "Schema validation error"}
            parent = self._parent(body)
            if parent is None:
                return 400, {
                        "error": "Parent message with external_id not found in thread"
                    }
            if sequence is not None and any(
                seq is not None and seq > sequence
                for seq in self.lease_sequences.values()
            ):
                return 409, {"error": "run_superseded"}
            for lease in self.leases.values():
                if lease["status"] == "running":
                    lease["status"] = "ended"
                    lease["reason"] = "superseded"
            lease_id = f"lease_{len(self.leases) + 1}"
            self.lease_sequences[lease_id] = sequence
            self.leases[lease_id] = {
                "status": "running",
                "parent_id": parent["id"],
                "message_id": None,
                "beats": 0,
            }
            self.heard[lease_id] = time.monotonic()
            return 201, {
                    "lease_id": lease_id,
                    "heartbeat_interval_ms": self.heartbeat_interval_ms,
                }
        if parts[2:3] == ["runs"] and len(parts) == 5:
            lease = self.leases.get(parts[3])
            if lease is None:
                return 404, {"error": "not_found"}
            if parts[4] == "heartbeat":
                if lease["status"] != "running":
                    return 409, {"error": "run_ended"}
                lease["beats"] += 1
                self.heard[parts[3]] = time.monotonic()
                return 200, {"heartbeat_interval_ms": self.heartbeat_interval_ms}
            if lease["status"] == "running":
                if self.on_end is not None:
                    await self.on_end()
                lease["status"] = "ended"
                lease["reason"] = body.get("reason", "done")
            return 200, {}
        if parts[2:] == ["messages"] and method == "POST" and "lease_id" not in body:
            # Without a lease, a repeated external_id writes the stored message.
            row = self._row(body["external_id"])
            if row is not None:
                if row["content"] != body["content"]:
                    row["content"] = body["content"]
                    row["writes"] += 1
                return 200, {"message_id": row["id"]}
            parent = self._parent(body)
            if parent is None:
                return 400, {"error": "Parent message with external_id not found in thread"}
            self.rows.append(
                {
                    "id": f"msg_{len(self.rows) + 1}",
                    "external_id": body["external_id"],
                    "parent_id": parent["id"],
                    "content": body["content"],
                    "format": body["format"],
                    "writes": 1,
                }
            )
            return 201, {"message_id": self.rows[-1]["id"]}
        if parts[2:] == ["messages"] and method == "POST":
            lease = self.leases[body["lease_id"]]
            if lease["status"] != "running":
                return 409, {"error": "run_ended"}
            assert self._row(body["external_id"]) is None
            row = {
                "id": f"msg_{len(self.rows) + 1}",
                "external_id": body["external_id"],
                "parent_id": self._parent(body)["id"],
                "content": body["content"],
                "format": body["format"],
                "writes": 1,
            }
            self.rows.append(row)
            lease["message_id"] = row["id"]
            self.heard[body["lease_id"]] = time.monotonic()
            return 201, {"message_id": row["id"]}
        if parts[2:3] == ["messages"] and method == "PUT":
            lease = self.leases[body["lease_id"]]
            if lease["status"] != "running":
                return 409, {"error": "run_ended"}
            row = next(row for row in self.rows if row["id"] == parts[3])
            assert lease["message_id"] == row["id"]
            row["content"] = body["content"]
            row["writes"] += 1
            self.heard[body["lease_id"]] = time.monotonic()
            return 200, {}
        if parts[2:] == ["messages"] and method == "GET":
            limit = int(urllib.parse.parse_qs(parsed.query)["limit"][0])
            running = [
                {
                    "status": "running",
                    "message_id": lease["message_id"],
                    "parent_id": lease["parent_id"],
                    "heartbeat_interval_ms": self.heartbeat_interval_ms,
                    "last_heartbeat_ms_ago": int(
                        (time.monotonic() - self.heard[lease_id]) * 1000
                    ),
                }
                for lease_id, lease in self.leases.items()
                if lease["status"] == "running"
            ]
            return 200, {
                "messages": [
                    {
                        key: row[key]
                        for key in ("id", "external_id", "parent_id", "content")
                    }
                    for row in reversed(self.rows)
                ][:limit],
                "run": running[0] if running else None,
            }
        if method == "POST" and path == "/runs":
            # What Cloud's runs endpoint checks before it stores a report.
            if body["thread_id"] not in self.threads:
                return 404, {"error": "Thread not found"}
            ids = {row["id"]: row for row in self.rows}
            if "message_id" in body and body["message_id"] not in ids:
                return 400, {"error": "message_id must belong to thread_id"}
            if "user_message_id" in body and (
                ids.get(body["user_message_id"], {}).get("content", {}).get("role")
                != "user"
            ):
                return 400, {"error": "user_message_id must name a user message"}
            self.reports.append(body)
            return 201, {"run_id": f"run_{len(self.reports)}"}
        return 404, {"error": "not found"}


def _text(row: dict[str, Any] | None) -> str:
    return "".join(
        part["text"]
        for part in (row or {"content": {"content": []}})["content"]["content"]
        if part["type"] == "text"
    )


def _user(request: Request) -> CloudUser | None:
    user = request.headers.get("x-user")
    return CloudUser(user_id=user, workspace_id="workspace") if user else None


def _durable(
    cloud: FakeCloud,
    *,
    threads: ThreadStore | None = None,
    run_context: Any = None,
    **options: Any,
):
    model = Model()
    finished = asyncio.Event()
    streams = create_resumable_stream_context(
        store=create_in_memory_resumable_stream_store(),
        on_finalize=lambda *_: finished.set(),
    )
    durable = DurableAGUI(
        Agent(FunctionModel(stream_function=model.stream)),
        streams=streams,
        threads=threads,
        run_context=run_context,
        cloud=AssistantCloudRuns(
            api_key="key",
            user=_user,
            base_url="http://cloud.test",
            send=cloud.send,
            **options,
        ),
    )
    return model, durable, finished


async def _start(
    durable: DurableAGUI,
    *,
    user: str | None = "user-1",
    run_id: str = "run-1",
    messages: list[dict[str, Any]] | None = None,
):
    run_input = {
        "threadId": "durable-1",
        "runId": run_id,
        "state": {},
        "messages": messages or [{"id": "u1", "role": "user", "content": "Hi"}],
        "tools": [],
        "context": [],
        "forwardedProps": {},
    }

    async def receive():
        return {"type": "http.request", "body": json.dumps(run_input).encode()}

    response = await durable.start_run(
        Request(
            {
                "type": "http",
                "method": "POST",
                "path": "/agent",
                "headers": [(b"x-user", user.encode())] if user else [],
            },
            receive,
        )
    )
    assert response.status_code == 200
    return response


async def _until(predicate, timeout: float = 5) -> None:
    deadline = asyncio.get_running_loop().time() + timeout
    while not predicate():
        assert asyncio.get_running_loop().time() < deadline, "condition not met"
        await asyncio.sleep(0.005)


def _run(scenario) -> None:
    asyncio.run(asyncio.wait_for(scenario(), timeout=20))


def test_the_server_holds_the_lease_and_stores_the_reply() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud, checkpoint_interval=0.02)
        running_at_end: list[bool] = []

        async def on_end() -> None:
            record = await durable.threads.get("durable-1")
            running_at_end.append(record.running)

        cloud.on_end = on_end
        # Nobody reads the response: the run does not need a browser.
        await _start(durable)

        # The reply is stored as soon as it has content, under the server's lease.
        await _until(lambda: _text(cloud.reply) == "".join(WORDS[:GATE_AFTER]))
        reply = cloud.reply
        assert reply["external_id"] not in ("run-1", None)
        assert reply["parent_id"] == "msg_1"
        assert reply["format"] == "aui/v0"
        assert reply["content"]["status"] == {"type": "running"}
        assert cloud.lease == {
            "status": "running",
            "parent_id": "msg_1",
            "message_id": reply["id"],
            "beats": 0,
        }
        method, path, _, headers = cloud.calls[0]
        assert (method, path) == ("GET", "/threads")
        assert headers == {
            "Authorization": "Bearer key",
            "Aui-User-Id": "user-1",
            "Aui-Workspace-Id": "workspace",
        }
        assert (await durable.get_thread("durable-1"))["running"] is True

        model.gate.set()
        await finished.wait()

        stream = await durable.resume_stream("durable-1")
        assert stream is not None
        events = [
            json.loads(frame.removeprefix(b"data: "))
            async for frame in stream
            if frame.startswith(b"data: ")
        ]
        start = next(event for event in events if event["type"] == "TEXT_MESSAGE_START")
        assert reply["external_id"] == start["messageId"]

        assert _text(cloud.reply) == "".join(WORDS)
        assert cloud.reply["content"]["status"] == {"type": "complete", "reason": "unknown"}
        assert cloud.lease["status"] == "ended"
        assert cloud.lease["reason"] == "done"
        # Cloud had the reply and the ended lease before the thread read as not running.
        assert running_at_end == [True]
        assert (await durable.get_thread("durable-1"))["running"] is False

    _run(scenario)


def test_a_run_that_stops_for_approval_stores_its_interrupt() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()

        async def stream(
            messages: list[ModelMessage], info: AgentInfo
        ) -> AsyncIterator[str | DeltaToolCalls]:
            yield "Deleting it."
            yield {
                0: DeltaToolCall(
                    name="delete_file", json_args='{"path": "a.txt"}', tool_call_id="call-1"
                )
            }

        agent = Agent(
            FunctionModel(stream_function=stream),
            output_type=[str, DeferredToolRequests],
        )

        @agent.tool_plain(requires_approval=True)
        def delete_file(path: str) -> str:
            return path

        durable = DurableAGUI(
            agent,
            cloud=AssistantCloudRuns(
                api_key="key", user=_user, base_url="http://cloud.test", send=cloud.send
            ),
        )
        response = await _start(durable)

        # What a tab following the run receives, and the reply stored when RUN_FINISHED reached it.
        events: list[dict[str, Any]] = []
        lease_at_finish: list[str] = []
        async for chunk in response.body_iterator:
            text = chunk.decode() if isinstance(chunk, bytes) else chunk
            for line in text.splitlines():
                if line.startswith("data: "):
                    events.append(json.loads(line.removeprefix("data: ")))
                    if events[-1]["type"] == "RUN_FINISHED":
                        lease_at_finish.append(cloud.lease["status"])

        assert events[-1]["outcome"]["type"] == "interrupt"
        # Cloud had the settled reply before the run's end reached the tab.
        assert lease_at_finish == ["ended"]
        stored = cloud.reply["content"]
        assert stored["status"] == {"type": "requires-action", "reason": "interrupt"}
        (interrupt,) = stored["metadata"]["custom"]["agui"]["interrupts"]
        assert interrupt["toolCallId"] == "call-1"
        tool_call = next(part for part in stored["content"] if part["type"] == "tool-call")
        assert tool_call["approval"]["id"] == interrupt["id"]

        # The stored reply is the one folded from the frames the tab received;
        # tests/fixtures/ag_ui_stored_reply.json holds that fold to the tab's.
        folder = AgUiMessageFolder()
        for event in events:
            folder.add(event)
        assert stored == folder.message("done")

        # The transcript names the reply as Cloud does, and folds back to it.
        record = await durable.threads.get("durable-1")
        assert record.messages[1]["id"] == cloud.reply["external_id"]
        repaired = AgUiMessageFolder()
        for event in _reply_events(record.messages[1:]):
            repaired.add(event)
        # History keeps tool arguments as compact JSON, so they come back parsed.
        repaired_reply = repaired.message("done")
        repaired_call = repaired_reply["content"][1]
        assert repaired_call.pop("args") == json.loads(tool_call.pop("argsText"))
        assert repaired_reply == stored

    _run(scenario)


def test_a_cancelled_run_stores_its_partial_reply_and_ends_the_lease() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        _, durable, finished = _durable(cloud, checkpoint_interval=0.02)
        await _start(durable)
        await _until(lambda: _text(cloud.reply) == "".join(WORDS[:GATE_AFTER]))

        assert await durable.cancel("durable-1", "run-1") is True
        await finished.wait()

        assert _text(cloud.reply) == "".join(WORDS[:GATE_AFTER])
        assert cloud.reply["content"]["status"] == {
            "type": "incomplete",
            "reason": "cancelled",
        }
        assert cloud.lease["reason"] == "cancelled"

    _run(scenario)


def test_a_run_that_fails_before_any_content_stores_its_error() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()

        async def stream(
            messages: list[ModelMessage], info: AgentInfo
        ) -> AsyncIterator[str]:
            raise RuntimeError("model unavailable")
            yield ""

        durable = DurableAGUI(
            Agent(FunctionModel(stream_function=stream)),
            cloud=AssistantCloudRuns(
                api_key="key", user=_user, base_url="http://cloud.test", send=cloud.send
            ),
        )
        response = await _start(durable)
        events: list[dict[str, Any]] = []
        async for chunk in response.body_iterator:
            text = chunk.decode() if isinstance(chunk, bytes) else chunk
            for line in text.splitlines():
                if line.startswith("data: "):
                    events.append(json.loads(line.removeprefix("data: ")))
        await _until(lambda: cloud.reports)

        # The tab needs the id before the run ends.
        assert [event["type"] for event in events][-3:] == [
            "TEXT_MESSAGE_START",
            "TEXT_MESSAGE_END",
            "RUN_ERROR",
        ]
        folder = AgUiMessageFolder()
        for event in events:
            folder.add(event)

        reply = cloud.reply
        assert reply is not None
        assert reply["parent_id"] == "msg_1"
        # A tab that saw the run fail stores the reply under the same id.
        assert reply["external_id"] == folder.message_id
        assert reply["content"] == folder.message("error")
        assert reply["content"]["content"] == []
        assert reply["content"]["status"] == {
            "type": "incomplete",
            "reason": "error",
            "error": "model unavailable",
        }
        assert cloud.lease["reason"] == "error"
        (report,) = cloud.reports
        assert report["message_id"] == reply["id"]
        assert "first_token_ms" not in report

    _run(scenario)


def test_the_lease_waits_for_the_browser_to_store_the_message() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        model, durable, finished = _durable(cloud)
        await _start(durable)
        await _until(lambda: cloud.paths("POST").count("POST /threads/thread_1/runs") > 1)
        assert cloud.leases == {}

        cloud.add_user_message()
        await _until(lambda: cloud.reply is not None)
        model.gate.set()
        await finished.wait()

        assert _text(cloud.reply) == "".join(WORDS)
        assert cloud.lease["reason"] == "done"

    _run(scenario)


class OfflineWrites(FakeCloud):
    """Refuses the run's writes under its lease while `offline` is set."""

    offline = False

    async def send(self, method, url, headers, body):
        if self.offline and "/messages" in url and "lease_id" in (body or {}):
            self.calls.append((method, url, body, dict(headers)))
            return 503, {"error": "unavailable"}
        return await super().send(method, url, headers, body)


def _client(durable: DurableAGUI) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=Starlette(routes=durable.routes())),
        base_url="http://test",
    )


async def _drain(response: Any) -> None:
    async for _ in response.body_iterator:
        pass


def _writes(cloud: FakeCloud) -> int:
    return sum(call[0] in ("POST", "PUT") and "/messages" in call[1] for call in cloud.calls)


@pytest.mark.parametrize("lost", ["restart", "retry_for"])
def test_a_reply_cloud_lost_is_repaired_when_the_thread_loads(
    tmp_path, monkeypatch, lost
) -> None:
    monkeypatch.setattr(cloud_module, "_STALE_AFTER_MS", 300)

    async def scenario() -> None:
        cloud = OfflineWrites(heartbeat_interval_ms=40)
        cloud.add_user_message()
        path = tmp_path / "threads.db"
        model, durable, finished = _durable(
            cloud, threads=SqliteThreadStore(path), retry_for=0, checkpoint_interval=0.02
        )
        await _start(durable)
        if lost == "restart":
            # A checkpoint reached Cloud, then the server stopped before the rest did.
            await _until(lambda: _text(cloud.reply) == "".join(WORDS[:GATE_AFTER]))
        cloud.offline = True
        model.gate.set()
        await finished.wait()
        assert _text(cloud.reply) != "".join(WORDS)
        cloud.offline = False
        if lost == "restart":
            _, durable, _ = _durable(cloud, threads=SqliteThreadStore(path))

        async with _client(durable) as client:
            async def load() -> None:
                response = await client.get(
                    "/threads/durable-1", headers={"x-user": "user-1"}
                )
                assert response.status_code == 200
                await asyncio.gather(*_settling)

            # A lease heard from just now may still be writing the reply: the repair waits until it reads as interrupted.
            writes = _writes(cloud)
            lists = cloud.paths().count("GET /threads/thread_1/messages")
            response = await client.get("/threads/durable-1", headers={"x-user": "user-1"})
            assert response.status_code == 200
            await _until(
                lambda: cloud.paths().count("GET /threads/thread_1/messages") > lists
            )
            assert _writes(cloud) == writes
            await _until(lambda: _text(cloud.reply) == "".join(WORDS))
            assert cloud.reply["content"]["status"]["type"] == "complete"
            assert cloud.reply["parent_id"] == "msg_1"
            record = await durable.threads.get("durable-1")
            assert record.messages[1]["id"] == cloud.reply["external_id"]

            calls = len(cloud.calls)
            await load()
            assert len(cloud.calls) == calls

    _run(scenario)


def test_a_reply_lost_before_a_newer_run_is_repaired_when_it_starts() -> None:
    async def scenario() -> None:
        cloud = OfflineWrites()
        cloud.add_user_message()
        cloud.offline = True
        model, durable, finished = _durable(cloud, retry_for=0)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        assert cloud.reply is None
        cloud.offline = False
        cloud.quiet(60)
        lost = (await durable.threads.get("durable-1")).messages[1]

        cloud.add_user_message("u2")
        finished.clear()
        await _start(
            durable,
            run_id="run-2",
            messages=[
                {"id": "u1", "role": "user", "content": "Hi"},
                lost,
                {"id": "u2", "role": "user", "content": "Again"},
            ],
        )
        await finished.wait()
        await _until(lambda: len(cloud.rows) == 4)
        replies = {row["external_id"]: row for row in cloud.rows[2:]}
        assert _text(replies[lost["id"]]) == "".join(WORDS)
        assert replies[lost["id"]]["parent_id"] == "msg_1"
        assert replies[lost["id"]]["content"]["status"]["type"] == "complete"
        newer = next(row for key, row in replies.items() if key != lost["id"])
        assert newer["parent_id"] == "msg_2"

    _run(scenario)


def test_a_reply_still_retrying_when_a_newer_run_starts_is_repaired_once_it_gives_up() -> None:
    async def scenario() -> None:
        cloud = OfflineWrites()
        cloud.add_user_message()
        cloud.offline = True
        model, durable, finished = _durable(cloud, retry_for=1.5, settle_timeout=0.05)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        lost = (await durable.threads.get("durable-1")).messages[1]

        cloud.add_user_message("u2")
        finished.clear()
        await _start(
            durable,
            run_id="run-2",
            messages=[
                {"id": "u1", "role": "user", "content": "Hi"},
                lost,
                {"id": "u2", "role": "user", "content": "Again"},
            ],
        )
        await finished.wait()
        await _until(
            lambda: any(row["external_id"] == lost["id"] for row in cloud.rows),
            timeout=10,
        )
        repaired = next(row for row in cloud.rows if row["external_id"] == lost["id"])
        assert _text(repaired) == "".join(WORDS)
        assert repaired["parent_id"] == "msg_1"

    _run(scenario)


def test_a_reasoning_only_reply_is_repaired_under_its_run_id() -> None:
    async def scenario() -> None:
        cloud = OfflineWrites()
        cloud.add_user_message()
        cloud.offline = True
        thought = asyncio.Event()

        async def stream(
            messages: list[ModelMessage], info: AgentInfo
        ) -> AsyncIterator[DeltaThinkingCalls]:
            yield {0: DeltaThinkingPart(content="thinking", signature="sig")}
            thought.set()
            await asyncio.Event().wait()

        durable = DurableAGUI(
            Agent(FunctionModel(stream_function=stream)),
            cloud=AssistantCloudRuns(
                api_key="key",
                user=_user,
                base_url="http://cloud.test",
                send=cloud.send,
                retry_for=0,
            ),
        )
        response = await _start(durable)
        drained = asyncio.create_task(_drain(response))
        await thought.wait()
        # Stopped while thinking: the reply has no message id, so Cloud knows it by the run id.
        assert await durable.cancel("durable-1", owner=None)
        await drained
        await asyncio.gather(*_settling)
        assert len(cloud.rows) == 1
        cloud.offline = False
        cloud.quiet(60)

        async with _client(durable) as client:
            await client.get("/threads/durable-1", headers={"x-user": "user-1"})
            await asyncio.gather(*_settling)
        (row,) = cloud.rows[1:]
        assert row["external_id"] == "run-1"
        assert row["content"]["content"][0]["type"] == "reasoning"
        assert row["content"]["content"][0]["text"] == "thinking"

    _run(scenario)


def test_a_repair_refused_for_a_missing_parent_is_tried_again() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        model, durable, finished = _durable(cloud, retry_for=0, open_timeout=0.05)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        await asyncio.gather(*_settling)

        async with _client(durable) as client:
            async def load() -> None:
                await client.get("/threads/durable-1", headers={"x-user": "user-1"})
                await asyncio.gather(*_settling)

            await load()
            assert cloud.reply is None
            # The browser stores the user message late.
            cloud.add_user_message()
            await load()
        assert _text(cloud.reply) == "".join(WORDS)

    _run(scenario)


def test_a_repair_waiting_on_a_regenerated_run_drops_the_replaced_reply(
    monkeypatch,
) -> None:
    monkeypatch.setattr(cloud_module, "_STALE_AFTER_MS", 300)

    async def scenario() -> None:
        cloud = OfflineWrites(heartbeat_interval_ms=40)
        cloud.add_user_message()
        cloud.offline = True
        model, durable, finished = _durable(cloud, retry_for=0)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        cloud.offline = False

        lists = cloud.paths().count("GET /threads/thread_1/messages")
        async with _client(durable) as client:
            response = await client.get("/threads/durable-1", headers={"x-user": "user-1"})
            assert response.status_code == 200
        # The lost reply's lease is still live, so the repair waits.
        await _until(lambda: cloud.paths().count("GET /threads/thread_1/messages") > lists)
        assert cloud.reply is None
        finished.clear()
        await _start(durable, run_id="run-2")
        await finished.wait()
        await asyncio.gather(*_settling)
        assert len(cloud.rows) == 2
        assert cloud.reply["external_id"] == (
            await durable.threads.get("durable-1")
        ).messages[1]["id"]

    _run(scenario)


@pytest.mark.parametrize("edit", ["content", "metadata"])
def test_a_run_that_edits_an_earlier_message_does_not_repair_its_reply(edit) -> None:
    async def scenario() -> None:
        cloud = OfflineWrites()
        cloud.add_user_message()
        cloud.offline = True
        model, durable, finished = _durable(cloud, retry_for=0)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        cloud.offline = False
        cloud.quiet(60)
        lost = (await durable.threads.get("durable-1")).messages[1]

        # The same message id, edited: the lost reply answered the old message.
        user = {"id": "u1", "role": "user", "content": "Hi"}
        if edit == "content":
            user["content"] = "Hi, edited"
        else:
            lost = {**lost, "metadata": {"custom": {"agui": {"interrupts": []}}}}
        cloud.add_user_message("u2")
        finished.clear()
        await _start(
            durable,
            run_id="run-2",
            messages=[user, lost, {"id": "u2", "role": "user", "content": "Again"}],
        )
        await finished.wait()
        await asyncio.gather(*_settling)
        assert all(row["external_id"] != lost["id"] for row in cloud.rows)

    _run(scenario)


def test_a_regenerated_reply_does_not_repair_the_one_it_replaces() -> None:
    async def scenario() -> None:
        cloud = OfflineWrites()
        cloud.add_user_message()
        cloud.offline = True
        model, durable, finished = _durable(cloud, retry_for=0)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        cloud.offline = False
        cloud.quiet(60)

        finished.clear()
        await _start(durable, run_id="run-2")
        await finished.wait()
        await asyncio.gather(*_settling)
        assert len(cloud.rows) == 2
        assert cloud.reply["external_id"] == (
            await durable.threads.get("durable-1")
        ).messages[1]["id"]

    _run(scenario)


def test_a_run_whose_message_never_reaches_cloud_stores_nothing() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        model, durable, finished = _durable(cloud, open_timeout=0.05)
        model.gate.set()
        await _start(durable)
        await finished.wait()

        assert cloud.paths("POST").count("POST /threads/thread_1/runs") == 1
        assert cloud.rows == []
        assert cloud.leases == {}
        thread = await durable.get_thread("durable-1")
        assert thread["running"] is False
        assert thread["messages"][-1]["content"] == "".join(WORDS)

    _run(scenario)


def test_a_request_without_a_cloud_user_calls_nothing() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud)
        model.gate.set()
        await _start(durable, user=None)
        await finished.wait()

        assert cloud.calls == []

    _run(scenario)


def test_a_failing_cloud_never_fails_the_run() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        cloud.fail = 503
        model, durable, finished = _durable(cloud, settle_timeout=0.05)
        model.gate.set()
        await _start(durable)
        await asyncio.wait_for(finished.wait(), timeout=3)

        thread = await durable.get_thread("durable-1")
        assert thread["running"] is False
        assert thread["messages"][-1]["content"] == "".join(WORDS)

    _run(scenario)


def test_a_run_that_lost_its_lease_writes_no_more() -> None:
    async def scenario() -> None:
        cloud = FakeCloud(heartbeat_interval_ms=20)
        cloud.add_user_message()
        model, durable, finished = _durable(cloud, checkpoint_interval=0.02)
        await _start(durable)
        await _until(lambda: _text(cloud.reply) == "".join(WORDS[:GATE_AFTER]))

        # A newer run took the thread.
        cloud.lease["status"] = "ended"
        cloud.lease["reason"] = "superseded"
        superseded = len(cloud.calls)
        heartbeat = "POST /threads/thread_1/runs/lease_1/heartbeat"
        await _until(lambda: heartbeat in cloud.paths()[superseded:])

        model.gate.set()
        await finished.wait()

        thread_writes = [
            f"{method} {path}"
            for method, path, _, _ in cloud.calls[superseded:]
            if method != "GET" and path.startswith("/threads/")
        ]
        assert thread_writes == [heartbeat]
        assert _text(cloud.reply) == "".join(WORDS[:GATE_AFTER])
        assert cloud.lease["reason"] == "superseded"
        assert (await durable.get_thread("durable-1"))["running"] is False

    _run(scenario)


def test_a_quiet_run_heartbeats_on_the_servers_interval() -> None:
    async def scenario() -> None:
        cloud = FakeCloud(heartbeat_interval_ms=20)
        cloud.add_user_message()
        model, durable, finished = _durable(cloud)
        await _start(durable)
        await _until(lambda: cloud.reply is not None)
        await _until(lambda: cloud.lease["beats"] >= 2)
        # Nothing new to store: the reply was written once.
        assert cloud.reply["writes"] == 1

        model.gate.set()
        await finished.wait()
        assert cloud.lease["reason"] == "done"

    _run(scenario)


def test_a_run_follows_a_heartbeat_interval_cloud_changes() -> None:
    async def scenario() -> None:
        cloud = FakeCloud(heartbeat_interval_ms=20)
        cloud.add_user_message()
        model, durable, finished = _durable(cloud)
        await _start(durable)
        await _until(lambda: bool(cloud.leases) and cloud.lease["beats"] >= 1)
        # The next beat answers with a long interval, and the run slows down to it.
        cloud.heartbeat_interval_ms = 600_000
        beats = cloud.lease["beats"]
        await _until(lambda: cloud.lease["beats"] > beats)
        beats = cloud.lease["beats"]
        await asyncio.sleep(0.2)
        assert cloud.lease["beats"] == beats

        model.gate.set()
        await finished.wait()

    _run(scenario)


def test_a_hanging_cloud_does_not_hold_the_end_of_the_run() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud, settle_timeout=0.05)
        await _start(durable)
        await _until(lambda: cloud.reply is not None)

        cloud.stall = asyncio.Event()
        model.gate.set()
        await asyncio.wait_for(finished.wait(), timeout=2)
        assert (await durable.get_thread("durable-1"))["running"] is False
        assert cloud.lease["status"] == "running"

        # Cloud answers again: the reply and the end still reach it.
        cloud.stall.set()
        cloud.stall = None
        await _until(lambda: cloud.lease["status"] == "ended")
        assert cloud.lease["reason"] == "done"
        assert _text(cloud.reply) == "".join(WORDS)

    _run(scenario)


def test_cloud_runs_needs_one_way_to_authenticate() -> None:
    with pytest.raises(ValueError):
        AssistantCloudRuns(api_key="key")
    with pytest.raises(ValueError):
        AssistantCloudRuns(api_key="key", user=_user, headers=lambda request: {})
    AssistantCloudRuns(headers=lambda request: {"Authorization": "Bearer token"})


def test_the_default_sender_speaks_json_over_http() -> None:
    import http.server

    from assistant_stream.pydantic_ai.cloud import _send_blocking

    seen: list[tuple[str, str, dict[str, str], Any]] = []

    class Handler(http.server.BaseHTTPRequestHandler):
        def _answer(self) -> None:
            length = int(self.headers.get("content-length") or 0)
            body = json.loads(self.rfile.read(length)) if length else None
            seen.append((self.command, self.path, dict(self.headers), body))
            status = 409 if self.path.endswith("/gone") else 201
            payload = json.dumps(
                {"error": "run_ended"} if status == 409 else {"lease_id": "l1"}
            ).encode()
            self.send_response(status)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        do_GET = do_POST = do_PUT = _answer

        def log_message(self, *args: Any) -> None:
            pass

    server = http.server.HTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        base = f"http://127.0.0.1:{server.server_port}"
        headers = {"Authorization": "Bearer key"}
        assert _send_blocking("POST", f"{base}/v1/runs", headers, {"a": 1}) == (
            201,
            {"lease_id": "l1"},
        )
        assert _send_blocking("GET", f"{base}/v1/threads?x=1", headers, None)[0] == 201
        # An error status comes back with its body, not as an exception.
        assert _send_blocking("POST", f"{base}/v1/gone", headers, {}) == (
            409,
            {"error": "run_ended"},
        )
    finally:
        server.shutdown()
        server.server_close()

    method, path, sent, body = seen[0]
    assert (method, path, body) == ("POST", "/v1/runs", {"a": 1})
    assert sent["Authorization"] == "Bearer key"
    assert sent["Content-Type"] == "application/json"
    assert sent["User-Agent"] == "assistant-stream-python"
    assert seen[1][3] is None


def test_a_slow_cloud_does_not_hold_the_default_thread_pool() -> None:
    """Cloud requests run on a pool of their own, so the thread store's
    calls (the loop's default pool) never queue behind them."""
    import http.server

    from assistant_stream.pydantic_ai import cloud as cloud_module

    release = threading.Event()

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            release.wait(5)
            self.send_response(200)
            self.send_header("content-length", "2")
            self.end_headers()
            self.wfile.write(b"{}")

        def log_message(self, *args: Any) -> None:
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    async def scenario() -> list[str]:
        loop = asyncio.get_running_loop()
        loop.set_default_executor(
            __import__("concurrent.futures").futures.ThreadPoolExecutor(max_workers=1)
        )
        url = f"http://127.0.0.1:{server.server_port}/v1/threads"
        slow = [
            asyncio.create_task(cloud_module._send("GET", url, {}, None))
            for _ in range(3)
        ]
        await asyncio.sleep(0.05)
        # The default pool's one worker is free while three Cloud calls hang.
        name = await asyncio.wait_for(
            asyncio.to_thread(lambda: threading.current_thread().name), timeout=1
        )
        release.set()
        assert [status for status, _ in await asyncio.gather(*slow)] == [200] * 3
        return [name]

    try:
        (name,) = asyncio.run(scenario())
    finally:
        release.set()
        server.shutdown()
        server.server_close()
    assert not name.startswith("assistant-cloud")


def test_a_run_that_continues_after_a_tool_result_answers_the_assistant_message() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        cloud.rows.append(
            {
                "id": "msg_2",
                "external_id": "a1",
                "parent_id": "msg_1",
                "content": {"role": "assistant", "content": []},
            }
        )
        model, durable, finished = _durable(cloud)
        model.gate.set()
        await _start(
            durable,
            messages=[
                {"id": "u1", "role": "user", "content": "Hi"},
                {
                    "id": "a1",
                    "role": "assistant",
                    "toolCalls": [
                        {
                            "id": "call-1",
                            "type": "function",
                            "function": {"name": "pick", "arguments": "{}"},
                        }
                    ],
                },
                {"id": "t1", "role": "tool", "toolCallId": "call-1", "content": "ok"},
            ],
        )
        await finished.wait()
        assert cloud.lease["parent_id"] == "msg_2"
        assert cloud.lease["reason"] == "done"
        assert cloud.rows[-1]["parent_id"] == "msg_2"
        assert _text(cloud.rows[-1]) == "".join(WORDS)

    _run(scenario)


def test_a_message_loaded_from_cloud_is_named_by_its_cloud_id() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message(external_id="another-id")
        model, durable, finished = _durable(cloud)
        model.gate.set()
        await _start(
            durable, messages=[{"id": "msg_1", "role": "user", "content": "Hi"}]
        )
        await finished.wait()
        assert cloud.lease["parent_id"] == "msg_1"
        assert _text(cloud.reply) == "".join(WORDS)

    _run(scenario)


def test_a_settled_reply_is_stored_again_until_cloud_takes_it() -> None:
    """A failed final write must not leave a truncated reply: nobody else
    stores it when no tab is open."""

    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(
            cloud, settle_timeout=0.05, checkpoint_interval=0.02
        )
        await _start(durable)
        await _until(lambda: _text(cloud.reply) == "".join(WORDS[:GATE_AFTER]))

        cloud.fail = 503
        model.gate.set()
        await finished.wait()
        assert _text(cloud.reply) == "".join(WORDS[:GATE_AFTER])
        assert cloud.lease["status"] == "running"

        cloud.fail = None
        await _until(lambda: cloud.lease["status"] == "ended", timeout=10)
        assert cloud.lease["reason"] == "done"
        assert _text(cloud.reply) == "".join(WORDS)
        assert cloud.reply["content"]["status"] == {"type": "complete", "reason": "unknown"}

    _run(scenario)


def test_a_settle_cloud_refuses_for_good_is_not_tried_again() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(
            cloud, settle_timeout=0.05, checkpoint_interval=0.02
        )
        await _start(durable)
        await _until(lambda: _text(cloud.reply) == "".join(WORDS[:GATE_AFTER]))

        cloud.fail = 403
        model.gate.set()
        await finished.wait()
        refused = len(cloud.paths())
        # The first retry of a failed settle comes after one second.
        await asyncio.sleep(1.3)
        assert len(cloud.paths()) == refused

    _run(scenario)


def test_a_run_started_while_cloud_fails_is_stored_once_cloud_answers() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        cloud.fail = 503
        model, durable, finished = _durable(cloud, settle_timeout=0.05)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        assert cloud.reply is None

        cloud.fail = None
        await _until(lambda: bool(cloud.leases) and cloud.lease["status"] == "ended")
        assert _text(cloud.reply) == "".join(WORDS)

    _run(scenario)


def test_a_superseded_run_does_not_open_a_lease_once_cloud_answers(caplog) -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        open_run = "POST /threads/thread_1/runs"
        model, durable, finished = _durable(cloud, settle_timeout=0.05)
        await _start(durable)
        await _until(lambda: open_run in cloud.paths())

        cloud.fail = 503
        cloud.add_user_message()
        await _until(lambda: cloud.paths().count(open_run) >= 2)
        model.gate.set()
        await finished.wait()

        await _start(durable, run_id="run-2", user=None)
        attempts = cloud.paths().count(open_run)
        cloud.fail = None
        await _until(
            lambda: cloud.paths().count(open_run) > attempts
            or "no longer current" in caplog.text
        )
        assert cloud.paths().count(open_run) == attempts
        assert cloud.reply is None

    caplog.set_level(logging.INFO, logger="assistant_stream.pydantic_ai.cloud")
    _run(scenario)


def test_a_failed_current_run_check_retries_before_opening_a_lease(monkeypatch) -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud, settle_timeout=0.05)
        run_state = durable.threads.run_state
        unavailable = True
        failed = asyncio.Event()

        async def read_state(thread_id):
            if unavailable:
                failed.set()
                raise OSError("thread store unavailable")
            return await run_state(thread_id)

        monkeypatch.setattr(durable.threads, "run_state", read_state)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        await _until(failed.is_set)
        assert "POST /threads/thread_1/runs" not in cloud.paths()

        unavailable = False
        await _until(lambda: bool(cloud.leases) and cloud.lease["status"] == "ended")
        assert _text(cloud.reply) == "".join(WORDS)

    _run(scenario)


def test_a_settled_run_is_reported_with_the_ids_the_reply_was_stored_under() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud)
        cloud.on_end = lambda: _no_report(cloud)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        await _until(lambda: bool(cloud.reports))

        (report,) = cloud.reports
        *_, (method, path, _, headers) = cloud.calls
        assert (method, path) == ("POST", "/runs")
        # The project key, as the user and workspace the reply was written as.
        assert headers == {
            "Authorization": "Bearer key",
            "Aui-User-Id": "user-1",
            "Aui-Workspace-Id": "workspace",
        }
        assert report["thread_id"] == "thread_1"
        assert report["status"] == "completed"
        assert "outcome_type" not in report
        assert report["message_id"] == cloud.reply["id"]
        # The browser stored the user message under its own id; the report names its Cloud id.
        assert report["user_message_id"] == "msg_1"
        assert report["model_id"] == "function::stream"
        (step,) = report["steps"]
        assert report["total_steps"] == 1
        assert step["input_tokens"] > 0 and step["output_tokens"] > 0
        # Pydantic AI 2.61 records no request time, so no `start_ms`.
        assert 0 <= step.get("start_ms", 0) <= step["end_ms"] <= report["duration_ms"]
        for key in _USAGE_KEYS:
            assert report[key] == step[key]
        assert 0 <= report["first_token_ms"] <= report["duration_ms"]
        assert "trace_id" not in report

    _run(scenario)


async def _no_report(cloud: FakeCloud) -> None:
    # The lease ends before the run is reported.
    assert cloud.reports == []


def test_a_cancelled_run_is_reported_as_aborted() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message(external_id="another-id")
        _, durable, finished = _durable(cloud, checkpoint_interval=0.02)
        await _start(
            durable, messages=[{"id": "msg_1", "role": "user", "content": "Hi"}]
        )
        await _until(lambda: _text(cloud.reply) == "".join(WORDS[:GATE_AFTER]))

        assert await durable.cancel("durable-1", "run-1") is True
        await finished.wait()
        await _until(lambda: bool(cloud.reports))

        (report,) = cloud.reports
        assert report["status"] == "incomplete"
        assert report["outcome_type"] == "aborted"
        assert report["message_id"] == cloud.reply["id"]
        # A message loaded from Cloud is named by its Cloud id, with no lookup.
        assert report["user_message_id"] == "msg_1"
        assert "GET /threads/thread_1/messages" not in cloud.paths()

    _run(scenario)


def test_a_run_inside_a_trace_reports_its_trace_id() -> None:
    from contextlib import asynccontextmanager

    from opentelemetry import trace
    from opentelemetry.trace import NonRecordingSpan, SpanContext, TraceFlags

    @asynccontextmanager
    async def traced(request, run_input):
        span = NonRecordingSpan(
            SpanContext(
                trace_id=int(TRACE_ID, 16),
                span_id=0xB7AD6B7169203331,
                is_remote=False,
                trace_flags=TraceFlags(TraceFlags.SAMPLED),
            )
        )
        with trace.use_span(span):
            yield None

    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud, run_context=traced)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        await _until(lambda: bool(cloud.reports))
        assert cloud.reports[0]["trace_id"] == TRACE_ID

    _run(scenario)


def test_a_run_whose_lease_never_opened_is_reported_without_a_reply() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        model, durable, finished = _durable(cloud, open_timeout=0.05)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        await _until(lambda: bool(cloud.reports))

        (report,) = cloud.reports
        assert report["status"] == "completed"
        # Cloud has no message to link the run to.
        assert "message_id" not in report
        assert "user_message_id" not in report
        assert report["total_steps"] == 1

    _run(scenario)


def test_a_thread_stored_after_the_lease_gave_up_on_it_still_gets_the_report(
    caplog,
) -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        external = cloud.threads.pop("thread_1")
        cloud.add_user_message()
        model, durable, finished = _durable(cloud, open_timeout=0.05)
        await _start(durable)
        await _until(lambda: "has no thread" in caplog.text)

        # The browser stores the thread late, while the run still goes on.
        cloud.threads["thread_1"] = external
        model.gate.set()
        await finished.wait()
        await _until(lambda: bool(cloud.reports))

        assert cloud.leases == {}
        (report,) = cloud.reports
        assert report["thread_id"] == "thread_1"
        assert report["user_message_id"] == "msg_1"
        assert "message_id" not in report

    caplog.set_level(logging.WARNING, logger="assistant_stream.pydantic_ai.cloud")
    _run(scenario)


def test_telemetry_off_reports_nothing() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud, telemetry=False)
        model.gate.set()
        await _start(durable)
        await finished.wait()
        await _until(lambda: bool(cloud.leases) and cloud.lease["status"] == "ended")
        await asyncio.sleep(0.05)
        assert cloud.reports == []
        assert "POST /runs" not in cloud.paths()

    _run(scenario)


def test_a_refused_report_is_not_sent_again(caplog) -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        model, durable, finished = _durable(cloud)
        refused = asyncio.Event()

        async def refuse() -> None:
            cloud.fail = 503
            refused.set()

        cloud.on_end = refuse
        model.gate.set()
        await _start(durable)
        await finished.wait()
        await _until(lambda: "could not report the run" in caplog.text)
        cloud.fail = None
        await asyncio.sleep(0.05)
        assert cloud.paths().count("POST /runs") == 1
        assert (await durable.get_thread("durable-1"))["running"] is False

    caplog.set_level(logging.WARNING, logger="assistant_stream.pydantic_ai.cloud")
    _run(scenario)


def test_a_run_report_maps_how_the_run_ended() -> None:
    from pydantic_ai.messages import ModelResponse, TextPart
    from pydantic_ai.usage import RequestUsage

    def response(finish_reason: str | None, **usage: int) -> ModelResponse:
        return ModelResponse(
            parts=[TextPart("x")],
            usage=RequestUsage(**usage),
            model_name="gpt-test",
            provider_name="openai",
            finish_reason=finish_reason,
        )

    def ended(reason: str, *messages: ModelResponse, error: str | None = None):
        return run_report(
            thread_id="thread_1", reason=reason, error=error, messages=messages
        )

    assert ended("done", response("length")) == {
        "thread_id": "thread_1",
        "status": "incomplete",
        "outcome_type": "length",
        "model_id": "gpt-test",
        "provider": "openai",
        "provider_type": "openai",
        "input_tokens": 0,
        "output_tokens": 0,
        "reasoning_tokens": 0,
        "cached_input_tokens": 0,
        "steps": [
            {
                "input_tokens": 0,
                "output_tokens": 0,
                "reasoning_tokens": 0,
                "cached_input_tokens": 0,
                "finish_reason": "length",
            }
        ],
        "total_steps": 1,
    }
    assert ended("done", response("content_filter"))["outcome_type"] == "content_filter"
    assert ended("cancelled", response("stop"))["outcome_type"] == "aborted"
    # Step times are from `started_at`; one past the longest run Cloud takes is left out.
    timed = run_report(
        thread_id="t",
        reason="done",
        messages=[response("stop")],
        started_at=time.time() - 2,
    )["steps"][0]
    assert 2000 <= timed["end_ms"] < 60_000
    failed = ended("error", error="boom " * 1000)
    assert (failed["status"], len(failed["error"])) == ("error", 2048)
    assert "steps" not in failed and "error" not in ended("done")
    # Usage is summed over the steps.
    summed = ended(
        "done",
        response("tool_call", input_tokens=10, output_tokens=2, cache_read_tokens=4),
        response("stop", input_tokens=20, output_tokens=3, output_reasoning_tokens=1),
    )
    assert summed["status"] == "completed"
    assert [summed[key] for key in _USAGE_KEYS] == [30, 5, 1, 4]
    assert summed["total_steps"] == 2
    assert [step["finish_reason"] for step in summed["steps"]] == ["tool_call", "stop"]
    # A trace id goes only in the form Cloud links: 32 hex digits.
    assert "trace_id" not in run_report(thread_id="t", reason="done", trace_id="ABC")
    traced = run_report(thread_id="t", reason="done", trace_id=TRACE_ID.upper())
    assert traced["trace_id"] == TRACE_ID


def test_a_delayed_open_from_a_replaced_run_cannot_supersede_the_newer_run() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        first_open_in_flight = asyncio.Event()
        release_first_open = asyncio.Event()
        first_sequence: int | None = None
        real_send = cloud.send

        async def racing_send(
            method: str, url: str, headers: dict[str, str], body: Any
        ) -> tuple[int, Any]:
            nonlocal first_sequence
            path = urllib.parse.urlsplit(url).path.removeprefix("/v1")
            if method == "POST" and path == "/threads/thread_1/runs" and first_sequence is None:
                # Hold Run 1's POST after it already passed local `is_current()`.
                first_sequence = body["sequence"]
                first_open_in_flight.set()
                await release_first_open.wait()
            return await real_send(method, url, headers, body)

        model = Model()
        durable = DurableAGUI(
            Agent(FunctionModel(stream_function=model.stream)),
            cloud=AssistantCloudRuns(
                api_key="key",
                user=_user,
                base_url="http://cloud.test",
                send=racing_send,
                checkpoint_interval=0.02,
            ),
        )
        first_response = await _start(durable, run_id="run-1")
        first_drain = asyncio.create_task(_drain(first_response))
        await first_open_in_flight.wait()

        # Run 2 replaces Run 1 and opens its lease on Cloud first with a higher sequence.
        second_response = await _start(durable, run_id="run-2")
        second_drain = asyncio.create_task(_drain(second_response))
        await _until(lambda: len(cloud.leases) == 1)
        (second_lease_id,) = cloud.leases.keys()
        assert cloud.lease_sequences[second_lease_id] > first_sequence

        # Release delayed Run 1's POST: Cloud refuses it with 409 run_superseded and leaves Run 2 intact.
        release_first_open.set()
        model.gate.set()
        await asyncio.gather(first_drain, second_drain)
        await asyncio.gather(*_settling)

        assert list(cloud.leases.keys()) == [second_lease_id]
        assert cloud.leases[second_lease_id]["status"] == "ended"
        assert cloud.leases[second_lease_id]["reason"] == "done"
        open_calls = [
            call for call in cloud.calls if call[0] == "POST" and call[1] == "/threads/thread_1/runs"
        ]
        assert len(open_calls) == 2
        # Run 2 arrived first with the higher sequence; delayed Run 1 arrived second and was refused.
        assert open_calls[0][2]["sequence"] > open_calls[1][2]["sequence"]
        assert open_calls[1][2]["sequence"] == first_sequence

    _run(scenario)


def test_sequence_falls_back_when_cloud_predates_v0_2_14() -> None:
    async def scenario() -> None:
        cloud = FakeCloud()
        cloud.add_user_message()
        real_send = cloud.send

        async def pre_v0_2_14_send(
            method: str, url: str, headers: dict[str, str], body: Any
        ) -> tuple[int, Any]:
            path = urllib.parse.urlsplit(url).path.removeprefix("/v1")
            if method == "POST" and path == "/threads/thread_1/runs" and isinstance(body, dict) and "sequence" in body:
                cloud.calls.append((method, path, body, dict(headers)))
                return 400, {"error": "Schema validation error"}
            return await real_send(method, url, headers, body)

        model = Model()
        durable = DurableAGUI(
            Agent(FunctionModel(stream_function=model.stream)),
            cloud=AssistantCloudRuns(
                api_key="key",
                user=_user,
                base_url="http://cloud.test",
                send=pre_v0_2_14_send,
                checkpoint_interval=0.02,
            ),
        )
        model.gate.set()
        response = await _start(durable, run_id="run-1")
        await _drain(response)
        await asyncio.gather(*_settling)

        assert cloud.lease["status"] == "ended"
        assert cloud.lease["reason"] == "done"
        assert list(cloud.lease_sequences.values()) == [None]
        assert _text(cloud.reply) == "".join(WORDS)
        open_calls = [
            call for call in cloud.calls if call[0] == "POST" and call[1] == "/threads/thread_1/runs"
        ]
        assert len(open_calls) == 2
        assert "sequence" in open_calls[0][2]
        assert "sequence" not in open_calls[1][2]

    _run(scenario)


def test_invalid_sequence_is_rejected() -> None:
    for bad in (0, -1, True, 2**53):
        with pytest.raises(ValueError, match="sequence"):
            cloud_module._valid_sequence(bad)
