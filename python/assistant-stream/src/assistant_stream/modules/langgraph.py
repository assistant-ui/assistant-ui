from typing import Any, Callable, Dict, List, Optional, Tuple, Union

from assistant_stream.create_run import RunController
from langchain_core.messages.ai import AIMessageChunk, add_ai_message_chunks
from langchain_core.messages.tool import ToolMessage


def _plain(value: Any) -> Any:
    if hasattr(value, "_get_value"):
        return value._get_value()
    return value


def _message_matches(existing_message: Any, message_dict: Dict[str, Any]) -> bool:
    existing_message = _plain(existing_message)
    if not isinstance(existing_message, dict):
        return False

    message_id = message_dict.get("id")
    if message_id is not None and existing_message.get("id") == message_id:
        return True

    tool_call_id = message_dict.get("tool_call_id")
    return (
        tool_call_id is not None
        and existing_message.get("tool_call_id") == tool_call_id
    )


def _find_existing_message_index(
    messages: Any, message_dict: Dict[str, Any]
) -> int | None:
    for i, existing_message in enumerate(messages):
        if _message_matches(existing_message, message_dict):
            return i
    return None


def _can_patch_value(current_value: Any, next_value: Any) -> bool:
    # Keep these guards in sync with _patch_child so the later mutation cannot
    # partially apply before discovering an unsupported deletion/truncation.
    current_value = _plain(current_value)

    if current_value == next_value:
        return True

    if isinstance(current_value, dict) and isinstance(next_value, dict):
        current_keys = set(current_value.keys())
        next_keys = set(next_value.keys())
        return current_keys.issubset(next_keys) and all(
            _can_patch_value(current_value[key], next_value[key])
            for key in current_keys
        )

    if isinstance(current_value, list) and isinstance(next_value, list):
        return len(current_value) <= len(next_value) and all(
            _can_patch_value(item, next_value[index])
            for index, item in enumerate(current_value)
        )

    return True


def _patch_child(parent: Any, key: str | int, next_value: Any) -> None:
    """Patch through StateProxy containers so writes emit granular object ops."""
    current_value = _plain(parent[key])

    if current_value == next_value:
        return

    if isinstance(current_value, dict) and isinstance(next_value, dict):
        current_keys = set(current_value.keys())
        next_keys = set(next_value.keys())
        if not current_keys.issubset(next_keys):
            raise ValueError("Cannot represent deleted dictionary keys as object ops")

        target = parent[key]
        for child_key in next_keys:
            if child_key not in current_value:
                target[child_key] = next_value[child_key]
            else:
                _patch_child(target, child_key, next_value[child_key])
        return

    if isinstance(current_value, list) and isinstance(next_value, list):
        if len(next_value) < len(current_value):
            raise ValueError("Cannot represent list truncation as object ops")

        target = parent[key]
        for index, item in enumerate(next_value):
            if index >= len(current_value):
                target.append(item)
            else:
                _patch_child(target, index, item)
        return

    parent[key] = next_value


def _patch_message(messages: Any, index: int, next_message: Dict[str, Any]) -> None:
    current_message = _plain(messages[index])
    if not isinstance(current_message, dict) or not _can_patch_value(
        current_message, next_message
    ):
        messages[index] = next_message
        return

    _patch_child(messages, index, next_message)


# LangGraph's REMOVE_ALL_MESSAGES sentinel, carried as a RemoveMessage id.
_REMOVE_ALL_MESSAGES = "__remove_all__"


def _message_type_and_id(message: Any) -> Tuple[Any, Any]:
    if isinstance(message, dict):
        return message.get("type"), message.get("id")
    return getattr(message, "type", None), getattr(message, "id", None)


def _entry_message_dict(entry: Any) -> Dict[str, Any] | None:
    model_dump = getattr(entry, "model_dump", None)
    if not callable(model_dump):
        return None
    message_dict = model_dump()
    if not isinstance(message_dict, dict):
        return None
    if message_dict.get("type") == "AIMessageChunk":
        message_dict["type"] = "ai"
    return message_dict


