import { describe, expect, it, vi } from "vitest";
import type { MessageStatus, ThreadMessage } from "../../types/message";
import { createMessageConverter } from "../../react/runtimes/createMessageConverter";
import { getExternalStoreMessages } from "./external-store-message";
import { fromThreadMessageLike } from "./thread-message-like";
import {
  chunkExternalMessages,
  completeExternalMessageConversion,
  convertExternalMessageCallback,
  convertExternalMessageChunk,
  convertExternalMessages,
  createExternalMessageConversionCache,
  createExternalMessageMetadataKey,
  joinExternalMessages,
  type ExternalMessageConverterCallback,
  type ExternalMessageConverterCallbackResult,
  type ExternalMessageConverterMessage,
  type ExternalMessageConverterMetadata,
} from "./external-message-conversion";

describe("converted original-message provenance", () => {
  it("returns the stored input from both a converted message and its part", () => {
    type Stored = { kind: "stored"; id: string; body: string };
    const converter = createMessageConverter<Stored>((message) => ({
      role: "user",
      id: message.id,
      content: [{ type: "text", text: message.body }],
    }));
    const stored: Stored = { kind: "stored", id: "m1", body: "hi" };
    const [message] = converter.toThreadMessages([stored]);

    expect(converter.toOriginalMessages(message!)[0]).toBe(stored);
    expect(converter.toOriginalMessages(message!.content[0]!)[0]).toBe(stored);
  });

  it("keeps each joined output bound to only its stored input", () => {
    type Stored = { kind: string; body: string };
    const first: Stored = { kind: "first", body: "first" };
    const second: Stored = { kind: "second", body: "second" };
    const converter = createMessageConverter<Stored>((message) => {
      const content = [{ type: "text" as const, text: message.body }];
      if (message === first) {
        return [
          { role: "assistant", content },
          { role: "assistant", content },
        ];
      }
      return { role: "assistant", content };
    });
    const [message] = converter.toThreadMessages([first, second]);

    expect(converter.toOriginalMessages(message!)).toEqual([first, second]);
    expect(converter.toOriginalMessages(message!.content[0]!)[0]).toBe(first);
    expect(converter.toOriginalMessages(message!.content[1]!)[0]).toBe(first);
    expect(converter.toOriginalMessages(message!.content[2]!)[0]).toBe(second);
  });

  it("keeps source bindings when reusing cached chunks", () => {
    type Stored = { body: string };
    const first: Stored = { body: "first" };
    const second: Stored = { body: "second" };
    const messages = [first, second];
    const metadata = {};
    const cache = createExternalMessageConversionCache<Stored>();
    const callback: ExternalMessageConverterCallback<Stored> = (message) => ({
      role: "assistant",
      content: [{ type: "text", text: message.body }],
    });
    const initial = convertExternalMessages(
      messages,
      callback,
      false,
      metadata,
      undefined,
      cache,
    );
    const reused = convertExternalMessages(
      messages,
      callback,
      false,
      metadata,
      undefined,
      cache,
    );

    expect(reused[0]).toBe(initial[0]);
    expect(getExternalStoreMessages(reused[0]!.content[0]!)[0]).toBe(first);
    expect(getExternalStoreMessages(reused[0]!.content[1]!)[0]).toBe(second);
  });

  it("preserves all sources when tool-call parts and results merge", () => {
    type Stored = { kind: "call" | "update" | "result" };
    const call: Stored = { kind: "call" };
    const update: Stored = { kind: "update" };
    const result: Stored = { kind: "result" };
    const converter = createMessageConverter<Stored>((message) => {
      if (message.kind === "result") {
        return { role: "tool", toolCallId: "call-1", result: "done" };
      }
      return {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "search",
            args: { kind: message.kind },
          },
        ],
      };
    });
    const [message] = converter.toThreadMessages([call, update, result]);
    const sources = converter.toOriginalMessages(message!.content[0]!);

    expect(sources).toEqual([call, update, result]);
    expect(sources[0]).toBe(call);
    expect(sources[1]).toBe(update);
    expect(sources[2]).toBe(result);
  });

  it("preserves all sources when reasoning parts merge", () => {
    type Stored = { text: string };
    const first: Stored = { text: "first" };
    const second: Stored = { text: "second" };
    const converter = createMessageConverter<Stored>((message) => ({
      role: "assistant",
      content: [
        { type: "reasoning", parentId: "reasoning-1", text: message.text },
      ],
    }));
    const [message] = converter.toThreadMessages([first, second]);
    const sources = converter.toOriginalMessages(message!.content[0]!);

    expect(sources).toEqual([first, second]);
    expect(sources[0]).toBe(first);
    expect(sources[1]).toBe(second);
  });
});

