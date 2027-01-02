// @vitest-environment node

import { describe, it, expect } from "vitest";
import {
  getPartialJsonObjectMeta,
  parsePartialJsonObject,
} from "assistant-stream/utils";
import { getPendingToolCalls } from "./messageHelpers";
import { appendLangChainChunk } from "./appendLangChainChunk";
import { convertLangChainMessages } from "./convertLangChainMessages";
import { normalizeLangGraphTupleMessage } from "./normalizeLangGraphTupleMessage";
import type { LangChainMessage, LangChainMessageChunk } from "./types";

type AiMessage = Extract<LangChainMessage, { type: "ai" }>;

const append = appendLangChainChunk as unknown as (
  prev: AiMessage | undefined,
  curr: LangChainMessageChunk,
) => AiMessage;

const appendAi = appendLangChainChunk as unknown as (
  prev: AiMessage | undefined,
  curr: AiMessage | LangChainMessageChunk,
) => AiMessage;

const convert = convertLangChainMessages as unknown as (
  message: LangChainMessage,
  metadata: Record<string, unknown>,
) => {
  content: ReadonlyArray<{
    type: string;
    argsText?: string;
    toolCallId?: string;
  }>;
};

const toolCallArgsText = (result: ReturnType<typeof convert>): string => {
  const part = result.content.find((p) => p.type === "tool-call");
  if (!part?.argsText) throw new Error("Expected tool-call argsText");
  return part.argsText;
};

const aiChunk = (
  toolCallChunks: LangChainMessageChunk["tool_call_chunks"],
): LangChainMessageChunk => ({
  type: "AIMessageChunk",
  id: "ai-1",
  content: "",
  tool_call_chunks: toolCallChunks,
});

type GeneratedJSON =
  | null
  | boolean
  | number
  | string
  | GeneratedJSON[]
  | { [key: string]: GeneratedJSON };

const generatedJsonObjects = () => {
  let state = 0x7166;
  const random = () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(random() * values.length)]!;
  const strings = [
    "",
    "plain",
    'quote"slash\\',
    "line\nfeed\ttab",
    "emoji 😀",
    "constructor",
  ];
  const numbers = [0, -1, 12.5, -3.5e-2, 1e21];

  const value = (depth: number): GeneratedJSON => {
    const kind = Math.floor(random() * (depth < 3 ? 6 : 4));
    if (kind === 0) return null;
    if (kind === 1) return random() < 0.5;
    if (kind === 2) return pick(numbers);
    if (kind === 3) return pick(strings);
    if (kind === 4) {
      return Array.from({ length: Math.floor(random() * 4) }, () =>
        value(depth + 1),
      );
    }

    return Object.fromEntries(
      Array.from({ length: Math.floor(random() * 4) }, (_, index) => [
        `${pick(strings)}-${index}`,
        value(depth + 1),
      ]),
    );
  };

  return Array.from({ length: 30 }, (_, index) => ({
    [`field-${index}`]: value(0),
    nested: value(0),
  }));
};

const makeMalformedJson = (input: string, index: number) => {
  switch (index % 4) {
    case 0:
      return `${input}x`;
    case 1:
      return input.replace(":", "::");
    case 2:
      return `${input.slice(0, -1)},}`;
    default:
      return `${input.slice(0, 2)}\u0000${input.slice(2)}`;
  }
};

