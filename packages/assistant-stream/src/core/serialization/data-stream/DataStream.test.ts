import { afterEach, describe, expect, it, vi } from "vitest";
import { DataStreamDecoder, DataStreamEncoder } from "./DataStream";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import { createAssistantStreamController } from "../../modules/assistant-stream";
import { toolResultStream } from "../../tool/toolResultStream";
import { AssistantMessageAccumulator } from "../../accumulators/assistant-message-accumulator";
import { NO_RESULT } from "../../tool/ToolResponse";
import type { AssistantMessage } from "../../utils/types";

const roundTripLastMessage = async (
  chunks: AssistantStreamChunk[],
): Promise<AssistantMessage> => {
  const source = new ReadableStream<AssistantStreamChunk>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  let last: AssistantMessage | undefined;
  await source
    .pipeThrough(new DataStreamEncoder())
    .pipeThrough(new DataStreamDecoder())
    .pipeThrough(new AssistantMessageAccumulator())
    .pipeTo(
      new WritableStream({
        write(message) {
          last = message;
        },
      }),
    );
  return last!;
};

const roundTripFirstPart = async <T>(
  chunks: AssistantStreamChunk[],
): Promise<T> => (await roundTripLastMessage(chunks)).parts[0] as T;

const decodeLines = async (
  lines: string[],
  options?: { strict?: boolean; maxLineLength?: number },
) => {
  const bytes = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      for (const line of lines) controller.enqueue(encoder.encode(line + "\n"));
      controller.close();
    },
  });
  const chunks: AssistantStreamChunk[] = [];
  await bytes.pipeThrough(new DataStreamDecoder(options)).pipeTo(
    new WritableStream({
      write(chunk) {
        chunks.push(chunk);
      },
    }),
  );
  return chunks;
};

describe("DataStreamEncoder part order", () => {
  it("keeps synchronous text and non-text appends in order", async () => {
    const [stream, controller] = createAssistantStreamController();
    controller.appendText("Hello ");
    controller.appendText("world");
    controller.appendFile({
      type: "file",
      mimeType: "text/plain",
      data: "Zg==",
    } as never);
    controller.appendText("Bye");
    controller.close();

    let last: AssistantMessage | undefined;
    await stream
      .pipeThrough(new DataStreamEncoder())
      .pipeThrough(new DataStreamDecoder())
      .pipeThrough(new AssistantMessageAccumulator())
      .pipeTo(
        new WritableStream({
          write(message) {
            last = message;
          },
        }),
      );

    expect(
      last!.parts.map((part) =>
        part.type === "text" ? `text:${part.text}` : part.type,
      ),
    ).toEqual(["text:Hello world", "file", "text:Bye"]);
  });
});

describe("DataStreamDecoder line limits", () => {
  it("forwards a custom line limit to the protocol decoder", async () => {
    await expect(
      decodeLines(['0:"hello"'], { maxLineLength: 4 }),
    ).rejects.toThrow("Stream line exceeds maxLineLength");
  });
});

const encodeChunks = async (chunks: AssistantStreamChunk[]) => {
  const input = new ReadableStream<AssistantStreamChunk>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  const output: string[] = [];
  await input
    .pipeThrough(new DataStreamEncoder())
    .pipeThrough(new TextDecoderStream())
    .pipeTo(
      new WritableStream({
        write(chunk) {
          output.push(chunk);
        },
      }),
    );
  return output.join("").trimEnd().split("\n");
};

describe("step-reset on the data stream", () => {
  it("encodes the reset as a data-compatible marker", async () => {
    const lines = await encodeChunks([{ type: "step-reset", path: [] }]);

    expect(lines).toEqual(['2:[{"type":"aui-step-reset"}]']);
  });

  it("decodes the exact marker as a step reset", async () => {
    const chunks = await decodeLines(['2:[{"type":"aui-step-reset"}]']);

    expect(chunks).toEqual([{ type: "step-reset", path: [] }]);
  });

  it.each([
    '2:[{"type":"aui-step-reset","extra":true}]',
    '2:[{"type":"aui-step-reset"},{"type":"aui-step-reset"}]',
    '2:[{"type":"other"}]',
  ])("continues to decode non-marker data as data: %s", async (line) => {
    const chunks = await decodeLines([line]);

    expect(chunks).toEqual([
      { type: "data", path: [], data: JSON.parse(line.slice(2)) },
    ]);
  });

  it("does not finish args for a tool call discarded by the reset", async () => {
    const lines = await encodeChunks([
      { type: "step-start", path: [], messageId: "s1" },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "call_1", toolName: "weather" },
      },
      { type: "text-delta", path: [0], textDelta: '{"city":' },
      { type: "step-reset", path: [] },
    ]);

    expect(lines).toEqual([
      'f:{"path":[],"messageId":"s1"}',
      'b:{"toolCallId":"call_1","toolName":"weather"}',
      'c:{"toolCallId":"call_1","argsTextDelta":"{\\"city\\":"}',
      '2:[{"type":"aui-step-reset"}]',
    ]);
  });

  it("round trips only the retry when it reuses the failed tool call id", async () => {
    const usage = { inputTokens: 1, outputTokens: 2 };
    const message = await roundTripLastMessage([
      { type: "step-start", path: [], messageId: "failed-step" },
      { type: "part-start", path: [], part: { type: "text" } },
      { type: "text-delta", path: [0], textDelta: "BAD" },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "call_1", toolName: "weather" },
      },
      { type: "text-delta", path: [1], textDelta: '{"city":"bad"}' },
      { type: "tool-call-args-text-finish", path: [1] },
      { type: "result", path: [1], result: { stale: true }, isError: false },
      { type: "part-finish", path: [1] },
      { type: "step-reset", path: [] },
      { type: "part-start", path: [], part: { type: "text" } },
      { type: "text-delta", path: [2], textDelta: "OK" },
      { type: "part-finish", path: [2] },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "call_1", toolName: "weather" },
      },
      { type: "text-delta", path: [3], textDelta: '{"city":"NYC"}' },
      { type: "tool-call-args-text-finish", path: [3] },
      { type: "result", path: [3], result: { temp: 72 }, isError: false },
      { type: "part-finish", path: [3] },
      {
        type: "message-finish",
        path: [],
        finishReason: "stop",
        usage,
      },
    ]);

    expect(message.parts).toEqual([
      expect.objectContaining({ type: "text", text: "OK" }),
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "call_1",
        toolName: "weather",
        argsText: '{"city":"NYC"}',
        result: { temp: 72 },
      }),
    ]);
  });

  it("keeps a tool call from an earlier step when a 9: frame repeats it before the reset", async () => {
    const chunks = await decodeLines([
      'f:{"messageId":"s1"}',
      'b:{"toolCallId":"call_1","toolName":"weather"}',
      'f:{"messageId":"s2"}',
      '9:{"toolCallId":"call_1","toolName":"weather","args":{"city":"NYC"}}',
      '2:[{"type":"aui-step-reset"}]',
      'a:{"toolCallId":"call_1","result":{"temp":72}}',
    ]);

    expect(chunks.find((chunk) => chunk.type === "result")).toMatchObject({
      result: { temp: 72 },
    });
  });

  it("keeps args open for a tool call started before the reset step", async () => {
    const lines = await encodeChunks([
      { type: "step-start", path: [], messageId: "s1" },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "kept", toolName: "weather" },
      },
      { type: "step-start", path: [], messageId: "s2" },
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "retry", toolName: "weather" },
      },
      { type: "step-reset", path: [] },
      { type: "text-delta", path: [0], textDelta: "{}" },
      { type: "tool-call-args-text-finish", path: [0] },
    ]);

    expect(lines).toEqual([
      'f:{"path":[],"messageId":"s1"}',
      'b:{"toolCallId":"kept","toolName":"weather"}',
      'f:{"path":[],"messageId":"s2"}',
      'b:{"toolCallId":"retry","toolName":"weather"}',
      '2:[{"type":"aui-step-reset"}]',
      'c:{"toolCallId":"kept","argsTextDelta":"{}"}',
      'c:{"toolCallId":"kept","argsTextDelta":"","isFinal":true}',
    ]);
  });

  it("drops late frames for a tool call the reset discarded", async () => {
    const chunks = await decodeLines([
      'f:{"messageId":"s1"}',
      'b:{"toolCallId":"call_1","toolName":"weather"}',
      '2:[{"type":"aui-step-reset"}]',
      'c:{"toolCallId":"call_1","argsTextDelta":"{}","isFinal":true}',
      'a:{"toolCallId":"call_1","result":{"stale":true}}',
      'b:{"toolCallId":"call_1","toolName":"weather"}',
      'a:{"toolCallId":"call_1","result":{"temp":72}}',
    ]);

    expect(
      chunks.filter((chunk) => chunk.type === "result").map((c) => c.result),
    ).toEqual([{ temp: 72 }]);
  });

  it("keeps a tool call started before the latest step start across a reset", async () => {
    const chunks = await decodeLines([
      'f:{"messageId":"s1"}',
      'b:{"toolCallId":"call_1","toolName":"weather"}',
      'c:{"toolCallId":"call_1","argsTextDelta":"{}","isFinal":true}',
      'e:{"finishReason":"tool-calls","usage":{"inputTokens":1,"outputTokens":1},"isContinued":false}',
      'f:{"messageId":"s2"}',
      '2:[{"type":"aui-step-reset"}]',
      'a:{"toolCallId":"call_1","result":{"temp":72}}',
    ]);

    expect(chunks.find((chunk) => chunk.type === "result")).toMatchObject({
      result: { temp: 72 },
    });
  });
});

