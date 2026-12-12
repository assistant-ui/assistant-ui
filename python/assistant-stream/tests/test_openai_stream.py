import json
from types import SimpleNamespace

import pytest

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