def _apply_message_removals(state: Dict[str, Any], channel_value: Any) -> None:
    """Fold the deletions in an ``updates`` messages channel into state.

    Mirrors LangGraph's ``add_messages`` reducer for the entries a node
    returns: a remove-all keeps only the entries listed after it, in their
    listed order, and otherwise a message re-added after its removal cancels
    the removal and keeps its original position. Additions are normally
    delivered first by ``messages`` events; the copies already in state are
    reused for messages the update re-adds without re-streaming them, and a
    message state no longer holds (removed by an earlier write, then
    restored) is appended from the update, since its id was already seen and
    no second ``messages`` event is emitted for it.
    """
    if "messages" not in state:
        return
    current = _plain(state["messages"])
    if not isinstance(current, list):
        return
    entries = (
        channel_value if isinstance(channel_value, (list, tuple)) else [channel_value]
    )

    streamed_by_id = {
        message["id"]: message
        for message in current
        if isinstance(message, dict) and message.get("id") is not None
    }

    remove_all_index = None
    for index, entry in enumerate(entries):
        message_type, message_id = _message_type_and_id(entry)
        if message_type == "remove" and message_id == _REMOVE_ALL_MESSAGES:
            remove_all_index = index

    if remove_all_index is not None:
        kept: List[Any] = []
        for entry in entries[remove_all_index + 1 :]:
            message_type, message_id = _message_type_and_id(entry)
            if message_type == "remove":
                kept = [
                    message
                    for message in kept
                    if not (
                        isinstance(message, dict) and message.get("id") == message_id
                    )
                ]
                continue
            message = _entry_message_dict(entry)
            if message is None and message_id is not None:
                message = streamed_by_id.get(message_id)
            if message is None:
                continue
            existing_index = _find_existing_message_index(kept, message)
            if existing_index is None:
                kept.append(message)
            else:
                kept[existing_index] = message
    else:
        ids_to_remove = set()
        replacements: Dict[Any, Any] = {}
        additions: List[Dict[str, Any]] = []
        for entry in entries:
            message_type, message_id = _message_type_and_id(entry)
            if message_type == "remove":
                if message_id is not None:
                    ids_to_remove.add(message_id)
                continue
            if message_id is None:
                continue
            ids_to_remove.discard(message_id)
            message = _entry_message_dict(entry)
            if message is not None:
                existing_index = _find_existing_message_index(current, message)
                if existing_index is not None and (
                    not isinstance(current[existing_index], dict)
                    or current[existing_index].get("id") != message_id
                ):
                    # Matched by tool_call_id: keep the copy already in
                    # state, which may carry streamed subgraph state.
                    continue
            if message_id in streamed_by_id:
                if message is not None:
                    replacements[message_id] = message
            elif message is not None:
                existing_index = _find_existing_message_index(additions, message)
                if existing_index is None:
                    additions.append(message)
                else:
                    additions[existing_index] = message
        kept = [
            replacements.get(message.get("id"), message)
            if isinstance(message, dict)
            else message
            for message in current
            if not (
                isinstance(message, dict) and message.get("id") in ids_to_remove
            )
        ]
        kept.extend(
            message for message in additions if message.get("id") not in ids_to_remove
        )

    if kept != current:
        state["messages"] = kept


def append_langgraph_event(
    state: Dict[str, Any], _namespace: str, type: str, payload: Any
) -> None:
    """
    Append a LangGraph event to the state object.

    Args:
        state: The state dictionary to update
        _namespace: Event namespace (currently unused)
        type: Event type ('messages' or 'updates')
        payload: Event payload containing the data to append
    """

    if type == "messages":
        if "messages" not in state:
            state["messages"] = []

        message = payload[0]
        if _message_type_and_id(message)[0] == "remove":
            # Deletions are applied from the updates channel, which lists the
            # removal together with any messages the node re-adds after it.
            # Applying a streamed remove-all here would clear kept messages
            # that are not re-streamed before that update arrives.
            return
        message_dict = message.model_dump()

        # Check if this is an AIMessageChunk
        is_ai_message_chunk = message_dict.get("type") == "AIMessageChunk"
        if is_ai_message_chunk:
            message_dict["type"] = "ai"
        existing_message_index = _find_existing_message_index(
            state["messages"], message_dict
        )

        if existing_message_index is not None:
            if is_ai_message_chunk:
                existing_message = _plain(state["messages"][existing_message_index])
                new_message_dict = add_ai_message_chunks(
                    AIMessageChunk(**{**existing_message, "type": "AIMessageChunk"}),
                    AIMessageChunk(**{**message_dict, "type": "AIMessageChunk"}),
                ).model_dump()
                new_message_dict["type"] = "ai"
                _patch_message(
                    state["messages"],
                    existing_message_index,
                    new_message_dict,
                )

            else:
                state["messages"][existing_message_index] = message_dict
        else:
            state["messages"].append(message_dict)

    elif type == "updates":
        for node_updates in payload.values():
            # LangGraph lists a node's updates when it writes one channel twice.
            if not isinstance(node_updates, list):
                node_updates = [node_updates]
            for channels in node_updates:
                if not isinstance(channels, dict):
                    continue
                for channel_name, channel_value in channels.items():
                    if channel_name == "messages":
                        _apply_message_removals(state, channel_value)
                        continue

                    state[channel_name] = channel_value


