import { describe, expect, it, vi } from "vitest";
import {
  UIMessageStreamDecoder,
  type UIMessageStreamDecoderOptions,
} from "./UIMessageStream";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import { NO_RESULT } from "../../tool/ToolResponse";
import { AssistantMessageAccumulator } from "../../accumulators/assistant-message-accumulator";
import { toolResultStream } from "../../tool/toolResultStream";
import type { AssistantMessage } from "../../utils/types";
import { promiseWithResolvers } from "../../../utils/promiseWithResolvers";

// Helper function to collect all chunks from a stream
async function collectChunks<T>(stream: ReadableStream<T>): Promise<T[]> {
  const reader = stream.getReader();
  const chunks: T[] = [];

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return chunks;
}

// Helper function to create a UI Message Stream from events
function createUIMessageStream(events: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const sseText = events.map((e) => `data: ${e}\n\n`).join("");

  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(sseText));
      controller.close();
    },
  });
}

const messageStart = { type: "start", messageId: "msg_123" };
const messageFinish = {
  type: "finish",
  finishReason: "stop",
  usage: { inputTokens: 10, outputTokens: 5 },
};

const decodeStream = (
  frames: readonly object[],
  options?: UIMessageStreamDecoderOptions,
) =>
  createUIMessageStream([
    ...frames.map((frame) => JSON.stringify(frame)),
    "[DONE]",
  ]).pipeThrough(new UIMessageStreamDecoder(options));

const decodeFrames = (
  frames: readonly object[],
  options?: UIMessageStreamDecoderOptions,
) => collectChunks(decodeStream(frames, options));

const decodeMessages = (frames: readonly object[]) =>
  collectChunks(
    decodeStream(frames).pipeThrough(new AssistantMessageAccumulator()),
  );

const textDeltas = (chunks: readonly AssistantStreamChunk[]) =>
  chunks
    .filter((chunk) => chunk.type === "text-delta")
    .map((chunk) => chunk.textDelta);

const resultPayloads = (chunks: readonly AssistantStreamChunk[]) =>
  chunks.filter((c) => c.type === "result").map((c) => c.result);

