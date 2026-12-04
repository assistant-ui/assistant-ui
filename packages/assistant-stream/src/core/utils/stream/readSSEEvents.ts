import {
  SSEEventDecoder,
  type SSEEvent,
  type SSEEventDecoderOptions,
} from "./SSEEventDecoder";

export function assertEventStreamContentType(
  response: Response,
  label: string,
): void {
  const contentType = response.headers.get("Content-Type");
  const mediaType = contentType?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType !== "text/event-stream") {
    const received = contentType
      ? `"${contentType}"`
      : "no Content-Type header";
    void response.body?.cancel().catch(() => undefined);
    throw new Error(
      `Expected ${label} Content-Type "text/event-stream", received ${received}`,
    );
  }
}

export async function* readSSEEvents(
  body: ReadableStream<Uint8Array>,
  options?: SSEEventDecoderOptions,
): AsyncGenerator<SSEEvent> {
  const reader = body.getReader();
  let shouldCancel = true;
  try {
    // Let the SSE parser consume the single permitted leading BOM.
    const text = new TextDecoder("utf-8", { ignoreBOM: true });
    const events = new SSEEventDecoder(options);
    while (true) {
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await reader.read();
      } catch (error) {
        shouldCancel = false;
        throw error;
      }
      if (result.done) {
        shouldCancel = false;
        break;
      }
      for (const event of events.push(
        text.decode(result.value, { stream: true }),
      )) {
        yield event;
      }
    }
    for (const event of events.push(text.decode())) yield event;
    const trailing = events.flush();
    if (trailing) yield trailing;
  } finally {
    try {
      if (shouldCancel) await reader.cancel().catch(() => undefined);
    } finally {
      reader.releaseLock();
    }
  }
}