describe("appendLangChainChunk incremental tool arguments", () => {
  const inputs = [
    JSON.stringify({
      text: 'brace } quote " slash \\ emoji 😀',
      nested: { values: [1, -2.5e3, true, false, null, { value: "x" }] },
    }),
    '{"escaped":"line\\nfeed","unicode":"\\uD83D\\uDE00"}',
    '{"negative":-12.5,"positiveExponent":1e+2,"negativeExponent":-3.5E-2,"array":[-1e3]}',
    '{"duplicate":"first","duplicate":"second","tail":0}',
    '{"constructor":1,"tail":"ok"}',
    '{\n  "a" : [ 1 , { "b" : true } ] ,\n  "c" : "d"\n}\n',
    '  {"a":1}',
  ];

  it.each(inputs)(
    "matches the existing partial parser for every prefix of %s",
    (input) => {
      let accumulated: AiMessage | undefined;
      let prefix = "";
      let expected = {};

      for (const char of input) {
        prefix += char;
        accumulated = append(
          accumulated,
          aiChunk([{ id: "call-1", index: 0, name: "search", args: char }]),
        );

        const actual = accumulated.tool_calls?.[0]?.args;
        const parsed = parsePartialJsonObject(prefix);
        if (prefix.trim().length > 0) expect(parsed).toBeDefined();
        expected = parsed ?? expected;
        expect(actual, `prefix=${prefix}`).toEqual(expected);
        expect(getPartialJsonObjectMeta(actual!)).toEqual(
          getPartialJsonObjectMeta(expected),
        );
      }
    },
  );

  it("preserves partial metadata for a tool-call opener without arguments", () => {
    const accumulated = append(
      undefined,
      aiChunk([{ id: "call-1", index: 0, name: "search" }]),
    );

    const args = accumulated.tool_calls?.[0]?.args;
    expect(Object.keys(args!)).toEqual([]);
    expect(getPartialJsonObjectMeta(args!)).toEqual({
      state: "partial",
      partialPath: [],
    });
  });

  it("matches the existing parser for generated JSON object prefixes", () => {
    for (const document of generatedJsonObjects()) {
      const input = JSON.stringify(document);
      let prefix = "";
      let accumulated = append(
        undefined,
        aiChunk([{ id: "call-1", index: 0, name: "search" }]),
      );

      for (const char of input) {
        const actual = accumulated.tool_calls?.[0]?.args;
        const expected = parsePartialJsonObject(prefix);
        if (expected === undefined) {
          throw new Error(`reference parser rejected prefix=${prefix}`);
        }
        expect(actual, `input=${input} prefix=${prefix}`).toEqual(expected);
        expect(getPartialJsonObjectMeta(actual!)).toEqual(
          getPartialJsonObjectMeta(expected),
        );

        prefix += char;
        accumulated = append(
          accumulated,
          aiChunk([{ id: "call-1", index: 0, name: "search", args: char }]),
        );
      }

      const expected = parsePartialJsonObject(input)!;
      const actual = accumulated.tool_calls?.[0]?.args;
      expect(actual).toEqual(expected);
      expect(getPartialJsonObjectMeta(actual!)).toEqual(
        getPartialJsonObjectMeta(expected),
      );
    }
  });

  it("matches the existing parser for malformed generated prefixes", () => {
    for (const [index, document] of generatedJsonObjects().entries()) {
      const input = makeMalformedJson(JSON.stringify(document), index);
      let prefix = "";
      let expected = {};
      let accumulated: AiMessage | undefined;

      for (const char of input) {
        prefix += char;
        accumulated = append(
          accumulated,
          aiChunk([{ id: "call-1", index: 0, name: "search", args: char }]),
        );

        expected = parsePartialJsonObject(prefix) ?? expected;
        const actual = accumulated.tool_calls?.[0]?.args;
        expect(actual, `input=${input} prefix=${prefix}`).toEqual(expected);
        expect(getPartialJsonObjectMeta(actual!)).toEqual(
          getPartialJsonObjectMeta(expected),
        );
      }
    }
  });

  it("keeps branches from the same accumulated prefix independent", () => {
    let prefix: AiMessage | undefined;
    for (const char of '{"choice":"') {
      prefix = append(
        prefix,
        aiChunk([{ id: "call-1", index: 0, name: "choose", args: char }]),
      );
    }

    const left = append(
      prefix,
      aiChunk([{ id: "call-1", index: 0, name: "choose", args: 'left"}' }]),
    );
    const right = append(
      prefix,
      aiChunk([{ id: "call-1", index: 0, name: "choose", args: 'right"}' }]),
    );

    expect(left.tool_calls?.[0]?.args).toMatchObject({ choice: "left" });
    expect(right.tool_calls?.[0]?.args).toMatchObject({ choice: "right" });
    expect(prefix?.tool_calls?.[0]?.args).toMatchObject({ choice: "" });
  });

  it("retains the last parsed arguments after a malformed delta", () => {
    const partial = append(
      undefined,
      aiChunk([
        { id: "call-1", index: 0, name: "search", args: '{"limit":10' },
      ]),
    );

    expect(() =>
      append(
        partial,
        aiChunk([{ id: "call-1", index: 0, name: "search", args: "x" }]),
      ),
    ).not.toThrow();
    expect(
      append(
        partial,
        aiChunk([{ id: "call-1", index: 0, name: "search", args: "x" }]),
      ).tool_calls?.[0]?.args,
    ).toMatchObject({ limit: 10 });
  });

  it("retains structured arguments when the first continuation is malformed", () => {
    const structured: AiMessage = {
      type: "ai",
      id: "ai-1",
      content: "",
      tool_calls: [
        {
          id: "call-1",
          index: 0,
          name: "search",
          args: { limit: 10 },
        },
      ],
    };

    const accumulated = append(
      structured,
      aiChunk([{ id: "call-1", index: 0, name: "search", args: "x" }]),
    );

    expect(accumulated.tool_calls?.[0]?.partial_json).toBe("x");
    expect(accumulated.tool_calls?.[0]?.args).toEqual({ limit: 10 });
  });

  it("keeps incremental state separate for interleaved tool calls", () => {
    let accumulated = append(
      undefined,
      aiChunk([
        { id: "call-1", index: 0, name: "search", args: '{"query":"' },
        { id: "call-2", index: 1, name: "fetch", args: '{"url":"' },
      ]),
    );
    accumulated = append(
      accumulated,
      aiChunk([
        { id: "call-2", index: 1, name: "fetch", args: 'example.com"}' },
        { id: "call-1", index: 0, name: "search", args: 'pizza"}' },
      ]),
    );

    expect(accumulated.tool_calls).toEqual([
      expect.objectContaining({
        args: expect.objectContaining({ query: "pizza" }),
      }),
      expect.objectContaining({
        args: expect.objectContaining({ url: "example.com" }),
      }),
    ]);
  });

  it("keeps distinct tool calls when their complete ids reuse an index", () => {
    const first = append(
      undefined,
      aiChunk([{ id: "call-1", index: 0, name: "search", args: '{"a":1}' }]),
    );
    const result = append(
      first,
      aiChunk([{ id: "call-2", index: 0, name: "search", args: '{"b":2}' }]),
    );

    expect(result.tool_calls?.map((call) => call.id)).toEqual([
      "call-1",
      "call-2",
    ]);
    expect(result.tool_calls?.[0]?.args).toMatchObject({ a: 1 });
    expect(result.tool_calls?.[1]?.args).toMatchObject({ b: 2 });
  });

  it("does not expose prototype keys from streamed arguments", () => {
    const accumulated = append(
      undefined,
      aiChunk([
        {
          id: "call-1",
          index: 0,
          name: "unsafe",
          args: '{"__proto__":{"polluted":true}}',
        },
      ]),
    );

    const args = accumulated.tool_calls?.[0]?.args;
    expect(Object.keys(args!)).toEqual([]);
    expect(Object.hasOwn(args!, "__proto__")).toBe(false);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it("keeps the previous arguments for constructor prototype payloads", () => {
    const input = '{"constructor":{"prototype":{}},"tail":1}';
    let prefix = "";
    let expected = parsePartialJsonObject("")!;
    let accumulated: AiMessage | undefined;

    for (const char of input) {
      prefix += char;
      expected = parsePartialJsonObject(prefix) ?? expected;
      accumulated = append(
        accumulated,
        aiChunk([{ id: "call-1", index: 0, name: "unsafe", args: char }]),
      );

      const actual = accumulated.tool_calls?.[0]?.args;
      expect(actual, `prefix=${prefix}`).toEqual(expected);
      expect(getPartialJsonObjectMeta(actual!)).toEqual(
        getPartialJsonObjectMeta(expected),
      );
    }

    expect(accumulated?.tool_calls?.[0]?.args).toMatchObject({
      constructor: {},
    });
    expect(accumulated?.tool_calls?.[0]?.args).not.toHaveProperty("tail");
  });
});

it("shows Bedrock Converse reasoning streamed as nested text deltas", () => {
  const chunk = (block: object) =>
    ({
      type: "AIMessageChunk",
      id: "ai-1",
      content: [block],
    }) as LangChainMessageChunk;

  const message = [
    { type: "reasoning_content", reasoning_content: { text: "Add 12 " } },
    { type: "reasoning_content", reasoning_content: { text: "and 7." } },
    {
      type: "reasoning_content",
      id: "block-1",
      reasoning_content: { signature: "sig" },
    },
  ]
    .map((block) => chunk({ ...block, index: 0 }))
    .concat(chunk({ type: "text", text: "19", index: 1 }))
    .reduce<LangChainMessage | undefined>(appendLangChainChunk, undefined);

  expect(message?.content).toEqual([
    {
      type: "reasoning_content",
      id: "block-1",
      reasoning_content: { text: "Add 12 and 7.", signature: "sig" },
      index: 0,
    },
    { type: "text", text: "19", index: 1 },
  ]);
});

it("accumulates reasoning_content streamed beside the content", () => {
  const chunk = (content: string, reasoning_content: string | null) =>
    ({
      type: "AIMessageChunk",
      id: "ai-1",
      content,
      additional_kwargs: { reasoning_content },
    }) as LangChainMessageChunk;

  const message = [
    chunk("", "Add 12 "),
    chunk("", "and 7."),
    chunk("19", null),
  ].reduce<LangChainMessage | undefined>(appendLangChainChunk, undefined);

  expect(message).toMatchObject({
    content: [{ type: "text", text: "19" }],
    additional_kwargs: { reasoning_content: "Add 12 and 7." },
  });
});

it("accumulates reasoning_content and audio sent in the same chunk", () => {
  const chunk = (reasoning_content: string, transcript: string) =>
    ({
      type: "AIMessageChunk",
      id: "ai-1",
      content: "",
      additional_kwargs: { reasoning_content, audio: { transcript } },
    }) as LangChainMessageChunk;

  const message = [chunk("Add 12 ", "It is "), chunk("and 7.", "19.")].reduce<
    LangChainMessage | undefined
  >(appendLangChainChunk, undefined);

  expect(message).toMatchObject({
    additional_kwargs: {
      reasoning_content: "Add 12 and 7.",
      audio: { transcript: "It is 19." },
    },
  });
});

describe("appendLangChainChunk content-less chunks", () => {
  it("accumulates text after a tool-call-only first chunk", () => {
    const first = append(undefined, {
      type: "AIMessageChunk",
      id: "ai-1",
      tool_call_chunks: [
        { id: "call-1", name: "search", args: "{}", index: 0 },
      ],
    } as unknown as LangChainMessageChunk);

    const merged = append(first, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: "hello",
    } as unknown as LangChainMessageChunk);

    expect(first.content).toEqual([]);

    expect(merged.content).toEqual([{ type: "text", text: "hello" }]);
    expect(merged.tool_calls).toEqual([
      expect.objectContaining({ id: "call-1", name: "search" }),
    ]);
  });

  it("ignores malformed content before a valid continuation", () => {
    const first = append(undefined, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: { text: "not an array" },
    } as unknown as LangChainMessageChunk);

    const merged = append(first, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: "hello",
    });

    expect(first.content).toEqual([]);
    expect(merged.content).toEqual([{ type: "text", text: "hello" }]);
  });
});

