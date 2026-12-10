"""AG-UI events to assistant-ui messages.

`AgUiMessageFolder` turns the events of one AG-UI run into the `aui/v0`
assistant message assistant-ui stores and renders. It needs no AG-UI package:
events are read by field name, from `ag_ui.core` objects or from wire JSON.
"""

from __future__ import annotations

import copy
import json
import math
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Literal

RunEndReason = Literal["done", "cancelled", "error"]
"""How a run ended, which sets the settled message's status."""

_ROOT = ""
_MAX_SUBAGENT_DEPTH = 16
_MCP_APPS_ACTIVITY = "mcp-apps"
_A2UI_ACTIVITY = "a2ui-surface"
_MCP_APP_URI_SCHEME = "ui://"
# Where an interrupt's `responseSchema` travels when it is not an object, as
# the tab keeps it (react-ag-ui interrupt-internals.ts).
_RAW_RESPONSE_SCHEMA = "__aui_agui_responseSchemaRaw"


def _camel(name: str) -> str:
    head, *rest = name.split("_")
    return head + "".join(word[:1].upper() + word[1:] for word in rest)


def _as_dict(event: Any) -> dict[str, Any] | None:
    if isinstance(event, dict):
        return event
    dump = getattr(event, "model_dump", None)
    if callable(dump):
        return dump(mode="json", by_alias=True, exclude_none=True)
    try:
        values = dict(vars(event))
    except TypeError:
        return None
    kind = values.get("type")
    values["type"] = getattr(kind, "value", kind)
    return values


def _field(event: dict[str, Any], name: str) -> Any:
    value = event.get(name)
    return event.get(_camel(name)) if value is None else value


def _string(event: dict[str, Any], name: str) -> str | None:
    value = _field(event, name)
    return value if isinstance(value, str) else None


def _json_or_text(value: str) -> Any:
    if not value:
        return value
    try:
        # NaN and Infinity are not JSON; a client's parser refuses them too.
        return json.loads(value, parse_constant=_not_json)
    except ValueError:
        return value


def _not_json(constant: str) -> Any:
    raise ValueError(constant)


