import type { AppendMessage } from "@assistant-ui/core";
import type { FlueConversationMessage } from "@flue/react";
import { describe, expect, it } from "vitest";
import { convertFlueMessages, getFlueSendMessage } from "./convertFlueMessages";

const messages: FlueConversationMessage[] = [
  {
    id: "user-1",
    role: "user",
    purpose: "user",
    display: "visible",
    parts: [
      { type: "text", text: "Run it", state: "done" },
      {
        type: "file",
        id: "file-1",
        url: "https://example.com/image.png",
        mediaType: "image/png",
        filename: "image.png",
        size: 42,
      },
    ],
  },
  {
    id: "assistant-1",
    role: "assistant",
    purpose: "assistant",
    display: "visible",
    submissionId: "submission-1",
    metadata: { model: "demo", timestamp: "2026-09-23T12:00:00.000Z" },
    parts: [
      { type: "reasoning", text: "Planning", state: "done" },
      {
        type: "dynamic-tool",
        toolName: "run_demo",
        toolCallId: "tool-1",
        state: "output-available",
        input: { target: "demo" },
        output: { ok: true },
        durationMs: 25,
      },
      { type: "data-progress", data: { value: 100 } },
      { type: "text", text: "Finished", state: "streaming" },
    ],
  },
  {
    id: "diagnostic-1",
    role: "system",
    purpose: "advisory",
    display: "diagnostic",
    parts: [{ type: "text", text: "Internal advisory", state: "done" }],
  },
];

