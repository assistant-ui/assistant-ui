import logging
from typing import Any

from assistant_stream.assistant_stream_chunk import (
    AssistantStreamChunk,
    FileChunk,
    ReasoningDeltaChunk,
    PartProviderMetadata,
    SourceChunk,
    TextDeltaChunk,
    ToolCallBeginChunk,
    ToolCallDeltaChunk,
    ToolResultChunk,
)
from assistant_stream.serialization._document_source import document_source_fields
from assistant_stream.serialization.tool_args_settle import ToolCallArgsSettler

logger = logging.getLogger("assistant_stream.serialization.assistant_transport")


class _Canonicalizer:
    """Translate the internal flat chunk dialect into the canonical
    assistant-transport wire shape consumed by the TS AssistantTransportDecoder
    and AssistantMessageAccumulator.

    Each content part is framed by `part-start`/`part-finish` at an allocated
    `path`, streamed text flows as `text-delta` into the open part, and chunk
    type names match the TS `AssistantStreamChunk` union. `update-state` and
    `error` are already message-level and pass through unchanged.
    """

    def __init__(self) -> None:
        self._part_counter = 0
        self._append_part: tuple[str, list[int], str | None] | None = None
        self._tool_paths: dict[str, list[int]] = {}
        self._open_tool_parts: set[str] = set()
        self._step_tool_call_ids: list[str] = []
        self._discarded_tool_call_ids: set[str] = set()
        self._tool_args = ToolCallArgsSettler(
            self._finish_tool_call_args,
            self._warn,
            emit_empty_args_text=False,
        )
        self._warned_reasons: set[str] = set()

    def _warn(self, reason: str, detail: str) -> None:
        logger.warning("Dropped assistant-transport chunk (%s): %s", reason, detail)

    def _warn_once(self, reason: str, detail: str) -> None:
        if reason in self._warned_reasons:
            return
        self._warned_reasons.add(reason)
        self._warn(reason, detail)

    def _next_path(self) -> list[int]:
        path = [self._part_counter]
        self._part_counter += 1
        return path

    def _close_append_part(
        self, provider_metadata: PartProviderMetadata | None = None
    ) -> list[dict[str, Any]]:
        if self._append_part is None:
            return []
        frame: dict[str, Any] = {"type": "part-finish", "path": self._append_part[1]}
        if provider_metadata is not None:
            frame["providerMetadata"] = provider_metadata
        self._append_part = None
        return [frame]

    def _start_append_part(
        self,
        part: dict[str, Any],
        parent_id: str | None,
        provider_metadata: PartProviderMetadata | None = None,
    ) -> list[dict[str, Any]]:
        frames = self._close_append_part()
        if parent_id is not None:
            part["parentId"] = parent_id
        if provider_metadata is not None:
            part["providerMetadata"] = provider_metadata
        frames.append({"type": "part-start", "part": part, "path": []})
        self._append_part = (part["type"], self._next_path(), parent_id)
        return frames

    def _append_delta(
        self, chunk: TextDeltaChunk | ReasoningDeltaChunk, text: str, kind: str
    ) -> list[dict[str, Any]]:
        parent_id = chunk.parent_id
        if (
            self._append_part is None
            or self._append_part[0] != kind
            or self._append_part[2] != parent_id
        ):
            frames = self._start_append_part({"type": kind}, parent_id)
        else:
            frames = []
        frame = {"type": "text-delta", "textDelta": text, "path": self._append_part[1]}
        if chunk.provider_metadata is not None:
            frame["providerMetadata"] = chunk.provider_metadata
        frames.append(frame)
        return frames

    def _begin_tool_call(self, chunk: ToolCallBeginChunk) -> list[dict[str, Any]]:
        if chunk.tool_call_id in self._tool_paths:
            self._warn_once(
                "duplicate-tool-call-id",
                f"tool-call-begin for {chunk.tool_call_id}",
            )
            return []
        frames = self._close_append_part()
        path = self._next_path()
        self._tool_paths[chunk.tool_call_id] = path
        self._open_tool_parts.add(chunk.tool_call_id)
        self._step_tool_call_ids.append(chunk.tool_call_id)
        self._discarded_tool_call_ids.discard(chunk.tool_call_id)
        self._tool_args.begin(chunk.tool_call_id)
        part: dict[str, Any] = {
            "type": "tool-call",
            "toolCallId": chunk.tool_call_id,
            "toolName": chunk.tool_name,
        }
        if chunk.provider_executed:
            part["providerExecuted"] = True
        if chunk.parent_id is not None:
            part["parentId"] = chunk.parent_id
        frames.append({"type": "part-start", "part": part, "path": []})
        return frames

    def _tool_call_delta(self, chunk: ToolCallDeltaChunk) -> list[dict[str, Any]]:
        path = self._tool_paths.get(chunk.tool_call_id)
        if path is None:
            self._warn_once(
                "unknown-tool-call-id",
                f"tool-call-delta for {chunk.tool_call_id}",
            )
            return []
        if not self._tool_args.append(chunk.tool_call_id):
            return []
        return [
            {"type": "text-delta", "textDelta": chunk.args_text_delta, "path": path}
        ]

    def _tool_result(self, chunk: ToolResultChunk) -> list[dict[str, Any]]:
        path = self._tool_paths.get(chunk.tool_call_id)
        result: dict[str, Any] = {
            "type": "result",
            "result": chunk.result,
            "isError": chunk.is_error,
        }
        if chunk.artifact is not None:
            result["artifact"] = chunk.artifact
        if chunk.is_preliminary:
            result["isPreliminary"] = True
        if chunk.messages is not None:
            result["messages"] = chunk.messages
        if chunk.model_content is not None:
            result["modelContent"] = chunk.model_content
        if path is None and chunk.tool_call_id in self._discarded_tool_call_ids:
            self._warn_once("discarded-tool-call-id", f"tool-result for {chunk.tool_call_id}")
            return []
        if path is None:
            # A result without a matching tool-call part has no part to address;
            # emit it at the message root so it stays on the wire.
            result["path"] = []
            return [result]
        result["path"] = path
        frames = [result, *self._tool_args.finish(chunk.tool_call_id)]
        if not chunk.is_preliminary:
            frames.extend(self._finish_tool_part(chunk.tool_call_id))
        return frames

    def _finish_tool_call_args(
        self, tool_call_id: str, args_text_delta: str, has_args_text: bool
    ) -> list[dict[str, Any]]:
        path = self._tool_paths.get(tool_call_id)
        if path is None:
            return []
        frames: list[dict[str, Any]] = []
        if args_text_delta:
            frames.append(
                {
                    "type": "text-delta",
                    "textDelta": args_text_delta,
                    "path": path,
                }
            )
        elif not has_args_text:
            frames.append({"type": "text-delta", "textDelta": "{}", "path": path})
        frames.append({"type": "tool-call-args-text-finish", "path": path})
        return frames

    def _finish_tool_part(self, tool_call_id: str) -> list[dict[str, Any]]:
        if tool_call_id not in self._open_tool_parts:
            return []
        self._open_tool_parts.discard(tool_call_id)
        return [{"type": "part-finish", "path": self._tool_paths[tool_call_id]}]

    def _finish_tool_call(
        self, tool_call_id: str, args_text_delta: str = ""
    ) -> list[dict[str, Any]]:
        return [
            *self._tool_args.finish(tool_call_id, args_text_delta),
            *self._finish_tool_part(tool_call_id),
        ]

    def _complete_part(self, part: dict[str, Any]) -> list[dict[str, Any]]:
        return [
            *self._close_append_part(),
            {"type": "part-start", "part": part, "path": []},
            {"type": "part-finish", "path": self._next_path()},
        ]

    def _source(self, chunk: SourceChunk) -> list[dict[str, Any]]:
        part: dict[str, Any] = {
            "type": "source",
            "sourceType": chunk.source_type,
            "id": chunk.id,
            "url": chunk.url,
        }
        if chunk.title is not None:
            part["title"] = chunk.title
        if chunk.parent_id is not None:
            part["parentId"] = chunk.parent_id
        return self._complete_part(part)

    def _file(self, chunk: FileChunk) -> list[dict[str, Any]]:
        part: dict[str, Any] = {
            "type": "file",
            "data": chunk.data,
            "mimeType": chunk.mime_type,
        }
        if chunk.parent_id is not None:
            part["parentId"] = chunk.parent_id
        return self._complete_part(part)

    def translate(self, chunk: AssistantStreamChunk) -> list[dict[str, Any]]:
        match chunk.type:
            case "text-part-start":
                return self._start_append_part(
                    {"type": "text"}, chunk.parent_id, chunk.provider_metadata
                )
            case "text-delta":
                return self._append_delta(chunk, chunk.text_delta, "text")
            case "reasoning-part-start":
                part = {"type": "reasoning"}
                if chunk.unstable_summary is not None:
                    part["unstable_summary"] = chunk.unstable_summary
                return self._start_append_part(part, chunk.parent_id, chunk.provider_metadata)
            case "part-finish":
                if self._append_part is None or self._append_part[2] != chunk.parent_id:
                    self._warn_once("no-open-part", f"part-finish for parent {chunk.parent_id}")
                    return []
                return self._close_append_part(chunk.provider_metadata)
            case "reasoning-delta":
                return self._append_delta(chunk, chunk.reasoning_delta, "reasoning")
            case "tool-call-begin":
                return self._begin_tool_call(chunk)
            case "tool-call-delta":
                return self._tool_call_delta(chunk)
            case "tool-call-approval":
                path = self._tool_paths.get(chunk.tool_call_id)
                if path is None:
                    self._warn_once(
                        "unknown-tool-call-id",
                        f"tool-call-approval for {chunk.tool_call_id}",
                    )
                    return []
                return [{"type": chunk.type, "path": path, "approval": chunk.approval}]
            case "tool-call-args-text-finish":
                return self._finish_tool_call(
                    chunk.tool_call_id, chunk.args_text_delta
                )
            case "tool-result":
                return self._tool_result(chunk)
            case "document-source":
                return self._complete_part({"type": "source", **document_source_fields(chunk)})
            case "source":
                return self._source(chunk)
            case "file":
                return self._file(chunk)
            case "data-part":
                return self._complete_part({"type": "data", **chunk.wire_fields()})
            case "data":
                # The TS union requires `data` to be an array; wrap single values
                # so a dict payload satisfies the accumulator's array spread.
                return [{"type": "data", "data": [chunk.data]}]
            case "annotations":
                return [{"type": "annotations", "annotations": chunk.annotations}]
            case "step-start":
                self._step_tool_call_ids = []
                return [
                    *self._close_append_part(),
                    {"type": "step-start", "messageId": chunk.message_id},
                ]
            case "step-reset":
                return [*self._close_append_part(), *self._reset_step()]
            case "step-finish" | "message-finish":
                frame = {
                    "type": chunk.type,
                    "finishReason": chunk.finish_reason,
                    "usage": {
                        "inputTokens": chunk.input_tokens,
                        "outputTokens": chunk.output_tokens,
                    },
                }
                if chunk.type == "step-finish":
                    frame["isContinued"] = chunk.is_continued
                    return [frame]
                return [*self.close(), frame]
            case "error":
                error = {"type": "error", "error": chunk.error}
                if chunk.code is not None:
                    error["code"] = chunk.code
                if chunk.severity is not None:
                    error["severity"] = chunk.severity
                return [error]
            case "update-state":
                return [{"type": "update-state", "operations": chunk.operations}]
            case _:
                self._warn_once("unknown-chunk-type", chunk.type)
                return []

    def _reset_step(self) -> list[dict[str, Any]]:
        for tool_call_id in self._step_tool_call_ids:
            del self._tool_paths[tool_call_id]
            self._open_tool_parts.discard(tool_call_id)
            self._tool_args.forget(tool_call_id)
        self._discarded_tool_call_ids.update(self._step_tool_call_ids)
        self._step_tool_call_ids = []
        return [{"type": "step-reset"}]

    def close(self) -> list[dict[str, Any]]:
        frames = self._close_append_part()
        for tool_call_id in tuple(self._tool_paths):
            frames.extend(self._finish_tool_call(tool_call_id))
        self._tool_paths.clear()
        self._open_tool_parts.clear()
        self._step_tool_call_ids = []
        self._tool_args.clear()
        return frames
