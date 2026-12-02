import { describe, expect, it, vi } from "vitest";
import type { MessageStatus, ThreadMessage } from "../../types/message";
import { getExternalStoreMessages } from "./external-store-message";
import { fromThreadMessageLike } from "./thread-message-like";
import {
  chunkExternalMessages,
  completeExternalMessageConversion,
  convertExternalMessageCallback,
  convertExternalMessageChunk,
  convertExternalMessages,
  createExternalMessageConversionCache,
  joinExternalMessages,
  type ExternalMessageConverterCallback,
  type ExternalMessageConverterCallbackResult,
  type ExternalMessageConverterMessage,
} from "./external-message-conversion";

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