describe("UIMessageStreamDecoder", () => {
  it("limits tool argument depth across deltas before the object closes", async () => {
    const stream = createUIMessageStream([
      JSON.stringify({
        type: "tool-input-start",
        toolCallId: "t1",
        toolName: "search",
      }),
      JSON.stringify({
        type: "tool-input-delta",
        toolCallId: "t1",
        inputTextDelta: '{"v":' + "[".repeat(511),
      }),
      JSON.stringify({
        type: "tool-input-delta",
        toolCallId: "t1",
        inputTextDelta: "[",
      }),
      "[DONE]",
    ])
      .pipeThrough(new UIMessageStreamDecoder())
      .pipeThrough(new AssistantMessageAccumulator());
    await expect(collectChunks(stream)).rejects.toThrow(
      "exceeds the maximum JSON nesting depth",
    );
  });

  it.each([
    { suffix: ":" + "x".repeat(100), maxLineLength: 64, maxEventLength: 256 },
    {
      suffix: "data: " + "x".repeat(100) + "\n\n",
      maxLineLength: 256,
      maxEventLength: 64,
    },
  ])(
    "stops before an oversized suffix after [DONE] ($maxLineLength/$maxEventLength)",
    async ({ suffix, ...limits }) => {
      const cancelled = promiseWithResolvers<void>();
      const input = new ReadableStream<Uint8Array<ArrayBuffer>>({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              'data: {"type":"data-test","data":1}\n\ndata: [DONE]\n\n' +
                suffix,
            ),
          );
        },
        cancel() {
          cancelled.resolve();
        },
      });
      const chunks = await collectChunks(
        input.pipeThrough(new UIMessageStreamDecoder(limits)),
      );
      expect(chunks).toEqual([
        { type: "data", data: [{ name: "test", data: 1 }], path: [] },
      ]);
      await cancelled.promise;
    },
  );

  it.each(["message-finish", "part-start"])(
    "can cancel at %s with pending tool arguments",
    async (cancelAt) => {
      const source = createUIMessageStream([
        JSON.stringify({
          type: "tool-input-start",
          toolCallId: "weather",
          toolName: "weather",
        }),
        JSON.stringify({
          type: "tool-input-delta",
          toolCallId: "weather",
          inputTextDelta: "{}",
        }),
        JSON.stringify({ type: "finish", finishReason: "error" }),
        "[DONE]",
      ]).pipeThrough(new UIMessageStreamDecoder());
      const reader = source.getReader();
      try {
        let finished = false;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value.type === cancelAt) {
            finished = true;
            await reader.cancel("generation failed");
            break;
          }
        }
        expect(finished).toBe(true);
        expect(await reader.read()).toEqual({ done: true, value: undefined });
      } finally {
        reader.releaseLock();
      }
      expect(source.locked).toBe(false);
    },
  );

  it("flushes pending tool arguments and results when the done marker cancels an open input", async () => {
    const cancelled = promiseWithResolvers<void>();
    const frames = [
      { type: "tool-input-start", toolCallId: "weather", toolName: "weather" },
      {
        type: "tool-input-delta",
        toolCallId: "weather",
        inputTextDelta: '{"city":"Berlin"}',
      },
      {
        type: "tool-output-available",
        toolCallId: "weather",
        output: { temp: 20 },
      },
      { type: "tool-input-start", toolCallId: "clock", toolName: "clock" },
      { type: "tool-input-delta", toolCallId: "clock", inputTextDelta: "{}" },
      { type: "finish", finishReason: "tool-calls" },
    ];
    const input = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            frames
              .map((frame) => `data: ${JSON.stringify(frame)}\n\n`)
              .join("") +
              'data: [DONE]\n\ndata: {"type":"error","errorText":"after done"}\n\n',
          ),
        );
      },
      cancel() {
        cancelled.resolve();
      },
    });
    const messages = await collectChunks(
      input
        .pipeThrough(new UIMessageStreamDecoder())
        .pipeThrough(new AssistantMessageAccumulator()),
    );
    expect(messages.at(-1)?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "weather",
        toolName: "weather",
        argsText: '{"city":"Berlin"}',
        result: { temp: 20 },
      }),
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "clock",
        toolName: "clock",
        argsText: "{}",
        result: "Tool input was not completed.",
        isError: true,
      }),
    ]);
    expect(messages.at(-1)?.status).toEqual({
      type: "requires-action",
      reason: "tool-calls",
    });
    await cancelled.promise;
  });

  it.each([
    { name: "parseable input", deltas: ['{"title":"taxes"}', "\n\n"] },
    { name: "partial input", deltas: ['{"title":'] },
    { name: "no input", deltas: [] },
  ])(
    "does not run a frontend tool whose input the stream never completed ($name)",
    async ({ deltas }) => {
      const execute = vi.fn(async () => "frontend result");
      const messages = await collectChunks(
        createUIMessageStream([
          ...[
            { type: "start", messageId: "msg_1" },
            { type: "start-step" },
            {
              type: "tool-input-start",
              toolCallId: "call_1",
              toolName: "delete_note",
            },
            ...deltas.map((inputTextDelta) => ({
              type: "tool-input-delta",
              toolCallId: "call_1",
              inputTextDelta,
            })),
            { type: "finish-step" },
            { type: "finish", finishReason: "length" },
          ].map((frame) => JSON.stringify(frame)),
          "[DONE]",
        ])
          .pipeThrough(new UIMessageStreamDecoder())
          .pipeThrough(
            toolResultStream(
              {
                delete_note: {
                  parameters: { type: "object", properties: {} },
                  execute,
                },
              },
              new AbortController().signal,
              async () => undefined,
            ),
          )
          .pipeThrough(new AssistantMessageAccumulator()),
      );

      expect(execute).not.toHaveBeenCalled();
      expect(messages.at(-1)?.content).toEqual([
        expect.objectContaining({
          type: "tool-call",
          toolCallId: "call_1",
          toolName: "delete_note",
          argsText: deltas.join("") || "{}",
          result: "Tool input was not completed.",
          isError: true,
        }),
      ]);
    },
  );

  it("settles an unfinished tool input that only has a preliminary output", async () => {
    const messages = await collectChunks(
      createUIMessageStream([
        ...[
          { type: "start", messageId: "msg_1" },
          {
            type: "tool-input-start",
            toolCallId: "call_1",
            toolName: "search",
          },
          {
            type: "tool-output-available",
            toolCallId: "call_1",
            output: "draft",
            preliminary: true,
          },
        ].map((frame) => JSON.stringify(frame)),
        "[DONE]",
      ])
        .pipeThrough(new UIMessageStreamDecoder())
        .pipeThrough(new AssistantMessageAccumulator()),
    );

    expect(messages.at(-1)?.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "call_1",
        state: "result",
        result: "Tool input was not completed.",
        isError: true,
      }),
    ]);
  });

  it("enforces the configured SSE line limit", async () => {
    await expect(
      collectChunks(
        createUIMessageStream(["[DONE]"]).pipeThrough(
          new UIMessageStreamDecoder({ maxLineLength: 5 }),
        ),
      ),
    ).rejects.toThrow("SSE line exceeds maxLineLength");
  });

  it("enforces the configured SSE event limit", async () => {
    await expect(
      collectChunks(
        createUIMessageStream(["[DONE]"]).pipeThrough(
          new UIMessageStreamDecoder({ maxEventLength: 5 }),
        ),
      ),
    ).rejects.toThrow("SSE event exceeds maxEventLength");
  });

  it.each([
    {
      label: "current",
      deltas: [
        { type: "text-delta", id: "text_1", delta: "Hello" },
        { type: "text-delta", id: "text_1", delta: " world" },
      ],
    },
    {
      label: "legacy",
      deltas: [
        { type: "text-delta", textDelta: "Hello" },
        { type: "text-delta", textDelta: " world" },
      ],
    },
  ])("decodes $label text deltas", async ({ deltas }) => {
    const chunks = await decodeFrames([
      messageStart,
      { type: "text-start", id: "text_1" },
      ...deltas,
      { type: "text-end" },
      messageFinish,
    ]);
    expect(textDeltas(chunks)).toEqual(["Hello", " world"]);
  });

  it("decodes reasoning parts", async () => {
    const chunks = await decodeFrames([
      messageStart,
      { type: "reasoning-start", id: "reasoning_1" },
      { type: "reasoning-delta", delta: "Let me think..." },
      { type: "reasoning-end" },
      messageFinish,
    ]);
    expect(chunks.filter((c) => c.type === "part-start")).toMatchObject([
      { part: { type: "reasoning" } },
    ]);
    expect(textDeltas(chunks)).toEqual(["Let me think..."]);
  });

  it("decodes legacy tool calls", async () => {
    const chunks = await decodeFrames([
      messageStart,
      {
        type: "tool-call-start",
        id: "tc_1",
        toolCallId: "call_abc",
        toolName: "weather",
      },
      { type: "tool-call-delta", argsText: '{"city":' },
      { type: "tool-call-delta", argsText: '"NYC"}' },
      { type: "tool-call-end" },
      { type: "tool-result", toolCallId: "call_abc", result: { temp: 72 } },
      messageFinish,
    ]);
    expect(chunks.filter((c) => c.type === "part-start")).toMatchObject([
      {
        part: {
          type: "tool-call",
          toolName: "weather",
          toolCallId: "call_abc",
        },
      },
    ]);
    expect(textDeltas(chunks).join("")).toBe('{"city":"NYC"}');
    expect(resultPayloads(chunks)).toEqual([{ temp: 72 }]);
  });

  it.each([
    { label: "output", output: { type: "tool-output-available", output: 1 } },
    {
      label: "output error",
      output: { type: "tool-output-error", errorText: "x" },
    },
  ])(
    "keeps the provider-executed mark on a call its $label opens",
    async ({ output }) => {
      const events = [
        JSON.stringify({ type: "start", messageId: "msg_123" }),
        JSON.stringify({
          ...output,
          toolCallId: "call_abc",
          providerExecuted: true,
        }),
        "[DONE]",
      ];

      const chunks = await collectChunks(
        createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
      );

      const toolCallStart = chunks.find(
        (c): c is AssistantStreamChunk & { type: "part-start" } =>
          c.type === "part-start" && c.part.type === "tool-call",
      );
      expect(toolCallStart?.part).toMatchObject({ providerExecuted: true });
    },
  );

  it("leaves a dynamic call without providerExecuted unmarked", async () => {
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({
        type: "tool-input-start",
        toolCallId: "call_abc",
        toolName: "web_search",
        dynamic: true,
      }),
      JSON.stringify({
        type: "tool-input-available",
        toolCallId: "call_abc",
        toolName: "web_search",
        input: { query: "weather" },
        dynamic: true,
      }),
      "[DONE]",
    ];

    const chunks = await collectChunks(
      createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
    );

    const toolCallStart = chunks.find(
      (c): c is AssistantStreamChunk & { type: "part-start" } =>
        c.type === "part-start" && c.part.type === "tool-call",
    );
    expect(toolCallStart?.part).toBeDefined();
    expect(toolCallStart?.part).not.toHaveProperty("providerExecuted");
  });

  it("decodes source-url parts with and without titles", async () => {
    const chunks = await decodeFrames([
      messageStart,
      {
        type: "source-url",
        sourceId: "src_1",
        url: "https://example.com",
        title: "Example",
      },
      { type: "source-url", sourceId: "src_2", url: "https://example.org" },
      messageFinish,
    ]);
    const parts = chunks
      .filter((c) => c.type === "part-start")
      .map((c) => c.part);
    expect(parts).toMatchObject([
      {
        type: "source",
        sourceType: "url",
        id: "src_1",
        url: "https://example.com",
        title: "Example",
      },
      {
        type: "source",
        sourceType: "url",
        id: "src_2",
        url: "https://example.org",
      },
    ]);
    expect(parts[1]).not.toHaveProperty("title");
  });

  it("decodes legacy source parts", async () => {
    const chunks = await decodeFrames([
      messageStart,
      {
        type: "source",
        source: {
          sourceType: "url",
          id: "src_1",
          url: "https://example.com",
          title: "Example",
        },
      },
      messageFinish,
    ]);
    expect(chunks.filter((c) => c.type === "part-start")).toMatchObject([
      {
        part: {
          type: "source",
          sourceType: "url",
          id: "src_1",
          url: "https://example.com",
          title: "Example",
        },
      },
    ]);
  });

  it("should decode source-document parts", async () => {
    const messages = await collectChunks(
      createUIMessageStream([
        JSON.stringify({ type: "start", messageId: "msg_123" }),
        JSON.stringify({
          type: "source-document",
          sourceId: "src_1",
          mediaType: "text/plain",
          title: "ai.pdf",
          filename: "ai.pdf",
        }),
        JSON.stringify({ type: "finish", finishReason: "stop" }),
        "[DONE]",
      ])
        .pipeThrough(new UIMessageStreamDecoder())
        .pipeThrough(new AssistantMessageAccumulator()),
    );

    expect(messages.at(-1)!.parts).toEqual([
      expect.objectContaining({
        type: "source",
        sourceType: "document",
        id: "src_1",
        title: "ai.pdf",
        mediaType: "text/plain",
        filename: "ai.pdf",
      }),
    ]);
    expect(messages.at(-1)!.parts[0]).not.toHaveProperty("url");
  });

  it.each([
    {
      label: "current",
      frame: {
        type: "file",
        url: "https://example.com/image.png",
        mediaType: "image/png",
      },
      data: "https://example.com/image.png",
    },
    {
      label: "legacy",
      frame: {
        type: "file",
        file: { mimeType: "image/png", data: "base64data..." },
      },
      data: "base64data...",
    },
  ])("decodes $label file parts", async ({ frame, data }) => {
    const chunks = await decodeFrames([messageStart, frame, messageFinish]);
    expect(chunks.filter((c) => c.type === "part-start")).toMatchObject([
      { part: { type: "file", mimeType: "image/png", data } },
    ]);
  });

  it("reports and emits persistent data", async () => {
    const onData = vi.fn();
    const chunks = await decodeFrames(
      [
        messageStart,
        { type: "data-weather", data: { temp: 72, city: "NYC" } },
        messageFinish,
      ],
      { onData },
    );
    expect(onData).toHaveBeenCalledExactlyOnceWith({
      type: "data-weather",
      name: "weather",
      data: { temp: 72, city: "NYC" },
      transient: undefined,
    });
    expect(chunks.filter((c) => c.type === "data")).toEqual([
      {
        type: "data",
        path: [],
        data: [{ name: "weather", data: { temp: 72, city: "NYC" } }],
      },
    ]);
  });

  it("passes wire ids to onData and preserves data updates in order", async () => {
    const onData = vi.fn();
    const chunks = await decodeFrames(
      [
        messageStart,
        { type: "data-weather", id: "weather-1", data: { status: "loading" } },
        { type: "data-weather", id: "weather-1", data: { status: "success" } },
        { type: "data-weather", id: "weather-2", data: { status: "loading" } },
        { type: "data-weather", data: { status: "loading" } },
        messageFinish,
      ],
      { onData },
    );
    expect(onData.mock.calls.map(([data]) => data.id)).toEqual([
      "weather-1",
      "weather-1",
      "weather-2",
      undefined,
    ]);
    expect(chunks.filter((c) => c.type === "data").map((c) => c.data)).toEqual([
      [{ name: "weather", data: { status: "loading" } }],
      [{ name: "weather", data: { status: "success" } }],
      [{ name: "weather", data: { status: "loading" } }],
      [{ name: "weather", data: { status: "loading" } }],
    ]);
  });

  it("omits a non-string wire id without dropping the data", async () => {
    const onData = vi.fn();
    const chunks = await decodeFrames(
      [
        messageStart,
        { type: "data-weather", id: 42, data: { status: "loading" } },
        messageFinish,
      ],
      { onData },
    );
    expect(onData).toHaveBeenCalledExactlyOnceWith({
      type: "data-weather",
      name: "weather",
      data: { status: "loading" },
    });
    expect(chunks.filter((c) => c.type === "data")).toEqual([
      {
        type: "data",
        path: [],
        data: [{ name: "weather", data: { status: "loading" } }],
      },
    ]);
  });

  it("reports transient data without emitting it", async () => {
    const onData = vi.fn();
    const chunks = await decodeFrames(
      [
        messageStart,
        { type: "data-progress", transient: true, data: { percent: 50 } },
        messageFinish,
      ],
      { onData },
    );
    expect(onData).toHaveBeenCalledExactlyOnceWith({
      type: "data-progress",
      name: "progress",
      data: { percent: 50 },
      transient: true,
    });
    expect(chunks.filter((c) => c.type === "data")).toEqual([]);
  });

  it("opens a distinct step for a different message id", async () => {
    const chunks = await decodeFrames([
      messageStart,
      { type: "start-step", messageId: "step_1" },
      { type: "text-start", id: "text_1" },
      { type: "text-delta", id: "text_1", delta: "Hello" },
      { type: "text-end" },
      {
        type: "finish-step",
        finishReason: "stop",
        usage: { inputTokens: 10, outputTokens: 5 },
        isContinued: false,
      },
      messageFinish,
    ]);
    expect(
      chunks.filter((c) => c.type === "step-start").map((c) => c.messageId),
    ).toEqual(["msg_123", "step_1"]);
    expect(chunks.filter((c) => c.type === "step-finish")).toMatchObject([
      {
        finishReason: "stop",
        usage: { inputTokens: 10, outputTokens: 5 },
        isContinued: false,
      },
    ]);
  });

  it("records the step `start` opens once and each later step on its own", async () => {
    const textFrames = (id: string) => [
      { type: "text-start", id },
      { type: "text-delta", id, delta: id },
      { type: "text-end", id },
    ];
    const events = [
      { type: "start", messageId: "msg_1" },
      { type: "start-step" },
      ...textFrames("a"),
      { type: "finish-step" },
      { type: "start-step" },
      ...textFrames("b"),
      { type: "finish-step" },
      { type: "finish", finishReason: "stop" },
    ].map((event) => JSON.stringify(event));

    const messages = await collectChunks(
      createUIMessageStream([...events, "[DONE]"])
        .pipeThrough(new UIMessageStreamDecoder())
        .pipeThrough(new AssistantMessageAccumulator()),
    );

    expect(messages.at(-1)!.metadata.steps).toEqual([
      expect.objectContaining({ state: "finished", messageId: "msg_1" }),
      expect.objectContaining({ state: "finished", messageId: "msg_1" }),
    ]);
  });

  it("should handle the stock v6 lifecycle with bare step chunks", async () => {
    const events = [
      JSON.stringify({ type: "start" }),
      JSON.stringify({ type: "start-step" }),
      JSON.stringify({ type: "text-start", id: "text_1" }),
      JSON.stringify({ type: "text-delta", id: "text_1", delta: "Hello" }),
      JSON.stringify({ type: "text-end" }),
      JSON.stringify({ type: "finish-step" }),
      JSON.stringify({ type: "finish", finishReason: "stop" }),
      "[DONE]",
    ];

    const stream = createUIMessageStream(events);
    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());
    const chunks = await collectChunks(decodedStream);

    const stepStarts = chunks.filter(
      (c): c is AssistantStreamChunk & { type: "step-start" } =>
        c.type === "step-start",
    );
    expect(stepStarts).toHaveLength(1);
    expect(stepStarts[0]?.messageId).toBeTruthy();

    const stepFinish = chunks.find(
      (c): c is AssistantStreamChunk & { type: "step-finish" } =>
        c.type === "step-finish",
    );
    expect(stepFinish?.finishReason).toBe("unknown");
    expect(stepFinish?.usage).toEqual({ inputTokens: 0, outputTokens: 0 });
    expect(stepFinish?.isContinued).toBe(false);

    const messageFinish = chunks.find(
      (c): c is AssistantStreamChunk & { type: "message-finish" } =>
        c.type === "message-finish",
    );
    expect(messageFinish?.finishReason).toBe("stop");
  });

  it("should default finishReason on a bare finish chunk", async () => {
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({ type: "text-start", id: "text_1" }),
      JSON.stringify({ type: "text-delta", id: "text_1", delta: "Hello" }),
      JSON.stringify({ type: "text-end" }),
      JSON.stringify({ type: "finish" }),
      "[DONE]",
    ];

    const stream = createUIMessageStream(events);
    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());
    const chunks = await collectChunks(decodedStream);

    const messageFinish = chunks.find(
      (c): c is AssistantStreamChunk & { type: "message-finish" } =>
        c.type === "message-finish",
    );
    expect(messageFinish?.finishReason).toBe("unknown");
    expect(messageFinish?.usage).toEqual({ inputTokens: 0, outputTokens: 0 });
  });

  it("should ignore malformed legacy source and file chunks", async () => {
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({ type: "source" }),
      JSON.stringify({ type: "source", source: null }),
      JSON.stringify({ type: "file" }),
      JSON.stringify({ type: "file", file: null }),
      JSON.stringify({
        type: "finish",
        finishReason: "stop",
        usage: { inputTokens: 10, outputTokens: 5 },
      }),
      "[DONE]",
    ];

    const stream = createUIMessageStream(events);
    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());
    const chunks = await collectChunks(decodedStream);

    const partStarts = chunks.filter(
      (c) =>
        c.type === "part-start" &&
        (c.part.type === "source" || c.part.type === "file"),
    );
    expect(partStarts).toHaveLength(0);
  });

  it("should handle errors", async () => {
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({ type: "error", errorText: "Something went wrong" }),
      "[DONE]",
    ];

    const stream = createUIMessageStream(events);
    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());
    const chunks = await collectChunks(decodedStream);

    const errorChunk = chunks.find(
      (c): c is AssistantStreamChunk & { type: "error" } => c.type === "error",
    );
    expect(errorChunk).toBeDefined();
    expect(errorChunk?.error).toBe("Something went wrong");
  });

  it("should throw when stream ends without [DONE]", async () => {
    const encoder = new TextEncoder();
    const sseText =
      'data: {"type":"text-delta","id":"text_1","delta":"Hello"}\n\n' +
      'data: {"type":"text-delta","id":"text_1","delta":" world"}\n\n';

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(sseText));
        controller.close();
      },
    });

    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());

    await expect(collectChunks(decodedStream)).rejects.toThrow(
      "Stream ended abruptly without receiving [DONE] marker",
    );
  });

  it("should discard an unterminated [DONE] event", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("data: [DONE]\n"));
        controller.close();
      },
    });

    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());

    await expect(collectChunks(decodedStream)).rejects.toThrow(
      "Stream ended abruptly without receiving [DONE] marker",
    );
  });

  it("should ignore unknown chunk types for forward compatibility", async () => {
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({ type: "unknown-future-type", data: {} }),
      JSON.stringify({
        type: "finish",
        finishReason: "stop",
        usage: { inputTokens: 10, outputTokens: 5 },
      }),
      "[DONE]",
    ];

    const stream = createUIMessageStream(events);
    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());
    const chunks = await collectChunks(decodedStream);

    // Should not throw, should complete successfully
    expect(chunks.some((c) => c.type === "message-finish")).toBe(true);
  });

  it("warns for each malformed JSON or invalid frame and continues decoding", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const invalidFrames = [
      "null",
      "5",
      '"text"',
      "[1,2]",
      '{"foo":1}',
      '{"type":5}',
      '{"type":"te',
      "not json",
    ];
    const events = [
      ...invalidFrames,
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({ type: "text-delta", id: "t", delta: "ok" }),
      "[DONE]",
    ];

    const chunks = await collectChunks(
      createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
    );

    expect(warn.mock.calls.map((c) => c[0])).toEqual(
      invalidFrames.map((f) => `Dropped invalid UIMessageStream chunk: ${f}`),
    );
    expect(chunks.filter((chunk) => chunk.type === "text-delta")).toMatchObject(
      [{ textDelta: "ok" }],
    );
    warn.mockRestore();
  });

  it("keeps frames carrying prototype-pollution keys and removes the keys", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      '{"type":"text-delta","id":"t","delta":"x","__proto__":{"polluted":true}}',
      '{"type":"text-delta","id":"t","delta":"y","constructor":{"prototype":{"polluted":true}}}',
      '{"type":"data-invoice","data":{"amount":1,"__proto__":{"polluted":true}}}',
      "[DONE]",
    ];

    const chunks = await collectChunks(
      createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
    );

    expect(warn).not.toHaveBeenCalled();
    const deltas = chunks.filter(
      (c): c is AssistantStreamChunk & { type: "text-delta" } =>
        c.type === "text-delta",
    );
    expect(deltas.map((c) => c.textDelta)).toEqual(["x", "y"]);
    const data = chunks.find(
      (c): c is AssistantStreamChunk & { type: "data" } => c.type === "data",
    );
    expect(data?.data).toEqual([{ name: "invoice", data: { amount: 1 } }]);
    expect(Object.prototype).not.toHaveProperty("polluted");
    warn.mockRestore();
  });

  it("ignores a tool-call-delta arriving after tool-result", async () => {
    const chunks = await decodeFrames([
      messageStart,
      { type: "tool-call-start", toolCallId: "call_abc", toolName: "weather" },
      { type: "tool-call-delta", argsText: '{"city":"NYC"}' },
      { type: "tool-result", toolCallId: "call_abc", result: { temp: 72 } },
      { type: "tool-call-delta", argsText: '{"late":true}' },
    ]);

    expect(textDeltas(chunks)).toEqual(['{"city":"NYC"}']);
    expect(resultPayloads(chunks)).toEqual([{ temp: 72 }]);
  });

  it("settles the tool part at result time instead of decoder flush", async () => {
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({
        type: "tool-call-start",
        toolCallId: "call_abc",
        toolName: "weather",
      }),
      JSON.stringify({ type: "tool-call-delta", argsText: '{"city":"NYC"}' }),
      JSON.stringify({ type: "tool-call-end" }),
      JSON.stringify({
        type: "tool-result",
        toolCallId: "call_abc",
        result: { temp: 72 },
      }),
      JSON.stringify({ type: "text-start", id: "text_1" }),
      JSON.stringify({ type: "text-delta", id: "text_1", delta: "Hello" }),
      JSON.stringify({ type: "text-end" }),
      JSON.stringify({
        type: "finish",
        finishReason: "stop",
        usage: { inputTokens: 10, outputTokens: 5 },
      }),
      "[DONE]",
    ];

    const chunks = await collectChunks(
      createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
    );

    const toolPartFinish = chunks.findIndex(
      (c) => c.type === "part-finish" && c.path[0] === 0,
    );
    const result = chunks.findIndex((c) => c.type === "result");
    const messageFinish = chunks.findIndex((c) => c.type === "message-finish");
    expect(result).toBeGreaterThan(-1);
    expect(messageFinish).toBeGreaterThan(-1);
    expect(toolPartFinish).toBeGreaterThan(result);
    expect(toolPartFinish).toBeLessThan(messageFinish);
  });

  it("keeps the active tool call writable when another call receives its result", async () => {
    const events = [
      JSON.stringify({
        type: "tool-call-start",
        toolCallId: "call_a",
        toolName: "first",
      }),
      JSON.stringify({
        type: "tool-call-start",
        toolCallId: "call_b",
        toolName: "second",
      }),
      JSON.stringify({
        type: "tool-result",
        toolCallId: "call_a",
        result: { ok: true },
      }),
      JSON.stringify({ type: "tool-call-delta", argsText: '{"x":1}' }),
      "[DONE]",
    ];

    const chunks = await collectChunks(
      createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
    );

    const argDeltas = chunks.filter(
      (c): c is AssistantStreamChunk & { type: "text-delta" } =>
        c.type === "text-delta",
    );
    expect(argDeltas).toHaveLength(2);
    const byPath = new Map(argDeltas.map((c) => [c.path[0], c.textDelta]));
    expect(byPath.get(0)).toBe("{}");
    expect(byPath.get(1)).toBe('{"x":1}');
  });

  it("materializes a tool result frame that carries no result", async () => {
    const events = [
      JSON.stringify({ type: "start", messageId: "msg_123" }),
      JSON.stringify({
        type: "tool-call-start",
        id: "tc_1",
        toolCallId: "call_abc",
        toolName: "notify",
      }),
      JSON.stringify({ type: "tool-call-delta", argsText: "{}" }),
      JSON.stringify({ type: "tool-call-end" }),
      JSON.stringify({ type: "tool-result", toolCallId: "call_abc" }),
      JSON.stringify({
        type: "finish",
        finishReason: "stop",
        usage: { inputTokens: 10, outputTokens: 5 },
      }),
      "[DONE]",
    ];

    const stream = createUIMessageStream(events);
    const decodedStream = stream.pipeThrough(new UIMessageStreamDecoder());
    const chunks = await collectChunks(decodedStream);

    const result = chunks.find(
      (c): c is AssistantStreamChunk & { type: "result" } =>
        c.type === "result",
    );
    expect(result?.result).toBe(NO_RESULT);
  });

  describe("AI SDK v6 tool chunk names", () => {
    const inputStart = {
      type: "tool-input-start",
      toolCallId: "call_abc",
      toolName: "weather",
    };
    const inputDelta = (inputTextDelta: string) => ({
      type: "tool-input-delta",
      toolCallId: "call_abc",
      inputTextDelta,
    });
    const input = {
      type: "tool-input-available",
      toolCallId: "call_abc",
      toolName: "weather",
      input: { city: "Berlin" },
    };
    const output = (temp: number) => ({
      type: "tool-output-available",
      toolCallId: "call_abc",
      output: { temp },
    });
    const preliminaryOutput = (temp: number) => ({
      ...output(temp),
      preliminary: true,
    });

    it("decodes a streamed tool call (tool-input-start/delta/available, tool-output-available)", async () => {
      const chunks = await decodeFrames([
        messageStart,
        inputStart,
        inputDelta('{"city":'),
        inputDelta('"Berlin"}'),
        input,
        output(20),
        {
          type: "finish",
          finishReason: "tool-calls",
          usage: { inputTokens: 10, outputTokens: 5 },
        },
      ]);

      const toolCallStart = chunks.find(
        (c): c is AssistantStreamChunk & { type: "part-start" } =>
          c.type === "part-start" && c.part.type === "tool-call",
      );
      expect(toolCallStart?.part).toMatchObject({
        toolCallId: "call_abc",
        toolName: "weather",
      });

      const argsText = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta",
        )
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('{"city":"Berlin"}');

      const result = chunks.find(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(result?.result).toEqual({ temp: 20 });
      expect(result?.isError).toBe(false);
    });

    it("decodes a non-streamed tool-input-available without a prior tool-input-start", async () => {
      const chunks = await decodeFrames([messageStart, input, output(20)]);

      const toolCallStart = chunks.find(
        (c): c is AssistantStreamChunk & { type: "part-start" } =>
          c.type === "part-start" && c.part.type === "tool-call",
      );
      expect(toolCallStart?.part).toMatchObject({
        toolCallId: "call_abc",
        toolName: "weather",
      });

      const argsText = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta",
        )
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('{"city":"Berlin"}');

      const result = chunks.find(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(result?.result).toEqual({ temp: 20 });
    });

    it("serializes successful string input as a JSON string", async () => {
      const events = [
        JSON.stringify({
          type: "tool-input-available",
          toolCallId: "call_abc",
          toolName: "weather",
          input: "Berlin",
        }),
        "[DONE]",
      ];

      const chunks = await collectChunks(
        createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
      );

      const argsText = chunks
        .filter((c) => c.type === "text-delta")
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('"Berlin"');
      expect(JSON.parse(argsText)).toBe("Berlin");
    });

    it("prefers tool-input-available.input over earlier deltas", async () => {
      const chunks = await decodeFrames([
        messageStart,
        inputStart,
        inputDelta('{"cit'),
        input,
        output(20),
      ]);

      const argsText = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta",
        )
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('{"city":"Berlin"}');
    });

    it("maps tool-output-error to an error response", async () => {
      const chunks = await decodeFrames([
        messageStart,
        inputStart,
        inputDelta('{"city":"Berlin"}'),
        input,
        {
          type: "tool-output-error",
          toolCallId: "call_abc",
          errorText: "city not found",
        },
      ]);

      const result = chunks.find(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(result?.result).toBe("city not found");
      expect(result?.isError).toBe(true);
    });

    it("maps tool-input-error to an error response", async () => {
      const events = [
        JSON.stringify({ type: "start", messageId: "msg_123" }),
        JSON.stringify({
          type: "tool-input-error",
          toolCallId: "call_abc",
          toolName: "weather",
          input: { city: "Berlin" },
          errorText: "invalid input",
        }),
        "[DONE]",
      ];

      const chunks = await collectChunks(
        createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
      );

      const toolCallStart = chunks.find(
        (c): c is AssistantStreamChunk & { type: "part-start" } =>
          c.type === "part-start" && c.part.type === "tool-call",
      );
      expect(toolCallStart).toBeDefined();

      const argsText = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta",
        )
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('{"city":"Berlin"}');

      const result = chunks.find(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(result?.result).toBe("invalid input");
      expect(result?.isError).toBe(true);
    });

    it("keeps unparsed tool-input-error input as args text", async () => {
      const events = [
        JSON.stringify({ type: "start", messageId: "msg_123" }),
        JSON.stringify({
          type: "tool-input-error",
          toolCallId: "call_abc",
          toolName: "weather",
          input: '{"city":',
          errorText: "invalid input",
        }),
        "[DONE]",
      ];

      const chunks = await collectChunks(
        createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
      );

      const argsText = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta",
        )
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('{"city":');

      const result = chunks.find(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(result?.result).toBe("invalid input");
      expect(result?.isError).toBe(true);
    });

    it("surfaces preliminary tool outputs before the final one", async () => {
      const chunks = await decodeFrames([
        messageStart,
        input,
        preliminaryOutput(0),
        preliminaryOutput(10),
        output(20),
      ]);

      const results = chunks.filter(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(results).toHaveLength(3);
      expect(results.map((result) => result.result)).toEqual([
        { temp: 0 },
        { temp: 10 },
        { temp: 20 },
      ]);
      expect(results.map((result) => result.isPreliminary)).toEqual([
        true,
        true,
        undefined,
      ]);
    });

    it("holds preliminary outputs until the tool input is available", async () => {
      const chunks = await decodeFrames([
        messageStart,
        inputStart,
        preliminaryOutput(0),
        preliminaryOutput(10),
        input,
        output(20),
      ]);

      expect(
        chunks
          .map((c) => c.type)
          .filter((type) => type === "text-delta" || type === "result"),
      ).toEqual(["text-delta", "result", "result", "result"]);
      const results = chunks.filter(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(results.map((result) => result.result)).toEqual([
        { temp: 0 },
        { temp: 10 },
        { temp: 20 },
      ]);
      expect(results.map((result) => result.isPreliminary)).toEqual([
        true,
        true,
        undefined,
      ]);
    });

    const inputError = {
      ...input,
      type: "tool-input-error",
      errorText: "rejected",
    };
    it.each([
      {
        label: "a rejected input",
        frames: [inputError],
        results: ["rejected"],
      },
      {
        label: "a rejected input after a finished step",
        frames: [
          { type: "start", messageId: "msg_123" },
          { type: "start-step" },
          { type: "finish-step" },
          inputError,
        ],
        results: ["rejected"],
      },
      {
        label: "a held output",
        frames: [
          inputStart,
          { type: "tool-output-available", toolCallId: "call_abc", output: 1 },
          input,
        ],
        results: [1],
      },
      {
        label: "a held output error",
        frames: [
          inputStart,
          {
            type: "tool-output-error",
            toolCallId: "call_abc",
            errorText: "failed",
          },
          input,
        ],
        results: ["failed"],
      },
      {
        label: "a held preliminary output",
        frames: [
          inputStart,
          {
            type: "tool-output-available",
            toolCallId: "call_abc",
            output: 0,
            preliminary: true,
          },
          input,
          { type: "tool-output-available", toolCallId: "call_abc", output: 1 },
        ],
        results: [0, 1],
      },
    ])(
      "does not run the frontend tool for $label when no step is open",
      async ({ frames, results }) => {
        const execute = vi.fn(async () => "frontend result");
        const chunks = await collectChunks(
          createUIMessageStream([
            ...frames.map((frame) => JSON.stringify(frame)),
            JSON.stringify({ type: "finish", finishReason: "tool-calls" }),
            "[DONE]",
          ])
            .pipeThrough(new UIMessageStreamDecoder())
            .pipeThrough(
              toolResultStream(
                {
                  weather: {
                    parameters: { type: "object", properties: {} },
                    execute,
                  },
                },
                new AbortController().signal,
                async () => undefined,
              ),
            ),
        );

        expect(execute).not.toHaveBeenCalled();
        expect(
          chunks
            .filter(
              (c): c is AssistantStreamChunk & { type: "result" } =>
                c.type === "result",
            )
            .map((c) => c.result),
        ).toEqual(results);
        expect(
          chunks
            .filter(
              (c): c is AssistantStreamChunk & { type: "text-delta" } =>
                c.type === "text-delta",
            )
            .map((c) => c.textDelta)
            .join(""),
        ).toBe('{"city":"Berlin"}');
      },
    );

    it.each([
      {
        label: "completed input",
        completions: [
          {
            type: "tool-input-available",
            toolCallId: "call_a",
            toolName: "weather",
            input: { city: "Berlin" },
          },
          {
            type: "tool-input-available",
            toolCallId: "call_b",
            toolName: "time",
            input: { zone: "CET" },
          },
        ],
      },
      { label: "buffered deltas at [DONE]", completions: [] },
    ])(
      "keeps parallel calls independent with $label",
      async ({ completions }) => {
        const chunks = await decodeFrames([
          messageStart,
          {
            type: "tool-input-start",
            toolCallId: "call_a",
            toolName: "weather",
          },
          { type: "tool-input-start", toolCallId: "call_b", toolName: "time" },
          {
            type: "tool-input-delta",
            toolCallId: "call_a",
            inputTextDelta: '{"city":',
          },
          {
            type: "tool-input-delta",
            toolCallId: "call_b",
            inputTextDelta: '{"zone":"CET"}',
          },
          {
            type: "tool-input-delta",
            toolCallId: "call_a",
            inputTextDelta: '"Berlin"}',
          },
          ...completions,
          {
            type: "tool-output-available",
            toolCallId: "call_a",
            output: { temp: 20 },
          },
          {
            type: "tool-output-available",
            toolCallId: "call_b",
            output: { time: "12:00" },
          },
        ]);

        expect(chunks.filter((c) => c.type === "part-start")).toMatchObject([
          {
            part: {
              type: "tool-call",
              toolCallId: "call_a",
              toolName: "weather",
            },
          },
          {
            part: { type: "tool-call", toolCallId: "call_b", toolName: "time" },
          },
        ]);
        expect(
          chunks
            .filter((c) => c.type === "result")
            .map(({ path, result }) => ({ path, result })),
        ).toEqual([
          { path: [0], result: { temp: 20 } },
          { path: [1], result: { time: "12:00" } },
        ]);
        const argsByPath = new Map<string, string>();
        for (const c of chunks) {
          if (c.type !== "text-delta") continue;
          const key = JSON.stringify(c.path);
          argsByPath.set(key, (argsByPath.get(key) ?? "") + c.textDelta);
        }
        expect(argsByPath).toEqual(
          new Map([
            ["[0]", '{"city":"Berlin"}'],
            ["[1]", '{"zone":"CET"}'],
          ]),
        );
      },
    );

    it("drops a tool-input-delta arriving after the input settled instead of erroring", async () => {
      const events = [
        JSON.stringify({ type: "start", messageId: "msg_123" }),
        JSON.stringify({
          type: "tool-input-start",
          toolCallId: "call_abc",
          toolName: "weather",
        }),
        JSON.stringify({
          type: "tool-input-delta",
          toolCallId: "call_abc",
          inputTextDelta: '{"city":"Berlin"}',
        }),
        JSON.stringify({
          type: "tool-input-available",
          toolCallId: "call_abc",
          toolName: "weather",
          input: { city: "Berlin" },
        }),
        JSON.stringify({
          type: "tool-input-delta",
          toolCallId: "call_abc",
          inputTextDelta: '{"late":true}',
        }),
        JSON.stringify({
          type: "tool-output-available",
          toolCallId: "call_abc",
          output: { temp: 20 },
        }),
        JSON.stringify({
          type: "tool-input-delta",
          toolCallId: "call_abc",
          inputTextDelta: '{"later":true}',
        }),
        "[DONE]",
      ];

      const chunks = await collectChunks(
        createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
      );

      const argsText = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta",
        )
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('{"city":"Berlin"}');

      const result = chunks.find(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(result?.result).toEqual({ temp: 20 });
    });

    it("opens a nameless call for a tool-output whose id this decoder never saw", async () => {
      const events = [
        JSON.stringify({ type: "start", messageId: "msg_123" }),
        JSON.stringify({
          type: "tool-output-available",
          toolCallId: "call_from_previous_response",
          output: { temp: 20 },
        }),
        JSON.stringify({ type: "text-start", id: "text_1" }),
        JSON.stringify({ type: "text-delta", id: "text_1", delta: "Hello" }),
        JSON.stringify({ type: "text-end" }),
        "[DONE]",
      ];

      const chunks = await collectChunks(
        createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
      );

      expect(chunks).toContainEqual({
        type: "part-start",
        path: [],
        part: {
          type: "tool-call",
          toolCallId: "call_from_previous_response",
          toolName: "",
        },
      });
      expect(chunks).toContainEqual(
        expect.objectContaining({ type: "result", result: { temp: 20 } }),
      );
      const text = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta" && c.path[0] === 1,
        )
        .map((c) => c.textDelta)
        .join("");
      expect(text).toBe("Hello");
    });

    it("tolerates a duplicated tool-input-available for a settled tool call", async () => {
      const events = [
        JSON.stringify({ type: "start", messageId: "msg_123" }),
        JSON.stringify({
          type: "tool-input-available",
          toolCallId: "call_abc",
          toolName: "weather",
          input: { city: "Berlin" },
        }),
        JSON.stringify({
          type: "tool-input-available",
          toolCallId: "call_abc",
          toolName: "weather",
          input: { city: "Berlin" },
        }),
        JSON.stringify({
          type: "tool-output-available",
          toolCallId: "call_abc",
          output: { temp: 20 },
        }),
        "[DONE]",
      ];

      const chunks = await collectChunks(
        createUIMessageStream(events).pipeThrough(new UIMessageStreamDecoder()),
      );

      const argsText = chunks
        .filter(
          (c): c is AssistantStreamChunk & { type: "text-delta" } =>
            c.type === "text-delta",
        )
        .map((c) => c.textDelta)
        .join("");
      expect(argsText).toBe('{"city":"Berlin"}');

      const results = chunks.filter(
        (c): c is AssistantStreamChunk & { type: "result" } =>
          c.type === "result",
      );
      expect(results).toHaveLength(1);
      expect(results[0]?.result).toEqual({ temp: 20 });
    });

    it("interleaves a streamed tool call with text like a real run", async () => {
      const chunks = await decodeFrames([
        messageStart,
        { type: "start-step" },
        inputStart,
        inputDelta('{"city":"Berlin"}'),
        input,
        output(20),
        { type: "start-step" },
        { type: "text-start", id: "text_1" },
        { type: "text-delta", id: "text_1", delta: "It is 20 degrees." },
        { type: "text-end" },
        messageFinish,
      ]);
      expect(chunks.filter((c) => c.type === "part-start")).toMatchObject([
        { part: { type: "tool-call", toolCallId: "call_abc" } },
        { part: { type: "text" } },
      ]);
      expect(
        chunks.filter((c) => c.type === "text-delta" || c.type === "result"),
      ).toEqual([
        { type: "text-delta", path: [0], textDelta: '{"city":"Berlin"}' },
        { type: "result", path: [0], result: { temp: 20 }, isError: false },
        { type: "text-delta", path: [1], textDelta: "It is 20 degrees." },
      ]);
    });
  });
});