describe("convertFlueMessages", () => {
  it("maps visible message parts and hides diagnostic messages", () => {
    const converted = convertFlueMessages(messages, {
      isRunning: true,
      getCreatedAt: () => new Date("2026-09-23T12:00:00.000Z"),
    });

    expect(converted).toHaveLength(2);
    expect(converted[0]).toMatchObject({
      id: "user-1",
      role: "user",
      content: [{ type: "text", text: "Run it" }],
      attachments: [
        {
          id: "file-1",
          type: "image",
          name: "image.png",
          contentType: "image/png",
          content: [
            {
              type: "image",
              image: "https://example.com/image.png",
              filename: "image.png",
            },
          ],
        },
      ],
    });
    expect(converted[1]).toMatchObject({
      id: "assistant-1",
      role: "assistant",
      status: { type: "running" },
      content: [
        {
          type: "reasoning",
          text: "Planning",
          status: { type: "complete" },
        },
        {
          type: "tool-call",
          toolCallId: "tool-1",
          toolName: "run_demo",
          args: { target: "demo" },
          result: { ok: true },
          providerMetadata: { flue: { durationMs: 25 } },
        },
        { type: "data", name: "progress", data: { value: 100 } },
        {
          type: "text",
          text: "Finished",
          status: { type: "running" },
        },
      ],
      metadata: {
        custom: {
          model: "demo",
          timestamp: "2026-09-23T12:00:00.000Z",
          purpose: "assistant",
          display: "visible",
          submissionId: "submission-1",
        },
      },
    });
  });

  it("maps tool errors onto error results", () => {
    const [converted] = convertFlueMessages([
      {
        id: "assistant-2",
        role: "assistant",
        purpose: "assistant",
        display: "visible",
        parts: [
          {
            type: "dynamic-tool",
            toolName: "run_demo",
            toolCallId: "tool-2",
            state: "output-error",
            input: { target: "demo" },
            errorText: "Demo failed",
          },
        ],
      },
    ]);

    expect(converted?.content[0]).toMatchObject({
      type: "tool-call",
      toolCallId: "tool-2",
      args: { target: "demo" },
      result: { error: "Demo failed" },
      isError: true,
    });
  });

  it("reads createdAt from the Flue timestamp unless getCreatedAt overrides it", () => {
    const assistant = messages[1]!;
    const override = new Date("2026-09-24T08:00:00.000Z");

    expect(convertFlueMessages([assistant])[0]?.createdAt).toEqual(
      new Date("2026-09-23T12:00:00.000Z"),
    );
    expect(
      convertFlueMessages([assistant], { getCreatedAt: () => override })[0]
        ?.createdAt,
    ).toEqual(override);
  });

  it("maps the active Flue error onto the last assistant message", () => {
    const converted = convertFlueMessages(messages.slice(0, 2), {
      error: new Error("stream failed"),
    });

    expect(converted[1]?.status).toMatchObject({
      type: "incomplete",
      reason: "error",
      error: { code: "unknown", message: "stream failed" },
    });
  });

  it("adds an assistant error message when sending fails before a reply", () => {
    const converted = convertFlueMessages(messages.slice(0, 1), {
      error: new Error("send failed"),
    });

    expect(converted.at(-1)).toMatchObject({
      role: "assistant",
      status: {
        type: "incomplete",
        reason: "error",
        error: { code: "unknown", message: "send failed" },
      },
    });
  });

  it("maps failed and aborted settlements onto assistant status", () => {
    const aborted = convertFlueMessages(messages.slice(0, 2), {
      settlements: [{ submissionId: "submission-1", outcome: "aborted" }],
    });
    expect(aborted[1]?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });

    const failed = convertFlueMessages(messages.slice(0, 2), {
      settlements: [
        {
          submissionId: "submission-1",
          outcome: "failed",
          error: new Error("model failed"),
        },
      ],
    });
    expect(failed[1]?.status).toEqual({
      type: "incomplete",
      reason: "error",
      error: { code: "unknown", message: "model failed" },
    });
  });

  it("keeps restored terminal statuses scoped to their submissions", () => {
    const converted = convertFlueMessages(
      [
        { ...messages[1]!, id: "failed-reply", submissionId: "failed" },
        { ...messages[1]!, id: "aborted-reply", submissionId: "aborted" },
        { ...messages[1]!, id: "completed-reply", submissionId: "completed" },
      ],
      {
        settlements: [
          { submissionId: "failed", outcome: "failed", error: "model failed" },
          { submissionId: "aborted", outcome: "aborted" },
          { submissionId: "completed", outcome: "completed" },
        ],
      },
    );

    expect(converted).toMatchObject([
      {
        id: "failed-reply",
        status: {
          type: "incomplete",
          reason: "error",
          error: { code: "unknown", message: "model failed" },
        },
      },
      {
        id: "aborted-reply",
        status: { type: "incomplete", reason: "cancelled" },
      },
      {
        id: "completed-reply",
        status: { type: "complete", reason: "unknown" },
      },
    ]);
  });

  it("ignores unknown assistant part types", () => {
    const converted = convertFlueMessages([
      {
        id: "assistant-unknown",
        role: "assistant",
        purpose: "assistant",
        display: "visible",
        parts: [
          { type: "text", text: "Known", state: "done" },
          {
            type: "source-url",
            url: "https://example.com/source",
          } as unknown as FlueConversationMessage["parts"][number],
        ],
      },
    ]);

    expect(converted[0]?.content).toHaveLength(1);
    expect(converted[0]?.content[0]).toMatchObject({
      type: "text",
      text: "Known",
      status: { type: "complete" },
    });
  });
});

const appendMessage = (
  content: AppendMessage["content"],
  attachments: AppendMessage["attachments"] = [],
): AppendMessage => ({
  role: "user",
  content,
  attachments,
  createdAt: new Date(),
  metadata: { custom: {} },
  parentId: null,
  sourceId: null,
  runConfig: undefined,
});

