"""AG-UI events to assistant-ui messages.

`AgUiMessageFolder` turns the events of one AG-UI run into the `aui/v0`
assistant message assistant-ui stores and renders. It needs no AG-UI package:
events are read by field name, from `ag_ui.core` objects or from wire JSON.
"""

from __future__ import annotations

import json
import math
from typing import Any, Literal

RunEndReason = Literal["done", "cancelled", "error"]
"""How a run ended, which sets the settled message's status."""

_WIRE_NAMES = {
    "message_id": "messageId",
    "tool_call_id": "toolCallId",
    "tool_call_name": "toolCallName",
    "parent_message_id": "parentMessageId",
    "subagent_run_id": "subagentRunId",
    "entity_id": "entityId",
    "encrypted_value": "encryptedValue",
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


def _is_time(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


class AgUiMessageFolder:
    """Folds a run's AG-UI events into one `aui/v0` assistant message: text,
    reasoning and tool calls with their results, in the order they started.
    Events of nested subagent runs are left out. The message is the one a tab
    running `useAgUiRuntime` with `joinStrategy: "concat-content"` stores for
    the same events (tests/fixtures/ag_ui_stored_reply.json holds both sides
    to it), reasoning signatures included, so a reload replays them.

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
        # Reasoning wire state, by the reasoning message's id: the id a
        # signature was issued against, the signature, and whether the block
        # opened a model step (it followed a tool result).
        self._reasoning_ids: set[str] = set()
        self._signatures: dict[str, str] = {}
        self._opens_step: set[str] = set()
        self._open_reasoning: str | None = None
        self._tool_message_ids: set[str] = set()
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
            if kind == "reasoning" and self._follows_tool_result():
                self._opens_step.add(message_id)
            part = {"type": kind, "text": ""}
            self._text[key] = part
            self._parts.append(part)
            self.version += 1
        return part

    def _follows_tool_result(self) -> bool:
        last = self._parts[-1] if self._parts else None
        return last is not None and last["type"] == "tool-call" and "result" in last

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
        if kind.startswith("TEXT_MESSAGE_"):
            message_id = self._message_of(event, kind)
            if not message_id:
                return
            if self.message_id is None:
                self.message_id = message_id
            self._append(self._text_part("text", message_id), _field(event, "delta"))
        elif kind in ("REASONING_START", "REASONING_END") or kind.startswith(
            "REASONING_MESSAGE_"
        ):
            self._add_reasoning(event, kind)
        elif kind == "REASONING_ENCRYPTED_VALUE":
            entity_id = _field(event, "entity_id")
            value = _field(event, "encrypted_value")
            # A tool call's or a tool result's value is the backend's own;
            # only a reasoning block's signature is replayed.
            if (
                _field(event, "subtype") == "message"
                and isinstance(value, str)
                and ("reasoning", entity_id) in self._text
            ):
                self._signatures[entity_id] = value
                self.version += 1
        elif kind in ("TOOL_CALL_START", "TOOL_CALL_ARGS", "TOOL_CALL_CHUNK"):
            tool_call_id = _field(event, "tool_call_id")
            if kind == "TOOL_CALL_CHUNK":
                tool_call_id = tool_call_id or self._chunk_tool
                self._chunk_tool = tool_call_id
            if not tool_call_id:
                return
            part = self._tool_part(tool_call_id, _field(event, "tool_call_name"))
            parent_id = _field(event, "parent_message_id")
            if kind == "TOOL_CALL_START" and parent_id:
                if self.message_id is None:
                    self.message_id = parent_id
                if part.get("parentId") != parent_id:
                    part["parentId"] = parent_id
                    self.version += 1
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
            tool_message_id = _field(event, "message_id")
            if tool_message_id:
                self._tool_message_ids.add(tool_message_id)
            self.version += 1
        elif kind == "RUN_ERROR":
            self.error = _field(event, "message") or "The run failed."
            self.version += 1

    def _message_of(self, event: Any, kind: str) -> str | None:
        message_id = _field(event, "message_id")
        if kind.endswith("_CHUNK"):
            message_id = message_id or self._chunk_message.get(kind)
            if message_id:
                self._chunk_message[kind] = message_id
        return message_id or None

    def _append(self, part: dict[str, Any], delta: Any) -> None:
        if delta:
            part["text"] += delta
            self.version += 1

    def _add_reasoning(self, event: Any, kind: str) -> None:
        # As the tab reads them: a start opens a block and times it from the
        # event's timestamp, content goes to the open block (opening the one it
        # names when none is), and an end closes it.
        message_id = self._message_of(event, kind)
        timestamp = _field(event, "timestamp")
        if not _is_time(timestamp):
            timestamp = None
        if kind in ("REASONING_END", "REASONING_MESSAGE_END"):
            if self._open_reasoning is not None and timestamp is not None:
                part = self._text[("reasoning", self._open_reasoning)]
                if "timing" in part:
                    part["timing"] = {**part["timing"], "completedAt": timestamp}
                    self.version += 1
            self._open_reasoning = None
            return
        if not message_id:
            return
        starts = kind in ("REASONING_START", "REASONING_MESSAGE_START")
        names_message = kind.startswith("REASONING_MESSAGE_")
        if starts or self._open_reasoning is None:
            self._open_reasoning = message_id
        else:
            names_message = False
        part = self._text_part("reasoning", self._open_reasoning)
        if names_message and self._open_reasoning not in self._reasoning_ids:
            self._reasoning_ids.add(self._open_reasoning)
            self.version += 1
        if starts and "timing" in part:
            # A block opened again is timed from its first start.
            if "completedAt" in part["timing"]:
                part["timing"] = {"startedAt": part["timing"]["startedAt"]}
                self.version += 1
        elif starts and timestamp is not None:
            part["timing"] = {"startedAt": timestamp}
            self.version += 1
        self._append(part, _field(event, "delta"))

    def _encoded(self) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        """The parts as a tab stores them, and the signed reasoning blocks
        with no text, which ride the metadata at the content slot they
        arrived in: a blank part shows as an empty thought.
        """
        reasoning_ids = {
            id(part): key[1]
            for key, part in self._text.items()
            if key[0] == "reasoning"
        }
        parts: list[dict[str, Any]] = []
        opaque: list[dict[str, Any]] = []
        for part in self._parts:
            if part["type"] == "text":
                if part["text"].strip():
                    parts.append(dict(part))
            elif part["type"] == "reasoning":
                reasoning_id = reasoning_ids[id(part)]
                signature = self._signatures.get(reasoning_id)
                if part["text"] or reasoning_id == self._open_reasoning:
                    meta = {
                        **(
                            {"reasoningId": reasoning_id}
                            if reasoning_id in self._reasoning_ids
                            else {}
                        ),
                        **(
                            {"encryptedValue": signature}
                            if signature is not None
                            else {}
                        ),
                    }
                    parts.append(
                        {
                            **part,
                            **({"providerMetadata": {"agui": meta}} if meta else {}),
                        }
                    )
                elif (
                    reasoning_id.strip()
                    and signature
                    and signature.strip()
                    and not self._names_message(reasoning_id)
                ):
                    opaque.append(
                        {
                            "id": reasoning_id,
                            "encryptedValue": signature,
                            **(
                                {"opensStep": True}
                                if reasoning_id in self._opens_step
                                else {}
                            ),
                            "index": len(parts),
                        }
                    )
            else:
                parts.append(self._encoded_tool_call(part))
        for entry in opaque:
            if entry["index"] == len(parts):
                del entry["index"]
                entry["after"] = True
        return parts, opaque

    def _names_message(self, reasoning_id: str) -> bool:
        # An id that is also a message's would replay as two records.
        return (
            ("text", reasoning_id) in self._text
            or reasoning_id == self.message_id
            or reasoning_id in self._tool_message_ids
        )

    def _encoded_tool_call(self, part: dict[str, Any]) -> dict[str, Any]:
        args_text = self._args[part["toolCallId"]]
        try:
            args = json.loads(args_text) if args_text else {}
        except ValueError:
            args = None
        return {
            **part,
            **({"args": args} if isinstance(args, dict) else {"argsText": args_text}),
        }

    def message(self, reason: RunEndReason | None) -> dict[str, Any]:
        """The message as stored: `reason` None while the run is going."""
        parts, opaque = self._encoded()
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
                "custom": {
                    "agui": {
                        **({"messageId": self.message_id} if self.message_id else {}),
                        **({"opaqueReasoning": opaque} if opaque else {}),
                    }
                }
                if self.message_id or opaque
                else {},
            },
        }
