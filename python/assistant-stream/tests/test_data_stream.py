from concurrent.futures import ThreadPoolExecutor
import json
import logging

import pytest
from assistant_stream import create_run, RunController

from assistant_stream.assistant_stream_chunk import (
    AnnotationsChunk,
    DataChunk,
    ErrorChunk,
    FileChunk,
    MessageFinishChunk,
    StepFinishChunk,
    StepResetChunk,
    StepStartChunk,
    DataPartChunk,
    TextDeltaChunk,
    ReasoningDeltaChunk,
    ReasoningPartStartChunk,
    ToolCallArgsTextFinishChunk,
    ToolCallApprovalChunk,
    ToolCallBeginChunk,
    ToolCallDeltaChunk,
    ToolResultChunk,
    UpdateStateChunk,
)
from assistant_stream.modules.tool_call import create_tool_call
from assistant_stream.serialization.assistant_transport import AssistantTransportEncoder
from assistant_stream.serialization.data_stream import (
    DataStreamEncoder,
    DataStreamResponse,
)
from assistant_stream.state import AssistantState


def test_data_stream_encoder_serializes_draft_proxies() -> None:
    draft = AssistantState({"items": [1]}).draft(lambda _ops: None)

    encoded = DataStreamEncoder().encode_chunk(
        DataChunk(data={"root": draft, "items": draft["items"]})
    )

    assert json.loads(encoded[2:]) == [{"root": {"items": [1]}, "items": [1]}]


def test_data_stream_encoder_writes_non_finite_numbers_as_null() -> None:
    draft = AssistantState({"loss": float("nan")}).draft(lambda _ops: None)

    encoded = DataStreamEncoder().encode_chunk(
        ToolResultChunk(
            tool_call_id="t1",
            result={
                "values": [1.5, float("inf"), (float("-inf"),)],
                "state": draft,
                "text": "NaN",
            },
        )
    )

    assert json.loads(encoded[2:], parse_constant=pytest.fail) == {
        "toolCallId": "t1",
        "result": {"values": [1.5, None, [None]], "state": {"loss": None}, "text": "NaN"},
    }


def test_data_stream_encoder_update_state_shape() -> None:
    encoder = DataStreamEncoder()
    operations = [
        {"type": "append-text", "path": ["messages", "0", "text"], "value": "hi"}
    ]

    encoded = encoder.encode_chunk(UpdateStateChunk(operations=operations))

    assert encoded.startswith("aui-state:")
    assert encoded.endswith("\n")
    assert json.loads(encoded[len("aui-state:") :].strip()) == operations


def test_data_stream_encoder_annotations_frame() -> None:
    encoder = DataStreamEncoder()

    encoded = encoder.encode_chunk(
        AnnotationsChunk(annotations=[{"type": "citation", "id": "a1"}])
    )

    assert encoded == '8:[{"type": "citation", "id": "a1"}]\n'


def test_data_stream_encoder_step_start_frame() -> None:
    encoder = DataStreamEncoder()

    encoded = encoder.encode_chunk(StepStartChunk(message_id="msg_1"))

    assert encoded == 'f:{"messageId": "msg_1"}\n'


def test_data_stream_encoder_step_finish_frame() -> None:
    encoder = DataStreamEncoder()

    encoded = encoder.encode_chunk(
        StepFinishChunk(
            finish_reason="stop",
            input_tokens=12,
            output_tokens=34,
            is_continued=False,
        )
    )

    assert encoded == (
        'e:{"finishReason": "stop", '
        '"usage": {"inputTokens": 12, "outputTokens": 34}, '
        '"isContinued": false}\n'
    )


def test_data_stream_encoder_file_frame() -> None:
    encoder = DataStreamEncoder()

    encoded = encoder.encode_chunk(FileChunk(data="aGVsbG8=", mime_type="image/png"))

    assert encoded == 'k:{"data": "aGVsbG8=", "mimeType": "image/png"}\n'


def test_message_finish_rejects_invalid_reason():
    with pytest.raises(ValueError, match="finish_reason"):
        MessageFinishChunk(finish_reason="cancelled")