def _is_time(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def _key(scope: str, id_: str) -> str:
    # A message id is unique only within its run, so a subagent's are scoped.
    return id_ if scope == _ROOT else f"{scope}\u0000{id_}"


def _stringify(value: Any) -> str:
    """`JSON.stringify` for the values JSON parsing gives."""
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


def _content_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    return "".join(
        part["text"]
        for part in content
        if isinstance(part, dict)
        and part.get("type") == "text"
        and isinstance(part.get("text"), str)
    )


def _apply_json_patch(document: Any, operations: list[Any]) -> Any:
    """RFC 6902 on a copy of `document`; raises ValueError on any bad op."""
    document = copy.deepcopy(document)

    def parse(pointer: Any) -> list[str]:
        if not isinstance(pointer, str) or (pointer and not pointer.startswith("/")):
            raise ValueError(pointer)
        return [
            token.replace("~1", "/").replace("~0", "~")
            for token in pointer.split("/")[1:]
        ]

    def index(container: list[Any], token: str, *, end: bool) -> int:
        if end and token == "-":
            return len(container)
        if not token.isdigit() or (token != "0" and token.startswith("0")):
            raise ValueError(token)
        at = int(token)
        if at > len(container) or (not end and at == len(container)):
            raise ValueError(token)
        return at

    def walk(tokens: list[str]) -> Any:
        node = document
        for token in tokens:
            if isinstance(node, dict) and token in node:
                node = node[token]
            elif isinstance(node, list):
                node = node[index(node, token, end=False)]
            else:
                raise ValueError(token)
        return node

    def get(tokens: list[str]) -> Any:
        return walk(tokens)

    def add(tokens: list[str], value: Any) -> None:
        nonlocal document
        if not tokens:
            document = value
            return
        parent = walk(tokens[:-1])
        if isinstance(parent, dict):
            parent[tokens[-1]] = value
        elif isinstance(parent, list):
            parent.insert(index(parent, tokens[-1], end=True), value)
        else:
            raise ValueError(tokens)

    def remove(tokens: list[str]) -> Any:
        if not tokens:
            raise ValueError(tokens)
        parent = walk(tokens[:-1])
        if isinstance(parent, dict) and tokens[-1] in parent:
            return parent.pop(tokens[-1])
        if isinstance(parent, list):
            return parent.pop(index(parent, tokens[-1], end=False))
        raise ValueError(tokens)

    for operation in operations:
        if not isinstance(operation, dict):
            raise ValueError(operation)
        op = operation.get("op")
        path = parse(operation.get("path"))
        if op in ("add", "replace", "test") and "value" not in operation:
            raise ValueError(operation)
        if op == "add":
            add(path, copy.deepcopy(operation["value"]))
        elif op == "remove":
            remove(path)
        elif op == "replace":
            if path:
                remove(path)
            add(path, copy.deepcopy(operation["value"]))
        elif op == "move":
            source = parse(operation.get("from"))
            add(path, remove(source))
        elif op == "copy":
            add(path, copy.deepcopy(get(parse(operation.get("from")))))
        elif op == "test":
            if get(path) != operation["value"]:
                raise ValueError(operation)
        else:
            raise ValueError(operation)
    return document


# A tool-call interrupt the tab answers from the tool call itself (react-ag-ui
# tool-approval.ts): its response schema must accept `{approved, reason?}`.
_ANNOTATIONS = ("$schema", "$id", "title", "description")
_SCHEMA_TYPES = {"null", "boolean", "object", "array", "number", "integer", "string"}


def _unique_strings(value: Any) -> bool:
    return (
        isinstance(value, list)
        and all(isinstance(entry, str) for entry in value)
        and len(set(value)) == len(value)
    )


def _is_schema_type(value: Any) -> bool:
    if isinstance(value, str):
        return value in _SCHEMA_TYPES
    return (
        isinstance(value, list)
        and len(value) > 0
        and _unique_strings(value)
        and all(entry in _SCHEMA_TYPES for entry in value)
    )


def _accepts_type(value: Any, primitive: str) -> bool:
    return value == primitive or (
        isinstance(value, list) and _is_schema_type(value) and primitive in value
    )


def _accepts_only(schema: Any, primitive: str) -> bool:
    return isinstance(schema, dict) and all(
        _accepts_type(value, primitive)
        if keyword == "type"
        else keyword in _ANNOTATIONS and isinstance(value, str)
        for keyword, value in schema.items()
    )


def _is_well_formed_sub_schema(schema: Any) -> bool:
    if isinstance(schema, bool):
        return True
    if not isinstance(schema, dict):
        return False
    shapes = {
        "type": _is_schema_type,
        "required": _unique_strings,
        **{annotation: lambda v: isinstance(v, str) for annotation in _ANNOTATIONS},
        "properties": lambda v: isinstance(v, dict)
        and all(_is_well_formed_sub_schema(entry) for entry in v.values()),
        "items": _is_well_formed_sub_schema,
    }
    return all(
        keyword not in shapes or shapes[keyword](value)
        for keyword, value in schema.items()
    )


def _accepts_seam_properties(properties: Any) -> bool:
    if not isinstance(properties, dict):
        return False
    for name, schema in properties.items():
        if name == "approved":
            if not _accepts_only(schema, "boolean"):
                return False
        elif name == "reason":
            if not _accepts_only(schema, "string"):
                return False
        elif not _is_well_formed_sub_schema(schema):
            return False
    return True


_SEAM_SAFE_KEYWORDS = {
    "$schema": lambda v: isinstance(v, str),
    "$id": lambda v: isinstance(v, str),
    "title": lambda v: isinstance(v, str),
    "description": lambda v: isinstance(v, str),
    "type": lambda v: _accepts_type(v, "object"),
    "required": lambda v: isinstance(v, list)
    and all(entry == "approved" for entry in v)
    and len(set(v)) == len(v),
    "properties": _accepts_seam_properties,
}


def _is_seam_answerable(schema: Any) -> bool:
    if schema is None:
        return True
    return isinstance(schema, dict) and all(
        keyword in _SEAM_SAFE_KEYWORDS and _SEAM_SAFE_KEYWORDS[keyword](value)
        for keyword, value in schema.items()
    )


def _is_gate(interrupt: dict[str, Any]) -> bool:
    return (
        interrupt["reason"] == "tool_call"
        and bool(interrupt["id"])
        and bool(interrupt.get("toolCallId"))
        and _RAW_RESPONSE_SCHEMA not in interrupt
        and _is_seam_answerable(interrupt.get("responseSchema"))
    )


def _approvals(
    interrupts: list[dict[str, Any]] | None, bound: set[str]
) -> dict[str, dict[str, Any]]:
    if not interrupts or not all(_is_gate(interrupt) for interrupt in interrupts):
        return {}
    tool_call_ids = [interrupt["toolCallId"] for interrupt in interrupts]
    ids = [interrupt["id"] for interrupt in interrupts]
    if (
        not all(id_ in bound for id_ in tool_call_ids)
        or len(set(tool_call_ids)) != len(tool_call_ids)
        or len(set(ids)) != len(ids)
    ):
        return {}
    return {
        interrupt["toolCallId"]: {
            "id": interrupt["id"],
            **({"prompt": interrupt["message"]} if "message" in interrupt else {}),
        }
        for interrupt in interrupts
    }


def _parse_interrupt(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    if not isinstance(raw.get("id"), str) or not isinstance(raw.get("reason"), str):
        return None
    interrupt: dict[str, Any] = {"id": raw["id"], "reason": raw["reason"]}
    for name in ("message", "toolCallId", "subagentRunId", "expiresAt"):
        if isinstance(raw.get(name), str):
            interrupt[name] = raw[name]
    schema = raw.get("responseSchema")
    if isinstance(schema, dict):
        interrupt["responseSchema"] = schema
    if isinstance(raw.get("metadata"), dict):
        interrupt["metadata"] = raw["metadata"]
    if schema is not None and not isinstance(schema, dict):
        interrupt[_RAW_RESPONSE_SCHEMA] = schema
    return interrupt


@dataclass
class _ToolCall:
    tool_call_id: str
    name: str
    scope: str
    args_text: str = ""
    parent_id: str | None = None
    result: Any = None
    has_result: bool = False
    is_error: bool | None = None
    model_content: list[dict[str, Any]] | None = None
    result_metadata: dict[str, Any] | None = None
    tool_message_id: str | None = None
    # The values the backend asks back with the call and with its result.
    encrypted_value: str | None = None
    result_encrypted_value: str | None = None
    mcp_app_uri: str | None = None
    mcp_app_server_id: str | None = None
    result_from_mcp: bool = False


@dataclass
class _Subagent:
    run_id: str
    name: str
    created_at: str
    description: str | None = None
    parent_subagent_run_id: str | None = None
    parent_tool_call_id: str | None = None
    status: dict[str, Any] = field(default_factory=lambda: {"type": "running"})
    result: Any = None
    has_result: bool = False
    interrupt_ids: list[str] | None = None
    error_code: str | None = None


class AgUiMessageFolder:
    """Folds a run's AG-UI events into one `aui/v0` assistant message. The
    message is the one a tab running `useAgUiRuntime` with
    `joinStrategy: "concat-content"` stores for the same events: text,
    reasoning with its signatures and timing, tool calls with their results,
    approvals and MCP App links, data parts for custom and activity events,
    and each subagent's messages under the tool call that started it.
    tests/fixtures/ag_ui_stored_reply.json holds both sides to it. Not folded:
    A2UI surfaces (`a2ui-surface` activity) and the tab's own stream timing.

        folder = AgUiMessageFolder()
        for event in events:
            folder.add(event)
        folder.message(None)    # the message so far, status running
        folder.message("done")  # the settled message

    `version` goes up whenever the message changes, so a writer can tell
    whether there is anything new to store. `message_id` is the id the run
    gave its first message: a client that follows the run knows the reply by
    the same id.
    """

    def __init__(self) -> None:
        self._reset()
        self._version = 0
        self._last = self._snapshot()

    def _reset(self) -> None:
        # Parts in display order: ("text" | "reasoning", key, scope),
        # ("tool-call", id, scope) or ("data", data part, scope).
        self._order: list[tuple[str, Any, str]] = []
        self._texts: dict[str, str] = {}
        self._reasoning: dict[str, dict[str, Any]] = {}
        # Reasoning wire state by part key: the reasoning message id a
        # signature was issued against, the signature, and whether the block
        # opened a model step (it followed a tool result).
        self._reasoning_ids: dict[str, str] = {}
        self._signatures: dict[str, tuple[str, str]] = {}
        self._opens_step: set[str] = set()
        self._open_reasoning: dict[str, str] = {}
        self._tools: dict[str, _ToolCall] = {}
        self._activity: dict[str, dict[str, Any]] = {}
        self._last_result: dict[str, str] = {}
        self._subagents: dict[str, _Subagent] = {}
        self._tool_message_ids: set[str] = set()
        self._pending_text: dict[str, str] = {}
        self._status: dict[str, Any] | None = None
        self._interrupts: list[dict[str, Any]] | None = None
        self._pending_tool_call_ids: list[str] | None = None
        self.error: str | None = None
        self.message_id: str | None = None
        # A chunk names its message or tool call only when it starts one.
        self._chunk_message: dict[str, str] = {}
        self._chunk_tool: str | None = None

    @property
    def empty(self) -> bool:
        return not self._order

    @property
    def version(self) -> int:
        current = self._snapshot()
        if current != self._last:
            self._last = current
            self._version += 1
        return self._version

    def _snapshot(self) -> str:
        return json.dumps(self.message(None), sort_keys=True)

    def add(self, event: Any) -> None:
        """Folds one event: an `ag_ui.core` event object, or its wire JSON
        as a dict. Events it has no part for are ignored.
        """
        event = _as_dict(event)
        if event is None:
            return
        kind = _field(event, "type")
        kind = getattr(kind, "value", kind)
        if not isinstance(kind, str):
            return
        scope = _string(event, "subagent_run_id") or _ROOT
        if kind == "RUN_STARTED":
            self._reset()
        elif kind.startswith("TEXT_MESSAGE_"):
            self._add_text(event, kind, scope)
        elif kind == "CUSTOM":
            name = _string(event, "name")
            if name:
                part = {"type": "data", "name": name}
                if "value" in event:
                    part["data"] = event["value"]
                self._order.append(("data", part, _ROOT))
        elif kind in ("REASONING_START", "REASONING_END") or kind.startswith(
            "REASONING_MESSAGE_"
        ):
            self._add_reasoning(event, kind, scope)
        elif kind == "REASONING_ENCRYPTED_VALUE":
            self._add_encrypted_value(event, scope)
        elif kind in ("TOOL_CALL_START", "TOOL_CALL_CHUNK"):
            tool_call_id = _string(event, "tool_call_id")
            if kind == "TOOL_CALL_CHUNK":
                tool_call_id = tool_call_id or self._chunk_tool
                if tool_call_id != self._chunk_tool:
                    self._chunk_tool = tool_call_id
                    if tool_call_id:
                        self._start_tool_call(event, tool_call_id, scope)
            elif tool_call_id:
                self._start_tool_call(event, tool_call_id, scope)
            if tool_call_id and kind == "TOOL_CALL_CHUNK":
                self._append_args(tool_call_id, _string(event, "delta"))
        elif kind == "TOOL_CALL_ARGS":
            tool_call_id = _string(event, "tool_call_id")
            if tool_call_id:
                self._append_args(tool_call_id, _string(event, "delta"))
        elif kind == "TOOL_CALL_RESULT":
            self._add_tool_result(event, scope)
        elif kind == "ACTIVITY_SNAPSHOT":
            self._add_activity_snapshot(event, scope)
        elif kind == "ACTIVITY_DELTA":
            self._add_activity_delta(event, scope)
        elif kind.startswith("SUBAGENT_"):
            self._add_subagent(event, kind)
        elif kind == "MESSAGES_SNAPSHOT":
            self._add_messages_snapshot(event)
        elif kind == "RUN_FINISHED":
            self._finish(_field(event, "outcome"))
        elif kind == "RUN_ERROR":
            self.error = _string(event, "message") or "The run failed."
            message = _string(event, "message")
            self._end(
                {
                    "type": "incomplete",
                    "reason": "error",
                    **({"error": message} if message is not None else {}),
                }
            )
        elif kind == "RUN_CANCELLED":
            self._cancel()

    def _add_encrypted_value(self, event: dict[str, Any], scope: str) -> None:
        entity_id = _string(event, "entity_id")
        value = _string(event, "encrypted_value")
        subtype = _field(event, "subtype")
        if not entity_id or value is None:
            return
        if subtype == "tool-call":
            call = self._tools.get(entity_id)
            if call is not None:
                call.encrypted_value = value
            return
        if subtype != "message":
            return
        result_of = next(
            (c for c in self._tools.values() if c.tool_message_id == entity_id), None
        )
        if result_of is not None:
            result_of.result_encrypted_value = value
            return
        key = _key(scope, entity_id)
        if value and key in self._reasoning:
            self._signatures[key] = (entity_id, value)

    def _add_text(self, event: dict[str, Any], kind: str, scope: str) -> None:
        message_id = _string(event, "message_id")
        if kind == "TEXT_MESSAGE_CHUNK":
            message_id = message_id or self._chunk_message.get(kind)
            if message_id:
                self._chunk_message[kind] = message_id
        if not message_id:
            return
        if scope == _ROOT and self.message_id is None:
            self.message_id = message_id
        key = _key(scope, message_id)
        if key not in self._texts:
            self._texts[key] = ""
            self._order.append(("text", key, scope))
            if scope == _ROOT and message_id in self._pending_text:
                self._texts[key] = self._pending_text.pop(message_id)
        delta = _string(event, "delta")
        if delta and kind in ("TEXT_MESSAGE_CONTENT", "TEXT_MESSAGE_CHUNK"):
            self._texts[key] += delta

    def _follows_tool_result(self) -> bool:
        for kind, ref, scope in reversed(self._order):
            if kind == "data":
                continue
            if kind == "tool-call":
                call = self._tools[ref]
                if call.scope != _ROOT:
                    continue
                return call.has_result
            if scope == _ROOT:
                return False
        return False

    def _add_reasoning(self, event: dict[str, Any], kind: str, scope: str) -> None:
        # As the tab reads them: a start opens a block and times it from the
        # event's timestamp, content goes to the open block (opening the one
        # it names when none is), and an end closes it.
        message_id = _string(event, "message_id")
        if kind == "REASONING_MESSAGE_CHUNK":
            message_id = message_id or self._chunk_message.get(kind)
            if message_id:
                self._chunk_message[kind] = message_id
        timestamp = _field(event, "timestamp")
        if not _is_time(timestamp):
            timestamp = None
        if kind in ("REASONING_END", "REASONING_MESSAGE_END"):
            open_key = self._open_reasoning.pop(scope, None)
            part = self._reasoning.get(open_key) if open_key else None
            if part is not None and "timing" in part and timestamp is not None:
                part["timing"] = {**part["timing"], "completedAt": timestamp}
            return
        if not message_id:
            return
        starts = kind in ("REASONING_START", "REASONING_MESSAGE_START")
        if starts or scope not in self._open_reasoning:
            key = _key(scope, message_id)
            if kind != "REASONING_START":
                self._reasoning_ids[key] = message_id
            if key not in self._reasoning:
                if scope == _ROOT and self._follows_tool_result():
                    self._opens_step.add(key)
                self._reasoning[key] = {"text": ""}
                self._order.append(("reasoning", key, scope))
            part = self._reasoning[key]
            if "timing" in part:
                part["timing"] = {"startedAt": part["timing"]["startedAt"]}
            elif starts and timestamp is not None:
                part["timing"] = {"startedAt": timestamp}
            self._open_reasoning[scope] = key
        delta = _string(event, "delta")
        if delta and kind in ("REASONING_MESSAGE_CONTENT", "REASONING_MESSAGE_CHUNK"):
            self._reasoning[self._open_reasoning[scope]]["text"] += delta

    def _start_tool_call(
        self, event: dict[str, Any], tool_call_id: str, scope: str
    ) -> None:
        parent_id = _string(event, "parent_message_id") or None
        if scope == _ROOT and parent_id and self.message_id is None:
            self.message_id = parent_id
        if not any(
            kind == "tool-call" and ref == tool_call_id for kind, ref, _ in self._order
        ):
            self._insert_tool_call(tool_call_id, scope, parent_id)
        # A start that repeats an id begins the call again, as the tab reads it.
        self._tools[tool_call_id] = _ToolCall(
            tool_call_id=tool_call_id,
            name=_string(event, "tool_call_name") or "tool",
            scope=scope,
            parent_id=parent_id,
        )

    def _insert_tool_call(
        self, tool_call_id: str, scope: str, parent_id: str | None
    ) -> None:
        # The message and tool-call channels are unordered on the wire, so a
        # call goes right after its parent's text, with its siblings.
        entry = ("tool-call", tool_call_id, scope)
        parent_key = _key(scope, parent_id) if parent_id else None
        parent_index = next(
            (
                i
                for i, (kind, ref, _) in enumerate(self._order)
                if kind == "text" and ref == parent_key
            ),
            -1,
        )
        if parent_index == -1:
            self._order.append(entry)
            return

        def is_sibling(i: int) -> bool:
            kind, ref, _ = self._order[i]
            call = self._tools.get(ref) if kind == "tool-call" else None
            return (
                call is not None and call.parent_id == parent_id and call.scope == scope
            )

        last_sibling = max(
            (i for i in range(len(self._order)) if is_sibling(i)), default=-1
        )
        at = max(parent_index, last_sibling) + 1
        while at < len(self._order):
            kind, _, part_scope = self._order[at]
            if is_sibling(at) or (
                kind == "reasoning"
                and part_scope == _ROOT
                and scope == _ROOT
                and last_sibling == -1
            ):
                at += 1
                continue
            break
        self._order.insert(at, entry)

    def _append_args(self, tool_call_id: str, delta: str | None) -> None:
        call = self._tools.get(tool_call_id)
        if call is not None and delta:
            call.args_text += delta

    def _add_tool_result(self, event: dict[str, Any], scope: str) -> None:
        tool_call_id = _string(event, "tool_call_id")
        if not tool_call_id:
            return
        raw = _field(event, "content")
        content: Any = (
            raw if isinstance(raw, list) else (raw if isinstance(raw, str) else "")
        )
        call = self._tools.get(tool_call_id)
        if call is None:
            call = _ToolCall(tool_call_id=tool_call_id, name="tool", scope=scope)
            self._tools[tool_call_id] = call
        if not any(
            kind == "tool-call" and ref == tool_call_id for kind, ref, _ in self._order
        ):
            self._order.append(("tool-call", tool_call_id, call.scope))
        # AG-UI's own client drops a result's MCP fields (`structuredContent`,
        # `_meta`, `isError`) before the tab sees them, so they are not read.
        is_error = False if _field(event, "role") == "tool" else None
        text = _content_text(content)
        if call.result_from_mcp:
            # An MCP App's snapshot already set the result.
            if call.model_content is None:
                call.model_content = [{"type": "text", "text": text}]
            if call.is_error is None:
                call.is_error = is_error
        else:
            call.result = (
                content if isinstance(content, list) else _json_or_text(content)
            )
            call.has_result = True
            if isinstance(content, list):
                call.model_content = None
            call.is_error = is_error
        tool_message_id = _string(event, "message_id")
        if tool_message_id:
            call.tool_message_id = tool_message_id
            self._tool_message_ids.add(tool_message_id)
        metadata = _field(event, "metadata")
        if isinstance(metadata, dict):
            call.result_metadata = {**(call.result_metadata or {}), **metadata}
        self._last_result[scope] = tool_call_id

    def _add_activity_snapshot(self, event: dict[str, Any], scope: str) -> None:
        activity_type = _string(event, "activity_type")
        content = _field(event, "content")
        if not activity_type or not isinstance(content, dict):
            return
        if activity_type == _A2UI_ACTIVITY:
            return
        if activity_type == _MCP_APPS_ACTIVITY:
            tool_call_id = content.get("toolCallId")
            call = (
                self._tools.get(tool_call_id)
                if isinstance(tool_call_id, str)
                else self._tools.get(self._last_result.get(scope, ""))
            )
            uri = content.get("resourceUri")
            if (
                call is None
                or not isinstance(uri, str)
                or not uri.startswith(_MCP_APP_URI_SCHEME)
            ):
                return
            call.mcp_app_uri = uri
            for name in ("serverId", "serverHash"):
                server = content.get(name)
                if isinstance(server, str) and server:
                    call.mcp_app_server_id = server
                    break
            result = content.get("result")
            if isinstance(result, dict):
                if call.has_result and call.model_content is None:
                    call.model_content = [
                        {
                            "type": "text",
                            "text": call.result
                            if isinstance(call.result, str)
                            else _stringify(call.result),
                        }
                    ]
                call.result, call.has_result = result, True
                call.result_from_mcp = True
                if isinstance(result.get("isError"), bool):
                    call.is_error = result["isError"]
            return
        message_id = _string(event, "message_id")
        key = _key(
            scope,
            f"message:{message_id}"
            if message_id is not None
            else f"type:{activity_type}",
        )
        part = self._activity.get(key)
        if part is not None:
            if _field(event, "replace") is False:
                return
            part["name"] = f"agui-activity/{activity_type}"
            part["data"] = content
            return
        part = {
            "type": "data",
            "name": f"agui-activity/{activity_type}",
            "data": content,
        }
        self._activity[key] = part
        self._order.append(("data", part, scope))

    def _add_activity_delta(self, event: dict[str, Any], scope: str) -> None:
        message_id = _string(event, "message_id")
        activity_type = _string(event, "activity_type")
        patch = _field(event, "patch")
        if not message_id or not activity_type or not isinstance(patch, list):
            return
        part = self._activity.get(_key(scope, f"message:{message_id}"))
        if part is None or not patch:
            return
        try:
            document = _apply_json_patch(part["data"], patch)
        except (ValueError, KeyError, IndexError, TypeError):
            return
        if isinstance(document, dict):
            part["name"] = f"agui-activity/{activity_type}"
            part["data"] = document

    def _add_subagent(self, event: dict[str, Any], kind: str) -> None:
        run_id = _string(event, "subagent_run_id")
        if not run_id:
            return
        run = self._subagents.get(run_id)
        if kind == "SUBAGENT_STARTED":
            name = _string(event, "name")
            if not name:
                return
            description = _string(event, "description")
            if run is not None:
                # A suspended subagent is announced again when it resumes.
                run.name = name
                if description is not None:
                    run.description = description
                run.status = {"type": "running"}
                return
            self._subagents[run_id] = _Subagent(
                run_id=run_id,
                name=name,
                created_at=datetime.now(timezone.utc)
                .isoformat(timespec="milliseconds")
                .replace("+00:00", "Z"),
                description=description,
                parent_subagent_run_id=_string(event, "parent_subagent_run_id"),
                parent_tool_call_id=_string(event, "parent_tool_call_id"),
            )
        elif run is None:
            return
        elif kind == "SUBAGENT_FINISHED":
            outcome = _field(event, "outcome")
            suspended = isinstance(outcome, dict) and outcome.get("type") == "suspended"
            run.status = (
                {"type": "requires-action", "reason": "interrupt"}
                if suspended
                else {"type": "complete", "reason": "unknown"}
            )
            if "result" in event:
                run.result, run.has_result = event["result"], True
            ids = outcome.get("interruptIds") if suspended else None
            if isinstance(ids, list):
                run.interrupt_ids = [id_ for id_ in ids if isinstance(id_, str)]
        elif kind == "SUBAGENT_ERROR":
            message = _string(event, "message")
            run.status = {
                "type": "incomplete",
                "reason": "error",
                **({"error": message} if message is not None else {}),
            }
            code = _string(event, "code")
            if code is not None:
                run.error_code = code

    def _add_messages_snapshot(self, event: dict[str, Any]) -> None:
        messages = _field(event, "messages")
        if not isinstance(messages, list):
            return
        self._pending_text.clear()
        for message in messages:
            if not isinstance(message, dict) or message.get("role") != "assistant":
                continue
            content = message.get("content")
            if isinstance(content, str) and isinstance(message.get("id"), str):
                if message["id"] in self._texts:
                    self._texts[message["id"]] = content
                else:
                    self._pending_text[message["id"]] = content
            tool_calls = message.get("toolCalls")
            for call in tool_calls if isinstance(tool_calls, list) else []:
                function = call.get("function") if isinstance(call, dict) else None
                args = function.get("arguments") if isinstance(function, dict) else None
                state = (
                    self._tools.get(call.get("id")) if isinstance(call, dict) else None
                )
                if isinstance(args, str) and args and state and not state.args_text:
                    state.args_text = args

    def _finish(self, outcome: Any) -> None:
        outcome = outcome if isinstance(outcome, dict) else {}
        if outcome.get("type") == "cancelled":
            self._interrupts = None
            self._end({"type": "incomplete", "reason": "cancelled"})
            return
        if outcome.get("type") == "interrupt" and isinstance(
            outcome.get("interrupts"), list
        ):
            interrupts = [
                parsed
                for parsed in map(_parse_interrupt, outcome["interrupts"])
                if parsed is not None
            ]
            if interrupts:
                self._interrupts = interrupts
                self._end({"type": "requires-action", "reason": "interrupt"})
                return
        self._interrupts = None
        pending = (
            outcome.get("pendingToolCallIds")
            if outcome.get("type") == "success"
            else None
        )
        if not (isinstance(pending, list) and all(isinstance(i, str) for i in pending)):
            pending = None
        self._end(self._settled_status(pending))
        self._pending_tool_call_ids = (
            pending if pending and self._status["type"] == "requires-action" else None
        )

    def _settled_status(self, pending: list[str] | None) -> dict[str, Any]:
        if pending:
            unresolved = any(
                id_ in self._tools and not self._tools[id_].has_result
                for id_ in pending
            )
        else:
            unresolved = any(not call.has_result for call in self._tools.values())
        return (
            {"type": "requires-action", "reason": "tool-calls"}
            if unresolved
            else {"type": "complete", "reason": "unknown"}
        )

    def _cancel(self) -> None:
        # A cancel after the run finished keeps the finished answer, and an
        # interrupt the run delivered stays answerable.
        if self._status is not None and (
            self._status["type"] == "complete"
            or self._status == {"type": "requires-action", "reason": "interrupt"}
        ):
            return
        self._end({"type": "incomplete", "reason": "cancelled"})

    def _end(self, status: dict[str, Any]) -> None:
        self._status = status
        for run in self._subagents.values():
            if run.status["type"] == "running":
                run.status = status

    # Encoding, as aui/v0 stores the tab's parts.

    def _reachable(self) -> tuple[dict[str, list[str]], set[str]]:
        children: dict[str, list[str]] = {}
        for run in self._subagents.values():
            if run.parent_tool_call_id:
                children.setdefault(run.parent_tool_call_id, []).append(run.run_id)
        reachable: set[str] = set()

        def walk(scope: str, depth: int) -> None:
            if depth > _MAX_SUBAGENT_DEPTH:
                return
            for call in self._tools.values():
                if call.scope != scope:
                    continue
                for run_id in children.get(call.tool_call_id, []):
                    if run_id in reachable:
                        continue
                    reachable.add(run_id)
                    walk(run_id, depth + 1)

        walk(_ROOT, 0)
        return children, reachable

    def _encode_tool_call(
        self,
        call: _ToolCall,
        approvals: dict[str, dict[str, Any]],
        nested: list[dict[str, Any]],
    ) -> dict[str, Any]:
        try:
            args = json.loads(call.args_text, parse_constant=_not_json)
        except ValueError:
            args = None
        part: dict[str, Any] = {
            "type": "tool-call",
            "toolCallId": call.tool_call_id,
            "toolName": call.name,
        }
        if isinstance(args, dict) and _stringify(args) == call.args_text:
            part["args"] = args
        else:
            part["argsText"] = call.args_text
        if call.has_result:
            part["result"] = call.result
        if call.model_content is not None:
            part["modelContent"] = call.model_content
        agui = {
            **(
                {"encryptedValue": call.encrypted_value}
                if call.encrypted_value is not None
                else {}
            ),
            **(
                {"resultEncryptedValue": call.result_encrypted_value}
                if call.result_encrypted_value is not None
                else {}
            ),
            **(
                {"messageMetadata": call.result_metadata}
                if call.result_metadata is not None
                else {}
            ),
        }
        if agui:
            part["providerMetadata"] = {"agui": agui}
        if call.is_error:
            part["isError"] = True
        if call.mcp_app_uri:
            part["mcp"] = {
                "app": {
                    "resourceUri": call.mcp_app_uri,
                    **(
                        {"serverId": call.mcp_app_server_id}
                        if call.mcp_app_server_id
                        else {}
                    ),
                }
            }
        if call.tool_call_id in approvals:
            part["approval"] = approvals[call.tool_call_id]
        if call.parent_id:
            part["parentId"] = call.parent_id
        if nested:
            part["messages"] = nested
        return part

    def _encode(
        self, settled: dict[str, Any] | None
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        """The parts as a tab stores them, and the signed reasoning blocks
        with no text, which ride the metadata at the content slot they
        arrived in: a blank part shows as an empty thought. A subagent still
        running when the run settles ends with it.
        """
        children, reachable = self._reachable()
        approvals = _approvals(
            self._interrupts
            if self._status is not None and self._status["type"] == "requires-action"
            else None,
            set(self._tools),
        )
        by_scope: dict[str, list[tuple[str, Any, str]]] = {}
        for entry in self._order:
            kind, ref, scope = entry
            raw_scope = self._tools[ref].scope if kind == "tool-call" else scope
            bucket = (
                raw_scope if raw_scope == _ROOT or raw_scope in reachable else _ROOT
            )
            by_scope.setdefault(bucket, []).append(entry)
        opaque: list[dict[str, Any]] = []

        def parts_of(scope: str, depth: int) -> list[dict[str, Any]]:
            parts: list[dict[str, Any]] = []
            root = scope == _ROOT
            for kind, ref, part_scope in by_scope.get(scope, []):
                if kind == "text":
                    if self._texts[ref].strip():
                        parts.append({"type": "text", "text": self._texts[ref]})
                elif kind == "data":
                    parts.append(dict(ref))
                elif kind == "tool-call":
                    call = self._tools[ref]
                    nested = [
                        message
                        for run_id in children.get(call.tool_call_id, [])
                        if run_id in reachable
                        for message in [nested_message(run_id, depth)]
                        if message is not None
                    ]
                    parts.append(self._encode_tool_call(call, approvals, nested))
                else:
                    reasoning = self._reasoning[ref]
                    signature = self._signatures.get(ref)
                    if reasoning["text"] or self._open_reasoning.get(part_scope) == ref:
                        meta = {
                            **(
                                {"reasoningId": self._reasoning_ids[ref]}
                                if ref in self._reasoning_ids
                                else {}
                            ),
                            **({"encryptedValue": signature[1]} if signature else {}),
                        }
                        parts.append(
                            {
                                "type": "reasoning",
                                "text": reasoning["text"],
                                **(
                                    {"timing": reasoning["timing"]}
                                    if "timing" in reasoning
                                    else {}
                                ),
                                **(
                                    {"providerMetadata": {"agui": meta}} if meta else {}
                                ),
                            }
                        )
                    elif (
                        root
                        and signature
                        and signature[0].strip()
                        and signature[1].strip()
                        and not self._names_message(signature[0])
                    ):
                        opaque.append(
                            {
                                "id": signature[0],
                                "encryptedValue": signature[1],
                                **(
                                    {"opensStep": True}
                                    if ref in self._opens_step
                                    else {}
                                ),
                                "index": len(parts),
                            }
                        )
            return parts

        def nested_message(run_id: str, depth: int) -> dict[str, Any] | None:
            run = self._subagents.get(run_id)
            if run is None or depth > _MAX_SUBAGENT_DEPTH:
                return None
            custom: dict[str, Any] = {"name": run.name}
            if run.description is not None:
                custom["description"] = run.description
            if run.parent_subagent_run_id is not None:
                custom["parentSubagentRunId"] = run.parent_subagent_run_id
            if run.has_result:
                custom["result"] = run.result
            if run.interrupt_ids is not None:
                custom["interruptIds"] = run.interrupt_ids
            if run.error_code is not None:
                custom["errorCode"] = run.error_code
            status = run.status
            if status["type"] == "running":
                # aui/v0 stores a message still running as cancelled.
                status = settled or {"type": "incomplete", "reason": "cancelled"}
            return {
                "id": run.run_id,
                "role": "assistant",
                "createdAt": run.created_at,
                "status": status,
                "content": parts_of(run_id, depth + 1),
                "metadata": {
                    "unstable_state": None,
                    "unstable_annotations": [],
                    "unstable_data": [],
                    "steps": [],
                    "custom": {"agui": custom},
                },
            }

        parts = parts_of(_ROOT, 0)
        for entry in opaque:
            if entry["index"] == len(parts):
                del entry["index"]
                entry["after"] = True
        return parts, opaque

    def _names_message(self, reasoning_id: str) -> bool:
        # An id that is also a message's would replay as two records.
        return (
            reasoning_id in self._texts
            or reasoning_id == self.message_id
            or reasoning_id in self._tool_message_ids
        )

    def _status_for(self, reason: RunEndReason | None) -> dict[str, Any]:
        if reason is None:
            return {"type": "running"}
        if reason == "error":
            if self._status is not None and self._status.get("reason") == "error":
                return self._status
            return {
                "type": "incomplete",
                "reason": "error",
                "error": self.error or "The run stopped before it finished.",
            }
        if reason == "cancelled":
            if self._status is not None and (
                self._status["type"] == "complete"
                or self._status == {"type": "requires-action", "reason": "interrupt"}
            ):
                return self._status
            return {"type": "incomplete", "reason": "cancelled"}
        if self._status is not None:
            return self._status
        return self._settled_status(None)

    def message(self, reason: RunEndReason | None) -> dict[str, Any]:
        """The message as stored: `reason` None while the run is going."""
        status = self._status_for(reason)
        parts, opaque = self._encode(None if reason is None else status)
        agui: dict[str, Any] = {}
        if self.message_id:
            agui["messageId"] = self.message_id
        if self._interrupts:
            agui["interrupts"] = self._interrupts
        if (
            status == {"type": "requires-action", "reason": "tool-calls"}
            and self._pending_tool_call_ids
        ):
            agui["pendingToolCallIds"] = self._pending_tool_call_ids
        if opaque:
            agui["opaqueReasoning"] = opaque
        return {
            "role": "assistant",
            "status": status,
            "content": parts,
            "metadata": {
                "unstable_annotations": [],
                "unstable_data": [],
                "steps": [],
                "custom": {"agui": agui} if agui else {},
            },
        }