describe("appendLangChainChunk continuation content", () => {
  it("accumulates string-array chunks from Python message tuples", () => {
    let message: LangChainMessage | undefined;
    for (const text of ["Hello ", "world"]) {
      const tuple = normalizeLangGraphTupleMessage({
        id: "ai-1",
        type: "AIMessageChunk",
        content: [text],
      });
      if (tuple?.kind !== "chunk") throw new Error("Expected an AI chunk");
      message = appendLangChainChunk(message, tuple.message);
    }

    expect(message?.content).toEqual([{ type: "text", text: "Hello world" }]);
  });

  it("continues text-array history without moving text across an image", () => {
    const previous = JSON.parse(
      '{"id":"ai-1","type":"ai","content":["Before",{"type":"image_url","image_url":{"url":"https://example.com/cat.png"}},"After"]}',
    );
    const message = appendLangChainChunk(previous, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: "!",
    });

    expect(convertLangChainMessages(message, {})).toHaveProperty("content", [
      { type: "text", text: "Before" },
      { type: "image", image: "https://example.com/cat.png" },
      { type: "text", text: "After!" },
    ]);
  });

  it("keeps reasoning, files, audio, computer calls, and text deltas for conversion", () => {
    const first = appendLangChainChunk(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [],
    });
    const merged = appendLangChainChunk(first, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [
        { type: "thinking", thinking: "Let me check." },
        { type: "reasoning", reasoning: "The calculation is correct." },
        {
          type: "file",
          source_type: "url",
          url: "https://example.com/report.pdf",
          mime_type: "application/pdf",
        },
        {
          type: "audio",
          data: "YXVkaW8=",
          mime_type: "audio/wav",
          source_type: "base64",
        },
        {
          type: "computer_call",
          id: "computer-1",
          call_id: "call-1",
          action: { type: "screenshot" },
          pending_safety_checks: [],
          index: 0,
        },
        { type: "tool_use" },
        { type: "input_json_delta" },
        { type: "text_delta", text: "Done." },
      ],
    });

    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "reasoning", text: "Let me check." },
      { type: "reasoning", text: "The calculation is correct." },
      {
        type: "file",
        filename: "file",
        data: "https://example.com/report.pdf",
        mimeType: "application/pdf",
        sourceType: "url",
      },
      {
        type: "file",
        filename: "audio.wav",
        data: "YXVkaW8=",
        mimeType: "audio/wav",
      },
      {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "computer_call",
        args: { type: "screenshot" },
        argsText: '{"type":"screenshot"}',
      },
      { type: "text", text: "Done." },
    ]);
    expect(merged.content).not.toContainEqual({ type: "tool_use" });
    expect(merged.content).not.toContainEqual({ type: "input_json_delta" });
  });

  it("merges a text delta into the preceding text", () => {
    const merged = appendLangChainChunk(
      { id: "ai-1", type: "ai", content: "Hello" },
      {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [{ type: "text_delta", text: " world" }],
      },
    );

    expect(merged.content).toEqual([{ type: "text", text: "Hello world" }]);
  });

  it("merges a citation-only delta into the preceding text", () => {
    const first = append(undefined, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: [{ index: 0, type: "text", text: "Paris" }],
    } as unknown as LangChainMessageChunk);

    const merged = append(first, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: [
        {
          index: 0,
          type: "text",
          citations: [{ type: "char_location", cited_text: "Paris" }],
        },
      ],
    } as unknown as LangChainMessageChunk);

    expect(merged.content).toEqual([
      {
        index: 0,
        type: "text",
        text: "Paris",
        citations: [{ type: "char_location", cited_text: "Paris" }],
      },
    ]);
    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "text", text: "Paris" },
    ]);
  });

  it("accumulates one citation per delta across a cited answer", () => {
    const first = { type: "char_location", cited_text: "Paris" };
    const second = { type: "char_location", cited_text: "France" };
    const chunk = (content: unknown) =>
      ({
        type: "AIMessageChunk",
        id: "ai-1",
        content,
      }) as unknown as LangChainMessageChunk;

    let merged = append(
      undefined,
      chunk([{ index: 0, type: "text_delta", text: "Paris" }]),
    );
    merged = append(
      merged,
      chunk([{ index: 0, type: "text", citations: [first] }]),
    );
    merged = append(
      merged,
      chunk([{ index: 0, type: "text_delta", text: " is in France" }]),
    );
    merged = append(
      merged,
      chunk([{ index: 0, type: "text", citations: [second] }]),
    );

    expect(merged.content).toEqual([
      {
        index: 0,
        type: "text",
        text: "Paris is in France",
        citations: [first, second],
      },
    ]);
  });

  it("merges a citation-only text_delta into the preceding text", () => {
    const first = append(undefined, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: [{ index: 0, type: "text_delta", text: "Paris" }],
    } as unknown as LangChainMessageChunk);

    const merged = append(first, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: [
        {
          index: 0,
          type: "text_delta",
          citations: [{ type: "char_location", cited_text: "Paris" }],
        },
      ],
    } as unknown as LangChainMessageChunk);

    expect(merged.content).toEqual([
      {
        index: 0,
        type: "text",
        text: "Paris",
        citations: [{ type: "char_location", cited_text: "Paris" }],
      },
    ]);
  });

  it("opens a text block for a citation-only delta with no text to merge into", () => {
    const merged = append(undefined, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: [
        {
          index: 0,
          type: "text",
          citations: [{ type: "char_location", cited_text: "Paris" }],
        },
        { index: 0, type: "text", text: "Paris" },
      ],
    } as unknown as LangChainMessageChunk);

    expect(merged.content).toEqual([
      {
        index: 0,
        type: "text",
        text: "Paris",
        citations: [{ type: "char_location", cited_text: "Paris" }],
      },
    ]);
    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "text", text: "Paris" },
    ]);
  });

  it("keeps text after intervening content and joins adjacent text deltas", () => {
    const merged = appendLangChainChunk(
      { id: "ai-1", type: "ai", content: [{ type: "text", text: "Hello" }] },
      {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [
          { type: "thinking", thinking: "Checking." },
          { type: "text", text: "After thinking." },
          {
            type: "file",
            source_type: "url",
            url: "https://example.com/report.pdf",
          },
          { type: "text_delta", text: "Done" },
          { type: "text_delta", text: "." },
        ],
      },
    );

    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "text", text: "Hello" },
      { type: "reasoning", text: "Checking." },
      { type: "text", text: "After thinking." },
      {
        type: "file",
        filename: "file",
        data: "https://example.com/report.pdf",
        mimeType: "application/octet-stream",
        sourceType: "url",
      },
      { type: "text", text: "Done." },
    ]);
  });

  it("keeps indexed text blocks separate", () => {
    let merged = append(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ index: 0, type: "text", text: "A" }],
    } as unknown as LangChainMessageChunk);
    merged = append(merged, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ index: 1, type: "text_delta", text: "B" }],
    } as unknown as LangChainMessageChunk);

    expect(merged.content).toEqual([
      { index: 0, type: "text", text: "A" },
      { index: 1, type: "text", text: "B" },
    ]);
  });

  it("skips an empty opener with no block to merge into", () => {
    let merged = append(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ index: 0, type: "text", text: "Hi" }],
    } as unknown as LangChainMessageChunk);
    merged = append(merged, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ index: 1, type: "text", text: "" }],
    } as unknown as LangChainMessageChunk);
    merged = append(merged, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ index: 1, type: "text_delta", text: "There" }],
    } as unknown as LangChainMessageChunk);

    expect(merged.content).toEqual([
      { index: 0, type: "text", text: "Hi" },
      { index: 1, type: "text", text: "There" },
    ]);
  });

  it("merges an indexed citation into its matching text block", () => {
    let merged = append(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ index: 0, type: "text", text: "A" }],
    } as unknown as LangChainMessageChunk);
    merged = append(merged, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [
        { index: 1, type: "thinking", thinking: "Thinking" },
        { index: 2, type: "text", text: "B" },
      ],
    });
    merged = append(merged, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [
        {
          index: 0,
          type: "text",
          citations: [{ type: "char_location", cited_text: "A" }],
        },
      ],
    } as unknown as LangChainMessageChunk);

    expect(merged.content).toEqual([
      {
        index: 0,
        type: "text",
        text: "A",
        citations: [{ type: "char_location", cited_text: "A" }],
      },
      { index: 1, type: "thinking", thinking: "Thinking" },
      { index: 2, type: "text", text: "B" },
    ]);
  });

  it("accumulates thinking by block index without changing earlier messages", () => {
    const first = appendLangChainChunk(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ type: "thinking", thinking: "Let", index: 0 }],
    });
    const merged = appendLangChainChunk(first, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [
        { type: "thinking", thinking: "Other.", index: 1 },
        { type: "thinking", thinking: " me check.", index: 0 },
      ],
    });
    expect(convertLangChainMessages(first, {})).toHaveProperty("content", [
      { type: "reasoning", text: "Let" },
    ]);
    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "reasoning", text: "Let me check." },
      { type: "reasoning", text: "Other." },
    ]);
  });

  it("accumulates thinking signature fragments without rendering an empty part", () => {
    const signatureChunk = (signature: string) =>
      JSON.parse(
        `{"id":"ai-1","type":"AIMessageChunk","content":[{"type":"thinking","signature":"${signature}","index":0}]}`,
      );
    const first = appendLangChainChunk(undefined, signatureChunk("sig-"));
    expect(convertLangChainMessages(first, {})).toHaveProperty("content", []);
    const thinking = appendLangChainChunk(first, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ type: "thinking", thinking: "Checking.", index: 0 }],
    });
    const merged = appendLangChainChunk(thinking, signatureChunk("part2"));
    expect(merged.content).toEqual([
      expect.objectContaining({
        index: 0,
        thinking: "Checking.",
        signature: "sig-part2",
      }),
    ]);
    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "reasoning", text: "Checking." },
    ]);
  });

  it("merges a repeated indexed block instead of appending a duplicate", () => {
    const call = (action: Record<string, unknown>) =>
      ({
        type: "computer_call",
        id: "computer-1",
        call_id: "call-1",
        action,
        pending_safety_checks: [],
        index: 0,
      }) satisfies Exclude<
        LangChainMessageChunk["content"],
        string | undefined
      >[number];
    const first = appendLangChainChunk(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [call({ type: "screenshot" })],
    });
    const merged = appendLangChainChunk(first, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [call({ type: "click", x: 1, y: 2 })],
    });

    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "computer_call",
        args: { type: "click", x: 1, y: 2 },
        argsText: '{"type":"click","x":1,"y":2}',
      },
    ]);

    const placeholders = appendLangChainChunk(
      merged,
      JSON.parse(
        '{"id":"ai-1","type":"AIMessageChunk","content":[{"type":"computer_call","index":0,"call_id":"","id":null,"action":null,"status":"completed"}]}',
      ),
    );
    expect(placeholders.content).toEqual([
      expect.objectContaining({
        call_id: "call-1",
        id: "computer-1",
        action: { type: "click", x: 1, y: 2 },
        status: "completed",
      }),
    ]);
  });

  it("joins reasoning summary deltas by summary index", () => {
    let merged: LangChainMessage = { id: "ai-1", type: "ai", content: [] };
    const blocks = [
      { type: "reasoning", index: 0, summary: [] },
      {
        type: "reasoning",
        index: 0,
        summary: [{ type: "summary_text", index: 0, text: "First" }],
      },
      {
        type: "reasoning",
        index: 0,
        summary: [{ type: "summary_text", index: 1, text: "Second" }],
      },
      {
        type: "reasoning",
        index: 0,
        summary: [{ type: "summary_text", index: 0, text: " step." }],
      },
      {
        type: "reasoning",
        index: 0,
        summary: [{ type: "summary_text", index: 1, text: " step." }],
      },
      { type: "reasoning", index: 1, reasoning: "Separate." },
    ] satisfies Exclude<LangChainMessageChunk["content"], string | undefined>;
    for (const block of blocks) {
      merged = appendLangChainChunk(merged, {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [block],
      });
    }
    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "reasoning", text: "First step.\n\n\nSecond step." },
      { type: "reasoning", text: "Separate." },
    ]);
  });

  it.each([{ index: 0 }, {}])(
    "falls back to the reasoning string until the summary carries text, with %j",
    (block) => {
      const first = appendLangChainChunk(undefined, {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [
          { type: "reasoning", reasoning: "partial thinking", ...block },
        ],
      });
      const blank = appendLangChainChunk(first, {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [
          {
            type: "reasoning",
            ...block,
            summary: [{ type: "summary_text", index: 0 }],
          },
        ],
      });
      const summary = appendLangChainChunk(blank, {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [
          {
            type: "reasoning",
            ...block,
            summary: [{ type: "summary_text", index: 0, text: "first" }],
          },
        ],
      });
      const merged = appendLangChainChunk(summary, {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [
          {
            type: "reasoning",
            ...block,
            summary: [
              { type: "summary_text", index: 0, text: " summary" },
              { type: "summary_text", index: 1, text: "second summary" },
            ],
          },
        ],
      });

      expect(convertLangChainMessages(first, {})).toHaveProperty("content", [
        { type: "reasoning", text: "partial thinking" },
      ]);
      expect(convertLangChainMessages(blank, {})).toHaveProperty("content", [
        { type: "reasoning", text: "partial thinking" },
      ]);
      expect(convertLangChainMessages(summary, {})).toHaveProperty("content", [
        { type: "reasoning", text: "first" },
      ]);
      expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
        { type: "reasoning", text: "first summary\n\n\nsecond summary" },
      ]);
      expect(merged.content).toEqual([
        expect.objectContaining({ reasoning: "partial thinking" }),
      ]);
    },
  );

  it("keeps reasoning signatures without empty parts or cross-index text", () => {
    const signature = {
      type: "reasoning" as const,
      signature: "sig-",
      index: 0,
    };
    const first = appendLangChainChunk(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [signature],
    });
    expect(convertLangChainMessages(first, {})).toHaveProperty("content", []);

    const sibling = appendLangChainChunk(first, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [
        { type: "reasoning", index: 1, reasoning: "Separate." },
        {
          type: "reasoning",
          index: 0,
          summary: [{ type: "summary_text", index: 0 }],
        },
      ],
    });
    expect(convertLangChainMessages(sibling, {})).toHaveProperty("content", [
      { type: "reasoning", text: "Separate." },
    ]);

    const text = appendLangChainChunk(sibling, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ type: "reasoning", index: 0, reasoning: "Checking." }],
    });
    expect(text.content).toEqual([
      expect.objectContaining({
        index: 0,
        signature: "sig-",
        reasoning: "Checking.",
      }),
      expect.objectContaining({ index: 1, reasoning: "Separate." }),
    ]);

    const signed = appendLangChainChunk(text, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ ...signature, signature: "part2" }],
    });
    expect(signed.content).toEqual([
      expect.objectContaining({
        index: 0,
        signature: "sig-part2",
        reasoning: "Checking.",
      }),
      expect.objectContaining({ index: 1, reasoning: "Separate." }),
    ]);
    expect(convertLangChainMessages(signed, {})).toHaveProperty("content", [
      { type: "reasoning", text: "Checking." },
      { type: "reasoning", text: "Separate." },
    ]);
    expect(convertLangChainMessages(first, {})).toHaveProperty("content", []);
  });

  it("joins unindexed reasoning deltas only while they are adjacent", () => {
    let merged = appendLangChainChunk(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [{ type: "reasoning", reasoning: "One" }],
    });
    merged = appendLangChainChunk(merged, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [
        { type: "reasoning", reasoning: " step." },
        { type: "text_delta", text: "Answer." },
        { type: "reasoning", reasoning: "Two" },
        { type: "reasoning", reasoning: " steps." },
      ],
    });
    expect(convertLangChainMessages(merged, {})).toHaveProperty("content", [
      { type: "reasoning", text: "One step." },
      { type: "text", text: "Answer." },
      { type: "reasoning", text: "Two steps." },
    ]);
  });
});

