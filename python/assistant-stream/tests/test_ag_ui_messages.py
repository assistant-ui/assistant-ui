"""AgUiMessageFolder: a run's AG-UI events become one aui/v0 assistant message."""

from __future__ import annotations

import json
from dataclasses import dataclass
from enum import Enum
from pathlib import Path
from typing import Any

import pytest

from assistant_stream.ag_ui_messages import AgUiMessageFolder


def _fold(events: list[Any]) -> AgUiMessageFolder:
    folder = AgUiMessageFolder()
    for event in events:
        folder.add(event)
    return folder


EVENTS = [
    {"type": "RUN_STARTED", "threadId": "t", "runId": "r"},
    {"type": "REASONING_MESSAGE_START", "messageId": "r1", "role": "reasoning"},
    {"type": "REASONING_MESSAGE_CONTENT", "messageId": "r1", "delta": "think"},
    {"type": "REASONING_MESSAGE_END", "messageId": "r1"},
    {"type": "TEXT_MESSAGE_START", "messageId": "m1", "role": "assistant"},
    {"type": "TEXT_MESSAGE_CONTENT", "messageId": "m1", "delta": "Look"},
    {"type": "TOOL_CALL_START", "toolCallId": "t1", "toolCallName": "search"},
    {"type": "TOOL_CALL_ARGS", "toolCallId": "t1", "delta": '{"q":'},
    {"type": "TOOL_CALL_ARGS", "toolCallId": "t1", "delta": '"x"}'},
    {"type": "TEXT_MESSAGE_CONTENT", "messageId": "m1", "delta": "ing"},
    {"type": "TOOL_CALL_END", "toolCallId": "t1"},
    {"type": "TOOL_CALL_START", "toolCallId": "t2", "toolCallName": "open"},
    {"type": "TOOL_CALL_ARGS", "toolCallId": "t2", "delta": '{"broken'},
]


def test_parts_keep_the_order_they_started_in() -> None:
    folder = _fold(EVENTS)

    message = folder.message(None)
    assert message == {
        "role": "assistant",
        "status": {"type": "running"},
        "content": [
            {
                "type": "reasoning",
                "text": "think",
                "providerMetadata": {"agui": {"reasoningId": "r1"}},
            },
            {"type": "text", "text": "Looking"},
            {
                "type": "tool-call",
                "toolCallId": "t1",
                "toolName": "search",
                "args": {"q": "x"},
            },
            {
                "type": "tool-call",
                "toolCallId": "t2",
                "toolName": "open",
                "argsText": '{"broken',
            },
        ],
        "metadata": {
            "unstable_annotations": [],
            "unstable_data": [],
            "steps": [],
            "custom": {"agui": {"messageId": "m1"}},
        },
    }


def test_the_end_reason_sets_the_status() -> None:
    folder = _fold(EVENTS)
    # A tool call without a result leaves the message waiting for it.
    assert folder.message("done")["status"] == {
        "type": "requires-action",
        "reason": "tool-calls",
    }
    assert folder.message("cancelled")["status"] == {
        "type": "incomplete",
        "reason": "cancelled",
    }

    folder.add({"type": "TOOL_CALL_RESULT", "toolCallId": "t1", "content": '{"n":1}'})
    folder.add({"type": "TOOL_CALL_RESULT", "toolCallId": "t2", "content": "plain"})
    done = folder.message("done")
    assert done["status"] == {"type": "complete", "reason": "unknown"}
    assert done["content"][2]["result"] == {"n": 1}
    assert done["content"][3]["result"] == "plain"

    assert folder.message("error")["status"] == {
        "type": "incomplete",
        "reason": "error",
        "error": "The run stopped before it finished.",
    }
    folder.add({"type": "RUN_ERROR", "message": "model down"})
    assert folder.error == "model down"
    assert folder.message("error")["status"]["error"] == "model down"


def test_version_changes_only_when_the_message_does() -> None:
    folder = AgUiMessageFolder()
    assert folder.empty
    assert folder.version == 0
    folder.add({"type": "RUN_STARTED", "threadId": "t", "runId": "r"})
    folder.add({"type": "STATE_SNAPSHOT", "snapshot": {}})
    assert folder.empty
    assert folder.version == 0

    folder.add({"type": "TEXT_MESSAGE_START", "messageId": "m1"})
    started = folder.version
    assert started > 0
    assert not folder.empty
    folder.add({"type": "TEXT_MESSAGE_END", "messageId": "m1"})
    assert folder.version == started
    folder.add({"type": "TEXT_MESSAGE_CONTENT", "messageId": "m1", "delta": "a"})
    assert folder.version > started