describe("DataStream state updates", () => {
  it("counts the path and the containers in the value together", async () => {
    const update = (length: number) =>
      roundTripLastMessage([
        {
          type: "update-state",
          path: [],
          operations: [
            {
              type: "set",
              path: Array(length).fill("x"),
              value: { items: [1] },
            },
          ],
        },
      ]);

    const message = await update(510);
    expect(JSON.stringify(message.metadata.unstable_state)).toBe(
      '{"x":'.repeat(510) + '{"items":[1]}' + "}".repeat(510),
    );
    await expect(update(511)).rejects.toThrow(
      "Stream chunk exceeds the maximum JSON nesting depth (512)",
    );
  });
});

describe("DataStreamEncoder streamed tool-call args", () => {
  const roundTripArgs = (argsText: string) =>
    roundTripLastMessage([
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "t1", toolName: "search" },
      },
      { type: "text-delta", path: [0], textDelta: argsText },
      { type: "tool-call-args-text-finish", path: [0] },
      { type: "part-finish", path: [0] },
    ]);

  it("counts the root object toward the 512 container limit on tool arguments", async () => {
    const nested = (count: number) =>
      '{"v":' + "[".repeat(count) + "]".repeat(count) + "}";
    const message = await roundTripArgs(nested(511));
    const part = message.parts[0]!;
    expect(part.type === "tool-call" && JSON.stringify(part.args)).toBe(
      nested(511),
    );
    await expect(roundTripArgs(nested(512))).rejects.toThrow(
      "exceeds the maximum JSON nesting depth (512)",
    );
  });

  it("marks the final args frame when args finish", async () => {
    const lines = await encodeChunks([
      {
        type: "part-start",
        path: [],
        part: {
          type: "tool-call",
          toolCallId: "t1",
          toolName: "search",
        },
      },
      { type: "text-delta", path: [0], textDelta: '{"q":1}' },
      { type: "tool-call-args-text-finish", path: [0] },
      { type: "part-finish", path: [0] },
    ]);

    expect(lines).toEqual([
      'b:{"toolCallId":"t1","toolName":"search"}',
      'c:{"toolCallId":"t1","argsTextDelta":"{\\"q\\":1}"}',
      'c:{"toolCallId":"t1","argsTextDelta":"","isFinal":true}',
    ]);
  });

  it("round trips preliminary tool results before the final result", async () => {
    const chunks: AssistantStreamChunk[] = [
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "t1", toolName: "search" },
      },
      { type: "text-delta", path: [0], textDelta: "{}" },
      { type: "tool-call-args-text-finish", path: [0] },
      {
        type: "result",
        path: [0],
        result: "first",
        isError: false,
        isPreliminary: true,
      },
      {
        type: "result",
        path: [0],
        result: "final",
        isError: false,
      },
      { type: "part-finish", path: [0] },
    ];

    const lines = await encodeChunks(chunks);
    const decoded = await decodeLines(lines);
    expect(
      decoded
        .filter((chunk) => chunk.type === "result")
        .map((chunk) =>
          chunk.type === "result"
            ? { result: chunk.result, isPreliminary: chunk.isPreliminary }
            : undefined,
        ),
    ).toEqual([
      { result: "first", isPreliminary: true },
      { result: "final", isPreliminary: undefined },
    ]);
  });

  it("keeps streaming args open across a non-terminal error", async () => {
    const lines = await encodeChunks([
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "t1", toolName: "search" },
      },
      { type: "text-delta", path: [0], textDelta: '{"q":' },
      {
        type: "error",
        path: [],
        error: "rate limit warning",
        severity: "info",
      },
      { type: "text-delta", path: [0], textDelta: '"cats"}' },
      { type: "tool-call-args-text-finish", path: [0] },
    ]);

    expect(lines).toEqual([
      'b:{"toolCallId":"t1","toolName":"search"}',
      'c:{"toolCallId":"t1","argsTextDelta":"{\\"q\\":"}',
      '3:{"error":"rate limit warning","severity":"info"}',
      'c:{"toolCallId":"t1","argsTextDelta":"\\"cats\\"}"}',
      'c:{"toolCallId":"t1","argsTextDelta":"","isFinal":true}',
    ]);
  });

  it("ends streaming args on an error that carries no severity", async () => {
    const lines = await encodeChunks([
      {
        type: "part-start",
        path: [],
        part: { type: "tool-call", toolCallId: "t1", toolName: "search" },
      },
      { type: "text-delta", path: [0], textDelta: '{"q":' },
      { type: "error", path: [], error: "boom" },
    ]);

    expect(lines).toEqual([
      'b:{"toolCallId":"t1","toolName":"search"}',
      'c:{"toolCallId":"t1","argsTextDelta":"{\\"q\\":"}',
      'c:{"toolCallId":"t1","argsTextDelta":"","isFinal":true}',
      '3:"boom"',
    ]);
  });

  it("keeps backend results authoritative for tool execution", async () => {
    const execute = vi.fn(async () => "frontend result");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const [input, assistantController] = createAssistantStreamController();
      const toolCallController = assistantController.addToolCallPart({
        toolCallId: "t1",
        toolName: "ping",
      });
      const chunks: AssistantStreamChunk[] = [];
      const completion = input
        .pipeThrough(new DataStreamEncoder())
        .pipeThrough(new DataStreamDecoder())
        .pipeThrough(
          toolResultStream(
            {
              ping: {
                parameters: { type: "object", properties: {} },
                execute,
              },
            },
            new AbortController().signal,
            async () => undefined,
          ),
        )
        .pipeTo(
          new WritableStream({
            write(chunk) {
              chunks.push(chunk);
            },
          }),
        );

      toolCallController.setResponse({
        result: "backend result",
        isError: false,
      });
      assistantController.close();
      await completion;

      expect(execute).not.toHaveBeenCalled();
      expect(
        chunks
          .filter((chunk) => chunk.type === "result")
          .map((chunk) => (chunk.type === "result" ? chunk.result : undefined)),
      ).toEqual(["backend result"]);
      expect(
        chunks.some(
          (chunk) => chunk.type === "text-delta" && chunk.textDelta === "{}",
        ),
      ).toBe(true);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("finishes open args before stream boundary frames", async () => {
    const boundaries: Array<{
      chunk: AssistantStreamChunk;
      encodedPrefix: string;
    }> = [
      {
        chunk: {
          type: "step-finish",
          path: [],
          finishReason: "tool-calls",
          usage: { inputTokens: 1, outputTokens: 1 },
          isContinued: false,
        },
        encodedPrefix: "e:",
      },
      {
        chunk: {
          type: "message-finish",
          path: [],
          finishReason: "tool-calls",
          usage: { inputTokens: 1, outputTokens: 1 },
        },
        encodedPrefix: "d:",
      },
      {
        chunk: { type: "error", path: [], error: "failed" },
        encodedPrefix: "3:",
      },
    ];

    for (const { chunk, encodedPrefix } of boundaries) {
      const lines = await encodeChunks([
        {
          type: "part-start",
          path: [],
          part: {
            type: "tool-call",
            toolCallId: "t1",
            toolName: "search",
          },
        },
        chunk,
      ]);

      expect(lines.at(-2)).toBe(
        'c:{"toolCallId":"t1","argsTextDelta":"{}","isFinal":true}',
      );
      expect(lines.at(-1)?.startsWith(encodedPrefix)).toBe(true);
      // A decoder without `isFinal` support appends every delta and settles on
      // the concatenation, so it has to read as valid JSON on its own.
      const legacyArgsText = lines
        .filter((line) => line.startsWith("c:"))
        .map((line) => JSON.parse(line.slice(2)).argsTextDelta)
        .join("");
      expect(legacyArgsText).toBe("{}");
      expect(JSON.parse(legacyArgsText)).toEqual({});
    }
  });
});