describe("appendLangChainChunk audio output", () => {
  const audioChunk = (audio?: Record<string, unknown>) =>
    ({
      type: "AIMessageChunk",
      id: "ai-1",
      content: "",
      additional_kwargs: audio ? { audio: { ...audio, index: 0 } } : {},
    }) as LangChainMessageChunk;

  it("joins the transcript and data streamed beside the content", () => {
    const steps = [
      audioChunk(),
      audioChunk({ id: "audio_1", transcript: "It" }),
      audioChunk({ transcript: " is sunny" }),
      audioChunk({ data: "AAAA" }),
      audioChunk({ id: null, data: "BBBB", transcript: null }),
      audioChunk({ data: 1, transcript: {} }),
      audioChunk({ transcript: " today." }),
      audioChunk({ expires_at: 99 }),
      audioChunk(),
    ].reduce<AiMessage[]>(
      (messages, chunk) => [...messages, append(messages.at(-1), chunk)],
      [],
    );

    expect(
      steps.map((message) => convertLangChainMessages(message, {})),
    ).toMatchObject(
      [
        "",
        "It",
        "It is sunny",
        "It is sunny",
        "It is sunny",
        "It is sunny",
        "It is sunny today.",
        "It is sunny today.",
        "It is sunny today.",
      ].map((text) => ({ content: [{ type: "text", text }] })),
    );
    expect(steps.at(-1)?.additional_kwargs?.audio).toEqual({
      id: "audio_1",
      transcript: "It is sunny today.",
      data: "AAAABBBB",
      expires_at: 99,
      index: 0,
    });
  });
});

