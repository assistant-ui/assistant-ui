import { describe, expect, it, vi } from "vitest";
import { auiV0DecodeSafely, auiV0Encode } from "../react/runtimes/cloud/auiV0";

describe("auiV0Encode", () => {
  it("warns about non-JSON data on both paths without serializing it for the warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const part = { type: "data" as const, name: "sample", data: 1n };
    try {
      const encoded = auiV0Encode({
        id: "local",
        createdAt: new Date(0),
        role: "user",
        metadata: { custom: {} },
        content: [part],
        attachments: [
          {
            id: "a",
            type: "file",
            name: "data",
            status: { type: "complete" },
            content: [part],
          },
        ],
      });
      expect(encoded.content[0]).toEqual(part);
      expect(encoded.attachments?.[0]?.content[0]).toEqual(part);
      expect(warn).toHaveBeenCalledWith("attachment data is not JSON!");
      expect(warn).toHaveBeenCalledWith("data part is not JSON!");
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps attachment and message omission rules distinct for malformed media fields", () => {
    const content = [
      { type: "image", image: "image-url", providerMetadata: null },
      {
        type: "file",
        data: "data",
        mimeType: "text/plain",
        sourceType: "",
        filename: "",
      },
    ] as never;
    const encoded = auiV0Encode({
      id: "local",
      createdAt: new Date(0),
      role: "user",
      metadata: { custom: {} },
      content,
      attachments: [
        {
          id: "a",
          type: "file",
          name: "parts",
          status: { type: "complete" },
          content,
        },
      ],
    });
    expect(encoded.attachments?.[0]?.content).toStrictEqual(content);
    expect(encoded.content).toStrictEqual([
      { type: "image", image: "image-url" },
      { type: "file", data: "data", mimeType: "text/plain", filename: "" },
    ]);
  });

  it("round-trips optional identities on attachment text, image, file, and data parts", () => {
    const parts = [
      { type: "text" as const, id: "text-1", text: "hello" },
      {
        type: "image" as const,
        id: "image-1",
        image: "https://example.com/image.png",
      },
      {
        type: "file" as const,
        id: "file-1",
        data: "https://example.com/file.pdf",
        mimeType: "application/pdf",
      },
      { type: "data" as const, id: "data-1", name: "chart", data: { x: 1 } },
      { type: "text" as const, id: "", text: "empty id" },
      { type: "text" as const, text: "without id" },
    ];
    const encoded = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      content: [{ type: "text", text: "hello" }],
      metadata: { custom: {} },
      attachments: [
        {
          id: "attachment",
          type: "file",
          name: "parts.json",
          status: { type: "complete" },
          content: parts,
        },
      ],
    });
    expect(encoded.attachments?.[0]?.content).toEqual(parts);
    expect(encoded.attachments?.[0]?.content[5]).not.toHaveProperty("id");

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      format: "aui/v0",
      content: encoded as never,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
    });
    if (decoded?.message.role !== "user") throw new Error("expected user");
    expect(decoded.message.attachments[0]?.content).toEqual(parts);
  });

  it("round-trips optional identities on text, reasoning, data, file, and image parts", () => {
    const parts = [
      { type: "text" as const, id: "text-1", text: "hello" },
      { type: "reasoning" as const, id: "reasoning-1", text: "thinking" },
      { type: "data" as const, id: "data-1", name: "chart", data: { x: 1 } },
      {
        type: "file" as const,
        id: "file-1",
        data: "https://example.com/file.pdf",
        mimeType: "application/pdf",
      },
      {
        type: "image" as const,
        id: "image-1",
        image: "https://example.com/image.png",
      },
      { type: "text" as const, text: "without id" },
    ];
    const encoded = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: parts,
    });

    expect(encoded.content).toEqual(parts);
    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      format: "aui/v0",
      content: encoded as never,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
    });
    expect(decoded?.message.content).toEqual(parts);
  });

  it("preserves document source parts in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        {
          type: "source",
          sourceType: "document",
          id: "doc_123",
          title: "proposal.pdf",
          mediaType: "application/pdf",
          filename: "proposal.pdf",
          providerMetadata: {
            openai: {
              type: "file_citation",
              fileId: "file_123",
              index: 0,
            },
          },
        },
      ],
    });

    expect(encoded.content).toEqual([
      {
        type: "source",
        sourceType: "document",
        id: "doc_123",
        title: "proposal.pdf",
        mediaType: "application/pdf",
        filename: "proposal.pdf",
        providerMetadata: {
          openai: {
            type: "file_citation",
            fileId: "file_123",
            index: 0,
          },
        },
      },
    ]);
  });

  it("preserves a pending tool-call approval in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "requires-action", reason: "tool-calls" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "send_email",
          args: {},
          argsText: "{}",
          approval: { id: "a1" },
        },
      ],
    });

    const toolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(toolCall).toMatchObject({ approval: { id: "a1" } });
  });

  it("round-trips an answered questionnaire approval", () => {
    const approval = {
      id: "a1",
      display: "questions" as const,
      questions: [
        {
          id: "scope",
          prompt: "Which files?",
          options: [{ id: "src", label: "src" }],
          multiple: true,
        },
      ],
      approved: true,
      answers: { scope: { optionIds: ["src"] } },
    };
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "ask",
          args: {},
          argsText: "{}",
          result: "ok",
          approval,
        },
      ],
    });

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    const toolCall = decoded?.message.content.find(
      (p) => p.type === "tool-call",
    );
    expect(toolCall).toMatchObject({ approval });
  });

  it("preserves user attachments in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [{ type: "text", text: "please review this" }],
      attachments: [
        {
          id: "att-1",
          type: "document",
          name: "proposal.pdf",
          contentType: "application/pdf",
          status: { type: "complete" },
          content: [
            {
              type: "file",
              data: "data:application/pdf;base64,JVBERi0xLjQ=",
              mimeType: "application/pdf",
              filename: "proposal.pdf",
            },
          ],
        },
      ],
    });

    expect(encoded.attachments).toEqual([
      {
        id: "att-1",
        type: "document",
        name: "proposal.pdf",
        contentType: "application/pdf",
        status: { type: "complete" },
        content: [
          {
            type: "file",
            data: "data:application/pdf;base64,JVBERi0xLjQ=",
            mimeType: "application/pdf",
            filename: "proposal.pdf",
          },
        ],
      },
    ]);
  });

  it("preserves file sourceType in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [
        {
          type: "file",
          data: "file-abc123",
          mimeType: "application/pdf",
          filename: "a.pdf",
          sourceType: "id",
        },
      ],
      attachments: [
        {
          id: "att-1",
          type: "document",
          name: "a.pdf",
          contentType: "application/pdf",
          status: { type: "complete" },
          content: [
            {
              type: "file",
              data: "file-abc123",
              mimeType: "application/pdf",
              filename: "a.pdf",
              sourceType: "id",
            },
          ],
        },
      ],
    });

    expect(encoded.content).toEqual([
      {
        type: "file",
        data: "file-abc123",
        mimeType: "application/pdf",
        filename: "a.pdf",
        sourceType: "id",
      },
    ]);
    expect(encoded.attachments?.[0]?.content).toEqual([
      {
        type: "file",
        data: "file-abc123",
        mimeType: "application/pdf",
        filename: "a.pdf",
        sourceType: "id",
      },
    ]);
  });

  it("omits missing attachment contentType in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [{ type: "text", text: "please review this" }],
      attachments: [
        {
          id: "att-1",
          type: "document",
          name: "notes.txt",
          status: { type: "complete" },
          content: [{ type: "text", text: "notes" }],
        },
      ],
    });

    expect(encoded.attachments).toEqual([
      {
        id: "att-1",
        type: "document",
        name: "notes.txt",
        status: { type: "complete" },
        content: [{ type: "text", text: "notes" }],
      },
    ]);
  });

  it("drops per-part status from message parts in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        { type: "reasoning", text: "thinking", status: { type: "complete" } },
        { type: "text", text: "answer", status: { type: "running" } },
      ],
    });

    expect(encoded.content).toEqual([
      { type: "reasoning", text: "thinking" },
      { type: "text", text: "answer" },
    ]);
  });

  it("preserves reasoning provider metadata", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date(),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      content: [
        {
          type: "reasoning",
          text: "thinking",
          providerMetadata: { "assistant-ui": { duration: 3200 } },
        },
      ],
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
    });
    expect(encoded.content).toEqual([
      {
        type: "reasoning",
        text: "thinking",
        providerMetadata: { "assistant-ui": { duration: 3200 } },
      },
    ]);
  });

  it("preserves reasoning summaries and omits absent summaries", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        { type: "reasoning", text: "thinking", unstable_summary: "Planning" },
        { type: "reasoning", text: "more thinking", unstable_summary: "" },
        { type: "reasoning", text: "no summary" },
      ],
    });

    expect(encoded.content).toEqual([
      { type: "reasoning", text: "thinking", unstable_summary: "Planning" },
      { type: "reasoning", text: "more thinking", unstable_summary: "" },
      { type: "reasoning", text: "no summary" },
    ]);
  });

  it("drops per-part status from attachment content in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [{ type: "text", text: "please review this" }],
      attachments: [
        {
          id: "att-1",
          type: "document",
          name: "notes.txt",
          status: { type: "complete" },
          content: [
            { type: "text", text: "notes", status: { type: "running" } },
          ],
        },
      ],
    });

    expect(encoded.attachments?.[0]?.content).toEqual([
      { type: "text", text: "notes" },
    ]);
  });

  it("preserves every attachment content field the wire shape carries in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [{ type: "text", text: "please review these" }],
      attachments: [
        {
          id: "att-1",
          type: "file",
          name: "bundle",
          status: { type: "complete" },
          content: [
            {
              type: "image",
              image: "data:image/png;base64,iVBORw0KGgo=",
              filename: "shot.png",
            },
            {
              type: "audio",
              audio: { data: "data:audio/mp3;base64,SUQzAw==", format: "mp3" },
            },
            { type: "data", name: "telemetry", data: { runs: 3 } },
          ],
        },
      ],
    });

    expect(encoded.attachments?.[0]?.content).toEqual([
      {
        type: "image",
        image: "data:image/png;base64,iVBORw0KGgo=",
        filename: "shot.png",
      },
      {
        type: "audio",
        audio: { data: "data:audio/mp3;base64,SUQzAw==", format: "mp3" },
      },
      { type: "data", name: "telemetry", data: { runs: 3 } },
    ]);
  });

  it("preserves data message parts verbatim in the core cloud encoder", () => {
    const encoded = auiV0Encode({
      id: "m1",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        { type: "text", text: "planned" },
        { type: "data", name: "PredictState", data: { steps: ["a"] } },
        { type: "data", name: "PredictState", data: '{"steps":["a","b"]}' },
      ],
    });

    expect(encoded.content).toEqual([
      { type: "text", text: "planned" },
      { type: "data", name: "PredictState", data: { steps: ["a"] } },
      { type: "data", name: "PredictState", data: '{"steps":["a","b"]}' },
    ]);
  });

  it("omits absent image filename and provider metadata", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      attachments: [],
      content: [{ type: "image", image: "data:image/png;base64,iVBORw0KGgo=" }],
    });

    const image = content.content[0];
    expect(image).not.toHaveProperty("filename");
    expect(image).not.toHaveProperty("providerMetadata");
  });

  it("omits absent text provider metadata", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [{ type: "text", text: "answer" }],
    });

    expect(content.content[0]).not.toHaveProperty("providerMetadata");
  });
});

