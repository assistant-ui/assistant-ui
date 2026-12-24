import { afterEach, describe, expect, it, vi } from "vitest";
import type { CompleteAttachment } from "../../types/attachment";
import type {
  ThreadAssistantMessage,
  ToolCallMessagePartStatus,
} from "../../types/message";
import type { ThreadListItemRuntimeState } from "./bindings";
import type { ThreadRuntimeImpl } from "./thread-runtime";
import {
  MessageRuntimeImpl,
  type MessageRuntimeState,
  type MessageStateBinding,
} from "./message-runtime";
import { toMessagePartStatus } from "../../utils/normalizePartStatus";
import { convertExternalMessageChunk } from "../utils/external-message-conversion";
import { ExternalStoreRuntimeCore } from "../../runtimes/external-store/external-store-runtime-core";
import { AssistantRuntimeImpl } from "./assistant-runtime";

const messagePath = {
  ref: "threads.main.messages[0]",
  threadSelector: { type: "main" as const },
  messageSelector: { type: "index" as const, index: 0 },
};

const attachment: CompleteAttachment = {
  id: "attachment-1",
  type: "file",
  name: "notes.txt",
  contentType: "text/plain",
  content: [{ type: "text", text: "notes" }],
  status: { type: "complete" },
};

const message: MessageRuntimeState = {
  id: "message-1",
  role: "assistant",
  createdAt: new Date(0),
  content: [
    { type: "text", text: "Hello" },
    {
      type: "tool-call",
      toolCallId: "call-1",
      toolName: "weather",
      args: {},
      argsText: "{}",
    },
  ],
  attachments: [attachment],
  status: { type: "complete", reason: "stop" },
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
  parentId: null,
  index: 0,
  isLast: true,
  branchNumber: 1,
  branchCount: 1,
  speech: undefined,
};

const messageBinding: MessageStateBinding = {
  path: messagePath,
  getState: () => message,
  subscribe: () => () => {},
};

const threadBinding: ThreadRuntimeImpl["__internal_threadBinding"] = {
  path: { ref: "threads.main", threadSelector: { type: "main" } },
  getState: () =>
    ({}) as ReturnType<
      ThreadRuntimeImpl["__internal_threadBinding"]["getState"]
    >,
  getStateState: () => ({}) as ReturnType<ThreadRuntimeImpl["getState"]>,
  threadListItem: {
    path: { ref: "threadItems.main", threadSelector: { type: "main" } },
    getState: () => ({ id: "thread-1" }) as ThreadListItemRuntimeState,
    subscribe: () => () => {},
  },
  subscribe: () => () => {},
  outerSubscribe: () => () => {},
};

const createAssistantMessage = (
  content: ThreadAssistantMessage["content"],
  status: ThreadAssistantMessage["status"],
): ThreadAssistantMessage => ({
  id: "message-1",
  role: "assistant",
  createdAt: new Date(0),
  content,
  status,
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
});

