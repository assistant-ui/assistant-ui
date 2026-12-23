import json
from types import SimpleNamespace

import pytest

from assistant_stream import create_run
from assistant_stream.assistant_stream_chunk import TextDeltaChunk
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


async def _collect(callback):
    frames: list[str] = []
    raised = None
    response = OpenAIStreamResponse(create_run(callback), heartbeat=False)
    try:
        async for frame in response.body_iterator:
            assert isinstance(frame, str)
            frames.append(frame.removeprefix("data: ").rstrip())
    except RuntimeError as error:
        raised = error
    return frames, raised


@pytest.mark.anyio
async def test_openai_response_reports_an_error_instead_of_stop():
    async def callback(controller):
        controller.append_text("partial")
        controller.add_error("model overloaded", code="overloaded")

    frames, raised = await _collect(callback)

    assert raised is None
    text, error, done = frames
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
async def test_openai_response_reports_a_raised_error_before_the_stream_breaks():
    async def callback(controller):
        raise RuntimeError("boom")

    frames, raised = await _collect(callback)

    assert str(raised) == "boom"
    assert [json.loads(frame)["error"]["message"] for frame in frames] == ["boom"]


@pytest.mark.anyio
@pytest.mark.parametrize("severity", ["warning", "info"])
async def test_openai_response_still_stops_after_a_non_fatal_error(severity):
    async def callback(controller):
        controller.add_error("slow provider", severity=severity)
        controller.append_text("answer")

    frames, raised = await _collect(callback)

    assert raised is None
    text, finish, done = frames
    assert json.loads(text)["choices"][0]["delta"] == {"content": "answer"}
    assert json.loads(finish)["choices"][0]["finish_reason"] == "stop"
    assert done == "[DONE]"
