import asyncio
from typing import Any

import pytest

from assistant_stream import RunController, create_run
from assistant_stream.state_manager import StateManager


@pytest.mark.anyio
async def test_mapping_keys_match_their_wire_paths() -> None:
    ops: list[dict[str, Any]] = []
    manager = StateManager(lambda chunk: ops.extend(chunk.operations), {})
    manager.state["data"] = {True: "yes", "True": 1, None: "empty", "None": 2}
    manager.state["data"][True] = "yes!"
    manager.state["data"][None] = "value"
    manager.flush()

    assert ops == [
        {"type": "set", "path": ["data"], "value": {"true": "yes", "True": 1, "null": "empty", "None": 2}},
        {"type": "append-text", "path": ["data", "true"], "value": "!"},
        {"type": "set", "path": ["data", "null"], "value": "value"},
    ]
    assert manager.state_data["data"] == {"true": "yes!", "True": 1, "null": "value", "None": 2}


@pytest.mark.anyio
async def test_append_text_helper_emits_append_text_op() -> None:
    ops: list[dict[str, Any]] = []
    manager = StateManager(
        lambda chunk: ops.extend(chunk.operations),
        {"messages": [{"text": ""}]},
    )

    manager.append_text(["messages", "0", "text"], "hi")
    manager.flush()

    assert ops == [{"type": "append-text", "path": ["messages", "0", "text"], "value": "hi"}]


@pytest.mark.anyio
async def test_nested_plus_equals_on_string_emits_append_text() -> None:
    ops: list[dict[str, Any]] = []
    manager = StateManager(
        lambda chunk: ops.extend(chunk.operations),
        {"messages": [{"text": "h"}]},
    )

    manager.state["messages"][0]["text"] += "i"
    manager.flush()

    assert ops == [
        {"type": "append-text", "path": ["messages", "0", "text"], "value": "i"}
    ]


@pytest.mark.anyio
async def test_nested_plus_equals_multiple_operations_accumulate() -> None:
    ops: list[dict[str, Any]] = []
    manager = StateManager(
        lambda chunk: ops.extend(chunk.operations),
        {"messages": [{"text": ""}]},
    )

    manager.state["messages"][0]["text"] += "Hel"
    manager.state["messages"][0]["text"] += "lo"
    manager.flush()

    assert ops == [
        {"type": "set", "path": ["messages", "0", "text"], "value": "Hel"},
        {"type": "append-text", "path": ["messages", "0", "text"], "value": "lo"},
    ]
    assert manager.state_data["messages"][0]["text"] == "Hello"


@pytest.mark.anyio
async def test_streaming_path_emits_append_text_deltas_not_set() -> None:
    async def run_callback(controller: RunController):
        controller.append_state_text(["messages", 0, "text"], "Hel")
        controller.append_state_text(["messages", 0, "text"], "lo")

    chunks = [
        chunk
        async for chunk in create_run(
            run_callback, state={"messages": [{"text": ""}]}
        )
    ]
    operations = [
        operation
        for chunk in chunks
        if chunk.type == "update-state"
        for operation in chunk.operations
    ]

    assert operations == [
        {"type": "append-text", "path": ["messages", "0", "text"], "value": "Hel"},
        {"type": "append-text", "path": ["messages", "0", "text"], "value": "lo"},
    ]


@pytest.mark.anyio
async def test_create_run_detaches_initial_state() -> None:
    initial = {"cfg": {}}

    async def run_callback(controller: RunController):
        initial["cfg"]["theme"] = "dark"
        assert controller.state["cfg"] == {}

    chunks = [chunk async for chunk in create_run(run_callback, state=initial)]

    assert chunks == []


@pytest.mark.anyio
async def test_string_assignment_non_extension_emits_set() -> None:
    ops: list[dict[str, Any]] = []
    manager = StateManager(
        lambda chunk: ops.extend(chunk.operations),
        {"messages": [{"text": "hello"}]},
    )

    manager.state["messages"][0]["text"] = "goodbye"
    manager.flush()

    assert ops == [{"type": "set", "path": ["messages", "0", "text"], "value": "goodbye"}]


