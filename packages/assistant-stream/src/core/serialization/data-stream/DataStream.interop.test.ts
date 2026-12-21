import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DataStreamDecoder, DataStreamEncoder } from "./DataStream";
import { AssistantMessageAccumulator } from "../../accumulators/assistant-message-accumulator";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import type { AssistantMessage } from "../../utils/types";
import { LineDecoderStream } from "../../utils/stream/LineDecoderStream";
import { type DataStreamChunk, DataStreamStreamChunkType } from "./chunk-types";
import { DataStreamChunkDecoder } from "./serialization";
import interop from "../../../../../../python/assistant-stream/tests/fixtures/interop/data-stream.json";

const fixture = readFileSync(
  new URL(
    "../../../../../../python/assistant-stream/tests/fixtures/interop/data-stream.lines",
    import.meta.url,
  ),
);
const stepResetMarkerFixture = readFileSync(
  new URL("./__fixtures__/step-reset-marker.lines", import.meta.url),
);

const decodeFixtureAt = async (cuts: readonly number[]) => {
  const bytes = new Uint8Array(fixture);
  const ends = [...cuts, bytes.length];
  const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      let start = 0;
      for (const end of ends) {
        if (end <= start) continue;
        controller.enqueue(new Uint8Array(bytes.slice(start, end)));
        start = end;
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

const decodeFixture = (chunkSize: number) => {
  const cuts: number[] = [];
  for (let offset = chunkSize; offset < fixture.length; offset += chunkSize) {
    cuts.push(offset);
  }
  return decodeFixtureAt(cuts);
};

const lineCuts = () => {
  const cuts: number[] = [];
  for (let i = 0; i < fixture.length; i++) {
    if (fixture[i] === 0x0a) cuts.push(i + 1);
  }
  return cuts;
};

const seededRandomCuts = (seed: number) => {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const cuts: number[] = [];
  for (let offset = 0; ;) {
    offset += 1 + Math.floor(next() * 64);
    if (offset >= fixture.length) return cuts;
    cuts.push(offset);
  }
};

describe("Python encoder interop", () => {
  it("decodes the captured Python encoder output into canonical chunks", async () => {
    expect(await decodeFixture(fixture.length)).toEqual(interop.expectedChunks);
  });

  it("decodes the fixture identically under network fragmentation", async () => {
    expect(await decodeFixture(5)).toEqual(interop.expectedChunks);
  });

  it("decodes the same chunks however the bytes are split", async () => {
    const whole = await decodeFixtureAt([]);
    expect(whole).toEqual(interop.expectedChunks);
    expect(await decodeFixtureAt(lineCuts())).toEqual(whole);
    for (let seed = 1; seed <= 20; seed++) {
      expect(await decodeFixtureAt(seededRandomCuts(seed))).toEqual(whole);
    }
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

describe("step-reset marker compatibility", () => {
  const encodeStepReset = async () => {
    const input = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        controller.enqueue({ type: "step-reset", path: [] });
        controller.close();
      },
    });
    let encoded = "";
    await input
      .pipeThrough(new DataStreamEncoder())
      .pipeThrough(new TextDecoderStream())
      .pipeTo(
        new WritableStream({
          write(chunk) {
            encoded += chunk;
          },
        }),
      );
    return encoded;
  };

  const decodeAsPublishedDecoder = async (bytes: Uint8Array) => {
    const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        controller.enqueue(new Uint8Array(bytes));
        controller.close();
      },
    });
    const chunks: AssistantStreamChunk[] = [];
    await stream
      .pipeThrough(new TextDecoderStream())
      .pipeThrough(new LineDecoderStream())
      .pipeThrough(new DataStreamChunkDecoder())
      .pipeThrough(
        new TransformStream<DataStreamChunk, AssistantStreamChunk>({
          transform(chunk, controller) {
            if (chunk.type !== DataStreamStreamChunkType.Data) {
              throw new Error(`unsupported chunk type: ${chunk.type}`);
            }
            if (!Array.isArray(chunk.value)) {
              throw new Error(
                `Invalid value for data-stream chunk type "2": ${JSON.stringify(chunk.value)}`,
              );
            }
            controller.enqueue({ type: "data", path: [], data: chunk.value });
          },
        }),
      )
      .pipeTo(
        new WritableStream({
          write(chunk) {
            chunks.push(chunk);
          },
        }),
      );
    return chunks;
  };

  it("reads as plain data under the data frame handling of earlier strict decoders", async () => {
    expect(await encodeStepReset()).toBe(stepResetMarkerFixture.toString());

    const chunks = await decodeAsPublishedDecoder(stepResetMarkerFixture);
    expect(chunks).toEqual([
      {
        type: "data",
        path: [],
        data: [{ type: "aui-step-reset" }],
      },
    ]);

    const messages: AssistantMessage[] = [];
    await new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    })
      .pipeThrough(new AssistantMessageAccumulator())
      .pipeTo(
        new WritableStream({
          write(message) {
            messages.push(message);
          },
        }),
      );
    expect(messages.at(-1)!.metadata.unstable_data).toEqual([
      { type: "aui-step-reset" },
    ]);
  });
});