describe("joined assistant status", () => {
  it("keeps run identity when joining assistant chunks", () => {
    const joined = joinExternalMessages([
      { role: "assistant", content: "First", metadata: { runId: "run-1" } },
      { role: "assistant", content: "Second", metadata: { runId: "run-1" } },
    ]);

    expect(joined.metadata?.runId).toBe("run-1");
  });

  it.each([
    { status: { type: "running" }, isRunning: true },
    { status: { type: "complete", reason: "stop" }, isRunning: false },
    {
      status: { type: "incomplete", reason: "error", error: "failed" },
      isRunning: false,
    },
    { status: undefined, isRunning: true },
  ] satisfies { status: MessageStatus | undefined; isRunning: boolean }[])(
    "uses the tail status $status with isRunning=$isRunning",
    ({ status, isRunning }) => {
      const result = convertExternalMessageChunk(
        {
          inputs: [],
          outputs: [
            {
              id: "first",
              role: "assistant",
              content: "First step",
              status: { type: "complete", reason: "unknown" },
            },
            { id: "second", role: "assistant", content: "Next step", status },
          ],
        },
        0,
        1,
        isRunning,
        undefined,
      );
      expect(result.status).toMatchObject(status ?? { type: "running" });
      expect(result.id).toBe("first");
      expect(result.content).toMatchObject([
        { type: "text", text: "First step" },
        { type: "text", text: "Next step" },
      ]);
    },
  );

  it("takes a running status from a tail whose content has not arrived yet", () => {
    const result = joinExternalMessages([
      {
        role: "assistant",
        content: "First step",
        status: { type: "complete", reason: "stop" },
      },
      { role: "assistant", content: [], status: { type: "running" } },
    ]);
    expect(result.status).toEqual({ type: "running" });
  });
});

describe("completeExternalMessageConversion", () => {
  it.each([false, 0, ""])(
    "adds an assistant message for the falsy error payload %j",
    (error) => {
      const result = completeExternalMessageConversion([], error);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        role: "assistant",
        status: { type: "incomplete", reason: "error", error },
      });
    },
  );

  it("adds no assistant message for a null error", () => {
    expect(completeExternalMessageConversion([], null)).toHaveLength(0);
  });
});

describe("convertExternalMessageCallback", () => {
  it("keeps the input preview in conversion errors on a code point boundary", () => {
    const prefix = "a".repeat(198);
    expect(() =>
      convertExternalMessageCallback(
        prefix + "😀more",
        () => null as never,
        {},
      ),
    ).toThrow(`for input "${prefix}…`);
  });

  it.each([
    ["a missing toolCallId", { role: "tool", result: "ok" }],
    ["an empty toolCallId", { role: "tool", toolCallId: "", result: "ok" }],
  ])("warns and drops a tool message with %s", (_label, message) => {
    const input = { id: "m1" };
    const callback = (() =>
      message) as unknown as ExternalMessageConverterCallback<typeof input>;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const result = convertExternalMessageCallback(input, callback, {});
      expect(result.outputs).toHaveLength(0);
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0]![0]).toMatch(
        /dropping a tool result without a toolCallId/,
      );
    } finally {
      warn.mockRestore();
    }
  });
});