describe("non-terminal errors across the data stream round trip", () => {
  const streamWithErrorMidArgs = (
    severity?: "critical" | "warning" | "info",
  ): AssistantStreamChunk[] => [
    {
      type: "part-start",
      path: [],
      part: { type: "tool-call", toolCallId: "t1", toolName: "search" },
    },
    { type: "text-delta", path: [0], textDelta: '{"q":' },
    {
      type: "error",
      path: [],
      error: "rate limit warning",
      ...(severity !== undefined && { severity }),
    },
    { type: "text-delta", path: [0], textDelta: '"cats"}' },
    { type: "tool-call-args-text-finish", path: [0] },
    { type: "result", path: [0], result: { ok: true }, isError: false },
    {
      type: "message-finish",
      path: [],
      finishReason: "stop",
      usage: { inputTokens: 1, outputTokens: 1 },
    },
  ];

  const roundTrip = (chunks: AssistantStreamChunk[]) =>
    roundTripFirstPart<{ type: string; argsText: string; args: unknown }>(
      chunks,
    );

  it("preserves tool-call args written after an info error", async () => {
    const part = await roundTrip(streamWithErrorMidArgs("info"));

    expect(part.argsText).toBe('{"q":"cats"}');
    expect(part.args).toMatchObject({ q: "cats" });
  });

  it("matches the result of the same chunks without the round trip", async () => {
    const chunks = streamWithErrorMidArgs("info");
    const direct = new ReadableStream<AssistantStreamChunk>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    });
    let last: { parts: readonly unknown[] } | undefined;
    await direct.pipeThrough(new AssistantMessageAccumulator()).pipeTo(
      new WritableStream({
        write(message) {
          last = message as unknown as { parts: readonly unknown[] };
        },
      }),
    );
    const expected = last!.parts[0] as { argsText: string };
    const part = await roundTrip(chunks);

    expect(part.argsText).toBe(expected.argsText);
  });

  it("still ends args on an error carrying no severity", async () => {
    const part = await roundTrip(streamWithErrorMidArgs());

    expect(part.argsText).toBe('{"q":');
  });

  it("ends args on a critical error", async () => {
    const part = await roundTrip(streamWithErrorMidArgs("critical"));

    expect(part.argsText).toBe('{"q":');
  });
});

