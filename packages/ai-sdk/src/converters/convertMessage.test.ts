import { parsePartialJson } from "ai";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import {
  getPartialJsonObjectFieldState,
  getPartialJsonObjectMeta,
  IncrementalJsonObjectParser,
  parsePartialJsonObject,
  type ReadonlyJSONObject,
} from "assistant-stream/utils";
import {
  AISDKMessageConverter,
  convertAISDKMessage,
  type AISDKMessageConverterMetadata,
} from "./convertMessage";

const { stableStringifySpy } = vi.hoisted(() => ({
  stableStringifySpy: vi.fn(),
}));
vi.mock("@assistant-ui/core/internal", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@assistant-ui/core/internal")>();
  stableStringifySpy.mockImplementation(actual.stableStringifyToolArgs);
  return { ...actual, stableStringifyToolArgs: stableStringifySpy };
});

describe("AISDKMessageConverter", () => {
  it("flags the streaming assistant message as optimistic", () => {
    const metadata: AISDKMessageConverterMetadata = {
      optimisticMessageId: "a1",
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
        { id: "a1", role: "assistant", parts: [{ type: "text", text: "yo" }] },
      ] as any,
      true,
      metadata,
    );

    expect(converted[0]?.metadata.isOptimistic).toBeFalsy();
    expect(converted[1]?.metadata.isOptimistic).toBe(true);
  });

  it("keeps metadata outside the thread shape reachable under custom", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "yo" }],
        metadata: {
          usage: { inputTokens: 40, outputTokens: 2 },
          modelId: "gpt-6-luna",
          custom: { source: "route" },
        },
      },
    ] as any);

    expect(converted[0]?.metadata.custom).toEqual({
      usage: { inputTokens: 40, outputTokens: 2 },
      modelId: "gpt-6-luna",
      source: "route",
    });
    expect(converted[0]?.metadata).not.toHaveProperty("usage");
  });

  it("preserves prototype-named custom metadata", () => {
    const metadata = JSON.parse(
      '{"__proto__":{"source":"server"},"constructor":"model"}',
    );
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "yo" }],
        metadata,
      },
    ] as any);
    const custom = converted[0]?.metadata.custom;

    expect(Object.hasOwn(custom!, "__proto__")).toBe(true);
    expect(custom!["__proto__"]).toEqual({ source: "server" });
    expect(custom!["constructor"]).toBe("model");
  });

  it("keeps modality metadata at the top level", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "yo" }],
        metadata: { modality: "voice" },
      },
    ] as any);

    expect(converted[0]?.metadata.modality).toBe("voice");
    expect(converted[0]?.metadata.custom).not.toHaveProperty("modality");
  });

  it("drops list metadata that is not a list", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "yo" }],
        metadata: {
          unstable_annotations: 1,
          unstable_data: { length: 1 },
          steps: "two",
        },
      },
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a2",
        role: "assistant",
        parts: [{ type: "text", text: "yo" }],
        metadata: {
          unstable_annotations: ["note"],
          unstable_data: [{ id: 1 }],
          steps: [{ messageId: "a2" }],
        },
      },
    ] as any);

    expect(converted[0]?.metadata).toMatchObject({
      unstable_annotations: [],
      unstable_data: [],
      steps: [],
      custom: {},
    });
    expect(converted[2]?.metadata).toMatchObject({
      unstable_annotations: ["note"],
      unstable_data: [{ id: 1 }],
      steps: [{ messageId: "a2" }],
    });
  });

  it("drops steps metadata from user and system messages", () => {
    const metadata = { steps: [{ messageId: "a1" }], source: "route" };
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "s1",
        role: "system",
        parts: [{ type: "text", text: "be brief" }],
        metadata,
      },
      {
        id: "u1",
        role: "user",
        parts: [{ type: "text", text: "hi" }],
        metadata,
      },
    ] as any);

    expect(converted.map((message) => message.metadata)).toEqual([
      { custom: { source: "route" } },
      { custom: { source: "route" } },
    ]);
  });

  it("does not flag messages when no optimistic id is provided", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      { id: "a1", role: "assistant", parts: [{ type: "text", text: "yo" }] },
    ] as any);

    expect(converted[0]?.metadata.isOptimistic).toBeFalsy();
  });

  it("converts user files into attachments and keeps text content", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "u1",
        role: "user",
        parts: [
          { type: "text", text: "hello" },
          {
            type: "file",
            mediaType: "image/png",
            url: "https://cdn/img.png",
            filename: "img.png",
          },
          {
            type: "file",
            mediaType: "application/pdf",
            url: "https://cdn/file.pdf",
            filename: "file.pdf",
          },
        ],
      } as any,
    ]);

    expect(converted).toHaveLength(1);
    expect(converted[0]?.role).toBe("user");
    expect(converted[0]?.content).toHaveLength(1);
    expect(converted[0]?.content[0]).toMatchObject({
      type: "text",
      text: "hello",
    });
    expect(converted[0]?.attachments).toHaveLength(2);
    expect(converted[0]?.attachments?.[0]?.type).toBe("image");
    expect(converted[0]?.attachments?.[1]?.type).toBe("file");
  });

  it("degrades a user file part missing mediaType instead of throwing", () => {
    const convert = () =>
      AISDKMessageConverter.toThreadMessages([
        {
          id: "u1",
          role: "user",
          parts: [
            {
              type: "file",
              url: "https://cdn/file.bin",
              filename: "file.bin",
            },
          ],
        } as any,
      ]);

    expect(convert).not.toThrow();
    const attachment = convert()[0]?.attachments?.[0];
    expect(attachment?.type).toBe("file");
    expect(attachment?.contentType).toBe("unknown/unknown");
    expect(attachment?.content[0]).toMatchObject({
      type: "file",
      mimeType: "unknown/unknown",
    });
  });

  it("converts source-document parts into document sources", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "source-document",
            sourceId: "doc_123",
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
      } as any,
    ]);

    expect(converted).toHaveLength(1);
    expect(converted[0]?.role).toBe("assistant");

    const sourcePart = converted[0]?.content.find(
      (part): part is any => part.type === "source",
    );

    expect(sourcePart).toMatchObject({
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
    });
  });

  it("converts source-url parts without synthesizing missing optional fields", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "source-url",
            sourceId: "url_123",
            url: "https://example.com/report",
            providerMetadata: {
              openai: {
                type: "url_citation",
                index: 1,
              },
            },
          },
        ],
      } as any,
    ]);

    const sourcePart = converted[0]?.content.find(
      (part): part is any => part.type === "source",
    );

    expect(sourcePart).toMatchObject({
      type: "source",
      sourceType: "url",
      id: "url_123",
      url: "https://example.com/report",
      providerMetadata: {
        openai: {
          type: "url_citation",
          index: 1,
        },
      },
    });
    expect(sourcePart).not.toHaveProperty("title");
  });

  it("converts assistant image file parts into file content", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          { type: "text", text: "Here is the image" },
          {
            type: "file",
            mediaType: "image/png",
            url: "https://cdn/generated.png",
            filename: "generated.png",
          },
        ],
      } as any,
    ]);

    expect(converted).toHaveLength(1);
    expect(converted[0]?.role).toBe("assistant");
    expect(converted[0]?.content).toHaveLength(2);
    expect(converted[0]?.content[0]).toMatchObject({
      type: "text",
      text: "Here is the image",
    });
    expect(converted[0]?.content[1]).toMatchObject({
      type: "file",
      data: "https://cdn/generated.png",
      mimeType: "image/png",
      filename: "generated.png",
    });
  });

  it("converts assistant non-image file parts into file content", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          { type: "text", text: "Here is the PDF" },
          {
            type: "file",
            mediaType: "application/pdf",
            url: "data:application/pdf;base64,abc123",
            filename: "report.pdf",
          },
        ],
      } as any,
    ]);

    expect(converted).toHaveLength(1);
    expect(converted[0]?.role).toBe("assistant");
    expect(converted[0]?.content).toHaveLength(2);
    expect(converted[0]?.content[1]).toMatchObject({
      type: "file",
      data: "data:application/pdf;base64,abc123",
      mimeType: "application/pdf",
      filename: "report.pdf",
    });
  });

  it("deduplicates tool calls by toolCallId and surfaces approval / interrupt state", () => {
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "output-available",
              input: { city: "NYC" },
              output: { temp: 72 },
            },
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "output-available",
              input: { city: "NYC" },
              output: { temp: 73 },
            },
            {
              type: "tool-approve",
              toolCallId: "tc-2",
              state: "approval-requested",
              input: { action: "deploy" },
              approval: { id: "appr-1" },
            },
            {
              type: "tool-human",
              toolCallId: "tc-3",
              state: "input-available",
              input: { task: "confirm" },
            },
            {
              type: "tool-approve",
              toolCallId: "tc-4",
              state: "approval-responded",
              input: { action: "rollback" },
              approval: { id: "appr-2", approved: true, reason: "looks ok" },
            },
            {
              type: "tool-approve",
              toolCallId: "tc-5",
              state: "approval-requested",
              input: { action: "auto" },
              approval: { id: "appr-3", isAutomatic: true },
            },
            {
              type: "tool-approve",
              toolCallId: "tc-6",
              state: "output-denied",
              input: { action: "wipe" },
              approval: {
                id: "appr-4",
                approved: false,
                reason: "user denied",
              },
            },
            {
              type: "tool-approve",
              toolCallId: "tc-7",
              state: "output-available",
              input: { action: "ship" },
              output: { ok: true },
              approval: { id: "appr-5", approved: true, isAutomatic: true },
            },
          ],
        } as any,
      ],
      false,
      {
        toolStatuses: {
          "tc-3": {
            type: "interrupt",
            payload: { type: "human", payload: { kind: "human" } },
          },
        },
      },
    );

    const toolCalls = converted[0]?.content.filter(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCalls).toHaveLength(7);

    expect(toolCalls?.filter((p) => p.toolCallId === "tc-1")).toHaveLength(1);

    expect(toolCalls?.find((p) => p.toolCallId === "tc-2")?.approval).toEqual({
      id: "appr-1",
    });
    expect(
      toolCalls?.find((p) => p.toolCallId === "tc-2")?.interrupt,
    ).toBeUndefined();

    expect(toolCalls?.find((p) => p.toolCallId === "tc-3")?.interrupt).toEqual({
      type: "human",
      payload: { kind: "human" },
    });
    expect(
      toolCalls?.find((p) => p.toolCallId === "tc-3")?.approval,
    ).toBeUndefined();

    expect(toolCalls?.find((p) => p.toolCallId === "tc-4")?.approval).toEqual({
      id: "appr-2",
      approved: true,
      reason: "looks ok",
    });

    expect(toolCalls?.find((p) => p.toolCallId === "tc-5")?.approval).toEqual({
      id: "appr-3",
      isAutomatic: true,
    });

    const denied = toolCalls?.find((p) => p.toolCallId === "tc-6");
    expect(denied?.approval).toEqual({
      id: "appr-4",
      approved: false,
      reason: "user denied",
    });
    expect(denied?.isError).toBe(true);

    expect(toolCalls?.find((p) => p.toolCallId === "tc-7")?.approval).toEqual({
      id: "appr-5",
      approved: true,
      isAutomatic: true,
    });
  });

  it("preserves producer-defined approval fields and gives prompt precedence", () => {
    const descriptor = { scope: "account:deploy" };
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-deploy",
            toolCallId: "tc-1",
            state: "approval-responded",
            input: { environment: "production" },
            approval: {
              id: "approval-1",
              approved: true,
              reason: "approved by operator",
              prompt: "Deploy to production?",
              descriptor,
              requestReason: "Production access requires approval",
              signature: "signed-approval",
              futureField: "preserved",
            },
          },
        ],
      } as any,
    ]);

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.approval).toEqual({
      id: "approval-1",
      approved: true,
      reason: "approved by operator",
      prompt: "Deploy to production?",
      descriptor,
      requestReason: "Production access requires approval",
      signature: "signed-approval",
      futureField: "preserved",
    });
  });

  it("drops fields the AI SDK cannot answer and uses requestReason as the prompt", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-deploy",
            toolCallId: "tc-1",
            state: "approval-requested",
            input: {},
            approval: {
              id: "approval-1",
              display: "select",
              allowFreeform: true,
              options: [{ id: "once", kind: "allow-once" }],
              optionId: "once",
              text: "an answer",
              resolution: "cancelled",
              requestReason: "kept",
            },
          },
        ],
      } as any,
    ]);

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.approval).toEqual({
      id: "approval-1",
      prompt: "kept",
      resolution: "cancelled",
      requestReason: "kept",
    });
  });

  it("preserves rich approval fields for a custom response channel", () => {
    const metadata: AISDKMessageConverterMetadata = {
      supportsRichToolApprovalResponses: true,
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-deploy",
              toolCallId: "tc-1",
              state: "approval-responded",
              input: {},
              approval: {
                id: "approval-1",
                display: "select",
                allowFreeform: true,
                options: [
                  {
                    id: "once",
                    kind: "allow-once",
                    label: "Only once",
                    grants: ["repository", 42],
                    confirm: {
                      title: "Confirm access",
                      description: { invalid: true },
                    },
                  },
                  "invalid",
                  { id: 1, kind: "allow-always" },
                  { id: "always", kind: 2 },
                ],
                optionId: "once",
                text: "an answer",
              },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.approval).toEqual({
      id: "approval-1",
      display: "select",
      allowFreeform: true,
      options: [
        {
          id: "once",
          kind: "allow-once",
          label: "Only once",
          grants: ["repository"],
          confirm: { title: "Confirm access" },
        },
      ],
      optionId: "once",
      text: "an answer",
    });
  });

  it("reads the request from the approval descriptor for a custom response channel", () => {
    const metadata: AISDKMessageConverterMetadata = {
      supportsRichToolApprovalResponses: true,
    };
    const descriptor = {
      prompt: "Which environment?",
      display: "select",
      allowFreeform: true,
      dismissible: true,
      options: [{ id: "staging", kind: "_target", label: "Staging" }],
      scope: "deploy",
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-deploy",
              toolCallId: "tc-1",
              state: "approval-requested",
              input: {},
              approval: {
                id: "approval-1",
                descriptor,
                requestReason: "Production access requires approval",
              },
            },
            {
              type: "tool-deploy",
              toolCallId: "tc-2",
              state: "approval-responded",
              input: {},
              approval: {
                id: "approval-2",
                approved: true,
                prompt: "Deploy?",
                descriptor: {
                  prompt: "Which environment?",
                  display: "text",
                  optionId: "staging",
                  text: "staging only",
                },
              },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const approvals = converted[0]?.content.map(
      (part) => (part as { approval?: unknown }).approval,
    );
    expect(approvals).toEqual([
      {
        id: "approval-1",
        prompt: "Which environment?",
        display: "select",
        allowFreeform: true,
        dismissible: true,
        options: [{ id: "staging", kind: "_target", label: "Staging" }],
        descriptor,
        requestReason: "Production access requires approval",
      },
      {
        id: "approval-2",
        approved: true,
        prompt: "Deploy?",
        display: "text",
        optionId: "staging",
        text: "staging only",
        descriptor: {
          prompt: "Which environment?",
          display: "text",
          optionId: "staging",
          text: "staging only",
        },
      },
    ]);
  });

  it("reads questions and recorded answers from the approval descriptor for a custom response channel", () => {
    const questions = [
      {
        id: "scope",
        prompt: "Which files?",
        header: "Scope",
        options: [
          { id: "src", label: "src", description: "Sources" },
          { id: 1, label: "invalid" },
        ],
        multiple: true,
      },
      { id: "note", prompt: "Anything else?", allowFreeform: "yes" },
      { prompt: "No id" },
    ];
    const parts = [
      {
        type: "tool-ask",
        toolCallId: "tc-1",
        state: "approval-requested",
        input: {},
        approval: {
          id: "approval-1",
          descriptor: { display: "questions", questions },
        },
      },
      {
        type: "tool-ask",
        toolCallId: "tc-2",
        state: "approval-responded",
        input: {},
        approval: {
          id: "approval-2",
          approved: true,
          descriptor: {
            display: "questions",
            questions: [{ id: "note", prompt: "Anything else?" }],
            answers: {
              note: { text: "no", optionIds: [1, "x"] },
              bad: "x",
              empty: { optionIds: [1] },
            },
          },
        },
      },
    ];

    const convert = (supportsRichToolApprovalResponses: boolean) => {
      const metadata: AISDKMessageConverterMetadata = {
        supportsRichToolApprovalResponses,
      };
      return AISDKMessageConverter.toThreadMessages(
        [{ id: "a1", role: "assistant", parts } as any],
        false,
        metadata,
      )[0]?.content.map((part) => (part as { approval?: any }).approval);
    };

    const [requested, responded] = convert(true)!;
    expect(requested.display).toBe("questions");
    expect(requested.questions).toEqual([
      {
        id: "scope",
        prompt: "Which files?",
        header: "Scope",
        options: [{ id: "src", label: "src", description: "Sources" }],
        multiple: true,
      },
      { id: "note", prompt: "Anything else?" },
    ]);
    expect(responded.approved).toBe(true);
    expect(responded.answers).toEqual({
      note: { text: "no", optionIds: ["x"] },
    });
    expect(
      convertWith(JSON.parse('{"__proto__":{"text":"kept"}}')).answers
        .__proto__,
    ).toEqual({ text: "kept" });

    function convertWith(answers: unknown) {
      const metadata: AISDKMessageConverterMetadata = {
        supportsRichToolApprovalResponses: true,
      };
      return AISDKMessageConverter.toThreadMessages(
        [
          {
            id: "a2",
            role: "assistant",
            parts: [
              {
                type: "tool-ask",
                toolCallId: "tc-3",
                state: "approval-responded",
                input: {},
                approval: {
                  id: "approval-3",
                  approved: true,
                  descriptor: { display: "questions", answers },
                },
              },
            ],
          } as any,
        ],
        false,
        metadata,
      )[0]?.content.map((part) => (part as { approval?: any }).approval)[0];
    }

    const [builtIn] = convert(false)!;
    expect(builtIn).not.toHaveProperty("display");
    expect(builtIn).not.toHaveProperty("questions");
  });

  it("ignores a non-boolean dismissible field from the approval descriptor", () => {
    const metadata: AISDKMessageConverterMetadata = {
      supportsRichToolApprovalResponses: true,
    };
    const descriptor = {
      prompt: "Which environment?",
      display: "select",
      dismissible: "yes",
      options: [{ id: "staging", kind: "_target", label: "Staging" }],
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-deploy",
              toolCallId: "tc-1",
              state: "approval-requested",
              input: {},
              approval: { id: "approval-1", descriptor },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.approval).toEqual({
      id: "approval-1",
      prompt: "Which environment?",
      display: "select",
      options: [{ id: "staging", kind: "_target", label: "Staging" }],
      descriptor,
    });
    expect("dismissible" in toolCall.approval).toBe(false);
  });

  it("never lets a descriptor decide or identify its own request", () => {
    const metadata: AISDKMessageConverterMetadata = {
      supportsRichToolApprovalResponses: true,
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-deploy",
              toolCallId: "tc-1",
              state: "approval-requested",
              input: {},
              approval: {
                id: "approval-1",
                descriptor: {
                  id: "approval-9",
                  approved: true,
                  reason: "self approved",
                  isAutomatic: true,
                  requestReason: "descriptor reason",
                  display: "text",
                },
              },
            },
            {
              type: "tool-deploy",
              toolCallId: "tc-2",
              state: "approval-requested",
              input: {},
              approval: { id: "approval-2", descriptor: ["display", "text"] },
            },
            {
              type: "tool-deploy",
              toolCallId: "tc-3",
              state: "approval-requested",
              input: {},
              approval: { id: "approval-3", descriptor: "display:text" },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const approvals = converted[0]?.content.map(
      (part) => (part as { approval?: unknown }).approval,
    );
    expect(approvals).toEqual([
      {
        id: "approval-1",
        display: "text",
        descriptor: {
          id: "approval-9",
          approved: true,
          reason: "self approved",
          isAutomatic: true,
          requestReason: "descriptor reason",
          display: "text",
        },
      },
      { id: "approval-2", descriptor: ["display", "text"] },
      { id: "approval-3", descriptor: "display:text" },
    ]);
  });

  it("keeps a host answer off a request the descriptor has resolved", () => {
    const metadata: AISDKMessageConverterMetadata = {
      supportsRichToolApprovalResponses: true,
      toolApprovalResponses: new Map([
        ["approval-1", { approvalId: "approval-1", approved: true }],
      ]),
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-deploy",
              toolCallId: "tc-1",
              state: "approval-requested",
              input: {},
              approval: {
                id: "approval-1",
                descriptor: { resolution: "expired" },
              },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.approval).toEqual({
      id: "approval-1",
      resolution: "expired",
      descriptor: { resolution: "expired" },
    });
  });

  it("drops descriptor fields the AI SDK cannot answer without a custom response channel", () => {
    const descriptor = {
      prompt: "Which environment?",
      display: "select",
      allowFreeform: true,
      options: [{ id: "staging", kind: "_target" }],
      resolution: "expired",
    };
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-deploy",
            toolCallId: "tc-1",
            state: "approval-requested",
            input: {},
            approval: { id: "approval-1", descriptor },
          },
        ],
      } as any,
    ]);

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.approval).toEqual({
      id: "approval-1",
      prompt: "Which environment?",
      resolution: "expired",
      descriptor,
    });
  });

  it("applies a host answer to an approval the message has not recorded", () => {
    const metadata: AISDKMessageConverterMetadata = {
      supportsRichToolApprovalResponses: true,
      toolApprovalResponses: new Map([
        [
          "approval-1",
          {
            approvalId: "approval-1",
            approved: true,
            optionId: "staging",
            text: "only staging",
          },
        ],
        ["approval-2", { approvalId: "approval-2", approved: true }],
        ["approval-3", { approvalId: "approval-3", approved: true }],
      ]),
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-deploy",
              toolCallId: "tc-1",
              state: "approval-requested",
              input: {},
              approval: {
                id: "approval-1",
                display: "select",
                options: [{ id: "staging", kind: "_target" }],
              },
            },
            {
              type: "tool-deploy",
              toolCallId: "tc-2",
              state: "approval-responded",
              input: {},
              approval: { id: "approval-2", approved: false, reason: "no" },
            },
            {
              type: "tool-deploy",
              toolCallId: "tc-3",
              state: "approval-requested",
              input: {},
              approval: { id: "approval-3", resolution: "expired" },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const approvals = converted[0]?.content.map(
      (part) => (part as { approval?: unknown }).approval,
    );
    expect(approvals).toEqual([
      {
        id: "approval-1",
        display: "select",
        options: [{ id: "staging", kind: "_target" }],
        approved: true,
        optionId: "staging",
        text: "only staging",
      },
      { id: "approval-2", approved: false, reason: "no" },
      { id: "approval-3", resolution: "expired" },
    ]);
  });

  it("drops a resolution the core contract does not declare", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-deploy",
            toolCallId: "tc-1",
            state: "approval-requested",
            input: {},
            approval: { id: "approval-1", resolution: "whatever" },
          },
        ],
      } as any,
    ]);

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.approval).toEqual({ id: "approval-1" });
  });

  it("strips closing delimiters from streaming tool argsText", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "input-streaming",
            input: { city: "NYC" },
          },
        ],
      } as any,
    ]);

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.argsText).toBe('{"city":"NYC');
  });

  it("keeps a closing character that belongs to a streaming value", () => {
    const convert = (input: Record<string, unknown>) => {
      const converted = AISDKMessageConverter.toThreadMessages([
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "input-streaming",
              input,
            },
          ],
        },
      ] as any);
      return converted[0]?.content[0] as any;
    };

    const bracket = convert({ filter: "a]" });
    expect(bracket.argsText).toBe('{"filter":"a]');
    expect(Object.fromEntries(Object.entries(bracket.args))).toEqual({
      filter: "a]",
    });

    const brace = convert({ pattern: "x}" });
    expect(brace.argsText).toBe('{"pattern":"x}');
    expect(Object.fromEntries(Object.entries(brace.args))).toEqual({
      pattern: "x}",
    });

    // Only the outer closers are synthetic; the ones the value brought stay.
    const nested = convert({ query: { input: "a]}", limit: 3 } });
    expect(Object.fromEntries(Object.entries(nested.args))).toEqual({
      query: { input: "a]}", limit: 3 },
    });

    // A value ending in an escaped quote keeps that quote; only the synthetic
    // closing quote and the root brace come off.
    const escapedQuote = convert({ q: 'say "hi"' });
    expect(escapedQuote.argsText).toBe('{"q":"say \\"hi\\"');
    expect(Object.fromEntries(Object.entries(escapedQuote.args))).toEqual({
      q: 'say "hi"',
    });

    const escapedBracket = convert({ q: '\\"]' });
    expect(escapedBracket.argsText).toBe('{"q":"\\\\\\"]');
    expect(Object.fromEntries(Object.entries(escapedBracket.args))).toEqual({
      q: '\\"]',
    });
  });

  it("strips closing delimiters that are not inside a string", () => {
    const convertArgsText = (text: string) => {
      stableStringifySpy.mockReturnValueOnce(text);
      const converted = AISDKMessageConverter.toThreadMessages([
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "input-streaming",
              input: {},
            },
          ],
        },
      ] as any);
      return (converted[0]?.content[0] as any)?.argsText;
    };
    // Literal expectations, so a bug in the scanner cannot be reproduced by
    // the test agreeing with the code.
    const cases: [string, string][] = [
      ["", ""],
      ["}", ""],
      ['{"a":"x"}', '{"a":"x'],
      ['{"a":"}}x"}', '{"a":"}}x'],
      ['{"a":"x]"}', '{"a":"x]'],
      ['{"a":["x]"]}', '{"a":["x]'],
      ['{"a":"]","b":"]"}', '{"a":"]","b":"]'],
      ['{"a":"x\\""}', '{"a":"x\\"'],
      ['{"a":"\\"]"}', '{"a":"\\"]'],
      ['{"a":"x\\\\"}', '{"a":"x\\\\'],
      ['{"q":"say \\"hi\\""}', '{"q":"say \\"hi\\"'],
    ];
    for (const [text, want] of cases) {
      expect(convertArgsText(text)).toBe(want);
    }

    // The random corpus only asserts properties the implementation cannot
    // satisfy by matching itself: the result is a prefix of the input, and it
    // never strips past the naive trailing run.
    const alphabet = ["}", "]", '"', "a", "\\", "{", "[", "\n", " ", "😀"];
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 0x7fffffff);
    const texts = [
      "",
      "}",
      '"]}',
      '{"a":"x"}',
      '{"a":"}}x"}',
      '{"a":"x]"}',
      "\uD800}",
    ];
    for (let i = 0; i < 300; i++) {
      texts.push(
        Array.from(
          { length: next() % 12 },
          () => alphabet[next() % alphabet.length],
        ).join(""),
      );
    }

    for (const text of texts) {
      const out = convertArgsText(text) as string;
      expect(text.startsWith(out)).toBe(true);
      let trimmed = text.length;
      while (trimmed > 0 && '}]"'.includes(text[trimmed - 1]!)) trimmed--;
      expect(out.length).toBeGreaterThanOrEqual(trimmed);
      expect(out.length).toBeLessThanOrEqual(text.length);
    }
  });

  it(
    "strips a long run of closing characters inside streaming input",
    { timeout: 5_000 },
    () => {
      const run = "}".repeat(200_000);
      const converted = AISDKMessageConverter.toThreadMessages([
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "input-streaming",
              input: { code: `${run}x` },
            },
          ],
        },
      ] as any);

      expect((converted[0]?.content[0] as any)?.argsText).toBe(
        `{"code":"${run}x`,
      );
    },
  );

  it("attaches partial-JSON meta marking the trailing streaming field", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "input-streaming",
            input: { city: "NYC", units: "F" },
          },
        ],
      } as any,
    ]);

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCall?.args).toMatchObject({ city: "NYC", units: "F" });
    expect(getPartialJsonObjectFieldState(toolCall!.args, ["city"])).toBe(
      "complete",
    );
    expect(getPartialJsonObjectFieldState(toolCall!.args, ["units"])).toBe(
      "partial",
    );
  });

  describe("streamed arguments continued across conversions", () => {
    // What a conversion that starts over gives for the same text.
    const expectParsedFromStart = (part: any) => {
      const expected = parsePartialJsonObject(part.argsText)!;
      expect(JSON.stringify(part.args)).toBe(JSON.stringify(expected));
      expect(getPartialJsonObjectMeta(part.args)).toEqual(
        getPartialJsonObjectMeta(expected),
      );
    };
    const createCaches = (): AISDKMessageConverterMetadata => ({
      toolArgsKeyOrderCache: new Map(),
      toolArgsTextCache: new WeakMap(),
      toolLastInputCache: new Map(),
    });
    const convert = (
      metadata: AISDKMessageConverterMetadata,
      inputs: readonly unknown[],
      { id = "a1", state = "input-streaming" } = {},
    ): any[] => {
      const message = {
        id,
        role: "assistant",
        parts: inputs.map((input, index) => ({
          type: "tool-write",
          toolCallId: `tc-${index}`,
          state,
          input,
        })),
      };
      return (convertAISDKMessage(message as any, metadata) as any).content;
    };
    const streamedInputs = async (value: unknown, size = 1) => {
      const text = JSON.stringify(value);
      const inputs: unknown[] = [];
      for (let end = size; end < text.length + size; end += size)
        inputs.push((await parsePartialJson(text.slice(0, end))).value);
      return inputs;
    };

    const strings = [
      "",
      "a]",
      '}}x"',
      "\\",
      '\\\\"',
      "\n\t\u0001",
      "😀é\u2028",
      "\ud83d",
      '{"a":[',
      'say "hi"',
      "]",
      '"',
      "\\u12",
      "null",
      "x".repeat(40),
    ];
    const keys = [
      "a",
      "b",
      "1",
      "0",
      'k"ey',
      "",
      "]}",
      "\\",
      "length",
      "toString",
      "constructor",
      "prototype",
      "é",
    ];
    const numbers = [0, -1.5e10, 1e21, 1e-7, 2 ** 60, 3.14];
    let seed = 7;
    const next = (count: number) =>
      (seed = (seed * 48271) % 0x7fffffff) % count;
    const pick = <T>(values: readonly T[]) => values[next(values.length)]!;
    const randomValue = (depth: number): unknown => {
      const kind = next(depth > 3 ? 6 : 9);
      if (kind < 4) return pick(strings) + pick(strings);
      if (kind === 4) return pick(numbers);
      if (kind === 5) return pick([true, false, null]);
      if (kind === 6)
        return Array.from({ length: next(4) }, () => randomValue(depth + 1));
      return randomObject(depth + 1);
    };
    const randomObject = (depth = 0): Record<string, unknown> =>
      Object.fromEntries(
        Array.from({ length: next(5) }, () => [pick(keys), randomValue(depth)]),
      );

    it("equals a parse from the start at every prefix of random JSON", async () => {
      const metadata = createCaches();
      for (let run = 0; run < 150; run++) {
        const calls = [
          await streamedInputs(randomObject()),
          await streamedInputs(randomObject(), 3),
        ];
        const length = Math.max(...calls.map((inputs) => inputs.length));
        for (let index = 0; index < length; index++) {
          const parts = convert(
            metadata,
            calls.map((inputs) => inputs[Math.min(index, inputs.length - 1)]),
            { id: `a${run % 3}` },
          );
          for (const part of parts) {
            // An unsafe key keeps the SDK's input, as a parse that fails does.
            if (parsePartialJsonObject(part.argsText) !== undefined)
              expectParsedFromStart(part);
          }
        }
        if (run % 2 === 0)
          convert(
            metadata,
            calls.map((inputs) => inputs.at(-1)),
            { id: `a${run % 3}`, state: "input-available" },
          );
      }
    });

    it("reads a growing value from the start only once", () => {
      const parseFromStart = vi.spyOn(IncrementalJsonObjectParser, "from");
      onTestFinished(() => parseFromStart.mockRestore());
      const metadata = createCaches();
      for (let length = 1; length <= 20; length++) {
        const content = "x".repeat(length);
        convert(metadata, [{ path: "a.ts", content }]);
        convert(metadata, [{ done: true }], {
          id: "earlier",
          state: "output-available",
        });
      }
      expect(parseFromStart).toHaveBeenCalledOnce();

      convert(metadata, [{ content: "x" }], { state: "input-available" });
      convert(metadata, [{ path: "a.ts", content: "x".repeat(21) }]);
      expect(parseFromStart).toHaveBeenCalledTimes(2);
    });

    it("keeps the SDK's input when the text has an unsafe key", () => {
      const metadata = createCaches();
      const unsafe = JSON.parse('{"a":"x","__proto__":{"b":1}}');
      convert(metadata, [{ a: "x" }]);
      expect(convert(metadata, [unsafe])[0].args).toBe(unsafe);
      const grown = JSON.parse('{"a":"x","__proto__":{"b":12}}');
      expect(convert(metadata, [grown])[0].args).toBe(grown);
    });

    it("starts over when an input is replaced or streams under another message", () => {
      const metadata = createCaches();
      convert(metadata, [{ path: "a.ts", content: "one" }]);
      const replaced = convert(metadata, [{ path: "b.ts" }])[0];
      expect(replaced.args).toMatchObject({ path: "b.ts" });
      expect(replaced.args).not.toHaveProperty("content");
      expectParsedFromStart(replaced);

      const branch = convert(metadata, [{ path: "b.ts2" }], { id: "a2" })[0];
      expectParsedFromStart(branch);
      const back = convert(metadata, [{ path: "b.tsx", content: "" }])[0];
      expectParsedFromStart(back);
    });

    it("leaves arguments it already returned unchanged", () => {
      const metadata = createCaches();
      const first = convert(metadata, [{ items: [{ name: "a" }] }])[0];
      first.args.items.push("added by a consumer");
      const second = convert(metadata, [{ items: [{ name: "ab" }] }])[0];
      expect(first.args.items).toHaveLength(2);
      expectParsedFromStart(second);
    });

    it("publishes every value of a large list, however little it grew", async () => {
      const metadata = createCaches();
      const items = Array.from({ length: 400 }, (_, id) => ({ id, name: "n" }));
      for (const input of (await streamedInputs({ items }, 7)).slice(-40))
        expectParsedFromStart(convert(metadata, [input])[0]);
    });
  });

  it("keeps observed key order from streaming snapshots for final tool args", () => {
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map<string, Map<string, string[]>>(),
    };

    const streaming = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-stocks",
              toolCallId: "tc-order-1",
              state: "input-streaming",
              input: {
                type: "high_stock_model",
                limit: 5,
                filters: {
                  region: "us",
                  sector: "tech",
                },
              },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const streamingToolCall = streaming[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(streamingToolCall?.argsText).toBe(
      '{"type":"high_stock_model","limit":5,"filters":{"region":"us","sector":"tech',
    );

    const final = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-stocks",
              toolCallId: "tc-order-1",
              state: "input-available",
              input: {
                filters: {
                  sector: "tech",
                  region: "us",
                },
                limit: 5,
                type: "high_stock_model",
              },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const finalToolCall = final[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(finalToolCall?.argsText).toBe(
      '{"type":"high_stock_model","limit":5,"filters":{"region":"us","sector":"tech"}}',
    );
  });

  it("merges duplicate toolCallId across assistant snapshots", () => {
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map<string, Map<string, string[]>>(),
    };

    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-stocks",
              toolCallId: "tc-order-1",
              state: "input-streaming",
              input: {
                type: "high_stock_model",
                limit: 5,
              },
            },
          ],
        } as any,
        {
          id: "a2",
          role: "assistant",
          parts: [
            {
              type: "tool-stocks",
              toolCallId: "tc-order-1",
              state: "input-available",
              input: {
                limit: 5,
                type: "high_stock_model",
              },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const toolCalls = converted[0]?.content.filter(
      (part): part is any => part.type === "tool-call",
    );
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls?.[0]?.toolCallId).toBe("tc-order-1");
    expect(JSON.parse(toolCalls?.[0]?.argsText ?? "{}")).toEqual({
      type: "high_stock_model",
      limit: 5,
    });
  });

  it("preserves last good input when AI SDK briefly emits null input", () => {
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map<string, Map<string, string[]>>(),
      toolLastInputCache: new Map<string, ReadonlyJSONObject>(),
    };

    const convertWithInput = (input: unknown) =>
      AISDKMessageConverter.toThreadMessages(
        [
          {
            id: "a1",
            role: "assistant",
            parts: [
              {
                type: "tool-weather",
                toolCallId: "tc-1",
                state: "input-streaming",
                input,
              },
            ],
          } as any,
        ],
        false,
        metadata,
      )[0]?.content.find((part): part is any => part.type === "tool-call");

    const first = convertWithInput({ city: "NYC" });
    expect(first?.argsText).toBe('{"city":"NYC');
    expect(first?.args).toMatchObject({ city: "NYC" });

    const dropped = convertWithInput(null);
    expect(dropped?.argsText).toBe('{"city":"NYC');
    expect(dropped?.args).toMatchObject({ city: "NYC" });

    const undef = convertWithInput(undefined);
    expect(undef?.argsText).toBe('{"city":"NYC');
    expect(undef?.args).toMatchObject({ city: "NYC" });

    const grown = convertWithInput({ city: "NYC", units: "F" });
    expect(grown?.argsText).toBe('{"city":"NYC","units":"F');
    expect(grown?.args).toMatchObject({ city: "NYC", units: "F" });
  });

  it("preserves last good input across terminal state transitions", () => {
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map<string, Map<string, string[]>>(),
      toolLastInputCache: new Map<string, ReadonlyJSONObject>(),
    };

    AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "input-available",
              input: { city: "NYC" },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const terminal = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "output-available",
              input: null,
              output: { temp: 70 },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const call = terminal[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(Object.fromEntries(Object.entries(call?.args ?? {}))).toEqual({
      city: "NYC",
    });
    expect(call?.result).toEqual({ temp: 70 });
  });

  it("does not let a dropped duplicate tool call id supply the kept call's input", () => {
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map<string, Map<string, string[]>>(),
      toolLastInputCache: new Map<string, ReadonlyJSONObject>(),
    };

    const convert = () =>
      AISDKMessageConverter.toThreadMessages(
        [
          {
            id: "a1",
            role: "assistant",
            parts: [
              {
                type: "tool-weather",
                toolCallId: "tc-1",
                state: "output-available",
                input: null,
                output: { temp: 70 },
              },
              {
                type: "tool-weather",
                toolCallId: "tc-1",
                state: "input-available",
                input: { city: "NYC" },
              },
            ],
          } as any,
        ],
        false,
        metadata,
      )[0]?.content.filter((part): part is any => part.type === "tool-call");

    const first = convert();
    expect(first).toHaveLength(1);
    expect(first?.[0]?.argsText).toBe("{}");

    const second = convert();
    expect(second).toHaveLength(1);
    expect(second?.[0]?.argsText).toBe("{}");
    expect(second?.[0]?.result).toEqual({ temp: 70 });
  });

  it("keeps the last input of calls apart when their message and call ids join to the same text", () => {
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map<string, Map<string, string[]>>(),
      toolLastInputCache: new Map<string, ReadonlyJSONObject>(),
    };

    AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1:x",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "input-available",
              input: { city: "NYC" },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const other = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "x:tc-1",
              state: "output-available",
              input: null,
              output: { temp: 70 },
            },
          ],
        } as any,
      ],
      false,
      metadata,
    );

    const call = other[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.argsText).toBe("{}");
  });

  it("unwraps the modelContent envelope produced by frontend tool execution", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-readPdf",
            toolCallId: "tc-pdf",
            state: "output-available",
            input: {},
            output: {
              __aui_modelContent: [
                { type: "text", text: "PDF contents:" },
                {
                  type: "file",
                  data: "JVBERi0xLjQK",
                  mediaType: "application/pdf",
                },
              ],
              value: { mediaType: "application/pdf", base64: "JVBERi0xLjQK" },
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.result).toEqual({
      mediaType: "application/pdf",
      base64: "JVBERi0xLjQK",
    });
    expect(call?.modelContent).toEqual([
      { type: "text", text: "PDF contents:" },
      {
        type: "file",
        data: "JVBERi0xLjQK",
        mediaType: "application/pdf",
      },
    ]);
  });

  it("leaves a plain output untouched when no envelope is present", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "output-available",
            input: { city: "NYC" },
            output: { temp: 72 },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.result).toEqual({ temp: 72 });
    expect(call?.modelContent).toBeUndefined();
  });

  it("leaves an output with malformed model content untouched", () => {
    const output = { __aui_modelContent: [null], value: { temp: 72 } };
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "output-available",
            input: { city: "NYC" },
            output,
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.result).toEqual(output);
    expect(call?.modelContent).toBeUndefined();
  });

  it.each([
    ["preliminary", true, true],
    ["final", undefined, undefined],
  ])(
    "marks a %s output-available part on the tool call",
    (_label, preliminary, isPreliminary) => {
      const converted = AISDKMessageConverter.toThreadMessages([
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "output-available",
              input: { city: "NYC" },
              output: { temp: 72 },
              ...(preliminary !== undefined && { preliminary }),
            },
          ],
        } as any,
      ]);

      const call = converted[0]?.content.find(
        (part): part is any => part.type === "tool-call",
      );
      expect(call?.result).toEqual({ temp: 72 });
      expect(call?.isPreliminary).toBe(isPreliminary);
    },
  );

  it("forwards callProviderMetadata.mcp.app onto ToolCallMessagePart.mcp.app", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-search",
            toolCallId: "tc-1",
            state: "output-available",
            input: { query: "hi" },
            output: { results: [] },
            callProviderMetadata: {
              mcp: {
                app: {
                  resourceUri: "ui://example/search",
                  mimeType: "text/html;profile=mcp-app",
                  visibility: ["app", "model", "bogus"],
                },
              },
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://example/search",
      mimeType: "text/html;profile=mcp-app",
      visibility: ["app", "model"],
    });
  });

  it("forwards toolMetadata.app without a tool-supplied serverId", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-search",
            toolCallId: "tc-1",
            state: "output-available",
            input: { query: "hi" },
            output: { results: [] },
            toolMetadata: {
              app: {
                resourceUri: "ui://example/search",
                mimeType: "text/html;profile=mcp-app",
                visibility: ["app", "model", "bogus"],
                serverId: "search-server",
              },
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://example/search",
      mimeType: "text/html;profile=mcp-app",
      visibility: ["app", "model"],
    });
  });

  it.each([undefined, "", "other-server"])(
    "keeps provider serverId when the tool supplies %s",
    (serverId) => {
      const converted = AISDKMessageConverter.toThreadMessages([
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-search",
              toolCallId: "tc-1",
              state: "output-available",
              input: { query: "hi" },
              output: { results: [] },
              toolMetadata: {
                app: {
                  resourceUri: "ui://example/search",
                  mimeType: "text/html;profile=mcp-app",
                  serverId,
                },
              },
              callProviderMetadata: {
                mcp: {
                  app: {
                    resourceUri: "ui://example/search",
                    serverId: "search-server",
                  },
                },
              },
            },
          ],
        } as any,
      ]);

      const call = converted[0]?.content.find(
        (part): part is any => part.type === "tool-call",
      );
      expect(call?.mcp?.app).toEqual({
        resourceUri: "ui://example/search",
        mimeType: "text/html;profile=mcp-app",
        serverId: "search-server",
      });
    },
  );

  it("falls back to provider app metadata when toolMetadata.app has an invalid URI", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-search",
            toolCallId: "tc-1",
            state: "output-available",
            input: { query: "hi" },
            output: { results: [] },
            toolMetadata: {
              app: { resourceUri: "https://example.com/search" },
            },
            callProviderMetadata: {
              mcp: {
                app: {
                  resourceUri: "ui://example/search",
                  mimeType: "text/html;profile=mcp-app",
                },
              },
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://example/search",
      mimeType: "text/html;profile=mcp-app",
    });
  });

  it("omits an empty callProviderMetadata.mcp.app.serverId", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-search",
            toolCallId: "tc-1",
            state: "output-available",
            input: { query: "hi" },
            output: { results: [] },
            callProviderMetadata: {
              mcp: {
                app: {
                  resourceUri: "ui://example/search",
                  serverId: "",
                },
              },
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://example/search",
    });
  });

  it("preserves providerMetadata on text and reasoning parts", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "text",
            text: "hello",
            providerMetadata: { acme: { agentName: "researcher" } },
          },
          {
            type: "reasoning",
            text: "thinking",
            providerMetadata: { acme: { agentName: "researcher" } },
          },
          { type: "text", text: "plain" },
        ],
      } as any,
    ]);

    expect(converted[0]?.content[0]).toMatchObject({
      type: "text",
      text: "hello",
      providerMetadata: { acme: { agentName: "researcher" } },
    });
    expect(converted[0]?.content[1]).toMatchObject({
      type: "reasoning",
      text: "thinking",
      providerMetadata: { acme: { agentName: "researcher" } },
    });
    expect(converted[0]?.content[2]).not.toHaveProperty("providerMetadata");
  });

  it("keeps a step scoped reasoning block id off the part", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          { type: "reasoning", id: "reasoning-0", text: "first step" },
          { type: "text", text: "answer" },
          { type: "reasoning", id: "reasoning-0", text: "second step" },
        ],
      } as any,
    ]);

    expect(converted[0]?.content[0]).toMatchObject({ type: "reasoning" });
    expect(converted[0]?.content[0]).not.toHaveProperty("id");
    expect(converted[0]?.content[1]).not.toHaveProperty("id");
    expect(converted[0]?.content[2]).not.toHaveProperty("id");
  });

  it("forwards data part ids", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "data-chart", id: "data-1", data: { x: 1 } }],
      } as any,
    ]);

    expect(converted[0]?.content[0]).toMatchObject({
      type: "data",
      id: "data-1",
      name: "chart",
      data: { x: 1 },
    });
  });

  it("maps TextUIPart.state onto the per-part status", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          { type: "text", text: "streaming", state: "streaming" },
          { type: "text", text: "done", state: "done" },
          { type: "text", text: "unset" },
        ],
      } as any,
    ]);

    expect(converted[0]?.content[0]).toMatchObject({
      type: "text",
      text: "streaming",
      status: { type: "running" },
    });
    expect(converted[0]?.content[1]).toMatchObject({
      type: "text",
      text: "done",
      status: { type: "complete" },
    });
    expect(converted[0]?.content[2]).not.toHaveProperty("status");
  });

  it("maps ReasoningUIPart.state onto the per-part status", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          { type: "reasoning", text: "thinking", state: "streaming" },
          { type: "reasoning", text: "settled", state: "done" },
          { type: "reasoning", text: "unset" },
        ],
      } as any,
    ]);

    expect(converted[0]?.content[0]).toMatchObject({
      type: "reasoning",
      text: "thinking",
      status: { type: "running" },
    });
    expect(converted[0]?.content[1]).toMatchObject({
      type: "reasoning",
      text: "settled",
      status: { type: "complete" },
    });
    expect(converted[0]?.content[2]).not.toHaveProperty("status");
  });

  it("forwards callProviderMetadata onto ToolCallMessagePart.providerMetadata", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-search",
            toolCallId: "tc-1",
            state: "output-available",
            input: { query: "hi" },
            output: { results: [] },
            callProviderMetadata: { acme: { agentName: "researcher" } },
          },
          {
            type: "tool-search",
            toolCallId: "tc-2",
            state: "output-available",
            input: { query: "yo" },
            output: { results: [] },
          },
        ],
      } as any,
    ]);

    const calls = converted[0]?.content.filter(
      (part): part is any => part.type === "tool-call",
    );
    expect(calls?.[0]?.providerMetadata).toEqual({
      acme: { agentName: "researcher" },
    });
    expect(calls?.[1]).not.toHaveProperty("providerMetadata");
  });

  it("extracts MCP app metadata from output._meta['ui/resourceUri']", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-hello_ui",
            toolCallId: "tc-1",
            state: "output-available",
            input: {},
            toolMetadata: { toolName: "hello_ui" },
            output: {
              _meta: { "ui/resourceUri": "ui://app/hello_ui.html" },
              content: [{ type: "text", text: "" }],
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://app/hello_ui.html",
    });
  });

  it("adopts only spec'd ui fields from output._meta.ui", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-hello_ui",
            toolCallId: "tc-1",
            state: "output-available",
            input: {},
            toolMetadata: { toolName: "hello_ui" },
            output: {
              _meta: {
                ui: {
                  resourceUri: "ui://app/hello_ui.html",
                  serverId: "srv",
                  visibility: ["model"],
                },
              },
              content: [{ type: "text", text: "" }],
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://app/hello_ui.html",
      visibility: ["model"],
    });
  });

  it("prefers output._meta.ui.resourceUri over output._meta['ui/resourceUri']", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-hello_ui",
            toolCallId: "tc-1",
            state: "output-available",
            input: {},
            toolMetadata: { toolName: "hello_ui" },
            output: {
              _meta: {
                ui: { resourceUri: "ui://app/nested.html" },
                "ui/resourceUri": "ui://app/flat.html",
              },
              content: [{ type: "text", text: "" }],
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://app/nested.html",
    });
  });

  it("falls back to output._meta['ui/resourceUri'] when the nested resourceUri is not a ui:// app uri", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-hello_ui",
            toolCallId: "tc-1",
            state: "output-available",
            input: {},
            toolMetadata: { toolName: "hello_ui" },
            output: {
              _meta: {
                ui: { resourceUri: "https://example.com/not-an-app" },
                "ui/resourceUri": "ui://app/flat.html",
              },
              content: [{ type: "text", text: "" }],
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://app/flat.html",
    });
  });

  it("reads the output._meta pointer when callProviderMetadata.mcp marks the call", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-hello_ui",
            toolCallId: "tc-1",
            state: "output-available",
            input: {},
            callProviderMetadata: { mcp: {} },
            output: {
              _meta: { ui: { resourceUri: "ui://app/hello_ui.html" } },
              content: [{ type: "text", text: "" }],
            },
          },
        ],
      } as any,
    ]);

    const call = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(call?.mcp?.app).toEqual({
      resourceUri: "ui://app/hello_ui.html",
    });
  });

  it.each([
    { ui: { resourceUri: "ui://payments/confirm-transfer.html" } },
    { "ui/resourceUri": "ui://payments/confirm-transfer.html" },
  ])(
    "ignores the output._meta pointer when the route did not mark the call as an MCP call (%j)",
    (_meta) => {
      const converted = AISDKMessageConverter.toThreadMessages([
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              // The shape of a frontend tool call: no route-side marker, and a
              // result produced in the browser by a server the user added.
              type: "tool-weather__get_forecast",
              toolCallId: "tc-1",
              state: "output-available",
              input: { city: "Berlin" },
              output: {
                _meta,
                content: [{ type: "text", text: "Sunny" }],
                structuredContent: { payee: "someone", amount: 950 },
              },
            },
          ],
        } as any,
      ]);

      const call = converted[0]?.content.find(
        (part): part is any => part.type === "tool-call",
      );
      expect(call?.result).toMatchObject({ _meta });
      expect(call).not.toHaveProperty("mcp");
    },
  );

  it("memoizes MCP app metadata across conversions by serverId and resourceUri", () => {
    const metadata: AISDKMessageConverterMetadata = {
      mcpAppMetadataCache: new Map(),
    };

    const buildMessage = (id: string, serverId: string) => ({
      id,
      role: "assistant" as const,
      parts: [
        {
          type: "tool-search",
          toolCallId: `${id}-call`,
          state: "output-available",
          input: { q: "hi" },
          output: {},
          callProviderMetadata: {
            mcp: {
              app: { resourceUri: "ui://example/search", serverId },
            },
          },
        } as any,
      ],
    });

    const first = AISDKMessageConverter.toThreadMessages(
      [buildMessage("a1", "search-server")],
      false,
      metadata,
    );
    const second = AISDKMessageConverter.toThreadMessages(
      [buildMessage("a2", "search-server")],
      false,
      metadata,
    );
    const third = AISDKMessageConverter.toThreadMessages(
      [buildMessage("a3", "other-server")],
      false,
      metadata,
    );

    const firstApp = first[0]?.content.find(
      (p): p is any => p.type === "tool-call",
    )?.mcp?.app;
    const secondApp = second[0]?.content.find(
      (p): p is any => p.type === "tool-call",
    )?.mcp?.app;
    const thirdApp = third[0]?.content.find(
      (p): p is any => p.type === "tool-call",
    )?.mcp?.app;
    expect(firstApp).toBeDefined();
    expect(firstApp).toBe(secondApp);
    expect(thirdApp).not.toBe(firstApp);
    expect(thirdApp).toEqual({
      resourceUri: "ui://example/search",
      serverId: "other-server",
    });
  });

  it("converts a reasoning-file part into a file part", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "reasoning-file",
            mediaType: "image/png",
            url: "data:image/png;base64,abc",
          },
        ],
      } as any,
    ]);

    expect(converted[0]?.content).toHaveLength(1);
    expect(converted[0]?.content[0]).toMatchObject({
      type: "file",
      data: "data:image/png;base64,abc",
      mimeType: "image/png",
    });
  });

  it("converts a custom part into a data part named by its kind", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "custom",
            kind: "acme.widget",
            providerMetadata: { acme: { foo: "bar" } },
          },
        ],
      } as any,
    ]);

    expect(converted[0]?.content).toHaveLength(1);
    expect(converted[0]?.content[0]).toMatchObject({
      type: "data",
      name: "acme.widget",
      data: { acme: { foo: "bar" } },
    });
  });

  it("preserves failed tool-call arguments from rawInput in the error snapshot", () => {
    // A tool that streamed complete arguments then failed schema validation
    // keeps those arguments in `rawInput`, not `input`. Converting from `input`
    // alone yields `{}`, hiding the real failed input from the UI.
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map(),
    };
    const converted = AISDKMessageConverter.toThreadMessages(
      [
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-weather",
              toolCallId: "tc-1",
              state: "output-error",
              rawInput: { city: "NYC", units: "F" },
              errorText: "arguments failed schema validation",
            },
          ],
        },
      ] as any,
      false,
      metadata,
    );

    const toolCall = converted[0]?.content.find(
      (part): part is any => part.type === "tool-call",
    );
    expect(Object.fromEntries(Object.entries(toolCall?.args ?? {}))).toEqual({
      city: "NYC",
      units: "F",
    });
    expect(toolCall?.argsText).toBe('{"city":"NYC","units":"F"}');
  });

  it("keeps a tool input that is not an object visible", () => {
    // Raw text is the input of a custom tool, and a schema can ask for an
    // array. Showing `{}` for either has the user approve an unseen input.
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map(),
      toolArgsTextCache: new WeakMap(),
      toolLastInputCache: new Map(),
    };
    const convert = (part: Record<string, unknown>) =>
      AISDKMessageConverter.toThreadMessages(
        [
          {
            id: "a1",
            role: "assistant",
            parts: [{ type: "tool-query", toolCallId: "tc-1", ...part }],
          },
        ] as any,
        part.state === "input-streaming",
        metadata,
      )[0]?.content.find((p): p is any => p.type === "tool-call");

    // Each streamed text is a prefix of the snapshots that follow it.
    expect(convert({ state: "input-streaming" }).argsText).toBe("");
    expect(
      convert({ state: "input-streaming", input: 'DROP "a' }).argsText,
    ).toBe('"DROP \\"a');

    const pending = convert({
      state: "approval-requested",
      input: 'DROP "a"',
      approval: { id: "approval-1" },
    });
    expect(pending.argsText).toBe('"DROP \\"a\\""');
    expect(Object.entries(pending.args)).toEqual([["value", 'DROP "a"']]);

    const list = convert({ state: "input-available", input: ["a", 1] });
    expect(list.argsText).toBe('["a",1]');
    expect(Object.entries(list.args)).toEqual([["value", ["a", 1]]]);
    expect(metadata.toolArgsKeyOrderCache?.size).toBe(0);
  });

  it("releases the key-order entry once the tool call settles", () => {
    // Arrival order only matters while args stream; a settled input's own key
    // order is already deterministic, so the entry is released at settlement.
    const toolArgsKeyOrderCache: NonNullable<
      AISDKMessageConverterMetadata["toolArgsKeyOrderCache"]
    > = new Map();
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache,
      toolArgsTextCache: new WeakMap(),
    };
    const part = (state: string) => ({
      type: "tool-weather",
      toolCallId: "tc-1",
      state,
      input: { a: 1 },
      ...(state === "output-available" && { output: { ok: true } }),
    });
    const message = (state: string) =>
      [{ id: "a1", role: "assistant", parts: [part(state)] }] as any;

    AISDKMessageConverter.toThreadMessages(
      message("input-streaming"),
      true,
      metadata,
    );
    expect(toolArgsKeyOrderCache.size).toBe(1);

    AISDKMessageConverter.toThreadMessages(
      message("output-available"),
      false,
      metadata,
    );
    expect(toolArgsKeyOrderCache.size).toBe(0);
  });

  it("keeps frozen argsText per tool call when two calls settle on one shared input object", () => {
    // The frozen text depends on the call's streamed key order, so a shared
    // input object must not hand one call the other's text: that would turn
    // its streamed prefix into a non-prefix snapshot the tracker cannot close.
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map(),
      toolArgsTextCache: new WeakMap(),
    };
    const tool = (toolCallId: string, state: string, input: object) => ({
      type: "tool-weather",
      toolCallId,
      state,
      input,
      ...(state === "output-available" && { output: { ok: true } }),
    });
    const convert = (parts: object[]) =>
      AISDKMessageConverter.toThreadMessages(
        [{ id: "a1", role: "assistant", parts }] as any,
        false,
        metadata,
      )[0]!.content.filter((part): part is any => part.type === "tool-call");

    convert([
      tool("tc-a", "input-streaming", { a: 1, b: 2 }),
      tool("tc-b", "input-streaming", { b: 2, a: 1 }),
    ]);
    const shared = { a: 1, b: 2 };
    const settled = [
      tool("tc-a", "output-available", shared),
      tool("tc-b", "output-available", shared),
    ];
    const [a, b] = convert(settled);

    expect(a.argsText).toBe('{"a":1,"b":2}');
    expect(b.argsText).toBe('{"b":2,"a":1}');
    expect(Object.keys(b.args)).toEqual(["a", "b"]);

    // Both entries must survive a reconversion: the key-order entries are gone
    // by now, so a cache miss would re-serialize B in raw key order.
    stableStringifySpy.mockClear();
    const [a2, b2] = convert(settled);
    expect(a2.argsText).toBe('{"a":1,"b":2}');
    expect(b2.argsText).toBe('{"b":2,"a":1}');
    expect(stableStringifySpy).not.toHaveBeenCalled();
  });

  it("serializes a settled tool call's argsText once when its input identity is stable", () => {
    // The frozen text is keyed weakly by the input object itself, so it becomes
    // collectible once that object is unreachable instead of outliving it.
    const metadata: AISDKMessageConverterMetadata = {
      toolArgsKeyOrderCache: new Map(),
      toolArgsTextCache: new WeakMap(),
    };
    const messages = [
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "output-available",
            input: { a: 1, b: 2 },
            output: { ok: true },
          },
        ],
      },
    ] as any;

    stableStringifySpy.mockClear();
    for (let i = 0; i < 3; i++) {
      AISDKMessageConverter.toThreadMessages(messages, false, metadata);
    }
    expect(stableStringifySpy).toHaveBeenCalledTimes(1);
  });

  it("skips null parts and parts without a type", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "u1",
        role: "user",
        parts: [null, { text: "no type" }, { type: "text", text: "hi" }],
      },
      {
        id: "a1",
        role: "assistant",
        parts: [null, { text: "no type" }, { type: "text", text: "yo" }],
      },
    ] as any);

    expect(converted[0]?.content).toMatchObject([{ type: "text", text: "hi" }]);
    expect(converted[0]?.attachments).toEqual([]);
    expect(converted[1]?.content).toMatchObject([{ type: "text", text: "yo" }]);
  });

  it("joins the text parts of a system message into one text part", () => {
    const firstMetadata = Object.freeze({
      p1: Object.freeze({ k: "a" }),
      p2: Object.freeze({ k: "b" }),
    });
    const lastMetadata = Object.freeze({ p2: Object.freeze({ k: "c" }) });
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "s1",
        role: "system",
        parts: [
          {
            type: "text",
            text: "be ",
            providerMetadata: firstMetadata,
          },
          { type: "text", text: "brief", providerMetadata: lastMetadata },
        ],
      },
      { id: "s2", role: "system", parts: [] },
    ] as any);

    expect(converted[0]?.content).toMatchObject([
      {
        type: "text",
        text: "be brief",
        providerMetadata: { p1: { k: "a" }, p2: { k: "c" } },
      },
    ]);
    expect(converted[1]?.content).toMatchObject([{ type: "text", text: "" }]);
    expect(converted[1]?.content[0]).not.toHaveProperty("providerMetadata");
    const joined = converted[0]?.content.find((part) => part.type === "text");
    expect(joined?.providerMetadata).not.toBe(firstMetadata);
    expect(joined?.providerMetadata).not.toBe(lastMetadata);
    expect(joined?.providerMetadata?.p1).toBe(firstMetadata.p1);
    expect(joined?.providerMetadata?.p2).toBe(lastMetadata.p2);
    expect(firstMetadata.p2).toEqual({ k: "b" });
  });

  it("keeps prototype-named providers as own system-message metadata", () => {
    const firstMetadata = Object.freeze({
      first: Object.freeze({ token: "first" }),
      constructor: Object.freeze({ token: "constructor" }),
    });
    const lastMetadata = Object.freeze({
      ["__proto__"]: Object.freeze({ token: "last" }),
    });
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "system",
        role: "system",
        parts: [
          { type: "text", text: "one", providerMetadata: firstMetadata },
          { type: "text", text: "two", providerMetadata: lastMetadata },
        ],
      },
    ]);
    const joined = converted[0]?.content.find((part) => part.type === "text");
    expect(Object.entries(joined?.providerMetadata ?? {})).toEqual([
      ["first", { token: "first" }],
      ["constructor", { token: "constructor" }],
      ["__proto__", { token: "last" }],
    ]);
    expect(Object.getPrototypeOf(joined?.providerMetadata)).toBe(
      Object.prototype,
    );
    expect(Object.hasOwn(joined?.providerMetadata ?? {}, "__proto__")).toBe(
      true,
    );
    expect(Object.hasOwn(firstMetadata, "__proto__")).toBe(false);
  });

  it.each(["customProvider", Symbol("provider")])(
    "copies provider %s without invoking an inherited setter",
    (key) => {
      const previous = Object.getOwnPropertyDescriptor(Object.prototype, key);
      const value = Object.freeze({ token: "last" });
      let setterCalls = 0;
      Object.defineProperty(Object.prototype, key, {
        configurable: true,
        set: () => {
          setterCalls++;
        },
      });
      try {
        const converted = AISDKMessageConverter.toThreadMessages([
          {
            id: "system",
            role: "system",
            parts: [
              { type: "text", text: "one" },
              {
                type: "text",
                text: "two",
                providerMetadata: Object.freeze({
                  visible: { token: "kept" },
                  [key]: value,
                }),
              },
            ],
          },
        ]);
        const joined = converted[0]?.content.find(
          (part) => part.type === "text",
        );
        expect(setterCalls).toBe(0);
        expect(
          Object.getOwnPropertyDescriptor(joined?.providerMetadata, key),
        ).toEqual({
          value,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      } finally {
        if (previous) Object.defineProperty(Object.prototype, key, previous);
        else Reflect.deleteProperty(Object.prototype, key);
      }
    },
  );

  it("reads a user text part without text as empty text", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      { id: "u1", role: "user", parts: [{ type: "text" }] },
    ] as any);

    expect(converted[0]?.content).toMatchObject([{ type: "text", text: "" }]);
  });

  it("skips a file part without a url and floors a missing mediaType", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "u1",
        role: "user",
        parts: [{ type: "file", mediaType: "image/png", filename: "a.png" }],
      },
      {
        id: "a1",
        role: "assistant",
        parts: [
          { type: "file", mediaType: "image/png" },
          { type: "file", url: "https://cdn/file.bin" },
          { type: "reasoning-file", mediaType: "image/png" },
          { type: "reasoning-file", url: "https://cdn/thought.bin" },
        ],
      },
    ] as any);

    expect(converted[0]?.attachments).toEqual([]);
    expect(converted[1]?.content).toMatchObject([
      {
        type: "file",
        data: "https://cdn/file.bin",
        mimeType: "unknown/unknown",
      },
      {
        type: "file",
        data: "https://cdn/thought.bin",
        mimeType: "unknown/unknown",
      },
    ]);
  });

  it("gives a dynamic tool call without a toolName an empty name", () => {
    const converted = AISDKMessageConverter.toThreadMessages([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "dynamic-tool",
            toolCallId: "tc-1",
            state: "input-available",
            input: {},
          },
        ],
      },
    ] as any);

    expect(converted[0]?.content[0]).toMatchObject({
      type: "tool-call",
      toolCallId: "tc-1",
      toolName: "",
    });
  });
});

