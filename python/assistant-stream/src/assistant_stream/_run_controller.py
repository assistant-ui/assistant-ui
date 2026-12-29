import asyncio
from typing import Any, AsyncGenerator, List, Literal, Optional, Sequence, Union

from assistant_stream.assistant_stream_chunk import (
    AssistantStreamChunk,
    PartProviderMetadata,
    PartFinishChunk,
    TextPartStartChunk,
    TextDeltaChunk,
    ReasoningDeltaChunk,
    ReasoningPartStartChunk,
    ToolCallApproval,
    ToolCallApprovalChunk,
    ToolCallArgsTextFinishChunk,
    ToolModelContentPart,
    ToolResultChunk,
    DataChunk,
    DataPartChunk,
    ErrorChunk,
    SourceChunk,
    DocumentSourceChunk,
    FileChunk,
    AnnotationsChunk,
    StepStartChunk,
    StepFinishChunk,
    StepResetChunk,
    FinishReason,
    MessageFinishChunk,
)
from assistant_stream.modules.tool_call import (
    ToolCallController,
    generate_openai_style_tool_call_id,
)
from assistant_stream.queue_stream import enqueue_threadsafe
from assistant_stream.state_manager import StateManager


class ReadOnlyCancellationSignal:
    """Read-only view over an asyncio.Event used for cancellation."""

    def __init__(self, event: asyncio.Event):
        self._event = event

    def is_set(self) -> bool:
        return self._event.is_set()

    async def wait(self) -> bool:
        return await self._event.wait()


