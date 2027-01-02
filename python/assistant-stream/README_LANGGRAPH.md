# LangGraph Integration for assistant-stream

This document describes the LangGraph integration for the assistant-stream package.

## Installation

To use the LangGraph integration, install the assistant-stream package with the langgraph extra:

```bash
pip install assistant-stream[langgraph]
```

This will install the required dependencies including `langchain-core`.

## Usage

The integration exposes `append_langgraph_event`, which folds the events produced by LangGraph's native streaming into the state managed by a `RunController`. It is meant to consume `graph.astream(..., stream_mode=["messages", "updates"])` output directly: the event type is the LangGraph stream mode name, and the payload is the raw chunk LangGraph yields for that mode.

### Function Signature

```python
from typing import Any


def append_langgraph_event(
    state: Any,
    _namespace: Any,
    type: str,
    payload: Any,
) -> None: ...
```

### Parameters

- **state**: The state to mutate, normally `controller.state`. It is read and written with dictionary-style access.
- **_namespace**: The LangGraph namespace for the event. It identifies the graph that owns the event; route the event to that graph's state (the root state for `()`, a subgraph state such as the one `get_tool_call_subgraph_state` returns for a tool-call subgraph namespace). Forwarding a nested event to the root state merges it into the root history, deletions included.
- **type**: The LangGraph stream mode that produced the event, either `"messages"` or `"updates"`.
- **payload**: The raw chunk LangGraph yields for that stream mode, described below.

### Event Types

#### Message events (`type="messages"`)

The payload is the `(message, metadata)` tuple that LangGraph yields in `"messages"` mode, where `message` is a single `BaseMessage` (often an `AIMessageChunk`) and `metadata` is currently unused.

The function will:

- Create a `messages` list in the state if it does not exist.
- Convert the message to a plain dict with `model_dump()`.
- Merge into an existing message when the `id` (or `tool_call_id`) matches: for an `AIMessageChunk` the message is merged with `add_ai_message_chunks`, then patched into state with granular `set` / `append-text` operations where possible. This lets streaming text and tool-call argument chunks update only the field that changed instead of sending the whole message again. If the shape cannot be represented safely as object-stream operations, the helper falls back to replacing the message.
- Append the message when no existing id matches.

```python
from langchain_core.messages import AIMessageChunk

from assistant_stream.modules.langgraph import append_langgraph_event

# one chunk yielded by stream_mode="messages"
chunk = (AIMessageChunk(content="Hello", id="msg1"), {})
append_langgraph_event(controller.state, namespace, "messages", chunk)
```

#### Updates events (`type="updates"`)

The payload is the `{node_name: {channel: value}}` dict that LangGraph yields in `"updates"` mode. When a node writes the same channel more than once, as a `ToolNode` can when it runs tools in parallel, its value is a list of `{channel: value}` dicts instead.

The function will:

- Write each channel value directly onto the state (`state[channel] = value`), so the node name is not retained.
- Apply deletions from the `messages` channel, mirroring LangGraph's `add_messages` reducer: a `RemoveMessage` removes the message with that `id` from `state["messages"]`, a message the same update re-adds after removing it survives in its original position, and the `__remove_all__` id keeps only the messages listed after it, in their listed order. A `RemoveMessage` arriving as a message event is ignored, since the updates channel carries every removal together with the messages re-added after it. Other messages in the channel are skipped, since additions are handled by message events; the one exception is a message this helper removed in an earlier write and a later write restores, which LangGraph does not stream a second time, so it is restored from the update. An update with no removal otherwise emits no message operations.
- Apply updates in order. The last write to a channel wins in the assistant state. This helper does not run the graph's channel reducers, so a channel that accumulates values can differ from the graph's final state.
- Skip an update that is not a dict.

```python
updates = {"weather_agent": {"status": "completed", "temperature": 72}}
append_langgraph_event(controller.state, namespace, "updates", updates)
# state now contains {"status": "completed", "temperature": 72}
```

### Notes

- The state holds plain JSON values (lists, dicts, str, int, bool, None); LangChain messages are converted with `model_dump()` before they are stored.
- Event types other than `"messages"` and `"updates"` are ignored.

## Example Integration

The events come straight from `graph.astream`, so a run callback forwards each one to `append_langgraph_event`. Seed the controller state with the input messages first, the way the complete backend does, so the parent history the subgraph lookup inspects is present. With `subgraphs=True`, resolve the state that owns each event from its namespace first — `get_tool_call_subgraph_state` returns the root state for the root namespace and the tool-call subgraph state for a `tools` namespace, so that subgraph's deletions stay in its own history instead of merging into the root's. A nested namespace with any component that is not a tool-call subgraph has no state in this example; route it to its own state, or skip it as below, rather than forwarding it to an ancestor. The same applies when a `tools` namespace cannot be matched to a tool call yet and the lookup falls back to the root state:

```python
from assistant_stream import RunController, create_run
from assistant_stream.modules.langgraph import (
    append_langgraph_event,
    get_tool_call_subgraph_state,
)
from assistant_stream.serialization import DataStreamResponse


async def run_callback(controller: RunController):
    controller.state["messages"] = [
        message.model_dump() for message in input_messages
    ]
    async for namespace, event_type, chunk in graph.astream(
        {"messages": input_messages},
        stream_mode=["messages", "updates"],
        subgraphs=True,
    ):
        if any(part.split(":")[0] != "tools" for part in namespace):
            continue
        state = get_tool_call_subgraph_state(
            controller,
            namespace=namespace,
            subgraph_node="tools",
            artifact_field_name="subgraph_state",
            default_state={},
        )
        if namespace and state is controller.state:
            continue
        append_langgraph_event(state, namespace, event_type, chunk)


stream = create_run(run_callback, state={})
response = DataStreamResponse(stream)
```

As the assistant message streams in, its chunks merge by id, so `controller.state["messages"]` ends with a single assistant message:

```python
# controller.state
# {
#     "messages": [
#         {"type": "human", "content": "What is the weather?", "id": "user1"},
#         {"type": "ai", "content": "The weather is sunny today.", "id": "ai1"},
#     ],
# }
```

See `python/assistant-transport-backend-langgraph` for a complete server built on this pattern, including subgraph state via `get_tool_call_subgraph_state`.

## Testing

The integration is covered by unit tests that exercise `append_langgraph_event` against a real state proxy:

```bash
uv run pytest tests/test_langgraph.py
```