@pytest.mark.anyio
async def test_run_controller_encodes_step_reset_as_a_data_marker(caplog):
    async def run(controller: RunController):
        controller.add_step_reset()
        tool = await controller.add_tool_call("search", "t1")
        tool.append_args_text("{}")
        controller.add_message_finish("tool-calls")

    with caplog.at_level(logging.WARNING):
        lines = [line async for line in DataStreamEncoder().encode_stream(create_run(run))]
    assert "step-reset" not in caplog.text
    assert lines == [
        '2:[{"type": "aui-step-reset"}]\n',
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{}"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "", "isFinal": true}\n',
        'd:{"finishReason": "tool-calls", "usage": {"inputTokens": 0, "outputTokens": 0}}\n',
    ]


def test_data_stream_encoder_file_frame_carries_parent_id() -> None:
    encoder = DataStreamEncoder()

    encoded = encoder.encode_chunk(
        FileChunk(data="x", mime_type="text/plain", parent_id="p1")
    )

    assert encoded == 'k:{"data": "x", "mimeType": "text/plain", "parentId": "p1"}\n'


@pytest.mark.parametrize(
    ("code", "severity", "expected"),
    [
        (None, None, "failed"),
        ("rate_limit", None, {"error": "failed", "code": "rate_limit"}),
        (None, "warning", {"error": "failed", "severity": "warning"}),
        ("rate_limit", "critical", {"error": "failed", "code": "rate_limit", "severity": "critical"}),
    ],
)
def test_data_stream_encoder_error_metadata(code, severity, expected) -> None:
    encoded = DataStreamEncoder().encode_chunk(
        ErrorChunk(error="failed", code=code, severity=severity)
    )

    assert encoded.startswith("3:")
    assert json.loads(encoded[2:]) == expected


@pytest.mark.anyio
async def test_run_controller_add_error_carries_metadata() -> None:
    async def run_callback(controller: RunController):
        controller.add_error("slow", code="rate_limit", severity="warning")

    lines = [
        line async for line in DataStreamEncoder().encode_stream(create_run(run_callback))
    ]

    assert lines == [
        '3:{"error": "slow", "code": "rate_limit", "severity": "warning"}\n'
    ]


@pytest.mark.anyio
@pytest.mark.parametrize("severity", ["warning", "info"])
async def test_data_stream_encoder_keeps_tool_args_open_across_noncritical_error(severity) -> None:
    async def stream():
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": ')
        yield ErrorChunk(error="slow", severity=severity)
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='1}')
        yield ToolCallArgsTextFinishChunk(tool_call_id="t1")

    frames = [line async for line in DataStreamEncoder().encode_stream(stream())]

    assert [json.loads(line[2:]) for line in frames if line.startswith("c:")] == [
        {"toolCallId": "t1", "argsTextDelta": '{"q": '},
        {"toolCallId": "t1", "argsTextDelta": "1}"},
        {"toolCallId": "t1", "argsTextDelta": "", "isFinal": True},
    ]
    assert json.loads(frames[2][2:]) == {"error": "slow", "severity": severity}


def test_data_stream_encoder_marks_provider_executed_tool_calls() -> None:
    encoded = DataStreamEncoder().encode_chunk(
        ToolCallBeginChunk(tool_call_id="t1", tool_name="search", provider_executed=True)
    )

    assert encoded == 'b:{"toolCallId": "t1", "toolName": "search", "providerExecuted": true}\n'


def test_data_stream_encoder_tool_result_carries_nested_messages() -> None:
    messages = [{"role": "assistant", "content": [{"type": "text", "text": "done"}]}]
    encoded = DataStreamEncoder().encode_chunk(
        ToolResultChunk(tool_call_id="t1", result="ok", messages=messages)
    )

    assert json.loads(encoded[2:]) == {
        "toolCallId": "t1",
        "result": "ok",
        "messages": messages,
    }