def get_tool_call_subgraph_state(
    controller: RunController,
    namespace: Tuple[str, ...],
    subgraph_node: Union[str, List[str], Callable[[List[str]], bool]],
    default_state: Dict[str, Any],
    *,
    artifact_field_name: Optional[str] = None,
    tool_name: Union[str, List[str]] | None = None,
) -> Dict[str, Any]:
    """
    Get the state for a tool call subgraph by traversing the namespace and checking for subgraph nodes.
    Ensures there's a ToolMessage as the last message and returns its artifact field value.

    Args:
        controller: The run controller managing the state
        subgraph_node: Node name(s) to check against, or a function that checks node names
        namespace: Tuple of strings in format 'node_name:task_id'
        artifact_field_name: Optional field name to extract from artifact
        default_state: Default state to use if artifact field is None

    Returns:
        The artifact field value from the ToolMessage. If the last message is already a ToolMessage,
        returns its artifact field. If it's an AI message with tool calls, creates a ToolMessage
        and returns the appropriate artifact field value.
    """
    # Helper function to check if a node is a subgraph node
    def is_subgraph_node(node_name: str) -> bool:
        if isinstance(subgraph_node, str):
            return node_name == subgraph_node
        elif isinstance(subgraph_node, list):
            return node_name in subgraph_node
        elif callable(subgraph_node):
            return subgraph_node([node_name])
        return False

    def is_subgraph_tool(tool: str) -> bool:
        if isinstance(tool_name, str):
            return tool == tool_name
        elif isinstance(tool_name, list):
            return tool in tool_name
        return True

    # Start with the controller's state
    if controller.state is None:
        controller.state = default_state
    current_state = controller.state

    # Traverse each level of the namespace
    for namespace_part in namespace:
        # Split the namespace part to get node_name
        node_name = namespace_part.split(':')[0]

        # Check if this node is a subgraph node
        if is_subgraph_node(node_name):
            # Check for messages in the current state
            if "messages" not in current_state:
                return current_state

            messages = current_state["messages"]
            if not messages or len(messages) == 0:
                return current_state

            # Get the last message
            last_message = messages[-1]

            # Check if it's an AI message
            if last_message["type"] == "ai":
                # Check if the AI message has tool calls
                tool_calls = last_message.get("tool_calls", [])
                if not tool_calls:
                    # No tool calls, return current state
                    return current_state

                # Get the last tool call
                last_tool_call = tool_calls[-1]
                if not is_subgraph_tool(last_tool_call["name"]):
                    return current_state


                # Create a new tool message for this tool call
                tool_message = ToolMessage(
                    tool_call_id=last_tool_call["id"],
                    name=last_tool_call["name"],
                    artifact={} if artifact_field_name else default_state,
                    content="",
                    additional_kwargs={
                        "streaming": True
                    }
                ).model_dump()

                messages.append(tool_message)
                last_message = messages[-1]

            # Check if last message is already a ToolMessage
            if last_message["type"] == "tool":
                if last_message.get("artifact") is None:
                    last_message["artifact"] = {} if artifact_field_name else default_state
                artifact = last_message["artifact"]

                if artifact_field_name:
                    if artifact.get(artifact_field_name) is None:
                        artifact[artifact_field_name] = default_state
                    current_state = artifact[artifact_field_name]
                else:
                    current_state = artifact

    return current_state