describe("joinExternalMessages", () => {
  it("keeps converter outputs available when joining without chunk sources", () => {
    const call = {
      role: "assistant" as const,
      content: [
        {
          type: "tool-call" as const,
          toolCallId: "call-1",
          toolName: "search",
          args: {},
        },
      ],
    };
    const result = {
      role: "tool" as const,
      toolCallId: "call-1",
      result: "done",
    };
    const message = convertExternalMessageChunk(
      { inputs: [], outputs: [call, result] },
      0,
      1,
      false,
      undefined,
    );

    expect(getExternalStoreMessages(message.content[0]!)).toEqual([
      call,
      result,
    ]);
  });

  it("preserves part ids when joining assistant messages and a tool result", () => {
    const result = joinExternalMessages([
      {
        role: "assistant",
        content: [
          { type: "text", id: "intro", text: "Checking the weather" },
          {
            type: "reasoning",
            id: "first-reasoning",
            parentId: "forecast",
            text: "Check the forecast",
          },
          {
            type: "tool-call",
            toolCallId: "weather-call",
            toolName: "weather",
            args: {},
          },
        ],
      },
      { role: "tool", toolCallId: "weather-call", result: "Sunny" },
      {
        role: "assistant",
        content: [
          {
            type: "reasoning",
            id: "second-reasoning",
            parentId: "forecast",
            text: "Summarize the forecast",
          },
          { type: "text", id: "answer", text: "It will be sunny" },
        ],
      },
    ]);

    expect(result.content).toMatchObject([
      { type: "text", id: "intro" },
      {
        type: "reasoning",
        id: "first-reasoning",
        text: "Check the forecast\n\nSummarize the forecast",
      },
      { type: "tool-call", toolCallId: "weather-call", result: "Sunny" },
      { type: "text", id: "answer" },
    ]);
  });

  it("passes model content from a tool result to its call", () => {
    const modelContent = [
      { type: "file" as const, data: "aW1hZ2U=", mediaType: "image/png" },
    ];
    const result = joinExternalMessages([
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "image",
            toolName: "image",
            args: {},
          },
        ],
      },
      { role: "tool", toolCallId: "image", result: "done", modelContent },
    ]);
    expect(result.content[0]).toMatchObject({ result: "done", modelContent });
  });

  it("keeps the call's model content when the result omits it", () => {
    const modelContent = [
      { type: "file" as const, data: "aW1hZ2U=", mediaType: "image/png" },
    ];
    const result = joinExternalMessages([
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "image",
            toolName: "image",
            args: {},
            modelContent,
          },
        ],
      },
      { role: "tool", toolCallId: "image", result: "done" },
    ]);
    expect(result.content[0]).toMatchObject({ result: "done", modelContent });
  });

  it.each(["omitted", "replacement", "empty"] as const)(
    "handles a tool result with %s nested messages",
    (mode) => {
      const nested = fromThreadMessageLike(
        { role: "assistant", content: "Nested answer" },
        "nested",
        { type: "complete", reason: "stop" },
      );
      const replacement = fromThreadMessageLike(
        { role: "assistant", content: "Updated answer" },
        "updated",
        { type: "complete", reason: "stop" },
      );
      const transcript = [nested];
      const incoming = mode === "replacement" ? [replacement] : [];
      const result = joinExternalMessages([
        {
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "delegate",
              toolName: "delegate",
              args: {},
              messages: transcript,
            },
          ],
        },
        {
          role: "tool",
          toolCallId: "delegate",
          result: "done",
          ...(mode === "omitted" ? {} : { messages: incoming }),
        },
      ]);
      expect(result.content[0]).toMatchObject({
        result: "done",
        messages: mode === "omitted" ? transcript : incoming,
      });
      expect(transcript).toEqual([nested]);
    },
  );

  it.each([
    {
      name: "spans every settled member",
      first: { startedAt: 1_000, completedAt: 2_000 },
      second: { startedAt: 3_000, completedAt: 5_000 },
      expected: { startedAt: 1_000, completedAt: 5_000 },
    },
    {
      name: "drops the finish while a member runs",
      first: { startedAt: 1_000, completedAt: 2_000 },
      second: { startedAt: 3_000 },
      expected: { startedAt: 1_000 },
    },
    {
      name: "keeps the only recorded timing",
      first: { startedAt: 1_000, completedAt: 2_000 },
      second: undefined,
      expected: { startedAt: 1_000, completedAt: 2_000 },
    },
  ])("merges reasoning timing that $name", ({ first, second, expected }) => {
    const result = joinExternalMessages([
      {
        role: "assistant",
        content: [
          { type: "reasoning", text: "a", parentId: "r", timing: first },
        ],
      },
      {
        role: "assistant",
        content: [
          {
            type: "reasoning",
            text: "b",
            parentId: "r",
            ...(second && { timing: second }),
          },
        ],
      },
    ]);
    expect(result.content).toHaveLength(1);
    expect(result.content[0]).toMatchObject({
      type: "reasoning",
      text: "a\n\nb",
    });
    expect((result.content[0] as { timing?: unknown }).timing).toEqual(
      expected,
    );
  });

  it("preserves strict equality for malformed numeric tool-call IDs", () => {
    const messages = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: 1,
            toolName: "search",
            args: { query: "old" },
          },
        ],
      },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: 1,
            toolName: "search",
            args: { query: "new" },
          },
        ],
      },
    ] as unknown as ExternalMessageConverterMessage[];

    expect(joinExternalMessages(messages).content).toMatchObject([
      {
        type: "tool-call",
        toolCallId: 1,
        args: { query: "new" },
      },
    ]);
  });

  it("settles a preliminary tool call when its tool message lands", () => {
    const messages = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "bash",
            args: {},
            result: "partial output",
            isPreliminary: true,
          },
        ],
      },
      {
        role: "tool",
        toolCallId: "call-1",
        toolName: "bash",
        result: "final output",
      },
    ] as unknown as ExternalMessageConverterMessage[];

    const [part] = joinExternalMessages(messages).content;
    expect(part).toMatchObject({ type: "tool-call", result: "final output" });
    expect(part).not.toHaveProperty("isPreliminary");
  });

  it("does not merge malformed NaN tool-call IDs", () => {
    const messages = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: Number.NaN,
            toolName: "search",
            args: { query: "first" },
          },
          {
            type: "tool-call",
            toolCallId: Number.NaN,
            toolName: "search",
            args: { query: "second" },
          },
        ],
      },
      { role: "tool", toolCallId: Number.NaN, result: "found" },
    ] as unknown as ExternalMessageConverterMessage[];

    const result = joinExternalMessages(messages);

    expect(result.content).toMatchObject([
      { type: "tool-call", args: { query: "first" } },
      { type: "tool-call", args: { query: "second" } },
    ]);
    expect(result.content[0]).not.toHaveProperty("result");
    expect(result.content[1]).not.toHaveProperty("result");
  });

  it.each([undefined, "", "  "])(
    "joins reasoning parts that share a parentId when one has text %j",
    (text) => {
      const messages = [
        {
          role: "assistant",
          content: [
            {
              type: "reasoning",
              unstable_summary: "Planning",
              text,
              parentId: "r",
            },
            { type: "reasoning", text: "step 1", parentId: "r" },
            {
              type: "reasoning",
              unstable_summary: "Checking",
              text,
              parentId: "r",
            },
          ],
        },
      ] as unknown as ExternalMessageConverterMessage[];

      expect(joinExternalMessages(messages).content).toEqual([
        expect.objectContaining({ type: "reasoning", text: "step 1" }),
      ]);
    },
  );
});

