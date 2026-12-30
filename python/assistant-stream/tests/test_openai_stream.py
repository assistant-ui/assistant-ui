import json
from types import SimpleNamespace

import pytest

from assistant_stream import create_run
from assistant_stream.assistant_stream_chunk import ErrorChunk, TextDeltaChunk
from assistant_stream.serialization import OpenAIStreamResponse, openai_stream


@pytest.mark.anyio
async def test_openai_response_keeps_completion_timestamp_across_chunks(monkeypatch):
    clock = SimpleNamespace(now=1700000000)
    monkeypatch.setattr(openai_stream, "time", SimpleNamespace(time=lambda: clock.now))

    async def stream():
        yield TextDeltaChunk(text_delta="hello ")
        clock.now += 2
        yield TextDeltaChunk(text_delta="world")
        clock.now += 1

    response = OpenAIStreamResponse(stream(), heartbeat=False)
    frames = [frame async for frame in response.body_iterator]
    assert frames[-1] == "data: [DONE]\n\n"
    chunks = []
    for frame in frames[:-1]:
        assert isinstance(frame, str)
        chunks.append(json.loads(frame.removeprefix("data: ")))

    assert [chunk["created"] for chunk in chunks] == [1700000000] * 3
    assert len({chunk["id"] for chunk in chunks}) == 1
    assert [chunk["choices"][0]["delta"] for chunk in chunks] == [
        {"content": "hello "},
        {"content": "world"},
        {},
    ]
    assert chunks[-1]["choices"][0]["finish_reason"] == "stop"


async def _frames(callback):
    response = OpenAIStreamResponse(create_run(callback), heartbeat=False)
    async for frame in response.body_iterator:
        assert isinstance(frame, str)
        yield frame.removeprefix("data: ").rstrip()


@pytest.mark.anyio
@pytest.mark.parametrize("severity", [None, "critical"])
async def test_openai_response_reports_only_the_first_fatal_error(severity):
    async def callback(controller):
        controller.append_text("partial")
        controller.add_error("model overloaded", code="overloaded", severity=severity)
        controller.append_text("late")
        controller.add_error("another error")
        controller.add_message_finish("error")

    text, error, done = [frame async for frame in _frames(callback)]
    assert json.loads(text)["choices"][0]["delta"] == {"content": "partial"}
    assert json.loads(error) == {
        "error": {
            "message": "model overloaded",
            "type": "server_error",
            "param": None,
            "code": "overloaded",
        }
    }
    assert done == "[DONE]"


@pytest.mark.anyio
async def test_openai_response_does_not_send_stop_after_a_custom_error_type():
    async def stream():
        yield ErrorChunk(error="overloaded", type="provider-error")

    response = OpenAIStreamResponse(stream(), heartbeat=False)
    error, done = [frame async for frame in response.body_iterator]
    assert isinstance(error, str)
    assert json.loads(error.removeprefix("data: "))["error"]["message"] == "overloaded"
    assert done == "data: [DONE]\n\n"


@pytest.mark.anyio
async def test_openai_response_reports_a_failed_message_without_an_error_chunk():
    async def callback(controller):
        controller.add_message_finish("error")

    error, done = [frame async for frame in _frames(callback)]
    assert json.loads(error)["error"]["message"] == "The run failed."
    assert done == "[DONE]"


@pytest.mark.anyio
async def test_openai_response_keeps_callback_exception_details_on_the_server():
    async def callback(controller):
        raise RuntimeError("private detail")

    frames = []
    with pytest.raises(RuntimeError, match="private detail"):
        async for frame in _frames(callback):
            frames.append(frame)

    error, done = frames
    assert done == "[DONE]"
    assert json.loads(error)["error"]["message"] == "The run failed."
    assert "private detail" not in error


@pytest.mark.anyio
@pytest.mark.parametrize("severity", ["warning", "info"])
async def test_openai_response_still_stops_after_a_non_fatal_error(severity):
    async def callback(controller):
        controller.add_error("slow provider", severity=severity)
        controller.append_text("answer")

    text, finish, done = [frame async for frame in _frames(callback)]
    assert json.loads(text)["choices"][0]["delta"] == {"content": "answer"}
    assert json.loads(finish)["choices"][0]["finish_reason"] == "stop"
    assert done == "[DONE]"


@pytest.mark.anyio
@pytest.mark.parametrize(
    ("reason", "expected"),
    [
        ("stop", "stop"),
        ("length", "length"),
        ("content-filter", "content_filter"),
        ("tool-calls", "stop"),
        ("other", "stop"),
        ("unknown", "stop"),
    ],
)
async def test_openai_response_reports_why_the_message_ended(reason, expected):
    async def callback(controller):
        controller.append_text("answer")
        controller.add_message_finish(reason)

    _, finish, done = [frame async for frame in _frames(callback)]
    assert json.loads(finish)["choices"][0]["finish_reason"] == expected
    assert done == "[DONE]"