describe("reasoning summaries on the data stream", () => {
  const reasoningPart = (summary?: string, text?: string) => {
    const chunks: AssistantStreamChunk[] = [
      {
        type: "part-start",
        path: [],
        part: {
          type: "reasoning",
          ...(summary !== undefined ? { unstable_summary: summary } : {}),
        },
      },
    ];
    if (text !== undefined) {
      chunks.push({ type: "text-delta", path: [0], textDelta: text });
    }
    return chunks;
  };

  it("carries the summary and keeps the text on one part", async () => {
    const lines = await encodeChunks(reasoningPart("Planning", "thinking"));

    expect(lines).toEqual([
      'aui-reasoning-part-start:{"unstable_summary":"Planning"}',
      'g:"thinking"',
    ]);

    const chunks = await decodeLines(lines);
    // one part-start, so the delta extends the part the summary opened
    expect(chunks.filter((chunk) => chunk.type === "part-start")).toHaveLength(
      1,
    );
    expect(
      chunks.find((chunk) => chunk.type === "part-start")?.part,
    ).toMatchObject({ type: "reasoning", unstable_summary: "Planning" });
  });

  it("gives a summary-only reasoning part a presence on the wire", async () => {
    const lines = await encodeChunks(reasoningPart("Planning"));

    expect(lines).toEqual([
      'aui-reasoning-part-start:{"unstable_summary":"Planning"}',
    ]);

    const chunks = await decodeLines(lines);
    expect(
      chunks.find((chunk) => chunk.type === "part-start")?.part,
    ).toMatchObject({ type: "reasoning", unstable_summary: "Planning" });
  });

  it("leaves a reasoning part without a summary byte-identical", async () => {
    expect(await encodeChunks(reasoningPart(undefined, "thinking"))).toEqual([
      'g:"thinking"',
    ]);
    expect(
      (await encodeChunks(reasoningPart(undefined))).filter(
        (line) => line.length > 0,
      ),
    ).toEqual([]);
  });

  it("gives each summarized reasoning step a part of its own", async () => {
    const chunks = await decodeLines([
      'aui-reasoning-part-start:{"unstable_summary":"First"}',
      'g:"one"',
      'aui-reasoning-part-start:{"unstable_summary":"Second"}',
      'g:"two"',
    ]);

    // a summary describes a step, so a second one must not be folded into the
    // part the first opened
    expect(
      chunks
        .filter((chunk) => chunk.type === "part-start")
        .map((chunk) => chunk.part),
    ).toEqual([
      { type: "reasoning", unstable_summary: "First" },
      { type: "reasoning", unstable_summary: "Second" },
    ]);
  });

  it("leaves an ordinary empty reasoning delta on the wire", async () => {
    // only the synthetic summary-part open suppresses an empty delta; a caller
    // that never touches the field keeps the frame it always emitted
    const [input, assistantController] = createAssistantStreamController();
    const output: string[] = [];
    const completion = input
      .pipeThrough(new DataStreamEncoder())
      .pipeThrough(new TextDecoderStream())
      .pipeTo(
        new WritableStream({
          write(chunk) {
            output.push(chunk);
          },
        }),
      );

    assistantController.appendReasoning("");
    assistantController.close();
    await completion;

    expect(output.join("").trimEnd().split("\n")).toEqual(['g:""']);
  });

  it("decodes a summary-only frame without a synthetic text delta", async () => {
    const chunks = await decodeLines([
      'aui-reasoning-part-start:{"unstable_summary":"Planning"}',
    ]);

    expect(chunks.filter((chunk) => chunk.type === "text-delta")).toEqual([]);
  });

  it("survives a decode and re-encode unchanged", async () => {
    // a relay that decodes and re-encodes must not inject frames the producer
    // never sent
    const lines = [
      'aui-reasoning-part-start:{"unstable_summary":"Planning"}',
      'g:"thinking"',
    ];

    const bytes = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        for (const line of lines)
          controller.enqueue(encoder.encode(line + "\n"));
        controller.close();
      },
    });
    const output: string[] = [];
    await bytes
      .pipeThrough(new DataStreamDecoder())
      .pipeThrough(new DataStreamEncoder())
      .pipeThrough(new TextDecoderStream())
      .pipeTo(
        new WritableStream({
          write(chunk) {
            output.push(chunk);
          },
        }),
      );

    expect(output.join("").trimEnd().split("\n")).toEqual(lines);
  });

  it("carries an explicitly empty summary", async () => {
    // transport preserves the value; only the display normalizer drops a part
    // with nothing to render
    expect(await encodeChunks(reasoningPart(""))).toEqual([
      'aui-reasoning-part-start:{"unstable_summary":""}',
    ]);
  });

  it("routes a parented summary to the same parent as its deltas", async () => {
    const lines = await encodeChunks([
      {
        type: "part-start",
        path: [],
        part: {
          type: "reasoning",
          parentId: "p1",
          unstable_summary: "Planning",
        },
      },
      { type: "text-delta", path: [0], textDelta: "thinking" },
    ]);

    expect(lines).toEqual([
      'aui-reasoning-part-start:{"unstable_summary":"Planning","parentId":"p1"}',
      'aui-reasoning-delta:{"reasoningDelta":"thinking","parentId":"p1"}',
    ]);

    const chunks = await decodeLines(lines);
    expect(chunks.filter((chunk) => chunk.type === "part-start")).toHaveLength(
      1,
    );
  });
});

describe("DataStreamDecoder interleaved tool-call args", () => {
  it("preserves args interleaved with text until the final args frame", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const chunks = await decodeLines([
        'b:{"toolCallId":"t1","toolName":"search"}',
        '0:"progress text"',
        'c:{"toolCallId":"t1","argsTextDelta":"{\\"q\\":1}"}',
        'c:{"toolCallId":"t1","argsTextDelta":"","isFinal":true}',
      ]);

      expect(
        chunks.some(
          (c) => c.type === "text-delta" && c.textDelta === "progress text",
        ),
      ).toBe(true);
      expect(
        chunks.some(
          (c) =>
            c.type === "part-start" &&
            c.part.type === "tool-call" &&
            c.part.toolCallId === "t1",
        ),
      ).toBe(true);
      expect(chunks.some((c) => c.type === "tool-call-args-text-finish")).toBe(
        true,
      );
      expect(
        chunks.some((c) => c.type === "text-delta" && c.textDelta === "{}"),
      ).toBe(false);
      expect(
        chunks.some(
          (c) => c.type === "text-delta" && c.textDelta === '{"q":1}',
        ),
      ).toBe(true);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("preserves interleaved args from legacy streams until flush", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const chunks = await decodeLines([
        'b:{"toolCallId":"t1","toolName":"search"}',
        '0:"progress text"',
        'c:{"toolCallId":"t1","argsTextDelta":"{\\"q\\":1}"}',
      ]);

      expect(
        chunks.some(
          (c) => c.type === "text-delta" && c.textDelta === '{"q":1}',
        ),
      ).toBe(true);
      expect(chunks.some((c) => c.type === "tool-call-args-text-finish")).toBe(
        true,
      );
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("preserves the empty-object fallback for a final marker", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const chunks = await decodeLines([
        'b:{"toolCallId":"t1","toolName":"ping"}',
        'c:{"toolCallId":"t1","argsTextDelta":"","isFinal":true}',
      ]);

      expect(
        chunks.some(
          (chunk) => chunk.type === "text-delta" && chunk.textDelta === "{}",
        ),
      ).toBe(true);
      expect(
        chunks.some((chunk) => chunk.type === "tool-call-args-text-finish"),
      ).toBe(true);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps parallel tool-call args isolated while other parts stream", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const chunks = await decodeLines([
        'b:{"toolCallId":"t1","toolName":"search"}',
        'c:{"toolCallId":"t1","argsTextDelta":"{\\"q\\":\\""}',
        'b:{"toolCallId":"t2","toolName":"lookup"}',
        'c:{"toolCallId":"t2","argsTextDelta":"{\\"id\\":"}',
        '0:"working"',
        'c:{"toolCallId":"t1","argsTextDelta":"docs\\"}"}',
        'c:{"toolCallId":"t1","argsTextDelta":"","isFinal":true}',
        'c:{"toolCallId":"t2","argsTextDelta":"2}"}',
        'c:{"toolCallId":"t2","argsTextDelta":"","isFinal":true}',
      ]);

      const toolArgs = chunks
        .filter((chunk) => chunk.type === "text-delta")
        .reduce<Record<number, string>>((result, chunk) => {
          const partIndex = chunk.path[0]!;
          result[partIndex] = (result[partIndex] ?? "") + chunk.textDelta;
          return result;
        }, {});

      expect(toolArgs[0]).toBe('{"q":"docs"}');
      expect(toolArgs[1]).toBe('{"id":2}');
      expect(toolArgs[2]).toBe("working");
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("drops args deltas arriving after the tool call's result", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const chunks = await decodeLines([
        'b:{"toolCallId":"t1","toolName":"search"}',
        'a:{"toolCallId":"t1","result":"ok"}',
        'c:{"toolCallId":"t1","argsTextDelta":"late"}',
      ]);

      expect(chunks.some((c) => c.type === "result" && c.result === "ok")).toBe(
        true,
      );
      expect(
        chunks.some((c) => c.type === "text-delta" && c.textDelta === "late"),
      ).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });

  it("drops args deltas arriving after a complete tool call frame", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const chunks = await decodeLines([
        '9:{"toolCallId":"t1","toolName":"search","args":{"q":1}}',
        'c:{"toolCallId":"t1","argsTextDelta":"late"}',
      ]);

      expect(
        chunks.some(
          (c) =>
            c.type === "part-start" &&
            c.part.type === "tool-call" &&
            c.part.toolCallId === "t1",
        ),
      ).toBe(true);
      expect(
        chunks.some((c) => c.type === "text-delta" && c.textDelta === "late"),
      ).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });

  const argsTextOf = (chunks: AssistantStreamChunk[]) =>
    chunks
      .filter((c) => c.type === "text-delta")
      .map((c) => c.textDelta)
      .join("");

  it("keeps the args of a complete tool call frame that follows a start", async () => {
    const chunks = await decodeLines([
      'b:{"toolCallId":"t1","toolName":"search"}',
      '9:{"toolCallId":"t1","toolName":"search","args":{"q":1}}',
    ]);

    expect(argsTextOf(chunks)).toBe('{"q":1}');
  });

  it("keeps streamed args over the args of a later complete tool call frame", async () => {
    const chunks = await decodeLines([
      'b:{"toolCallId":"t1","toolName":"search"}',
      'c:{"toolCallId":"t1","argsTextDelta":"{\\"q\\":1}"}',
      '9:{"toolCallId":"t1","toolName":"search","args":{"q":2}}',
    ]);

    expect(argsTextOf(chunks)).toBe('{"q":1}');
  });

  it("ignores a complete tool call frame that arrives after the result", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const chunks = await decodeLines([
        'b:{"toolCallId":"t1","toolName":"search"}',
        'a:{"toolCallId":"t1","result":"ok"}',
        '9:{"toolCallId":"t1","toolName":"search","args":{"q":1}}',
      ]);

      expect(chunks.some((c) => c.type === "result" && c.result === "ok")).toBe(
        true,
      );
      expect(argsTextOf(chunks)).not.toContain('{"q":1}');
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});

