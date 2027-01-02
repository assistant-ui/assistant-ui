import { describe, expect, it } from "vitest";
import { AIMessage } from "@langchain/core/messages";
import {
  convertLangChainContentBlock,
  createLangChainStreamingTimingAccessors,
} from "./converter";

describe("createLangChainStreamingTimingAccessors", () => {
  it("distinguishes an absent assistant message from existing output", () => {
    const accessors = createLangChainStreamingTimingAccessors<AIMessage>(
      (message) => message.getType(),
    );
    const messages = [new AIMessage({ id: "a1", content: "Previous answer" })];

    expect(accessors.getMessageContent?.(messages, "a1")).toMatchObject({
      content: "Previous answer",
    });
    expect(accessors.getMessageContent?.(messages, "a2")).toBeUndefined();
  });

  it.each([
    { name: "beside a string", content: "19", length: 15 },
    { name: "before any content", content: "", length: 13 },
    {
      name: "once when a content block repeats it",
      content: [
        { type: "reasoning", reasoning: "Add 12 and 7." },
        { type: "text", text: "19" },
      ],
      length: 15,
    },
    {
      name: "once when a Bedrock content block repeats it",
      content: [
        {
          type: "reasoning_content",
          reasoning_content: { text: "Add 12 and 7." },
        },
        { type: "text", text: "19" },
      ],
      length: 15,
    },
    {
      name: "when the content block is empty",
      content: [{ type: "thinking", thinking: "" }],
      length: 13,
    },
  ])("counts reasoning_content $name", ({ content, length }) => {
    const { getTextLength } = createLangChainStreamingTimingAccessors<{
      id: string;
      content: unknown;
      additional_kwargs: unknown;
    }>(() => "ai");
    const message = {
      id: "a1",
      content,
      additional_kwargs: { reasoning_content: "Add 12 and 7." },
    };
    expect(getTextLength([message], "a1")).toBe(length);
  });
});

describe("Bedrock Converse reasoning_content blocks", () => {
  it.each([
    {
      name: "nested text",
      block: { reasoning_content: { text: "Add 12 and 7." } },
      part: { type: "reasoning", text: "Add 12 and 7." },
      length: 13,
    },
    {
      name: "a signature alone",
      block: { reasoning_content: { signature: "sig" } },
      part: null,
      length: 0,
    },
    {
      name: "Python redacted content",
      block: { reasoning_content: { redacted_content: "b3BhcXVl" } },
      part: null,
      length: 0,
    },
    {
      name: "JavaScript redacted content",
      block: { redactedContent: "b3BhcXVl" },
      part: null,
      length: 0,
    },
    {
      name: "an unknown shape",
      block: { reasoningText: { text: "Add 12 and 7." } },
      part: undefined,
      length: 0,
    },
  ])("converts and counts $name", ({ block, part, length }) => {
    const content = { type: "reasoning_content", ...block };
    const { getTextLength } = createLangChainStreamingTimingAccessors<{
      id: string;
      content: unknown;
    }>(() => "ai");
    expect(convertLangChainContentBlock(content as never)).toEqual(part);
    expect(getTextLength([{ id: "a1", content: [content] }], "a1")).toBe(
      length,
    );
  });
});