def test_chunk_events_and_a_tool_call_with_no_arguments() -> None:
    folder = _fold(
        [
            {"type": "TEXT_MESSAGE_CHUNK", "messageId": "m1", "delta": "a"},
            {"type": "TEXT_MESSAGE_CHUNK", "messageId": "m1", "delta": "b"},
            {"type": "TOOL_CALL_CHUNK", "toolCallId": "t1", "toolCallName": "now"},
            {"type": "TEXT_MESSAGE_CHUNK", "messageId": "m2", "delta": "c"},
        ]
    )
    assert folder.message(None)["content"] == [
        {"type": "text", "text": "ab"},
        # No arguments streamed: the tab stores the empty text it has.
        {"type": "tool-call", "toolCallId": "t1", "toolName": "now", "argsText": ""},
        {"type": "text", "text": "c"},
    ]


def test_a_subagent_with_no_tool_call_to_nest_under_shows_in_the_reply() -> None:
    folder = _fold(
        [
            {
                "type": "TEXT_MESSAGE_CONTENT",
                "messageId": "m1",
                "delta": "inner",
                "subagentRunId": "sub",
            },
            {"type": "TEXT_MESSAGE_CONTENT", "messageId": "m2", "delta": "outer"},
        ]
    )
    assert folder.message(None)["content"] == [
        {"type": "text", "text": "inner"},
        {"type": "text", "text": "outer"},
    ]


class _Type(Enum):
    TEXT_MESSAGE_CONTENT = "TEXT_MESSAGE_CONTENT"
    TOOL_CALL_START = "TOOL_CALL_START"


@dataclass
class _Event:
    type: _Type
    message_id: str | None = None
    delta: str | None = None
    tool_call_id: str | None = None
    tool_call_name: str | None = None


def test_event_objects_are_read_by_attribute() -> None:
    # The shape of `ag_ui.core` events: an enum type and snake_case fields.
    folder = _fold(
        [
            _Event(_Type.TEXT_MESSAGE_CONTENT, message_id="m1", delta="hi"),
            _Event(_Type.TOOL_CALL_START, tool_call_id="t1", tool_call_name="now"),
        ]
    )
    assert folder.message(None)["content"] == [
        {"type": "text", "text": "hi"},
        {"type": "tool-call", "toolCallId": "t1", "toolName": "now", "argsText": ""},
    ]


def test_the_reply_is_known_by_the_id_of_the_runs_first_message() -> None:
    folder = AgUiMessageFolder()
    assert folder.message_id is None
    # Reasoning has an id of its own, which a client does not adopt.
    folder.add({"type": "REASONING_MESSAGE_CONTENT", "messageId": "r1", "delta": "hm"})
    assert folder.message_id is None
    folder.add(
        {
            "type": "TOOL_CALL_START",
            "toolCallId": "c1",
            "toolCallName": "pick",
            "parentMessageId": "m1",
        }
    )
    folder.add({"type": "TEXT_MESSAGE_START", "messageId": "m2"})
    assert folder.message_id == "m1"

    text_first = AgUiMessageFolder()
    text_first.add({"type": "TEXT_MESSAGE_CONTENT", "messageId": "m2", "delta": "a"})
    assert text_first.message_id == "m2"


def test_chunks_that_name_no_message_or_tool_call_continue_the_last_one() -> None:
    folder = AgUiMessageFolder()
    folder.add({"type": "TEXT_MESSAGE_CHUNK", "messageId": "m1", "delta": "Hel"})
    folder.add({"type": "TEXT_MESSAGE_CHUNK", "delta": "lo"})
    folder.add(
        {
            "type": "TOOL_CALL_CHUNK",
            "toolCallId": "c1",
            "toolCallName": "pick",
            "delta": '{"a":',
        }
    )
    folder.add({"type": "TOOL_CALL_CHUNK", "delta": "1}"})
    content = folder.message("done")["content"]
    assert content[0] == {"type": "text", "text": "Hello"}
    assert content[1]["args"] == {"a": 1}
    # A chunk before any id has nothing to continue.
    lone = AgUiMessageFolder()
    lone.add({"type": "TEXT_MESSAGE_CHUNK", "delta": "x"})
    assert lone.empty


def test_a_tool_result_that_is_not_json_stays_text() -> None:
    folder = AgUiMessageFolder()
    folder.add({"type": "TOOL_CALL_START", "toolCallId": "c1", "toolCallName": "t"})
    folder.add({"type": "TOOL_CALL_RESULT", "toolCallId": "c1", "content": "NaN"})
    assert folder.message("done")["content"][0]["result"] == "NaN"


STORED_REPLY = json.loads(
    (Path(__file__).parent / "fixtures/ag_ui_stored_reply.json").read_text(
        encoding="utf-8"
    )
)


def _without_created_at(value: Any) -> Any:
    # A subagent's message is stamped with the clock of whoever stores it.
    if isinstance(value, list):
        return [_without_created_at(entry) for entry in value]
    if isinstance(value, dict):
        return {
            key: _without_created_at(entry)
            for key, entry in value.items()
            if key != "createdAt"
        }
    return value


