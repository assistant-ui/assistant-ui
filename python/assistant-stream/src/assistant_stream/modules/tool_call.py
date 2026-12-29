import asyncio
from typing import Any, AsyncGenerator
from assistant_stream.identifiers import generate_prefixed_id
from assistant_stream.queue_stream import enqueue_threadsafe, queue_stream
from assistant_stream.assistant_stream_chunk import (
    AssistantStreamChunk,
    ToolCallApproval,
    ToolCallApprovalChunk,
    ToolCallBeginChunk,
    ToolCallArgsTextFinishChunk,
    ToolCallDeltaChunk,
    ToolModelContentPart,
    ToolResultChunk,
)


def generate_openai_style_tool_call_id():
    return generate_prefixed_id("call_")


class ToolCallController:
    def __init__(
        self,
        queue,
        tool_name: str,
        tool_call_id: str,
        parent_id: str = None,
        *,
        provider_executed: bool = False,
    ):
        self.tool_name = tool_name
        self.tool_call_id = tool_call_id
        self.queue = queue
        self.loop = asyncio.get_running_loop()
        self._closed = False
        self._discarded = False

        begin_chunk = ToolCallBeginChunk(
            tool_call_id=self.tool_call_id,
            tool_name=self.tool_name,
            parent_id=parent_id,
            provider_executed=provider_executed,
        )
        self.queue.put_nowait(begin_chunk)

    def _enqueue(self, chunk) -> None:
        # Chunks emitted on the loop thread enter the queue synchronously, so
        # a caller that next emits straight to the run queue can drain this
        # queue first and keep call order; other threads keep the threadsafe
        # hand-off.
        try:
            running = asyncio.get_running_loop()
        except RuntimeError:
            running = None
        if running is self.loop:
            self.queue.put_nowait(chunk)
        else:
            enqueue_threadsafe(self.loop, self.queue, chunk)

    def drain_pending(self) -> list:
        """Take every chunk not yet forwarded, in emission order.

        The end-of-stream sentinel stays queued so the forwarding stream
        still terminates, and a discarded call yields nothing.
        """
        chunks = []
        while True:
            try:
                chunk = self.queue.get_nowait()
            except asyncio.QueueEmpty:
                break
            self.queue.task_done()
            if chunk is None:
                self.queue.put_nowait(None)
                break
            if not self._discarded:
                chunks.append(chunk)
        return chunks

    def append_args_text(self, args_text_delta: str) -> None:
        """Append an args text delta to the stream."""
        if self._closed:
            return
        chunk = ToolCallDeltaChunk(
            tool_call_id=self.tool_call_id,
            args_text_delta=args_text_delta,
        )
        self._enqueue(chunk)

    def set_approval(self, approval: ToolCallApproval) -> None:
        chunk = ToolCallApprovalChunk(tool_call_id=self.tool_call_id, approval=approval)
        if self._closed:
            return
        self._enqueue(chunk)

    def set_result(self, result: Any) -> None:
        """
        Set the result of the tool call.

        Deprecated: Use set_response() instead.
        """
        import warnings

        warnings.warn(
            "set_result() is deprecated. Use set_response() instead.",
            DeprecationWarning,
            stacklevel=2,
        )
        return self.set_response(result)

    def set_response(
        self,
        result: Any,
        *,
        artifact: Any | None = None,
        is_error: bool = False,
        is_preliminary: bool = False,
        messages: Any | None = None,
        model_content: list[ToolModelContentPart] | None = None,
    ) -> None:
        """Set a tool response. A preliminary response keeps the call open so
        further responses can follow; a final response closes it, and later
        responses are ignored. Any response settles the args text, so
        `append_args_text` must complete before the first one.

        A preliminary response requires a client on an `assistant-stream`
        release that carries interim results; an older decoder settles the
        tool call on the first response and ignores the final one.
        """
        if self._closed:
            return

        chunk = ToolResultChunk(
            tool_call_id=self.tool_call_id,
            result=result,
            artifact=artifact,
            is_error=is_error,
            is_preliminary=is_preliminary,
            messages=messages,
            model_content=model_content,
        )
        self._enqueue(chunk)
        if not is_preliminary:
            self.close()

    def discard(self) -> None:
        """Drop every chunk not yet forwarded and end the stream; later calls do nothing."""
        self._discarded = True
        if self._closed:
            return
        self._closed = True
        self._enqueue(None)

    def close(self) -> None:
        """Close the stream."""
        if self._closed:
            return
        self._closed = True
        self._enqueue(ToolCallArgsTextFinishChunk(tool_call_id=self.tool_call_id))
        self._enqueue(None)


async def create_tool_call(
    tool_name: str,
    tool_call_id: str,
    parent_id: str = None,
    *,
    provider_executed: bool = False,
) -> tuple[AsyncGenerator[AssistantStreamChunk, None], ToolCallController]:
    queue = asyncio.Queue()
    controller = ToolCallController(
        queue, tool_name, tool_call_id, parent_id, provider_executed=provider_executed
    )

    async def stream() -> AsyncGenerator[AssistantStreamChunk, None]:
        async for chunk in queue_stream(controller.queue):
            if not controller._discarded:
                yield chunk

    return stream(), controller