describe("toMessagePartStatus", () => {
  it("honours a supplied running status on a non-last part", () => {
    const message = createAssistantMessage(
      [
        { type: "text", text: "first", status: { type: "running" } },
        { type: "text", text: "last" },
      ],
      { type: "running" },
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
      type: "running",
    });
  });

  it("honours a supplied complete status on the last part", () => {
    const message = createAssistantMessage(
      [{ type: "reasoning", text: "done", status: { type: "complete" } }],
      { type: "running" },
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
      type: "complete",
    });
  });

  it("ignores supplied statuses after the message completes", () => {
    const message = createAssistantMessage(
      [{ type: "text", text: "truncated", status: { type: "running" } }],
      { type: "complete", reason: "stop" },
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
      type: "complete",
      reason: "stop",
    });
  });

  it("falls back to positional statuses for statusless running parts", () => {
    const message = createAssistantMessage(
      [
        { type: "text", text: "first" },
        { type: "reasoning", text: "last" },
      ],
      { type: "running" },
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
      type: "complete",
    });
    expect(toMessagePartStatus(message, 1, message.content[1]!)).toEqual({
      type: "running",
    });
  });

  it("preserves tool-call status derivation", () => {
    const unresolved = createAssistantMessage(
      [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "weather",
          args: {},
          argsText: "{}",
        },
      ],
      { type: "running" },
    );
    const resolved = createAssistantMessage(
      [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "weather",
          args: {},
          argsText: "{}",
          result: "sunny",
        },
      ],
      { type: "running" },
    );

    expect(toMessagePartStatus(unresolved, 0, unresolved.content[0]!)).toEqual({
      type: "running",
    });
    expect(toMessagePartStatus(resolved, 0, resolved.content[0]!)).toEqual({
      type: "complete",
    });
  });

  it("preserves incomplete tool-call status on unresolved tool calls", () => {
    const incompleteStatus = {
      type: "incomplete",
      reason: "tool-calls",
      error: { message: "Tool execution did not finish" },
    } satisfies ToolCallMessagePartStatus;
    const message = createAssistantMessage(
      [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "weather",
          args: {},
          argsText: "{}",
        },
      ],
      incompleteStatus,
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual(
      incompleteStatus,
    );
  });

  it.each([
    ["false", false],
    ["zero", 0],
    ["an empty string", ""],
    ["null", null],
  ])("treats %s tool results as complete", (_label, result) => {
    const message = createAssistantMessage(
      [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "weather",
          args: {},
          argsText: "{}",
          result,
        },
      ],
      { type: "running" },
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
      type: "complete",
    });
  });

  it.each([
    ["approval", { approval: { id: "approval-1" } }],
    [
      "interrupt",
      { interrupt: { type: "human" as const, payload: { question: "?" } } },
    ],
  ] as const)(
    "keeps a tool call with a pending %s actionable beside its result",
    (_label, action) => {
      const message = createAssistantMessage(
        [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "weather",
            args: {},
            argsText: "{}",
            result: "partial output",
            ...action,
          },
        ],
        { type: "requires-action", reason: "interrupt" },
      );

      expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
        type: "requires-action",
        reason: "interrupt",
      });
    },
  );

  it.each([
    ["a decision", { approved: true }],
    ["a rejection", { approved: false }],
    ["a resolution", { resolution: "cancelled" as const }],
  ])(
    "treats a tool call whose approval carries %s as complete",
    (_label, settled) => {
      const message = createAssistantMessage(
        [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "weather",
            args: {},
            argsText: "{}",
            result: "sunny",
            approval: { id: "approval-1", ...settled },
          },
        ],
        { type: "requires-action", reason: "interrupt" },
      );

      expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
        type: "complete",
      });
    },
  );

  it.each([
    ["running", { type: "running" as const }],
    [
      "cancelled",
      { type: "incomplete" as const, reason: "cancelled" as const },
    ],
  ])(
    "keeps a tool call with a preliminary result on the %s message status",
    (_label, status) => {
      const message = createAssistantMessage(
        [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "bash",
            args: {},
            argsText: "{}",
            result: "partial output",
            isPreliminary: true,
          },
        ],
        status,
      );

      expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual(
        status,
      );
    },
  );

  it("settles a tool call whose result is no longer preliminary", () => {
    const message = createAssistantMessage(
      [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "bash",
          args: {},
          argsText: "{}",
          result: "final output",
          isPreliminary: false,
        },
      ],
      { type: "running" },
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
      type: "complete",
    });
  });

  it("normalizes supplied upstream statuses", () => {
    const upstreamComplete = {
      type: "text",
      text: "done",
      status: { type: "complete", reason: "unknown" },
    } as unknown as ThreadAssistantMessage["content"][number];
    const upstreamIncomplete = {
      type: "reasoning",
      text: "interrupted",
      status: {
        type: "incomplete",
        reason: "unknown",
        error: "upstream error",
      },
    } as unknown as ThreadAssistantMessage["content"][number];
    const message = createAssistantMessage(
      [upstreamComplete, upstreamIncomplete],
      { type: "running" },
    );

    expect(toMessagePartStatus(message, 0, message.content[0]!)).toEqual({
      type: "complete",
    });
    expect(toMessagePartStatus(message, 1, message.content[1]!)).toEqual({
      type: "incomplete",
      reason: "other",
    });
  });
});