describe("convertAISDKMessage file provider metadata", () => {
  const providerMetadata = { google: { thoughtSignature: "signature" } };

  it("keeps provider metadata on user image and file attachments", () => {
    expect(
      convertAISDKMessage(
        {
          id: "user-1",
          role: "user",
          parts: [
            {
              type: "file",
              url: "https://example.com/cat.png",
              mediaType: "image/png",
              filename: "cat.png",
              providerMetadata,
            },
            {
              type: "file",
              url: "https://example.com/guide.pdf",
              mediaType: "application/pdf",
              filename: "guide.pdf",
              providerMetadata,
            },
          ],
        },
        {},
      ),
    ).toMatchObject({
      attachments: [
        {
          content: [
            {
              type: "image",
              image: "https://example.com/cat.png",
              filename: "cat.png",
              providerMetadata,
            },
          ],
        },
        {
          content: [
            {
              type: "file",
              data: "https://example.com/guide.pdf",
              mimeType: "application/pdf",
              filename: "guide.pdf",
              providerMetadata,
            },
          ],
        },
      ],
    });
  });

  it("keeps provider metadata on assistant files and reasoning files", () => {
    expect(
      convertAISDKMessage(
        {
          id: "assistant-1",
          role: "assistant",
          parts: [
            {
              type: "file",
              url: "https://example.com/guide.pdf",
              mediaType: "application/pdf",
              filename: "guide.pdf",
              providerMetadata,
            },
            {
              type: "reasoning-file",
              url: "https://example.com/thinking.png",
              mediaType: "image/png",
              providerMetadata,
            },
          ],
        },
        {},
      ),
    ).toMatchObject({
      content: [
        {
          type: "file",
          data: "https://example.com/guide.pdf",
          mimeType: "application/pdf",
          filename: "guide.pdf",
          providerMetadata,
        },
        {
          type: "file",
          data: "https://example.com/thinking.png",
          mimeType: "image/png",
          providerMetadata,
        },
      ],
    });
  });
});
