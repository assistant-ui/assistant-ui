"""AG-UI events to assistant-ui messages.

`AgUiMessageFolder` turns the events of one AG-UI run into the `aui/v0`
assistant message assistant-ui stores and renders. It needs no AG-UI package:
events are read by field name, from `ag_ui.core` objects or from wire JSON.
"""

from __future__ import annotations

import json
from typing import Any, Literal

RunEndReason = Literal["done", "cancelled", "error"]
"""How a run ended, which sets the settled message's status."""

_WIRE_NAMES = {
    "message_id": "messageId",
    "tool_call_id": "toolCallId",
    "tool_call_name": "toolCallName",
    "parent_message_id": "parentMessageId",
    "subagent_run_id": "subagentRunId",
}


def _field(event: Any, name: str) -> Any:
    if isinstance(event, dict):
        value = event.get(name)
        return event.get(_WIRE_NAMES.get(name, name)) if value is None else value
    return getattr(event, name, None)


def _json_or_text(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    try:
        # NaN and Infinity are not JSON; a client's parser refuses them too.
        return json.loads(value, parse_constant=_not_json)
    except ValueError:
        return value


def _not_json(constant: str) -> Any:
    raise ValueError(constant)


class AgUiMessageFolder:
    """Folds a run's AG-UI events into one `aui/v0` assistant message: text,
    reasoning and tool calls with their results, in the order they started.
    Events of nested subagent runs are left out.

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
        self._parts: list[dict[str, Any]] = []
        self._text: dict[tuple[str, str], dict[str, Any]] = {}
        self._tools: dict[str, dict[str, Any]] = {}
        self._args: dict[str, str] = {}
        self.error: str | None = None
        self.message_id: str | None = None
        self.version = 0
        # A chunk names its message or tool call only when it starts one.
        self._chunk_message: dict[str, str] = {}
        self._chunk_tool: str | None = None

    @property
    def empty(self) -> bool:
        return not self._parts

    def _text_part(self, kind: str, message_id: str) -> dict[str, Any]:
        key = (kind, message_id)
        part = self._text.get(key)
        if part is None:
            part = {"type": kind, "text": ""}
            self._text[key] = part
            self._parts.append(part)
            self.version += 1
        return part

    def _tool_part(self, tool_call_id: str, name: str | None) -> dict[str, Any]:
        part = self._tools.get(tool_call_id)
        if part is None:
            part = {
                "type": "tool-call",
                "toolCallId": tool_call_id,
                "toolName": name or "",
            }
            self._tools[tool_call_id] = part
            self._args[tool_call_id] = ""
            self._parts.append(part)
            self.version += 1
        elif name and not part["toolName"]:
            part["toolName"] = name
            self.version += 1
        return part

    def add(self, event: Any) -> None:
        """Folds one event: an `ag_ui.core` event object, or its wire JSON
        as a dict. Events it has no part for are ignored.
        """
        if _field(event, "subagent_run_id"):
            return
        kind = _field(event, "type")
        kind = getattr(kind, "value", kind)
        if not isinstance(kind, str):
            return
        if kind.startswith("TEXT_MESSAGE_") or kind.startswith("REASONING_MESSAGE_"):
            message_id = _field(event, "message_id")
            if kind.endswith("_CHUNK"):
                message_id = message_id or self._chunk_message.get(kind)
                if message_id:
                    self._chunk_message[kind] = message_id
            if not message_id:
                return
            if self.message_id is None and kind.startswith("TEXT_"):
                self.message_id = message_id
            part = self._text_part(
                "text" if kind.startswith("TEXT_") else "reasoning", message_id
            )
            delta = _field(event, "delta")
            if delta:
                part["text"] += delta
                self.version += 1
        elif kind in ("TOOL_CALL_START", "TOOL_CALL_ARGS", "TOOL_CALL_CHUNK"):
            tool_call_id = _field(event, "tool_call_id")
            if kind == "TOOL_CALL_CHUNK":
                tool_call_id = tool_call_id or self._chunk_tool
                self._chunk_tool = tool_call_id
            if not tool_call_id:
                return
            if self.message_id is None and kind == "TOOL_CALL_START":
                self.message_id = _field(event, "parent_message_id") or None
            self._tool_part(tool_call_id, _field(event, "tool_call_name"))
            delta = _field(event, "delta")
            if delta:
                self._args[tool_call_id] += delta
                self.version += 1
        elif kind == "TOOL_CALL_RESULT":
            tool_call_id = _field(event, "tool_call_id")
            if not tool_call_id:
                return
            part = self._tool_part(tool_call_id, None)
            part["result"] = _json_or_text(_field(event, "content"))
            self.version += 1
        elif kind == "RUN_ERROR":
            self.error = _field(event, "message") or "The run failed."
            self.version += 1

    def _encoded_parts(self) -> list[dict[str, Any]]:
        parts: list[dict[str, Any]] = []
        for part in self._parts:
            if part["type"] != "tool-call":
                parts.append(dict(part))
                continue
            args_text = self._args[part["toolCallId"]]
            try:
                args = json.loads(args_text) if args_text else {}
            except ValueError:
                args = None
            parts.append(
                {
                    **part,
                    **(
                        {"args": args}
                        if isinstance(args, dict)
                        else {"argsText": args_text}
                    ),
                }
            )
        return parts

    def message(self, reason: RunEndReason | None) -> dict[str, Any]:
        """The message as stored: `reason` None while the run is going."""
        parts = self._encoded_parts()
        status: dict[str, Any]
        if reason is None:
            status = {"type": "running"}
        elif reason == "cancelled":
            status = {"type": "incomplete", "reason": "cancelled"}
        elif reason == "error":
            status = {
                "type": "incomplete",
                "reason": "error",
                "error": self.error or "The run stopped before it finished.",
            }
        elif any(
            part["type"] == "tool-call" and "result" not in part for part in parts
        ):
            status = {"type": "requires-action", "reason": "tool-calls"}
        else:
            status = {"type": "complete", "reason": "stop"}
        return {
            "role": "assistant",
            "status": status,
            "content": parts,
            "metadata": {
                "unstable_annotations": [],
                "unstable_data": [],
                "steps": [],
                "custom": {},
            },
        }