describe("MessageRuntimeImpl paths", () => {
  it.each([undefined, ""])(
    "looks up separate tool calls with ID %s without breaking provider result matching",
    (toolCallId) => {
      const id = toolCallId === undefined ? {} : { toolCallId };
      const converted = convertExternalMessageChunk(
        {
          inputs: [{}],
          outputs: [
            {
              role: "assistant",
              content: [
                { type: "tool-call", ...id, toolName: "weather", args: {} },
                { type: "tool-call", ...id, toolName: "search", args: {} },
                {
                  type: "tool-call",
                  toolCallId: "provider-call",
                  toolName: "calendar",
                  args: { day: "Monday" },
                },
              ],
            },
            {
              role: "assistant",
              content: [
                {
                  type: "tool-call",
                  toolCallId: "provider-call",
                  toolName: "calendar",
                  args: { day: "Tuesday" },
                },
              ],
            },
            {
              role: "tool",
              toolCallId: "provider-call",
              toolName: "calendar",
              result: "Meeting at noon",
            },
          ],
        },
        0,
        1,
        false,
        undefined,
      );
      const runtime = new MessageRuntimeImpl(
        {
          ...messageBinding,
          getState: () => ({ ...message, ...converted }),
        },
        threadBinding,
      );
      const calls = converted.content.filter(
        (part) => part.type === "tool-call",
      );

      expect(
        calls.map((call) =>
          runtime.getMessagePartByToolCallId(call.toolCallId).getState(),
        ),
      ).toMatchObject([
        { type: "tool-call", toolName: "weather" },
        { type: "tool-call", toolName: "search" },
        {
          type: "tool-call",
          toolCallId: "provider-call",
          toolName: "calendar",
          args: { day: "Tuesday" },
          result: "Meeting at noon",
        },
      ]);
    },
  );

  it("appends nested selectors to the message path", () => {
    const runtime = new MessageRuntimeImpl(messageBinding, threadBinding);

    expect(runtime.composer.path.ref).toBe("threads.main.messages[0].composer");
    expect(runtime.getMessagePartByIndex(0).path.ref).toBe(
      "threads.main.messages[0].content[0]",
    );
    expect(runtime.getMessagePartByToolCallId("call-1").path.ref).toBe(
      'threads.main.messages[0].content[toolCallId="call-1"]',
    );
    expect(runtime.getAttachmentByIndex(0).path.ref).toBe(
      "threads.main.messages[0].attachments[0]",
    );
  });
});

describe("a subscribed message snapshot", () => {
  it("answers repeated reads without looking the message up again", () => {
    const core = new ExternalStoreRuntimeCore({
      messages: [{ ...message, id: "answer", attachments: [] }],
      onNew: async () => {},
    });
    const runtime = new AssistantRuntimeImpl(core).thread.getMessageById(
      "answer",
    );
    const unsubscribe = runtime.subscribe(() => {});
    const lookup = vi.spyOn(
      core.threads.getMainThreadRuntimeCore(),
      "getMessageById",
    );

    const snapshot = runtime.getState();
    expect(runtime.getState()).toBe(snapshot);
    expect(lookup).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("follows an update of its thread that an earlier listener acts on", () => {
    const submit = vi.fn();
    const answer = { ...message, id: "answer", attachments: [] };
    const adapter = (messages: readonly ThreadAssistantMessage[]) => ({
      messages,
      onNew: async () => {},
      adapters: { feedback: { submit } },
    });
    const core = new ExternalStoreRuntimeCore(adapter([answer]));
    const thread = new AssistantRuntimeImpl(core).thread;
    const runtime = thread.getMessageByIndex(0);
    let part: unknown;
    const stopThread = thread.subscribe(() => {
      runtime.submitFeedback({ type: "positive" });
      part = runtime.getMessagePartByToolCallId("call-2").getState();
    });
    const stopMessage = runtime.subscribe(() => {});

    const inserted = createAssistantMessage(
      [
        {
          type: "tool-call",
          toolCallId: "call-2",
          toolName: "search",
          args: {},
          argsText: "{}",
        },
      ],
      { type: "complete", reason: "stop" },
    );
    core.setAdapter(adapter([{ ...inserted, id: "inserted" }, answer]));
    stopMessage();
    stopThread();

    expect(submit.mock.calls[0]?.[0].message.id).toBe("inserted");
    expect(part).toMatchObject({ toolCallId: "call-2", toolName: "search" });
  });
});

describe("MessageRuntimeImpl.reload when the runtime rejects", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs a failed reload instead of leaving an unhandled rejection", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const error = new Error("network down");
    const onReload = vi.fn(async () => {
      throw error;
    });
    const thread = new AssistantRuntimeImpl(
      new ExternalStoreRuntimeCore({
        messages: [
          {
            id: "question",
            role: "user",
            content: [{ type: "text", text: "hi" }],
            createdAt: new Date(0),
            attachments: [],
            metadata: { custom: {} },
          },
          { ...message, id: "answer", attachments: [] },
        ],
        onNew: async () => {},
        onReload,
      }),
    ).thread;

    thread.getMessageById("answer").reload();
    await vi.waitFor(() => expect(onReload).toHaveBeenCalledOnce());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      "[assistant-ui] Message reload failed",
      error,
    );
  });
});