describe("getFlueSendMessage", () => {
  it("converts text and data URL images into Flue's send shape", () => {
    expect(
      getFlueSendMessage(
        appendMessage([
          { type: "text", text: "Describe this" },
          {
            type: "image",
            image: "data:image/png;base64,aGVsbG8=",
            filename: "demo.png",
          },
        ]),
      ),
    ).toEqual({
      message: "Describe this",
      images: [
        {
          type: "image",
          data: "aGVsbG8=",
          mimeType: "image/png",
          filename: "demo.png",
        },
      ],
    });
  });

  it("sends composer image attachments with their attachment name", () => {
    expect(
      getFlueSendMessage(
        appendMessage(
          [{ type: "text", text: "What is this?" }],
          [
            {
              id: "attachment-1",
              type: "image",
              name: "photo.png",
              contentType: "image/png",
              status: { type: "complete" },
              content: [
                { type: "image", image: "data:image/png;base64,aGVsbG8=" },
              ],
            },
          ],
        ),
      ),
    ).toEqual({
      message: "What is this?",
      images: [
        {
          type: "image",
          data: "aGVsbG8=",
          mimeType: "image/png",
          filename: "photo.png",
        },
      ],
    });
  });

  it("sends PDF files as Flue documents", () => {
    expect(
      getFlueSendMessage(
        appendMessage(
          [
            { type: "text", text: "Summarize these" },
            {
              type: "file",
              data: "aGVsbG8=",
              mimeType: "application/pdf",
              filename: "demo.pdf",
            },
          ],
          [
            {
              id: "attachment-1",
              type: "document",
              name: "report.pdf",
              contentType: "application/pdf",
              status: { type: "complete" },
              content: [
                {
                  type: "file",
                  data: "data:application/pdf;base64,d29ybGQ=",
                  mimeType: "application/pdf",
                },
              ],
            },
          ],
        ),
      ),
    ).toEqual({
      message: "Summarize these",
      documents: [
        {
          type: "document",
          data: "aGVsbG8=",
          mimeType: "application/pdf",
          filename: "demo.pdf",
        },
        {
          type: "document",
          data: "d29ybGQ=",
          mimeType: "application/pdf",
          filename: "report.pdf",
        },
      ],
    });
  });

  it("matches the PDF media type case-insensitively", () => {
    expect(
      getFlueSendMessage(
        appendMessage([
          { type: "file", data: "aGVsbG8=", mimeType: " Application/PDF " },
        ]),
      ).documents,
    ).toEqual([
      { type: "document", data: "aGVsbG8=", mimeType: "application/pdf" },
    ]);
  });

  it.each([
    ["an absolute URL", { data: "https://example.com/demo.pdf" }],
    ["a URL reference", { data: "/uploads/demo.pdf", sourceType: "url" }],
    ["an id reference", { data: "file_123", sourceType: "id" }],
  ] as const)("rejects PDF files given by %s", (_, source) => {
    expect(() =>
      getFlueSendMessage(
        appendMessage([
          { type: "file", mimeType: "application/pdf", ...source },
        ]),
      ),
    ).toThrow("Flue document attachments must contain base64 data");
  });

  it("rejects PDF files whose data URL holds another media type", () => {
    expect(() =>
      getFlueSendMessage(
        appendMessage([
          {
            type: "file",
            data: "data:image/png;base64,aGVsbG8=",
            mimeType: "application/pdf",
          },
        ]),
      ),
    ).toThrow("Flue document attachments must contain PDF data");
  });

  it("rejects files that are neither images nor PDFs", () => {
    expect(() =>
      getFlueSendMessage(
        appendMessage([
          {
            type: "file",
            data: "aGVsbG8=",
            mimeType: "text/plain",
            filename: "notes.txt",
          },
        ]),
      ),
    ).toThrow("Flue only supports image and PDF attachments");
  });

  it("sniffs image media types when the browser provides no useful type", () => {
    expect(
      getFlueSendMessage(
        appendMessage([
          {
            type: "image",
            image:
              "data:application/octet-stream;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w==",
            filename: "photo",
          },
        ]),
      ),
    ).toEqual({
      message: "",
      images: [
        {
          type: "image",
          data: "/9j/4AAQSkZJRgABAQAAAQABAAD/2w==",
          mimeType: "image/jpeg",
          filename: "photo",
        },
      ],
    });
  });

  it.each([
    "https://example.com/demo.png",
    "blob:https://example.com/0f1e2d3c",
    "data:image/svg+xml,%3Csvg%3E%3C/svg%3E",
  ])("rejects %s because Flue expects base64 bytes", (image) => {
    expect(() =>
      getFlueSendMessage(appendMessage([{ type: "image", image }])),
    ).toThrow("Flue image attachments must contain base64 data");
  });
});