describe("file parts on the data stream", () => {
  it("carries file parts on the wire", async () => {
    const lines = await encodeChunks([
      {
        type: "part-start",
        path: [],
        part: {
          type: "file",
          data: "data:image/png;base64,AAAA",
          mimeType: "image/png",
        },
      },
      { type: "part-finish", path: [0] },
    ]);

    expect(lines).toEqual([
      'k:{"data":"data:image/png;base64,AAAA","mimeType":"image/png"}',
    ]);
  });

  it("round-trips a file part", async () => {
    const lines = await encodeChunks([
      {
        type: "part-start",
        path: [],
        part: {
          type: "file",
          data: "data:image/png;base64,AAAA",
          mimeType: "image/png",
        },
      },
      { type: "part-finish", path: [0] },
    ]);
    const chunks = await decodeLines(lines);

    expect(
      chunks.some(
        (c) =>
          c.type === "part-start" &&
          c.part.type === "file" &&
          c.part.data === "data:image/png;base64,AAAA" &&
          c.part.mimeType === "image/png",
      ),
    ).toBe(true);
  });

  it("routes a decoded parentId onto the part", async () => {
    const chunks = await decodeLines([
      'b:{"toolCallId":"t1","toolName":"search"}',
      'k:{"data":"data:image/png;base64,AAAA","mimeType":"image/png","parentId":"t1"}',
    ]);

    expect(
      chunks.some(
        (c) =>
          c.type === "part-start" &&
          c.part.type === "file" &&
          c.part.data === "data:image/png;base64,AAAA" &&
          c.part.mimeType === "image/png" &&
          c.part.parentId === "t1",
      ),
    ).toBe(true);
  });

  it("carries the parentId on the wire", async () => {
    const lines = await encodeChunks([
      {
        type: "part-start",
        path: [],
        part: {
          type: "file",
          data: "data:image/png;base64,AAAA",
          mimeType: "image/png",
          parentId: "p1",
        },
      },
      { type: "part-finish", path: [0] },
    ]);

    expect(lines).toEqual([
      'k:{"data":"data:image/png;base64,AAAA","mimeType":"image/png","parentId":"p1"}',
    ]);
  });
});

describe("backend-owned tool calls on the data stream", () => {
  const providerExecutedChunks: AssistantStreamChunk[] = [
    {
      type: "part-start",
      path: [],
      part: {
        type: "tool-call",
        toolCallId: "t1",
        toolName: "web_search",
        providerExecuted: true,
      },
    },
  ];

  it("puts a round-tripped providerExecuted mark on its tool call", async () => {
    const part = await roundTripFirstPart(providerExecutedChunks);

    expect(part).toMatchObject({
      type: "tool-call",
      toolCallId: "t1",
      providerExecuted: true,
    });
  });

  it.each([
    { providerExecuted: true, calls: 0 },
    { providerExecuted: false, calls: 1 },
  ])(
    "runs the frontend execute $calls times for a call with providerExecuted $providerExecuted and no result",
    async ({ providerExecuted, calls }) => {
      const execute = vi.fn(async () => "frontend result");
      const [input, assistantController] = createAssistantStreamController();
      const toolCallController = assistantController.addToolCallPart({
        toolCallId: "t1",
        toolName: "web_search",
        ...(providerExecuted && { providerExecuted }),
      });
      const completion = input
        .pipeThrough(new DataStreamEncoder())
        .pipeThrough(new DataStreamDecoder())
        .pipeThrough(
          toolResultStream(
            {
              web_search: {
                parameters: { type: "object", properties: {} },
                execute,
              },
            },
            new AbortController().signal,
            async () => undefined,
          ),
        )
        .pipeTo(new WritableStream());

      toolCallController.argsText.append("{}");
      toolCallController.close();
      assistantController.close();
      await completion;

      expect(execute).toHaveBeenCalledTimes(calls);
    },
  );
});

describe("tool-call approvals on the data stream", () => {
  const approvalChunks: AssistantStreamChunk[] = [
    {
      type: "part-start",
      path: [],
      part: { type: "tool-call", toolCallId: "t1", toolName: "deploy" },
    },
    {
      type: "tool-call-approval",
      path: [0],
      approval: { id: "a1", signature: "sig" },
    },
  ];

  it("carries the approval on the wire", async () => {
    const lines = await encodeChunks(approvalChunks);

    expect(lines).toContain(
      'aui-tool-call-approval:{"toolCallId":"t1","approval":{"id":"a1","signature":"sig"}}',
    );
  });

  it("keeps an approval whose descriptor carries prototype-pollution keys", async () => {
    const descriptor = JSON.parse(
      '{"invoice":{"amount":1,"__proto__":{},"constructor":{"prototype":{}}}}',
    );
    const lines = await encodeChunks([
      approvalChunks[0]!,
      {
        type: "tool-call-approval",
        path: [0],
        approval: { id: "a1", descriptor },
      },
    ]);

    const chunks = await decodeLines(lines);

    expect(chunks.find((c) => c.type === "tool-call-approval")).toEqual({
      type: "tool-call-approval",
      path: [0],
      approval: { id: "a1", descriptor: { invoice: { amount: 1 } } },
    });
  });

  it("does not run the frontend execute for an approval whose descriptor carries prototype-pollution keys", async () => {
    const execute = vi.fn(async () => "frontend result");
    const [input, assistantController] = createAssistantStreamController();
    const toolCallController = assistantController.addToolCallPart({
      toolCallId: "t1",
      toolName: "deploy",
    });
    const completion = input
      .pipeThrough(new DataStreamEncoder())
      .pipeThrough(new DataStreamDecoder())
      .pipeThrough(
        toolResultStream(
          {
            deploy: {
              parameters: { type: "object", properties: {} },
              execute,
            },
          },
          new AbortController().signal,
          async () => undefined,
        ),
      )
      .pipeTo(new WritableStream());

    toolCallController.argsText.append("{}");
    toolCallController.setApproval({
      id: "a1",
      descriptor: JSON.parse('{"invoice":{"amount":1,"__proto__":{}}}'),
    });
    toolCallController.close();
    assistantController.close();
    await completion;

    expect(execute).not.toHaveBeenCalled();
  });

  it("puts a round-tripped approval on its tool call", async () => {
    const part = await roundTripFirstPart(approvalChunks);

    expect(part).toMatchObject({
      type: "tool-call",
      toolCallId: "t1",
      approval: { id: "a1", signature: "sig" },
    });
  });

  it("throws on an approval for an unknown tool call by default", async () => {
    await expect(
      decodeLines([
        'aui-tool-call-approval:{"toolCallId":"missing","approval":{"id":"a1"}}',
      ]),
    ).rejects.toThrow("unknown id: missing");
  });
});

