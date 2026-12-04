import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DataStreamDecoder } from "./DataStream";
import { AssistantMessageAccumulator } from "../../accumulators/assistant-message-accumulator";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import type { AssistantMessage } from "../../utils/types";
import interop from "./__fixtures__/python-encoder.json";

const fixture = readFileSync(
  new URL("./__fixtures__/python-encoder.lines", import.meta.url),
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
  const reader = stream.pipeThrough(new DataStreamDecoder()).getReader();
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
    expect(decoded).toHaveLength(60);
    const source = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        for (const chunk of decoded) {
          controller.enqueue(chunk);
        }
        controller.close();
      },
    });

    const messages: AssistantMessage[] = [];
    await source.pipeThrough(new AssistantMessageAccumulator()).pipeTo(
      new WritableStream({
        write(message) {
          messages.push(message);
        },
      }),
    );

    const interim = messages
      .filter(
        (message) =>
          message.parts[2]?.type === "tool-call" &&
          message.parts[2].isPreliminary,
      )
      .at(-1)!;
    expect(interim.parts[2]).toMatchObject({
      type: "tool-call",
      state: "call",
      args: { city: "NYC" },
      result: { status: "working" },
      isPreliminary: true,
      status: { type: "running", isArgsComplete: true },
    });

    const message = messages.at(-1)!;
    expect(message.metadata.timing?.tokenCount).toBe(48);
    expect(message.parts).toHaveLength(15);
    expect(message.parts[0]).toMatchObject({
      type: "reasoning",
      text: "Let me check the weather.",
    });
    expect(message.parts[1]).toMatchObject({
      type: "text",
      text: "Checking now.",
    });
    expect(message.parts[1]).not.toHaveProperty("providerMetadata");
    expect(message.parts[2]).toMatchObject({
      type: "tool-call",
      toolCallId: "call_1",
      toolName: "get_weather",
      state: "result",
      argsText: '{"city": "NYC"}',
      args: { city: "NYC" },
      result: { temp: 70 },
      isError: false,
      messages: [
        { role: "assistant", content: [{ type: "text", text: "Sunny" }] },
      ],
    });
    expect(message.parts[2]).not.toHaveProperty("isPreliminary");
    expect(message.parts[3]).toMatchObject({
      type: "source",
      sourceType: "url",
      id: "s1",
      url: "https://example.com",
      title: "Example",
    });
    expect(message.parts[4]).toMatchObject({
      type: "text",
      text: "It is sunny.",
    });
    expect(message.parts[5]).toMatchObject({
      type: "file",
      mimeType: "image/png",
      data: "aGVsbG8=",
    });
    expect(message.parts[6]).toMatchObject({
      type: "reasoning",
      text: "nested think",
      parentId: "parent_1",
      unstable_summary: "Nested",
    });
    expect(message.parts[7]).toMatchObject({
      type: "text",
      text: "child text",
      parentId: "parent_1",
    });
    expect(message.parts[8]).toMatchObject({
      type: "tool-call",
      toolCallId: "call_2",
      toolName: "nested_tool",
      parentId: "parent_1",
      state: "result",
      result: { ok: true },
    });
    expect(message.parts[9]).toMatchObject({
      type: "source",
      id: "s2",
      parentId: "parent_1",
    });
    expect(message.parts[10]).toMatchObject({
      type: "file",
      data: "eQ==",
      parentId: "parent_1",
    });
    expect(message.parts[11]).toMatchObject({
      type: "tool-call",
      toolCallId: "call_time",
      providerExecuted: true,
      result: "12:00 UTC",
    });
    expect(messages.map((snapshot) => snapshot.parts[12])).toContainEqual(
      expect.objectContaining({
        toolCallId: "call_report",
        isPreliminary: true,
        modelContent: [{ type: "text", text: "Preparing forecast" }],
      }),
    );
    expect(message.parts[12]).toHaveProperty("approval", {
      id: "approval_report",
      approved: true,
    });
    expect(message.parts[12]).toMatchObject({
      type: "tool-call",
      toolCallId: "call_report",
      state: "result",
      result: "ready",
      modelContent: [
        { type: "text", text: "Forecast attached" },
        {
          type: "file",
          data: "NzA=",
          mediaType: "text/plain",
          filename: "forecast.txt",
        },
      ],
    });
    expect(message.parts[13]).toMatchObject({
      type: "source",
      sourceType: "document",
      id: "d1",
      title: "Weather report",
      mediaType: "application/pdf",
      filename: "forecast.pdf",
      parentId: "call_report",
    });
    expect(message.parts[13]).not.toHaveProperty("url");
    expect(message.parts[14]).toMatchObject({
      type: "data",
      name: "forecast",
      data: { temp: 70 },
      parentId: "call_report",
    });
    expect(message.metadata.unstable_state).toEqual({ status: "running" });
    expect(message.metadata.unstable_data).toEqual([{ progress: 1 }]);
    expect(message.metadata.unstable_annotations).toEqual([
      { type: "citation", id: "a1" },
    ]);
    expect(message.metadata.steps).toEqual([
      {
        state: "finished",
        messageId: "msg_1",
        finishReason: "stop",
        usage: { inputTokens: 12, outputTokens: 34 },
        isContinued: false,
      },
    ]);
    expect(message.status).toEqual({
      type: "incomplete",
      reason: "error",
      error: {
        code: "weather_delay",
        message: "Forecast delayed",
        severity: "warning",
      },
    });
  });
});
