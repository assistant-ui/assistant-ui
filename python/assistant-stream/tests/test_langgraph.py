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
from langchain_core.messages import (
    AIMessage,
    AIMessageChunk,
    HumanMessage,
    RemoveMessage,
    ToolMessage,
)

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
async def test_updates_event_removes_messages_the_graph_deleted() -> None:
    manager, ops = _manager_with_ops(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply 1"},
                {"type": "human", "id": "h2", "content": "q2"},
                {"type": "ai", "id": "a2", "content": "reply 2"},
            ]
        }
    )

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {"trim": {"messages": [RemoveMessage(id="h1"), RemoveMessage(id="a1")]}},
    )
    manager.flush()

    assert [m["content"] for m in manager.state_data["messages"]] == ["q2", "reply 2"]
    assert any(op["type"] == "set" and op["path"] == ["messages"] for op in ops)


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("update", "expected"),
    [
        # A remove-all clears the history the graph had before this update.
        ([RemoveMessage(id="__remove_all__")], []),
        # A message the same update re-adds after removing it survives in
        # its original position, matching the graph reducer.
        (
            [RemoveMessage(id="h1"), HumanMessage(content="q1", id="h1")],
            ["q1", "reply", "q2"],
        ),
        (
            [RemoveMessage(id="__remove_all__"), AIMessage(content="reply", id="a1")],
            ["reply"],
        ),
        # Removing an id that is not in state changes nothing.
        ([RemoveMessage(id="missing")], ["q1", "reply", "q2"]),
    ],
)
async def test_updates_event_folds_removals_in_order(update, expected) -> None:
    manager = _manager(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply"},
                {"type": "human", "id": "h2", "content": "q2"},
            ]
        }
    )
    append_langgraph_event(manager.state, (), "updates", {"trim": {"messages": update}})

    assert [m["content"] for m in manager.state_data["messages"]] == expected


@pytest.mark.anyio
async def test_remove_all_stream_then_update_keeps_readded_messages() -> None:
    # LangGraph streams the remove-all as a messages event, but not the kept
    # messages (their ids were already in the node's input); the updates
    # event that follows lists both, and only it may clear the history.
    manager = _manager(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply"},
                {"type": "human", "id": "h2", "content": "q2"},
            ]
        }
    )

    append_langgraph_event(
        manager.state, (), "messages", (RemoveMessage(id="__remove_all__"), {})
    )
    assert [m["content"] for m in manager.state_data["messages"]] == [
        "q1",
        "reply",
        "q2",
    ]

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {
            "trim": {
                "messages": [
                    RemoveMessage(id="__remove_all__"),
                    AIMessage(content="reply", id="a1"),
                    HumanMessage(content="q2", id="h2"),
                ]
            }
        },
    )

    assert [m["content"] for m in manager.state_data["messages"]] == ["reply", "q2"]


@pytest.mark.anyio
async def test_messages_event_remove_message_is_left_to_the_updates_event() -> None:
    manager = _manager(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply 1"},
            ]
        }
    )

    append_langgraph_event(manager.state, (), "messages", (RemoveMessage(id="h1"), {}))
    assert [m["content"] for m in manager.state_data["messages"]] == ["q1", "reply 1"]

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {"trim": {"messages": [RemoveMessage(id="h1")]}},
    )
    assert [m["content"] for m in manager.state_data["messages"]] == ["reply 1"]


@pytest.mark.anyio
async def test_streamed_replacement_survives_remove_and_readd_in_place() -> None:
    manager = _manager(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply"},
                {"type": "human", "id": "h2", "content": "q2"},
            ]
        }
    )

    append_langgraph_event(
        manager.state,
        (),
        "messages",
        (HumanMessage(content="q1 edited", id="h1"), {}),
    )
    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {
            "trim": {
                "messages": [
                    RemoveMessage(id="h1"),
                    HumanMessage(content="q1 edited", id="h1"),
                ]
            }
        },
    )

    assert [m["content"] for m in manager.state_data["messages"]] == [
        "q1 edited",
        "reply",
        "q2",
    ]


@pytest.mark.anyio
async def test_message_restored_by_a_later_write_returns_to_state() -> None:
    # A restored id was already seen, so no second messages event is emitted
    # for it; the updates entry is the only copy left to restore from. This
    # covers both a later node and two writes from one node.
    manager = _manager(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply"},
            ]
        }
    )

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {
            "tools": [
                {"messages": [RemoveMessage(id="h1")]},
                {"messages": [HumanMessage(content="q1", id="h1")]},
            ]
        },
    )
    assert [m["content"] for m in manager.state_data["messages"]] == ["reply", "q1"]

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {"trim": {"messages": [RemoveMessage(id="h1")]}},
    )
    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {"restore": {"messages": [HumanMessage(content="q1", id="h1")]}},
    )
    assert [m["content"] for m in manager.state_data["messages"]] == ["reply", "q1"]