describe("auiV0DecodeSafely", () => {
  it("round-trips an empty redacted reasoning part in order alongside a summary", () => {
    const parts = [
      { type: "text", text: "Before" },
      { type: "reasoning", text: "", unstable_redacted: true },
      { type: "text", text: "After" },
      { type: "reasoning", text: "thinking", unstable_summary: "Planning" },
      { type: "reasoning", text: "visible", unstable_redacted: false },
    ] as const;
    const encoded = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: parts,
    });

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    expect(decoded?.message.content).toStrictEqual(parts);
    expect(encoded.content).toStrictEqual(parts);
  });

  it("round-trips reasoning timing", () => {
    const encoded = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        {
          type: "reasoning",
          text: "thinking",
          timing: { startedAt: 1_000, completedAt: 13_000 },
        },
        { type: "reasoning", text: "untimed" },
      ],
    });

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    expect(decoded?.message.content).toEqual([
      {
        type: "reasoning",
        text: "thinking",
        timing: { startedAt: 1_000, completedAt: 13_000 },
      },
      { type: "reasoning", text: "untimed" },
    ]);
  });

  it("round-trips a reasoning summary without text", () => {
    const encoded = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        {
          type: "reasoning",
          text: "",
          unstable_summary: "Searching the codebase",
        },
      ],
    });

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    expect(decoded?.message.content).toEqual([
      {
        type: "reasoning",
        text: "",
        unstable_summary: "Searching the codebase",
      },
    ]);
  });

  it("round-trips a pending tool-call approval so a paused run stays resumable", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "requires-action", reason: "tool-calls" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "send_email",
          args: {},
          argsText: "{}",
          approval: { id: "a1" },
        },
      ],
    });

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
      format: "aui/v0",
      content: content as never,
    });

    if (decoded?.message.role !== "assistant")
      throw new Error("expected assistant");
    const toolCall = decoded.message.content.find(
      (p) => p.type === "tool-call",
    );
    expect(toolCall?.type === "tool-call" && toolCall.approval).toEqual({
      id: "a1",
    });
  });

  it("restores user attachments from core cloud history", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [{ type: "text", text: "please review this" }],
      attachments: [
        {
          id: "att-1",
          type: "document",
          name: "proposal.pdf",
          contentType: "application/pdf",
          status: { type: "complete" },
          content: [
            {
              type: "file",
              data: "data:application/pdf;base64,JVBERi0xLjQ=",
              mimeType: "application/pdf",
              filename: "proposal.pdf",
            },
          ],
        },
      ],
    });

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
      format: "aui/v0",
      content: content as never,
    });

    expect(decoded?.message.role).toBe("user");
    if (decoded?.message.role !== "user") throw new Error("expected user");
    expect(decoded.message.attachments).toEqual([
      {
        id: "att-1",
        type: "document",
        name: "proposal.pdf",
        contentType: "application/pdf",
        status: { type: "complete" },
        content: [
          {
            type: "file",
            data: "data:application/pdf;base64,JVBERi0xLjQ=",
            mimeType: "application/pdf",
            filename: "proposal.pdf",
          },
        ],
      },
    ]);
  });

  const toolCallMessage = (
    part: Record<string, unknown>,
  ): Parameters<typeof auiV0Encode>[0] => ({
    id: "m1",
    createdAt: new Date("2026-03-15T00:00:00.000Z"),
    role: "assistant",
    status: { type: "complete", reason: "stop" },
    metadata: {
      unstable_state: null,
      unstable_annotations: [],
      unstable_data: [],
      steps: [],
      custom: {},
    },
    content: [
      {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "check_flag",
        args: {},
        argsText: "{}",
        ...part,
      },
    ],
  });

  const artifact = { reportId: "report-1" };
  const artifactModelContent = [
    { type: "text" as const, text: "The report is ready." },
    {
      type: "file" as const,
      data: "data:application/pdf;base64,JVBERi0xLjQ=",
      mediaType: "application/pdf",
      filename: "report.pdf",
    },
  ];
  const providerMetadata = { openai: { responseId: "resp-1" } };

  it.each([
    ["false", false],
    ["zero", 0],
    ["an empty string", ""],
    ["null", null],
  ])("preserves %s as a tool-call result", (_label, result) => {
    const encoded = auiV0Encode(toolCallMessage({ result }));

    const toolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(toolCall).toHaveProperty("result", result);
  });

  it("omits the result of a tool call that has not settled", () => {
    const encoded = auiV0Encode(toolCallMessage({}));

    const toolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(toolCall).not.toHaveProperty("result");
  });

  it("does not warn about a tool call that has not settled", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      auiV0Encode(toolCallMessage({}));
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps tool-call artifact, model content, and provider metadata", () => {
    const encoded = auiV0Encode(
      toolCallMessage({
        artifact,
        modelContent: artifactModelContent,
        providerMetadata,
      }),
    );

    const toolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(toolCall).toMatchObject({
      artifact,
      modelContent: artifactModelContent,
      providerMetadata,
    });
  });

  it("restores tool-call artifact, model content, and provider metadata", () => {
    const encoded = auiV0Encode(
      toolCallMessage({
        artifact,
        modelContent: artifactModelContent,
        providerMetadata,
      }),
    );
    const decoded = auiV0DecodeSafely({
      id: "m1",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    const toolCall = decoded?.message.content.find(
      (p) => p.type === "tool-call",
    );
    expect(toolCall).toMatchObject({
      artifact,
      modelContent: artifactModelContent,
      providerMetadata,
    });
  });

  it("omits a non-JSON tool-call artifact without dropping the result", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const encoded = auiV0Encode(
        toolCallMessage({
          artifact: { value: 1n },
          result: { kept: true },
        }),
      );

      const toolCall = encoded.content.find((p) => p.type === "tool-call");
      expect(toolCall).not.toHaveProperty("artifact");
      expect(toolCall).toHaveProperty("result", { kept: true });
      expect(warn).toHaveBeenCalledWith(
        "tool-call artifact is not JSON for call-1",
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("stores a non-finite number in an artifact as JSON does, as null", () => {
    const encoded = auiV0Encode(
      toolCallMessage({ artifact: { series: [1, Number.NaN], title: "Q3" } }),
    );

    const toolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(toolCall).toHaveProperty("artifact", {
      series: [1, null],
      title: "Q3",
    });
  });

  it("stores a tool-call artifact as its JSON form, dropping undefined fields", () => {
    const encoded = auiV0Encode(
      toolCallMessage({ artifact: { chart: [1, 2], error: undefined } }),
    );

    const toolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(toolCall).toHaveProperty("artifact", { chart: [1, 2] });
    expect(
      (toolCall as { artifact?: Record<string, unknown> }).artifact,
    ).not.toHaveProperty("error");
  });

  it("omits absent tool-call artifact, model content, and provider metadata", () => {
    const encoded = auiV0Encode(toolCallMessage({}));

    const toolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(toolCall).not.toHaveProperty("artifact");
    expect(toolCall).not.toHaveProperty("modelContent");
    expect(toolCall).not.toHaveProperty("providerMetadata");
  });

  it("stores and restores readable tool-call interactions", () => {
    const unstable_interactions = {
      entries: [
        {
          type: "action" as const,
          occurredAt: 10,
          payload: { $input: "approve" },
        },
        {
          type: "human-response" as const,
          occurredAt: 11,
          payload: false,
        },
      ],
    };
    const encoded = auiV0Encode(toolCallMessage({ unstable_interactions }));

    expect(encoded.content.find((p) => p.type === "tool-call")).toHaveProperty(
      "unstable_interactions",
      unstable_interactions,
    );

    const decoded = auiV0DecodeSafely({
      id: "m1",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    expect(
      decoded?.message.content.find((p) => p.type === "tool-call"),
    ).toHaveProperty("unstable_interactions", unstable_interactions);
  });

  it("stores only readable tool-call interactions", () => {
    const encoded = auiV0Encode(
      toolCallMessage({
        unstable_interactions: {
          entries: [
            { type: "human-response", occurredAt: 10, payload: "kept" },
            { type: "unknown", occurredAt: 11, payload: "dropped" },
          ],
        },
      }),
    );

    expect(encoded.content.find((p) => p.type === "tool-call")).toHaveProperty(
      "unstable_interactions",
      {
        entries: [{ type: "human-response", occurredAt: 10, payload: "kept" }],
      },
    );
  });

  it("carries a falsy tool-call result through a decode round trip", () => {
    const encoded = auiV0Encode(toolCallMessage({ result: false }));
    const decoded = auiV0DecodeSafely({
      id: "m1",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    const toolCall = decoded?.message.content.find(
      (p) => p.type === "tool-call",
    );
    expect(toolCall).toHaveProperty("result", false);
  });

  const modelContent = [
    { type: "text" as const, text: "The report is ready." },
    {
      type: "file" as const,
      data: "AAAA",
      mediaType: "application/pdf",
      filename: "report.pdf",
    },
  ];

  it("keeps a tool-call modelContent distinct from its result across a decode round trip", () => {
    const encoded = auiV0Encode(
      toolCallMessage({ result: { blob: "x".repeat(16) }, modelContent }),
    );
    expect(encoded.content.find((p) => p.type === "tool-call")).toHaveProperty(
      "modelContent",
      modelContent,
    );

    const decoded = auiV0DecodeSafely({
      id: "m1",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    const toolCall = decoded?.message.content.find(
      (p) => p.type === "tool-call",
    );
    expect(toolCall).toHaveProperty("result", { blob: "x".repeat(16) });
    expect(toolCall).toHaveProperty("modelContent", modelContent);
  });

  it("omits modelContent for a tool call that does not carry one", () => {
    const encoded = auiV0Encode(toolCallMessage({ result: "plain" }));

    expect(
      encoded.content.find((p) => p.type === "tool-call"),
    ).not.toHaveProperty("modelContent");
  });

  it("round-trips the preliminary marker on a tool-call result", () => {
    const encoded = auiV0Encode(
      toolCallMessage({ result: "interim", isPreliminary: true }),
    );
    const encodedToolCall = encoded.content.find((p) => p.type === "tool-call");
    expect(encodedToolCall).toMatchObject({
      result: "interim",
      isPreliminary: true,
    });

    const decoded = auiV0DecodeSafely({
      id: "m1",
      parent_id: null,
      format: "aui/v0",
      content: encoded,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
    } as unknown as Parameters<typeof auiV0DecodeSafely>[0]);

    const decodedToolCall = decoded?.message.content.find(
      (p) => p.type === "tool-call",
    );
    expect(decodedToolCall).toMatchObject({
      result: "interim",
      isPreliminary: true,
    });
  });

  it("round-trips data message parts, keeping repeated names in order", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        { type: "text", text: "planned" },
        { type: "data", name: "PredictState", data: { steps: ["a"] } },
        { type: "data", name: "PredictState", data: '{"steps":["a","b"]}' },
      ],
    });

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
      format: "aui/v0",
      content: content as never,
    });

    if (decoded?.message.role !== "assistant")
      throw new Error("expected assistant");
    expect(decoded.message.content).toEqual([
      { type: "text", text: "planned" },
      { type: "data", name: "PredictState", data: { steps: ["a"] } },
      { type: "data", name: "PredictState", data: '{"steps":["a","b"]}' },
    ]);
  });

  it("round-trips parent IDs and tool-call state", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        { type: "text", text: "answer", parentId: "text-parent" },
        {
          type: "reasoning",
          text: "thinking",
          parentId: "reasoning-parent",
        },
        {
          type: "source",
          sourceType: "url",
          id: "source-url",
          url: "https://example.com",
          parentId: "url-parent",
        },
        {
          type: "source",
          sourceType: "document",
          id: "source-document",
          title: "notes",
          mediaType: "text/plain",
          parentId: "document-parent",
        },
        {
          type: "file",
          data: "file-1",
          mimeType: "application/pdf",
          parentId: "file-parent",
        },
        {
          type: "tool-call",
          toolCallId: "tool-1",
          toolName: "review",
          args: { document: "proposal" },
          argsText: '{"document":"proposal"}',
          parentId: "tool-parent",
          interrupt: { type: "human", payload: { question: "continue?" } },
          timing: { startedAt: 10, completedAt: 20 },
          mcp: {
            app: { resourceUri: "ui://review", serverId: "server-1" },
          },
          messages: [
            {
              id: "nested",
              createdAt: new Date("2026-03-15T00:00:00.000Z"),
              role: "assistant",
              status: { type: "complete", reason: "stop" },
              metadata: {
                unstable_state: null,
                unstable_annotations: [],
                unstable_data: [],
                steps: [],
                custom: {},
              },
              content: [
                { type: "text", text: "nested", parentId: "nested-parent" },
              ],
            },
          ],
        },
        {
          type: "generative-ui",
          id: "ui-1",
          parentId: "ui-parent",
          spec: { root: { component: "Card", props: { title: "Review" } } },
        },
      ],
    });

    expect(content.content).toEqual([
      { type: "text", text: "answer", parentId: "text-parent" },
      {
        type: "reasoning",
        text: "thinking",
        parentId: "reasoning-parent",
      },
      {
        type: "source",
        sourceType: "url",
        id: "source-url",
        url: "https://example.com",
        parentId: "url-parent",
      },
      {
        type: "source",
        sourceType: "document",
        id: "source-document",
        title: "notes",
        mediaType: "text/plain",
        parentId: "document-parent",
      },
      {
        type: "file",
        data: "file-1",
        mimeType: "application/pdf",
        parentId: "file-parent",
      },
      {
        type: "tool-call",
        toolCallId: "tool-1",
        toolName: "review",
        args: { document: "proposal" },
        parentId: "tool-parent",
        interrupt: { type: "human", payload: { question: "continue?" } },
        timing: { startedAt: 10, completedAt: 20 },
        mcp: {
          app: { resourceUri: "ui://review", serverId: "server-1" },
        },
        messages: [
          {
            id: "nested",
            createdAt: "2026-03-15T00:00:00.000Z",
            role: "assistant",
            status: { type: "complete", reason: "stop" },
            metadata: {
              unstable_state: null,
              unstable_annotations: [],
              unstable_data: [],
              steps: [],
              custom: {},
            },
            content: [
              { type: "text", text: "nested", parentId: "nested-parent" },
            ],
          },
        ],
      },
      {
        type: "generative-ui",
        id: "ui-1",
        parentId: "ui-parent",
        spec: { root: { component: "Card", props: { title: "Review" } } },
      },
    ]);

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      format: "aui/v0",
      content: content as never,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
    });

    if (decoded?.message.role !== "assistant")
      throw new Error("expected assistant");
    expect(decoded.message.content).toEqual([
      { type: "text", text: "answer", parentId: "text-parent" },
      {
        type: "reasoning",
        text: "thinking",
        parentId: "reasoning-parent",
      },
      {
        type: "source",
        sourceType: "url",
        id: "source-url",
        url: "https://example.com",
        parentId: "url-parent",
      },
      {
        type: "source",
        sourceType: "document",
        id: "source-document",
        title: "notes",
        mediaType: "text/plain",
        parentId: "document-parent",
      },
      {
        type: "file",
        data: "file-1",
        mimeType: "application/pdf",
        parentId: "file-parent",
      },
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "tool-1",
        toolName: "review",
        args: { document: "proposal" },
        argsText: '{"document":"proposal"}',
        parentId: "tool-parent",
        interrupt: { type: "human", payload: { question: "continue?" } },
        timing: { startedAt: 10, completedAt: 20 },
        mcp: {
          app: { resourceUri: "ui://review", serverId: "server-1" },
        },
        messages: [
          expect.objectContaining({
            id: "nested",
            createdAt: new Date("2026-03-15T00:00:00.000Z"),
            role: "assistant",
            content: [
              { type: "text", text: "nested", parentId: "nested-parent" },
            ],
          }),
        ],
      }),
      {
        type: "generative-ui",
        id: "ui-1",
        parentId: "ui-parent",
        spec: { root: { component: "Card", props: { title: "Review" } } },
      },
    ]);
  });

  it("round-trips image filename and provider metadata", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      attachments: [],
      content: [
        {
          type: "image",
          image: "data:image/png;base64,iVBORw0KGgo=",
          filename: "screenshot.png",
          providerMetadata: { openai: { detail: "high" } },
        },
      ],
    });

    expect(content.content).toEqual([
      {
        type: "image",
        image: "data:image/png;base64,iVBORw0KGgo=",
        filename: "screenshot.png",
        providerMetadata: { openai: { detail: "high" } },
      },
    ]);

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      format: "aui/v0",
      content: content as never,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
    });

    if (decoded?.message.role !== "user") throw new Error("expected user");
    expect(decoded.message.content).toEqual([
      {
        type: "image",
        image: "data:image/png;base64,iVBORw0KGgo=",
        filename: "screenshot.png",
        providerMetadata: { openai: { detail: "high" } },
      },
    ]);
  });

  it("keeps an empty file filename like the image and attachment arms do", () => {
    const part = {
      type: "file" as const,
      data: "https://example.com/report.pdf",
      mimeType: "application/pdf",
      filename: "",
    };
    const encoded = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [
        part,
        { type: "image", image: "https://example.com/a.png", filename: "" },
      ],
      attachments: [
        {
          id: "att-1",
          type: "document",
          name: "report.pdf",
          status: { type: "complete" },
          content: [part],
        },
      ],
    });

    expect(encoded.content[0]).toEqual(part);
    expect(encoded.content[1]).toHaveProperty("filename", "");
    expect(encoded.attachments?.[0]?.content).toEqual([part]);

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      format: "aui/v0",
      content: encoded as never,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
    });
    expect(decoded?.message.content[0]).toEqual(part);
    expect(decoded?.message.content[1]).toHaveProperty("filename", "");
  });

  it("round-trips text provider metadata", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      content: [
        {
          type: "text",
          text: "answer",
          providerMetadata: { anthropic: { signature: "sig-1" } },
        },
      ],
    });

    expect(content.content).toEqual([
      {
        type: "text",
        text: "answer",
        providerMetadata: { anthropic: { signature: "sig-1" } },
      },
    ]);

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      format: "aui/v0",
      content: content as never,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
    });

    if (decoded?.message.role !== "assistant")
      throw new Error("expected assistant");
    expect(decoded.message.content).toEqual([
      {
        type: "text",
        text: "answer",
        providerMetadata: { anthropic: { signature: "sig-1" } },
      },
    ]);
  });

  it("keeps audio message and attachment parts as audio", () => {
    const content = auiV0Encode({
      id: "local",
      createdAt: new Date("2026-03-15T00:00:00.000Z"),
      role: "user",
      metadata: { custom: {} },
      content: [
        {
          type: "audio",
          audio: { data: "SUQzAw==", format: "mp3" },
        },
      ],
      attachments: [
        {
          id: "attachment",
          type: "file",
          name: "recording",
          status: { type: "complete" },
          content: [
            {
              type: "audio",
              audio: { data: "data:audio/wav;base64,UklGRg==", format: "wav" },
            },
          ],
        },
      ],
    });

    expect(content.content).toEqual([
      { type: "audio", audio: { data: "SUQzAw==", format: "mp3" } },
    ]);
    expect(content.attachments?.[0]?.content).toEqual([
      {
        type: "audio",
        audio: { data: "data:audio/wav;base64,UklGRg==", format: "wav" },
      },
    ]);

    const decoded = auiV0DecodeSafely({
      id: "cloud",
      parent_id: null,
      height: 0,
      format: "aui/v0",
      content: content as never,
      created_at: new Date("2026-03-15T00:00:00.000Z"),
      updated_at: new Date("2026-03-15T00:00:00.000Z"),
    });

    if (decoded?.message.role !== "user") throw new Error("expected user");
    expect(decoded.message.content).toEqual(content.content);
    expect(decoded.message.attachments[0]?.content).toEqual(
      content.attachments?.[0]?.content,
    );
  });
});
