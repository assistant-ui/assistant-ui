import { describe, it, expect, vi } from "vitest";
import {
  convertExternalMessages,
  createExternalMessageConversionCache,
} from "./external-message-converter";
import type { useExternalMessageConverter } from "./external-message-converter";
import { isErrorMessageId } from "../../utils/id";

const convert = (
  messages: useExternalMessageConverter.Message[],
  metadata: useExternalMessageConverter.Metadata = {},
) => convertExternalMessages(messages, (msg) => msg, false, metadata);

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
    it.each([
      {
        name: "merges reasoning parts with the same parentId",
        messages: [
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
        ],
        expected: [
          { text: "First reasoning\n\nSecond reasoning", parentId: "parent1" },
        ],
      },
      {
        name: "keeps reasoning parts without parentId separate",
        messages: [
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
        ],
        expected: [{ text: "First reasoning" }, { text: "Second reasoning" }],
      },
      {
        name: "keeps reasoning parts with different parentIds separate",
        messages: [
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
        ],
        expected: [
          { text: "Reasoning for parent1", parentId: "parent1" },
          { text: "Reasoning for parent2", parentId: "parent2" },
        ],
      },
    ])("$name", ({ messages, expected }) => {
      const result = convert(messages as useExternalMessageConverter.Message[]);

      expect(result).toHaveLength(1);
      expect(result[0]!.role).toBe("assistant");
      const reasoningParts = result[0]!.content.filter(
        (p) => p.type === "reasoning",
      );
      expect(reasoningParts).toHaveLength(expected.length);
      expect(reasoningParts).toMatchObject(expected);
    });

    it("should still merge tool results with matching tool calls", () => {
      const result = convert([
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
      ]);

      expect(result).toHaveLength(1);

      const toolCallParts = result[0]!.content.filter(
        (p) => p.type === "tool-call",
      );
      expect(toolCallParts).toHaveLength(1);
      expect((toolCallParts[0] as any).result).toEqual({ data: "result" });
    });

    it("should merge duplicate tool calls by toolCallId across assistant messages", () => {
      const result = convert([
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
      ]);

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
      const result = convert([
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
      ]);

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
      const result = convert([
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
      ]);

      expect(result[0]!.content[0]).toMatchObject({
        toolName: "search",
        result: "found",
      });
    });

    it("should ignore orphaned tool results without throwing", () => {
      const result = convert([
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
      ]);

      expect(result).toHaveLength(1);
      expect(result[0]!.role).toBe("assistant");

      const textParts = result[0]!.content.filter((p) => p.type === "text");
      expect(textParts).toHaveLength(2);
      expect((textParts[0] as any).text).toBe("First response");
      expect((textParts[1] as any).text).toBe("Second response");
    });
  });

  describe("synthetic error message", () => {
    it.each([
      {
        name: "creates a synthetic error message when error exists and no messages",
        messages: [] as useExternalMessageConverter.Message[],
        metadata: { error: "API key is missing" },
        expectedRoles: ["assistant"],
        expectedError: {
          synthetic: true,
          status: {
            type: "incomplete",
            reason: "error",
            error: "API key is missing",
          },
        },
      },
      {
        name: "creates a synthetic error message when error exists and last message is user",
        messages: [{ id: "user1", role: "user" as const, content: "Hello" }],
        metadata: { error: { message: "Invalid API key" } },
        expectedRoles: ["user", "assistant"],
        expectedError: {
          synthetic: true,
          status: {
            type: "incomplete",
            reason: "error",
            error: { message: "Invalid API key" },
          },
        },
      },
      {
        name: "does not create a synthetic error message when last message is assistant",
        messages: [
          { id: "user1", role: "user" as const, content: "Hello" },
          { id: "assistant1", role: "assistant" as const, content: "Hi there" },
        ],
        metadata: { error: "Connection error" },
        expectedRoles: ["user", "assistant"],
        expectedError: {
          synthetic: false,
          id: "assistant1",
          status: {
            type: "incomplete",
            reason: "error",
            error: "Connection error",
          },
        },
      },
      {
        name: "does not create a synthetic message when no error",
        messages: [{ id: "user1", role: "user" as const, content: "Hello" }],
        metadata: {},
        expectedRoles: ["user"],
        expectedError: undefined,
      },
    ])("$name", ({ messages, metadata, expectedRoles, expectedError }) => {
      const result = convert(
        messages as useExternalMessageConverter.Message[],
        metadata,
      );

      expect(result.map((message) => message.role)).toEqual(expectedRoles);
      if (!expectedError) return;

      const last = result.at(-1)!;
      expect(isErrorMessageId(last.id)).toBe(expectedError.synthetic);
      if (expectedError.synthetic) {
        expect(last.content).toHaveLength(0);
        expect(last.status).toEqual(expectedError.status);
      } else {
        expect(last.id).toBe(expectedError.id);
        expect(last.status).toMatchObject(expectedError.status);
      }
    });
  });

  describe("metadata merging across joined messages", () => {
    it.each([
      {
        name: "keeps the final assistant message's metadata after a tool call",
        messages: [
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
        ],
        expected: {
          unstable_annotations: [{ note: "final" }],
          steps: [{ usage: { promptTokens: 1, completionTokens: 2 } }],
        },
      },
      {
        name: "accumulates annotations and data from every joined assistant message",
        messages: [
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
        ],
        expected: {
          unstable_annotations: [{ a: 1 }, { a: 2 }],
          unstable_data: [{ d: 1 }, { d: 2 }],
        },
      },
      {
        name: "keeps the last joined output's timing, dropping earlier timing",
        messages: [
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
        ],
        expected: {
          timing: { streamStartTime: 2, totalChunks: 1, toolCallCount: 0 },
        },
      },
      {
        name: "merges custom across joined outputs, with later keys overwriting earlier ones",
        messages: [
          {
            id: "a1",
            role: "assistant" as const,
            content: [{ type: "text" as const, text: "first" }],
            metadata: { custom: { author: "agent-a", branch: "main" } },
          },
          {
            id: "a2",
            role: "assistant" as const,
            content: [{ type: "text" as const, text: "second" }],
            metadata: { custom: { author: "agent-b" } },
          },
        ],
        expected: { custom: { author: "agent-b", branch: "main" } },
      },
    ])("$name", ({ messages, expected }) => {
      const result = convert(messages as useExternalMessageConverter.Message[]);

      expect(result).toHaveLength(1);
      const metadata = result[0]!.metadata as Record<string, unknown>;
      for (const [key, value] of Object.entries(expected)) {
        expect(metadata[key]).toEqual(value);
      }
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
    it.each([
      {
        name: "undefined",
        messages: [{ id: "m1", type: "remove" }],
        callback: () => undefined,
        expected:
          /returned an invalid message \(undefined\) for input \{"id":"m1","type":"remove"\}/,
      },
      {
        name: "an array containing undefined",
        messages: [{ id: "m1", role: "user" as const, content: "hi" }],
        callback: (msg: unknown) => [msg, undefined],
        expected: /returned an invalid message \(undefined\)/,
      },
      {
        name: "an unsupported role",
        messages: [{ id: "m1", role: "user" as const, content: "hi" }],
        callback: () => ({ role: "other", content: "hi" }),
        expected: /returned an invalid message \(\{"role":"other"/,
      },
      {
        name: "a message without content",
        messages: [{ id: "m1", role: "user" as const, content: "hi" }],
        callback: () => ({ role: "user" }),
        expected: /returned an invalid message \(\{"role":"user"\}\)/,
      },
    ])(
      "throws a descriptive error when the callback returns $name",
      ({ messages, callback, expected }) => {
        expect(() =>
          convertExternalMessages(
            messages,
            callback as unknown as useExternalMessageConverter.Callback<
              (typeof messages)[number]
            >,
            false,
            {},
          ),
        ).toThrowError(expected);
      },
    );
  });
});