describe("appendLangChainChunk tool_call name merging", () => {
  it("accepts a late tool name and keeps it through unnamed chunks", () => {
    const first = normalizeLangGraphTupleMessage({
      id: "ai-1",
      type: "ai",
      content: "",
      tool_call_chunks: [{ index: 0 }],
    });
    const next = normalizeLangGraphTupleMessage({
      id: "ai-1",
      type: "ai",
      content: "",
      tool_call_chunks: [
        { index: 0, id: "call-1", name: "search", args: "{}" },
      ],
    });
    if (!first || !next) throw new Error("Expected normalized chunks");

    const merged = appendLangChainChunk(
      appendLangChainChunk(undefined, first.message),
      next.message,
    );
    const expected = expect.arrayContaining([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "search",
        argsText: "{}",
      }),
    ]);
    expect(convertLangChainMessages(merged, {})).toHaveProperty(
      "content",
      expected,
    );

    const continued = appendLangChainChunk(
      merged,
      aiChunk([{ index: 0, id: "call-1", name: "", args: "" }]),
    );
    expect(convertLangChainMessages(continued, {})).toHaveProperty(
      "content",
      expected,
    );
  });
});

describe("appendLangChainChunk tool_call id merging", () => {
  it("merges chunk arriving with real id into entry that started with empty id", () => {
    let acc: AiMessage | undefined;
    acc = append(
      acc,
      aiChunk([{ id: "", index: 0, name: "weather", args_json: '{"city":' }]),
    );
    acc = append(
      acc,
      aiChunk([
        {
          id: "real-abc",
          index: 0,
          name: "weather",
          args_json: '"Tokyo"}',
        },
      ]),
    );

    expect(acc.tool_calls).toHaveLength(1);
    expect(acc.tool_calls?.[0]).toMatchObject({
      id: "real-abc",
      index: 0,
      name: "weather",
      partial_json: '{"city":"Tokyo"}',
    });
  });

  it("merges chunk arriving with empty id into entry that started with real id", () => {
    let acc: AiMessage | undefined;
    acc = append(
      acc,
      aiChunk([
        { id: "real-abc", index: 0, name: "weather", args_json: '{"city":' },
      ]),
    );
    acc = append(
      acc,
      aiChunk([{ id: "", index: 0, name: "weather", args_json: '"Tokyo"}' }]),
    );

    expect(acc.tool_calls).toHaveLength(1);
    expect(acc.tool_calls?.[0]).toMatchObject({
      id: "real-abc",
      partial_json: '{"city":"Tokyo"}',
    });
  });

  it("merges two empty-id chunks at the same index", () => {
    let acc: AiMessage | undefined;
    acc = append(
      acc,
      aiChunk([{ id: "", index: 0, name: "weather", args_json: '{"a":' }]),
    );
    acc = append(
      acc,
      aiChunk([{ id: "", index: 0, name: "weather", args_json: "1}" }]),
    );

    expect(acc.tool_calls).toHaveLength(1);
    expect(acc.tool_calls?.[0]).toMatchObject({
      id: "",
      partial_json: '{"a":1}',
    });
  });

  it("does not merge chunks with different real ids at the same index", () => {
    let acc: AiMessage | undefined;
    acc = append(
      acc,
      aiChunk([{ id: "id-1", index: 0, name: "a", args_json: "{}" }]),
    );
    acc = append(
      acc,
      aiChunk([{ id: "id-2", index: 0, name: "b", args_json: "{}" }]),
    );

    expect(acc.tool_calls).toHaveLength(2);
    expect(acc.tool_calls?.map((t) => t.id)).toEqual(["id-1", "id-2"]);
  });

  it("keeps chunks at different indices as separate entries", () => {
    const acc = append(
      undefined,
      aiChunk([
        { id: "", index: 0, name: "a", args_json: "{}" },
        { id: "", index: 1, name: "b", args_json: "{}" },
      ]),
    );

    expect(acc.tool_calls).toHaveLength(2);
    expect(acc.tool_calls?.map((t) => t.index)).toEqual([0, 1]);
  });
});