type ResultChunk = Extract<AssistantStreamChunk, { type: "result" }>;

describe.each([
  {
    field: "modelContent",
    toolName: "report",
    value: [
      { type: "text", text: "The report is ready." },
      {
        type: "file",
        data: "AAAA",
        mediaType: "application/pdf",
        filename: "report.pdf",
      },
    ],
    encoded:
      '[{"type":"text","text":"The report is ready."},' +
      '{"type":"file","data":"AAAA","mediaType":"application/pdf","filename":"report.pdf"}]',
  },
  {
    field: "messages",
    toolName: "agent",
    value: [
      {
        id: "n1",
        role: "assistant",
        content: [{ type: "text", text: "nested reply" }],
      },
    ],
    encoded:
      '[{"id":"n1","role":"assistant","content":[{"type":"text","text":"nested reply"}]}]',
  },
])("DataStream tool result $field", ({ field, toolName, value, encoded }) => {
  const withField = (result: ResultChunk) =>
    ({ ...result, [field]: value }) as ResultChunk;

  const streamWithResult = (result: ResultChunk): AssistantStreamChunk[] => [
    {
      type: "part-start",
      path: [],
      part: { type: "tool-call", toolCallId: "t1", toolName },
    },
    { type: "text-delta", path: [0], textDelta: "{}" },
    { type: "tool-call-args-text-finish", path: [0] },
    result,
    { type: "part-finish", path: [0] },
  ];

  const accumulate = (chunks: AssistantStreamChunk[]) =>
    roundTripFirstPart<Record<string, unknown>>(chunks);

  it(`carries ${field} on the result frame`, async () => {
    const lines = await encodeChunks(
      streamWithResult(
        withField({
          type: "result",
          path: [0],
          result: { blob: "x".repeat(16) },
          artifact: { reportId: "r1" },
          isError: false,
        }),
      ),
    );

    expect(lines.at(-1)).toBe(
      'a:{"toolCallId":"t1","result":{"blob":"xxxxxxxxxxxxxxxx"},' +
        `"artifact":{"reportId":"r1"},"${field}":${encoded}}`,
    );
  });

  it.each([true, false])(
    `decodes ${field} off the result frame with strict: %s`,
    async (strict) => {
      const chunks = await decodeLines(
        [
          `b:{"toolCallId":"t1","toolName":"${toolName}"}`,
          `a:{"toolCallId":"t1","result":"done","${field}":${encoded}}`,
        ],
        { strict },
      );

      expect(chunks.find((c) => c.type === "result")).toMatchObject({
        result: "done",
        [field]: value,
      });
    },
  );

  it(`keeps ${field} distinct from the result through encode, decode and accumulate`, async () => {
    const part = await accumulate(
      streamWithResult(
        withField({
          type: "result",
          path: [0],
          result: { blob: "x".repeat(16) },
          isError: false,
        }),
      ),
    );

    expect(part["result"]).toEqual({ blob: "x".repeat(16) });
    expect(part[field]).toEqual(value);
  });

  it(`carries ${field} on a preliminary result`, async () => {
    const part = await accumulate(
      streamWithResult(
        withField({
          type: "result",
          path: [0],
          result: "partial",
          isError: false,
          isPreliminary: true,
        }),
      ),
    );

    expect(part[field]).toEqual(value);
  });

  it(`omits ${field} when the result does not carry it`, async () => {
    const chunks = streamWithResult({
      type: "result",
      path: [0],
      result: "plain",
      isError: false,
    });

    expect(await encodeChunks(chunks)).toContain(
      'a:{"toolCallId":"t1","result":"plain"}',
    );
    const decoded = await decodeLines([
      `b:{"toolCallId":"t1","toolName":"${toolName}"}`,
      'a:{"toolCallId":"t1","result":"plain"}',
    ]);
    expect(decoded.find((c) => c.type === "result")).not.toHaveProperty(field);
    expect(await accumulate(chunks)).not.toHaveProperty(field);
  });
});

