"""Tests for the LangGraph integration (assistant_stream.modules.langgraph).

These exercise append_langgraph_event against a real StateManager proxy, mirroring
how the assistant-transport langgraph backend feeds langgraph's native
``stream_mode=["messages", "updates"]`` output into ``controller.state``: the
first argument is the state proxy, the event type is langgraph's stream mode name
("messages" or "updates"), and a "messages" payload is a ``(message, metadata)``
tuple carrying a single message or message chunk.
"""

import asyncio
from typing import Any

import pytest
from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage, ToolMessage

from assistant_stream.create_run import RunController
from assistant_stream.modules.langgraph import (
    append_langgraph_event,
    get_tool_call_subgraph_state,
)
from assistant_stream.state_manager import StateManager


def _manager(initial: Any) -> StateManager:
    return StateManager(lambda _chunk: None, initial)


def _manager_with_ops(initial: Any) -> tuple[StateManager, list[dict[str, Any]]]:
    ops: list[dict[str, Any]] = []
    return StateManager(lambda chunk: ops.extend(chunk.operations), initial), ops


@pytest.mark.anyio
async def test_appends_single_message_to_empty_state() -> None:
    manager = _manager({})

    append_langgraph_event(
        manager.state, (), "messages", (HumanMessage(content="Hello", id="m1"), {})
    )

    messages = manager.state_data["messages"]
    assert len(messages) == 1
    assert messages[0]["content"] == "Hello"
    assert messages[0]["id"] == "m1"
    assert messages[0]["type"] == "human"


@pytest.mark.anyio
async def test_appends_messages_in_order() -> None:
    manager = _manager({"messages": []})

    append_langgraph_event(
        manager.state, (), "messages", (HumanMessage(content="A", id="a"), {})
    )
    append_langgraph_event(
        manager.state, (), "messages", (AIMessage(content="B", id="b"), {})
    )

    assert [m["content"] for m in manager.state_data["messages"]] == ["A", "B"]


@pytest.mark.anyio
async def test_merges_ai_message_chunks_by_id() -> None:
    manager = _manager({"messages": []})

    append_langgraph_event(
        manager.state, (), "messages", (AIMessageChunk(content="Hello", id="m1"), {})
    )
    append_langgraph_event(
        manager.state, (), "messages", (AIMessageChunk(content=" world", id="m1"), {})
    )

    messages = manager.state_data["messages"]
    assert len(messages) == 1
    assert messages[0]["content"] == "Hello world"
    assert messages[0]["id"] == "m1"
    assert messages[0]["type"] == "ai"


@pytest.mark.anyio
async def test_merging_ai_message_chunk_emits_content_append_text_delta() -> None:
    manager, ops = _manager_with_ops({"messages": []})

    append_langgraph_event(
        manager.state, (), "messages", (AIMessageChunk(content="Hello", id="m1"), {})
    )
    manager.flush()
    ops.clear()

    append_langgraph_event(
        manager.state, (), "messages", (AIMessageChunk(content=" world", id="m1"), {})
    )
    manager.flush()

    assert manager.state_data["messages"][0]["content"] == "Hello world"
    assert {
        "type": "append-text",
        "path": ["messages", "0", "content"],
        "value": " world",
    } in ops
    assert not any(
        op["type"] == "set" and op["path"] == ["messages", "0"] for op in ops
    )


@pytest.mark.anyio
async def test_merging_ai_message_chunk_handles_plain_dict_messages() -> None:
    state: dict[str, Any] = {"messages": []}

    append_langgraph_event(
        state, (), "messages", (AIMessageChunk(content="Hello", id="m1"), {})
    )
    append_langgraph_event(
        state, (), "messages", (AIMessageChunk(content=" world", id="m1"), {})
    )

    assert state["messages"][0]["content"] == "Hello world"