describe("chunkExternalMessages", () => {
  it("keeps adjacent assistant messages from different runs separate", () => {
    const old = { id: "old" };
    const replacement = { id: "replacement" };
    const chunks = chunkExternalMessages([
      {
        input: old,
        outputs: [
          { role: "assistant", content: "old", metadata: { runId: "old-run" } },
        ],
      },
      {
        input: replacement,
        outputs: [
          { role: "assistant", content: "new", metadata: { runId: "new-run" } },
        ],
      },
    ]);

    expect(chunks).toHaveLength(2);
    expect(chunks.map((chunk) => chunk.inputs)).toEqual([[old], [replacement]]);
  });

  it("keeps a tool result with a non-joining assistant before starting the next chunk", () => {
    const toolCall = {};
    const toolResult = {};
    const answer = {};
    const callbackResults: ExternalMessageConverterCallbackResult<object>[] = [
      {
        input: toolCall,
        outputs: [
          {
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId: "call-1",
                toolName: "search",
                args: {},
              },
            ],
            convertConfig: { joinStrategy: "none" },
          },
        ],
      },
      {
        input: toolResult,
        outputs: [
          {
            role: "tool",
            toolCallId: "call-1",
            toolName: "search",
            result: "result",
          },
        ],
      },
      {
        input: answer,
        outputs: [{ role: "assistant", content: "answer" }],
      },
    ];

    const chunks = chunkExternalMessages(callbackResults);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]?.inputs).toEqual([toolCall, toolResult]);
    expect(chunks[0]?.outputs).toEqual([
      callbackResults[0]?.outputs[0],
      callbackResults[1]?.outputs[0],
    ]);
    expect(chunks[1]?.inputs).toEqual([answer]);
  });

  it("keeps a voice assistant transcript out of the neighbouring assistant chunks", () => {
    const typed = {};
    const spoken = {};
    const spokenAgain = {};
    const typedAgain = {};
    const callbackResults: ExternalMessageConverterCallbackResult<object>[] = [
      { input: typed, outputs: [{ role: "assistant", content: "typed" }] },
      {
        input: spoken,
        outputs: [
          {
            role: "assistant",
            content: "spoken",
            metadata: { modality: "voice" },
          },
        ],
      },
      {
        input: spokenAgain,
        outputs: [
          {
            role: "assistant",
            content: "spoken again",
            metadata: { modality: "voice" },
          },
        ],
      },
      {
        input: typedAgain,
        outputs: [{ role: "assistant", content: "typed again" }],
      },
    ];

    const chunks = chunkExternalMessages(callbackResults);

    expect(chunks.map((chunk) => chunk.inputs)).toEqual([
      [typed],
      [spoken],
      [spokenAgain],
      [typedAgain],
    ]);
  });
});