describe("convertLangChainContentBlock standard content blocks", () => {
  it.each([
    [
      { data: "ZmFrZQ==", mimeType: "image/png" },
      "data:image/png;base64,ZmFrZQ==",
    ],
    [
      { base64: "ZmFrZQ==", mime_type: "image/png" },
      "data:image/png;base64,ZmFrZQ==",
    ],
    [{ url: "https://cdn.example/a.png" }, "https://cdn.example/a.png"],
  ])("preserves the filename on an image block %j", (source, image) => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        ...source,
        metadata: { filename: "diagram.png" },
      }),
    ).toEqual({ type: "image", image, filename: "diagram.png" });
  });

  it("converts a base64 image block to an image part", () => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        mimeType: "image/png",
        data: "ZmFrZQ==",
      }),
    ).toEqual({ type: "image", image: "data:image/png;base64,ZmFrZQ==" });
  });

  it("converts a url image block to an image part", () => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        mimeType: "image/png",
        url: "https://cdn.example/a.png",
      }),
    ).toEqual({ type: "image", image: "https://cdn.example/a.png" });
  });

  it("keeps a base64 image block that already carries a data url", () => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        mimeType: "image/png",
        data: "data:image/png;base64,ZmFrZQ==",
      }),
    ).toEqual({ type: "image", image: "data:image/png;base64,ZmFrZQ==" });
  });

  it("keeps a percent-encoded data url out of a base64 envelope", () => {
    const image = "data:image/svg+xml,%3Csvg%3E%3C/svg%3E";
    expect(
      convertLangChainContentBlock({
        type: "image",
        mimeType: "image/svg+xml",
        data: image,
      }),
    ).toEqual({ type: "image", image });
  });

  it("keeps an uppercase data url scheme out of a base64 envelope", () => {
    const image = "DATA:image/png;base64,ZmFrZQ==";
    expect(
      convertLangChainContentBlock({
        type: "image",
        mimeType: "image/png",
        data: image,
      }),
    ).toEqual({ type: "image", image });
  });

  it("reads the camelCase mime type of a base64 file block", () => {
    expect(
      convertLangChainContentBlock({
        type: "file",
        mimeType: "application/pdf",
        data: "JVBERi0=",
      }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "JVBERi0=",
      mimeType: "application/pdf",
    });
  });

  it("resolves the url of a file block that carries no source_type", () => {
    expect(
      convertLangChainContentBlock({
        type: "file",
        mimeType: "application/pdf",
        url: "https://cdn.example/a.pdf",
        metadata: { filename: "a.pdf" },
      }),
    ).toEqual({
      type: "file",
      filename: "a.pdf",
      data: "https://cdn.example/a.pdf",
      mimeType: "application/pdf",
      sourceType: "url",
    });
  });

  it("resolves the fileId of a file block as an id source", () => {
    expect(
      convertLangChainContentBlock({
        type: "file",
        mimeType: "application/pdf",
        fileId: "file-abc123",
      }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "file-abc123",
      mimeType: "application/pdf",
      sourceType: "id",
    });
  });

  it("reads the Python base64 field of an image block", () => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        mime_type: "image/png",
        base64: "ZmFrZQ==",
      }),
    ).toEqual({ type: "image", image: "data:image/png;base64,ZmFrZQ==" });
  });

  it("resolves the Python file_id field as an id source", () => {
    expect(
      convertLangChainContentBlock({
        type: "file",
        mime_type: "application/pdf",
        file_id: "file-python-123",
      }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "file-python-123",
      mimeType: "application/pdf",
      sourceType: "id",
    });
  });

  it("converts a video block to a file part", () => {
    expect(
      convertLangChainContentBlock({
        type: "video",
        mimeType: "video/mp4",
        data: "ZmFrZQ==",
      }),
    ).toEqual({
      type: "file",
      filename: "video.mp4",
      data: "ZmFrZQ==",
      mimeType: "video/mp4",
    });
  });

  it("converts an audio block that names its mime type in camelCase", () => {
    expect(
      convertLangChainContentBlock({
        type: "audio",
        mimeType: "audio/wav",
        data: "ZmFrZQ==",
      }),
    ).toEqual({
      type: "file",
      filename: "audio.wav",
      data: "ZmFrZQ==",
      mimeType: "audio/wav",
    });
  });

  it("converts a text-plain block to a file part", () => {
    expect(
      convertLangChainContentBlock({
        type: "text-plain",
        data: "ZmFrZQ==",
        metadata: { filename: "notes.txt" },
      }),
    ).toEqual({
      type: "file",
      filename: "notes.txt",
      data: "ZmFrZQ==",
      mimeType: "text/plain",
    });
  });

  it("falls back to a file part for an image referenced by id", () => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        mimeType: "image/png",
        fileId: "file-abc123",
      }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "file-abc123",
      mimeType: "image/png",
      sourceType: "id",
    });
  });

  it("falls back to a file part for a base64 image with no mime type", () => {
    expect(
      convertLangChainContentBlock({ type: "image", data: "ZmFrZQ==" }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "ZmFrZQ==",
      mimeType: "application/octet-stream",
    });
  });

  it("reports a block whose payload is not a string as unknown", () => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        mimeType: "image/png",
        data: new Uint8Array([1, 2, 3]),
      }),
    ).toBeUndefined();
  });

  it("converts a text-plain block carrying inline text to a base64 file part", () => {
    expect(
      convertLangChainContentBlock({
        type: "text-plain",
        text: "hello",
      }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "aGVsbG8=",
      mimeType: "text/plain",
    });
  });

  it("round-trips non-ASCII inline text through base64", () => {
    const text = "héllo ✓ https://example.com";
    const part = convertLangChainContentBlock({ type: "text-plain", text });
    expect(part).toMatchObject({ type: "file", mimeType: "text/plain" });
    const data = (part as { data: string }).data;
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
    expect(new TextDecoder().decode(bytes)).toBe(text);
  });
});

describe("convertLangChainContentBlock legacy data content blocks", () => {
  it("converts a base64 file block that names its mime type in snake_case", () => {
    expect(
      convertLangChainContentBlock({
        type: "file",
        data: "JVBERi0=",
        mime_type: "application/pdf",
        source_type: "base64",
        metadata: { filename: "a.pdf" },
      }),
    ).toEqual({
      type: "file",
      filename: "a.pdf",
      data: "JVBERi0=",
      mimeType: "application/pdf",
    });
  });

  it("converts a url source file block", () => {
    expect(
      convertLangChainContentBlock({
        type: "file",
        url: "https://cdn.example/a.pdf",
        mime_type: "application/pdf",
        source_type: "url",
      }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "https://cdn.example/a.pdf",
      mimeType: "application/pdf",
      sourceType: "url",
    });
  });

  it("converts an id source file block", () => {
    expect(
      convertLangChainContentBlock({
        type: "file",
        id: "file-abc123",
        source_type: "id",
      }),
    ).toEqual({
      type: "file",
      filename: "file",
      data: "file-abc123",
      mimeType: "application/octet-stream",
      sourceType: "id",
    });
  });

  it("converts a base64 audio block", () => {
    expect(
      convertLangChainContentBlock({
        type: "audio",
        data: "ZmFrZQ==",
        mime_type: "audio/mp3",
        source_type: "base64",
      }),
    ).toEqual({
      type: "file",
      filename: "audio.mp3",
      data: "ZmFrZQ==",
      mimeType: "audio/mp3",
    });
  });

  it("converts a base64 image data block", () => {
    expect(
      convertLangChainContentBlock({
        type: "image",
        data: "ZmFrZQ==",
        mime_type: "image/png",
        source_type: "base64",
      }),
    ).toEqual({ type: "image", image: "data:image/png;base64,ZmFrZQ==" });
  });

  it("leaves an unknown block type unconverted", () => {
    expect(
      convertLangChainContentBlock({
        type: "non_standard",
      } as never),
    ).toBeUndefined();
  });
});