@pytest.mark.anyio
async def test_merging_ai_message_chunk_patches_nested_tool_call_args() -> None:
    manager, ops = _manager_with_ops({"messages": []})

    append_langgraph_event(
        manager.state,
        (),
        "messages",
        (
            AIMessageChunk(
                content="",
                id="m1",
                tool_call_chunks=[
                    {
                        "name": "search",
                        "args": '{"query"',
                        "id": "call_1",
                        "index": 0,
                    }
                ],
            ),
            {},
        ),
    )
    manager.flush()
    ops.clear()

    append_langgraph_event(
        manager.state,
        (),
        "messages",
        (
            AIMessageChunk(
                content="",
                id="m1",
                tool_call_chunks=[
                    {
                        "name": None,
                        "args": ':"docs"}',
                        "id": None,
                        "index": 0,
                    }
                ],
            ),
            {},
        ),
    )
    manager.flush()

    assert (
        manager.state_data["messages"][0]["tool_call_chunks"][0]["args"]
        == '{"query":"docs"}'
    )
    assert {
        "type": "append-text",
        "path": ["messages", "0", "tool_call_chunks", "0", "args"],
        "value": ':"docs"}',
    } in ops
    assert not any(
        op["type"] == "set" and op["path"] == ["messages", "0"] for op in ops
    )


@pytest.mark.anyio
async def test_replaces_existing_message_with_same_id() -> None:
    manager = _manager({"messages": [{"type": "human", "id": "m1", "content": "old"}]})

    append_langgraph_event(
        manager.state, (), "messages", (HumanMessage(content="new", id="m1"), {})
    )

    messages = manager.state_data["messages"]
    assert len(messages) == 1
    assert messages[0]["content"] == "new"


@pytest.mark.anyio
async def test_updates_event_writes_channels_onto_state() -> None:
    manager = _manager({})

    append_langgraph_event(
        manager.state, (), "updates", {"agent": {"answer": "42", "messages": "ignored"}}
    )

    assert manager.state_data["answer"] == "42"
    assert "messages" not in manager.state_data
    assert "agent" not in manager.state_data


@pytest.mark.anyio
async def test_updates_event_skips_non_dict_nodes() -> None:
    manager = _manager({})

    append_langgraph_event(
        manager.state, (), "updates", {"bad": "not-a-dict", "agent": {"answer": "42"}}
    )

    assert manager.state_data["answer"] == "42"
    assert "bad" not in manager.state_data


@pytest.mark.anyio
async def test_updates_event_applies_every_update_of_a_node() -> None:
    manager = _manager({"messages": ["kept"]})

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {
            "tools": [
                {"weather": "sunny"},
                {"status": "pending"},
                {"messages": ["ignored"]},
                None,
                {"news": "none"},
                {"status": "done"},
                {"messages": ["ignored"]},
            ]
        },
    )

    assert manager.state_data == {
        "messages": ["kept"],
        "weather": "sunny",
        "news": "none",
        "status": "done",
    }


@pytest.mark.anyio
async def test_unknown_event_type_is_ignored() -> None:
    manager = _manager({"existing": "value"})

    append_langgraph_event(manager.state, (), "custom", "anything")

    assert manager.state_data == {"existing": "value"}


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("artifact", "artifact_field_name"),
    [(None, None), (None, "subgraph_state"), ({"subgraph_state": None}, "subgraph_state")],
)
async def test_null_tool_artifact_uses_default_subgraph_state(
    artifact, artifact_field_name
) -> None:
    controller = RunController(
        asyncio.Queue(),
        {"messages": [ToolMessage(content="", tool_call_id="c1", artifact=artifact).model_dump()]},
    )

    state = get_tool_call_subgraph_state(
        controller,
        ("tools:task1",),
        "tools",
        {"answer": "pending"},
        artifact_field_name=artifact_field_name,
    )

    assert state["answer"] == "pending"
    append_langgraph_event(state, (), "updates", {"agent": {"answer": "42"}})

    artifact = controller.state["messages"][0]["artifact"]
    if artifact_field_name:
        artifact = artifact[artifact_field_name]
    assert artifact["answer"] == "42"


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("artifact", "artifact_field_name", "expected"),
    [
        ({"answer": "kept"}, None, {"answer": "kept"}),
        ({"subgraph_state": {"answer": "kept"}}, "subgraph_state", {"answer": "kept"}),
        ({"subgraph_state": {}}, "subgraph_state", {}),
    ],
)
async def test_existing_tool_artifact_survives_default_state(
    artifact, artifact_field_name, expected
) -> None:
    controller = RunController(
        asyncio.Queue(),
        {"messages": [ToolMessage(content="", tool_call_id="c1", artifact=artifact).model_dump()]},
    )

    state = get_tool_call_subgraph_state(
        controller,
        ("tools:task1",),
        "tools",
        {"answer": "default"},
        artifact_field_name=artifact_field_name,
    )

    assert state == expected


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("artifact_field_name", "path"),
    [
        (None, ["messages", "1", "artifact", "answer"]),
        ("subgraph_state", ["messages", "1", "artifact", "subgraph_state", "answer"]),
    ],
)
async def test_new_tool_subgraph_emits_updates_after_initial_flush(
    artifact_field_name, path
) -> None:
    queue = asyncio.Queue()
    controller = RunController(
        queue,
        {
            "messages": [
                AIMessage(
                    content="",
                    tool_calls=[{"id": "c1", "name": "task_tool", "args": {}}],
                ).model_dump()
            ]
        },
    )
    state = get_tool_call_subgraph_state(
        controller,
        ("tools:task1",),
        "tools",
        {},
        artifact_field_name=artifact_field_name,
    )
    controller.flush()
    await asyncio.sleep(0)
    queue.get_nowait()

    append_langgraph_event(state, (), "updates", {"worker": {"answer": "ready"}})
    controller.flush()
    await asyncio.sleep(0)

    assert {"type": "set", "path": path, "value": "ready"} in queue.get_nowait().operations


