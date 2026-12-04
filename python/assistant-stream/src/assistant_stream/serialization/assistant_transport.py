from assistant_stream.assistant_stream_chunk import (
    AnnotationsChunk,
    AssistantStreamChunk,
    FileChunk,
    ReasoningDeltaChunk,
    ReasoningPartStartChunk,
    SourceChunk,
    StepFinishChunk,
    StepStartChunk,
    TextDeltaChunk,
    ToolCallBeginChunk,
    ToolCallDeltaChunk,
    ToolResultChunk,
)
from assistant_stream.serialization._canonicalizer import _Canonicalizer, logger
from assistant_stream.serialization.assistant_stream_response import (
    AssistantStreamResponse,
)
from assistant_stream.serialization.heartbeat import (
    SSE_HEARTBEAT_LINE,
    HeartbeatOption,
)
from assistant_stream.serialization.stream_encoder import StreamEncoder
from assistant_stream.serialization.tool_args_settle import ToolCallArgsSettler
from assistant_stream.state_proxy import StateProxyJSONEncoder
from typing import AsyncGenerator, Any
import json
import logging


class AssistantTransportEncoder(StreamEncoder):
    """
    AssistantTransportEncoder encodes AssistantStreamChunks into the canonical
    assistant-transport SSE wire shape and emits [DONE] when the stream
    completes.
    """

    def get_media_type(self) -> str:
        return "text/event-stream"

    def get_keepalive_token(self) -> str:
        return SSE_HEARTBEAT_LINE

    async def encode_stream(
        self, stream: AsyncGenerator[AssistantStreamChunk, None]
    ) -> AsyncGenerator[str, None]:
        canonicalizer = _Canonicalizer()
        async for chunk in stream:
            for frame in canonicalizer.translate(chunk):
                yield f"data: {json.dumps(frame, cls=StateProxyJSONEncoder)}\n\n"
        for frame in canonicalizer.close():
            yield f"data: {json.dumps(frame, cls=StateProxyJSONEncoder)}\n\n"
        yield "data: [DONE]\n\n"


class AssistantTransportResponse(AssistantStreamResponse):
    def __init__(
        self,
        stream: AsyncGenerator[AssistantStreamChunk, None],
        heartbeat: HeartbeatOption = True,
    ):
        super().__init__(stream, AssistantTransportEncoder(), heartbeat=heartbeat)