describe("UIMessageStreamDecoder server abort", () => {
  it.each([
    {
      terminal: [{ type: "abort" }],
      status: { type: "incomplete", reason: "other" },
    },
    {
      terminal: [
        { type: "abort", reason: "Server stopped run" },
        { type: "text-start", id: "fallback" },
        { type: "text-delta", id: "fallback", delta: ". Recovered answer" },
        { type: "text-end", id: "fallback" },
        { type: "finish", finishReason: "stop" },
      ],
      status: { type: "complete", reason: "stop" },
      texts: ["An unfinished answer", ". Recovered answer"],
    },
    {
      terminal: [{ type: "finish", finishReason: "stop" }],
      status: { type: "complete", reason: "stop" },
    },
  ])(
    "preserves partial text with $terminal and reports $status",
    async ({ terminal, status, texts = ["An unfinished answer"] }) => {
      const messages = await collectChunks(
        createUIMessageStream([
          ...[
            { type: "start", messageId: "answer" },
            { type: "text-start", id: "text" },
            { type: "text-delta", id: "text", delta: "An unfinished answer" },
            ...terminal,
          ].map((frame) => JSON.stringify(frame)),
          "[DONE]",
        ])
          .pipeThrough(new UIMessageStreamDecoder())
          .pipeThrough(new AssistantMessageAccumulator()),
      );
      expect(messages.at(-1)?.content).toEqual(
        texts.map((text) => expect.objectContaining({ type: "text", text })),
      );
      expect(messages.at(-1)?.status).toEqual(status);
    },
  );

  it.each([false, true])(
    "discards aborted tool input and allows an explicit retry (retry: %s)",
    async (retry) => {
      const execute = vi.fn(async () => "frontend result");
      const onData = vi.fn();
      const chunks = await collectChunks(
        createUIMessageStream([
          ...[
            {
              type: "tool-input-start",
              toolCallId: "call",
              toolName: "lookup",
            },
            {
              type: "tool-input-delta",
              toolCallId: "call",
              inputTextDelta: "{}",
            },
            { type: "abort" },
            ...(retry
              ? [
                  {
                    type: "tool-input-available",
                    toolCallId: "call",
                    toolName: "lookup",
                    input: { retry: true },
                  },
                  { type: "data-retry", data: "recovered" },
                ]
              : []),
          ].map((frame) => JSON.stringify(frame)),
          "[DONE]",
        ])
          .pipeThrough(new UIMessageStreamDecoder({ onData }))
          .pipeThrough(
            toolResultStream(
              {
                lookup: {
                  parameters: { type: "object", properties: {} },
                  execute,
                },
              },
              new AbortController().signal,
              async () => undefined,
            ),
          ),
      );
      if (retry) {
        expect(execute).toHaveBeenCalledExactlyOnceWith(
          { retry: true },
          expect.anything(),
        );
        expect(onData).toHaveBeenCalledExactlyOnceWith({
          type: "data-retry",
          name: "retry",
          data: "recovered",
        });
      } else {
        expect(execute).not.toHaveBeenCalled();
        expect(onData).not.toHaveBeenCalled();
      }
      expect(chunks).toContainEqual({
        type: "message-finish",
        path: [],
        finishReason: "other",
        usage: { inputTokens: 0, outputTokens: 0 },
      });
      expect(chunks.some((chunk) => chunk.type === "part-start")).toBe(retry);
    },
  );
});