@pytest.mark.anyio
async def test_nested_subgraph_namespace_resolves_innermost_state() -> None:
    controller = RunController(
        asyncio.Queue(),
        {
            "messages": [
                AIMessage(
                    content="main asks",
                    tool_calls=[{"id": "c1", "name": "researcher", "args": {}}],
                ).model_dump()
            ]
        },
    )
    outer = get_tool_call_subgraph_state(
        controller, ("tools:task1",), "tools", {}, artifact_field_name="sub"
    )
    append_langgraph_event(
        outer,
        ("tools:task1",),
        "messages",
        (
            AIMessage(
                content="researcher asks",
                tool_calls=[{"id": "c2", "name": "reader", "args": {}}],
            ),
            {},
        ),
    )

    inner = get_tool_call_subgraph_state(
        controller,
        ("tools:task1", "tools:task2"),
        "tools",
        {},
        artifact_field_name="sub",
    )
    append_langgraph_event(
        inner,
        ("tools:task1", "tools:task2"),
        "messages",
        (AIMessage(content="reader answers"), {}),
    )

    outer_messages = controller.state["messages"][1]["artifact"]["sub"]["messages"]
    assert [m["content"] for m in outer_messages] == ["researcher asks", ""]
    inner_messages = outer_messages[1]["artifact"]["sub"]["messages"]
    assert [m["content"] for m in inner_messages] == ["reader answers"]


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("artifact_field_name", "result_artifact", "expected"),
    [
        (None, None, {"status": "running"}),
        ("sub", None, {"sub": {"status": "running"}}),
        ("sub", {}, {}),
        ("sub", {"sub": {"status": "done"}}, {"sub": {"status": "done"}}),
    ],
)
async def test_tool_result_replaces_subgraph_state_only_with_its_own_artifact(
    artifact_field_name, result_artifact, expected
) -> None:
    controller = RunController(
        asyncio.Queue(),
        {
            "messages": [
                AIMessage(
                    content="",
                    tool_calls=[{"id": "c1", "name": "researcher", "args": {}}],
                ).model_dump()
            ]
        },
    )
    get_tool_call_subgraph_state(
        controller,
        ("tools:task1",),
        "tools",
        {"status": "running"},
        artifact_field_name=artifact_field_name,
    )

    def finish(id: str, artifact: Any) -> dict[str, Any]:
        result = ToolMessage(content=id, tool_call_id="c1", id=id, artifact=artifact)
        append_langgraph_event(controller.state, (), "messages", (result, {}))
        tool_message = controller.state["messages"][1]
        assert (tool_message["id"], tool_message["content"]) == (id, id)
        return tool_message["artifact"]

    assert finish("t1", result_artifact) == expected
    assert finish("t2", None) is None


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("existing", "replacement"),
    [
        (
            AIMessage(content="old", id="m1", additional_kwargs={"streaming": True}),
            AIMessage(content="new", id="m1"),
        ),
        (
            ToolMessage(
                content="",
                id="m1",
                tool_call_id="c1",
                artifact={"status": "running"},
                additional_kwargs={"streaming": True},
            ),
            ToolMessage(content="new", id="m1", tool_call_id="c2"),
        ),
    ],
)
async def test_replacing_another_streaming_message_does_not_take_its_artifact(
    existing, replacement
) -> None:
    manager = _manager({"messages": [existing.model_dump()]})

    append_langgraph_event(manager.state, (), "messages", (replacement, {}))

    assert manager.state_data["messages"] == [replacement.model_dump()]