@pytest.mark.anyio
async def test_data_stream_encoder_finishes_args_before_interleaved_text() -> None:
    async def stream():
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": 1}')
        yield ToolCallArgsTextFinishChunk(tool_call_id="t1")
        yield TextDeltaChunk(text_delta="working")

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream())]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{\\"q\\": 1}"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "", "isFinal": true}\n',
        '0:"working"\n',
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_keeps_results_before_args_finish() -> None:
    async def stream():
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="ping")
        yield ToolResultChunk(tool_call_id="t1", result="pong")
        yield ToolCallArgsTextFinishChunk(tool_call_id="t1")

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream())]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "ping"}\n',
        'a:{"toolCallId": "t1", "result": "pong"}\n',
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_settles_args_on_a_preliminary_result(
    caplog: pytest.LogCaptureFixture,
) -> None:
    """The decoder closes the args stream on any `a:` line, so a preliminary
    result settles the args here too and a later delta is dropped instead of
    reaching a client that would discard it."""
    caplog.set_level(logging.WARNING, logger="assistant_stream.serialization.data_stream")

    async def stream():
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": 1}')
        yield ToolResultChunk(tool_call_id="t1", result="working", is_preliminary=True)
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta=" late")
        yield ToolResultChunk(tool_call_id="t1", result="almost", is_preliminary=True)
        yield ToolResultChunk(tool_call_id="t1", result="done")

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream())]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{\\"q\\": 1}"}\n',
        'a:{"toolCallId": "t1", "result": "working", "isPreliminary": true}\n',
        'a:{"toolCallId": "t1", "result": "almost", "isPreliminary": true}\n',
        'a:{"toolCallId": "t1", "result": "done"}\n',
    ]
    assert [record.getMessage() for record in caplog.records] == [
        "Dropped data-stream chunk (settled-tool-call-id): tool-call-delta for t1",
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_ends_a_preliminary_only_tool_call_silently() -> None:
    async def stream():
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": 1}')
        yield ToolResultChunk(tool_call_id="t1", result="working", is_preliminary=True)

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream())]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{\\"q\\": 1}"}\n',
        'a:{"toolCallId": "t1", "result": "working", "isPreliminary": true}\n',
    ]


@pytest.mark.anyio
async def test_tool_call_controller_closes_after_the_final_response() -> None:
    stream, controller = await create_tool_call("search", "t1")
    controller.set_response("working", is_preliminary=True)
    controller.set_response("almost", is_preliminary=True)
    controller.set_response("done")
    controller.set_response("ignored")

    chunks = [chunk async for chunk in stream]

    assert [(chunk.type, getattr(chunk, "result", None)) for chunk in chunks] == [
        ("tool-call-begin", None),
        ("tool-result", "working"),
        ("tool-result", "almost"),
        ("tool-result", "done"),
        ("tool-call-args-text-finish", None),
    ]
    assert [chunk.is_preliminary for chunk in chunks[1:4]] == [True, True, False]


@pytest.mark.anyio
async def test_tool_call_controller_set_response_carries_messages() -> None:
    messages = [{"role": "assistant", "content": [{"type": "text", "text": "done"}]}]
    stream, controller = await create_tool_call("search", "t1")
    controller.set_response("ok", messages=messages)

    lines = [line async for line in DataStreamEncoder().encode_stream(stream)]

    assert [json.loads(line[2:]) for line in lines if line.startswith("a:")] == [
        {"toolCallId": "t1", "result": "ok", "messages": messages}
    ]


@pytest.mark.anyio
async def test_tool_call_controller_set_result_forwards_with_a_deprecation_warning() -> None:
    stream, controller = await create_tool_call("search", "t1")
    with pytest.warns(DeprecationWarning):
        controller.set_result("done")

    chunks = [chunk async for chunk in stream]

    assert [chunk.type for chunk in chunks] == [
        "tool-call-begin",
        "tool-result",
        "tool-call-args-text-finish",
    ]
    assert chunks[1].is_preliminary is False