@pytest.mark.anyio
async def test_string_assignment_non_string_override_emits_set() -> None:
    ops: list[dict[str, Any]] = []
    manager = StateManager(
        lambda chunk: ops.extend(chunk.operations),
        {"messages": [{"text": "hello"}]},
    )

    manager.state["messages"][0]["text"] = 42
    manager.flush()

    assert ops == [{"type": "set", "path": ["messages", "0", "text"], "value": 42}]


@pytest.mark.anyio
async def test_string_assignment_unchanged_value_emits_set() -> None:
    ops: list[dict[str, Any]] = []
    manager = StateManager(
        lambda chunk: ops.extend(chunk.operations),
        {"messages": [{"text": "hello"}]},
    )

    manager.state["messages"][0]["text"] = "hello"
    manager.flush()

    assert ops == [{"type": "set", "path": ["messages", "0", "text"], "value": "hello"}]


@pytest.mark.anyio
async def test_empty_string_initial_write_emits_set() -> None:
    """First write to a field initialized to "" should emit set, not append-text."""
    ops: list[dict[str, Any]] = []
    manager = StateManager(
        lambda chunk: ops.extend(chunk.operations),
        {"messages": [{"text": ""}]},
    )

    manager.state["messages"][0]["text"] = "Hello"
    manager.flush()

    assert ops == [{"type": "set", "path": ["messages", "0", "text"], "value": "Hello"}]


@pytest.mark.anyio
async def test_run_controller_append_state_text() -> None:
    """RunController.append_state_text() should emit append-text operations."""

    async def run_callback(controller: RunController):
        controller.append_state_text(["user", "name"], "Al")
        controller.append_state_text(["user", "name"], "ice")

    chunks = [
        chunk
        async for chunk in create_run(
            run_callback, state={"user": {"name": ""}}
        )
    ]
    operations = [
        operation
        for chunk in chunks
        if chunk.type == "update-state"
        for operation in chunk.operations
    ]

    assert operations == [
        {"type": "append-text", "path": ["user", "name"], "value": "Al"},
        {"type": "append-text", "path": ["user", "name"], "value": "ice"},
    ]


@pytest.mark.anyio
async def test_run_controller_flush_emits_pending_ops() -> None:
    """RunController.flush() should emit buffered state operations immediately."""
    queue: asyncio.Queue = asyncio.Queue()
    controller = RunController(queue, state_data={"user": {"name": ""}})

    controller.state["user"]["name"] = "Alice"
    assert queue.empty()

    controller.flush()
    await asyncio.sleep(0)

    chunk = queue.get_nowait()
    assert chunk.type == "update-state"
    assert chunk.operations == [
        {"type": "set", "path": ["user", "name"], "value": "Alice"}
    ]


@pytest.mark.anyio
@pytest.mark.parametrize("iteration", ["list", "values", "items"])
async def test_iterated_state_writes_reach_the_client(iteration) -> None:
    from assistant_stream.state import AssistantState

    tasks = [{"done": False}] if iteration == "list" else {"first": {"done": False}}
    initial = {"tasks": tasks}

    async def callback(controller):
        if iteration == "list":
            for task in controller.state["tasks"]:
                task["done"] = True
        elif iteration == "values":
            for task in controller.state["tasks"].values():
                task["done"] = True
        else:
            for _, task in controller.state["tasks"].items():
                task["done"] = True

    chunks = [chunk async for chunk in create_run(callback, state=initial)]
    operations = [
        operation
        for chunk in chunks
        if chunk.type == "update-state"
        for operation in chunk.operations
    ]
    key = "0" if iteration == "list" else "first"
    assert operations == [
        {"type": "set", "path": ["tasks", key, "done"], "value": True}
    ]
    client = AssistantState(initial)
    client.apply(operations)
    expected = [{"done": True}] if iteration == "list" else {"first": {"done": True}}
    assert client.state == {"tasks": expected}