describe("UIMessageStreamDecoder unfinished step", () => {
  // AI SDK 7 `streamText` behind `createUIMessageStream` ends the response
  // with one of these frames when its `toolApproval` policy throws on the
  // input of a call: there is no approval request and no `finish-step`.
  it.each([
    { type: "error", errorText: "An error occurred." },
    { type: "abort" },
  ])("leaves a call unrun when its step ends in $type", async (terminal) => {
    const execute = vi.fn(async () => "frontend result");
    const chunks = await collectChunks(
      createUIMessageStream([
        ...[
          { type: "start", messageId: "answer" },
          { type: "start-step" },
          {
            type: "tool-input-available",
            toolCallId: "call_1",
            toolName: "transfer",
            input: { to: "someone", amount: "4200.00" },
          },
          terminal,
        ].map((frame) => JSON.stringify(frame)),
        "[DONE]",
      ])
        .pipeThrough(new UIMessageStreamDecoder())
        .pipeThrough(
          toolResultStream(
            {
              transfer: {
                parameters: { type: "object", properties: {} },
                execute,
              },
            },
            new AbortController().signal,
            async () => undefined,
          ),
        ),
    );

    expect(chunks.filter((c) => c.type === "part-start")).toMatchObject([
      {
        part: { type: "tool-call", toolCallId: "call_1", toolName: "transfer" },
      },
    ]);
    expect(textDeltas(chunks).join("")).toBe(
      '{"to":"someone","amount":"4200.00"}',
    );
    expect(execute).not.toHaveBeenCalled();
    expect(chunks.some((chunk) => chunk.type === "result")).toBe(false);
  });
});

