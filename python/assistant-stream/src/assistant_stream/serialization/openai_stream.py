from assistant_stream.assistant_stream_chunk import (
    AssistantStreamChunk,
    ErrorChunk,
    MessageFinishChunk,
    TextDeltaChunk,
    _CallbackErrorChunk,
)
from assistant_stream.identifiers import generate_prefixed_id
import json
import time
from typing import AsyncGenerator
from assistant_stream.serialization.assistant_stream_response import (
    AssistantStreamResponse,
)
from assistant_stream.serialization.heartbeat import (
    SSE_HEARTBEAT_LINE,
    HeartbeatOption,
)
from assistant_stream.serialization.stream_encoder import StreamEncoder


# The other reasons have no OpenAI equivalent for a text-only stream.
_OPENAI_FINISH_REASONS = {"length": "length", "content-filter": "content_filter"}


def generate_openai_style_id():
    return generate_prefixed_id("chatcmpl-")


class OpenAIStreamEncoder(StreamEncoder):
    def __init__(self, model="assistant_stream", system_fingerprint="fp_0000000000"):
        self.id = generate_openai_style_id()
        self.created = int(time.time())
        self.model = model
        self.system_fingerprint = system_fingerprint
        pass

    def get_media_type(self) -> str:
        return "text/event-stream"

    def get_keepalive_token(self) -> str:
        return SSE_HEARTBEAT_LINE

    def _create_chunk(self, delta={}, finish_reason=None):
        response = {
            "id": self.id,
            "object": "chat.completion.chunk",
            "created": self.created,
            "model": self.model,
            "system_fingerprint": self.system_fingerprint,
            "choices": [
                {
                    "index": 0,
                    "delta": delta,
                    "logprobs": None,
                    "finish_reason": finish_reason,
                }
            ],
        }
        return f"data: {json.dumps(response, ensure_ascii=False)}\n\n"

    def encode_chunk(self, chunk: AssistantStreamChunk) -> str:
        """Encode text and terminal errors as OpenAI SSE frames."""
        if isinstance(chunk, TextDeltaChunk):
            return self._create_chunk({"content": chunk.text_delta})

        if isinstance(chunk, _CallbackErrorChunk) or (
            isinstance(chunk, MessageFinishChunk) and chunk.finish_reason == "error"
        ):
            message, code = "The run failed.", None
        elif isinstance(chunk, ErrorChunk) and chunk.severity not in ("warning", "info"):
            message, code = chunk.error, chunk.code
        else:
            return ""

        response = {
            "error": {
                "message": message,
                "type": "server_error",
                "param": None,
                "code": code,
            }
        }
        return f"data: {json.dumps(response, ensure_ascii=False)}\n\n"

    async def encode_stream(
        self, stream: AsyncGenerator[AssistantStreamChunk, None]
    ) -> AsyncGenerator[str, None]:
        """
        Asynchronously encodes chunks into SSE-formatted strings.
        """
        failed = False
        finish_reason = "stop"
        async for chunk in stream:
            # Drain the run so cleanup and callback exceptions still reach the server.
            if failed:
                continue
            if isinstance(chunk, MessageFinishChunk):
                finish_reason = _OPENAI_FINISH_REASONS.get(chunk.finish_reason, "stop")
            encoded_chunk = self.encode_chunk(chunk)
            if encoded_chunk:
                failed = isinstance(chunk, (ErrorChunk, MessageFinishChunk))
                yield encoded_chunk
                if failed:
                    yield "data: [DONE]\n\n"

        if not failed:
            yield self._create_chunk(finish_reason=finish_reason)
            yield "data: [DONE]\n\n"


class OpenAIStreamResponse(AssistantStreamResponse):
    def __init__(
        self,
        stream: AsyncGenerator[AssistantStreamChunk, None],
        heartbeat: HeartbeatOption = True,
    ):
        """
        Initializes the response with the OpenAI SSE encoder.
        """
        super().__init__(stream, OpenAIStreamEncoder(), heartbeat=heartbeat)