describe("convertExternalMessageChunk", () => {
  it("keeps an ended outer run running for a background tool call", () => {
    const nestedAssistant: ThreadMessage = {
      id: "nested-assistant",
      createdAt: new Date(0),
      role: "assistant",
      content: [],
      status: { type: "running" },
      metadata: {
        unstable_state: {},
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
    };
    const result = convertExternalMessageChunk(
      {
        inputs: [{}],
        outputs: [
          {
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolName: "delegate",
                args: {},
                messages: [nestedAssistant],
              },
            ],
          },
        ],
      },
      0,
      1,
      false,
      undefined,
    );

    expect(result.status).toMatchObject({ type: "running" });
  });

  it("preserves assistant message modality", () => {
    const result = convertExternalMessageChunk(
      {
        inputs: [{}],
        outputs: [
          {
            role: "assistant",
            content: "Spoken reply",
            metadata: { modality: "voice" },
          },
        ],
      },
      0,
      1,
      false,
      undefined,
    );

    expect(result.metadata.modality).toBe("voice");
  });

  it("keeps separate tool calls without IDs", () => {
    const result = convertExternalMessageChunk(
      {
        inputs: [{}],
        outputs: [
          {
            role: "assistant",
            content: [
              { type: "tool-call", toolName: "weather", args: {} },
              { type: "tool-call", toolName: "search", args: {} },
            ],
          },
        ],
      },
      0,
      1,
      false,
      undefined,
    );

    expect(result.content).toMatchObject([
      { type: "tool-call", toolName: "weather" },
      { type: "tool-call", toolName: "search" },
    ]);
    const calls = result.content.filter((part) => part.type === "tool-call");
    expect(calls[0]!.toolCallId).not.toBe(calls[1]!.toolCallId);
    expect(calls.map((call) => call.toolCallId)).not.toContain("");
  });

  it("keeps separate tool calls with empty IDs", () => {
    const result = convertExternalMessageChunk(
      {
        inputs: [{}],
        outputs: [
          {
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId: "",
                toolName: "weather",
                args: {},
              },
              {
                type: "tool-call",
                toolCallId: "",
                toolName: "search",
                args: {},
              },
            ],
          },
        ],
      },
      0,
      1,
      false,
      undefined,
    );

    expect(result.content).toMatchObject([
      { type: "tool-call", toolName: "weather" },
      { type: "tool-call", toolName: "search" },
    ]);
    const calls = result.content.filter((part) => part.type === "tool-call");
    expect(calls[0]?.toolCallId).not.toBe(calls[1]?.toolCallId);
    expect(calls.map((call) => call.toolCallId)).not.toContain("");
  });

  it("gives a message with a non-string id a positional fallback id", () => {
    const chunk = {
      inputs: [{}],
      outputs: [
        { id: 5 as unknown as string, role: "user" as const, content: "hi" },
      ],
    };
    const generatedFallbackMessages = new WeakSet<object>();
    const first = convertExternalMessageChunk(chunk, 0, 1, false, undefined, {
      message: undefined,
      generatedFallbackMessages,
    });
    const moved = convertExternalMessageChunk(chunk, 1, 2, false, undefined, {
      message: first,
      generatedFallbackMessages,
    });

    expect(first.id).toBe("__external_store_fallback_0");
    expect(moved.id).toBe("__external_store_fallback_1");
  });

  it("reuses a cached message when the error status is unchanged", () => {
    const input = {};
    const chunk = {
      inputs: [input],
      outputs: [{ role: "assistant" as const, content: "failed" }],
    };
    const generatedFallbackMessages = new WeakSet<object>();
    const first = convertExternalMessageChunk(
      chunk,
      0,
      1,
      false,
      { message: "failed" },
      { message: undefined, generatedFallbackMessages },
    );

    const second = convertExternalMessageChunk(
      chunk,
      0,
      1,
      true,
      { message: "failed" },
      { message: first, generatedFallbackMessages },
    );

    expect(second).toBe(first);
  });

  it("replaces a cached complete status after cancellation", () => {
    const input = {};
    const chunk = {
      inputs: [input],
      outputs: [{ id: "m1", role: "assistant" as const, content: "partial" }],
    };
    const cancelled = new Set(["m1"]);
    const generatedFallbackMessages = new WeakSet<object>();
    const first = convertExternalMessageChunk(chunk, 0, 1, false, undefined, {
      message: undefined,
      generatedFallbackMessages,
    });

    const second = convertExternalMessageChunk(
      chunk,
      0,
      1,
      false,
      undefined,
      { message: first, generatedFallbackMessages },
      cancelled,
    );

    expect(first.status).toMatchObject({ type: "complete", reason: "unknown" });
    expect(second).not.toBe(first);
    expect(second.status).toMatchObject({
      type: "incomplete",
      reason: "cancelled",
    });

    const failed = convertExternalMessageChunk(
      chunk,
      0,
      1,
      false,
      "failed",
      { message: second, generatedFallbackMessages },
      cancelled,
    );
    expect(failed.status).toMatchObject({
      type: "incomplete",
      reason: "error",
      error: "failed",
    });
  });

  it("cancels a joined chunk when any joined message was stopped", () => {
    const generatedFallbackMessages = new WeakSet<object>();
    const result = convertExternalMessageChunk(
      {
        inputs: [{}, {}],
        outputs: [
          { id: "m1", role: "assistant" as const, content: "first" },
          { id: "m2", role: "assistant" as const, content: "second" },
        ],
      },
      0,
      1,
      false,
      undefined,
      { message: undefined, generatedFallbackMessages },
      new Set(["m2"]),
    );

    expect(result.status).toMatchObject({
      type: "incomplete",
      reason: "cancelled",
    });
  });

  it("cancels an earlier message that is no longer the last one", () => {
    const cancelled = new Set(["m1"]);
    const generatedFallbackMessages = new WeakSet<object>();
    const build = (id: string, idx: number) =>
      convertExternalMessageChunk(
        {
          inputs: [{}],
          outputs: [{ id, role: "assistant" as const, content: "text" }],
        },
        idx,
        2,
        false,
        undefined,
        { message: undefined, generatedFallbackMessages },
        cancelled,
      );

    expect(build("m1", 0).status).toMatchObject({
      type: "incomplete",
      reason: "cancelled",
    });
    expect(build("m2", 1).status).toMatchObject({
      type: "complete",
      reason: "unknown",
    });
  });
});