describe("UIMessageStreamDecoder tool approvals", () => {
  const toolCallOf = (messages: readonly AssistantMessage[]) =>
    messages.at(-1)!.parts.find((part) => part.type === "tool-call");

  // Recorded from AI SDK 7 `streamText` with a `needsApproval` tool and
  // `experimental_toolApprovalSecret`, through `toUIMessageStreamResponse()`.
  const approvalRequestFrames = [
    { type: "start" },
    { type: "start-step" },
    {
      type: "tool-input-available",
      toolCallId: "call_1",
      toolName: "delete_file",
      input: { path: "/tmp/a.txt" },
    },
    {
      type: "tool-approval-request",
      approvalId: "aitxt-1w6vi0Fered1RmYgbJWDbhzJ",
      toolCallId: "call_1",
      signature: "7k2qAL3WgfPT0H4tuB9QTC8NAl-fp6siXIU6YqFc0tM",
    },
    { type: "finish-step" },
    { type: "finish", finishReason: "tool-calls" },
  ];

  it("puts an approval request on its tool call and pauses for it", async () => {
    const messages = await decodeMessages(approvalRequestFrames);

    expect(toolCallOf(messages)).toMatchObject({
      toolCallId: "call_1",
      toolName: "delete_file",
      args: { path: "/tmp/a.txt" },
      approval: {
        id: "aitxt-1w6vi0Fered1RmYgbJWDbhzJ",
        signature: "7k2qAL3WgfPT0H4tuB9QTC8NAl-fp6siXIU6YqFc0tM",
      },
    });
    expect(toolCallOf(messages)).not.toHaveProperty("result");
    expect(messages.at(-1)!.status).toEqual({
      type: "requires-action",
      reason: "tool-calls",
    });
  });

  it("keeps the request fields of an approval verbatim", async () => {
    const messages = await decodeMessages([
      ...approvalRequestFrames.slice(0, 3),
      {
        type: "tool-approval-request",
        approvalId: "approval-1",
        toolCallId: "call_1",
        reason: "Deletes a file",
        approvalDescriptor: { kind: "destructive" },
        inputSchemaInput: { path: "a.txt" },
        isAutomatic: false,
        signature: "sig",
      },
      { type: "finish", finishReason: "tool-calls" },
    ]);

    expect(toolCallOf(messages)?.approval).toEqual({
      id: "approval-1",
      prompt: "Deletes a file",
      requestReason: "Deletes a file",
      descriptor: { kind: "destructive" },
      inputSchemaInput: { path: "a.txt" },
      isAutomatic: false,
      signature: "sig",
    });
  });

  it("settles a call the server denied on its own", async () => {
    const messages = await decodeMessages([
      ...approvalRequestFrames.slice(0, 3),
      {
        type: "tool-approval-request",
        approvalId: "approval-1",
        toolCallId: "call_1",
        isAutomatic: true,
      },
      {
        type: "tool-approval-response",
        approvalId: "approval-1",
        approved: false,
        reason: "Blocked by policy",
      },
      { type: "tool-output-denied", toolCallId: "call_1" },
      { type: "finish-step" },
      { type: "start-step" },
      { type: "text-start", id: "text" },
      { type: "text-delta", id: "text", delta: "I could not delete it." },
      { type: "text-end", id: "text" },
      { type: "finish", finishReason: "stop" },
    ]);

    expect(toolCallOf(messages)).toMatchObject({
      approval: {
        id: "approval-1",
        isAutomatic: true,
        approved: false,
        reason: "Blocked by policy",
      },
      result: { error: "Blocked by policy" },
      isError: true,
    });
    expect(messages.at(-1)!.status).toEqual({
      type: "complete",
      reason: "stop",
    });
  });

  it("routes out-of-order decisions to the calls that requested them", async () => {
    const calls = Array.from({ length: 16 }, (_, index) => ({
      toolCallId: `approval-call-${index}`,
      approvalId: `approval-${index}`,
      approved: index % 2 === 0,
      reason: `Decision ${index}`,
    }));
    const messages = await decodeMessages([
      { type: "start" },
      ...calls.flatMap(({ toolCallId, approvalId }) => [
        {
          type: "tool-input-available",
          toolCallId,
          toolName: "lookup",
          input: {},
        },
        { type: "tool-approval-request", toolCallId, approvalId },
      ]),
      ...calls.toReversed().map(({ approvalId, approved, reason }) => ({
        type: "tool-approval-response",
        approvalId,
        approved,
        reason,
      })),
      { type: "finish", finishReason: "tool-calls" },
    ]);

    expect(messages.at(-1)!.parts).toEqual(
      calls.map(({ toolCallId, approvalId, approved, reason }) =>
        expect.objectContaining({
          toolCallId,
          approval: { id: approvalId, approved, reason },
        }),
      ),
    );
  });

  it("ignores replaced approval ids and uses the latest request metadata", async () => {
    const messages = await decodeMessages([
      ...approvalRequestFrames.slice(0, 4),
      {
        type: "tool-approval-request",
        toolCallId: "call_1",
        approvalId: "replacement",
        signature: "old",
      },
      {
        type: "tool-approval-request",
        toolCallId: "call_1",
        approvalId: "replacement",
        signature: "new",
        reason: "Confirm the new path",
      },
      {
        type: "tool-approval-response",
        approvalId: "replacement",
        approved: false,
        reason: "Keep the file",
      },
      {
        type: "tool-approval-response",
        approvalId: "aitxt-1w6vi0Fered1RmYgbJWDbhzJ",
        approved: true,
        reason: "Stale decision",
      },
      { type: "tool-output-denied", toolCallId: "call_1" },
      { type: "finish", finishReason: "stop" },
    ]);

    expect(toolCallOf(messages)).toMatchObject({
      approval: {
        id: "replacement",
        signature: "new",
        prompt: "Confirm the new path",
        requestReason: "Confirm the new path",
        approved: false,
        reason: "Keep the file",
      },
      result: { error: "Keep the file" },
      isError: true,
    });
  });

  it("ignores unknown approval ids and requests for unknown calls", async () => {
    const messages = await decodeMessages([
      ...approvalRequestFrames.slice(0, 4),
      { type: "tool-approval-response", approvalId: "unknown", approved: true },
      {
        type: "tool-approval-request",
        toolCallId: "missing",
        approvalId: "aitxt-1w6vi0Fered1RmYgbJWDbhzJ",
      },
      {
        type: "tool-approval-response",
        approvalId: "aitxt-1w6vi0Fered1RmYgbJWDbhzJ",
        approved: false,
        reason: "Keep it",
      },
      {
        type: "tool-approval-response",
        approvalId: "unknown",
        approved: true,
        reason: "Unrelated",
      },
      { type: "finish", finishReason: "tool-calls" },
    ]);

    expect(messages.at(-1)!.parts).toEqual([
      expect.objectContaining({
        toolCallId: "call_1",
        approval: {
          id: "aitxt-1w6vi0Fered1RmYgbJWDbhzJ",
          signature: "7k2qAL3WgfPT0H4tuB9QTC8NAl-fp6siXIU6YqFc0tM",
          approved: false,
          reason: "Keep it",
        },
      }),
    ]);
  });

  it("keeps first-request priority for reused ids and reroutes after replacement", async () => {
    const messages = await decodeMessages([
      ...approvalRequestFrames.slice(0, 3),
      {
        type: "tool-input-available",
        toolCallId: "call_2",
        toolName: "lookup",
        input: {},
      },
      {
        type: "tool-approval-request",
        toolCallId: "call_2",
        approvalId: "shared",
      },
      {
        type: "tool-approval-request",
        toolCallId: "call_1",
        approvalId: "shared",
      },
      {
        type: "tool-approval-request",
        toolCallId: "call_1",
        approvalId: "separate",
      },
      {
        type: "tool-approval-request",
        toolCallId: "call_1",
        approvalId: "shared",
      },
      {
        type: "tool-approval-response",
        approvalId: "shared",
        approved: false,
        reason: "First request",
      },
      {
        type: "tool-approval-request",
        toolCallId: "call_2",
        approvalId: "replacement",
      },
      { type: "tool-approval-response", approvalId: "shared", approved: true },
      {
        type: "tool-approval-request",
        toolCallId: "call_2",
        approvalId: "shared",
        signature: "updated",
      },
      {
        type: "tool-approval-response",
        approvalId: "shared",
        approved: false,
        reason: "Original priority",
      },
      { type: "tool-approval-response", approvalId: "shared", approved: true },
      { type: "finish", finishReason: "tool-calls" },
    ]);

    expect(
      messages.some((message) =>
        message.parts.some(
          (part) =>
            part.type === "tool-call" &&
            part.toolCallId === "call_2" &&
            part.approval?.reason === "First request",
        ),
      ),
    ).toBe(true);
    expect(messages.at(-1)!.parts).toEqual([
      expect.objectContaining({
        toolCallId: "call_1",
        approval: { id: "shared", approved: true },
      }),
      expect.objectContaining({
        toolCallId: "call_2",
        approval: {
          id: "shared",
          signature: "updated",
          approved: true,
          reason: "Original priority",
        },
      }),
    ]);
  });

  it("drops approval chunks without their ids", async () => {
    const messages = await decodeMessages([
      ...approvalRequestFrames.slice(0, 3),
      { type: "tool-approval-request", toolCallId: "call_1" },
      { type: "tool-approval-request", approvalId: "approval-1" },
      { type: "tool-approval-response", approvalId: "approval-1" },
      { type: "tool-approval-response", approved: false },
      { type: "tool-output-denied" },
      { type: "finish", finishReason: "tool-calls" },
    ]);

    expect(toolCallOf(messages)).not.toHaveProperty("approval");
    expect(toolCallOf(messages)).not.toHaveProperty("result");
  });

  it.each([
    {
      output: { type: "tool-output-available", output: { deleted: true } },
      result: { deleted: true },
      isError: false,
    },
    {
      output: { type: "tool-output-error", errorText: "An error occurred." },
      result: "An error occurred.",
      isError: true,
    },
  ])(
    "carries a $output.type for a call an earlier response opened",
    async ({ output, result, isError }) => {
      // Recorded continuation after the client approved `call_1`.
      const messages = await decodeMessages([
        { type: "start" },
        { ...output, toolCallId: "call_1" },
        { type: "start-step" },
        { type: "text-start", id: "t" },
        { type: "text-delta", id: "t", delta: "ok" },
        { type: "text-end", id: "t" },
        { type: "finish-step" },
        { type: "finish", finishReason: "stop" },
      ]);

      expect(messages.at(-1)!.parts).toEqual([
        expect.objectContaining({
          type: "tool-call",
          toolCallId: "call_1",
          result,
          isError,
        }),
        expect.objectContaining({ type: "text", text: "ok" }),
      ]);
    },
  );

  it("drops missing output without opening or settling a call", async () => {
    const messages = await decodeMessages([
      { type: "start" },
      { type: "tool-output-available", toolCallId: "missing" },
      {
        type: "tool-input-available",
        toolCallId: "known",
        toolName: "lookup",
        input: {},
      },
      { type: "tool-output-available", toolCallId: "known" },
      { type: "tool-output-available", toolCallId: "known", output: null },
      { type: "tool-output-available", toolCallId: "earlier", output: null },
      { type: "finish", finishReason: "stop" },
    ]);

    expect(messages.at(-1)!.parts).toEqual([
      expect.objectContaining({
        toolCallId: "known",
        toolName: "lookup",
        result: null,
      }),
      expect.objectContaining({ toolCallId: "earlier", result: null }),
    ]);
  });

  it("ignores approval chunks for a call an earlier response opened", async () => {
    // Recorded continuation after the client denied `call_1`.
    const messages = await decodeMessages([
      { type: "start" },
      { type: "tool-output-denied", toolCallId: "call_1" },
      {
        type: "tool-approval-request",
        approvalId: "approval-2",
        toolCallId: "call_1",
      },
      { type: "start-step" },
      { type: "text-start", id: "t" },
      { type: "text-delta", id: "t", delta: "ok" },
      { type: "text-end", id: "t" },
      { type: "finish-step" },
      { type: "finish", finishReason: "stop" },
    ]);

    expect(messages.at(-1)!.parts).toEqual([
      expect.objectContaining({ type: "text", text: "ok" }),
    ]);
  });
});