describe("DataStreamDecoder strict: false", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("throws on unknown tool call ids by default", async () => {
    await expect(
      decodeLines(['c:{"toolCallId":"missing","argsTextDelta":"{}"}']),
    ).rejects.toThrow("unknown id: missing");
  });

  it("drops chunks referencing unknown tool call ids", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const chunks = await decodeLines(
      [
        'c:{"toolCallId":"missing","argsTextDelta":"{}"}',
        'a:{"toolCallId":"missing","result":{}}',
        'aui-tool-call-approval:{"toolCallId":"missing","approval":{"id":"a1"}}',
        '0:"hello"',
      ],
      { strict: false },
    );

    expect(
      chunks.some((c) => c.type === "text-delta" && c.textDelta === "hello"),
    ).toBe(true);
    expect(
      chunks.some(
        (c) => c.type === "part-start" && c.part.type === "tool-call",
      ),
    ).toBe(false);
    expect(chunks.some((c) => c.type === "result")).toBe(false);
    expect(chunks.some((c) => c.type === "tool-call-approval")).toBe(false);
    expect(error).toHaveBeenCalledTimes(3);
  });

  it("drops duplicate tool call starts", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const chunks = await decodeLines(
      [
        'b:{"toolCallId":"t1","toolName":"search"}',
        'b:{"toolCallId":"t1","toolName":"search"}',
      ],
      { strict: false },
    );

    expect(
      chunks.filter(
        (c) => c.type === "part-start" && c.part.type === "tool-call",
      ),
    ).toHaveLength(1);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("keeps streaming args to the active tool call across a dropped duplicate start", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const chunks = await decodeLines(
      [
        'b:{"toolCallId":"t1","toolName":"search"}',
        'c:{"toolCallId":"t1","argsTextDelta":"{\\"a\\""}',
        'b:{"toolCallId":"t1","toolName":"search"}',
        'c:{"toolCallId":"t1","argsTextDelta":":1}"}',
      ],
      { strict: false },
    );

    const argsText = chunks
      .filter((c) => c.type === "text-delta")
      .map((c) => c.textDelta)
      .join("");
    expect(argsText).toBe('{"a":1}');
  });

  it("drops unsupported chunk types", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const chunks = await decodeLines(['zz:{"bogus":true}', '0:"hello"'], {
      strict: false,
    });

    expect(
      chunks.some((c) => c.type === "text-delta" && c.textDelta === "hello"),
    ).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe("DataStreamDecoder malformed frame values", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const crashFrames = [
    "b:null",
    "9:null",
    "a:null",
    "h:null",
    "k:null",
    "aui-text-delta:null",
    "aui-reasoning-delta:null",
    "aui-reasoning-part-start:null",
    "aui-tool-call-approval:null",
    '2:{"a":1}',
    "8:null",
    'aui-state:"x"',
  ];
  const coercionFrames = ["0:null", "0:123", "g:{}"];
  const partShapeFrames = [
    "k:{}",
    "aui-data:{}",
    'aui-data:{"name":"n"}',
    "d:{}",
    "e:{}",
    "f:{}",
    'd:{"finishReason":5}',
    'a:{"toolCallId":"t1","result":"x","modelContent":{}}',
    "aui-state:[{}]",
    'aui-state:[{"type":"set","path":"x","value":1}]',
    'aui-state:[{"type":"append-text","path":["a"],"value":1}]',
    'aui-tool-call-approval:{"toolCallId":"t1","approval":{}}',
    'aui-tool-call-approval:{"toolCallId":"t1","approval":{"id":"a1","approved":"false"}}',
    'aui-tool-call-approval:{"toolCallId":"t1","approval":{"id":"a1","approved":null}}',
  ];

  it.each([...crashFrames, ...coercionFrames, ...partShapeFrames])(
    "rejects %s with a descriptive error by default",
    async (frame) => {
      const type = frame.slice(0, frame.indexOf(":"));
      await expect(decodeLines([frame, '0:"ok"'])).rejects.toThrow(
        `Invalid value for data-stream chunk type "${type}"`,
      );
    },
  );

  it.each([...crashFrames, ...coercionFrames, ...partShapeFrames])(
    "drops %s and keeps decoding with strict: false",
    async (frame) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const chunks = await decodeLines([frame, '0:"ok"'], { strict: false });

      const textDeltas = chunks
        .filter((c) => c.type === "text-delta")
        .map((c) => c.textDelta);
      expect(textDeltas).toEqual(["ok"]);
      expect(
        chunks.some((c) => c.type === "part-start" && c.part.type !== "text"),
      ).toBe(false);
      expect(chunks.some((c) => c.type === "data")).toBe(false);
      expect(chunks.some((c) => c.type === "annotations")).toBe(false);
      expect(chunks.some((c) => c.type === "update-state")).toBe(false);
      expect(chunks.some((c) => c.type === "error")).toBe(false);
      expect(error).toHaveBeenCalledTimes(1);
    },
  );

  it("rejects an args delta frame without argsTextDelta", async () => {
    await expect(
      decodeLines([
        'b:{"toolCallId":"t1","toolName":"search"}',
        'c:{"toolCallId":"t1"}',
      ]),
    ).rejects.toThrow('Invalid value for data-stream chunk type "c"');
  });

  it("keeps the tool call open across a dropped args delta with strict: false", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const chunks = await decodeLines(
      [
        'b:{"toolCallId":"t1","toolName":"search"}',
        'c:{"toolCallId":"t1"}',
        'c:{"toolCallId":"t1","argsTextDelta":"{\\"a\\":1}"}',
      ],
      { strict: false },
    );

    const argsText = chunks
      .filter((c) => c.type === "text-delta")
      .map((c) => c.textDelta)
      .join("");
    expect(argsText).toBe('{"a":1}');
    expect(chunks.some((c) => c.type === "tool-call-args-text-finish")).toBe(
      true,
    );
  });

  it("keeps a rejected value preview intact in errors and warnings", async () => {
    const preview = '"' + "x".repeat(198);
    const frame = `b:${preview}😀"`;
    await expect(decodeLines([frame])).rejects.toThrow(
      new Error(`Invalid value for data-stream chunk type "b": ${preview}`),
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await decodeLines([frame], { strict: false });
    expect(error).toHaveBeenCalledWith(
      `Dropped data-stream chunk with invalid value for type "b": ${preview}`,
    );
  });

  it("logs each rejected type once with a preview of the value", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await decodeLines(["b:null", 'b:{"toolCallId":1}', "0:null"], {
      strict: false,
    });

    expect(error.mock.calls.map(([message]) => message)).toEqual([
      'Dropped data-stream chunk with invalid value for type "b": null',
      'Dropped data-stream chunk with invalid value for type "0": null',
    ]);
  });

  it("settles a tool call result frame without a result as NO_RESULT", async () => {
    const chunks = await decodeLines([
      'b:{"toolCallId":"t1","toolName":"search"}',
      'a:{"toolCallId":"t1"}',
      '0:"ok"',
    ]);

    const result = chunks.find((c) => c.type === "result");
    expect(result?.result).toBe(NO_RESULT);
    expect(
      chunks.some((c) => c.type === "text-delta" && c.textDelta === "ok"),
    ).toBe(true);
  });

  it("rejects a complete tool call frame whose args are not an object", async () => {
    await expect(
      decodeLines(['9:{"toolCallId":"t1","toolName":"search","args":"oops"}']),
    ).rejects.toThrow('Invalid value for data-stream chunk type "9"');
  });

  it("accepts array args on a complete tool call frame as the v4 parser does", async () => {
    const chunks = await decodeLines([
      '9:{"toolCallId":"t1","toolName":"search","args":[1]}',
    ]);

    const argsText = chunks
      .filter((c) => c.type === "text-delta")
      .map((c) => c.textDelta)
      .join("");
    expect(argsText).toBe("[1]");
  });

  it("treats null args on a complete tool call frame as absent", async () => {
    const chunks = await decodeLines([
      '9:{"toolCallId":"t1","toolName":"search","args":null}',
    ]);

    const argsText = chunks
      .filter((c) => c.type === "text-delta")
      .map((c) => c.textDelta)
      .join("");
    expect(argsText).toBe("{}");
  });

  it("defaults isContinued on a step finish frame that omits it", async () => {
    const chunks = await decodeLines(['e:{"finishReason":"stop"}']);

    expect(chunks).toEqual([
      expect.objectContaining({ type: "step-finish", isContinued: false }),
    ]);
  });

  it.each([
    [
      'd:{"type":"data","finishReason":"stop","usage":{"inputTokens":1,"outputTokens":1}}',
      "message-finish",
    ],
    [
      'e:{"type":"data","finishReason":"stop","usage":{"inputTokens":1,"outputTokens":1},"isContinued":false}',
      "step-finish",
    ],
    ['f:{"type":"data","messageId":"m1"}', "step-start"],
  ])(
    "keeps the chunk type of %s despite a type key in the value",
    async (frame, type) => {
      const chunks = await decodeLines([frame]);

      expect(chunks.map((c) => c.type)).toEqual([type]);
      expect(chunks.some((c) => c.type === "data")).toBe(false);
    },
  );

  it("keeps the addressed path despite a path key in the value", async () => {
    const chunks = await decodeLines([
      'd:{"path":[3],"finishReason":"stop","usage":{"inputTokens":1,"outputTokens":1}}',
    ]);

    expect(chunks).toEqual([
      expect.objectContaining({ type: "message-finish", path: [] }),
    ]);
  });

  it.each([
    [
      'h:{"type":"file","sourceType":"url","id":"s1","url":"https://x"}',
      "source",
    ],
    ['k:{"type":"data","data":"aGk=","mimeType":"text/plain"}', "file"],
    ['aui-data:{"type":"file","name":"n","data":1}', "data"],
  ])(
    "keeps the part type of %s despite a type key in the value",
    async (frame, type) => {
      const chunks = await decodeLines([frame]);

      const parts = chunks.filter((c) => c.type === "part-start");
      expect(parts.map((c) => c.part.type)).toEqual([type]);
    },
  );

  it("treats null in an optional field as absent by default", async () => {
    const chunks = await decodeLines([
      'b:{"toolCallId":"t1","toolName":"search","parentId":null}',
      'c:{"toolCallId":"t1","argsTextDelta":"{}","isFinal":null}',
      'a:{"toolCallId":"t1","result":null,"isError":null,"isPreliminary":null}',
      'h:{"sourceType":"url","id":"s1","url":"https://x","title":null}',
      'e:{"finishReason":"stop","usage":{},"isContinued":null}',
      'aui-reasoning-part-start:{"unstable_summary":null}',
    ]);

    expect(chunks.map((c) => c.type)).toContain("result");
    expect(chunks.map((c) => c.type)).toContain("step-finish");
    const parts = chunks.filter((c) => c.type === "part-start");
    expect(parts.map((c) => c.part.type)).toEqual([
      "tool-call",
      "source",
      "reasoning",
    ]);
    expect(parts[2]?.part).not.toHaveProperty("unstable_summary");
  });

  it.each([true, false])(
    "accepts finish frames without usage and sources of any type with strict: %s",
    async (strict) => {
      const chunks = await decodeLines(
        [
          'h:{"sourceType":"other","id":"s1","url":"https://x"}',
          'e:{"finishReason":"stop"}',
          'd:{"finishReason":"stop"}',
        ],
        { strict },
      );

      expect(chunks.map((c) => c.type)).toEqual([
        "part-start",
        "part-finish",
        "step-finish",
        "message-finish",
      ]);
      for (const chunk of chunks) {
        if (chunk.type === "step-finish" || chunk.type === "message-finish") {
          expect(chunk.usage).toEqual({ inputTokens: 0, outputTokens: 0 });
        }
      }
    },
  );

  it("passes usage through as sent and maps unrecognized finish reasons to other", async () => {
    const chunks = await decodeLines([
      'e:{"finishReason":"abort","usage":{"promptTokens":11,"completionTokens":7},"isContinued":false}',
      'd:{"finishReason":"stop","usage":{"inputTokens":3,"outputTokens":4}}',
    ]);

    expect(chunks).toEqual([
      expect.objectContaining({
        type: "step-finish",
        finishReason: "other",
        usage: { promptTokens: 11, completionTokens: 7 },
      }),
      expect.objectContaining({
        type: "message-finish",
        finishReason: "stop",
        usage: { inputTokens: 3, outputTokens: 4 },
      }),
    ]);
  });

  it("treats a null modelContent on a result frame as absent", async () => {
    const chunks = await decodeLines([
      'b:{"toolCallId":"t1","toolName":"search"}',
      'a:{"toolCallId":"t1","result":1,"modelContent":null}',
    ]);

    const result = chunks.find((c) => c.type === "result");
    expect(result).toMatchObject({ result: 1 });
    expect(result).not.toHaveProperty("modelContent");
  });

  it("rejects a source frame whose parentId is not a string", async () => {
    await expect(
      decodeLines([
        'h:{"sourceType":"url","id":"s1","url":"https://x","parentId":5}',
      ]),
    ).rejects.toThrow('Invalid value for data-stream chunk type "h"');
  });

  it.each([true, false])(
    "accepts a document source without a url with strict: %s",
    async (strict) => {
      const chunks = await decodeLines(
        ['h:{"sourceType":"document","id":"d1","title":"Q3 report"}'],
        { strict },
      );

      expect(chunks.filter((c) => c.type === "part-start")).toEqual([
        expect.objectContaining({
          part: expect.objectContaining({
            type: "source",
            sourceType: "document",
            id: "d1",
            title: "Q3 report",
          }),
        }),
      ]);
    },
  );

  it.each([true, false])(
    "accepts a tool call result frame with and without isPreliminary with strict: %s",
    async (strict) => {
      const chunks = await decodeLines(
        [
          'b:{"toolCallId":"t1","toolName":"search"}',
          'a:{"toolCallId":"t1","result":"first","isPreliminary":true}',
          'a:{"toolCallId":"t1","result":"final"}',
        ],
        { strict },
      );

      const results = chunks.filter((c) => c.type === "result");
      expect(results.map((c) => [c.result, c.isPreliminary])).toEqual([
        ["first", true],
        ["final", undefined],
      ]);
    },
  );

  it("rejects a tool call result frame whose isPreliminary is not a boolean", async () => {
    await expect(
      decodeLines([
        'b:{"toolCallId":"t1","toolName":"search"}',
        'a:{"toolCallId":"t1","result":"first","isPreliminary":"yes"}',
      ]),
    ).rejects.toThrow('Invalid value for data-stream chunk type "a"');
  });

  it("leaves unknown chunk types to the existing unsupported-type arm", async () => {
    await expect(decodeLines(["zz:null"])).rejects.toThrow(
      "unsupported chunk type: zz",
    );
  });
});