class RunController:
    def __init__(self, queue, state_data, parent_id: Optional[str] = None):
        self._queue = queue
        self._loop = asyncio.get_running_loop()
        self._dispose_callbacks = []
        self._stream_tasks = []
        self._tool_calls: dict[str, ToolCallController] = {}
        self._step_tool_calls: list[ToolCallController] = []
        self._pending_finishes: dict[ToolCallController, ToolCallArgsTextFinishChunk] = {}
        self._state_manager = StateManager(self._put_chunk_nowait, state_data)
        self._parent_id = parent_id
        self._cancelled_event = asyncio.Event()
        self._cancelled_signal = ReadOnlyCancellationSignal(self._cancelled_event)

    def with_parent_id(self, parent_id: str) -> 'RunController':
        """Create a new RunController instance with the specified parent_id.

        Every field but the parent id is shared with this controller, so the
        derived one skips ``__init__``, which would build and discard a whole
        StateManager and require a running event loop.
        """
        controller = RunController.__new__(RunController)
        controller._queue = self._queue
        controller._loop = self._loop
        controller._dispose_callbacks = self._dispose_callbacks
        controller._stream_tasks = self._stream_tasks
        controller._tool_calls = self._tool_calls
        controller._step_tool_calls = self._step_tool_calls
        controller._pending_finishes = self._pending_finishes
        controller._state_manager = self._state_manager
        controller._parent_id = parent_id
        controller._cancelled_event = self._cancelled_event
        controller._cancelled_signal = self._cancelled_signal
        return controller

    def add_text_part(self, *, provider_metadata: PartProviderMetadata | None = None) -> None:
        """Open a text part; the deltas that follow extend it until it is finished."""
        chunk = TextPartStartChunk(parent_id=self._parent_id, provider_metadata=provider_metadata)
        self._flush_and_put_chunk(chunk)

    def append_text(
        self, text_delta: str, *, provider_metadata: PartProviderMetadata | None = None
    ) -> None:
        """Append a text delta to the stream."""
        chunk = TextDeltaChunk(
            text_delta=text_delta, parent_id=self._parent_id, provider_metadata=provider_metadata
        )
        self._flush_and_put_chunk(chunk)

    def add_reasoning_part(
        self,
        unstable_summary: str | None = None,
        *,
        provider_metadata: PartProviderMetadata | None = None,
    ) -> None:
        chunk = ReasoningPartStartChunk(
            unstable_summary=unstable_summary,
            parent_id=self._parent_id,
            provider_metadata=provider_metadata,
        )
        self._flush_and_put_chunk(chunk)

    def append_reasoning(
        self, reasoning_delta: str, *, provider_metadata: PartProviderMetadata | None = None
    ) -> None:
        """Append a reasoning delta to the stream."""
        chunk = ReasoningDeltaChunk(
            reasoning_delta=reasoning_delta,
            parent_id=self._parent_id,
            provider_metadata=provider_metadata,
        )
        self._flush_and_put_chunk(chunk)

    def finish_part(self, *, provider_metadata: PartProviderMetadata | None = None) -> None:
        """Finish the current text or reasoning part for this parent."""
        chunk = PartFinishChunk(parent_id=self._parent_id, provider_metadata=provider_metadata)
        self._flush_and_put_chunk(chunk)

    def append_state_text(
        self, path: Sequence[Union[str, int]], text_delta: str
    ) -> None:
        """Append a text delta at a state path using an append-text operation."""
        self._state_manager.append_text(path, text_delta)

    def flush(self) -> None:
        """Emit buffered state operations ahead of any subsequent stream chunk."""
        self._state_manager.flush()

    async def add_tool_call(
        self, tool_name: str, tool_call_id: str = None, *, provider_executed: bool = False
    ) -> ToolCallController:
        """Add a tool call. Set provider_executed when the provider handles execution."""
        if tool_call_id is None:
            tool_call_id = generate_openai_style_tool_call_id()

        controller = ToolCallController(
            asyncio.Queue(), tool_name, tool_call_id, self._parent_id, provider_executed=provider_executed
        )
        self._flush_and_put_chunk(controller.queue.get_nowait())
        controller.queue.task_done()
        controller._run = self
        self._dispose_callbacks.append(controller.close)
        self._tool_calls[tool_call_id] = controller
        self._step_tool_calls.append(controller)

        return controller

    def _emit_tool_chunk(self, tool: ToolCallController, chunk: AssistantStreamChunk) -> None:
        self._state_manager.flush()
        finish = None
        if isinstance(chunk, ToolCallArgsTextFinishChunk):
            self._pending_finishes[tool] = chunk
        elif isinstance(chunk, ToolResultChunk) and not chunk.is_preliminary:
            # Older clients release the call at part-finish. A ready result can
            # settle the call before its queued close reaches the consumer.
            finish = self._pending_finishes.pop(tool, None)
        self._loop.call_soon_threadsafe(self._forward_tool_chunk, tool, chunk, finish)

    def _forward_tool_chunk(
        self, tool: ToolCallController, chunk: AssistantStreamChunk,
        finish: ToolCallArgsTextFinishChunk | None,
    ) -> None:
        if isinstance(chunk, ToolCallArgsTextFinishChunk):
            if self._pending_finishes.pop(tool, None) is None:
                return
        if tool._discarded:
            return
        self._queue.put_nowait(chunk)
        if finish is not None:
            self._queue.put_nowait(finish)

    def set_tool_call_approval(self, tool_call_id: str, approval: ToolCallApproval) -> None:
        tool = self._tool_calls.get(tool_call_id)
        if tool is not None:
            tool.set_approval(approval)
        else:
            self._flush_and_put_chunk(ToolCallApprovalChunk(tool_call_id, approval))

    def add_tool_result(
        self,
        tool_call_id: str,
        result: Any,
        *,
        artifact: Any | None = None,
        is_error: bool = False,
        is_preliminary: bool = False,
        messages: Any | None = None,
        model_content: list[ToolModelContentPart] | None = None,
    ) -> None:
        """Add a tool result to the stream, optionally marked as an error, as
        preliminary, or carrying a UI-only artifact."""
        chunk = ToolResultChunk(
            tool_call_id=tool_call_id,
            result=result,
            artifact=artifact,
            is_error=is_error,
            is_preliminary=is_preliminary,
            messages=messages,
            model_content=model_content,
        )
        tool = self._tool_calls.get(tool_call_id)
        if tool is None:
            self._flush_and_put_chunk(chunk)
        else:
            self._emit_tool_chunk(tool, chunk)

    def add_stream(self, stream: AsyncGenerator[AssistantStreamChunk, None]) -> None:
        """Append a substream to the main stream."""
        self._add_stream_task(stream)

    def _add_stream_task(
        self, stream: AsyncGenerator[AssistantStreamChunk, None]
    ) -> asyncio.Task[None]:

        async def reader():
            async for chunk in stream:
                self._flush_and_put_chunk(chunk)

        task = asyncio.create_task(reader())
        self._stream_tasks.append(task)
        return task

    def add_data(self, data: Any) -> None:
        """Emit an event to the main stream."""
        chunk = DataChunk(data=data)
        self._flush_and_put_chunk(chunk)

    def add_data_part(self, name: str, data: Any) -> None:
        """Append a named data part to the message content."""
        self._flush_and_put_chunk(DataPartChunk(name=name, data=data, parent_id=self._parent_id))

    def add_error(
        self,
        error: str,
        *,
        code: str | None = None,
        severity: Literal["critical", "warning", "info"] | None = None,
    ) -> None:
        """Emit an error to the main stream."""
        chunk = ErrorChunk(error=error, code=code, severity=severity)
        self._flush_and_put_chunk(chunk)

    def add_source(self, id: str, url: str, title: Optional[str] = None) -> None:
        """Add a source to the stream."""
        chunk = SourceChunk(
            id=id,
            url=url,
            title=title,
            parent_id=self._parent_id
        )
        self._flush_and_put_chunk(chunk)

    def add_document_source(
        self, id: str, title: str, media_type: str, filename: Optional[str] = None
    ) -> None:
        chunk = DocumentSourceChunk(
            id=id,
            title=title,
            media_type=media_type,
            filename=filename,
            parent_id=self._parent_id,
        )
        self._flush_and_put_chunk(chunk)

    def add_file(self, data: str, mime_type: str) -> None:
        """Add a file to the stream."""
        chunk = FileChunk(
            data=data,
            mime_type=mime_type,
            parent_id=self._parent_id,
        )
        self._flush_and_put_chunk(chunk)

    def add_annotations(self, annotations: List[Any]) -> None:
        """Add annotations to the stream."""
        chunk = AnnotationsChunk(annotations=annotations)
        self._flush_and_put_chunk(chunk)

    def add_step_start(self, message_id: str) -> None:
        """Start a model generation step."""
        chunk = StepStartChunk(message_id=message_id)
        self._step_tool_calls.clear()
        self._flush_and_put_chunk(chunk)

    def add_step_finish(
        self,
        finish_reason: str,
        input_tokens: int = 0,
        output_tokens: int = 0,
        is_continued: bool = False,
    ) -> None:
        """Finish a model generation step and report usage for that step."""
        chunk = StepFinishChunk(
            finish_reason=finish_reason,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            is_continued=is_continued,
        )
        self._flush_and_put_chunk(chunk)

    def add_step_reset(self) -> None:
        """Discard the parts opened since the last step start, including its tool calls.

        Controllers returned by ``add_tool_call`` in the discarded step stop emitting.
        """
        for tool in self._step_tool_calls:
            tool.discard()
            if self._tool_calls.get(tool.tool_call_id) is tool:
                del self._tool_calls[tool.tool_call_id]
        self._step_tool_calls.clear()
        self._flush_and_put_chunk(StepResetChunk())

    def add_message_finish(
        self, finish_reason: FinishReason, input_tokens: int = 0, output_tokens: int = 0
    ) -> None:
        self._flush_and_put_chunk(MessageFinishChunk(finish_reason, input_tokens, output_tokens))

    def _put_chunk_nowait(self, chunk):
        """Helper method to put a chunk in the queue without waiting.

        This is used as a callback for the StateManager.
        """
        enqueue_threadsafe(self._loop, self._queue, chunk)

    def _flush_and_put_chunk(self, chunk):
        """Helper method to flush state operations and put a chunk in the queue.

        This ensures state operations are sent before other operations.
        """
        self._state_manager.flush()
        enqueue_threadsafe(self._loop, self._queue, chunk)

    @property
    def state(self):
        """Access the state proxy object for making state updates.

        This property provides a proxy object that allows navigating to any path
        in the state, reading values, and setting values, which will trigger the
        appropriate state update operation.

        If the state is None, this property returns None directly.
        You can set the root state directly by assigning to this property.

        Example:
            controller.state = {"user": {"name": "John"}, "messages": [{"text": "Hi"}]}
            controller.state["user"]["name"] = "Bob"
            name = controller.state["user"]["name"]
            controller.state["messages"][0]["text"] += " chunk"  # emits append-text once non-empty

            # Explicit equivalent:
            controller.append_state_text(["messages", 0, "text"], " chunk")
        """
        return self._state_manager.state

    @state.setter
    def state(self, value):
        """Set the entire state object.

        Args:
            value: The new state value to set
        """
        self._state_manager.add_operations(
            [{"type": "set", "path": [], "value": value}]
        )

    @property
    def cancelled_event(self) -> ReadOnlyCancellationSignal:
        """Expose cancellation signal for cooperative cancellation."""
        return self._cancelled_signal

    @property
    def is_cancelled(self) -> bool:
        """Return whether this run has been cancelled."""
        return self._cancelled_event.is_set()

    def _mark_cancelled(self) -> None:
        """Set cancellation signal once."""
        if not self._cancelled_event.is_set():
            self._cancelled_event.set()