describe("UIMessageStreamDecoder reset-step", () => {
  const usage = { inputTokens: 10, outputTokens: 5 };

  const decodeLastMessage = async (events: readonly object[]) =>
    (await decodeMessages(events)).at(-1)!;

  const weatherInput = [
    { type: "start", messageId: "msg_1" },
    { type: "tool-input-start", toolCallId: "w1", toolName: "weather" },
    {
      type: "tool-input-delta",
      toolCallId: "w1",
      inputTextDelta: '{"city":"NYC"}',
    },
    {
      type: "tool-input-available",
      toolCallId: "w1",
      input: { city: "NYC" },
    },
  ];

  const toolCallPartStarts = (chunks: AssistantStreamChunk[]) =>
    chunks.filter(
      (c): c is AssistantStreamChunk & { type: "part-start" } =>
        c.type === "part-start" && c.part.type === "tool-call",
    );

  it("truncates the current step's open text part and emits a step-reset chunk", async () => {
    const chunks = await decodeFrames([
      { type: "start", messageId: "msg_123" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "FAILED" },
      { type: "reset-step" },
      { type: "text-start", id: "t2" },
      { type: "text-delta", id: "t2", delta: "OK" },
      { type: "text-end", id: "t2" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(chunks.some((c) => c.type === "step-reset")).toBe(true);

    const partFinishes = chunks.filter((c) => c.type === "part-finish");
    expect(partFinishes).toHaveLength(1);

    const resetIndex = chunks.findIndex((c) => c.type === "step-reset");
    expect(chunks.findIndex((c) => c.type === "part-finish")).toBeGreaterThan(
      resetIndex,
    );
  });

  it("discards only the current step's calls and accepts a same-id retry", async () => {
    const chunks = await decodeFrames([
      { type: "start", messageId: "msg_123" },
      {
        type: "tool-call-start",
        id: "tc_1",
        toolCallId: "call_1",
        toolName: "weather",
      },
      { type: "tool-call-delta", argsText: '{"city":"NYC"}' },
      { type: "tool-call-end" },
      {
        type: "finish-step",
        finishReason: "tool-calls",
        usage,
        isContinued: false,
      },
      { type: "start-step", messageId: "step_2" },
      {
        type: "tool-call-start",
        id: "tc_2",
        toolCallId: "call_2",
        toolName: "danger",
      },
      { type: "tool-call-delta", argsText: '{"x":1}' },
      { type: "tool-call-end" },
      { type: "reset-step" },
      { type: "tool-result", toolCallId: "call_1", result: { temp: 72 } },
      { type: "tool-result", toolCallId: "call_2", result: { stale: true } },
      {
        type: "tool-call-start",
        id: "tc_3",
        toolCallId: "call_2",
        toolName: "danger",
      },
      { type: "tool-call-delta", argsText: '{"retry":true}' },
      { type: "tool-call-end" },
      { type: "tool-result", toolCallId: "call_2", result: { ok: true } },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(chunks.some((c) => c.type === "step-reset")).toBe(true);

    expect(resultPayloads(chunks)).toEqual([{ temp: 72 }, { ok: true }]);
  });

  it("drops a late output for a discarded call instead of reopening it", async () => {
    const chunks = await decodeFrames([
      ...weatherInput,
      { type: "tool-output-available", toolCallId: "w1", output: { temp: 72 } },
      {
        type: "finish-step",
        finishReason: "tool-calls",
        usage,
        isContinued: false,
      },
      { type: "start-step" },
      { type: "tool-input-start", toolCallId: "w2", toolName: "danger" },
      { type: "reset-step" },
      {
        type: "tool-output-available",
        toolCallId: "w2",
        output: { boom: true },
      },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(toolCallPartStarts(chunks)).toHaveLength(1);
    expect(resultPayloads(chunks)).toEqual([{ temp: 72 }]);
  });

  it("accepts a same-id retry's fresh input after a reset", async () => {
    const chunks = await decodeFrames([
      ...weatherInput,
      {
        type: "tool-output-available",
        toolCallId: "w1",
        output: { stale: true },
      },
      { type: "reset-step" },
      { type: "tool-input-start", toolCallId: "w1", toolName: "weather" },
      { type: "tool-output-available", toolCallId: "w1", output: "late" },
      {
        type: "tool-input-available",
        toolCallId: "w1",
        input: { retry: true },
      },
      { type: "tool-output-available", toolCallId: "w1", output: { ok: true } },
      { type: "finish", finishReason: "stop", usage },
    ]);

    const toolStarts = toolCallPartStarts(chunks);
    expect(toolStarts).toHaveLength(2);
    expect(textDeltas(chunks.filter((c) => c.path[0] === 1)).join("")).toBe(
      '{"retry":true}',
    );
    expect(resultPayloads(chunks)).toEqual([{ stale: true }, { ok: true }]);
  });

  it("tolerates repeated and empty resets", async () => {
    const chunks = await decodeFrames([
      { type: "start", messageId: "msg_1" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "A" },
      { type: "reset-step" },
      { type: "reset-step" },
      { type: "text-start", id: "t2" },
      { type: "text-delta", id: "t2", delta: "B" },
      { type: "reset-step" },
      { type: "text-start", id: "t3" },
      { type: "text-delta", id: "t3", delta: "OK" },
      { type: "text-end", id: "t3" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(chunks.filter((c) => c.type === "step-reset")).toHaveLength(3);
    expect(chunks.filter((c) => c.type === "part-finish")).toHaveLength(1);
    expect(chunks.some((c) => c.type === "message-finish")).toBe(true);
  });

  it("reopens a discarded id on a late input-completing frame, matching the SDK's create-on-miss handling", async () => {
    const chunks = await decodeFrames([
      ...weatherInput,
      { type: "reset-step" },
      {
        type: "tool-input-delta",
        toolCallId: "w1",
        inputTextDelta: '{"late":',
      },
      {
        type: "tool-input-available",
        toolCallId: "w1",
        input: { retry: true },
      },
      { type: "tool-output-available", toolCallId: "w1", output: { ok: true } },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(toolCallPartStarts(chunks)).toHaveLength(2);
    expect(textDeltas(chunks.filter((c) => c.path[0] === 1)).join("")).toBe(
      '{"retry":true}',
    );
    expect(resultPayloads(chunks)).toEqual([{ ok: true }]);
  });

  it("reopens a discarded id on a late tool-input-error frame", async () => {
    const chunks = await decodeFrames([
      ...weatherInput,
      { type: "reset-step" },
      {
        type: "tool-input-error",
        toolCallId: "w1",
        toolName: "weather",
        input: { retry: true },
        errorText: "boom",
      },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(toolCallPartStarts(chunks)).toHaveLength(2);
    expect(textDeltas(chunks.filter((c) => c.path[0] === 1)).join("")).toBe(
      '{"retry":true}',
    );
    expect(resultPayloads(chunks)).toEqual(["boom"]);
  });

  it("drops late approval and denial events for a discarded call without resurrecting it", async () => {
    const chunks = await decodeFrames([
      { type: "start", messageId: "msg_1" },
      {
        type: "tool-call-start",
        id: "tc_1",
        toolCallId: "call_1",
        toolName: "danger",
      },
      { type: "tool-call-delta", argsText: '{"x":1}' },
      { type: "tool-call-end" },
      { type: "reset-step" },
      {
        type: "tool-approval-request",
        toolCallId: "call_1",
        approvalId: "a1",
      },
      { type: "tool-approval-response", approvalId: "a1", approved: true },
      { type: "tool-output-denied", toolCallId: "call_1" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(chunks.some((c) => c.type === "step-reset")).toBe(true);
    expect(chunks.filter((c) => c.type === "tool-call-approval")).toHaveLength(
      0,
    );

    expect(resultPayloads(chunks)).toEqual([]);
    expect(chunks.some((c) => c.type === "message-finish")).toBe(true);
  });

  it.each(["text", "reasoning"])(
    "starts a fresh implicit %s part on retry",
    async (kind) => {
      const message = await decodeLastMessage([
        { type: "start", messageId: "msg_1" },
        { type: `${kind}-delta`, delta: "kept" },
        { type: "finish-step", usage },
        { type: "start-step" },
        { type: `${kind}-delta`, delta: "failed" },
        { type: "reset-step" },
        { type: `${kind}-delta`, delta: "retry" },
        { type: "finish", finishReason: "stop", usage },
      ]);
      expect(message.parts).toEqual([
        expect.objectContaining({ type: kind, text: "kept" }),
        expect.objectContaining({ type: kind, text: "retry" }),
      ]);
    },
  );

  it("reset removes the failed step's text and keeps only the retry", async () => {
    const message = await decodeLastMessage([
      { type: "start", messageId: "msg_1" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "FAILED" },
      { type: "reset-step" },
      { type: "text-start", id: "t2" },
      { type: "text-delta", id: "t2", delta: "OK" },
      { type: "text-end", id: "t2" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(message.parts).toEqual([
      expect.objectContaining({ type: "text", text: "OK" }),
    ]);
    expect(message.metadata.steps).toEqual([]);
  });

  it("reset preserves a completed earlier step and compacts the retry's index", async () => {
    const message = await decodeLastMessage([
      { type: "start", messageId: "msg_1" },
      { type: "start-step" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "STEP1" },
      { type: "text-end", id: "t1" },
      {
        type: "finish-step",
        finishReason: "stop",
        usage,
        isContinued: false,
      },
      { type: "start-step" },
      { type: "text-start", id: "t2" },
      { type: "text-delta", id: "t2", delta: "BAD" },
      { type: "reset-step" },
      { type: "text-start", id: "t3" },
      { type: "text-delta", id: "t3", delta: "STEP2" },
      { type: "text-end", id: "t3" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(message.parts).toEqual([
      expect.objectContaining({ type: "text", text: "STEP1" }),
      expect.objectContaining({ type: "text", text: "STEP2" }),
    ]);
  });

  it("repeated and empty resets keep only the last attempt's text", async () => {
    const message = await decodeLastMessage([
      { type: "start", messageId: "msg_1" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "A" },
      { type: "reset-step" },
      { type: "reset-step" },
      { type: "text-start", id: "t2" },
      { type: "text-delta", id: "t2", delta: "B" },
      { type: "reset-step" },
      { type: "text-start", id: "t3" },
      { type: "text-delta", id: "t3", delta: "OK" },
      { type: "text-end", id: "t3" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(message.parts).toEqual([
      expect.objectContaining({ type: "text", text: "OK" }),
    ]);
  });

  it("a reset before any content is a safe no-op", async () => {
    const message = await decodeLastMessage([
      { type: "start", messageId: "msg_1" },
      { type: "reset-step" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "OK" },
      { type: "text-end", id: "t1" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(message.parts).toEqual([
      expect.objectContaining({ type: "text", text: "OK" }),
    ]);
  });

  it("reset discards the current step's reasoning part", async () => {
    const message = await decodeLastMessage([
      { type: "start", messageId: "msg_1" },
      { type: "reasoning-start", id: "r1" },
      { type: "reasoning-delta", id: "r1", delta: "THINK-BAD" },
      { type: "reset-step" },
      { type: "reasoning-start", id: "r2" },
      { type: "reasoning-delta", id: "r2", delta: "THINK-OK" },
      { type: "reasoning-end", id: "r2" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(message.parts).toEqual([
      expect.objectContaining({ type: "reasoning", text: "THINK-OK" }),
    ]);
  });

  it("reset removes a discarded tool call from the final message", async () => {
    const message = await decodeLastMessage([
      { type: "start", messageId: "msg_1" },
      {
        type: "tool-call-start",
        id: "tc",
        toolCallId: "c1",
        toolName: "danger",
      },
      { type: "tool-call-delta", argsText: '{"x":1}' },
      { type: "tool-call-end" },
      { type: "reset-step" },
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "OK" },
      { type: "text-end", id: "t1" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(message.parts).toEqual([
      expect.objectContaining({ type: "text", text: "OK" }),
    ]);
  });

  it("a discarded tool call emits no part-finish", async () => {
    const chunks = await decodeFrames([
      { type: "start", messageId: "msg_1" },
      {
        type: "tool-call-start",
        id: "tc",
        toolCallId: "c1",
        toolName: "danger",
      },
      { type: "tool-call-delta", argsText: '{"x":1}' },
      { type: "tool-call-end" },
      { type: "reset-step" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(chunks.filter((c) => c.type === "part-finish")).toEqual([]);
    expect(
      chunks.filter((c) => c.type === "tool-call-args-text-finish"),
    ).toHaveLength(1);
    expect(textDeltas(chunks)).toEqual(['{"x":1}']);
  });

  it("reset during streamed tool arguments emits no synthetic events", async () => {
    const chunks = await decodeFrames([
      { type: "start", messageId: "msg_1" },
      {
        type: "tool-call-start",
        id: "tc",
        toolCallId: "c1",
        toolName: "danger",
      },
      { type: "tool-call-delta", argsText: '{"x":' },
      { type: "reset-step" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(
      chunks.filter((c) => c.type === "tool-call-args-text-finish"),
    ).toEqual([]);
    expect(chunks.filter((c) => c.type === "part-finish")).toEqual([]);
    expect(textDeltas(chunks)).toEqual(['{"x":']);
  });

  it("keeps an earlier step's call when a later step resets and its result arrives late", async () => {
    const chunks = await decodeFrames([
      { type: "start", messageId: "msg_1" },
      { type: "start-step" },
      { type: "tool-input-start", toolCallId: "c1", toolName: "weather" },
      {
        type: "tool-input-available",
        toolCallId: "c1",
        input: { city: "NYC" },
      },
      {
        type: "finish-step",
        finishReason: "tool-calls",
        usage,
        isContinued: false,
      },
      { type: "start-step" },
      { type: "reset-step" },
      { type: "tool-output-available", toolCallId: "c1", output: { temp: 72 } },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(toolCallPartStarts(chunks)).toHaveLength(1);

    expect(resultPayloads(chunks)).toEqual([{ temp: 72 }]);
  });

  it("settles an earlier step's call when a preliminary output arrives in a step that resets", async () => {
    const messages = await decodeMessages([
      { type: "start", messageId: "msg_1" },
      { type: "start-step" },
      { type: "tool-input-start", toolCallId: "c1", toolName: "weather" },
      {
        type: "tool-input-available",
        toolCallId: "c1",
        input: { city: "NYC" },
      },
      {
        type: "finish-step",
        finishReason: "tool-calls",
        usage,
        isContinued: false,
      },
      { type: "start-step" },
      {
        type: "tool-output-available",
        toolCallId: "c1",
        output: { partial: true },
        preliminary: true,
      },
      { type: "reset-step" },
      { type: "tool-output-available", toolCallId: "c1", output: { temp: 72 } },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(messages.map((message) => message.parts[0])).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "c1",
        result: { partial: true },
        isPreliminary: true,
      }),
    );
    const toolCall = messages
      .at(-1)!
      .parts.find((part) => part.type === "tool-call");
    expect(toolCall).toMatchObject({ toolCallId: "c1", result: { temp: 72 } });
    expect(toolCall).not.toHaveProperty("isPreliminary");
  });

  it.each([
    { kind: "text", id: "t1", closed: false, initial: "FAILED" },
    { kind: "text", id: "t1", closed: true, initial: "BAD" },
    { kind: "reasoning", id: "r1", closed: false, initial: "THINK-BAD" },
    { kind: "reasoning", id: "r1", closed: true, initial: "THINK-BAD" },
  ])(
    "drops late $kind deltas after reset but keeps unknown ids (closed: $closed)",
    async ({ kind, id, closed, initial }) => {
      const late = kind === "text" ? "LATE" : "THINK-LATE";
      const fallback = kind === "text" ? "FALLBACK" : "THINK-FALLBACK";
      const message = await decodeLastMessage([
        { type: "start", messageId: "msg_1" },
        { type: `${kind}-start`, id },
        { type: `${kind}-delta`, id, delta: initial },
        ...(closed ? [{ type: `${kind}-end`, id }] : []),
        { type: "reset-step" },
        { type: `${kind}-delta`, id, delta: late },
        { type: `${kind}-delta`, id: "unknown", delta: fallback },
        { type: "finish", finishReason: "stop", usage },
      ]);
      expect(message.parts).toEqual([
        expect.objectContaining({ type: kind, text: fallback }),
      ]);
    },
  );

  it("drops a pending tool input from an earlier step instead of flushing it as a call", async () => {
    const message = await decodeLastMessage([
      { type: "start", messageId: "msg_1" },
      { type: "start-step" },
      { type: "tool-input-start", toolCallId: "c1", toolName: "weather" },
      {
        type: "tool-input-delta",
        toolCallId: "c1",
        inputTextDelta: '{"city":',
      },
      {
        type: "finish-step",
        finishReason: "tool-calls",
        usage,
        isContinued: false,
      },
      { type: "start-step" },
      { type: "reset-step" },
      { type: "finish", finishReason: "stop", usage },
    ]);

    expect(message.parts).toEqual([]);
  });

  it.each([
    {
      name: "explicit",
      start: { messageId: "msg_1" },
      step: { messageId: "msg_1" },
    },
    { name: "inherited", start: { messageId: "msg_1" }, step: {} },
    { name: "generated", start: {}, step: {} },
  ])(
    "opens a same-id retry after a reset ($name message id)",
    async ({ start, step }) => {
      const message = await decodeLastMessage([
        { type: "start", ...start },
        { type: "tool-input-start", toolCallId: "c1", toolName: "weather" },
        {
          type: "tool-input-available",
          toolCallId: "c1",
          input: { city: "NYC" },
        },
        { type: "start-step", ...step },
        { type: "reset-step" },
        { type: "tool-input-start", toolCallId: "c1", toolName: "weather" },
        {
          type: "tool-input-available",
          toolCallId: "c1",
          input: { retry: true },
        },
        {
          type: "tool-output-available",
          toolCallId: "c1",
          output: { ok: true },
        },
        { type: "finish", finishReason: "stop", usage },
      ]);

      expect(message.parts).toMatchObject([
        {
          type: "tool-call",
          toolCallId: "c1",
          toolName: "weather",
          args: { retry: true },
          result: { ok: true },
        },
      ]);
    },
  );
});
