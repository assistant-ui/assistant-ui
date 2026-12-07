"""Regenerate the wire fixtures with uv run python tests/generate_interop_fixture.py."""

import asyncio
import json
from pathlib import Path
from typing import get_args

from assistant_stream.assistant_stream_chunk import AssistantStreamChunk
from assistant_stream.serialization.assistant_transport import AssistantTransportEncoder
from assistant_stream.serialization.data_stream import DataStreamEncoder
from assistant_stream.serialization.stream_encoder import StreamEncoder

SERIALIZATION = (
    Path(__file__).resolve().parents[3] / "packages/assistant-stream/src/core/serialization"
)
FIXTURES = (
    (SERIALIZATION / "assistant-transport/__fixtures__/python-encoder.sse", AssistantTransportEncoder),
    (SERIALIZATION / "data-stream/__fixtures__/python-encoder.lines", DataStreamEncoder),
)
CHUNK_TYPES = {chunk.type: chunk for chunk in get_args(AssistantStreamChunk)}


async def encode_fixture(path: Path, encoder: StreamEncoder) -> bytes:
    fixture = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))

    async def stream():
        for chunk in fixture["producerChunks"]:
            yield CHUNK_TYPES[chunk["type"]](**chunk)

    return "".join([line async for line in encoder.encode_stream(stream())]).encode("utf-8")


async def main() -> None:
    for path, encoder_type in FIXTURES:
        path.write_bytes(await encode_fixture(path, encoder_type()))
        print(f"wrote {path}")


if __name__ == "__main__":
    asyncio.run(main())