describe("external message source identity", () => {
  it.each(["user", "assistant"] as const)(
    "refreshes %s sources when a converter reuses its output",
    (role) => {
      const output = { id: "message", role, content: "unchanged" };
      const callback = vi.fn(() => output);
      const metadata = {};
      const cache = createExternalMessageConversionCache<{ version: number }>();
      const firstSource = { version: 1 };
      const secondSource = { version: 2 };
      const convert = (source: { version: number }) =>
        convertExternalMessages(
          [source],
          callback,
          false,
          metadata,
          undefined,
          cache,
        )[0]!;
      const first = convert(firstSource);
      expect(convert(firstSource)).toBe(first);
      expect(callback).toHaveBeenCalledTimes(1);
      const second = convert(secondSource);
      expect(getExternalStoreMessages(second)).toEqual([secondSource]);
      expect(getExternalStoreMessages(first)).toEqual([firstSource]);
      expect(convert(secondSource)).toBe(second);
      expect(callback).toHaveBeenCalledTimes(2);
    },
  );
});

describe("createExternalMessageMetadataKey", () => {
  type Message = { id: string };
  type Metadata = { streaming?: Message; tags?: Record<string, string[]> };
  const getKey = () => {
    const key = createExternalMessageMetadataKey<Message>([
      {
        select: (message, metadata) =>
          (metadata as Metadata).streaming === message || undefined,
      },
      {
        select: (message, metadata) =>
          (metadata as Metadata).tags?.[message.id],
        isEqual: (previous, current) =>
          JSON.stringify(previous) === JSON.stringify(current),
      },
    ]);
    return (message: Message, metadata: Metadata) =>
      key(message, metadata as ExternalMessageConverterMetadata);
  };

  it("shares one key across messages whose selectors all return undefined", () => {
    const key = getKey();
    const a = { id: "a" };
    const b = { id: "b" };
    expect(key(a, {})).toBe(key(b, { tags: {} }));
  });

  it("keeps a message's key while every selected value is equal", () => {
    const key = getKey();
    const a = { id: "a" };
    const first = key(a, { streaming: a, tags: { a: ["x"] } });

    expect(key(a, { streaming: a, tags: { a: ["x"] } })).toBe(first);
    expect(key(a, { streaming: a })).not.toBe(first);
    expect(key(a, { tags: { a: ["x"] } })).not.toBe(key(a, {}));
  });

  it("issues a new key when a selected value changes", () => {
    const key = getKey();
    const a = { id: "a" };
    const first = key(a, { tags: { a: ["x"] } });
    const second = key(a, { tags: { a: ["y"] } });

    expect(second).not.toBe(first);
    expect(key(a, { tags: { a: ["y"] } })).toBe(second);
  });

  it("calls isEqual as a method of its selector", () => {
    const selector = {
      precision: 1,
      select: (_message: Message, metadata: ExternalMessageConverterMetadata) =>
        (metadata as { value?: number }).value,
      isEqual(previous: unknown, current: unknown) {
        return Math.abs(Number(previous) - Number(current)) < this.precision;
      },
    };
    const key = createExternalMessageMetadataKey<Message>([selector]);
    const a = { id: "a" };
    const first = key(a, { value: 1 } as ExternalMessageConverterMetadata);

    expect(key(a, { value: 1.5 } as ExternalMessageConverterMetadata)).toBe(
      first,
    );
  });
});