describe("appendLangChainChunk malformed tool_call_chunks", () => {
  it("skips a null tool_call_chunks entry in a first chunk and its continuation", () => {
    const first = append(
      undefined,
      aiChunk([
        null,
        { id: "call-1", index: 0, name: "lookup", args: '{"q": ' },
      ] as unknown as LangChainMessageChunk["tool_call_chunks"]),
    );
    const merged = append(
      first,
      aiChunk([
        null,
        { id: "call-1", index: 0, args: '"x"}' },
      ] as unknown as LangChainMessageChunk["tool_call_chunks"]),
    );

    expect(merged.tool_calls).toMatchObject([
      {
        id: "call-1",
        index: 0,
        name: "lookup",
        args: { q: "x" },
        partial_json: '{"q": "x"}',
      },
    ]);
  });
});

describe("appendLangChainChunk updates-event partial_json", () => {
  // Anthropic streams input_json_delta with its own whitespace; the `messages`
  // stream-mode chunks accumulate that text as partial_json. When the node
  // completes, the `updates` event delivers the full AIMessage with parsed
  // tool_calls and no partial_json. The streamed partial_json must be carried
  // forward so the converter does not re-stringify the parsed args into
  // compact JSON that diverges from the streamed text the tracker already
  // observed (which freezes args mid-prefix and throws a parse error).
  const streamed =
    '{"question": "What?", "options": ["a", "b"], "allow_multiple": false}';

  const streamPrefix = (): AiMessage =>
    appendAi(undefined, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: "",
      tool_call_chunks: [
        {
          id: "call-1",
          index: 0,
          name: "ask_question",
          args_json: '{"question": "What?", "options":',
        },
      ],
    });

  const streamTail = (acc: AiMessage): AiMessage =>
    appendAi(acc, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: "",
      tool_call_chunks: [
        {
          id: "call-1",
          index: 0,
          name: "ask_question",
          args_json: ' ["a", "b"], "allow_multiple": false}',
        },
      ],
    });

  const fullAiMessage = (): AiMessage => ({
    type: "ai",
    id: "ai-1",
    content: "",
    tool_calls: [
      {
        id: "call-1",
        index: 0,
        name: "ask_question",
        args: {
          question: "What?",
          options: ["a", "b"],
          allow_multiple: false,
        },
      },
    ],
  });

  it("carries streamed partial_json onto the full AIMessage that replaces the chunk sequence", () => {
    const acc = streamTail(streamPrefix());
    expect(acc.tool_calls?.[0]?.partial_json).toBe(streamed);

    const final = appendAi(acc, fullAiMessage());
    expect(final.type).toBe("ai");
    expect(final.tool_calls?.[0]?.partial_json).toBe(streamed);
  });

  it("final argsText stays a byte-extension of the streamed prefix after the updates event", () => {
    const metadata = {
      toolArgsKeyOrderCache: new Map<string, Map<string, string[]>>(),
    };

    const prefixArgsText = toolCallArgsText(convert(streamPrefix(), metadata));

    const final = appendAi(streamTail(streamPrefix()), fullAiMessage());
    const finalArgsText = toolCallArgsText(convert(final, metadata));

    expect(finalArgsText).toBe(streamed);
    expect(finalArgsText.startsWith(prefixArgsText)).toBe(true);
  });

  it("does not synthesize partial_json when the prior message has none to carry", () => {
    const final = appendAi(
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          { id: "call-1", index: 0, name: "ask_question", args: { q: "x" } },
        ],
      },
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          { id: "call-1", index: 0, name: "ask_question", args: { q: "x" } },
        ],
      },
    );

    expect(final.tool_calls?.[0]?.partial_json).toBeUndefined();
  });

  it("keeps the updates event's own partial_json when present", () => {
    const final = appendAi(
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          {
            id: "call-1",
            index: 0,
            name: "ask_question",
            args: { q: "x" },
            partial_json: '{"q":"prev"}',
          },
        ],
      },
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          {
            id: "call-1",
            index: 0,
            name: "ask_question",
            args: { q: "x" },
            partial_json: '{"q": "x"}',
          },
        ],
      },
    );

    expect(final.tool_calls?.[0]?.partial_json).toBe('{"q": "x"}');
  });

  it("matches tool calls by index when the updates event carries an empty id", () => {
    const acc = appendAi(undefined, {
      type: "AIMessageChunk",
      id: "ai-1",
      content: "",
      tool_call_chunks: [
        { id: "", index: 0, name: "ask_question", args_json: '{"q": "x"}' },
      ],
    });
    const final = appendAi(acc, {
      type: "ai",
      id: "ai-1",
      content: "",
      tool_calls: [
        { id: "", index: 0, name: "ask_question", args: { q: "x" } },
      ],
    });

    expect(final.tool_calls?.[0]?.partial_json).toBe('{"q": "x"}');
  });

  it("carries partial_json past a null tool_calls entry", () => {
    const final = appendAi(
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          null,
          {
            id: "call-1",
            index: 0,
            name: "ask_question",
            args: { q: "x" },
            partial_json: '{"q": "x"}',
          },
          {
            id: "",
            index: 1,
            name: "ask_question",
            args: { q: "y" },
            partial_json: '{"q": "y"}',
          },
        ],
      } as unknown as AiMessage,
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          null,
          { id: "call-1", index: 0, name: "ask_question", args: { q: "x" } },
          { id: "", index: 1, name: "ask_question", args: { q: "y" } },
        ],
      } as unknown as AiMessage,
    );

    expect(final.tool_calls?.map((call) => call?.partial_json)).toEqual([
      undefined,
      '{"q": "x"}',
      '{"q": "y"}',
    ]);
  });

  it("merges a streamed chunk into a message with a null tool_calls entry", () => {
    const final = append(
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          null,
          {
            id: "call-1",
            index: 0,
            name: "ask_question",
            args: {},
            partial_json: '{"q": ',
          },
          {
            id: "",
            index: 1,
            name: "ask_question",
            args: {},
            partial_json: '{"q": ',
          },
        ],
      } as unknown as AiMessage,
      aiChunk([
        { id: "call-1", index: 0, name: "ask_question", args: '"x"}' },
        { id: "", index: 1, name: "ask_question", args: '"y"}' },
      ]),
    );

    expect(final.tool_calls?.map((call) => call?.partial_json)).toEqual([
      undefined,
      '{"q": "x"}',
      '{"q": "y"}',
    ]);
  });

  it("returns a non-ai message unchanged", () => {
    const toolMessage: LangChainMessage = {
      type: "tool",
      id: "t-1",
      content: "r",
      tool_call_id: "call-1",
      name: "ask_question",
      status: "success",
    };
    const final = appendLangChainChunk(
      {
        type: "ai",
        id: "ai-1",
        content: "",
        tool_calls: [
          {
            id: "call-1",
            index: 0,
            name: "ask_question",
            args: {},
            partial_json: '{"q":1}',
          },
        ],
      },
      toolMessage,
    );
    expect(final).toBe(toolMessage);
  });
});

