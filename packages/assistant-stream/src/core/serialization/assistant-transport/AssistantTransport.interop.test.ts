import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AssistantTransportDecoder } from "./AssistantTransport";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import { expectWeatherMessage } from "../__tests__/weather-message";
import interop from "../../../../../../python/assistant-stream/tests/fixtures/interop/assistant-transport.json";

const fixture = readFileSync(
  new URL(
    "../../../../../../python/assistant-stream/tests/fixtures/interop/assistant-transport.sse",
    import.meta.url,
  ),
);

const decodeFixture = async (chunkSize: number) => {
  const bytes = new Uint8Array(fixture);
  const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        controller.enqueue(
          new Uint8Array(bytes.slice(offset, offset + chunkSize)),
        );
      }
      controller.close();
    },
  });

  const chunks: AssistantStreamChunk[] = [];
  const reader = stream
    .pipeThrough(new AssistantTransportDecoder())
    .getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  return chunks;
};

describe("Python encoder interop", () => {
  it("decodes the captured Python encoder output into canonical chunks", async () => {
    expect(await decodeFixture(fixture.length)).toEqual(interop.expectedChunks);
  });

  it("decodes the fixture identically under network fragmentation", async () => {
    expect(await decodeFixture(5)).toEqual(interop.expectedChunks);
  });

  it("accumulates the decoded fixture into a canonical message", async () => {
    const decoded = await decodeFixture(fixture.length);
    expect(decoded).toHaveLength(53);
    const message = await expectWeatherMessage(decoded, 7);
    expect(message.parts).toHaveLength(11);
    expect(message.parts[9]).toMatchObject({
      type: "text",
      text: "Updated forecast",
    });
    expect(message.parts[1]).toMatchObject({
      providerMetadata: { weather: { requestId: "req_1" } },
    });
    expect(message.parts[6]).toMatchObject({
      type: "tool-call",
      toolCallId: "call_time",
      providerExecuted: true,
      result: "12:00 UTC",
    });
    expect(message.parts[8]).toMatchObject({
      type: "source",
      sourceType: "document",
      id: "d1",
      title: "Weather report",
      mediaType: "application/pdf",
      filename: "forecast.pdf",
      parentId: "call_report",
    });
    expect(message.parts[8]).not.toHaveProperty("url");
    expect(message.parts[10]).toMatchObject({
      type: "data",
      name: "forecast",
      data: { temp: 70 },
      parentId: "call_report",
    });
  });
});