@pytest.mark.parametrize(
    "case", STORED_REPLY["cases"], ids=[case["name"] for case in STORED_REPLY["cases"]]
)
def test_the_reply_is_stored_as_a_tab_stores_it(case: dict[str, Any]) -> None:
    # A tab running useAgUiRuntime stores this reply for the same events
    # (packages/react-ag-ui/src/useAgUiRuntime.cloud-run-leases.test.tsx), so a
    # reload reads and replays either the same. The end reason is the one
    # AssistantCloudRuns passes.
    folder = _fold(case["events"])
    message = folder.message("error" if folder.error else "done")

    assert (
        _without_created_at(
            {
                "status": message["status"],
                "content": message["content"],
                "metadata": {"custom": message["metadata"]["custom"]},
            }
        )
        == case["stored"]
    )


def test_a_signature_lands_only_on_a_reasoning_block() -> None:
    folder = _fold(
        [
            {"type": "REASONING_MESSAGE_START", "messageId": "r1"},
            {"type": "TOOL_CALL_START", "toolCallId": "c1", "toolCallName": "t"},
        ]
    )
    version = folder.version
    for subtype, entity_id in (
        ("tool-call", "c1"),
        ("message", "c1"),
        ("message", "r9"),
    ):
        folder.add(
            {
                "type": "REASONING_ENCRYPTED_VALUE",
                "subtype": subtype,
                "entityId": entity_id,
                "encryptedValue": "x",
            }
        )
    assert folder.version == version

    # The block is still open, so it shows while the run goes on.
    folder.add(
        {
            "type": "REASONING_ENCRYPTED_VALUE",
            "subtype": "message",
            "entityId": "r1",
            "encryptedValue": "sig",
        }
    )
    assert folder.version > version
    assert folder.message(None)["content"][0] == {
        "type": "reasoning",
        "text": "",
        "providerMetadata": {"agui": {"reasoningId": "r1", "encryptedValue": "sig"}},
    }


def test_a_run_waiting_on_a_frontend_tool_names_the_calls_it_waits_on() -> None:
    # The tab stores nothing until its tool answers, so the shared fixture
    # cannot hold this case; it follows RunAggregator's RUN_FINISHED.
    calls = [
        {"type": "TOOL_CALL_START", "toolCallId": "t1", "toolCallName": "confirm"},
        {"type": "TOOL_CALL_START", "toolCallId": "t2", "toolCallName": "lookup"},
    ]
    waiting = _fold(
        [
            *calls,
            {
                "type": "RUN_FINISHED",
                "outcome": {"type": "success", "pendingToolCallIds": ["t1"]},
            },
        ]
    ).message("done")
    assert waiting["status"] == {"type": "requires-action", "reason": "tool-calls"}
    assert waiting["metadata"]["custom"]["agui"] == {"pendingToolCallIds": ["t1"]}

    answered = _fold(
        [
            *calls,
            {"type": "TOOL_CALL_RESULT", "toolCallId": "t1", "content": "ok"},
            {
                "type": "RUN_FINISHED",
                "outcome": {"type": "success", "pendingToolCallIds": ["t1"]},
            },
            # A cancel after the run finished keeps the finished answer.
            {"type": "RUN_CANCELLED"},
        ]
    ).message("cancelled")
    assert answered["status"] == {"type": "complete", "reason": "unknown"}
    assert answered["metadata"]["custom"] == {}


def test_only_tool_call_interrupts_the_tab_can_answer_become_approvals() -> None:
    def approvals(interrupts: list[dict[str, Any]]) -> list[Any]:
        message = _fold(
            [
                {"type": "TOOL_CALL_START", "toolCallId": "t1", "toolCallName": "rm"},
                {
                    "type": "RUN_FINISHED",
                    "outcome": {"type": "interrupt", "interrupts": interrupts},
                },
            ]
        ).message("done")
        assert message["status"] == {"type": "requires-action", "reason": "interrupt"}
        return [part.get("approval") for part in message["content"]]

    gate = {"id": "i1", "reason": "tool_call", "toolCallId": "t1"}
    assert approvals([gate]) == [{"id": "i1"}]
    schema = {"type": "object", "properties": {"approved": {"type": "boolean"}}}
    assert approvals([{**gate, "responseSchema": schema}]) == [{"id": "i1"}]
    # Each of these is left to the app's own interrupt handling.
    assert approvals([{**gate, "responseSchema": {"anyOf": []}}]) == [None]
    assert approvals([{**gate, "responseSchema": False}]) == [None]
    assert approvals([{**gate, "toolCallId": "t9"}]) == [None]
    assert approvals([gate, {"id": "i2", "reason": "confirmation"}]) == [None]
    assert approvals([gate, {**gate, "id": "i2"}]) == [None]
