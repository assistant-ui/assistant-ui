import { describe, it, expect, vi } from "vitest";
import {
  convertExternalMessages,
  createExternalMessageConversionCache,
} from "./external-message-converter";
import type { useExternalMessageConverter } from "./external-message-converter";
import { isErrorMessageId } from "../../utils/id";

describe("convertExternalMessages", () => {
  it("keeps generated timestamps stable when conversion is invalidated", () => {
    vi.useFakeTimers();

    try {
      type Input = { id: string; text: string };
      const input: Input = { id: "answer", text: "hello" };
      const cache = createExternalMessageConversionCache();
      const callback: useExternalMessageConverter.Callback<Input> = (
        message,
      ) => ({
        id: message.id,
        role: "assistant",
        content: message.text,
      });

      const first = convertExternalMessages(
        [input],
        callback,
        false,
        {},
        cache,
      );
      const firstCreatedAt = first[0]!.createdAt;
      vi.setSystemTime(new Date(firstCreatedAt.getTime() + 1_000));

      const second = convertExternalMessages(
        [input],
        callback,
        false,
        {},
        cache,
      );

      expect(second[0]).not.toBe(first[0]);
      expect(second[0]!.createdAt).toEqual(firstCreatedAt);
    } finally {
      vi.useRealTimers();
    }
  });

  it("preserves explicit source timestamps when conversion is invalidated", () => {
    type Input = { id: string; createdAt: Date };
    const sourceCreatedAt = new Date("2026-01-02T03:04:05.000Z");
    const input: Input = { id: "answer", createdAt: sourceCreatedAt };
    const cache = createExternalMessageConversionCache();
    const callback: useExternalMessageConverter.Callback<Input> = (
      message,
    ) => ({
      id: message.id,
      role: "assistant",
      content: "hello",
      createdAt: message.createdAt,
    });

    const first = convertExternalMessages([input], callback, false, {}, cache);
    const second = convertExternalMessages([input], callback, false, {}, cache);

    expect(second[0]).not.toBe(first[0]);
    expect(first[0]!.createdAt).toBe(sourceCreatedAt);
    expect(second[0]!.createdAt).toBe(sourceCreatedAt);
  });

  it("keeps generated timestamps separate between conversion caches", () => {
    vi.useFakeTimers();

    try {
      const input = { id: "answer" };
      const callback: useExternalMessageConverter.Callback<typeof input> = (
        message,
      ) => ({
        id: message.id,
        role: "assistant",
        content: "hello",
      });
      const first = convertExternalMessages(
        [input],
        callback,
        false,
        {},
        createExternalMessageConversionCache(),
      );
      const firstCreatedAt = first[0]!.createdAt;
      vi.setSystemTime(new Date(firstCreatedAt.getTime() + 1_000));

      const second = convertExternalMessages(
        [input],
        callback,
        false,
        {},
        createExternalMessageConversionCache(),
      );

      expect(second[0]!.createdAt).not.toEqual(firstCreatedAt);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps unchanged messages and rebuilds a replaced one with an opt-in cache", () => {
    type Input = { id: string; role: "user" | "assistant"; text: string };
    const metadata = {};
    const cache = createExternalMessageConversionCache();
    const callback: useExternalMessageConverter.Callback<Input> = (
      message,
    ) => ({
      id: message.id,
      role: message.role,
      content: message.text,
    });
    const question: Input = { id: "question", role: "user", text: "hi" };
    const answer: Input = { id: "answer", role: "assistant", text: "hel" };

    const first = convertExternalMessages(
      [question, answer],
      callback,
      true,
      metadata,
      cache,
    );
    const second = convertExternalMessages(
      [question, { ...answer, text: "hello" }],
      callback,
      true,
      metadata,
      cache,
    );

    expect(second[0]).toBe(first[0]);
    expect(second[1]).not.toBe(first[1]);
    expect(second[1]?.content).toMatchObject([{ type: "text", text: "hello" }]);
  });

  it("invalidates cached messages when the callback or metadata changes", () => {
    const input = { text: "nested" };
    const cache = createExternalMessageConversionCache();
    const withFormat =
      (
        format: (text: string) => string,
      ): useExternalMessageConverter.Callback<typeof input> =>
      (message, metadata) => ({
        id: "nested",
        role: "assistant",
        content: format(message.text),
        metadata: { timing: metadata.messageTiming?.["nested"] },
      });
    const callback = withFormat((text) => text);
    const uppercaseCallback = withFormat((text) => text.toUpperCase());
    const metadata = {};
    const timing = { streamStartTime: 1, totalChunks: 1, toolCallCount: 0 };

    const first = convertExternalMessages(
      [input],
      callback,
      false,
      metadata,
      cache,
    );
    const second = convertExternalMessages(
      [input],
      uppercaseCallback,
      false,
      metadata,
      cache,
    );
    const third = convertExternalMessages(
      [input],
      uppercaseCallback,
      false,
      { messageTiming: { nested: timing } },
      cache,
    );

    expect(second[0]).not.toBe(first[0]);
    expect(second[0]?.content).toMatchObject([
      { type: "text", text: "NESTED" },
    ]);
    expect(third[0]).not.toBe(second[0]);
    expect(third[0]?.metadata).toMatchObject({ timing });
  });

  describe("reasoning part merging", () => {
    it("should merge reasoning parts with the same parentId", () => {
      const messages = [
        {
          id: "msg1",
          role: "assistant" as const,
          content: [
            {
              type: "reasoning" as const,
              text: "First reasoning",
              parentId: "parent1",
            },
          ],
        },
        {
          id: "msg2",
          role: "assistant" as const,
          content: [
            {
              type: "reasoning" as const,
              text: "Second reasoning",
              parentId: "parent1",
            },
          ],
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);
      expect(result[0]!.role).toBe("assistant");

      const reasoningParts = result[0]!.content.filter(
        (p) => p.type === "reasoning",
      );
      expect(reasoningParts).toHaveLength(1);
      expect((reasoningParts[0] as any).text).toBe(
        "First reasoning\n\nSecond reasoning",
      );
      expect((reasoningParts[0] as any).parentId).toBe("parent1");
    });

    it("should keep reasoning parts without parentId separate", () => {
      const messages = [
        {
          id: "msg1",
          role: "assistant" as const,
          content: [{ type: "reasoning" as const, text: "First reasoning" }],
        },
        {
          id: "msg2",
          role: "assistant" as const,
          content: [{ type: "reasoning" as const, text: "Second reasoning" }],
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);

      const reasoningParts = result[0]!.content.filter(
        (p) => p.type === "reasoning",
      );
      expect(reasoningParts).toHaveLength(2);
      expect((reasoningParts[0] as any).text).toBe("First reasoning");
      expect((reasoningParts[1] as any).text).toBe("Second reasoning");
    });

    it("should keep reasoning parts with different parentIds separate", () => {
      const messages = [
        {
          id: "msg1",
          role: "assistant" as const,
          content: [
            {
              type: "reasoning" as const,
              text: "Reasoning for parent1",
              parentId: "parent1",
            },
          ],
        },
        {
          id: "msg2",
          role: "assistant" as const,
          content: [
            {
              type: "reasoning" as const,
              text: "Reasoning for parent2",
              parentId: "parent2",
            },
          ],
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);

      const reasoningParts = result[0]!.content.filter(
        (p) => p.type === "reasoning",
      );
      expect(reasoningParts).toHaveLength(2);
      expect((reasoningParts[0] as any).parentId).toBe("parent1");
      expect((reasoningParts[1] as any).parentId).toBe("parent2");
    });

    it("should still merge tool results with matching tool calls", () => {
      const messages = [
        {
          id: "msg1",
          role: "assistant" as const,
          content: [
            {
              type: "tool-call" as const,
              toolCallId: "tc1",
              toolName: "search",
              args: { query: "test" },
              argsText: '{"query":"test"}',
            },
          ],
        },
        {
          role: "tool" as const,
          toolCallId: "tc1",
          result: { data: "result" },
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);

      const toolCallParts = result[0]!.content.filter(
        (p) => p.type === "tool-call",
      );
      expect(toolCallParts).toHaveLength(1);
      expect((toolCallParts[0] as any).result).toEqual({ data: "result" });
    });

    it("should merge duplicate tool calls by toolCallId across assistant messages", () => {
      const messages = [
        {
          id: "msg1",
          role: "assistant" as const,
          content: [
            {
              type: "tool-call" as const,
              toolCallId: "tc1",
              toolName: "search",
              args: { query: "old" },
              argsText: '{"query":"old"',
            },
          ],
        },
        {
          id: "msg2",
          role: "assistant" as const,
          content: [
            {
              type: "tool-call" as const,
              toolCallId: "tc1",
              toolName: "search",
              args: { query: "new" },
              argsText: '{"query":"new"}',
            },
          ],
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);
      expect(result[0]!.role).toBe("assistant");
      const toolCallParts = result[0]!.content.filter(
        (p) => p.type === "tool-call",
      );
      expect(toolCallParts).toHaveLength(1);
      expect((toolCallParts[0] as any).args).toEqual({ query: "new" });
      expect((toolCallParts[0] as any).argsText).toBe('{"query":"new"}');
    });

    it("keeps a merged tool call in its original content position", () => {
      const messages = [
        {
          role: "assistant" as const,
          content: [
            {
              type: "tool-call" as const,
              toolCallId: "tc1",
              toolName: "search",
              args: { query: "old" },
            },
            { type: "text" as const, text: "after tool" },
          ],
        },
        {
          role: "assistant" as const,
          content: [
            {
              type: "tool-call" as const,
              toolCallId: "tc1",
              toolName: "search",
              args: { query: "new" },
            },
          ],
        },
        {
          role: "tool" as const,
          toolCallId: "tc1",
          result: "found",
        },
      ];

      const result = convertExternalMessages(
        messages,
        (message) => message,
        false,
        {},
      );

      expect(result[0]!.content).toMatchObject([
        {
          type: "tool-call",
          toolCallId: "tc1",
          args: { query: "new" },
          result: "found",
        },
        { type: "text", text: "after tool" },
      ]);
    });

    it("should accept a tool result whose name differs from its call", () => {
      const messages = [
        {
          id: "msg1",
          role: "assistant" as const,
          content: [
            {
              type: "tool-call" as const,
              toolCallId: "call-1",
              toolName: "search",
              args: {},
            },
          ],
        },
        {
          role: "tool" as const,
          toolCallId: "call-1",
          toolName: "other",
          result: "found",
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});
      expect(result[0]!.content[0]).toMatchObject({
        toolName: "search",
        result: "found",
      });
    });

    it("should ignore orphaned tool results without throwing", () => {
      const messages = [
        {
          id: "msg1",
          role: "assistant" as const,
          content: "First response",
        },
        {
          role: "tool" as const,
          toolCallId: "missing-tool-call",
          toolName: "search",
          result: { data: "orphan result" },
        },
        {
          id: "msg2",
          role: "assistant" as const,
          content: "Second response",
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});
      expect(result).toHaveLength(1);
      expect(result[0]!.role).toBe("assistant");

      const textParts = result[0]!.content.filter((p) => p.type === "text");
      expect(textParts).toHaveLength(2);
      expect((textParts[0] as any).text).toBe("First response");
      expect((textParts[1] as any).text).toBe("Second response");
    });
  });

  describe("synthetic error message", () => {
    it("should create synthetic error message when error exists and no messages", () => {
      const messages: never[] = [];
      const callback: useExternalMessageConverter.Callback<never> = (msg) =>
        msg;

      const result = convertExternalMessages(messages, callback, false, {
        error: "API key is missing",
      });

      expect(result).toHaveLength(1);
      expect(result[0]!.role).toBe("assistant");
      expect(result[0]!.content).toHaveLength(0);
      expect(result[0]!.status).toEqual({
        type: "incomplete",
        reason: "error",
        error: "API key is missing",
      });
      expect(isErrorMessageId(result[0]!.id)).toBe(true);
    });

    it("should create synthetic error message when error exists and last message is user", () => {
      const messages = [
        {
          id: "user1",
          role: "user" as const,
          content: "Hello",
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {
        error: { message: "Invalid API key" },
      });

      expect(result).toHaveLength(2);
      expect(result[0]!.role).toBe("user");
      expect(result[1]!.role).toBe("assistant");
      expect(result[1]!.content).toHaveLength(0);
      expect(result[1]!.status).toEqual({
        type: "incomplete",
        reason: "error",
        error: { message: "Invalid API key" },
      });
      expect(isErrorMessageId(result[1]!.id)).toBe(true);
    });

    it("should not create synthetic error message when last message is assistant", () => {
      const messages = [
        {
          id: "user1",
          role: "user" as const,
          content: "Hello",
        },
        {
          id: "assistant1",
          role: "assistant" as const,
          content: "Hi there",
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {
        error: "Connection error",
      });

      expect(result).toHaveLength(2);
      expect(result[0]!.role).toBe("user");
      expect(result[1]!.role).toBe("assistant");
      expect(result[1]!.id).toBe("assistant1");
      expect(result[1]!.status).toMatchObject({
        type: "incomplete",
        reason: "error",
        error: "Connection error",
      });
      expect(isErrorMessageId(result[1]!.id)).toBe(false);
    });

    it("should not create synthetic message when no error", () => {
      const messages = [
        {
          id: "user1",
          role: "user" as const,
          content: "Hello",
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);
      expect(result[0]!.role).toBe("user");
    });
  });

  describe("metadata merging across joined messages", () => {
    it("keeps the final assistant message's metadata after a tool call", () => {
      const messages = [
        {
          id: "a1",
          role: "assistant" as const,
          content: [
            {
              type: "tool-call" as const,
              toolCallId: "t1",
              toolName: "search",
              args: {},
            },
          ],
        },
        {
          role: "tool" as const,
          toolCallId: "t1",
          toolName: "search",
          result: { ok: true },
        },
        {
          id: "a2",
          role: "assistant" as const,
          content: [{ type: "text" as const, text: "final answer" }],
          metadata: {
            unstable_annotations: [{ note: "final" }],
            steps: [{ usage: { promptTokens: 1, completionTokens: 2 } }],
          },
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg as useExternalMessageConverter.Message;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);
      const metadata = result[0]!.metadata as any;
      expect(metadata.unstable_annotations).toEqual([{ note: "final" }]);
      expect(metadata.steps).toEqual([
        { usage: { promptTokens: 1, completionTokens: 2 } },
      ]);
    });

    it("accumulates annotations and data from every joined assistant message", () => {
      const messages = [
        {
          id: "a1",
          role: "assistant" as const,
          content: [{ type: "text" as const, text: "first" }],
          metadata: {
            unstable_annotations: [{ a: 1 }],
            unstable_data: [{ d: 1 }],
          },
        },
        {
          id: "a2",
          role: "assistant" as const,
          content: [{ type: "text" as const, text: "second" }],
          metadata: {
            unstable_annotations: [{ a: 2 }],
            unstable_data: [{ d: 2 }],
          },
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg as useExternalMessageConverter.Message;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);
      const metadata = result[0]!.metadata as any;
      expect(metadata.unstable_annotations).toEqual([{ a: 1 }, { a: 2 }]);
      expect(metadata.unstable_data).toEqual([{ d: 1 }, { d: 2 }]);
    });

    it("keeps the last joined output's timing, dropping earlier timing", () => {
      const messages = [
        {
          id: "a1",
          role: "assistant" as const,
          content: [{ type: "text" as const, text: "first" }],
          metadata: {
            timing: { streamStartTime: 1, totalChunks: 1, toolCallCount: 0 },
          },
        },
        {
          id: "a2",
          role: "assistant" as const,
          content: [{ type: "text" as const, text: "second" }],
          metadata: {
            timing: { streamStartTime: 2, totalChunks: 1, toolCallCount: 0 },
          },
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg as useExternalMessageConverter.Message;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);
      const metadata = result[0]!.metadata as any;
      expect(metadata.timing).toEqual({
        streamStartTime: 2,
        totalChunks: 1,
        toolCallCount: 0,
      });
    });

    it("merges custom across joined outputs, with later keys overwriting earlier ones", () => {
      const messages = [
        {
          id: "a1",
          role: "assistant" as const,
          content: [{ type: "text" as const, text: "first" }],
          metadata: {
            custom: { author: "agent-a", branch: "main" },
          },
        },
        {
          id: "a2",
          role: "assistant" as const,
          content: [{ type: "text" as const, text: "second" }],
          metadata: {
            custom: { author: "agent-b" },
          },
        },
      ];

      const callback: useExternalMessageConverter.Callback<
        (typeof messages)[number]
      > = (msg) => msg as useExternalMessageConverter.Message;

      const result = convertExternalMessages(messages, callback, false, {});

      expect(result).toHaveLength(1);
      const metadata = result[0]!.metadata as any;
      expect(metadata.custom).toEqual({ author: "agent-b", branch: "main" });
    });
  });

  describe("message list entries that are not objects", () => {
    it("drops them and converts the rest of the list", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        type Input = { id: string; role: "user"; content: string };
        const message: Input = { id: "m1", role: "user", content: "hi" };
        // the list is whatever the backend sent, not what the type says
        const messages = [
          "Good morning",
          42,
          true,
          null,
          undefined,
          message,
        ] as unknown as Input[];
        const callback = vi.fn<useExternalMessageConverter.Callback<Input>>(
          (msg) => msg,
        );
        const metadata = {};

        for (const cache of [
          undefined,
          createExternalMessageConversionCache(),
        ]) {
          callback.mockClear();
          warn.mockClear();
          const convert = () =>
            convertExternalMessages(messages, callback, false, metadata, cache);
          const first = convert();
          const second = convert();

          for (const result of [first, second]) {
            expect(result).toHaveLength(1);
            expect(result[0]!.id).toBe("m1");
          }
          expect(callback.mock.calls.map(([input]) => input)).toEqual(
            cache ? [message] : [message, message],
          );

          // a single warning for each cache, or for each list when uncached
          expect(warn).toHaveBeenCalledTimes(1);
          expect(warn).toHaveBeenCalledWith(
            'External message converter: dropping a message that is not an object ("Good morning").',
          );
        }
      } finally {
        warn.mockRestore();
      }
    });
  });

  describe("invalid converter output", () => {
    it("throws a descriptive error when the callback returns undefined", () => {
      const messages = [{ id: "m1", type: "remove" }];
      const callback = (() =>
        undefined) as unknown as useExternalMessageConverter.Callback<
        (typeof messages)[number]
      >;

      expect(() =>
        convertExternalMessages(messages, callback, false, {}),
      ).toThrowError(
        /returned an invalid message \(undefined\) for input \{"id":"m1","type":"remove"\}/,
      );
    });

    it("throws a descriptive error when the callback returns an array containing undefined", () => {
      const messages = [{ id: "m1", role: "user" as const, content: "hi" }];
      const callback = ((msg: (typeof messages)[number]) => [
        msg,
        undefined,
      ]) as unknown as useExternalMessageConverter.Callback<
        (typeof messages)[number]
      >;

      expect(() =>
        convertExternalMessages(messages, callback, false, {}),
      ).toThrowError(/returned an invalid message \(undefined\)/);
    });

    it("throws a descriptive error when the callback returns an unsupported role", () => {
      const messages = [{ id: "m1", role: "user" as const, content: "hi" }];
      const callback = (() => ({
        role: "other",
        content: "hi",
      })) as unknown as useExternalMessageConverter.Callback<
        (typeof messages)[number]
      >;

      expect(() =>
        convertExternalMessages(messages, callback, false, {}),
      ).toThrowError(/returned an invalid message \(\{"role":"other"/);
    });

    it("throws a descriptive error when the callback returns a message without content", () => {
      const messages = [{ id: "m1", role: "user" as const, content: "hi" }];
      const callback = (() => ({
        role: "user",
      })) as unknown as useExternalMessageConverter.Callback<
        (typeof messages)[number]
      >;

      expect(() =>
        convertExternalMessages(messages, callback, false, {}),
      ).toThrowError(/returned an invalid message \(\{"role":"user"\}\)/);
    });
  });
});