@pytest.mark.anyio
async def test_data_stream_encoder_warns_once_for_dropped_tool_call_deltas(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.WARNING, logger="assistant_stream.serialization.data_stream")

    async def stream():
        yield ToolCallDeltaChunk(tool_call_id="missing", args_text_delta="x")
        yield ToolCallDeltaChunk(tool_call_id="missing", args_text_delta="y")
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolResultChunk(tool_call_id="t1", result="ok")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta="late")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta="later")

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream())]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'a:{"toolCallId": "t1", "result": "ok"}\n',
    ]
    assert [record.getMessage() for record in caplog.records] == [
        "Dropped data-stream chunk (unknown-tool-call-id): tool-call-delta for missing",
        "Dropped data-stream chunk (settled-tool-call-id): tool-call-delta for t1",
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_emits_tool_controller_finish() -> None:
    stream, controller = await create_tool_call("search", "t1")
    controller.append_args_text('{"q": 1}')
    controller.close()

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream)]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{\\"q\\": 1}"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "", "isFinal": true}\n',
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_defaults_empty_tool_args() -> None:
    stream, controller = await create_tool_call("now", "t1")
    controller.close()

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream)]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "now"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{}", "isFinal": true}\n',
    ]


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("boundary", "encoded_boundary"),
    [
        (
            StepFinishChunk(
                finish_reason="tool-calls",
                input_tokens=1,
                output_tokens=2,
            ),
            'e:{"finishReason": "tool-calls", '
            '"usage": {"inputTokens": 1, "outputTokens": 2}, '
            '"isContinued": false}\n',
        ),
        (ErrorChunk(error="failed"), '3:"failed"\n'),
        (
            MessageFinishChunk("tool-calls", 1, 2),
            'd:{"finishReason": "tool-calls", "usage": {"inputTokens": 1, "outputTokens": 2}}\n',
        ),
        (
            ErrorChunk(error="failed", severity="critical"),
            '3:{"error": "failed", "severity": "critical"}\n',
        ),
    ],
)
async def test_data_stream_encoder_finishes_args_before_boundaries(
    boundary: StepFinishChunk | MessageFinishChunk | ErrorChunk,
    encoded_boundary: str,
) -> None:
    async def stream():
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield boundary

    encoded = [frame async for frame in DataStreamEncoder().encode_stream(stream())]

    assert encoded == [
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{}", "isFinal": true}\n',
        encoded_boundary,
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_carries_trailing_args_on_the_final_chunk():
    """A producer may deliver the last of its arguments on the finish chunk
    itself; that text has to reach the wire rather than be replaced by the
    encoder's own marker."""
    encoder = DataStreamEncoder()

    async def stream():
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": ')
        yield ToolCallArgsTextFinishChunk(tool_call_id="t1", args_text_delta="1}")

    lines = [line async for line in encoder.encode_stream(stream())]

    assert lines == [
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{\\"q\\": "}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "1}", "isFinal": true}\n',
    ]
    args_text = "".join(
        json.loads(line[2:])["argsTextDelta"] for line in lines if line.startswith("c:")
    )
    assert json.loads(args_text) == {"q": 1}


@pytest.mark.anyio
async def test_data_stream_encoder_emits_a_reasoning_part_start_for_a_summary():
    """A summary cannot ride on a reasoning delta, and a part that never
    appends text emits nothing at all without this frame."""
    encoder = DataStreamEncoder()

    async def stream():
        yield ReasoningPartStartChunk(unstable_summary="Planning")
        yield ReasoningDeltaChunk(reasoning_delta="thinking", parent_id=None)

    lines = [line async for line in encoder.encode_stream(stream())]

    assert lines == [
        'aui-reasoning-part-start:{"unstable_summary": "Planning"}\n',
        'g:"thinking"\n',
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_carries_the_parent_on_a_reasoning_part_start():
    encoder = DataStreamEncoder()

    async def stream():
        yield ReasoningPartStartChunk(unstable_summary="Planning", parent_id="p1")

    lines = [line async for line in encoder.encode_stream(stream())]

    assert lines == [
        'aui-reasoning-part-start:{"unstable_summary": "Planning", "parentId": "p1"}\n'
    ]


@pytest.mark.anyio
async def test_data_stream_encoder_suppresses_a_reasoning_start_without_a_summary():
    """A start with nothing to carry must not change the wire, matching the
    TypeScript encoder."""
    encoder = DataStreamEncoder()

    async def stream():
        yield ReasoningPartStartChunk()
        yield ReasoningDeltaChunk(reasoning_delta="thinking", parent_id=None)

    lines = [line async for line in encoder.encode_stream(stream())]

    assert lines == ['g:"thinking"\n']


@pytest.mark.anyio
async def test_data_stream_encoder_carries_an_explicitly_empty_summary():
    encoder = DataStreamEncoder()

    async def stream():
        yield ReasoningPartStartChunk(unstable_summary="")

    lines = [line async for line in encoder.encode_stream(stream())]

    assert lines == ['aui-reasoning-part-start:{"unstable_summary": ""}\n']


@pytest.mark.anyio
async def test_run_controller_encodes_document_sources():
    async def run(controller: RunController):
        controller.add_document_source("d1", "Guide", "text/plain")
        controller.with_parent_id("p1").add_document_source(
            "d2", "Report", "application/pdf", filename="report.pdf"
        )

    lines = [line async for line in DataStreamEncoder().encode_stream(create_run(run))]
    assert lines == [
        'h:{"sourceType": "document", "id": "d1", "title": "Guide", "mediaType": "text/plain"}\n',
        'h:{"sourceType": "document", "id": "d2", "title": "Report", "mediaType": "application/pdf", '
        '"filename": "report.pdf", "parentId": "p1"}\n',
    ]


@pytest.mark.anyio
async def test_run_controller_add_reasoning_part_emits_the_summary():
    """The public helper is the only supported way to open a summarized
    reasoning part, so it is pinned rather than the chunk it builds."""

    async def run_callback(controller: RunController):
        controller.add_reasoning_part("Planning")
        controller.append_reasoning("thinking")

    encoder = DataStreamEncoder()
    lines = [line async for line in encoder.encode_stream(create_run(run_callback))]

    assert lines == [
        'aui-reasoning-part-start:{"unstable_summary": "Planning"}\n',
        'g:"thinking"\n',
    ]


@pytest.mark.anyio
async def test_data_parts_and_text_with_provider_metadata():
    async def run(controller: RunController):
        controller.add_text_part(provider_metadata={"model": {"id": 1}})
        controller.append_text("hello", provider_metadata={})
        controller.finish_part(provider_metadata={"model": {"id": 2}})
        controller.add_reasoning_part("Summary", provider_metadata={})
        controller.append_reasoning("why", provider_metadata={})
        controller.add_data({"progress": 1})
        controller.add_data_part("forecast", None)
        controller.with_parent_id("p1").add_data_part("forecast", {"temp": 70})

    lines = [line async for line in DataStreamEncoder().encode_stream(create_run(run))]
    assert lines == [
        '0:"hello"\n',
        'aui-reasoning-part-start:{"unstable_summary": "Summary"}\n',
        'g:"why"\n',
        '2:[{"progress": 1}]\n',
        'aui-data:{"name": "forecast", "data": null}\n',
        'aui-data:{"name": "forecast", "data": {"temp": 70}, "parentId": "p1"}\n',
    ]


@pytest.mark.anyio
async def test_run_controller_add_reasoning_part_carries_the_parent():
    async def run_callback(controller: RunController):
        controller.with_parent_id("p1").add_reasoning_part("Planning")

    encoder = DataStreamEncoder()
    lines = [line async for line in encoder.encode_stream(create_run(run_callback))]

    assert lines == [
        'aui-reasoning-part-start:{"unstable_summary": "Planning", "parentId": "p1"}\n'
    ]


@pytest.mark.anyio
async def test_run_controller_add_tool_result_carries_error_and_artifact():
    async def run_callback(controller: RunController):
        controller.add_tool_result(
            "t1", {"message": "boom"}, artifact={"trace": 1}, is_error=True
        )

    encoder = DataStreamEncoder()
    lines = [line async for line in encoder.encode_stream(create_run(run_callback))]

    assert lines == [
        'a:{"toolCallId": "t1", "result": {"message": "boom"}, "artifact": {"trace": 1}, "isError": true}\n'
    ]


@pytest.mark.anyio
async def test_run_controller_add_tool_result_carries_messages() -> None:
    messages = [{"role": "assistant", "content": [{"type": "text", "text": "done"}]}]

    async def run_callback(controller: RunController):
        controller.add_tool_result("t1", "ok", messages=messages)

    lines = [
        line async for line in DataStreamEncoder().encode_stream(create_run(run_callback))
    ]

    assert lines == [
        'a:{"toolCallId": "t1", "result": "ok", "messages": '
        '[{"role": "assistant", "content": [{"type": "text", "text": "done"}]}]}\n'
    ]


@pytest.mark.anyio
async def test_run_controller_add_tool_result_marks_a_preliminary_result():
    async def run_callback(controller: RunController):
        controller.add_tool_result("t1", "working", is_preliminary=True)

    encoder = DataStreamEncoder()
    lines = [line async for line in encoder.encode_stream(create_run(run_callback))]

    assert lines == [
        'a:{"toolCallId": "t1", "result": "working", "isPreliminary": true}\n'
    ]


@pytest.mark.anyio
async def test_run_controller_add_tool_result_carries_model_content():
    parts = [
        {"type": "text", "text": "Forecast"},
        {"type": "file", "data": "NzA=", "mediaType": "text/plain"},
    ]

    async def run_callback(controller: RunController):
        controller.add_tool_result("t1", "working", is_preliminary=True, model_content=parts)
        controller.add_tool_result("t1", "done", model_content=[])

    lines = [line async for line in DataStreamEncoder().encode_stream(create_run(run_callback))]
    assert [json.loads(line.removeprefix("a:")) for line in lines] == [
        {"toolCallId": "t1", "result": "working", "isPreliminary": True, "modelContent": parts},
        {"toolCallId": "t1", "result": "done", "modelContent": []},
    ]


def test_tool_result_rejects_unknown_model_content_type():
    with pytest.raises(ValueError, match="type 'text' or 'file'"):
        ToolResultChunk(tool_call_id="t1", result="ok", model_content=[{"type": "image"}])


@pytest.mark.anyio
async def test_run_controller_add_tool_result_default_line_is_unchanged():
    async def run_callback(controller: RunController):
        controller.add_tool_result("t1", "ok")

    encoder = DataStreamEncoder()
    lines = [line async for line in encoder.encode_stream(create_run(run_callback))]

    assert lines == ['a:{"toolCallId": "t1", "result": "ok"}\n']


@pytest.mark.anyio
@pytest.mark.parametrize("off_loop", [False, True])
async def test_immediate_tool_result_does_not_overtake_the_arguments(off_loop: bool) -> None:
    async def run_callback(controller: RunController):
        tool = await controller.add_tool_call(
            "weather", "c", provider_executed=True
        )

        def answer():
            tool.append_args_text('{"city":"Oslo"}')
            tool.close()
            controller.add_tool_result("c", "sunny")

        if off_loop:
            with ThreadPoolExecutor(max_workers=1) as pool:
                pool.submit(answer).result(timeout=2)
        else:
            answer()

    chunks = [chunk async for chunk in create_run(run_callback)]
    assert [chunk.type for chunk in chunks] == [
        "tool-call-begin",
        "tool-call-delta",
        "tool-result",
        "tool-call-args-text-finish",
    ]

    async def replay():
        for chunk in chunks:
            yield chunk

    lines = [line async for line in DataStreamEncoder().encode_stream(replay())]
    assert [(line[0], json.loads(line[2:])) for line in lines] == [
        ("b", {"toolCallId": "c", "toolName": "weather", "providerExecuted": True}),
        ("c", {"toolCallId": "c", "argsTextDelta": '{"city":"Oslo"}'}),
        ("a", {"toolCallId": "c", "result": "sunny"}),
    ]
    frames = [
        json.loads(line[6:])
        async for line in AssistantTransportEncoder().encode_stream(replay())
        if line != "data: [DONE]\n\n"
    ]
    assert frames[0]["part"]["providerExecuted"] is True
    assert frames[1:] == [
        {"type": "text-delta", "textDelta": '{"city":"Oslo"}', "path": [0]},
        {"type": "result", "result": "sunny", "isError": False, "path": [0]},
        {"type": "tool-call-args-text-finish", "path": [0]},
        {"type": "part-finish", "path": [0]},
    ]


@pytest.mark.anyio
async def test_data_stream_response_declares_the_protocol_header() -> None:
    # useDataStreamRuntime detects the protocol from this header when the
    # client omits `protocol`; the TypeScript DataStreamEncoder sends it too.
    async def stream():
        yield TextDeltaChunk(text_delta="hello")

    response = DataStreamResponse(stream())

    assert response.headers["x-vercel-ai-data-stream"] == "v1"
    assert response.headers["content-type"].startswith("text/plain")
    assert [line async for line in response.body_iterator] == ['0:"hello"\n']


@pytest.mark.parametrize(
    "part",
    [
        {"type": "text"},
        {"type": "file", "data": "aGk="},
        {"type": "file", "mediaType": "text/plain"},
        {"type": "file", "data": "aGk=", "mediaType": "text/plain", "filename": 1},
        {"type": "image", "data": "aGk="},
    ],
)
def test_tool_result_rejects_malformed_model_content(part):
    with pytest.raises(ValueError):
        ToolResultChunk(tool_call_id="t1", result=None, model_content=[part])


@pytest.mark.parametrize(
    "build",
    [
        lambda: TextDeltaChunk("hi", provider_metadata={"model": "id"}),
        lambda: TextDeltaChunk("hi", provider_metadata=[{"model": {}}]),
        lambda: TextDeltaChunk("hi", provider_metadata={1: {}}),
        lambda: DataPartChunk(name=None, data={}),
    ],
)
def test_rejects_invalid_provider_metadata_and_data_part_name(build):
    with pytest.raises(ValueError):
        build()


def test_data_stream_encoder_encodes_step_reset_chunk_as_marker() -> None:
    assert DataStreamEncoder().encode_chunk(StepResetChunk()) == '2:[{"type": "aui-step-reset"}]\n'


@pytest.mark.anyio
async def test_step_reset_drops_pending_args_and_keeps_the_retry() -> None:
    async def stream():
        yield StepStartChunk(message_id="s1")
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": "bad"')
        yield StepResetChunk()
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": "ok"}')
        yield ToolCallArgsTextFinishChunk(tool_call_id="t1")

    frames = [line async for line in DataStreamEncoder().encode_stream(stream())]

    assert frames == [
        'f:{"messageId": "s1"}\n',
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{\\"q\\": \\"bad\\""}\n',
        '2:[{"type": "aui-step-reset"}]\n',
        'b:{"toolCallId": "t1", "toolName": "search"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "{\\"q\\": \\"ok\\"}"}\n',
        'c:{"toolCallId": "t1", "argsTextDelta": "", "isFinal": true}\n',
    ]


@pytest.mark.anyio
async def test_step_reset_never_finishes_a_discarded_call() -> None:
    async def stream():
        yield StepStartChunk(message_id="s1")
        yield ToolCallBeginChunk(tool_call_id="t1", tool_name="search")
        yield ToolCallDeltaChunk(tool_call_id="t1", args_text_delta='{"q": "bad"')
        yield StepResetChunk()
        yield MessageFinishChunk(finish_reason="stop")

    frames = [line async for line in DataStreamEncoder().encode_stream(stream())]

    assert not any(line.startswith("c:") and "isFinal" in line for line in frames)
    assert frames[3] == '2:[{"type": "aui-step-reset"}]\n'


@pytest.mark.anyio
async def test_step_reset_keeps_tool_calls_from_earlier_steps() -> None:
    async def stream():
        yield StepStartChunk(message_id="s1")
        yield ToolCallBeginChunk(tool_call_id="kept", tool_name="search")
        yield ToolCallArgsTextFinishChunk(tool_call_id="kept")
        yield StepFinishChunk(finish_reason="tool-calls")
        yield StepStartChunk(message_id="s2")
        yield ToolCallBeginChunk(tool_call_id="retry", tool_name="search")
        yield StepResetChunk()
        yield ToolCallApprovalChunk(tool_call_id="kept", approval={"id": "a1"})
        yield ToolResultChunk(tool_call_id="retry", result="stale")
        yield ToolResultChunk(tool_call_id="kept", result="ok")

    frames = [line async for line in DataStreamEncoder().encode_stream(stream())]

    approvals = [
        json.loads(line.split(":", 1)[1]) for line in frames if line.startswith("aui-tool-call-approval:")
    ]
    assert approvals == [{"toolCallId": "kept", "approval": {"id": "a1"}}]
    results = [json.loads(line[2:]) for line in frames if line.startswith("a:")]
    assert [result["toolCallId"] for result in results] == ["kept"]