describe("DataStreamEncoder error metadata", () => {
  it("encodes and decodes code and severity", async () => {
    const lines = await encodeChunks([
      {
        type: "error",
        path: [],
        error: "rate limited",
        code: "rate_limit",
        severity: "warning",
      },
    ]);

    expect(lines).toEqual([
      '3:{"error":"rate limited","code":"rate_limit","severity":"warning"}',
    ]);

    const chunks = await decodeLines(lines);
    expect(chunks).toEqual([
      {
        type: "error",
        path: [],
        error: "rate limited",
        code: "rate_limit",
        severity: "warning",
      },
    ]);
  });

  it("keeps an error without code or severity a bare string on the wire", async () => {
    const lines = await encodeChunks([
      { type: "error", path: [], error: "failed" },
    ]);

    expect(lines).toEqual(['3:"failed"']);

    const chunks = await decodeLines(lines);
    expect(chunks).toEqual([{ type: "error", path: [], error: "failed" }]);
  });

  it.each([
    ["null", "null"],
    ["42", "42"],
    ['{"code":"x"}', '{"code":"x"}'],
    ['{"error":7,"severity":"info"}', '{"error":7,"severity":"info"}'],
  ])(
    "surfaces a malformed error frame %s as an error and keeps decoding",
    async (payload, error) => {
      const chunks = await decodeLines([`3:${payload}`, '0:"after"']);
      expect(chunks[0]).toEqual({ type: "error", path: [], error });
      expect(chunks).toContainEqual(
        expect.objectContaining({ type: "text-delta", textDelta: "after" }),
      );
    },
  );

  it("drops code and severity values outside the declared types", async () => {
    const chunks = await decodeLines([
      '3:{"error":"failed","code":5,"severity":"fatal"}',
    ]);
    expect(chunks).toEqual([{ type: "error", path: [], error: "failed" }]);
  });

  it("decodes the legacy string-only error wire format", async () => {
    const chunks = await decodeLines(['3:"legacy failure"']);
    expect(chunks).toEqual([
      { type: "error", path: [], error: "legacy failure" },
    ]);
  });

  it.each(["critical", "warning", "info"] as const)(
    "round-trips severity %s",
    async (severity) => {
      const chunk = {
        type: "error" as const,
        path: [],
        error: "fatal",
        code: "boom",
        severity,
      };
      expect(await decodeLines(await encodeChunks([chunk]))).toEqual([chunk]);
    },
  );
});