describe("appendLangChainChunk content", () => {
  it.each(["incoming", "previous"])(
    "ignores non-array citations and summaries in %s content",
    (side) => {
      const valid = [
        {
          type: "text",
          index: 0,
          text: "Answer",
          citations: [{ cited_text: "A" }],
        },
        {
          type: "reasoning",
          index: 1,
          summary: [{ type: "summary_text", text: "Step" }],
        },
      ];
      const malformed = [
        {},
        { type: "text", index: 0, text: "!", citations: 42 },
        { type: "reasoning", index: 1, summary: {} },
      ];
      const result = appendAi(
        {
          type: "ai",
          id: "ai-1",
          content: (side === "previous"
            ? malformed
            : valid) as AiMessage["content"],
        },
        {
          type: "AIMessageChunk",
          id: "ai-1",
          content: (side === "incoming"
            ? malformed
            : valid) as AiMessage["content"],
        },
      );
      expect(result.content).toMatchObject([
        {
          text: side === "incoming" ? "Answer!" : "!Answer",
          citations: [{ cited_text: "A" }],
        },
        { summary: [{ text: "Step" }] },
      ]);
    },
  );

  it("skips malformed entries in incoming chunk content", () => {
    const result = appendAi(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: [
        null,
        undefined,
        42,
        true,
        [],
        { type: "text", text: "hello" },
      ] as unknown as AiMessage["content"],
    });

    expect(result.content).toEqual([{ type: "text", text: "hello" }]);
  });

  it("drops malformed entries from previous content before indexed lookup", () => {
    const result = appendAi(
      {
        id: "ai-1",
        type: "ai",
        content: [null, undefined, 42, []] as unknown as AiMessage["content"],
      },
      {
        id: "ai-1",
        type: "AIMessageChunk",
        content: [{ type: "text", index: 0, text: "hello" }],
      },
    );

    expect(result.content).toEqual([{ type: "text", index: 0, text: "hello" }]);
  });

  it.each([{}, "nope", 42])(
    "ignores a non-array tool_call_chunks value (%s) instead of throwing",
    (toolCallChunks) => {
      const result = appendAi(undefined, {
        id: "ai-1",
        type: "AIMessageChunk",
        content: "hello",
        tool_call_chunks: toolCallChunks,
      } as unknown as LangChainMessageChunk);

      expect(result.content).toBe("hello");
      expect(result.tool_calls).toBeUndefined();
    },
  );

  it("ignores array entries in tool_call_chunks", () => {
    const result = appendAi(undefined, {
      id: "ai-1",
      type: "AIMessageChunk",
      content: "hello",
      tool_call_chunks: [[]],
    } as unknown as LangChainMessageChunk);

    expect(result.tool_calls).toBeUndefined();
  });

  it("ignores non-array tool_calls on the previous and incoming messages", () => {
    const chunked = appendAi(
      {
        id: "ai-1",
        type: "ai",
        content: "hi",
        tool_calls: {},
      } as unknown as AiMessage,
      {
        id: "ai-1",
        type: "AIMessageChunk",
        content: " there",
      },
    );
    expect(chunked.tool_calls).toEqual([]);

    const malformed = {
      id: "ai-1",
      type: "ai",
      content: "hi",
      tool_calls: "nope",
    } as unknown as AiMessage;
    const previous: AiMessage = {
      id: "ai-1",
      type: "ai",
      content: "hi",
      tool_calls: [{ id: "a", name: "search", args: {} }],
    };
    for (const message of [
      appendAi(previous, malformed),
      appendAi(undefined, malformed),
      appendAi(undefined, { ...malformed, type: "AIMessageChunk" }),
    ]) {
      expect(message.tool_calls).toBeUndefined();
      expect(convert(message, {}).content).toEqual([
        { type: "text", text: "hi" },
      ]);
      expect(getPendingToolCalls([message])).toEqual([]);
    }
    expect(convert(malformed, {}).content).toEqual([
      { type: "text", text: "hi" },
    ]);
    expect(getPendingToolCalls([malformed])).toEqual([]);
  });

  it("keeps completed tool calls when their chunks are malformed", () => {
    const call = { id: "a", name: "search", args: {} };
    const incoming = {
      type: "ai",
      id: "ai-1",
      content: "ok",
      tool_calls: [call],
      tool_call_chunks: {},
    } as unknown as AiMessage;
    const completed = appendAi(undefined, incoming);
    expect(completed.tool_call_chunks).toBeUndefined();
    expect(convert(completed, {}).content).toMatchObject([
      { type: "text", text: "ok" },
      { type: "tool-call", toolCallId: "a" },
    ]);
    expect(getPendingToolCalls([completed])).toEqual([call]);
  });
});