@pytest.mark.anyio
async def test_additions_only_update_emits_no_ops() -> None:
    # An ordinary agent step: the streamed chunk copy in state never equals
    # the final message in the update, and a message that was never
    # streamed must not surface through the updates channel either.
    manager, ops = _manager_with_ops({"messages": []})
    append_langgraph_event(
        manager.state,
        (),
        "messages",
        (AIMessageChunk(content="reply", id="a1"), {}),
    )
    manager.flush()
    ops.clear()

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {
            "agent": {
                "messages": [
                    AIMessage(content="reply", id="a1"),
                    AIMessage(content="unstreamed", id="x1"),
                ]
            }
        },
    )
    manager.flush()

    assert ops == []
    assert [m["id"] for m in manager.state_data["messages"]] == ["a1"]
    assert "tool_call_chunks" in manager.state_data["messages"][0]


@pytest.mark.anyio
async def test_message_cleared_by_remove_all_is_restored_by_a_later_write() -> None:
    manager = _manager(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply"},
                {"type": "ai", "id": "s1", "content": "sibling"},
            ]
        }
    )

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {
            "trim": {
                "messages": [
                    RemoveMessage(id="__remove_all__"),
                    AIMessage(content="reply", id="a1"),
                ]
            }
        },
    )
    assert [m["content"] for m in manager.state_data["messages"]] == ["reply"]

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {"sibling": {"messages": [AIMessage(content="sibling", id="s1")]}},
    )
    assert [m["content"] for m in manager.state_data["messages"]] == [
        "reply",
        "sibling",
    ]


@pytest.mark.anyio
async def test_raw_dict_message_restored_after_removal() -> None:
    manager = _manager(
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "q1"},
                {"type": "ai", "id": "a1", "content": "reply"},
            ]
        }
    )

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {"trim": {"messages": [RemoveMessage(id="h1")]}},
    )
    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {"restore": {"messages": [{"role": "user", "content": "q1", "id": "h1"}]}},
    )

    messages = manager.state_data["messages"]
    assert [m["content"] for m in messages] == ["reply", "q1"]
    assert messages[1]["type"] == "human"


@pytest.mark.anyio
async def test_tool_message_readded_with_new_id_after_removal() -> None:
    manager = _manager(
        {
            "messages": [
                {
                    "type": "tool",
                    "id": "t1",
                    "tool_call_id": "c1",
                    "content": "old result",
                }
            ]
        }
    )

    append_langgraph_event(
        manager.state,
        (),
        "updates",
        {
            "tools": {
                "messages": [
                    RemoveMessage(id="t1"),
                    ToolMessage(content="new result", tool_call_id="c1", id="t2"),
                ]
            }
        },
    )

    messages = manager.state_data["messages"]
    assert [(m["id"], m["content"]) for m in messages] == [("t2", "new result")]


@pytest.mark.anyio
async def test_subgraph_remove_all_applies_to_the_routed_state_only() -> None:
    controller = RunController(
        asyncio.Queue(),
        {
            "messages": [
                {"type": "human", "id": "h1", "content": "parent question"},
                AIMessage(
                    content="",
                    tool_calls=[{"id": "c1", "name": "researcher", "args": {}}],
                ).model_dump(),
            ]
        },
    )
    subgraph_state = get_tool_call_subgraph_state(
        controller, ("tools:task1",), "tools", {}, artifact_field_name="sub"
    )
    append_langgraph_event(
        subgraph_state,
        ("tools:task1",),
        "messages",
        (HumanMessage(content="child question", id="ch1"), {}),
    )
    append_langgraph_event(
        subgraph_state,
        ("tools:task1",),
        "messages",
        (AIMessage(content="child reply", id="ca1"), {}),
    )

    append_langgraph_event(
        subgraph_state,
        ("tools:task1",),
        "updates",
        {
            "trim": {
                "messages": [
                    RemoveMessage(id="__remove_all__"),
                    AIMessage(content="child reply", id="ca1"),
                ]
            }
        },
    )

    parent_messages = controller.state["messages"]
    assert parent_messages[0]["content"] == "parent question"
    child_messages = parent_messages[2]["artifact"]["sub"]["messages"]
    assert [m["content"] for m in child_messages] == ["child reply"]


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
async def test_unmatched_tools_namespace_falls_back_to_root_state() -> None:
    # Callers routing by namespace (see README_LANGGRAPH.md) rely on this
    # identity to skip a tools event that matches no tool call yet, instead
    # of merging it — deletions included — into the root history.
    controller = RunController(
        asyncio.Queue(),
        {"messages": [HumanMessage(content="hi", id="h1").model_dump()]},
    )

    state = get_tool_call_subgraph_state(
        controller,
        ("tools:task1",),
        "tools",
        {},
        artifact_field_name="subgraph_state",
    )

    assert state is controller.state
