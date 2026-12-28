import asyncio
import logging
from anyio import CancelScope
from typing import Any, AsyncGenerator, Callable, Coroutine, List, Literal, Optional, Sequence, Union
from assistant_stream._run_controller import ReadOnlyCancellationSignal, RunController
from assistant_stream.assistant_stream_chunk import (
    AssistantStreamChunk,
    MessageFinishChunk,
    TextDeltaChunk,
    ReasoningDeltaChunk,
    ReasoningPartStartChunk,
    ToolResultChunk,
    DataChunk,
    ErrorChunk,
    _CallbackErrorChunk,
    SourceChunk,
    FileChunk,
    AnnotationsChunk,
    StepStartChunk,
    StepFinishChunk,
    ToolCallBeginChunk,
)
from assistant_stream.modules.tool_call import (
    create_tool_call,
    ToolCallController,
    generate_openai_style_tool_call_id,
)
from assistant_stream.queue_stream import enqueue_threadsafe, queue_stream
from assistant_stream.state_manager import StateManager

logger = logging.getLogger(__name__)
_EARLY_CLOSE_GRACE_SECONDS = 0.2


def _log_detached_task_error(task: asyncio.Task[None]) -> None:
    try:
        task.result()
    except asyncio.CancelledError:
        return
    except Exception:
        logger.warning(
            "Suppressed callback exception after interrupted early-close cleanup",
            exc_info=True,
        )


def _cancel_detached_task(task: asyncio.Task[None]) -> None:
    task.add_done_callback(_log_detached_task_error)
    task.cancel()


async def create_run(
    callback: Callable[[RunController], Coroutine[Any, Any, None]],
    *,
    state: Any | None = None,
) -> AsyncGenerator[AssistantStreamChunk, None]:
    queue = asyncio.Queue()
    controller = RunController(queue, state_data=state)

    async def background_task():
        callback_failed = False
        try:
            await callback(controller)
        except BaseException as e:
            callback_failed = True
            if isinstance(e, Exception):
                controller._flush_and_put_chunk(_CallbackErrorChunk(error=str(e)))
            raise
        finally:
            # Flush any pending state updates before disposing
            controller._state_manager.flush()

            dispose_index = 0

            def drain_dispose_callbacks():
                nonlocal dispose_index
                while dispose_index < len(controller._dispose_callbacks):
                    dispose = controller._dispose_callbacks[dispose_index]
                    dispose_index += 1
                    dispose()

            async def cancel_stream_tasks():
                task_index = 0
                drain_index = 0
                while True:
                    drain_dispose_callbacks()

                    tasks_to_drain = controller._stream_tasks_to_drain[drain_index:]
                    if tasks_to_drain:
                        await asyncio.gather(*tasks_to_drain, return_exceptions=True)
                        drain_index += len(tasks_to_drain)
                        continue

                    if task_index >= len(controller._stream_tasks):
                        break

                    tasks = controller._stream_tasks[task_index:]
                    for task in tasks:
                        if not task.done():
                            task.cancel()
                    await asyncio.gather(*tasks, return_exceptions=True)
                    task_index += len(tasks)
                drain_dispose_callbacks()

            async def finish_stream_task_cancellation():
                cleanup_task = asyncio.create_task(cancel_stream_tasks())
                while not cleanup_task.done():
                    try:
                        await asyncio.wait({cleanup_task})
                    except asyncio.CancelledError:
                        # Cleanup remains uncancellable so nested readers cannot be orphaned.
                        pass
                cleanup_task.result()

            drain_dispose_callbacks()
            try:
                if callback_failed:
                    await finish_stream_task_cancellation()
                else:
                    try:
                        task_index = 0
                        while task_index < len(controller._stream_tasks):
                            tasks = controller._stream_tasks[task_index:]
                            await asyncio.gather(*tasks)
                            task_index += len(tasks)
                            drain_dispose_callbacks()
                    except BaseException:
                        await finish_stream_task_cancellation()
                        raise
            finally:
                enqueue_threadsafe(asyncio.get_running_loop(), queue, None)

    task = asyncio.create_task(background_task())
    ended_normally = False
    finish = None

    try:
        async for chunk in queue_stream(controller._queue):
            if isinstance(chunk, MessageFinishChunk):
                finish = chunk
            else:
                yield chunk
        ended_normally = True
    finally:
        if not ended_normally:
            controller._mark_cancelled()
            with CancelScope(shield=True):
                try:
                    # `asyncio.wait` rather than `shield`: Python 3.14 reports the late
                    # failure of an interrupted shield to the loop's exception handler.
                    await asyncio.wait({task}, timeout=0.05)
                    if not task.done():
                        task.cancel()
                        await asyncio.wait({task}, timeout=_EARLY_CLOSE_GRACE_SECONDS)
                except asyncio.CancelledError:
                    _cancel_detached_task(task)
                    raise
            if not task.done():
                try:
                    await asyncio.wait({task})
                except asyncio.CancelledError:
                    task.add_done_callback(_log_detached_task_error)
                    raise
            error = None if task.cancelled() else task.exception()
            if error is not None:
                if not isinstance(error, Exception):
                    raise error
                logger.warning(
                    "Suppressed callback exception during early-close cleanup",
                    exc_info=error,
                )

    try:
        if finish is not None:
            yield finish
    finally:
        # The `None` sentinel is queued at the end of `background_task`, so
        # normal stream completion implies `task` is already done here.
        # `result()` preserves normal-path error propagation.
        task.result()
