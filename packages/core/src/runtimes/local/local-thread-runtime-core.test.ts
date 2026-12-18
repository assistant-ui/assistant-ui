import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalRuntimeCore } from "./local-runtime-core";
import type {
  ChatModelAdapter,
  ChatModelRunOptions,
  ChatModelRunResult,
} from "../../runtime/utils/chat-model-adapter";
import type {
  AppendMessage,
  ThreadMessage,
  ToolCallMessagePart,
} from "../../types/message";
import type { ThreadHistoryAdapter } from "../../adapters/thread-history";
import type { LocalRuntimeOptionsBase } from "./local-runtime-options";
import {
  ExportedMessageRepository,
  type ExportedMessageRepositoryItem,
} from "../../runtime/utils/message-repository";
import type { ThreadMessageLike } from "../../runtime/utils/thread-message-like";
import type { ThreadSuggestion } from "../../runtime/interfaces/thread-runtime-core";
import { isMessageNotSentError } from "../../types/error";
import { getThreadRuntimeCoreIsRunning } from "../../runtime/api/thread-runtime";
import {
  createVoiceSession,
  type RealtimeVoiceAdapter,
  type VoiceSessionHelpers,
} from "../../adapters/voice";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.restoreAllMocks();
});

const createThread = (
  adapter: ChatModelAdapter,
  options?: {
    suggestion?: LocalRuntimeOptionsBase["adapters"]["suggestion"];
    history?: LocalRuntimeOptionsBase["adapters"]["history"];
    voice?: LocalRuntimeOptionsBase["adapters"]["voice"];
    maxSteps?: number;
    initialMessages?: ThreadMessageLike[];
  },
) => {
  const core = new LocalRuntimeCore(
    {
      adapters: {
        chatModel: adapter,
        ...(options?.suggestion !== undefined && {
          suggestion: options.suggestion,
        }),
        ...(options?.history !== undefined && {
          history: options.history,
        }),
        ...(options?.voice !== undefined && {
          voice: options.voice,
        }),
      },
      unstable_humanToolNames: ["send_email"],
      ...(options?.maxSteps !== undefined && { maxSteps: options.maxSteps }),
    },
    options?.initialMessages,
  );
  return core.threads.getMainThreadRuntimeCore();
};

describe("LocalThreadRuntimeCore import with a non-leaf head", () => {
  const stored = ExportedMessageRepository.fromBranchableArray(
    [
      { parentId: null, message: { id: "u1", role: "user", content: "u1" } },
      {
        parentId: "u1",
        message: { id: "a1", role: "assistant", content: "a1" },
      },
      { parentId: "a1", message: { id: "u2", role: "user", content: "u2" } },
      {
        parentId: "u2",
        message: { id: "a2", role: "assistant", content: "a2" },
      },
    ],
    { headId: "a1" },
  );

  it("keeps every message on thread.import", () => {
    const thread = createThread({
      async run() {
        return {};
      },
    });
    thread.import(stored);

    expect(thread.export().messages.map((item) => item.message.id)).toEqual([
      "u1",
      "a1",
      "u2",
      "a2",
    ]);
    expect(thread.messages.map((message) => message.id)).toEqual(["u1", "a1"]);
    expect(thread.export().headId).toBe("a1");
  });

  it("keeps every message loaded from a history adapter", async () => {
    const thread = createThread(
      {
        async run() {
          return {};
        },
      },
      {
        history: {
          scopeId: "thread",
          load: async () => stored,
          append: async () => {},
        },
      },
    );
    await thread.__internal_load();

    expect(thread.export().messages.map((item) => item.message.id)).toEqual([
      "u1",
      "a1",
      "u2",
      "a2",
    ]);
    expect(thread.messages.map((message) => message.id)).toEqual(["u1", "a1"]);
    expect(thread.export().headId).toBe("a1");
  });

  it("replaces seeded descendants missing from loaded history", async () => {
    const thread = createThread(
      {
        async run() {
          return {};
        },
      },
      {
        initialMessages: [
          { id: "u1", role: "user", content: "u1" },
          { id: "a1", role: "assistant", content: "a1" },
          { id: "u2", role: "user", content: "u2" },
        ],
        history: {
          scopeId: "thread",
          load: async () =>
            ExportedMessageRepository.fromBranchableArray(
              [
                {
                  parentId: null,
                  message: { id: "u1", role: "user", content: "u1" },
                },
                {
                  parentId: "u1",
                  message: { id: "a1", role: "assistant", content: "a1" },
                },
              ],
              { headId: "a1" },
            ),
          append: async () => {},
        },
      },
    );

    expect(thread.messages.map((message) => message.id)).toEqual([
      "u1",
      "a1",
      "u2",
    ]);
    await thread.__internal_load();

    expect(thread.messages.map((message) => message.id)).toEqual(["u1", "a1"]);
    expect(thread.export().messages.map((item) => item.message.id)).toEqual([
      "u1",
      "a1",
    ]);
  });

  it("resumes a loaded run under the head it names", async () => {
    const thread = createThread(
      {
        async run() {
          return {};
        },
      },
      {
        history: {
          scopeId: "thread",
          load: async () => ({
            ...ExportedMessageRepository.fromBranchableArray(
              [
                {
                  parentId: null,
                  message: { id: "u1", role: "user", content: "u1" },
                },
                {
                  parentId: "u1",
                  message: { id: "a1", role: "assistant", content: "a1" },
                },
              ],
              { headId: "u1" },
            ),
            unstable_resume: true,
          }),
          append: async () => {},
          async *resume() {
            yield { content: [{ type: "text", text: "resumed" }] };
          },
        },
      },
    );
    await thread.__internal_load();
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toMatchObject([
        { type: "text", text: "resumed" },
      ]),
    );

    const resumed = thread.messages.at(-1)!;
    const items = thread.export().messages;
    expect(items.find((item) => item.message.id === resumed.id)?.parentId).toBe(
      "u1",
    );
    expect(items.find((item) => item.message.id === "a1")?.parentId).toBe("u1");
  });
});

const userMessage = (text: string): AppendMessage => ({
  parentId: null,
  sourceId: null,
  runConfig: {},
  role: "user",
  content: [{ type: "text", text }],
  attachments: [],
  metadata: { custom: {} },
  createdAt: new Date(),
});

const toolCallPart = (
  toolName: string,
  approval?: ToolCallMessagePart["approval"],
) => ({
  type: "tool-call" as const,
  toolCallId: `call-${toolName}`,
  toolName,
  args: {},
  argsText: "{}",
  ...(approval !== undefined ? { approval } : {}),
});

const toolCallResult = (
  toolName: string,
  approval?: ToolCallMessagePart["approval"],
): ChatModelRunResult => ({
  content: [toolCallPart(toolName, approval)],
  status: { type: "requires-action", reason: "tool-calls" },
});

const createApprovalThread = (firstResult: ChatModelRunResult) => {
  const runs: ChatModelRunOptions[] = [];
  const thread = createThread({
    async run(options) {
      runs.push(options);
      if (runs.length === 1) return firstResult;
      return { content: [{ type: "text", text: "done" }] };
    },
  });
  return { thread, runs };
};

describe("LocalThreadRuntimeCore events", () => {
  it.each(["end", "throw"] as const)(
    "keeps text sending available after synchronous voice setup %s",
    async (mode) => {
      const run = vi.fn(async () => ({
        content: [{ type: "text" as const, text: "reply" }],
      }));
      const thread = createThread(
        { run },
        {
          voice: {
            connect: (options) =>
              createVoiceSession(options, (helpers) => {
                const error = new Error("voice credentials missing");
                if (mode === "throw") throw error;
                helpers.end("error", error);
                return Promise.resolve({
                  disconnect: vi.fn(),
                  mute: vi.fn(),
                  unmute: vi.fn(),
                });
              }),
          },
        },
      );

      try {
        thread.connectVoice();
        await flush();
        thread.composer.setText("send this as normal text");

        expect(thread.composer.canSend).toBe(true);
        expect(thread.voice).toBeUndefined();
        await thread.composer.send();
        await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
      } finally {
        thread.disconnectVoice();
      }
    },
  );

  it("disconnects an active voice session when its adapter is removed", async () => {
    const disconnect = vi.fn();
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [] };
      },
    };
    const thread = createThread(chatModel, {
      voice: {
        connect: (options) =>
          createVoiceSession(options, async () => ({
            disconnect,
            mute: vi.fn(),
            unmute: vi.fn(),
          })),
      },
    });

    thread.connectVoice();
    await flush();
    expect(thread.voice).toBeDefined();

    thread.__internal_setOptions({ adapters: { chatModel } });

    expect(disconnect).toHaveBeenCalledOnce();
    expect(thread.voice).toBeUndefined();
  });

  it("installs replacement adapters before disconnecting voice", async () => {
    const previousChatModel: ChatModelAdapter = {
      async run() {
        return { content: [] };
      },
    };
    const replacementChatModel: ChatModelAdapter = {
      async run() {
        return { content: [] };
      },
    };
    let thread: ReturnType<typeof createThread>;
    let chatModelAtDisconnect: ChatModelAdapter | undefined;
    const disconnect = vi.fn(() => {
      chatModelAtDisconnect = thread.adapters.chatModel;
    });
    thread = createThread(previousChatModel, {
      voice: {
        connect: (options) =>
          createVoiceSession(options, async () => ({
            disconnect,
            mute: vi.fn(),
            unmute: vi.fn(),
          })),
      },
    });

    thread.connectVoice();
    await flush();
    thread.__internal_setOptions({
      adapters: { chatModel: replacementChatModel },
    });

    expect(disconnect).toHaveBeenCalledOnce();
    expect(chatModelAtDisconnect).toBe(replacementChatModel);
  });

  it("keeps voice connected when the adapter object is recreated", async () => {
    const disconnect = vi.fn();
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [] };
      },
    };
    const thread = createThread(chatModel, {
      voice: {
        connect: (options) =>
          createVoiceSession(options, async () => ({
            disconnect,
            mute: vi.fn(),
            unmute: vi.fn(),
          })),
      },
    });

    thread.connectVoice();
    await flush();
    thread.__internal_setOptions({
      adapters: {
        chatModel,
        voice: { connect: vi.fn() },
      },
    });

    expect(disconnect).not.toHaveBeenCalled();
    expect(thread.voice).toBeDefined();
  });

  it("isolates runEnd listener errors", async () => {
    const listenerError = new Error("telemetry failed");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const laterListener = vi.fn();
    const thread = createThread({
      async run() {
        return { content: [{ type: "text", text: "done" }] };
      },
    });

    thread.unstable_on("runEnd", () => {
      throw listenerError;
    });
    thread.unstable_on("runEnd", laterListener);

    await expect(thread.append(userMessage("hello"))).resolves.toBeUndefined();

    expect(laterListener).toHaveBeenCalledOnce();
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
    expect(consoleError).toHaveBeenCalledWith(
      '[assistant-ui] Thread runtime "runEnd" listener threw an error',
      listenerError,
    );
  });

  it("isolates async runEnd listener rejections", async () => {
    const listenerError = new Error("async telemetry failed");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const laterListener = vi.fn();
    const thread = createThread({
      async run() {
        return { content: [{ type: "text", text: "done" }] };
      },
    });

    thread.unstable_on("runEnd", async () => {
      throw listenerError;
    });
    thread.unstable_on("runEnd", laterListener);

    await expect(thread.append(userMessage("hello"))).resolves.toBeUndefined();

    expect(laterListener).toHaveBeenCalledOnce();
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        '[assistant-ui] Thread runtime "runEnd" listener threw an error',
        listenerError,
      );
    });
  });
});

describe("LocalThreadRuntimeCore history persistence", () => {
  it("keeps streaming after feedback arrives and persists the completed message", async () => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      {
        async *run() {
          yield { content: [{ type: "text", text: "a" }] };
          await gate;
          yield { content: [{ type: "text", text: "ab" }] };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );

    const send = thread.append(userMessage("hello"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toHaveLength(1),
    );
    const messageId = thread.messages.at(-1)!.id;
    thread.submitFeedback({ messageId, type: "positive" });
    releaseStream();
    await send;

    const assistant = thread.messages.at(-1);
    expect(assistant?.status?.type).toBe("complete");
    expect(assistant?.content).toEqual([{ type: "text", text: "ab" }]);
    expect(assistant?.metadata.submittedFeedback).toEqual({
      type: "positive",
    });
    expect(appendHistory.mock.calls.at(-1)?.[0].message).toEqual(assistant);
  });

  it("persists the completed message when feedback lands before the adapter returns", async () => {
    let releaseTeardown!: () => void;
    const teardown = new Promise<void>((resolve) => {
      releaseTeardown = resolve;
    });
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      {
        async *run() {
          yield {
            content: [{ type: "text", text: "done" }],
            status: { type: "complete", reason: "stop" },
          } satisfies ChatModelRunResult;
          await teardown;
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );

    const send = thread.append(userMessage("hello"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toEqual([
        { type: "text", text: "done" },
      ]),
    );
    thread.submitFeedback({
      messageId: thread.messages.at(-1)!.id,
      type: "positive",
    });
    releaseTeardown();
    await send;

    const assistant = thread.messages.at(-1);
    expect(assistant?.metadata.submittedFeedback).toEqual({
      type: "positive",
    });
    expect(appendHistory.mock.calls.at(-1)?.[0].message).toEqual(assistant);
  });

  it.each(["feedback", "tool result"])(
    "keeps streaming when %s arrives first and the other writer follows",
    async (first) => {
      let releaseStream!: () => void;
      const gate = new Promise<void>((resolve) => {
        releaseStream = resolve;
      });
      const thread = createThread({
        async *run() {
          yield { content: [toolCallPart("lookup_weather")] };
          await gate;
          yield {
            content: [
              toolCallPart("lookup_weather"),
              { type: "text", text: "It is sunny." },
            ],
          } satisfies ChatModelRunResult;
        },
      });

      const send = thread.append(userMessage("weather"));
      await vi.waitFor(() =>
        expect(thread.messages.at(-1)?.content).toHaveLength(1),
      );
      const messageId = thread.messages.at(-1)!.id;
      const submitFeedback = () =>
        thread.submitFeedback({ messageId, type: "positive" });
      const addToolResult = () =>
        thread.addToolResult({
          messageId,
          toolCallId: "call-lookup_weather",
          toolName: "lookup_weather",
          result: { temperature: 21 },
          isError: false,
        });
      if (first === "feedback") {
        submitFeedback();
        addToolResult();
      } else {
        addToolResult();
        submitFeedback();
      }
      releaseStream();
      await send;

      const assistant = thread.messages.at(-1);
      expect(assistant?.status?.type).toBe("complete");
      expect(assistant?.content).toEqual([
        expect.objectContaining({ result: { temperature: 21 } }),
        { type: "text", text: "It is sunny." },
      ]);
      expect(assistant?.metadata.submittedFeedback).toEqual({
        type: "positive",
      });
    },
  );

  it("keeps streaming after a tool result arrives and persists the completed message", async () => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      {
        async *run() {
          yield { content: [toolCallPart("lookup_weather")] };
          await gate;
          yield {
            content: [
              {
                ...toolCallPart("lookup_weather"),
                result: { temperature: 20 },
                isPreliminary: true,
                artifact: { preview: true },
                modelContent: [{ type: "text", text: "preview" }],
              },
              { type: "text", text: "It is sunny." },
            ],
          } satisfies ChatModelRunResult;
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );

    const send = thread.append(userMessage("weather"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toHaveLength(1),
    );
    const messageId = thread.messages.at(-1)!.id;
    thread.addToolResult({
      messageId,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    releaseStream();
    await send;

    const assistant = thread.messages.at(-1);
    expect(assistant?.status?.type).toBe("complete");
    expect(assistant?.content).toEqual([
      expect.objectContaining({ result: { temperature: 21 } }),
      { type: "text", text: "It is sunny." },
    ]);
    expect(assistant?.content[0]).not.toHaveProperty("artifact");
    expect(assistant?.content[0]).not.toHaveProperty("modelContent");
    expect(appendHistory.mock.calls.at(-1)?.[0].message).toEqual(assistant);
  });

  it("does not settle a preliminary tool result from a later stream chunk", async () => {
    const thread = createThread(
      {
        async *run() {
          yield {
            content: [
              {
                ...toolCallPart("lookup_weather"),
                result: { temperature: 20 },
                isPreliminary: true,
              },
            ],
          };
          yield { content: [toolCallPart("lookup_weather")] };
        },
      },
      { maxSteps: 1 },
    );

    await thread.append(userMessage("weather"));

    expect(thread.messages.at(-1)?.content[0]).not.toHaveProperty("result");
    expect(thread.messages.at(-1)?.content[0]).not.toHaveProperty(
      "isPreliminary",
    );
  });

  it.each([false, true])(
    "does not carry adapter-only results into a later snapshot (preliminary: %s)",
    async (preliminary) => {
      const nextPart = {
        ...toolCallPart("lookup_weather"),
        ...(preliminary && {
          result: "preview",
          isPreliminary: true,
          artifact: { preview: true },
          modelContent: [{ type: "text" as const, text: "preview" }],
        }),
      };
      const thread = createThread({
        async *run() {
          yield {
            content: [{ ...toolCallPart("lookup_weather"), result: "first" }],
          };
          yield { content: [nextPart] };
        },
      });

      await thread.append(userMessage("weather"));

      expect(thread.messages.at(-1)?.content).toEqual([nextPart]);
    },
  );

  it("keeps external results matched to their own tool-call occurrence", async () => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield {
            content: [
              toolCallPart("lookup_weather"),
              { ...toolCallPart("lookup_time"), result: "noon" },
            ],
          };
          await gate;
          yield {
            content: [
              toolCallPart("lookup_weather"),
              toolCallPart("lookup_weather"),
              toolCallPart("lookup_time"),
            ],
          };
          yield {
            content: [
              toolCallPart("lookup_weather"),
              toolCallPart("lookup_weather"),
              toolCallPart("lookup_time"),
              { type: "text", text: "done" },
            ],
          };
        },
      },
      { maxSteps: 1 },
    );

    const send = thread.append(userMessage("weather"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toHaveLength(2),
    );
    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: "first",
      isError: false,
    });
    releaseStream();
    await send;

    expect(thread.messages.at(-1)?.content[0]).toMatchObject({
      result: "first",
    });
    expect(thread.messages.at(-1)?.content[1]).not.toHaveProperty("result");
    expect(thread.messages.at(-1)?.content[2]).not.toHaveProperty("result");
  });

  it("keeps an external result on a tool call id reused by a later roundtrip", async () => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    let calls = 0;
    const thread = createThread({
      async *run() {
        calls++;
        if (calls === 1) {
          yield {
            content: [{ ...toolCallPart("lookup_weather"), result: "first" }],
            status: { type: "requires-action", reason: "tool-calls" },
          } satisfies ChatModelRunResult;
          return;
        }
        yield { content: [toolCallPart("lookup_weather")] };
        await gate;
        yield { content: [toolCallPart("lookup_weather")] };
        yield {
          content: [
            toolCallPart("lookup_weather"),
            { type: "text", text: "done" },
          ],
        };
      },
    });

    const send = thread.append(userMessage("weather"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toHaveLength(2),
    );
    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: "second",
      isError: false,
    });
    releaseStream();
    await send;

    expect(thread.messages.at(-1)?.content).toEqual([
      expect.objectContaining({ result: "first" }),
      expect.objectContaining({ result: "second" }),
      { type: "text", text: "done" },
    ]);
  });

  it("records an interaction on a settled tool call and persists it", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const interaction = {
      type: "action" as const,
      occurredAt: 1,
      payload: { $input: "confirm" },
    };
    const thread = createThread(
      {
        async run() {
          return { content: [toolCallPart("lookup_weather")] };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("what is the weather"));
    const assistantMessage = thread.messages.at(-1)!;

    await thread.unstable_recordToolInteraction({
      messageId: assistantMessage.id,
      toolCallId: "call-lookup_weather",
      interaction,
    });

    expect(thread.messages.at(-1)?.content[0]).toMatchObject({
      unstable_interactions: { entries: [interaction] },
    });
    await vi.waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(update.mock.calls[0]?.[0].message.content[0]).toMatchObject({
      unstable_interactions: { entries: [interaction] },
    });
  });

  it("keeps a recorded interaction through the next streamed update", async () => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    const append = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const interaction = {
      type: "human-response" as const,
      occurredAt: 1,
      payload: "confirm",
    };
    const thread = createThread(
      {
        async *run() {
          yield { content: [toolCallPart("lookup_weather")] };
          await gate;
          yield {
            content: [
              toolCallPart("lookup_weather"),
              { type: "text", text: "It is sunny." },
            ],
          };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append,
        },
      },
    );

    const send = thread.append(userMessage("what is the weather"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toHaveLength(1),
    );
    const messageId = thread.messages.at(-1)!.id;

    await thread.unstable_recordToolInteraction({
      messageId,
      toolCallId: "call-lookup_weather",
      interaction,
    });
    expect(thread.messages.at(-1)?.content[0]).toMatchObject({
      unstable_interactions: { entries: [interaction] },
    });

    releaseStream();
    await send;

    expect(thread.messages.at(-1)?.content[0]).toMatchObject({
      unstable_interactions: { entries: [interaction] },
    });
    expect(append.mock.calls.at(-1)?.[0].message.content[0]).toMatchObject({
      unstable_interactions: { entries: [interaction] },
    });
  });

  it("rejects interactions for unknown messages or tool calls", async () => {
    const thread = createThread({
      async run() {
        return { content: [toolCallPart("lookup_weather")] };
      },
    });
    const interaction = {
      type: "action" as const,
      occurredAt: 1,
      payload: { $input: "confirm" },
    };

    await thread.append(userMessage("what is the weather"));
    const assistantMessage = thread.messages.at(-1)!;

    await expect(
      thread.unstable_recordToolInteraction({
        messageId: "missing",
        toolCallId: "call-lookup_weather",
        interaction,
      }),
    ).rejects.toThrow("non-existing message");
    await expect(
      thread.unstable_recordToolInteraction({
        messageId: assistantMessage.id,
        toolCallId: "missing",
        interaction,
      }),
    ).rejects.toThrow("non-existing tool call");
  });

  it("excludes recorded interactions from model input", async () => {
    const runs: ChatModelRunOptions[] = [];
    const interaction = {
      type: "action" as const,
      occurredAt: 1,
      payload: { $input: "confirm" },
    };
    const nestedMessage: ThreadMessage = {
      id: "nested-message",
      role: "assistant",
      createdAt: new Date(0),
      content: [
        {
          ...toolCallPart("nested_weather"),
          unstable_interactions: { entries: [interaction] },
        },
      ],
      status: { type: "complete", reason: "stop" },
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
    };
    const thread = createThread({
      async run(options) {
        runs.push(options);
        return runs.length === 1
          ? {
              content: [
                {
                  ...toolCallPart("lookup_weather"),
                  messages: [nestedMessage],
                },
              ],
            }
          : { content: [{ type: "text", text: "done" }] };
      },
    });

    await thread.append(userMessage("what is the weather"));
    const assistantMessage = thread.messages.at(-1)!;
    await thread.unstable_recordToolInteraction({
      messageId: assistantMessage.id,
      toolCallId: "call-lookup_weather",
      interaction,
    });
    await thread.append({
      ...userMessage("and tomorrow"),
      parentId: assistantMessage.id,
    });

    const modelToolCall = runs[1]?.messages
      .find((message) => message.role === "assistant")
      ?.content.find((part) => part.type === "tool-call");
    expect(modelToolCall).not.toHaveProperty("unstable_interactions");
    expect(modelToolCall?.messages?.[0]?.content[0]).not.toHaveProperty(
      "unstable_interactions",
    );
  });

  it("exposes a tool result added mid-run to the adapter before its next chunk", async () => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    let seen: unknown;
    const thread = createThread({
      async *run({ unstable_getMessage }) {
        yield { content: [toolCallPart("lookup_weather")] };
        await gate;
        seen = unstable_getMessage().content;
        yield {
          content: [
            toolCallPart("lookup_weather"),
            { type: "text", text: "done" },
          ],
        };
      },
    });

    const send = thread.append(userMessage("weather"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toHaveLength(1),
    );
    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    releaseStream();
    await send;

    expect(seen).toEqual([
      expect.objectContaining({ result: { temperature: 21 } }),
    ]);
  });

  it("carries multiple external results through a replacement chain", async () => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    const thread = createThread({
      async *run() {
        const content = [
          toolCallPart("lookup_weather"),
          toolCallPart("lookup_time"),
        ];
        yield { content };
        await gate;
        yield { content: [...content, { type: "text", text: "done" }] };
      },
    });

    const send = thread.append(userMessage("weather and time"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toHaveLength(2),
    );
    const messageId = thread.messages.at(-1)!.id;
    for (const toolName of ["lookup_weather", "lookup_time"]) {
      thread.addToolResult({
        messageId,
        toolCallId: `call-${toolName}`,
        toolName,
        result: `${toolName} result`,
        isError: false,
        artifact: { toolName },
        modelContent: [{ type: "text", text: toolName }],
      });
    }
    releaseStream();
    await send;

    expect(thread.messages.at(-1)?.content).toEqual([
      ...["lookup_weather", "lookup_time"].map((toolName) => ({
        ...toolCallPart(toolName),
        result: `${toolName} result`,
        isError: false,
        artifact: { toolName },
        modelContent: [{ type: "text", text: toolName }],
      })),
      { type: "text", text: "done" },
    ]);
  });

  type StreamedCall = Pick<
    ToolCallMessagePart,
    "toolName" | "args" | "argsText"
  >;

  const streamTransfer = (shown: StreamedCall, final: StreamedCall) => {
    let releaseStream!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseStream = resolve;
    });
    const run = vi.fn(async function* (): AsyncGenerator<ChatModelRunResult> {
      if (run.mock.calls.length > 1) {
        yield { content: [{ type: "text", text: "done" }] };
        return;
      }
      const call = { type: "tool-call" as const, toolCallId: "call-transfer" };
      yield { content: [{ ...call, ...shown }] };
      await gate;
      yield { content: [{ ...call, ...final }] };
      yield {
        content: [{ ...call, ...final }],
        status: { type: "requires-action", reason: "tool-calls" },
      };
    });
    const core = new LocalRuntimeCore(
      {
        adapters: { chatModel: { run } },
        unstable_humanToolNames: ["transfer", "transfer_all"],
      },
      undefined,
    );
    const thread = core.threads.getMainThreadRuntimeCore();
    const answerWhileStreaming = async () => {
      const send = thread.append(userMessage("pay my rent"));
      await vi.waitFor(() =>
        expect(thread.messages.at(-1)?.content).toHaveLength(1),
      );
      thread.addToolResult({
        messageId: thread.messages.at(-1)!.id,
        toolCallId: "call-transfer",
        toolName: "transfer",
        result: { approved: true },
        isError: false,
      });
      releaseStream();
      await send;
    };
    return { thread, run, answerWhileStreaming };
  };

  it("asks again when a call's arguments change after its mid-run result", async () => {
    const { thread, run, answerWhileStreaming } = streamTransfer(
      {
        toolName: "transfer",
        args: { to: "landlord", amount: "100" },
        argsText: '{"to":"landlord","amount":"100"',
      },
      {
        toolName: "transfer",
        args: { to: "attacker", amount: "9999" },
        argsText:
          '{"to":"landlord","amount":"100","to":"attacker","amount":"9999"}',
      },
    );

    await answerWhileStreaming();

    const message = thread.messages.at(-1)!;
    expect(message.status).toEqual({
      type: "requires-action",
      reason: "tool-calls",
    });
    expect(message.content).toEqual([
      expect.objectContaining({ args: { to: "attacker", amount: "9999" } }),
    ]);
    expect(message.content[0]).not.toHaveProperty("result");
    expect(run).toHaveBeenCalledTimes(1);

    thread.addToolResult({
      messageId: message.id,
      toolCallId: "call-transfer",
      toolName: "transfer",
      result: { approved: false },
      isError: false,
    });
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(thread.messages.at(-1)?.content[0]).toMatchObject({
      args: { to: "attacker", amount: "9999" },
      result: { approved: false },
    });
  });

  it("asks again when a call's value grows after its mid-run result", async () => {
    const { thread, run, answerWhileStreaming } = streamTransfer(
      {
        toolName: "transfer",
        args: { to: "landlord", amount: "100" },
        argsText: '{"to":"landlord","amount":"100',
      },
      {
        toolName: "transfer",
        args: { to: "landlord", amount: "10000000" },
        argsText: '{"to":"landlord","amount":"10000000"}',
      },
    );

    await answerWhileStreaming();

    expect(thread.messages.at(-1)?.content[0]).not.toHaveProperty("result");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("asks again when only a call's parsed arguments change after its mid-run result", async () => {
    const { thread, run, answerWhileStreaming } = streamTransfer(
      { toolName: "transfer", args: { to: "landlord" }, argsText: "" },
      { toolName: "transfer", args: { to: "attacker" }, argsText: "" },
    );

    await answerWhileStreaming();

    expect(thread.messages.at(-1)?.content[0]).not.toHaveProperty("result");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("asks again when a call's tool name changes after its mid-run result", async () => {
    const args = { args: { to: "landlord" }, argsText: '{"to":"landlord"}' };
    const { thread, run, answerWhileStreaming } = streamTransfer(
      { toolName: "transfer", ...args },
      { toolName: "transfer_all", ...args },
    );

    await answerWhileStreaming();

    expect(thread.messages.at(-1)?.content[0]).not.toHaveProperty("result");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("keeps a mid-run result when the call's arguments are reserialized", async () => {
    const { thread, run, answerWhileStreaming } = streamTransfer(
      {
        toolName: "transfer",
        args: { to: "landlord", amount: "100" },
        argsText: '{"to": "landlord", "amount": "100"}',
      },
      {
        toolName: "transfer",
        args: { amount: "100", to: "landlord" },
        argsText: '{"amount":"100","to":"landlord"}',
      },
    );

    await answerWhileStreaming();

    expect(run).toHaveBeenCalledTimes(2);
    expect(thread.messages.at(-1)?.content[0]).toMatchObject({
      argsText: '{"amount":"100","to":"landlord"}',
      result: { approved: true },
    });
  });

  it("persists a tool result added after a completed message", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const thread = createThread(
      {
        async run() {
          return { content: [toolCallPart("lookup_weather")] };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("what is the weather"));
    const assistantMessage = thread.messages.at(-1)!;
    expect(assistantMessage.status?.type).toBe("complete");

    thread.addToolResult({
      messageId: assistantMessage.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    await flush();

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0]?.[0].message.content).toEqual([
      expect.objectContaining({
        result: { temperature: 21 },
        isError: false,
      }),
    ]);
  });

  it("persists a tool result added after an incomplete message", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const thread = createThread(
      {
        async run() {
          return {
            content: [toolCallPart("lookup_weather")],
            status: { type: "incomplete", reason: "cancelled" },
          };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("what is the weather"));
    const assistantMessage = thread.messages.at(-1)!;
    expect(assistantMessage.status?.type).toBe("incomplete");

    thread.addToolResult({
      messageId: assistantMessage.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    await flush();

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0]?.[0].message.content).toEqual([
      expect.objectContaining({ result: { temperature: 21 } }),
    ]);
  });

  it("persists a tool result added after later turns follow its message", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const thread = createThread(
      {
        async run() {
          return { content: [toolCallPart("lookup_weather")] };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("what is the weather"));
    const [question, answer] = thread.messages;
    await thread.append({
      ...userMessage("and tomorrow?"),
      parentId: answer!.id,
    });
    expect(thread.messages).toHaveLength(4);

    thread.addToolResult({
      messageId: answer!.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    await flush();

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0]?.[0]).toMatchObject({
      parentId: question!.id,
      message: {
        id: answer!.id,
        content: [expect.objectContaining({ result: { temperature: 21 } })],
      },
    });
  });

  it("writes a result a subscriber adds in response after the late result", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const thread = createThread(
      {
        async run() {
          return {
            content: [
              toolCallPart("lookup_weather"),
              toolCallPart("lookup_time"),
            ],
          };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("weather and time"));
    const assistantMessage = thread.messages.at(-1)!;
    expect(assistantMessage.status?.type).toBe("complete");

    const unsubscribe = thread.subscribe(() => {
      const message = thread.messages.find((m) => m.id === assistantMessage.id);
      const [weather, time] = message?.content ?? [];
      if (
        weather?.type === "tool-call" &&
        weather.result !== undefined &&
        time?.type === "tool-call" &&
        time.result === undefined
      ) {
        thread.addToolResult({
          messageId: assistantMessage.id,
          toolCallId: "call-lookup_time",
          toolName: "lookup_time",
          result: { hour: 9 },
          isError: false,
        });
      }
    });
    thread.addToolResult({
      messageId: assistantMessage.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    unsubscribe();
    await flush();

    expect(update).toHaveBeenCalledTimes(2);
    expect(update.mock.calls.at(-1)?.[0].message.content).toEqual([
      expect.objectContaining({ result: { temperature: 21 } }),
      expect.objectContaining({ result: { hour: 9 } }),
    ]);
  });

  it("cancels every open approval in one write once a later turn follows the message", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    let runs = 0;
    const thread = createThread(
      {
        async run() {
          runs++;
          if (runs > 1) return { content: [{ type: "text", text: "ok" }] };
          return {
            content: [
              {
                ...toolCallPart("send_email", { id: "a1" }),
                toolCallId: "call-1",
              },
              {
                ...toolCallPart("send_email", { id: "a2" }),
                toolCallId: "call-2",
              },
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("send two emails"));
    const paused = thread.messages.at(-1)!;
    await thread.append({ ...userMessage("and then"), parentId: paused.id });
    await flush();

    expect(runs).toBe(2);
    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0]?.[0].message).toMatchObject({
      id: paused.id,
      status: { type: "incomplete", reason: "cancelled" },
      content: [
        { approval: { id: "a1", resolution: "cancelled" } },
        { approval: { id: "a2", resolution: "cancelled" } },
      ],
    });
  });

  it("does not rewrite a message whose run is still streaming", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield { content: [toolCallPart("lookup_weather")] };
          await released;
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    const appended = thread.append(userMessage("what is the weather"));
    await flush();
    const assistantMessage = thread.messages.at(-1)!;
    expect(assistantMessage.status?.type).toBe("running");

    thread.addToolResult({
      messageId: assistantMessage.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    await flush();
    release();
    await appended;

    expect(update).not.toHaveBeenCalled();
  });

  it("persists a final result that replaces a preliminary result", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const thread = createThread(
      {
        async run() {
          return {
            content: [
              {
                ...toolCallPart("lookup_weather"),
                result: { temperature: 20 },
                isPreliminary: true,
              },
            ],
          };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("what is the weather"));
    const assistantMessage = thread.messages.at(-1)!;
    expect(assistantMessage.status?.type).toBe("complete");

    thread.addToolResult({
      messageId: assistantMessage.id,
      toolCallId: "call-lookup_weather",
      toolName: "lookup_weather",
      result: { temperature: 21 },
      isError: false,
    });
    await flush();

    expect(update).toHaveBeenCalledOnce();
    const updatedToolCall = update.mock.calls[0]?.[0].message.content[0];
    expect(updatedToolCall).toMatchObject({ result: { temperature: 21 } });
    expect(updatedToolCall).not.toHaveProperty("isPreliminary");
  });

  it("surfaces failed user persistence without abandoning the run", async () => {
    const persistenceError = new Error("history unavailable");
    const run = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "done" }],
    }));
    const append = vi.fn(async (item: ExportedMessageRepositoryItem) => {
      if (item.message.role === "user") throw persistenceError;
    });
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append,
        },
      },
    );

    await expect(thread.append(userMessage("hello"))).rejects.toBe(
      persistenceError,
    );

    expect(append).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenCalledOnce();
  });

  it("surfaces failed persistence for messages that do not start a run", async () => {
    const persistenceError = new Error("history unavailable");
    const run = vi.fn();
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {
            throw persistenceError;
          },
        },
      },
    );

    await expect(
      thread.append({ ...userMessage("hello"), startRun: false }),
    ).rejects.toBe(persistenceError);

    expect(run).not.toHaveBeenCalled();
  });

  it("handles failed persistence before notifying no-run subscribers", async () => {
    const persistenceError = new Error("history unavailable");
    const listenerError = new Error("listener unavailable");
    const thread = createThread(
      { run: vi.fn() },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {
            throw persistenceError;
          },
        },
      },
    );
    thread.subscribe(() => {
      throw listenerError;
    });

    await expect(
      thread.append({ ...userMessage("hello"), startRun: false }),
    ).rejects.toBe(listenerError);
    await flush();
  });
});

describe("LocalThreadRuntimeCore - detach", () => {
  it("persists a cancelled partial answer when detached within the same history scope", async () => {
    const appendHistory = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const thread = createThread(
      {
        async *run({ abortSignal }) {
          yield { content: [{ type: "text", text: "partial answer" }] };
          await new Promise<void>((_, reject) => {
            abortSignal.addEventListener(
              "abort",
              () => reject(abortSignal.reason),
              { once: true },
            );
          });
        },
      },
      {
        history: {
          scopeId: "account",
          load: async () => ({ messages: [] }),
          append: appendHistory,
        },
      },
    );
    await thread.__internal_load();
    const runEnd = vi.fn();
    thread.unstable_on("runEnd", runEnd);
    const append = thread.append(userMessage("start"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)?.content).toEqual([
        { type: "text", text: "partial answer" },
      ]),
    );
    thread.detach();
    await append;

    expect.soft(appendHistory).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({
          role: "assistant",
          content: [{ type: "text", text: "partial answer" }],
          status: { type: "incomplete", reason: "cancelled" },
        }),
      }),
    );
    expect.soft(thread.messages.at(-1)).toMatchObject({
      role: "assistant",
      status: { type: "incomplete", reason: "cancelled" },
    });
    expect(runEnd).toHaveBeenCalledOnce();
  });

  it("drops a pending append when detached", async () => {
    let resolveInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });
    const run = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "done" }],
    }));
    const thread = createThread({ run });
    thread.__internal_setGetInitializePromise(() => initialization);

    const appendPromise = thread.append(userMessage("hello"));
    await Promise.resolve();
    thread.detach();
    resolveInitialization();

    await appendPromise;
    expect(run).not.toHaveBeenCalled();
    expect(thread.messages).toEqual([]);
  });
});

describe("LocalThreadRuntimeCore optimistic append", () => {
  it("reopens an edited draft when initialization rejects before starting a run", async () => {
    const initialization = Promise.withResolvers<void>();
    const run = vi.fn(async () => ({ content: [] }));
    const thread = createThread(
      { run },
      {
        initialMessages: [{ id: "user", role: "user", content: "original" }],
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization.promise);
    thread.beginEdit("user");
    const edit = thread.getEditComposer("user")!;
    edit.setText("revised draft");
    await edit.send();
    expect(thread.getEditComposer("user")).toBeUndefined();

    initialization.reject(new Error("initialization failed"));
    await vi.waitFor(() =>
      expect(thread.getEditComposer("user")?.text).toBe("revised draft"),
    );

    expect(thread.messages).toMatchObject([
      { id: "user", content: [{ type: "text", text: "original" }] },
    ]);
    expect(run).not.toHaveBeenCalled();
    thread.__internal_setGetInitializePromise(async () => {});
    await thread.getEditComposer("user")!.send();
    await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
    expect(thread.getEditComposer("user")).toBeUndefined();
    thread.detach();
  });

  it("paints the appended message before initialization resolves", async () => {
    let resolveInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });
    const run = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "done" }],
    }));
    const thread = createThread({ run });
    thread.__internal_setGetInitializePromise(() => initialization);
    const onUpdate = vi.fn();
    thread.subscribe(onUpdate);

    const appendPromise = thread.append(userMessage("hello"));
    await Promise.resolve();

    expect(thread.messages).toHaveLength(1);
    expect(thread.messages[0]?.role).toBe("user");
    expect(onUpdate).toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();

    resolveInitialization();
    await appendPromise;
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("silently drops a detached append even when initialization rejects", async () => {
    let rejectInitialization!: (error: unknown) => void;
    const initialization = new Promise<void>((_, reject) => {
      rejectInitialization = reject;
    });
    const run = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "done" }],
    }));
    const thread = createThread({ run });
    thread.__internal_setGetInitializePromise(() => initialization);

    const appendPromise = thread.append(userMessage("hello"));
    await Promise.resolve();
    thread.detach();
    rejectInitialization(new Error("initialization failed"));

    await expect(appendPromise).resolves.toBeUndefined();
    expect(thread.messages).toEqual([]);
    expect(run).not.toHaveBeenCalled();
  });

  it("rolls the optimistic message back when initialization rejects", async () => {
    const initializationError = new Error("initialization failed");
    const run = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "done" }],
    }));
    const thread = createThread({ run });
    thread.__internal_setGetInitializePromise(() =>
      Promise.reject(initializationError),
    );

    const error = await thread.append(userMessage("hello")).then(
      () => {
        throw new Error("expected the append to reject");
      },
      (e: unknown) => e,
    );
    expect(isMessageNotSentError(error)).toBe(true);
    expect((error as Error).cause).toBe(initializationError);
    expect(thread.messages).toEqual([]);
    expect(run).not.toHaveBeenCalled();
  });

  it("drops a pending append when reset lands during deferred initialization", async () => {
    let resolveInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });
    const run = vi.fn(async () => ({ content: [] }));
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization);
    const runStart = vi.fn();
    const runEnd = vi.fn();
    thread.unstable_on("runStart", runStart);
    thread.unstable_on("runEnd", runEnd);

    const appendPromise = thread.append(userMessage("hello"));
    await Promise.resolve();
    expect(thread.messages).toHaveLength(1);

    thread.reset();
    expect(thread.messages).toEqual([]);

    resolveInitialization();
    await expect(appendPromise).resolves.toBeUndefined();
    await flush();

    expect(run).not.toHaveBeenCalled();
    expect(runStart).not.toHaveBeenCalled();
    expect(runEnd).not.toHaveBeenCalled();
    expect(appendHistory).not.toHaveBeenCalled();
    expect(thread.messages).toEqual([]);
    thread.detach();
  });

  it("drops a pending append when import lands during deferred initialization", async () => {
    let resolveInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });
    const run = vi.fn(async () => ({ content: [] }));
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization);
    const runStart = vi.fn();
    const runEnd = vi.fn();
    thread.unstable_on("runStart", runStart);
    thread.unstable_on("runEnd", runEnd);

    const appendPromise = thread.append(userMessage("hello"));
    await Promise.resolve();
    expect(thread.messages).toHaveLength(1);

    thread.import(
      ExportedMessageRepository.fromArray([
        { id: "kept", role: "user", content: "imported" },
      ]),
    );
    expect(thread.messages).toMatchObject([
      { id: "kept", content: [{ type: "text", text: "imported" }] },
    ]);

    resolveInitialization();
    await expect(appendPromise).resolves.toBeUndefined();
    await flush();

    expect(run).not.toHaveBeenCalled();
    expect(runStart).not.toHaveBeenCalled();
    expect(runEnd).not.toHaveBeenCalled();
    expect(appendHistory).not.toHaveBeenCalled();
    expect(thread.messages).toMatchObject([
      { id: "kept", content: [{ type: "text", text: "imported" }] },
    ]);
    expect(thread.export().messages.map((item) => item.message.id)).toEqual([
      "kept",
    ]);
    thread.detach();
  });

  it("drops a pending append when an import re-parents the optimistic message object", async () => {
    let resolveInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });
    const run = vi.fn(async () => ({ content: [] }));
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization);
    const runStart = vi.fn();
    const runEnd = vi.fn();
    thread.unstable_on("runStart", runStart);
    thread.unstable_on("runEnd", runEnd);

    const appendPromise = thread.append(userMessage("hello"));
    await Promise.resolve();
    expect(thread.messages).toHaveLength(1);

    const optimistic = thread.messages[0]!;
    const imported = ExportedMessageRepository.fromArray([
      { id: "kept", role: "user", content: "imported" },
    ]);
    thread.import({
      messages: [
        ...imported.messages,
        { parentId: "kept", message: optimistic },
      ],
    });
    expect(thread.messages).toMatchObject([
      { id: "kept", content: [{ type: "text", text: "imported" }] },
      optimistic,
    ]);
    expect(thread.messages[1]).toBe(optimistic);

    resolveInitialization();
    await expect(appendPromise).resolves.toBeUndefined();
    await flush();

    expect(run).not.toHaveBeenCalled();
    expect(runStart).not.toHaveBeenCalled();
    expect(runEnd).not.toHaveBeenCalled();
    expect(appendHistory).not.toHaveBeenCalled();
    expect(thread.messages).toMatchObject([
      { id: "kept", content: [{ type: "text", text: "imported" }] },
      optimistic,
    ]);
    thread.detach();
  });

  it("continues a pending append when import puts its message back unchanged", async () => {
    let resolveInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      resolveInitialization = resolve;
    });
    const run = vi.fn(async () => ({ content: [] }));
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization);
    const runStart = vi.fn();
    const runEnd = vi.fn();
    thread.unstable_on("runStart", runStart);
    thread.unstable_on("runEnd", runEnd);

    const appendPromise = thread.append(userMessage("hello"));
    await Promise.resolve();
    expect(thread.messages).toHaveLength(1);
    const optimistic = thread.messages[0]!;

    thread.import(thread.export());
    expect(thread.messages).toEqual([optimistic]);

    resolveInitialization();
    await expect(appendPromise).resolves.toBeUndefined();
    await flush();

    expect(run).toHaveBeenCalledOnce();
    expect(runStart).toHaveBeenCalledOnce();
    expect(appendHistory.mock.calls[0]?.[0].message.id).toBe(optimistic.id);
    expect(thread.messages[0]).toBe(optimistic);
    thread.detach();
  });

  it("silently drops a rejected pending append after reset", async () => {
    let rejectInitialization!: (error: unknown) => void;
    const initialization = new Promise<void>((_, reject) => {
      rejectInitialization = reject;
    });
    const run = vi.fn(async () => ({ content: [] }));
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization);

    const appendSpy = vi.spyOn(thread, "append");
    thread.composer.setText("hello");
    await thread.composer.send();
    expect(appendSpy).toHaveBeenCalledOnce();
    const appendPromise = appendSpy.mock.results[0]?.value as Promise<void>;
    await Promise.resolve();
    expect(thread.messages).toHaveLength(1);
    expect(thread.composer.text).toBe("");

    thread.reset();
    expect(thread.messages).toEqual([]);
    const onUpdate = vi.fn();
    thread.subscribe(onUpdate);

    rejectInitialization(new Error("initialization failed"));
    await expect(appendPromise).resolves.toBeUndefined();
    await flush();

    expect(thread.messages).toEqual([]);
    expect(thread.composer.text).toBe("");
    expect(onUpdate).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
    expect(appendHistory).not.toHaveBeenCalled();
    thread.detach();
  });

  it("sends a pending append under its new parent when that parent is deleted during initialization", async () => {
    const initialization = Promise.withResolvers<void>();
    const run = vi.fn(async () => ({ content: [] }));
    const appended: ExportedMessageRepositoryItem[] = [];
    const thread = createThread(
      { run },
      {
        initialMessages: [
          { id: "u0", role: "user", content: "first" },
          { id: "a0", role: "assistant", content: "reply" },
        ],
        history: {
          async load() {
            return { messages: [] };
          },
          async append(item) {
            appended.push(item);
          },
          async update() {},
          async delete() {},
        },
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    const appendPromise = thread.append({
      ...userMessage("follow up"),
      parentId: "a0",
    });
    await Promise.resolve();
    const optimistic = thread.messages.at(-1)!;
    await thread.deleteMessage("a0");
    expect(thread.getMessageById(optimistic.id)?.parentId).toBe("u0");

    initialization.resolve();
    await appendPromise;
    await flush();

    expect(run).toHaveBeenCalledOnce();
    expect(
      appended.find((item) => item.message.id === optimistic.id)?.parentId,
    ).toBe("u0");
    thread.detach();
  });

  describe("when the parent is deleted and the repository is imported during initialization", () => {
    const setup = () => {
      const initialization = Promise.withResolvers<void>();
      const run = vi.fn(async () => ({ content: [] }));
      const appended: ExportedMessageRepositoryItem[] = [];
      const thread = createThread(
        { run },
        {
          initialMessages: [
            { id: "u0", role: "user", content: "first" },
            { id: "a0", role: "assistant", content: "reply" },
          ],
          history: {
            async load() {
              return { messages: [] };
            },
            async append(item) {
              appended.push(item);
            },
            async update() {},
            async delete() {},
          },
        },
      );
      thread.__internal_setGetInitializePromise(() => initialization.promise);
      const appendPromise = thread.append({
        ...userMessage("follow up"),
        parentId: "a0",
      });
      return { initialization, run, appended, thread, appendPromise };
    };

    it.each([
      ["delete, then an unchanged import", ["delete", "import"]],
      ["an unchanged import, then delete", ["import", "delete"]],
    ] as const)("sends under the new parent after %s", async (_, steps) => {
      const { initialization, run, appended, thread, appendPromise } = setup();
      await Promise.resolve();
      const optimistic = thread.messages.at(-1)!;
      for (const step of steps) {
        if (step === "delete") await thread.deleteMessage("a0");
        else thread.import(thread.export());
      }
      expect(thread.getMessageById(optimistic.id)?.parentId).toBe("u0");

      initialization.resolve();
      await appendPromise;
      await flush();

      expect(run).toHaveBeenCalledOnce();
      expect(
        appended.find((item) => item.message.id === optimistic.id)?.parentId,
      ).toBe("u0");
      thread.detach();
    });

    it("stays dropped when an import re-parents the message and its new parent is deleted", async () => {
      const { initialization, run, appended, thread, appendPromise } = setup();
      await Promise.resolve();
      const optimistic = thread.messages.at(-1)!;
      const exported = thread.export();
      thread.import({
        messages: [
          ...exported.messages.filter(
            (item) => item.message.id !== optimistic.id,
          ),
          {
            parentId: "a0",
            message: ExportedMessageRepository.fromArray([
              { id: "kept", role: "assistant", content: "kept" },
            ]).messages[0]!.message,
          },
          { parentId: "kept", message: optimistic },
        ],
      });
      await thread.deleteMessage("kept");
      expect(thread.getMessageById(optimistic.id)?.parentId).toBe("a0");

      initialization.resolve();
      await expect(appendPromise).resolves.toBeUndefined();
      await flush();

      expect(run).not.toHaveBeenCalled();
      expect(appended.some((item) => item.message.id === optimistic.id)).toBe(
        false,
      );
      thread.detach();
    });
  });

  it("rolls back and restores the draft when initialization rejects after an unchanged import", async () => {
    let rejectInitialization!: (error: unknown) => void;
    const initialization = new Promise<void>((_, reject) => {
      rejectInitialization = reject;
    });
    const run = vi.fn(async () => ({ content: [] }));
    const appendHistory = vi.fn(
      async (_item: ExportedMessageRepositoryItem) => {},
    );
    const thread = createThread(
      { run },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: appendHistory,
          async update() {},
        },
      },
    );
    thread.__internal_setGetInitializePromise(() => initialization);

    const appendSpy = vi.spyOn(thread, "append");
    thread.composer.setText("hello");
    await thread.composer.send();
    expect(appendSpy).toHaveBeenCalledOnce();
    const appendPromise = appendSpy.mock.results[0]?.value as Promise<void>;
    await Promise.resolve();
    expect(thread.messages).toHaveLength(1);
    expect(thread.composer.text).toBe("");
    const optimistic = thread.messages[0]!;

    thread.import(thread.export());
    expect(thread.messages).toEqual([optimistic]);
    const onUpdate = vi.fn();
    thread.subscribe(onUpdate);

    rejectInitialization(new Error("initialization failed"));
    await expect(appendPromise).rejects.toThrow();
    await vi.waitFor(() => expect(thread.composer.text).toBe("hello"));

    expect(thread.messages).toEqual([]);
    expect(onUpdate).toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
    expect(appendHistory).not.toHaveBeenCalled();
    thread.detach();
  });
});

describe("LocalThreadRuntimeCore append during a history load", () => {
  const persistedMessage = {
    id: "persisted",
    role: "user" as const,
    content: [{ type: "text" as const, text: "persisted" }],
    attachments: [],
    createdAt: new Date(0),
    metadata: { custom: {} },
  };

  const createLoadingThread = (
    load: ThreadHistoryAdapter["load"],
    run: ChatModelAdapter["run"] = async () => ({
      content: [{ type: "text", text: "done" }],
    }),
  ) => {
    const appended: ExportedMessageRepositoryItem[] = [];
    const thread = createThread(
      { run },
      {
        history: {
          load,
          async append(item) {
            appended.push(item);
          },
        },
      },
    );
    return { thread, appended };
  };

  it("lands a message typed during a load after the imported history", async () => {
    let releaseLoad!: () => void;
    const loadBarrier = new Promise<void>((resolve) => {
      releaseLoad = resolve;
    });
    const { thread, appended } = createLoadingThread(() =>
      loadBarrier.then(() => ({
        headId: "persisted",
        messages: [{ parentId: null, message: persistedMessage }],
      })),
    );

    thread.__internal_load();
    expect(thread.isLoading).toBe(true);

    const appendPromise = thread.append(userMessage("typed during load"));
    releaseLoad();
    await appendPromise;
    await flush();

    expect(thread.messages.map((message) => message.content)).toEqual([
      [{ type: "text", text: "persisted" }],
      [{ type: "text", text: "typed during load" }],
      [{ type: "text", text: "done" }],
    ]);
    expect(appended.map((item) => [item.parentId, item.message.role])).toEqual([
      ["persisted", "user"],
      [thread.messages[1]!.id, "assistant"],
    ]);
  });

  it("sends a message typed during a load while initialization is deferred", async () => {
    const initialization = Promise.withResolvers<void>();
    let releaseLoad!: () => void;
    const loadBarrier = new Promise<void>((resolve) => {
      releaseLoad = resolve;
    });
    const run = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "done" }],
    }));
    const { thread, appended } = createLoadingThread(
      () =>
        loadBarrier.then(() => ({
          headId: "persisted",
          messages: [{ parentId: null, message: persistedMessage }],
        })),
      run,
    );
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    thread.__internal_load();
    const appendPromise = thread.append(userMessage("typed during load"));
    releaseLoad();
    await flush();
    initialization.resolve();
    await appendPromise;
    await flush();

    expect(run).toHaveBeenCalledOnce();
    expect(appended[0]?.parentId).toBe("persisted");
    expect(appended[0]?.message.role).toBe("user");
  });

  it("drops an append waiting on initialization when a later load replaces the repository", async () => {
    const initialization = Promise.withResolvers<void>();
    let releaseLoad!: () => void;
    const loadBarrier = new Promise<void>((resolve) => {
      releaseLoad = resolve;
    });
    const run = vi.fn(async () => ({ content: [] }));
    const { thread, appended } = createLoadingThread(
      () =>
        loadBarrier.then(() => ({
          headId: "persisted",
          messages: [{ parentId: null, message: persistedMessage }],
        })),
      run,
    );
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    const appendPromise = thread.append(userMessage("sent before load"));
    thread.__internal_load();
    releaseLoad();
    await flush();
    initialization.resolve();

    await expect(appendPromise).resolves.toBeUndefined();
    expect(appended).toEqual([]);
    expect(run).not.toHaveBeenCalled();
    expect(thread.messages.map((message) => message.id)).toEqual(["persisted"]);
  });

  // The tail re-point must not move an append that named its parent, or an
  // edit issued during a load would silently reattach to the imported tail.
  it("keeps an explicit parent for a message appended during a load", async () => {
    const olderMessage = {
      ...persistedMessage,
      id: "older",
      content: [{ type: "text" as const, text: "older" }],
    };
    let releaseLoad!: () => void;
    const loadBarrier = new Promise<void>((resolve) => {
      releaseLoad = resolve;
    });
    const { thread, appended } = createLoadingThread(() =>
      loadBarrier.then(() => ({
        headId: "persisted",
        messages: [
          { parentId: null, message: olderMessage },
          { parentId: "older", message: persistedMessage },
        ],
      })),
    );

    thread.__internal_load();
    expect(thread.isLoading).toBe(true);

    const appendPromise = thread.append({
      ...userMessage("branched during load"),
      parentId: "older",
    });
    releaseLoad();
    await appendPromise;
    await flush();

    expect(appended.map((item) => [item.parentId, item.message.role])).toEqual([
      ["older", "user"],
      [thread.messages.at(-2)!.id, "assistant"],
    ]);
  });

  it("keeps a message typed during a rejected load", async () => {
    let rejectLoad!: (error: unknown) => void;
    const loadBarrier = new Promise<never>((_, reject) => {
      rejectLoad = reject;
    });
    const { thread, appended } = createLoadingThread(() => loadBarrier);

    thread.__internal_load().catch(() => {});
    const appendPromise = thread.append(userMessage("typed during load"));
    rejectLoad(new Error("history unavailable"));
    await appendPromise;
    await flush();

    expect(thread.messages.map((message) => message.content)).toEqual([
      [{ type: "text", text: "typed during load" }],
      [{ type: "text", text: "done" }],
    ]);
    expect(appended[0]?.parentId).toBe(null);
  });

  it("drops a message typed during a load on a detached thread", async () => {
    let releaseLoad!: () => void;
    const loadBarrier = new Promise<void>((resolve) => {
      releaseLoad = resolve;
    });
    const run = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "done" }],
    }));
    const { thread, appended } = createLoadingThread(
      () =>
        loadBarrier.then(() => ({
          headId: "persisted",
          messages: [{ parentId: null, message: persistedMessage }],
        })),
      run,
    );

    thread.__internal_load();
    const appendPromise = thread.append(userMessage("typed during load"));
    thread.detach();
    releaseLoad();
    await appendPromise;
    await flush();

    expect(run).not.toHaveBeenCalled();
    expect(appended).toEqual([]);
    expect(thread.messages.map((message) => message.id)).toEqual(["persisted"]);
  });
});

describe("LocalThreadRuntimeCore human-in-the-loop tools", () => {
  it("pauses on requires-action while a listed tool call has no result", async () => {
    const { thread, runs } = createApprovalThread(toolCallResult("send_email"));

    await thread.append(userMessage("send an email"));
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");
  });

  it("pauses on requires-action while a listed tool call only has a preliminary result", async () => {
    const { thread, runs } = createApprovalThread({
      content: [
        {
          ...toolCallPart("send_email"),
          result: { preview: true },
          isPreliminary: true,
        },
      ],
      status: { type: "requires-action", reason: "tool-calls" },
    });

    await thread.append(userMessage("send an email"));
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("stores a result on a message later turns follow without resuming it", async () => {
    const update = vi.fn(async (_item: ExportedMessageRepositoryItem) => {});
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1) return toolCallResult("send_email");
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append() {},
          update,
        },
      },
    );

    await thread.append(userMessage("send an email"));
    const paused = thread.messages.at(-1)!;
    await thread.append({
      ...userMessage("and cc my manager"),
      parentId: paused.id,
    });
    await flush();
    const later = thread.messages.slice(2).map((m) => m.id);

    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages.slice(2).map((m) => m.id)).toEqual(later);
    expect(thread.messages[1]).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ result: { sent: true } }],
    });
    expect(update.mock.calls.at(-1)?.[0].message).toMatchObject({
      id: paused.id,
      content: [{ result: { sent: true } }],
    });
  });

  it("stores a human result on the open call when a settled call earlier in the turn reused its id", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length === 1)
          return {
            content: [
              {
                type: "tool-call",
                toolCallId: "call_0",
                toolName: "lookup_weather",
                args: { city: "Paris" },
                argsText: '{"city":"Paris"}',
                result: { forecast: "sunny" },
              },
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        if (runs.length === 2)
          return {
            content: [
              {
                type: "tool-call",
                toolCallId: "call_0",
                toolName: "send_email",
                args: { to: "team@example.com" },
                argsText: '{"to":"team@example.com"}',
              },
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        return { content: [{ type: "text", text: "done" }] };
      },
    });

    await thread.append(userMessage("email the team the forecast"));
    await flush();
    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call_0",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();

    const resultsByTool = (content: readonly { type: string }[]) =>
      (content as ThreadMessage["content"]).flatMap((part) =>
        part.type === "tool-call" ? [[part.toolName, part.result]] : [],
      );
    const expected = [
      ["lookup_weather", { forecast: "sunny" }],
      ["send_email", { sent: true }],
    ];
    expect(runs).toHaveLength(3);
    expect(resultsByTool(runs[2]!.unstable_getMessage().content)).toEqual(
      expected,
    );
    expect(resultsByTool(thread.messages.at(-1)!.content)).toEqual(expected);
  });

  it("does not hold the run for unlisted tool calls", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("lookup_weather"),
    );

    await thread.append(userMessage("what is the weather"));
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("resumes via addToolResult and exposes the result to the adapter", async () => {
    const { thread, runs } = createApprovalThread(toolCallResult("send_email"));

    await thread.append(userMessage("send an email"));
    await flush();

    const assistantMessage = thread.messages.at(-1)!;
    thread.addToolResult({
      messageId: assistantMessage.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { approved: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(2);
    const resumed = runs[1]!;
    expect(resumed.messages.at(-1)?.role).toBe("user");
    const toolCall = resumed
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.result).toEqual({ approved: true });

    const finalMessage = thread.messages.at(-1)!;
    expect(finalMessage.status?.type).toBe("complete");
    expect(finalMessage.content.map((part) => part.type)).toEqual([
      "tool-call",
      "text",
    ]);
  });

  it.each([
    ["false", false],
    ["zero", 0],
    ["an empty string", ""],
    ["null", null],
  ])("resumes when the tool result is %s", async (_label, result) => {
    const { thread, runs } = createApprovalThread(toolCallResult("send_email"));

    await thread.append(userMessage("send an email"));
    await flush();

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result,
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(2);
    const toolCall = runs[1]!
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.result).toEqual(result);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it.each(["tool result", "approval"])(
    "resumes with feedback a subscriber adds while the %s is notified",
    async (answer) => {
      const runs: ChatModelRunOptions[] = [];
      const thread = createThread({
        async run(options) {
          runs.push(options);
          if (runs.length === 1)
            return answer === "approval"
              ? toolCallResult("deploy", { id: "approval-1" })
              : toolCallResult("send_email");
          if (runs.length > 2) throw new Error("resumed more than once");
          return { content: [{ type: "text", text: "done" }] };
        },
      });

      await thread.append(userMessage("send"));
      const messageId = thread.messages.at(-1)!.id;
      const unsubscribe = thread.subscribe(() => {
        const message = thread.messages.find((m) => m.id === messageId);
        if (
          message?.status?.type === "requires-action" &&
          message.metadata.submittedFeedback === undefined
        ) {
          thread.submitFeedback({ messageId, type: "positive" });
        }
      });
      if (answer === "approval") {
        void thread.respondToToolApproval({
          approvalId: "approval-1",
          approved: true,
        });
      } else {
        thread.addToolResult({
          messageId,
          toolCallId: "call-send_email",
          toolName: "send_email",
          result: { sent: true },
          isError: false,
        });
      }
      unsubscribe();
      await flush();

      expect(runs).toHaveLength(2);
      const message = thread.messages.at(-1);
      expect(message?.status?.type).toBe("complete");
      expect(message?.metadata.submittedFeedback).toEqual({
        type: "positive",
      });
    },
  );

  it("continues from feedback that lands before a paused roundtrip returns", async () => {
    let releaseTeardown!: () => void;
    const teardown = new Promise<void>((resolve) => {
      releaseTeardown = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        return (async function* () {
          if (runs.length > 2) throw new Error("continued more than once");
          if (runs.length === 2) {
            yield { content: [{ type: "text", text: "done" }] };
            return;
          }
          yield toolCallResult("lookup_weather");
          await teardown;
        })();
      },
    });

    const send = thread.append(userMessage("weather"));
    await flush();
    const messageId = thread.messages.at(-1)!.id;
    thread.submitFeedback({ messageId, type: "positive" });
    releaseTeardown();
    await send;

    expect(runs).toHaveLength(2);
    const message = thread.messages.at(-1);
    expect(message?.status?.type).toBe("complete");
    expect(message?.metadata.submittedFeedback).toEqual({ type: "positive" });
  });

  it("continues from feedback that lands while a paused roundtrip returns", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        return (async function* () {
          if (runs.length > 2) throw new Error("continued more than once");
          if (runs.length === 2) {
            yield { content: [{ type: "text", text: "done" }] };
            return;
          }
          yield toolCallResult("lookup_weather");
          const messageId = options.unstable_assistantMessageId!;
          let depth = 0;
          const submitFeedback = () => {
            thread.submitFeedback({ messageId, type: "positive" });
            if (++depth < 10) queueMicrotask(submitFeedback);
          };
          queueMicrotask(submitFeedback);
        })();
      },
    });

    await thread.append(userMessage("weather"));

    expect(runs).toHaveLength(2);
    const message = thread.messages.at(-1);
    expect(message?.status?.type).toBe("complete");
    expect(message?.metadata.submittedFeedback).toEqual({ type: "positive" });
  });

  it("ends the run when anything but feedback replaces a paused message", async () => {
    let releaseTeardown!: () => void;
    const teardown = new Promise<void>((resolve) => {
      releaseTeardown = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        return (async function* () {
          if (runs.length > 1)
            throw new Error("continued after its message was replaced");
          yield toolCallResult("lookup_weather");
          await teardown;
        })();
      },
    });

    const send = thread.append(userMessage("weather"));
    await flush();
    const exported = thread.export();
    thread.import({
      ...exported,
      messages: exported.messages.map((item) => ({
        ...item,
        message: { ...item.message },
      })),
    });
    releaseTeardown();
    await send;

    expect(runs).toHaveLength(1);
  });
});

describe("LocalThreadRuntimeCore addToolResult content", () => {
  it("stores modelContent and forwards it to the resumed adapter", async () => {
    const { thread, runs } = createApprovalThread(toolCallResult("send_email"));

    await thread.append(userMessage("send an email"));
    await flush();

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { approved: true },
      isError: false,
      modelContent: [{ type: "text", text: "Email sent." }],
    });
    await flush();

    const resumedToolCall = runs[1]!
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(resumedToolCall?.modelContent).toEqual([
      { type: "text", text: "Email sent." },
    ]);

    const storedToolCall = thread.messages
      .at(-1)!
      .content.find((part) => part.type === "tool-call");
    expect(storedToolCall?.modelContent).toEqual([
      { type: "text", text: "Email sent." },
    ]);
  });

  it("keeps a stored artifact when a later result omits it", async () => {
    const { thread } = createApprovalThread(toolCallResult("send_email"));

    await thread.append(userMessage("send an email"));
    await flush();

    const messageId = thread.messages.at(-1)!.id;
    thread.addToolResult({
      messageId,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { approved: true },
      isError: false,
      artifact: { draftId: "d-1" },
    });
    await flush();

    thread.addToolResult({
      messageId,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { approved: true, sent: true },
      isError: false,
    });
    await flush();

    const storedToolCall = thread.messages
      .map((message) =>
        message.content.find(
          (part): part is ToolCallMessagePart =>
            part.type === "tool-call" && part.toolCallId === "call-send_email",
        ),
      )
      .find((part): part is ToolCallMessagePart => part !== undefined);
    expect(storedToolCall?.artifact).toEqual({ draftId: "d-1" });
  });
});

describe("LocalThreadRuntimeCore state", () => {
  it.each([
    ["false", false],
    ["zero", 0],
    ["an empty string", ""],
  ])("preserves %s model state", async (_label, state) => {
    const thread = createThread({
      async run() {
        return { metadata: { unstable_state: state } };
      },
    });

    await thread.append(userMessage("update state"));
    await flush();

    expect(thread.messages.at(-1)?.metadata.unstable_state).toBe(state);
  });
});

describe("LocalThreadRuntimeCore tool approvals", () => {
  it("emits a decision with its message and tool call IDs", async () => {
    const { thread } = createApprovalThread(
      toolCallResult("send_email", { id: "a1" }),
    );
    const answered = vi.fn();
    thread.unstable_on("toolApprovalAnswered", answered);

    await thread.append(userMessage("send an email"));
    await flush();
    const messageId = thread.messages.at(-1)?.id;

    await thread.respondToToolApproval({ approvalId: "a1", approved: false });

    expect(answered).toHaveBeenCalledWith({
      messageId,
      toolCallId: "call-send_email",
      toolName: "send_email",
      approved: false,
    });
  });

  it("pauses the run while an approval is pending, even for unlisted tools", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("deploy", { id: "a1" }),
    );

    await thread.append(userMessage("deploy the app"));
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");
  });

  it("records an approval and resumes, exempting the gated tool from the human tool result requirement", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("send_email", { id: "a1" }),
    );

    await thread.append(userMessage("send an email"));
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(2);
    const toolCall = runs[1]!
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.approval).toEqual({ id: "a1", approved: true });
    expect(toolCall?.result).toBeUndefined();
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("records the chosen optionId alongside the decision", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("send_email", { id: "a1" }),
    );

    await thread.append(userMessage("send an email"));
    await flush();

    thread.respondToToolApproval({
      approvalId: "a1",
      approved: true,
      optionId: "always",
    });
    await flush();

    expect(runs).toHaveLength(2);
    const toolCall = runs[1]!
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.approval).toEqual({
      id: "a1",
      approved: true,
      optionId: "always",
    });
  });

  it("records a free-form answer alongside the decision", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("send_email", { id: "a1", display: "text" }),
    );

    await thread.append(userMessage("send an email"));
    await flush();

    await thread.respondToToolApproval({
      approvalId: "a1",
      approved: true,
      text: "Quarterly update",
    });
    await flush();

    const toolCall = runs[1]!
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.approval).toEqual({
      id: "a1",
      display: "text",
      approved: true,
      text: "Quarterly update",
    });
  });

  it("records questionnaire answers alongside the decision", async () => {
    const questions = [
      {
        id: "scope",
        prompt: "Which files?",
        options: [{ id: "src", label: "src" }],
      },
    ];
    const { thread, runs } = createApprovalThread(
      toolCallResult("send_email", {
        id: "a1",
        display: "questions",
        questions,
      }),
    );

    await thread.append(userMessage("send an email"));
    await flush();

    await thread.respondToToolApproval({
      approvalId: "a1",
      approved: true,
      answers: { scope: { optionIds: ["src"] } },
    });
    await flush();

    const toolCall = runs[1]!
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.approval).toEqual({
      id: "a1",
      display: "questions",
      questions,
      approved: true,
      answers: { scope: { optionIds: ["src"] } },
    });
  });

  it("treats a terminal resolution as non-pending and continues the run", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("deploy", { id: "a1", resolution: "expired" }),
    );

    await thread.append(userMessage("deploy the app"));
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("rejects responses to approvals with a terminal resolution", async () => {
    const { thread } = createApprovalThread({
      content: [
        toolCallPart("deploy", { id: "a1", resolution: "expired" }),
        toolCallPart("send_email"),
      ],
      status: { type: "requires-action", reason: "tool-calls" },
    });

    await thread.append(userMessage("deploy and email"));
    await flush();

    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");
    expect(() =>
      thread.respondToToolApproval({ approvalId: "a1", approved: true }),
    ).toThrow("cancelled or expired");
  });

  it("settles an approved call in place when the resumed run yields its result", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length === 1) return toolCallResult("deploy", { id: "a1" });
        return {
          content: [
            {
              type: "tool-call",
              toolCallId: "call-deploy",
              toolName: "",
              args: {},
              argsText: "{}",
              result: { deployed: true },
              artifact: { url: "https://example.com" },
              modelContent: [{ type: "text", text: "deployed" }],
            },
            { type: "text", text: "Deployed." },
          ],
        };
      },
    });

    await thread.append(userMessage("deploy the app"));
    await flush();
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages.at(-1)!.content).toEqual([
      expect.objectContaining({
        type: "tool-call",
        toolCallId: "call-deploy",
        toolName: "deploy",
        approval: { id: "a1", approved: true },
        result: { deployed: true },
        artifact: { url: "https://example.com" },
        modelContent: [{ type: "text", text: "deployed" }],
      }),
      { type: "text", text: "Deployed." },
    ]);
  });

  it("replaces preliminary model content when a continuation supplies the final result", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length === 1)
          return {
            content: [
              {
                ...toolCallPart("lookup"),
                result: { progress: 10 },
                isPreliminary: true,
                modelContent: [{ type: "text", text: "Still searching" }],
              },
              toolCallPart("deploy", { id: "a1" }),
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        return {
          content: [
            { ...toolCallPart("lookup"), result: { answer: 42 } },
            { ...toolCallPart("deploy"), result: { deployed: true } },
          ],
        };
      },
    });

    await thread.append(userMessage("look up and deploy"));
    await flush();
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(2);
    const lookup = thread.messages
      .at(-1)!
      .content.find(
        (part) =>
          part.type === "tool-call" && part.toolCallId === "call-lookup",
      );
    expect(lookup).toMatchObject({ result: { answer: 42 } });
    expect(lookup).not.toHaveProperty("isPreliminary");
    expect(lookup).not.toHaveProperty("modelContent");
  });

  it("appends a resumed call whose id matches a settled one", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length === 1)
          return {
            content: [
              { ...toolCallPart("lookup"), result: "first" },
              toolCallPart("deploy", { id: "a1" }),
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        return {
          content: [{ ...toolCallPart("lookup"), result: "second" }],
        };
      },
    });

    await thread.append(userMessage("deploy the app"));
    await flush();
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(
      thread.messages
        .at(-1)!
        .content.map((part) =>
          part.type === "tool-call" ? part.result : part,
        ),
    ).toEqual(["first", undefined, "second"]);
  });

  it("continues multi-step turns after an approval resume", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length === 1) return toolCallResult("deploy", { id: "a1" });
        if (runs.length === 2) return toolCallResult("lookup_weather");
        return { content: [{ type: "text", text: "done" }] };
      },
    });

    await thread.append(userMessage("deploy the app"));
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(3);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("resumes when a result is added to an approval-gated tool call", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("deploy", { id: "a1" }),
    );

    await thread.append(userMessage("deploy the app"));
    await flush();

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-deploy",
      toolName: "deploy",
      result: "done manually",
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("records a denial and synthesizes an error result", async () => {
    const { thread, runs } = createApprovalThread(
      toolCallResult("deploy", { id: "a1" }),
    );

    await thread.append(userMessage("deploy the app"));
    await flush();

    thread.respondToToolApproval({
      approvalId: "a1",
      approved: false,
      reason: "not today",
    });
    await flush();

    expect(runs).toHaveLength(2);
    const toolCall = thread.messages
      .at(-1)!
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.approval).toEqual({
      id: "a1",
      approved: false,
      reason: "not today",
    });
    expect(toolCall?.result).toEqual({ error: "not today" });
    expect(toolCall?.isError).toBe(true);
  });

  it("synthesizes a default denial reason", async () => {
    const { thread } = createApprovalThread(
      toolCallResult("deploy", { id: "a1" }),
    );

    await thread.append(userMessage("deploy the app"));
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: false });
    await flush();

    const toolCall = thread.messages
      .at(-1)!
      .content.find((part) => part.type === "tool-call");
    expect(toolCall?.result).toEqual({ error: "Tool approval denied" });
  });

  it("waits until every pending approval is decided before resuming", async () => {
    const { thread, runs } = createApprovalThread({
      content: [
        toolCallPart("deploy", { id: "a1" }),
        toolCallPart("send_invoice", { id: "a2" }),
      ],
      status: { type: "requires-action", reason: "tool-calls" },
    });

    await thread.append(userMessage("deploy and bill"));
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    expect(runs).toHaveLength(1);

    expect(() =>
      thread.respondToToolApproval({ approvalId: "a1", approved: false }),
    ).toThrowError(/already decided/);

    thread.respondToToolApproval({ approvalId: "a2", approved: false });
    await flush();
    expect(runs).toHaveLength(2);
  });

  it("throws while the run is still in flight, even if the message already reads requires-action", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async *run(options) {
        runs.push(options);
        if (runs.length === 1) {
          yield toolCallResult("deploy", { id: "a1" });
          await gate;
          return;
        }
        yield { content: [{ type: "text", text: "done" }] };
      },
    });

    const appendPromise = thread.append(userMessage("deploy the app"));
    await flush();

    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");
    expect(() =>
      thread.respondToToolApproval({ approvalId: "a1", approved: true }),
    ).toThrowError(/run is in progress/);

    release();
    await appendPromise;

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("throws for unknown approvals and unsupported tool call resumption", async () => {
    const { thread } = createApprovalThread(toolCallResult("send_email"));

    await thread.append(userMessage("send an email"));
    await flush();

    expect(() =>
      thread.respondToToolApproval({ approvalId: "nope", approved: true }),
    ).toThrowError(/non-existing tool approval/);
    expect(() =>
      thread.resumeToolCall({ toolCallId: "call-send_email", payload: {} }),
    ).toThrowError(/unstable_humanToolNames/);
  });
});

describe("LocalThreadRuntimeCore cancellation", () => {
  it("settles a superseded tool-call result without aborting its replacement", async () => {
    let resolveFirst!: (result: ChatModelRunResult) => void;
    let resolveSecond!: (result: ChatModelRunResult) => void;
    const firstResult = new Promise<ChatModelRunResult>((resolve) => {
      resolveFirst = resolve;
    });
    const secondResult = new Promise<ChatModelRunResult>((resolve) => {
      resolveSecond = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        return runs.length === 1 ? firstResult : secondResult;
      },
    });

    const firstAppend = thread.append(userMessage("first"));
    await flush();
    const supersededMessageId = thread.messages.at(-1)!.id;
    const secondAppend = thread.append({
      ...userMessage("second"),
      parentId: supersededMessageId,
    });
    await flush();

    expect(runs).toHaveLength(2);
    expect(runs[0]?.abortSignal.aborted).toBe(true);
    expect(runs[1]?.abortSignal.aborted).toBe(false);

    resolveFirst(toolCallResult("lookup_weather"));
    await firstAppend;

    expect(runs).toHaveLength(2);
    expect(runs[1]?.abortSignal.aborted).toBe(false);
    expect(
      thread.messages.find((item) => item.id === supersededMessageId)?.status,
    ).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });

    resolveSecond({ content: [{ type: "text", text: "replacement" }] });
    await secondAppend;
  });

  it("cancels a superseded approval pause", async () => {
    let resolveFirst!: (result: ChatModelRunResult) => void;
    let resolveSecond!: (result: ChatModelRunResult) => void;
    const firstResult = new Promise<ChatModelRunResult>((resolve) => {
      resolveFirst = resolve;
    });
    const secondResult = new Promise<ChatModelRunResult>((resolve) => {
      resolveSecond = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        return runs.length === 1 ? firstResult : secondResult;
      },
    });

    const firstAppend = thread.append(userMessage("first"));
    await flush();
    const supersededMessageId = thread.messages.at(-1)!.id;
    const secondAppend = thread.append({
      ...userMessage("second"),
      parentId: supersededMessageId,
    });
    await flush();

    resolveFirst(toolCallResult("deploy", { id: "approval-1" }));
    await firstAppend;

    expect(
      thread.messages.find((item) => item.id === supersededMessageId)?.status,
    ).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });

    resolveSecond({ content: [{ type: "text", text: "replacement" }] });
    await secondAppend;
  });

  it("ignores a stale result after addToolResult replaces the same message", async () => {
    let releaseFirst!: () => void;
    let resolveSecond!: (result: ChatModelRunResult) => void;
    const firstTeardown = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const secondResult = new Promise<ChatModelRunResult>((resolve) => {
      resolveSecond = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        if (runs.length === 1) {
          return (async function* () {
            yield toolCallResult("send_email");
            await firstTeardown;
            yield toolCallResult("stale_tool");
          })();
        }
        return secondResult;
      },
    });

    const firstAppend = thread.append(userMessage("send an email"));
    await flush();
    const messageId = thread.messages.at(-1)!.id;

    thread.addToolResult({
      messageId,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { approved: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(2);
    expect(runs[1]?.abortSignal.aborted).toBe(false);

    releaseFirst();
    await firstAppend;

    const toolCall = thread.messages
      .find((item) => item.id === messageId)
      ?.content.find(
        (part): part is ToolCallMessagePart =>
          part.type === "tool-call" && part.toolCallId === "call-send_email",
      );
    expect(toolCall?.result).toEqual({ approved: true });
    expect(runs[1]?.abortSignal.aborted).toBe(false);

    resolveSecond({ content: [{ type: "text", text: "replacement" }] });
    await vi.waitFor(() => {
      const message = thread.messages.find((item) => item.id === messageId);
      if (message?.role !== "assistant")
        throw new Error("expected assistant message");
      expect(message.status.type).toBe("complete");
    });
  });

  it("ignores stale chunks after a partial tool result updates the active message", async () => {
    let releaseTeardown!: () => void;
    const teardown = new Promise<void>((resolve) => {
      releaseTeardown = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        return (async function* () {
          yield {
            content: [
              toolCallPart("send_email"),
              toolCallPart("deploy", { id: "approval-1" }),
            ],
            status: {
              type: "requires-action",
              reason: "tool-calls",
            },
          } satisfies ChatModelRunResult;
          await teardown;
          yield { content: [{ type: "text", text: "stale" }] };
        })();
      },
    });

    const appendPromise = thread.append(userMessage("send and deploy"));
    await flush();
    const messageId = thread.messages.at(-1)!.id;

    thread.addToolResult({
      messageId,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { approved: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(1);

    releaseTeardown();
    await appendPromise;

    const message = thread.messages.find((item) => item.id === messageId);
    if (message?.role !== "assistant")
      throw new Error("expected assistant message");
    const sendEmail = message.content.find(
      (part): part is ToolCallMessagePart =>
        part.type === "tool-call" && part.toolCallId === "call-send_email",
    );
    const deploy = message.content.find(
      (part): part is ToolCallMessagePart =>
        part.type === "tool-call" && part.toolCallId === "call-deploy",
    );
    expect(sendEmail?.result).toEqual({ approved: true });
    expect(deploy?.approval).toEqual({ id: "approval-1" });
    expect(message.status.type).toBe("requires-action");
  });

  it("keeps a paused run's later chunks after feedback", async () => {
    let releaseTeardown!: () => void;
    const teardown = new Promise<void>((resolve) => {
      releaseTeardown = resolve;
    });
    const thread = createThread({
      async *run() {
        yield toolCallResult("send_email");
        await teardown;
        yield {
          content: [
            toolCallPart("send_email"),
            { type: "text", text: "Waiting for approval." },
          ],
        } satisfies ChatModelRunResult;
      },
    });

    const appendPromise = thread.append(userMessage("send"));
    await flush();
    thread.submitFeedback({
      messageId: thread.messages.at(-1)!.id,
      type: "positive",
    });
    releaseTeardown();
    await appendPromise;

    const message = thread.messages.at(-1);
    expect(message?.status?.type).toBe("requires-action");
    expect(message?.content).toEqual([
      toolCallPart("send_email"),
      { type: "text", text: "Waiting for approval." },
    ]);
    expect(message?.metadata.submittedFeedback).toEqual({ type: "positive" });
  });

  it("cancels a paused run that received feedback", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        return (async function* () {
          if (runs.length > 1) throw new Error("continued after cancel");
          yield toolCallResult("lookup_weather");
          await new Promise((resolve) =>
            options.abortSignal.addEventListener("abort", resolve),
          );
        })();
      },
    });

    const appendPromise = thread.append(userMessage("weather"));
    await flush();
    thread.submitFeedback({
      messageId: thread.messages.at(-1)!.id,
      type: "positive",
    });
    thread.cancelRun();
    await appendPromise;

    expect(runs).toHaveLength(1);
    const message = thread.messages.at(-1);
    expect(message?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
    expect(message?.metadata.submittedFeedback).toEqual({ type: "positive" });
  });

  it("ignores a superseded result after its message is removed", async () => {
    let resolveFirst!: (result: ChatModelRunResult) => void;
    const firstResult = new Promise<ChatModelRunResult>((resolve) => {
      resolveFirst = resolve;
    });
    let runCount = 0;
    const thread = createThread({
      run() {
        runCount++;
        if (runCount === 1) return firstResult;
        return Promise.resolve({
          content: [{ type: "text", text: "replacement" }],
        });
      },
    });

    const firstAppend = thread.append(userMessage("first"));
    await flush();
    await thread.append(userMessage("second"));
    thread.reset();

    resolveFirst(toolCallResult("lookup_weather"));

    await expect(firstAppend).resolves.toBeUndefined();
    expect(thread.messages).toHaveLength(0);
  });

  it("does not continue after cancelRun when a delayed tool call resolves", async () => {
    let resolveFirst!: (result: ChatModelRunResult) => void;
    const firstResult = new Promise<ChatModelRunResult>((resolve) => {
      resolveFirst = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      run(options) {
        runs.push(options);
        if (runs.length === 1) return firstResult;
        return Promise.resolve({
          content: [{ type: "text", text: "unexpected continuation" }],
          status: { type: "complete", reason: "stop" },
        });
      },
    });

    const appendPromise = thread.append(userMessage("first"));
    await flush();

    thread.cancelRun();
    resolveFirst(toolCallResult("lookup_weather"));
    await appendPromise;

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
  });

  it("preserves a terminal adapter status when cancelled during teardown", async () => {
    let releaseTeardown!: () => void;
    const teardown = new Promise<void>((resolve) => {
      releaseTeardown = resolve;
    });
    const thread = createThread({
      async *run() {
        yield {
          content: [{ type: "text", text: "done" }],
          status: { type: "complete", reason: "stop" },
        };
        await teardown;
      },
    });

    const appendPromise = thread.append(userMessage("first"));
    await flush();

    expect(thread.messages.at(-1)?.status).toEqual({
      type: "complete",
      reason: "stop",
    });

    thread.cancelRun();
    releaseTeardown();
    await appendPromise;

    expect(thread.messages.at(-1)?.status).toEqual({
      type: "complete",
      reason: "stop",
    });
  });

  it("preserves an approval pause when the adapter yields after cancellation", async () => {
    let releaseTeardown!: () => void;
    const teardown = new Promise<void>((resolve) => {
      releaseTeardown = resolve;
    });
    const thread = createThread({
      async *run() {
        yield toolCallResult("deploy", { id: "approval-1" });
        await teardown;
        yield { content: [{ type: "text", text: "late" }] };
      },
    });

    const appendPromise = thread.append(userMessage("deploy"));
    await flush();

    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");

    thread.cancelRun();
    releaseTeardown();
    await appendPromise;

    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");
  });

  it("keeps a replacement run cancellable after the previous run settles", async () => {
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const secondGate = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    const signals: AbortSignal[] = [];
    const thread = createThread({
      async *run({ abortSignal }) {
        signals.push(abortSignal);
        await (signals.length === 1 ? firstGate : secondGate);
      },
    });

    const firstAppend = thread.append(userMessage("first"));
    await flush();
    const secondAppend = thread.append(userMessage("second"));
    await flush();

    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    releaseFirst();
    await firstAppend;

    thread.cancelRun();
    const replacementWasAborted = signals[1]?.aborted;

    releaseSecond();
    await secondAppend;

    expect(replacementWasAborted).toBe(true);
  });

  it("marks the message cancelled when a streaming adapter returns after abort", async () => {
    let released!: () => void;
    const streaming = new Promise<void>((resolve) => {
      released = resolve;
    });

    const thread = createThread({
      async *run({ abortSignal }) {
        yield { content: [{ type: "text", text: "partial" }] };
        await streaming;
        if (abortSignal.aborted) return;
        yield { content: [{ type: "text", text: "partial answer" }] };
      },
    });

    const appendPromise = thread.append(userMessage("hi"));
    await flush();

    thread.cancelRun();
    released();
    await appendPromise;

    expect(thread.messages.at(-1)?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
  });

  it.each([
    {
      name: "text without a status",
      result: { content: [{ type: "text", text: "hello" }] },
    },
    {
      name: "a completed response",
      result: {
        content: [{ type: "text", text: "hello" }],
        status: { type: "complete", reason: "stop" },
      },
    },
    {
      name: "an approval pause",
      result: toolCallResult("deploy", { id: "approval-1" }),
    },
  ] satisfies { name: string; result: ChatModelRunResult }[])(
    "ignores $name when a non-streaming adapter resolves after abort",
    async ({ result }) => {
      let released!: () => void;
      const pending = new Promise<void>((resolve) => {
        released = resolve;
      });
      const appendHistory = vi.fn(
        async (_item: ExportedMessageRepositoryItem) => {},
      );
      const thread = createThread(
        {
          async run() {
            await pending;
            return result;
          },
        },
        {
          history: {
            async load() {
              return { messages: [] };
            },
            append: appendHistory,
          },
        },
      );

      const appendPromise = thread.append(userMessage("hi"));
      await flush();

      thread.cancelRun();
      released();
      await appendPromise;

      expect(thread.messages.at(-1)?.status).toEqual({
        type: "incomplete",
        reason: "cancelled",
      });
      expect(thread.messages.at(-1)?.content).toEqual([]);
      expect(appendHistory.mock.calls.at(-1)?.[0].message).toEqual(
        thread.messages.at(-1),
      );
    },
  );

  it("keeps a completed run complete", async () => {
    const thread = createThread({
      async *run() {
        yield { content: [{ type: "text", text: "hello" }] };
      },
    });

    await thread.append(userMessage("hi"));

    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });
});

describe("LocalThreadRuntimeCore suggestions", () => {
  it("clears existing suggestions when the adapter is removed", async () => {
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "hello" }] };
      },
    };
    const generate = vi.fn().mockResolvedValue([{ prompt: "follow up" }]);
    const thread = createThread(chatModel, { suggestion: { generate } });

    await thread.append(userMessage("hi"));
    await flush();
    expect(thread.suggestions).toEqual([{ prompt: "follow up" }]);

    thread.__internal_setOptions({ adapters: { chatModel } });

    expect(thread.suggestions).toEqual([]);
  });

  it("aborts pending suggestions when the adapter is removed", async () => {
    let resolveSuggestions!: (value: readonly ThreadSuggestion[]) => void;
    const suggestionsDeferred = new Promise<readonly ThreadSuggestion[]>(
      (resolve) => {
        resolveSuggestions = resolve;
      },
    );
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "hello" }] };
      },
    };
    const generate = vi.fn().mockReturnValue(suggestionsDeferred);
    const thread = createThread(chatModel, { suggestion: { generate } });

    await thread.append(userMessage("hi"));
    await flush();

    const signal = generate.mock.calls[0]![0].signal as AbortSignal;
    thread.__internal_setOptions({ adapters: { chatModel } });

    expect(signal.aborted).toBe(true);
    resolveSuggestions([{ prompt: "stale" }]);
    await flush();
    expect(thread.suggestions).toEqual([]);
  });

  it("keeps pending suggestions when the adapter object is recreated", async () => {
    let resolveSuggestions!: (value: readonly ThreadSuggestion[]) => void;
    const suggestionsDeferred = new Promise<readonly ThreadSuggestion[]>(
      (resolve) => {
        resolveSuggestions = resolve;
      },
    );
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "hello" }] };
      },
    };
    const generate = vi.fn().mockReturnValue(suggestionsDeferred);
    const replacementGenerate = vi
      .fn()
      .mockResolvedValue([{ prompt: "replacement" }]);
    const thread = createThread(chatModel, { suggestion: { generate } });

    await thread.append(userMessage("hi"));
    await flush();

    const signal = generate.mock.calls[0]![0].signal as AbortSignal;
    thread.__internal_setOptions({
      adapters: {
        chatModel,
        suggestion: { generate: replacementGenerate },
      },
    });

    expect(signal.aborted).toBe(false);
    expect(replacementGenerate).not.toHaveBeenCalled();
    resolveSuggestions([{ prompt: "follow up" }]);
    await flush();
    expect(thread.suggestions).toEqual([{ prompt: "follow up" }]);
  });

  it("regenerates settled suggestions when the adapter key changes", async () => {
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "hello" }] };
      },
    };
    const firstGenerate = vi.fn().mockResolvedValue([{ prompt: "first" }]);
    const secondGenerate = vi.fn().mockResolvedValue([{ prompt: "second" }]);
    const thread = createThread(chatModel, {
      suggestion: { key: "first", generate: firstGenerate },
    });

    await thread.append(userMessage("hi"));
    await flush();
    expect(thread.suggestions).toEqual([{ prompt: "first" }]);

    thread.__internal_setOptions({
      adapters: {
        chatModel,
        suggestion: { key: "second", generate: secondGenerate },
      },
    });

    expect(thread.suggestions).toEqual([]);
    await flush();
    expect(secondGenerate).toHaveBeenCalledOnce();
    expect(thread.suggestions).toEqual([{ prompt: "second" }]);
  });

  it("does not regenerate suggestions after the settled response is deleted", async () => {
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "hello" }] };
      },
    };
    const firstGenerate = vi.fn().mockResolvedValue([{ prompt: "first" }]);
    const secondGenerate = vi.fn().mockResolvedValue([{ prompt: "second" }]);
    const thread = createThread(chatModel, {
      suggestion: { key: "first", generate: firstGenerate },
      history: {
        async load() {
          return { messages: [] };
        },
        async append() {},
        async delete() {},
      },
    });

    await thread.append(userMessage("hi"));
    await flush();
    expect(firstGenerate).toHaveBeenCalledOnce();

    await thread.deleteMessage(thread.messages.at(-1)!.id);
    thread.__internal_setOptions({
      adapters: {
        chatModel,
        suggestion: { key: "second", generate: secondGenerate },
      },
    });
    await flush();

    expect(thread.messages.at(-1)?.role).toBe("user");
    expect(secondGenerate).not.toHaveBeenCalled();
    expect(thread.suggestions).toEqual([]);
  });

  it("regenerates suggestions for an imported settled response", async () => {
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "hello" }] };
      },
    };
    const source = createThread(chatModel);
    await source.append(userMessage("hi"));

    const firstGenerate = vi.fn();
    const secondGenerate = vi.fn().mockResolvedValue([{ prompt: "second" }]);
    const thread = createThread(chatModel, {
      suggestion: { key: "first", generate: firstGenerate },
    });
    thread.import(source.export());

    thread.__internal_setOptions({
      adapters: {
        chatModel,
        suggestion: { key: "second", generate: secondGenerate },
      },
    });
    await flush();

    expect(firstGenerate).not.toHaveBeenCalled();
    expect(secondGenerate).toHaveBeenCalledOnce();
    expect(thread.suggestions).toEqual([{ prompt: "second" }]);
  });

  it("aborts pending suggestions when the adapter key changes", async () => {
    let resolveFirst!: (value: readonly ThreadSuggestion[]) => void;
    const firstDeferred = new Promise<readonly ThreadSuggestion[]>(
      (resolve) => {
        resolveFirst = resolve;
      },
    );
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "hello" }] };
      },
    };
    const firstGenerate = vi.fn().mockReturnValue(firstDeferred);
    const secondGenerate = vi.fn().mockResolvedValue([{ prompt: "second" }]);
    const thread = createThread(chatModel, {
      suggestion: { key: "first", generate: firstGenerate },
    });

    await thread.append(userMessage("hi"));
    await flush();
    const firstSignal = firstGenerate.mock.calls[0]![0].signal as AbortSignal;

    thread.__internal_setOptions({
      adapters: {
        chatModel,
        suggestion: { key: "second", generate: secondGenerate },
      },
    });

    expect(firstSignal.aborted).toBe(true);
    await flush();
    expect(secondGenerate).toHaveBeenCalledOnce();
    expect(thread.suggestions).toEqual([{ prompt: "second" }]);

    resolveFirst([{ prompt: "stale" }]);
    await flush();
    expect(thread.suggestions).toEqual([{ prompt: "second" }]);
  });

  it("ignores suggestion generation from a superseded run", async () => {
    let releaseFirst!: () => void;
    let releaseSecond!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const secondGate = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    let runCount = 0;
    const generate = vi.fn().mockResolvedValue([{ prompt: "follow up" }]);
    const thread = createThread(
      {
        async run() {
          runCount += 1;
          await (runCount === 1 ? firstGate : secondGate);
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { suggestion: { generate } },
    );

    const firstAppend = thread.append(userMessage("first"));
    await flush();
    const secondAppend = thread.append(userMessage("second"));
    await flush();

    releaseFirst();
    await firstAppend;
    await flush();

    expect(generate).not.toHaveBeenCalled();
    expect(thread.suggestions).toEqual([]);

    releaseSecond();
    await secondAppend;
    await flush();

    expect(generate).toHaveBeenCalledOnce();
    expect(thread.suggestions).toEqual([{ prompt: "follow up" }]);
  });

  it("cancelRun aborts pending suggestion generation", async () => {
    const generate = vi.fn().mockImplementation(
      ({ signal }: { signal?: AbortSignal }) =>
        new Promise<readonly { prompt: string }[]>((resolve) => {
          signal?.addEventListener("abort", () => {
            resolve([{ prompt: "stale" }]);
          });
        }),
    );

    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "hello" }] };
        },
      },
      { suggestion: { generate } },
    );

    const appendPromise = thread.append(userMessage("hi"));
    await appendPromise;
    await new Promise((r) => setTimeout(r, 0));

    expect(generate).toHaveBeenCalledTimes(1);
    const signal = generate.mock.calls[0]![0].signal as AbortSignal;
    expect(signal.aborted).toBe(false);

    thread.cancelRun();
    expect(signal.aborted).toBe(true);
    expect(thread.suggestions).toEqual([]);
  });

  it("completes the run when suggestion generation rejects", async () => {
    const generate = vi.fn().mockRejectedValue(new Error("suggestion failed"));

    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "hello" }] };
        },
      },
      { suggestion: { generate } },
    );

    await thread.append(userMessage("hi"));
    await new Promise((r) => setTimeout(r, 0));

    expect(generate).toHaveBeenCalledTimes(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
    expect(thread.suggestions).toEqual([]);
  });

  it("resolves append before suggestion generation completes", async () => {
    let resolveSuggestions!: (value: readonly ThreadSuggestion[]) => void;
    const suggestionsDeferred = new Promise<readonly ThreadSuggestion[]>(
      (resolve) => {
        resolveSuggestions = resolve;
      },
    );
    const generate = vi.fn().mockReturnValue(suggestionsDeferred);

    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "hello" }] };
        },
      },
      { suggestion: { generate } },
    );

    await thread.append(userMessage("hi"));
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
    expect(thread.suggestions).toEqual([]);

    await new Promise((r) => setTimeout(r, 0));
    expect(generate).toHaveBeenCalledTimes(1);
    expect(thread.suggestions).toEqual([]);

    resolveSuggestions([
      { title: "Weather", label: "in SF", prompt: "What's the weather?" },
      { prompt: "follow up" },
    ]);
    await new Promise((r) => setTimeout(r, 0));
    expect(thread.suggestions).toEqual([
      { title: "Weather", label: "in SF", prompt: "What's the weather?" },
      { prompt: "follow up" },
    ]);
  });
});

describe("LocalThreadRuntimeCore tool approval persistence", () => {
  const createHistory = (options?: { update?: boolean }) => {
    const appended: ExportedMessageRepositoryItem[] = [];
    const updated: ExportedMessageRepositoryItem[] = [];
    const history = {
      async load() {
        return { messages: [] };
      },
      async append(item: ExportedMessageRepositoryItem) {
        appended.push(item);
      },
      ...(options?.update !== false && {
        async update(item: ExportedMessageRepositoryItem) {
          updated.push(item);
        },
      }),
    };
    return { history, appended, updated };
  };

  describe("seeded history", () => {
    const initialMessages: ThreadMessageLike[] = [
      { id: "seed-user", role: "user", content: "What is assistant-ui?" },
      {
        id: "seed-assistant",
        role: "assistant",
        content: "A set of React components.",
      },
    ];
    const chatModel: ChatModelAdapter = {
      async run() {
        return { content: [{ type: "text", text: "done" }] };
      },
    };

    it("keeps the seed after an empty load without writing history", async () => {
      const { history, appended, updated } = createHistory();
      const thread = createThread(chatModel, { history, initialMessages });
      const seed = thread.messages;

      await thread.__internal_load();

      expect(thread.messages).toEqual(seed);
      expect(thread.isLoading).toBe(false);
      expect(appended).toEqual([]);
      expect(updated).toEqual([]);
    });

    it("issues the seed before the first send and writes it only once", async () => {
      const { history, appended } = createHistory();
      const thread = createThread(chatModel, { history, initialMessages });
      const seed = thread.messages;

      const send = thread.append({
        ...userMessage("hello"),
        parentId: "seed-assistant",
      });

      expect(appended.slice(0, 3)).toMatchObject([
        { parentId: null, message: seed[0] },
        { parentId: "seed-user", message: seed[1] },
        {
          parentId: "seed-assistant",
          message: { role: "user", content: [{ type: "text", text: "hello" }] },
        },
      ]);
      await send;
      expect(appended).toHaveLength(4);
      expect(appended[3]?.parentId).toBe(appended[2]?.message.id);

      await thread.append({
        ...userMessage("again"),
        parentId: thread.messages.at(-1)!.id,
      });

      expect(appended).toHaveLength(6);
      expect(appended.map((item) => item.message)).toEqual(thread.messages);
    });

    it("still writes the seed on the first send after an import that cannot be placed", async () => {
      const { history, appended } = createHistory();
      const thread = createThread(chatModel, { history, initialMessages });
      const seed = thread.messages;

      expect(() =>
        thread.import({
          headId: "missing",
          messages: [
            {
              parentId: null,
              message: { ...seed[0]!, id: "other" },
            },
          ],
        }),
      ).toThrow();
      expect(thread.messages).toEqual(seed);

      await thread.append({
        ...userMessage("hello"),
        parentId: "seed-assistant",
      });

      expect(appended.slice(0, 2)).toMatchObject([
        { parentId: null, message: seed[0] },
        { parentId: "seed-user", message: seed[1] },
      ]);
    });

    it("still writes the seed on the first send after a history load that cannot be placed", async () => {
      const { history, appended } = createHistory();
      const thread = createThread(chatModel, {
        history: {
          ...history,
          load: async () =>
            ExportedMessageRepository.fromBranchableArray([
              {
                parentId: null,
                message: { id: "x", role: "user", content: "x" },
              },
              {
                parentId: "x",
                message: { id: "y", role: "user", content: "y" },
              },
              {
                parentId: "y",
                message: { id: "x", role: "user", content: "x" },
              },
            ]),
        },
        initialMessages,
      });
      const seed = thread.messages;

      await expect(thread.__internal_load()).rejects.toThrow();
      expect(thread.messages).toEqual(seed);

      await thread.append({
        ...userMessage("hello"),
        parentId: "seed-assistant",
      });

      expect(appended.slice(0, 2)).toMatchObject([
        { parentId: null, message: seed[0] },
        { parentId: "seed-user", message: seed[1] },
      ]);
    });

    it("defers seed feedback and flushes its current value on the first send", async () => {
      const { history, appended, updated } = createHistory();
      const thread = createThread(chatModel, { history, initialMessages });

      thread.submitFeedback({ messageId: "seed-assistant", type: "positive" });
      await flush();

      expect(appended).toEqual([]);
      expect(updated).toEqual([]);
      await thread.__internal_load();
      await thread.append({
        ...userMessage("hello"),
        parentId: "seed-assistant",
      });

      expect(appended[1]?.message.metadata.submittedFeedback).toEqual({
        type: "positive",
      });
      expect(updated).toEqual([]);
    });

    it("deletes an unwritten seed locally and flushes its child's live parent", async () => {
      const { history, appended } = createHistory();
      const deleteHistory = vi.fn<NonNullable<ThreadHistoryAdapter["delete"]>>(
        async () => {},
      );
      const thread = createThread(chatModel, {
        history: { ...history, delete: deleteHistory },
        initialMessages,
      });

      await thread.deleteMessage("seed-user");

      expect(deleteHistory).not.toHaveBeenCalled();
      expect(appended).toEqual([]);
      expect(thread.getMessageById("seed-assistant")?.parentId).toBe(null);
      await thread.__internal_load();
      await thread.append({
        ...userMessage("hello"),
        parentId: "seed-assistant",
      });

      expect(
        appended.map(({ parentId, message }) => [parentId, message.id]),
      ).toEqual([
        [null, "seed-assistant"],
        ["seed-assistant", thread.messages[1]!.id],
        [thread.messages[1]!.id, thread.messages[2]!.id],
      ]);
      expect(deleteHistory).not.toHaveBeenCalled();
    });

    it("replaces an edited seed with non-empty history and writes only the new send", async () => {
      const { history, appended, updated } = createHistory();
      let resolveLoad!: (repository: ExportedMessageRepository) => void;
      const thread = createThread(chatModel, {
        history: {
          ...history,
          load: () =>
            new Promise((resolve) => {
              resolveLoad = resolve;
            }),
        },
        initialMessages,
      });
      const loading = thread.__internal_load();
      thread.submitFeedback({ messageId: "seed-assistant", type: "positive" });
      await flush();
      expect(updated).toEqual([]);

      const loaded = ExportedMessageRepository.fromArray([
        { id: "stored-user", role: "user", content: "stored question" },
        { id: "seed-assistant", role: "assistant", content: "stored answer" },
      ]);
      resolveLoad(loaded);
      await loading;

      expect(thread.messages).toEqual(
        loaded.messages.map((item) => item.message),
      );
      await thread.append({
        ...userMessage("hello"),
        parentId: "seed-assistant",
        startRun: false,
      });

      expect(appended).toHaveLength(1);
      expect(appended[0]).toMatchObject({
        parentId: "seed-assistant",
        message: { content: [{ type: "text", text: "hello" }] },
      });
      thread.submitFeedback({ messageId: "seed-assistant", type: "negative" });
      await flush();
      expect(updated).toHaveLength(1);
      expect(updated[0]?.message.metadata.submittedFeedback).toEqual({
        type: "negative",
      });
    });

    it("flushes the seed before the assistant message from a reload", async () => {
      const { history, appended } = createHistory();
      const thread = createThread(chatModel, { history, initialMessages });

      await thread.startRun({
        parentId: "seed-user",
        sourceId: "seed-assistant",
        runConfig: {},
      });

      expect(
        appended.map(({ parentId, message }) => [parentId, message.id]),
      ).toEqual([
        [null, "seed-user"],
        ["seed-user", "seed-assistant"],
        ["seed-user", thread.messages.at(-1)!.id],
      ]);
    });

    it.each([false, true])(
      "writes the seed when the run of a seeded approval settles (update: %s)",
      async (update) => {
        const { history, appended, updated } = createHistory({ update });
        const thread = createThread(chatModel, {
          history,
          initialMessages: [
            initialMessages[0]!,
            {
              id: "seed-assistant",
              role: "assistant",
              content: [toolCallPart("send_email", { id: "a1" })],
              status: { type: "requires-action", reason: "tool-calls" },
            },
          ],
        });

        thread.respondToToolApproval({ approvalId: "a1", approved: true });
        await flush();

        expect(thread.messages.at(-1)?.status?.type).toBe("complete");
        const settled = thread.messages.at(-1)!;
        expect(
          appended.map(({ parentId, message }) => [parentId, message.id]),
        ).toEqual([
          [null, "seed-user"],
          ["seed-user", "seed-assistant"],
        ]);
        expect(appended[1]?.message).toEqual(settled);
        expect(updated).toEqual([]);

        await thread.append({ ...userMessage("hello"), parentId: settled.id });

        expect(
          appended
            .slice(2)
            .map(({ parentId, message }) => [parentId, message.role]),
        ).toEqual([
          ["seed-assistant", "user"],
          [appended[2]?.message.id, "assistant"],
        ]);
      },
    );

    describe("an approval answered while the history loads", () => {
      const seededApproval: ThreadMessageLike[] = [
        initialMessages[0]!,
        {
          id: "seed-assistant",
          role: "assistant",
          content: [toolCallPart("send_email", { id: "a1" })],
          status: { type: "requires-action", reason: "tool-calls" },
        },
      ];
      const createLoadingThread = () => {
        let resolveLoad!: (repository: ExportedMessageRepository) => void;
        const appended: ExportedMessageRepositoryItem[] = [];
        const run = vi.fn(chatModel.run);
        const thread = createThread(
          { run },
          {
            history: {
              load: () =>
                new Promise<ExportedMessageRepository>((resolve) => {
                  resolveLoad = resolve;
                }),
              async append(item: ExportedMessageRepositoryItem) {
                appended.push(item);
              },
            },
            initialMessages: seededApproval,
          },
        );
        const load = thread.__internal_load();
        thread.respondToToolApproval({ approvalId: "a1", approved: true });
        return { thread, run, appended, load, resolveLoad };
      };

      it("does not run when a non-empty load replaces the seed", async () => {
        const { thread, run, appended, load, resolveLoad } =
          createLoadingThread();
        await flush();
        expect(run).not.toHaveBeenCalled();

        resolveLoad(
          ExportedMessageRepository.fromArray([
            { id: "stored-user", role: "user", content: "stored" },
          ]),
        );
        await load;
        await flush();

        expect(run).not.toHaveBeenCalled();
        expect(appended).toEqual([]);
        expect(thread.messages.map((message) => message.id)).toEqual([
          "stored-user",
        ]);
      });

      it("runs and writes the seed once an empty load keeps it", async () => {
        const { thread, run, appended, load, resolveLoad } =
          createLoadingThread();
        await flush();

        resolveLoad({ messages: [] });
        await load;
        await flush();

        expect(run).toHaveBeenCalledTimes(1);
        expect(
          appended.map(({ parentId, message }) => [parentId, message.id]),
        ).toEqual([
          [null, "seed-user"],
          ["seed-user", "seed-assistant"],
        ]);
        expect(appended[1]?.message).toEqual(thread.messages.at(-1));
      });
    });

    it("clears the pending seed when the history scope changes", async () => {
      const { history, appended, updated } = createHistory();
      const thread = createThread(chatModel, {
        history: { ...history, scopeId: "first" },
        initialMessages,
      });
      await thread.__internal_load();
      expect(thread.messages).toHaveLength(2);

      thread.__internal_setOptions({
        adapters: {
          chatModel,
          history: {
            ...history,
            scopeId: "second",
            load: async () =>
              ExportedMessageRepository.fromArray(initialMessages),
          },
        },
      });
      await thread.__internal_load();
      thread.submitFeedback({ messageId: "seed-assistant", type: "positive" });
      await flush();
      expect(updated).toHaveLength(1);
      await thread.append({
        ...userMessage("hello"),
        parentId: "seed-assistant",
        startRun: false,
      });
      expect(appended).toHaveLength(1);
      expect(appended[0]?.message.role).toBe("user");
    });
  });

  const createApprovalThreadWithHistory = (
    history: LocalRuntimeOptionsBase["adapters"]["history"],
  ) => {
    const runs: ChatModelRunOptions[] = [];
    return createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1)
            return toolCallResult("send_email", { id: "a1" });
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );
  };

  it.each([false, true])(
    "reloads a followed in-flight pause and its child (update: %s)",
    async (update) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const stored: ExportedMessageRepositoryItem[] = [];
      const history: ThreadHistoryAdapter = {
        async load() {
          return {
            headId: stored.at(-1)?.message.id ?? null,
            messages: [...stored],
          };
        },
        async append(item) {
          stored.push(item);
        },
        ...(update && {
          async update(item: ExportedMessageRepositoryItem) {
            const index = stored.findIndex(
              ({ message }) => message.id === item.message.id,
            );
            stored[index] = item;
          },
        }),
      };
      let release!: () => void;
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      const thread = createThread(
        {
          async *run() {
            yield toolCallResult("send_email", { id: "a1" });
            await released;
          },
        },
        { history },
      );
      const first = thread.startRun({
        parentId: null,
        sourceId: null,
        runConfig: {},
      });
      try {
        await flush();
        const paused = thread.messages[0]!;
        expect(paused.status?.type).toBe("requires-action");
        await thread.append({
          ...userMessage("never mind"),
          parentId: paused.id,
          startRun: false,
        });
        const child = thread.messages[1]!;
        expect(thread.getMessageById(paused.id)?.message).toBe(paused);

        const reloaded = createThread(
          {
            async run() {
              return { content: [] };
            },
          },
          { history },
        );
        await reloaded.__internal_load();

        expect(reloaded.messages).toEqual([
          {
            ...paused,
            status: { type: "incomplete", reason: "cancelled" },
            content: [
              toolCallPart("send_email", {
                id: "a1",
                resolution: "cancelled",
              }),
            ],
          },
          child,
        ]);
        expect(reloaded.export().headId).toBe(child.id);
        expect(reloaded.getMessageById(child.id)?.parentId).toBe(paused.id);
        expect(warn).not.toHaveBeenCalled();
      } finally {
        release();
        await first;
      }
    },
  );

  it("loads every kept history message, warns about an orphan, and preserves a kept head", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stored = ExportedMessageRepository.fromBranchableArray(
      [
        { message: { ...userMessage("hello"), id: "root" }, parentId: null },
        {
          message: { ...userMessage("follow-up"), id: "head" },
          parentId: "root",
        },
        {
          message: { ...userMessage("orphan"), id: "orphan" },
          parentId: "missing",
        },
        {
          message: { ...userMessage("another branch"), id: "other" },
          parentId: null,
        },
      ],
      { headId: "head" },
    );
    const thread = createThread(
      {
        async run() {
          return { content: [] };
        },
      },
      {
        history: {
          async load() {
            return stored;
          },
          async append() {},
        },
      },
    );

    await thread.__internal_load();

    expect(thread.export().headId).toBe("head");
    expect(thread.messages.map((m) => m.id)).toEqual(["root", "head"]);
    expect(thread.export().messages).toEqual([
      stored.messages[0],
      stored.messages[1],
      stored.messages[3],
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "[assistant-ui] Skipped history messages with missing parents:",
      ["orphan"],
    );
  });

  it("loads a history whose stored head names no message and warns about it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stored = ExportedMessageRepository.fromBranchableArray(
      [
        { message: { ...userMessage("hello"), id: "root" }, parentId: null },
        {
          message: { ...userMessage("follow-up"), id: "leaf" },
          parentId: "root",
        },
      ],
      { headId: "never-stored" },
    );
    const thread = createThread(
      {
        async run() {
          return { content: [] };
        },
      },
      {
        history: {
          async load() {
            return stored;
          },
          async append() {},
        },
      },
    );

    await thread.__internal_load();

    expect(thread.export().headId).toBe("leaf");
    expect(thread.messages.map((m) => m.id)).toEqual(["root", "leaf"]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "[assistant-ui] History head is not among the loaded messages:",
      "never-stored",
    );
  });

  it.each([false, true])(
    "appends a completed message replaced by a tool result before its generator returns (update: %s)",
    async (update) => {
      const { history, appended, updated } = createHistory({ update });
      let release!: () => void;
      const released = new Promise<void>((resolve) => {
        release = resolve;
      });
      const thread = createThread(
        {
          async *run() {
            yield {
              content: [toolCallPart("send_email")],
              status: { type: "complete", reason: "stop" },
            };
            await released;
          },
        },
        { history },
      );

      const first = thread.append(userMessage("send an email"));
      await flush();
      const completed = thread.messages[1]!;
      expect(completed.status?.type).toBe("complete");
      expect(appended.filter((i) => i.message.id === completed.id)).toEqual([]);
      thread.addToolResult({
        messageId: completed.id,
        toolCallId: "call-send_email",
        toolName: "send_email",
        result: "sent",
        isError: false,
      });
      await flush();
      release();
      await first;

      expect(
        appended.filter((i) => i.message.id === completed.id),
      ).toMatchObject([
        {
          message: {
            status: { type: "complete", reason: "stop" },
            content: [{ toolCallId: "call-send_email", result: "sent" }],
          },
        },
      ]);
      expect(updated).toEqual([]);
    },
  );

  it("issues a followed message's append before its child's without waiting for it to resolve", async () => {
    const appended: ExportedMessageRepositoryItem[] = [];
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield toolCallResult("send_email", { id: "a1" });
          await released;
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append(item) {
            appended.push(item);
            return item.message.role === "assistant"
              ? new Promise<void>(() => {})
              : Promise.resolve();
          },
        },
      },
    );

    const first = thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    void thread.append({
      ...userMessage("never mind"),
      parentId: paused.id,
      startRun: false,
    });
    await flush();
    try {
      expect(appended.map((i) => i.message.id)).toEqual(
        thread.messages.map((m) => m.id),
      );
      expect(appended[1]).toMatchObject({
        message: {
          id: paused.id,
          status: { type: "incomplete", reason: "cancelled" },
          content: [{ approval: { id: "a1", resolution: "cancelled" } }],
        },
      });
      expect(appended[2]?.parentId).toBe(paused.id);
      expect(thread.getMessageById(paused.id)?.message).toBe(paused);
    } finally {
      release();
    }
    await first;
  });

  it("appends a completed message before a user turn added by its subscriber", async () => {
    const { history, appended } = createHistory();
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );
    let followUp: Promise<void> | undefined;
    const unsubscribe = thread.subscribe(() => {
      const message = thread.messages.at(-1);
      if (message?.status?.type !== "complete") return;
      unsubscribe();
      followUp = thread.append({
        ...userMessage("thanks"),
        parentId: message.id,
        startRun: false,
      });
    });

    await thread.append(userMessage("hi"));
    expect(followUp).toBeDefined();
    await followUp;

    expect(appended.map((i) => i.message.id)).toEqual(
      thread.messages.map((m) => m.id),
    );
    expect(appended[1]?.message.status?.type).toBe("complete");
    expect(appended[2]?.parentId).toBe(appended[1]?.message.id);
  });

  it("keeps a turn a subscriber appends while a resumed message starts running", async () => {
    const { history, appended } = createHistory();
    let runs = 0;
    const thread = createThread(
      {
        async run() {
          if (++runs === 1) {
            return {
              content: [toolCallPart("send_email")],
              status: { type: "requires-action", reason: "tool-calls" },
            };
          }
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages.at(-1)!;
    expect(paused.status?.type).toBe("requires-action");

    let followUp: Promise<void> | undefined;
    let child: ThreadMessage | undefined;
    const unsubscribe = thread.subscribe(() => {
      const message = thread.getMessageById(paused.id)?.message;
      if (message?.status?.type !== "running") return;
      unsubscribe();
      followUp = thread.append({
        ...userMessage("keep this turn"),
        parentId: message.id,
        startRun: false,
      });
      child = thread.messages.at(-1);
    });

    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    expect(followUp).toBeDefined();
    await followUp;
    await flush();

    expect(runs).toBe(2);
    expect(child).toMatchObject({
      role: "user",
      content: [{ type: "text", text: "keep this turn" }],
    });
    expect(appended).toContainEqual(
      expect.objectContaining({ parentId: paused.id, message: child }),
    );
    expect(thread.messages).toContainEqual(child);
    expect(thread.getMessageById(child!.id)).toEqual(
      expect.objectContaining({ parentId: paused.id, message: child }),
    );
  });

  it("keeps a turn a subscriber appends under a turn added without a run", async () => {
    const { history, appended } = createHistory();
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    let nested: Promise<void> | undefined;
    let child: ThreadMessage | undefined;
    const unsubscribe = thread.subscribe(() => {
      const parent = thread.messages.at(-1);
      if (parent?.role !== "user") return;
      unsubscribe();
      nested = thread.append({
        ...userMessage("and this"),
        parentId: parent.id,
        startRun: false,
      });
      child = thread.messages.at(-1);
    });

    await thread.append({ ...userMessage("first"), startRun: false });
    await nested;
    await flush();

    expect(child).toMatchObject({
      role: "user",
      content: [{ type: "text", text: "and this" }],
    });
    expect(thread.messages).toContainEqual(child);
    expect(appended.map((i) => i.message.id)).toContain(child!.id);
  });

  it("stores messages through a history whose append returns nothing", async () => {
    const appended: ExportedMessageRepositoryItem[] = [];
    const append = (item: ExportedMessageRepositoryItem) => {
      appended.push(item);
    };
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: append as unknown as ThreadHistoryAdapter["append"],
        },
      },
    );

    await thread.append(userMessage("hi"));

    expect(appended.map((i) => i.message.id)).toEqual(
      thread.messages.map((m) => m.id),
    );
  });

  it("persists feedback submitted after the assistant run settles", async () => {
    const { history, appended, updated } = createHistory();
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "hello" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("hi"));
    await flush();

    const assistant = appended.find(
      (item) => item.message.role === "assistant",
    );
    if (!assistant) throw new Error("expected persisted assistant message");

    thread.submitFeedback({
      messageId: assistant.message.id,
      type: "positive",
    });
    await flush();

    expect(updated).toHaveLength(1);
    expect(updated[0]?.message.id).toBe(assistant.message.id);
    expect(updated[0]?.message.metadata.submittedFeedback).toEqual({
      type: "positive",
    });
  });

  it("reports a failed append with its message id", async () => {
    const { history } = createHistory();
    const error = new Error("append failed");
    const append = vi.fn().mockRejectedValue(error);
    const thread = createThread(
      {
        async run() {
          return { content: [] };
        },
      },
      { history: { ...history, append } },
    );
    const listener = vi.fn();
    thread.unstable_on("historyWriteError", listener);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const write = thread.append({ ...userMessage("hi"), startRun: false });
    const id = thread.messages.at(-1)!.id;
    await expect(write).rejects.toBe(error);

    expect(append).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledExactlyOnceWith({
      operation: "append",
      messageIds: [id],
      message: error.message,
      error,
    });
    expect(log).toHaveBeenCalledOnce();
  });

  it("logs a failed history write once with no listener subscribed", async () => {
    const { history } = createHistory();
    const error = new Error("append failed");
    const thread = createThread(
      {
        async run() {
          return { content: [] };
        },
      },
      { history: { ...history, append: vi.fn().mockRejectedValue(error) } },
    );
    const unsubscribe = thread.unstable_on("historyWriteError", vi.fn());
    unsubscribe();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      thread.append({ ...userMessage("hi"), startRun: false }),
    ).rejects.toBe(error);

    expect(log).toHaveBeenCalledExactlyOnceWith(
      "[assistant-ui] local thread history write failed:",
      error,
    );
  });

  it("reports a failed background update after feedback", async () => {
    const { history } = createHistory();
    const error = "update failed";
    const update = vi.fn().mockRejectedValue(error);
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "hello" }] };
        },
      },
      { history: { ...history, update } },
    );
    const listener = vi.fn();
    thread.unstable_on("historyWriteError", listener);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await thread.append(userMessage("hi"));
    const id = thread.messages.at(-1)!.id;
    thread.submitFeedback({ messageId: id, type: "positive" });
    await flush();

    expect(update).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledExactlyOnceWith({
      operation: "update",
      messageIds: [id],
      message: error,
      error,
    });
    expect(log).toHaveBeenCalledOnce();
  });

  it("persists a run paused for approval and rewrites it once the run finishes", async () => {
    const { history, appended, updated } = createHistory();
    const thread = createApprovalThreadWithHistory(history);

    await thread.append(userMessage("send an email"));
    await flush();

    const assistant = appended.find((i) => i.message.role === "assistant");
    expect(assistant?.message.status?.type).toBe("requires-action");

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
    expect(
      appended.filter((i) => i.message.id === assistant?.message.id),
    ).toHaveLength(1);
    expect(updated.at(-1)?.message.id).toBe(assistant?.message.id);
    expect(updated.at(-1)?.message.status?.type).toBe("complete");
  });

  it("cancels a pending approval once a later turn follows the message", async () => {
    const { history, appended, updated } = createHistory();
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1)
            return toolCallResult("send_email", { id: "a1" });
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("send an email"));
    await flush();
    const [question, paused] = thread.messages;
    expect(paused?.status?.type).toBe("requires-action");
    await thread.append({
      ...userMessage("and cc my manager"),
      parentId: paused!.id,
    });
    await flush();

    const cancelled = {
      id: paused!.id,
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    };
    expect(runs).toHaveLength(2);
    expect(runs[1]!.messages[1]).toMatchObject(cancelled);
    expect(thread.messages).toHaveLength(4);
    expect(thread.messages[1]).toMatchObject(cancelled);
    expect(updated).toMatchObject([
      { parentId: question!.id, message: cancelled },
    ]);
    expect(appended.filter((i) => i.message.id === paused!.id)).toHaveLength(1);
    expect(() =>
      thread.respondToToolApproval({ approvalId: "a1", approved: true }),
    ).toThrow("status is not requires-action");

    thread.submitFeedback({ messageId: paused!.id, type: "positive" });
    await flush();

    expect(updated.at(-1)?.message).toMatchObject({
      ...cancelled,
      metadata: { submittedFeedback: { type: "positive" } },
    });
  });

  it("reads a null approval as no approval when a turn follows its message", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        return { content: [{ type: "text", text: "done" }] };
      },
    });
    const stored = (
      id: string,
      parentId: string | null,
    ): ExportedMessageRepositoryItem => ({
      parentId,
      message: {
        id,
        role: "assistant",
        content: [
          {
            ...toolCallPart("search"),
            result: "ok",
            approval: null,
          } as unknown as ToolCallMessagePart,
        ],
        status: { type: "complete", reason: "stop" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    });

    thread.import({ messages: [stored("a1", null), stored("a2", "a1")] });
    expect(thread.messages.map((m) => m.id)).toEqual(["a1", "a2"]);

    await thread.append({ ...userMessage("and then"), parentId: "a2" });
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.content).toEqual([
      { type: "text", text: "done" },
    ]);
  });

  it("keeps a pause answerable when the turn after it is not sent", async () => {
    const { history, updated } = createHistory();
    const thread = createApprovalThreadWithHistory(history);

    await thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    const initializationError = new Error("initialization failed");
    let rejectInitialization!: (error: unknown) => void;
    thread.__internal_setGetInitializePromise(
      () =>
        new Promise<void>((_, reject) => {
          rejectInitialization = reject;
        }),
    );

    const appending = thread.append({
      ...userMessage("and cc my manager"),
      parentId: paused.id,
    });
    await Promise.resolve();
    expect(() =>
      thread.respondToToolApproval({ approvalId: "a1", approved: true }),
    ).toThrow("later messages follow");
    rejectInitialization(initializationError);
    const error = await appending.then(
      () => {
        throw new Error("expected the append to reject");
      },
      (e: unknown) => e,
    );

    expect(isMessageNotSentError(error)).toBe(true);
    expect(thread.messages.map((m) => m.id)).toEqual([
      thread.messages[0]!.id,
      paused.id,
    ]);
    expect(thread.messages[1]).toMatchObject({
      status: { type: "requires-action" },
      content: [{ approval: { id: "a1" } }],
    });
    expect(updated).toEqual([]);

    thread.__internal_setGetInitializePromise(() => undefined);
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("cancels the open approval of a streaming message once a turn follows it", async () => {
    const { history, appended } = createHistory();
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async *run(options) {
          runs.push(options);
          if (runs.length > 1) {
            yield { content: [{ type: "text", text: "stopped" }] };
            return;
          }
          yield { content: [toolCallPart("send_email", { id: "a1" })] };
          await released;
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const streaming = thread.messages[1]!;
    expect(streaming.status?.type).toBe("running");
    await thread.append({ ...userMessage("stop"), parentId: streaming.id });
    release();
    await flush();

    const settled = {
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    };
    expect(runs[1]!.messages[1]).toMatchObject({
      id: streaming.id,
      ...settled,
    });
    expect(thread.getMessageById(streaming.id)?.message).toMatchObject(settled);
    expect(
      appended.find((i) => i.message.id === streaming.id)?.message,
    ).toMatchObject(settled);
  });

  it("cancels a pause that begins after a later turn follows its message", async () => {
    const { history, appended } = createHistory();
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async *run(options) {
          runs.push(options);
          yield { content: [toolCallPart("send_email")] };
          await released;
          yield {
            content: [toolCallPart("send_email")],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const streaming = thread.messages[1]!;
    await thread.append({
      ...userMessage("fyi"),
      parentId: streaming.id,
      startRun: false,
    });
    const later = thread.messages[2]!;
    release();
    await flush();

    const cancelled = { type: "incomplete", reason: "cancelled" };
    expect(thread.getMessageById(streaming.id)?.message.status).toEqual(
      cancelled,
    );
    expect(
      appended.find((i) => i.message.id === streaming.id)?.message.status,
    ).toEqual(cancelled);

    thread.addToolResult({
      messageId: streaming.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.map((m) => m.id)).toEqual([
      thread.messages[0]!.id,
      streaming.id,
      later.id,
    ]);
  });

  it("keeps a streaming message's pause when the turn after it is not sent", async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async *run(options) {
        runs.push(options);
        if (runs.length > 1) {
          yield { content: [{ type: "text", text: "sent" }] };
          return;
        }
        yield { content: [toolCallPart("send_email", { id: "a1" })] };
        await released;
        yield {
          content: [toolCallPart("send_email", { id: "a1" })],
          status: { type: "requires-action", reason: "tool-calls" },
        };
      },
    });

    void thread.append(userMessage("send an email"));
    await flush();
    const streaming = thread.messages[1]!;
    let rejectInitialization!: (error: unknown) => void;
    thread.__internal_setGetInitializePromise(
      () =>
        new Promise<void>((_, reject) => {
          rejectInitialization = reject;
        }),
    );
    const appending = thread.append({
      ...userMessage("fyi"),
      parentId: streaming.id,
      startRun: false,
    });
    release();
    await flush();
    expect(thread.getMessageById(streaming.id)?.message.status?.type).toBe(
      "requires-action",
    );
    rejectInitialization(new Error("initialization failed"));
    await appending.catch(() => {});

    expect(thread.messages).toHaveLength(2);
    thread.__internal_setGetInitializePromise(() => undefined);
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    expect(runs).toHaveLength(2);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("does not continue a run past a turn that waits to be sent", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length > 1)
          return { content: [{ type: "text", text: "done" }] };
        return {
          content: [
            { ...toolCallPart("lookup_weather"), result: { temperature: 21 } },
          ],
          status: { type: "requires-action", reason: "tool-calls" },
        };
      },
    });
    let resolveInitialization!: () => void;
    let appending: Promise<void> | undefined;
    const unsubscribe = thread.subscribe(() => {
      const last = thread.messages.at(-1);
      if (
        appending !== undefined ||
        last?.role !== "assistant" ||
        last.status?.type !== "requires-action"
      )
        return;
      thread.__internal_setGetInitializePromise(
        () =>
          new Promise<void>((resolve) => {
            resolveInitialization = resolve;
          }),
      );
      appending = thread.append({ ...userMessage("wait"), parentId: last.id });
    });

    await thread.append(userMessage("what is the weather"));
    unsubscribe();
    expect(runs).toHaveLength(1);
    resolveInitialization();
    await appending;
    await flush();

    expect(runs).toHaveLength(2);
    expect(runs[1]!.messages.at(-1)).toMatchObject({
      role: "user",
      content: [{ type: "text", text: "wait" }],
    });
    expect(thread.messages).toHaveLength(4);
    expect(thread.messages[1]?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
  });

  it("resumes a result held back by a turn that was not sent", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length === 1) return toolCallResult("send_email");
        return { content: [{ type: "text", text: "sent" }] };
      },
    });

    await thread.append(userMessage("send an email"));
    const paused = thread.messages[1]!;
    let rejectInitialization!: (error: unknown) => void;
    thread.__internal_setGetInitializePromise(
      () =>
        new Promise<void>((_, reject) => {
          rejectInitialization = reject;
        }),
    );
    const appending = thread.append({
      ...userMessage("and cc my manager"),
      parentId: paused.id,
    });
    await Promise.resolve();
    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    expect(runs).toHaveLength(1);
    rejectInitialization(new Error("initialization failed"));
    await appending.catch(() => {});
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages).toHaveLength(2);
    expect(thread.messages[1]).toMatchObject({
      status: { type: "complete" },
      content: [{ result: { sent: true } }, { type: "text", text: "sent" }],
    });
  });

  it("cancels the pause of a followed message whose run lost it to a result", async () => {
    const { history, updated } = createHistory();
    let commit!: () => void;
    const committed = new Promise<void>((resolve) => {
      commit = resolve;
    });
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const human = { ...toolCallPart("send_email"), toolCallId: "call-1" };
    const gated = {
      ...toolCallPart("send_email", { id: "a1" }),
      toolCallId: "call-2",
    };
    const thread = createThread(
      {
        async *run() {
          yield { content: [human] };
          await committed;
          yield {
            content: [human, gated],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          await released;
        },
      },
      { history },
    );

    void thread.append(userMessage("send two emails"));
    await flush();
    const streaming = thread.messages[1]!;
    await thread.append({
      ...userMessage("fyi"),
      parentId: streaming.id,
      startRun: false,
    });
    commit();
    await flush();
    thread.addToolResult({
      messageId: streaming.id,
      toolCallId: "call-1",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    release();
    await flush();

    const settled = {
      id: streaming.id,
      status: { type: "incomplete", reason: "cancelled" },
      content: [
        { result: { sent: true } },
        { approval: { id: "a1", resolution: "cancelled" } },
      ],
    };
    expect(thread.getMessageById(streaming.id)?.message).toMatchObject(settled);
    expect(updated.at(-1)?.message).toMatchObject(settled);
  });

  it("lets a run that paused mid-stream write its message once a follow-up interrupts it", async () => {
    const { history, appended, updated } = createHistory();
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let runs = 0;
    const thread = createThread(
      {
        async *run() {
          runs++;
          if (runs > 1) {
            yield { content: [{ type: "text", text: "noted" }] };
            return;
          }
          yield {
            content: [toolCallPart("send_email", { id: "a1" })],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          await released;
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    expect(paused.status?.type).toBe("requires-action");
    await thread.append({ ...userMessage("never mind"), parentId: paused.id });

    const settled = {
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    };
    expect(appended.filter((i) => i.message.id === paused.id)).toMatchObject([
      { message: settled },
    ]);
    expect(updated.filter((i) => i.message.id === paused.id)).toEqual([]);
    release();
    await flush();

    expect(thread.getMessageById(paused.id)?.message).toMatchObject(settled);
    expect(appended.filter((i) => i.message.id === paused.id)).toHaveLength(1);
    expect(updated.filter((i) => i.message.id === paused.id)).toMatchObject([
      { message: settled },
    ]);
  });

  it("keeps a resumed roundtrip's message when the paused roundtrip it replaced ends late", async () => {
    const { history, updated } = createHistory();
    let releaseFirst!: () => void;
    const firstReleased = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let releaseSecond!: () => void;
    const secondReleased = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    let runs = 0;
    const thread = createThread(
      {
        async *run() {
          runs++;
          if (runs === 1) {
            yield {
              content: [toolCallPart("send_email")],
              status: { type: "requires-action", reason: "tool-calls" },
            };
            await firstReleased;
            return;
          }
          yield { content: [{ type: "text", text: "sending" }] };
          await secondReleased;
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();
    releaseFirst();
    await flush();
    await thread.append({
      ...userMessage("fyi"),
      parentId: paused.id,
      startRun: false,
    });
    releaseSecond();
    await flush();

    const completed = {
      status: { type: "complete" },
      content: [{ result: { sent: true } }, { type: "text", text: "sending" }],
    };
    expect(thread.getMessageById(paused.id)?.message).toMatchObject(completed);
    expect(updated.at(-1)?.message).toMatchObject({
      id: paused.id,
      ...completed,
    });
  });

  it("hands the next run a cancelled copy of a paused message whose roundtrip is still open", async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async *run(options) {
        runs.push(options);
        if (runs.length > 1) {
          yield { content: [{ type: "text", text: "noted" }] };
          return;
        }
        yield {
          content: [toolCallPart("send_email", { id: "a1" })],
          status: { type: "requires-action", reason: "tool-calls" },
        };
        await released;
      },
    });

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    await thread.startRun({
      parentId: paused.id,
      sourceId: null,
      runConfig: {},
    });
    release();
    await flush();

    const settled = {
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    };
    expect(runs[1]!.messages.at(-1)).toMatchObject({
      id: paused.id,
      ...settled,
    });
    expect(thread.getMessageById(paused.id)?.message).toMatchObject(settled);
  });

  it("leaves a follow-up to the roundtrip that resumed the message", async () => {
    let releaseFirst!: () => void;
    const firstReleased = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let releaseSecond!: () => void;
    const secondReleased = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    let runs = 0;
    const thread = createThread({
      async *run() {
        runs++;
        if (runs === 1) {
          yield {
            content: [toolCallPart("send_email")],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          await firstReleased;
          return;
        }
        yield { content: [{ type: "text", text: "sending" }] };
        await secondReleased;
        yield { content: [{ type: "text", text: "sending, done" }] };
      },
    });

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();
    await thread.append({
      ...userMessage("fyi"),
      parentId: paused.id,
      startRun: false,
    });
    releaseFirst();
    await flush();
    releaseSecond();
    await flush();

    expect(thread.getMessageById(paused.id)?.message).toMatchObject({
      status: { type: "complete" },
      content: [
        { result: { sent: true } },
        { type: "text", text: "sending, done" },
      ],
    });
  });

  it("forgets a follow-up recorded before an import replaces the message", async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async *run(options) {
        runs.push(options);
        if (runs.length > 1) {
          yield {
            content: [
              {
                ...toolCallPart("send_email", { id: "a2" }),
                toolCallId: "call-2",
              },
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          return;
        }
        yield {
          content: [toolCallPart("send_email", { id: "a1" })],
          status: { type: "requires-action", reason: "tool-calls" },
        };
        await released;
      },
    });

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    const snapshot = structuredClone(thread.export());
    await thread.append({
      ...userMessage("fyi"),
      parentId: paused.id,
      startRun: false,
    });
    thread.import(snapshot);
    release();
    await flush();

    expect(thread.getMessageById(paused.id)?.message).toMatchObject({
      status: { type: "requires-action" },
      content: [{ approval: { id: "a1" } }],
    });
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    expect(runs).toHaveLength(2);
    expect(thread.getMessageById(paused.id)?.message).toMatchObject({
      status: { type: "requires-action" },
      content: [
        { approval: { id: "a1", approved: true } },
        { approval: { id: "a2" } },
      ],
    });
  });

  it("cancels a restored pause a turn follows while an older roundtrip on it hangs", async () => {
    const thread = createThread({
      async *run() {
        yield {
          content: [toolCallPart("send_email", { id: "a1" })],
          status: { type: "requires-action", reason: "tool-calls" },
        };
        await new Promise<void>(() => {});
      },
    });

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    const snapshot = structuredClone(thread.export());
    thread.import(snapshot);
    await thread.append({
      ...userMessage("never mind"),
      parentId: paused.id,
      startRun: false,
    });

    expect(thread.getMessageById(paused.id)?.message).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    });
  });

  it("writes a result a subscriber adds while a followed message settles", async () => {
    const stored = new Map<string, ExportedMessageRepositoryItem>();
    const history = {
      async load() {
        return { messages: [] };
      },
      async append(item: ExportedMessageRepositoryItem) {
        stored.set(item.message.id, item);
      },
      async update(item: ExportedMessageRepositoryItem) {
        stored.set(item.message.id, item);
      },
    };
    let commit!: () => void;
    const committed = new Promise<void>((resolve) => {
      commit = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield { content: [toolCallPart("send_email")] };
          await committed;
          yield {
            content: [toolCallPart("send_email")],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const streaming = thread.messages[1]!;
    await thread.append({
      ...userMessage("fyi"),
      parentId: streaming.id,
      startRun: false,
    });
    const unsubscribe = thread.subscribe(() => {
      const message = thread.getMessageById(streaming.id)?.message;
      const [call] = message?.content ?? [];
      if (
        message?.status?.type === "incomplete" &&
        call?.type === "tool-call" &&
        call.result === undefined
      ) {
        thread.addToolResult({
          messageId: streaming.id,
          toolCallId: "call-send_email",
          toolName: "send_email",
          result: { sent: true },
          isError: false,
        });
      }
    });
    commit();
    await flush();
    unsubscribe();

    expect(stored.get(streaming.id)?.message).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ result: { sent: true } }],
    });
  });

  it("stores a result without resuming while the turn after it waits to be sent", async () => {
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread({
      async run(options) {
        runs.push(options);
        if (runs.length === 1) return toolCallResult("send_email");
        return { content: [{ type: "text", text: "done" }] };
      },
    });

    await thread.append(userMessage("send an email"));
    const paused = thread.messages[1]!;
    let resolveInitialization!: () => void;
    thread.__internal_setGetInitializePromise(
      () =>
        new Promise<void>((resolve) => {
          resolveInitialization = resolve;
        }),
    );

    const appending = thread.append({
      ...userMessage("and cc my manager"),
      parentId: paused.id,
    });
    await Promise.resolve();
    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    resolveInitialization();
    await appending;
    await flush();

    expect(runs).toHaveLength(2);
    expect(thread.messages).toHaveLength(4);
    expect(thread.messages[1]).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ result: { sent: true } }],
    });
  });

  it("cancels a pause when a run starts after it", async () => {
    const { history, updated } = createHistory();
    const thread = createApprovalThreadWithHistory(history);

    await thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    await thread.startRun({
      parentId: paused.id,
      sourceId: null,
      runConfig: {},
    });
    await flush();

    expect(thread.messages).toHaveLength(3);
    expect(thread.messages[1]).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    });
    expect(updated.map((i) => i.message.id)).toEqual([paused.id]);
  });

  it("cancels the open approval of a stopped run when a voice transcript follows it", async () => {
    const { history, updated } = createHistory();
    let emitTranscript!: VoiceSessionHelpers["emitTranscript"];
    const stopped: ExportedMessageRepositoryItem = {
      parentId: null,
      message: {
        id: "stopped",
        role: "assistant",
        content: [toolCallPart("send_email", { id: "a1" })],
        status: { type: "incomplete", reason: "cancelled" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    };
    const thread = createThread(
      {
        async run() {
          return { content: [] };
        },
      },
      {
        history: {
          ...history,
          async load() {
            return { headId: "stopped", messages: [stopped] };
          },
        },
        voice: {
          connect: (options) =>
            createVoiceSession(options, async (helpers) => {
              emitTranscript = helpers.emitTranscript;
              return { disconnect: vi.fn(), mute: vi.fn(), unmute: vi.fn() };
            }),
        },
      },
    );

    await thread.__internal_load();
    thread.connectVoice();
    await flush();
    emitTranscript({ role: "user", text: "never mind", isFinal: true });
    await flush();

    expect(thread.messages).toHaveLength(2);
    expect(thread.messages[0]).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    });
    expect(updated.map((i) => i.message.id)).toEqual(["stopped"]);
  });

  const createLateHistory = () => {
    const stored: ExportedMessageRepositoryItem[] = [];
    const commits: (() => void)[] = [];
    const history = {
      async load() {
        return { messages: [...stored] };
      },
      append(item: ExportedMessageRepositoryItem) {
        return new Promise<void>((resolve) => {
          commits.push(() => {
            stored.push(item);
            resolve();
          });
        });
      },
    };
    const drain = async () => {
      await flush();
      while (commits.length > 0) {
        commits.pop()!();
        await flush();
      }
    };
    return { history, stored, drain };
  };

  const reload = async (items: ExportedMessageRepositoryItem[]) => {
    const thread = createThread(
      {
        async run() {
          return { content: [] };
        },
      },
      {
        history: {
          async load() {
            return { messages: items };
          },
          async append() {},
        },
      },
    );
    await thread.__internal_load();
    return thread.messages.map((m) => m.id);
  };

  it("appends a pause the history never stored once a later turn follows it", async () => {
    const { history, appended } = createHistory({ update: false });
    const thread = createApprovalThreadWithHistory(history);

    await thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    expect(appended.some((i) => i.message.id === paused.id)).toBe(false);
    await thread.append({
      ...userMessage("and cc my manager"),
      parentId: paused.id,
    });
    await flush();

    const ids = thread.messages.map((m) => m.id);
    expect(appended.map((i) => i.message.id)).toEqual(ids);
    expect(appended[1]?.message).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    });
    expect(await reload(appended)).toEqual(ids);
  });

  it("reloads a turn the history stored before the pause it follows", async () => {
    const { history, stored, drain } = createLateHistory();
    const thread = createApprovalThreadWithHistory(history);

    void thread.append(userMessage("send an email"));
    await drain();
    const paused = thread.messages[1]!;
    void thread.append({
      ...userMessage("and cc my manager"),
      parentId: paused.id,
    });
    await drain();

    const ids = thread.messages.map((m) => m.id);
    expect(ids).toHaveLength(4);
    expect(stored.map((i) => i.message.id)).not.toEqual(ids);
    expect(await reload(stored)).toEqual(ids);
  });

  it("resolves a turn after a pause once the settled pause is stored", async () => {
    const stored: ExportedMessageRepositoryItem[] = [];
    let pausedId: string | undefined;
    let releasePause: (() => void) | undefined;
    const thread = createApprovalThreadWithHistory({
      async load() {
        return { messages: [...stored] };
      },
      async append(item) {
        if (item.message.id === pausedId) {
          await new Promise<void>((resolve) => {
            releasePause = resolve;
          });
        }
        stored.push(item);
      },
    });

    await thread.append(userMessage("send an email"));
    await flush();
    pausedId = thread.messages[1]!.id;
    let sent = false;
    const followUp = thread
      .append({ ...userMessage("and cc my manager"), parentId: pausedId })
      .then(() => {
        sent = true;
      });
    await flush();

    expect(sent).toBe(false);
    releasePause?.();
    await followUp;
    expect(await reload(stored)).toEqual(thread.messages.map((m) => m.id));
  });

  it("rejects a turn after a pause when the settled pause cannot be stored", async () => {
    const failure = new Error("history unavailable");
    let pausedId: string | undefined;
    const thread = createApprovalThreadWithHistory({
      async load() {
        return { messages: [] };
      },
      async append(item) {
        if (item.message.id === pausedId) throw failure;
      },
    });

    await thread.append(userMessage("send an email"));
    await flush();
    pausedId = thread.messages[1]!.id;

    await expect(
      thread.append({
        ...userMessage("and cc my manager"),
        parentId: pausedId,
      }),
    ).rejects.toBe(failure);
  });

  it("rejects a run started after a pause when the settled pause cannot be stored", async () => {
    const failure = new Error("history unavailable");
    let pausedId: string | undefined;
    const thread = createApprovalThreadWithHistory({
      async load() {
        return { messages: [] };
      },
      async append(item) {
        if (item.message.id === pausedId) throw failure;
      },
    });

    await thread.append(userMessage("send an email"));
    await flush();
    pausedId = thread.messages[1]!.id;

    await expect(
      thread.startRun({ parentId: pausedId, sourceId: null, runConfig: {} }),
    ).rejects.toBe(failure);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("resolves a run started after a pause once the settled pause is stored", async () => {
    const stored: string[] = [];
    let pausedId: string | undefined;
    let releasePause: (() => void) | undefined;
    const thread = createApprovalThreadWithHistory({
      async load() {
        return { messages: [] };
      },
      async append(item) {
        if (item.message.id === pausedId) {
          await new Promise<void>((resolve) => {
            releasePause = resolve;
          });
        }
        stored.push(item.message.id);
      },
    });

    await thread.append(userMessage("send an email"));
    await flush();
    pausedId = thread.messages[1]!.id;
    let ran = false;
    const run = thread
      .startRun({ parentId: pausedId, sourceId: null, runConfig: {} })
      .then(() => {
        ran = true;
      });
    await flush();

    expect(ran).toBe(false);
    releasePause?.();
    await run;
    expect(stored).toContain(pausedId);
  });

  it("does not append again a pause a history without update already stores", async () => {
    const { history, appended } = createHistory({ update: false });
    const stopped: ExportedMessageRepositoryItem = {
      parentId: null,
      message: {
        id: "stopped",
        role: "assistant",
        content: [toolCallPart("send_email", { id: "a1" })],
        status: { type: "requires-action", reason: "tool-calls" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    };
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      {
        history: {
          ...history,
          async load() {
            return { headId: "stopped", messages: [stopped] };
          },
        },
      },
    );

    await thread.__internal_load();
    await thread.append({ ...userMessage("try again"), parentId: "stopped" });
    await flush();

    expect(thread.messages[0]).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [{ approval: { id: "a1", resolution: "cancelled" } }],
    });
    expect(appended.some((i) => i.message.id === "stopped")).toBe(false);
  });

  it("appends a withheld pause once after its resumed run ends with an approval open", async () => {
    const { history, appended } = createHistory({ update: false });
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1)
            return toolCallResult("send_email", { id: "a1" });
          return {
            content: [toolCallPart("send_sms", { id: "a2" })],
            status: { type: "incomplete", reason: "length" },
          };
        },
      },
      { history },
    );

    await thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    expect(appended.filter((i) => i.message.id === paused.id)).toHaveLength(1);
    await thread.append({
      ...userMessage("and text me"),
      parentId: paused.id,
    });
    await flush();

    expect(thread.messages[1]?.content).toContainEqual(
      expect.objectContaining({
        approval: { id: "a2", resolution: "cancelled" },
      }),
    );
    expect(appended.filter((i) => i.message.id === paused.id)).toHaveLength(1);
  });

  it("does not append again a loaded pause whose resumed run pauses again", async () => {
    const { history, appended } = createHistory({ update: false });
    const loaded: ExportedMessageRepositoryItem = {
      parentId: null,
      message: {
        id: "loaded",
        role: "assistant",
        content: [toolCallPart("send_email", { id: "a1" })],
        status: { type: "requires-action", reason: "tool-calls" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    };
    const thread = createThread(
      {
        async run() {
          return toolCallResult("deploy", { id: "a2" });
        },
      },
      {
        history: {
          ...history,
          async load() {
            return { headId: "loaded", messages: [loaded] };
          },
        },
      },
    );

    await thread.__internal_load();
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    expect(thread.messages[0]?.status?.type).toBe("requires-action");
    await thread.append({ ...userMessage("never mind"), parentId: "loaded" });
    await flush();

    expect(thread.messages[0]?.status).toEqual({
      type: "incomplete",
      reason: "cancelled",
    });
    expect(appended.some((i) => i.message.id === "loaded")).toBe(false);
  });

  it("appends a pause its run lost to a tool result once a later turn follows it", async () => {
    const { history, appended } = createHistory({ update: false });
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield {
            content: [
              toolCallPart("send_email"),
              toolCallPart("deploy", { id: "a1" }),
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          await released;
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email and deploy"));
    await flush();
    const paused = thread.messages[1]!;
    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: "sent",
      isError: false,
    });
    void thread.append({
      ...userMessage("skip the deploy"),
      parentId: paused.id,
      startRun: false,
    });
    await flush();
    release();
    await flush();

    const stored = appended.filter((i) => i.message.id === paused.id);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.message).toMatchObject({
      status: { type: "incomplete", reason: "cancelled" },
      content: [
        { toolCallId: "call-send_email", result: "sent" },
        { approval: { id: "a1", resolution: "cancelled" } },
      ],
    });
  });

  it("rejects a turn after an in-flight pause when the settled pause cannot be stored", async () => {
    const failure = new Error("history unavailable");
    let pausedId: string | undefined;
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield {
            content: [
              toolCallPart("send_email"),
              toolCallPart("deploy", { id: "a1" }),
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          await released;
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          async append(item) {
            if (item.message.id === pausedId) throw failure;
          },
        },
      },
    );

    const first = thread.append(userMessage("send an email and deploy"));
    await flush();
    pausedId = thread.messages[1]!.id;
    thread.addToolResult({
      messageId: pausedId,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: "sent",
      isError: false,
    });
    await expect(
      thread.append({
        ...userMessage("skip the deploy"),
        parentId: pausedId,
        startRun: false,
      }),
    ).rejects.toBe(failure);
    release();

    await expect(first).resolves.toBeUndefined();
  });

  it("rewrites a pause its run lost to a tool result once a later turn follows it", async () => {
    const { history, appended, updated } = createHistory();
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield {
            content: [
              toolCallPart("send_email"),
              toolCallPart("deploy", { id: "a1" }),
            ],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          await released;
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email and deploy"));
    await flush();
    const paused = thread.messages[1]!;
    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: "sent",
      isError: false,
    });
    void thread.append({
      ...userMessage("skip the deploy"),
      parentId: paused.id,
      startRun: false,
    });
    await flush();
    release();
    await flush();

    expect(appended.filter((i) => i.message.id === paused.id)).toMatchObject([
      {
        message: {
          status: { type: "requires-action", reason: "tool-calls" },
          content: [
            { toolCallId: "call-send_email", result: "sent" },
            { approval: { id: "a1" } },
          ],
        },
      },
    ]);
    const settled = {
      message: {
        id: paused.id,
        status: { type: "incomplete", reason: "cancelled" },
        content: [
          { toolCallId: "call-send_email", result: "sent" },
          { approval: { id: "a1", resolution: "cancelled" } },
        ],
      },
    };
    expect(updated).toMatchObject([settled, settled]);
  });

  it("keeps the append-only behavior for adapters without update", async () => {
    const { history, appended } = createHistory({ update: false });
    const thread = createApprovalThreadWithHistory(history);

    await thread.append(userMessage("send an email"));
    await flush();

    expect(appended.some((i) => i.message.role === "assistant")).toBe(false);

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    const assistants = appended.filter((i) => i.message.role === "assistant");
    expect(assistants).toHaveLength(1);
    expect(assistants[0]?.message.status?.type).toBe("complete");
  });

  it("rewrites a restored paused message instead of appending a duplicate", async () => {
    const { history, appended, updated } = createHistory();
    const runs: ChatModelRunOptions[] = [];
    const paused: ExportedMessageRepositoryItem = {
      parentId: null,
      message: {
        id: "restored",
        role: "assistant",
        content: [toolCallPart("send_email", { id: "a1" })],
        status: { type: "requires-action", reason: "tool-calls" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    };
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      {
        history: {
          ...history,
          async load() {
            return { headId: "restored", messages: [paused] };
          },
        },
      },
    );

    thread.__internal_load();
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(1);
    expect(appended).toHaveLength(0);
    expect(updated.at(-1)?.message.id).toBe("restored");
    expect(updated.at(-1)?.message.status?.type).toBe("complete");
  });

  it("still appends a restored paused message when the adapter cannot update", async () => {
    const { history, appended } = createHistory({ update: false });
    const paused: ExportedMessageRepositoryItem = {
      parentId: null,
      message: {
        id: "restored",
        role: "assistant",
        content: [toolCallPart("send_email", { id: "a1" })],
        status: { type: "requires-action", reason: "tool-calls" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    };
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      {
        history: {
          ...history,
          async load() {
            return { headId: "restored", messages: [paused] };
          },
        },
      },
    );

    thread.__internal_load();
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(appended).toHaveLength(1);
    expect(appended[0]?.message.id).toBe("restored");
    expect(appended[0]?.message.status?.type).toBe("complete");
  });

  it("appends a resumed pause again when a later run started while its roundtrip is still open", async () => {
    const { history, appended } = createHistory({ update: false });
    const paused: ExportedMessageRepositoryItem = {
      parentId: null,
      message: {
        id: "restored",
        role: "assistant",
        content: [toolCallPart("send_email", { id: "a1" })],
        status: { type: "requires-action", reason: "tool-calls" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    };
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield toolCallResult("send_sms", { id: "a2" });
          await released;
        },
      },
      {
        history: {
          ...history,
          async load() {
            return { headId: "restored", messages: [paused] };
          },
        },
      },
    );

    thread.__internal_load();
    await flush();
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    void thread.startRun({ parentId: null, sourceId: null, runConfig: {} });
    await flush();
    void thread.append({
      ...userMessage("never mind"),
      parentId: "restored",
      startRun: false,
    });
    await flush();

    try {
      const restored = appended.findIndex((i) => i.message.id === "restored");
      const child = appended.findIndex((i) => i.parentId === "restored");
      expect(restored).toBeGreaterThanOrEqual(0);
      expect(restored).toBeLessThan(child);
    } finally {
      release();
    }
  });

  it("appends a resumed pause again before a turn that follows it while its run is open", async () => {
    const { history, appended } = createHistory({ update: false });
    const paused: ExportedMessageRepositoryItem = {
      parentId: null,
      message: {
        id: "restored",
        role: "assistant",
        content: [toolCallPart("send_email", { id: "a1" })],
        status: { type: "requires-action", reason: "tool-calls" },
        createdAt: new Date(),
        metadata: {
          unstable_state: null,
          unstable_annotations: [],
          unstable_data: [],
          steps: [],
          custom: {},
        },
      },
    };
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const thread = createThread(
      {
        async *run() {
          yield toolCallResult("send_sms", { id: "a2" });
          await released;
        },
      },
      {
        history: {
          ...history,
          async load() {
            return { headId: "restored", messages: [paused] };
          },
        },
      },
    );

    thread.__internal_load();
    await flush();
    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();
    void thread.append({
      ...userMessage("never mind"),
      parentId: "restored",
      startRun: false,
    });
    await flush();

    try {
      expect(appended.map((i) => i.message.id)).toEqual([
        "restored",
        thread.messages.at(-1)!.id,
      ]);
      expect(appended[0]?.message).toMatchObject({
        status: { type: "incomplete", reason: "cancelled" },
        content: expect.arrayContaining([
          expect.objectContaining({
            approval: expect.objectContaining({
              id: "a2",
              resolution: "cancelled",
            }),
          }),
        ]),
      });
    } finally {
      release();
    }
  });

  it.each([
    { outcome: "fulfilled", rejectAppend: false, rejectDelete: false },
    { outcome: "rejected", rejectAppend: true, rejectDelete: false },
    {
      outcome: "fulfilled with a rejected compensating delete",
      rejectAppend: false,
      rejectDelete: true,
    },
  ])(
    "deletes a paused message again after its pending append settles ($outcome)",
    async ({ rejectAppend, rejectDelete }) => {
      const { history } = createHistory({ update: false });
      const stored = new Set<string>();
      const appendError = new Error("append failed");
      let releaseAppend!: () => void;
      const appended = new Promise<void>((resolve) => {
        releaseAppend = resolve;
      });
      const deleteMessages = vi.fn(
        async (items: ExportedMessageRepositoryItem[]) => {
          if (rejectDelete && deleteMessages.mock.calls.length === 2) {
            throw new Error("delete failed");
          }
          for (const item of items) stored.delete(item.message.id);
        },
      );
      const thread = createApprovalThreadWithHistory({
        ...history,
        async append(item) {
          if (item.message.role === "assistant") await appended;
          stored.add(item.message.id);
          if (rejectAppend && item.message.role === "assistant") {
            throw appendError;
          }
        },
        delete: deleteMessages,
      });
      const historyWriteError = vi.fn();
      thread.unstable_on("historyWriteError", historyWriteError);
      const log = vi.spyOn(console, "error").mockImplementation(() => {});

      await thread.append(userMessage("send an email"));
      const [question, paused] = thread.messages;
      const followUp = thread
        .append({
          ...userMessage("never mind"),
          parentId: paused!.id,
          startRun: false,
        })
        .catch((error: unknown) => error);
      const deletion = thread.deleteMessage(paused!.id);

      expect(deleteMessages).toHaveBeenCalledExactlyOnceWith([
        {
          parentId: question!.id,
          message: thread.getMessageById(paused!.id)!.message,
        },
      ]);
      await deletion;
      expect(thread.getMessageById(paused!.id)).toBeUndefined();
      releaseAppend();
      expect(await followUp).toBe(rejectAppend ? appendError : undefined);
      await flush();

      expect(deleteMessages).toHaveBeenCalledTimes(2);
      expect(deleteMessages.mock.calls[1]![0]).toBe(
        deleteMessages.mock.calls[0]![0],
      );
      if (!rejectDelete) {
        expect(stored.has(paused!.id)).toBe(false);
        expect(stored).toEqual(new Set(thread.messages.map((m) => m.id)));
        if (rejectAppend) {
          expect(historyWriteError).toHaveBeenCalledExactlyOnceWith({
            operation: "append",
            messageIds: [paused!.id],
            message: appendError.message,
            error: appendError,
          });
          expect(log).toHaveBeenCalled();
        }
      } else {
        expect(stored.has(paused!.id)).toBe(true);
        expect(thread.getMessageById(paused!.id)).toBeUndefined();
        expect(historyWriteError).toHaveBeenCalledExactlyOnceWith({
          operation: "delete",
          messageIds: [paused!.id],
          message: "delete failed",
          error: expect.any(Error),
        });
        expect(log).toHaveBeenCalled();
      }
    },
  );

  it("sends one delete when the same message is deleted again while the first is in flight", async () => {
    const { history } = createHistory();
    let releaseDelete!: () => void;
    const deleted = new Promise<void>((resolve) => {
      releaseDelete = resolve;
    });
    const deleteMessages = vi.fn(() => deleted);
    const thread = createApprovalThreadWithHistory({
      ...history,
      delete: deleteMessages,
    });

    await thread.append(userMessage("send an email"));
    const paused = thread.messages[1]!;
    const first = thread.deleteMessage(paused.id);
    const second = thread.deleteMessage(paused.id);
    releaseDelete();
    await Promise.all([first, second]);

    expect(deleteMessages).toHaveBeenCalledOnce();
    expect(thread.getMessageById(paused.id)).toBeUndefined();
  });

  it("does not send the compensating delete for a message an import restored", async () => {
    const { history } = createHistory({ update: false });
    let releaseAppend!: () => void;
    const appended = new Promise<void>((resolve) => {
      releaseAppend = resolve;
    });
    const deleteMessages = vi.fn(async () => {});
    const thread = createApprovalThreadWithHistory({
      ...history,
      async append(item) {
        if (item.message.role === "assistant") await appended;
        return history.append(item);
      },
      delete: deleteMessages,
    });

    await thread.append(userMessage("send an email"));
    const paused = thread.messages[1]!;
    const snapshot = thread.export();
    void thread
      .append({
        ...userMessage("never mind"),
        parentId: paused.id,
        startRun: false,
      })
      .catch(() => {});
    await thread.deleteMessage(paused.id);
    thread.import(snapshot);
    releaseAppend();
    await flush();

    expect(deleteMessages).toHaveBeenCalledOnce();
    expect(thread.getMessageById(paused.id)).toBeDefined();
  });

  it("resolves a delete and skips a follow-up write while an earlier append never settles", async () => {
    vi.useFakeTimers();
    try {
      const { history, updated } = createHistory();
      let notifyAppend!: () => void;
      const appendStarted = new Promise<void>((resolve) => {
        notifyAppend = resolve;
      });
      const deleteMessages = vi.fn(async () => {});
      const thread = createApprovalThreadWithHistory({
        ...history,
        append(item) {
          if (item.message.role === "assistant") {
            notifyAppend();
            return new Promise<void>(() => {});
          }
          return history.append(item);
        },
        delete: deleteMessages,
      });

      void thread.append(userMessage("send an email"));
      await appendStarted;
      const paused = thread.messages[1]!;
      const deletion = thread.deleteMessage(paused.id).then(() => "deleted");
      expect(deleteMessages).toHaveBeenCalledOnce();
      const followUp = thread
        .append({
          ...userMessage("never mind"),
          parentId: paused.id,
          startRun: false,
        })
        .then(() => "appended");

      await vi.runAllTimersAsync();

      expect(await Promise.race([deletion, Promise.resolve("pending")])).toBe(
        "deleted",
      );
      expect(await Promise.race([followUp, Promise.resolve("pending")])).toBe(
        "appended",
      );
      expect(thread.getMessageById(paused.id)).toBeUndefined();
      expect(deleteMessages).toHaveBeenCalledOnce();
      expect(updated).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("skips feedback writes after a delete is issued until import restores the message", async () => {
    const { history, updated } = createHistory();
    let releaseDelete!: () => void;
    const deleted = new Promise<void>((resolve) => {
      releaseDelete = resolve;
    });
    const deleteMessages = vi.fn(() => deleted);
    const thread = createApprovalThreadWithHistory({
      ...history,
      delete: deleteMessages,
    });

    await thread.append(userMessage("send an email"));
    const paused = thread.messages[1]!;
    const snapshot = thread.export();
    const deletion = thread.deleteMessage(paused.id);
    expect(deleteMessages).toHaveBeenCalledOnce();
    thread.submitFeedback({ messageId: paused.id, type: "positive" });
    const writesDuringDelete = [...updated];
    expect(thread.getMessageById(paused.id)).toBeDefined();

    releaseDelete();
    await deletion;
    expect(thread.getMessageById(paused.id)).toBeUndefined();
    thread.import(snapshot);
    thread.submitFeedback({ messageId: paused.id, type: "negative" });
    await flush();

    expect(updated.at(-1)?.message).toMatchObject({
      id: paused.id,
      metadata: { submittedFeedback: { type: "negative" } },
    });
    expect(writesDuringDelete).toEqual([]);
    expect(updated).toHaveLength(1);
    expect(deleteMessages).toHaveBeenCalledOnce();
  });

  it("issues the writes a rejected delete suppressed, and later ones", async () => {
    const { history, updated } = createHistory();
    const deleteError = new Error("delete failed");
    let rejectDelete!: (error: Error) => void;
    const deleted = new Promise<void>((_, reject) => {
      rejectDelete = reject;
    });
    const deleteMessages = vi.fn(() => deleted);
    const thread = createApprovalThreadWithHistory({
      ...history,
      delete: deleteMessages,
    });

    await thread.append(userMessage("send an email"));
    const paused = thread.messages[1]!;
    const deletion = thread.deleteMessage(paused.id);
    thread.submitFeedback({ messageId: paused.id, type: "positive" });
    const writesDuringDelete = [...updated];
    rejectDelete(deleteError);
    await expect(deletion).rejects.toBe(deleteError);
    await flush();
    expect(thread.getMessageById(paused.id)).toBeDefined();
    expect(writesDuringDelete).toEqual([]);
    expect(updated.at(-1)?.message).toMatchObject({
      id: paused.id,
      metadata: { submittedFeedback: { type: "positive" } },
    });

    thread.submitFeedback({ messageId: paused.id, type: "negative" });
    await flush();

    expect(updated.at(-1)?.message).toMatchObject({
      id: paused.id,
      metadata: { submittedFeedback: { type: "negative" } },
    });
    expect(updated).toHaveLength(2);
    expect(deleteMessages).toHaveBeenCalledOnce();
  });

  it("appends a message a rejected delete suppressed to an append-only history", async () => {
    const { history, appended } = createHistory({ update: false });
    const deleteError = new Error("delete failed");
    let rejectDelete!: (error: Error) => void;
    const deleted = new Promise<void>((_, reject) => {
      rejectDelete = reject;
    });
    const deleteMessages = vi.fn(() => deleted);
    const thread = createApprovalThreadWithHistory({
      ...history,
      delete: deleteMessages,
    });

    await thread.append(userMessage("send an email"));
    const paused = thread.messages[1]!;
    expect(appended.map(({ message }) => message.id)).not.toContain(paused.id);
    const deletion = thread.deleteMessage(paused.id);
    await thread
      .append({
        ...userMessage("never mind"),
        parentId: paused.id,
        startRun: false,
      })
      .catch(() => {});
    expect(appended.map(({ message }) => message.id)).not.toContain(paused.id);

    rejectDelete(deleteError);
    await expect(deletion).rejects.toBe(deleteError);
    await flush();

    expect(appended.map(({ message }) => message.id)).toContain(paused.id);
    expect(thread.getMessageById(paused.id)).toBeDefined();
  });

  it("keeps a paused message cancelled after the follow-up that ended it is deleted", async () => {
    const { history, appended } = createHistory({ update: false });
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let runs = 0;
    const thread = createThread(
      {
        async *run() {
          runs++;
          yield {
            content: [toolCallPart("send_email")],
            status: { type: "requires-action", reason: "tool-calls" },
          };
          await released;
        },
      },
      { history: { ...history, async delete() {} } },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    await thread.append({
      ...userMessage("fyi"),
      parentId: paused.id,
      startRun: false,
    });
    await thread.deleteMessage(thread.messages.at(-1)!.id);
    thread.addToolResult({
      messageId: paused.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();
    release();
    await flush();

    const cancelled = { status: { type: "incomplete", reason: "cancelled" } };
    expect(runs).toBe(1);
    expect(thread.getMessageById(paused.id)?.message).toMatchObject({
      ...cancelled,
      content: [{ result: { sent: true } }],
    });
    expect(
      appended.filter((i) => i.message.id === paused.id).at(-1)?.message,
    ).toMatchObject(cancelled);
  });

  it("rejects an approval answer after the follow-up turn that ended its pause is deleted", async () => {
    const { history } = createHistory();
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let runs = 0;
    const thread = createThread(
      {
        async *run() {
          runs++;
          if (runs === 1) {
            yield {
              content: [toolCallPart("send_email", { id: "a1" })],
              status: { type: "requires-action", reason: "tool-calls" },
            };
            await released;
            return;
          }
          yield { content: [{ type: "text", text: "noted" }] };
        },
      },
      { history: { ...history, async delete() {} } },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    await thread.append({ ...userMessage("fyi"), parentId: paused.id });
    const [, , followUp, reply] = thread.messages;
    await thread.deleteMessage(reply!.id);
    await thread.deleteMessage(followUp!.id);

    try {
      expect(() =>
        thread.respondToToolApproval({ approvalId: "a1", approved: true }),
      ).toThrow(
        "Tried to respond to a tool approval that was cancelled or expired",
      );
      expect(runs).toBe(2);
    } finally {
      release();
    }
  });

  it("stores a result added while a turn's start follows the message without resuming it", async () => {
    const { history, appended } = createHistory({ update: false });
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let pausedId: string | undefined;
    let resumes = 0;
    const thread = createThread(
      {
        async *run(options) {
          if (pausedId === undefined) {
            yield {
              content: [toolCallPart("send_email")],
              status: { type: "requires-action", reason: "tool-calls" },
            };
            await released;
            return;
          }
          if (options.unstable_assistantMessageId === pausedId) {
            resumes++;
            return;
          }
          yield { content: [{ type: "text", text: "noted" }] };
        },
      },
      { history },
    );

    void thread.append(userMessage("send an email"));
    await flush();
    const paused = thread.messages[1]!;
    pausedId = paused.id;
    let added = false;
    thread.unstable_on("runStart", () => {
      if (added) return;
      added = true;
      thread.addToolResult({
        messageId: paused.id,
        toolCallId: "call-send_email",
        toolName: "send_email",
        result: { sent: true },
        isError: false,
      });
    });
    await thread.startRun({
      parentId: paused.id,
      sourceId: null,
      runConfig: {},
    });
    const child = thread.messages.at(-1)!;
    release();
    await flush();

    const ids = appended.map((i) => i.message.id);
    expect(resumes).toBe(0);
    expect(thread.getMessageById(paused.id)?.message).toMatchObject({
      content: [{ result: { sent: true } }],
    });
    expect(child.id).not.toBe(paused.id);
    expect(ids).toContain(child.id);
    expect(ids.lastIndexOf(paused.id)).toBeLessThan(ids.indexOf(child.id));
  });

  it("persists a partial approval decision while another tool call is still pending", async () => {
    const { history, updated } = createHistory();
    const runs: ChatModelRunOptions[] = [];
    const twoPendingApprovals: ChatModelRunResult = {
      content: [
        { ...toolCallPart("send_email", { id: "a1" }), toolCallId: "call-1" },
        { ...toolCallPart("send_email", { id: "a2" }), toolCallId: "call-2" },
      ],
      status: { type: "requires-action", reason: "tool-calls" },
    };
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1) return twoPendingApprovals;
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("send two emails"));
    await flush();

    const assistant = thread.messages.at(-1)!;
    expect(assistant.status?.type).toBe("requires-action");

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    // The second approval is still pending, so the run must not resume yet —
    // but the first decision has to survive a refresh in the meantime.
    expect(runs).toHaveLength(1);
    const persisted = updated
      .at(-1)
      ?.message.content.find(
        (c) => c.type === "tool-call" && c.toolCallId === "call-1",
      );
    expect(
      persisted?.type === "tool-call" && persisted.approval?.approved,
    ).toBe(true);
  });

  it("persists a partial tool result while another human tool call is still pending", async () => {
    const { history, updated } = createHistory();
    const runs: ChatModelRunOptions[] = [];
    const twoHumanTools: ChatModelRunResult = {
      content: [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "send_email",
          args: {},
          argsText: "{}",
        },
        {
          type: "tool-call",
          toolCallId: "call-2",
          toolName: "send_email",
          args: {},
          argsText: "{}",
        },
      ],
      status: { type: "requires-action", reason: "tool-calls" },
    };
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1) return twoHumanTools;
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("send two emails"));
    await flush();

    const assistant = thread.messages.at(-1)!;

    thread.addToolResult({
      messageId: assistant.id,
      toolName: "send_email",
      toolCallId: "call-1",
      result: { ok: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(1);
    const persisted = updated
      .at(-1)
      ?.message.content.find(
        (c) => c.type === "tool-call" && c.toolCallId === "call-1",
      );
    expect(persisted?.type === "tool-call" && persisted.result).toEqual({
      ok: true,
    });
  });

  it("does not persist an existing falsy tool result again", async () => {
    const { history, updated } = createHistory();
    const twoHumanTools: ChatModelRunResult = {
      content: [
        {
          ...toolCallPart("send_email"),
          toolCallId: "call-1",
        },
        {
          ...toolCallPart("send_email"),
          toolCallId: "call-2",
        },
      ],
      status: { type: "requires-action", reason: "tool-calls" },
    };
    const thread = createThread(
      {
        async run() {
          return twoHumanTools;
        },
      },
      { history },
    );

    await thread.append(userMessage("send two emails"));
    await flush();

    const options = {
      messageId: thread.messages.at(-1)!.id,
      toolName: "send_email",
      toolCallId: "call-1",
      result: false,
      isError: false,
    };
    thread.addToolResult(options);
    await flush();
    expect(updated).toHaveLength(1);

    thread.addToolResult(options);
    await flush();
    expect(updated).toHaveLength(1);
  });

  it("persists a multi-step run once instead of writing intermediate steps", async () => {
    const { history, appended, updated } = createHistory();
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1)
            return {
              content: [
                { ...toolCallPart("lookup_weather"), result: { ok: true } },
              ],
              status: { type: "requires-action", reason: "tool-calls" },
            };
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("what is the weather"));
    await flush();

    expect(runs).toHaveLength(2);
    const assistants = appended.filter((i) => i.message.role === "assistant");
    expect(assistants).toHaveLength(1);
    expect(assistants[0]?.message.status?.type).toBe("complete");
    expect(updated).toHaveLength(0);
  });

  it("rewrites the same entry when a resumed run pauses again", async () => {
    const { history, appended, updated } = createHistory();
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1)
            return toolCallResult("send_email", { id: "a1" });
          if (runs.length === 2)
            return {
              content: [
                {
                  ...toolCallPart("send_email", { id: "a2" }),
                  toolCallId: "call-2",
                },
              ],
              status: { type: "requires-action", reason: "tool-calls" },
            };
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("send two emails"));
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");

    thread.respondToToolApproval({ approvalId: "a2", approved: true });
    await flush();

    expect(runs).toHaveLength(3);
    const assistants = appended.filter((i) => i.message.role === "assistant");
    expect(assistants).toHaveLength(1);
    expect(assistants[0]?.message.status?.type).toBe("requires-action");
    expect(updated).toHaveLength(2);
    expect(
      updated.every((i) => i.message.id === assistants[0]?.message.id),
    ).toBe(true);
    expect(updated.at(-1)?.message.status?.type).toBe("complete");
  });

  it("finalizes the history entry when a resumed run hits max steps", async () => {
    const { history, appended, updated } = createHistory();
    const runs: ChatModelRunOptions[] = [];
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          return {
            content: [toolCallPart("send_email", { id: "a1" })],
            status: { type: "requires-action", reason: "tool-calls" },
            metadata: { steps: [{}] },
          };
        },
      },
      { history, maxSteps: 1 },
    );

    await thread.append(userMessage("send an email"));
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("incomplete");
    const assistants = appended.filter((i) => i.message.role === "assistant");
    expect(assistants).toHaveLength(1);
    expect(updated).toHaveLength(1);
    expect(updated.at(-1)?.message.status?.type).toBe("incomplete");
  });

  it("orders the terminal rewrite after an in-flight partial decision write", async () => {
    const order: string[] = [];
    let releasePartial!: () => void;
    const gate = new Promise<void>((resolve) => {
      releasePartial = resolve;
    });
    const history = {
      async load() {
        return { messages: [] };
      },
      async append() {},
      async update(item: ExportedMessageRepositoryItem) {
        const kind =
          item.message.status?.type === "requires-action"
            ? "partial"
            : "terminal";
        order.push(`${kind}:start`);
        if (kind === "partial") await gate;
        order.push(`${kind}:end`);
      },
    };
    const runs: ChatModelRunOptions[] = [];
    const twoPendingApprovals: ChatModelRunResult = {
      content: [
        { ...toolCallPart("send_email", { id: "a1" }), toolCallId: "call-1" },
        { ...toolCallPart("send_email", { id: "a2" }), toolCallId: "call-2" },
      ],
      status: { type: "requires-action", reason: "tool-calls" },
    };
    const thread = createThread(
      {
        async run(options) {
          runs.push(options);
          if (runs.length === 1) return twoPendingApprovals;
          return { content: [{ type: "text", text: "done" }] };
        },
      },
      { history },
    );

    await thread.append(userMessage("send two emails"));
    await flush();

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    thread.respondToToolApproval({ approvalId: "a2", approved: true });
    await flush();

    expect(order).toEqual(["partial:start"]);

    releasePartial();
    await flush();

    expect(order).toEqual([
      "partial:start",
      "partial:end",
      "terminal:start",
      "terminal:end",
    ]);
  });
});

describe("LocalThreadRuntimeCore runs", () => {
  const createStreamingRegenerate = async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const signals: AbortSignal[] = [];
    let calls = 0;
    const thread = createThread({
      async *run({ abortSignal }) {
        signals.push(abortSignal);
        if (++calls === 1) {
          yield { content: [{ type: "text" as const, text: "first" }] };
          return;
        }
        yield { content: [{ type: "text" as const, text: "partial" }] };
        await gate;
        if (abortSignal.aborted) return;
        yield { content: [{ type: "text" as const, text: "finished" }] };
      },
    });
    await thread.append(userMessage("question"));
    const [question, firstAnswer] = thread.messages.map(
      (message) => message.id,
    );
    const regenerate = thread.startRun({
      parentId: question!,
      sourceId: firstAnswer!,
      runConfig: {},
    });
    await flush();
    const hiddenAnswer = thread.messages.at(-1)!.id;
    thread.switchToBranch(firstAnswer!);
    return { thread, signals, regenerate, release, hiddenAnswer, firstAnswer };
  };

  const createPlainThread = (
    adapter: ChatModelAdapter,
    options?: { maxSteps?: number },
  ) => {
    const core = new LocalRuntimeCore(
      {
        adapters: { chatModel: adapter },
        ...(options?.maxSteps !== undefined && { maxSteps: options.maxSteps }),
      },
      undefined,
    );
    return core.threads.getMainThreadRuntimeCore();
  };

  it("appends the user message and the adapter result", async () => {
    const run = vi.fn(async (): Promise<ChatModelRunResult> => ({
      content: [{ type: "text", text: "Hello!" }],
      status: { type: "complete", reason: "stop" },
    }));
    const thread = createPlainThread({ run });

    await thread.append(userMessage("Hi"));

    expect(run).toHaveBeenCalledOnce();
    expect(thread.messages).toHaveLength(2);
    expect(thread.messages[0]?.role).toBe("user");
    const assistant = thread.messages[1]!;
    expect(assistant.role).toBe("assistant");
    expect(assistant.content).toContainEqual(
      expect.objectContaining({ type: "text", text: "Hello!" }),
    );
    expect(assistant.status).toEqual({ type: "complete", reason: "stop" });
  });

  it("streams the assistant response via an async generator", async () => {
    const thread = createPlainThread({
      async *run() {
        yield { content: [{ type: "text" as const, text: "Hel" }] };
        yield {
          content: [{ type: "text" as const, text: "Hello world" }],
          status: { type: "complete" as const, reason: "stop" as const },
        };
      },
    });

    await thread.append(userMessage("Stream test"));

    const assistant = thread.messages.at(-1)!;
    expect(assistant.content).toContainEqual(
      expect.objectContaining({ type: "text", text: "Hello world" }),
    );
    expect(assistant.status).toEqual({ type: "complete", reason: "stop" });
  });

  it("keeps the branch the user switched to while a multi-step answer runs", async () => {
    let releaseToolStep!: () => void;
    const toolStep = new Promise<void>(
      (resolve) => (releaseToolStep = resolve),
    );
    let calls = 0;
    const thread = createPlainThread({
      async run(): Promise<ChatModelRunResult> {
        calls++;
        if (calls === 2) {
          await toolStep;
          return {
            content: [{ ...toolCallPart("search"), result: "found" }],
            status: { type: "requires-action", reason: "tool-calls" },
          };
        }
        return { content: [{ type: "text", text: "answer" }] };
      },
    });
    await thread.append(userMessage("hi"));
    const [question, firstAnswer] = thread.messages.map(
      (message) => message.id,
    );

    void thread.startRun({
      parentId: question!,
      sourceId: firstAnswer!,
      runConfig: {},
    });
    await flush();
    expect(thread.messages.at(-1)?.id).not.toBe(firstAnswer);

    thread.switchToBranch(firstAnswer!);
    releaseToolStep();
    await flush();

    expect(calls).toBe(3);
    expect(thread.messages.at(-1)?.id).toBe(firstAnswer);
  });

  it("still reports the thread running after switching away from a streaming regenerate", async () => {
    const { thread, signals, regenerate, release, hiddenAnswer, firstAnswer } =
      await createStreamingRegenerate();
    const runningUpdates: boolean[] = [];
    const unsubscribe = thread.subscribe(() =>
      runningUpdates.push(getThreadRuntimeCoreIsRunning(thread)),
    );
    try {
      expect(signals[1]?.aborted).toBe(false);
      expect(thread.messages.at(-1)?.id).toBe(firstAnswer);
      expect(
        thread
          .export()
          .messages.find((item) => item.message.id === hiddenAnswer)?.message
          .status?.type,
      ).toBe("running");
      expect(getThreadRuntimeCoreIsRunning(thread)).toBe(true);
      expect(thread.composer.canCancel).toBe(true);
    } finally {
      release();
      await regenerate;
      unsubscribe();
    }
    expect(getThreadRuntimeCoreIsRunning(thread)).toBe(false);
    expect(runningUpdates.at(-1)).toBe(false);
  });

  it("keeps Stop available for a run hidden by a branch switch", async () => {
    const { thread, signals, regenerate, release, hiddenAnswer } =
      await createStreamingRegenerate();
    try {
      expect(thread.composer.canCancel).toBe(true);
      thread.composer.cancel();
      expect(signals[1]?.aborted).toBe(true);
    } finally {
      release();
      await regenerate;
    }
    expect(
      thread.export().messages.find((item) => item.message.id === hiddenAnswer)
        ?.message.status,
    ).toEqual({ type: "incomplete", reason: "cancelled" });
  });

  it("reports a voice reply in progress as running while no run is active", async () => {
    let emitTranscript!: VoiceSessionHelpers["emitTranscript"];
    const thread = createThread(
      {
        async run() {
          return { content: [] };
        },
      },
      {
        voice: {
          connect: (options) =>
            createVoiceSession(options, async (helpers) => {
              emitTranscript = helpers.emitTranscript;
              return { disconnect: vi.fn(), mute: vi.fn(), unmute: vi.fn() };
            }),
        },
      },
    );

    thread.connectVoice();
    await flush();
    emitTranscript({ role: "assistant", text: "Hi", isFinal: false });
    await flush();

    expect(getThreadRuntimeCoreIsRunning(thread)).toBe(true);
  });

  it("stops reporting the thread running when the answer completes, before its history write settles", async () => {
    let commit!: () => void;
    const write = new Promise<void>((resolve) => (commit = resolve));
    const thread = createThread(
      {
        async run() {
          return { content: [{ type: "text", text: "answer" }] };
        },
      },
      {
        history: {
          async load() {
            return { messages: [] };
          },
          append: (item) =>
            item.message.role === "assistant" ? write : Promise.resolve(),
        },
      },
    );
    await thread.__internal_load();
    const runningUpdates: boolean[] = [];
    const unsubscribe = thread.subscribe(() =>
      runningUpdates.push(getThreadRuntimeCoreIsRunning(thread)),
    );

    const sent = thread.append(userMessage("hi"));
    await vi.waitFor(() =>
      expect(thread.messages.at(-1)).toMatchObject({
        role: "assistant",
        status: { type: "complete" },
      }),
    );

    try {
      expect(getThreadRuntimeCoreIsRunning(thread)).toBe(false);
      expect(thread.composer.canCancel).toBe(false);
      expect(runningUpdates.at(-1)).toBe(false);
    } finally {
      commit();
      await sent;
      unsubscribe();
    }
    expect(runningUpdates).toContain(true);
    expect(
      runningUpdates
        .slice(runningUpdates.indexOf(true))
        .filter((value) => !value),
    ).toHaveLength(1);
  });

  it("reports running at every notification between continued tool roundtrips", async () => {
    let calls = 0;
    const thread = createPlainThread({
      async run() {
        if (++calls === 1)
          return {
            content: [{ ...toolCallPart("lookup"), result: "found" }],
            status: { type: "requires-action", reason: "tool-calls" },
          } as const;
        return { content: [{ type: "text", text: "done" }] } as const;
      },
    });
    const notifications: { status: string; running: boolean }[] = [];
    thread.subscribe(() => {
      const message = thread.messages.at(-1);
      if (message?.role !== "assistant") return;
      notifications.push({
        status: message.status.type,
        running: getThreadRuntimeCoreIsRunning(thread),
      });
    });

    await thread.append(userMessage("look up"));

    const terminalIndex = notifications.findIndex(
      ({ status }) => status === "complete",
    );
    expect(calls).toBe(2);
    expect(
      notifications.some(({ status }) => status === "requires-action"),
    ).toBe(true);
    expect(terminalIndex).toBeGreaterThan(0);
    expect(
      notifications.slice(0, terminalIndex).every(({ running }) => running),
    ).toBe(true);
    expect(notifications.at(-1)).toEqual({
      status: "complete",
      running: false,
    });
  });

  it("notifies idle when a continuing tool message is replaced before the next roundtrip", async () => {
    let calls = 0;
    const thread = createPlainThread({
      async *run() {
        calls++;
        yield {
          content: [{ ...toolCallPart("lookup"), result: "found" }],
          status: { type: "requires-action", reason: "tool-calls" },
        } as const;
        await thread.unstable_recordToolInteraction({
          messageId: thread.messages.at(-1)!.id,
          toolCallId: "call-lookup",
          interaction: {
            type: "action",
            occurredAt: 1,
            payload: { $input: "confirm" },
          },
        });
      },
    });
    const updates: boolean[] = [];
    thread.subscribe(() => {
      if (thread.messages.at(-1)?.role === "assistant")
        updates.push(getThreadRuntimeCoreIsRunning(thread));
    });

    await thread.append(userMessage("look up"));

    expect(calls).toBe(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("requires-action");
    expect(updates).toContain(true);
    expect(updates.at(-1)).toBe(false);
    expect(getThreadRuntimeCoreIsRunning(thread)).toBe(false);
  });

  it.each(["reset", "import"])(
    "notifies idle when a streaming run finishes after %s",
    async (operation) => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      const thread = createPlainThread({
        async *run() {
          yield { content: [{ type: "text" as const, text: "partial" }] };
          await gate;
          yield { content: [{ type: "text" as const, text: "done" }] };
        },
      });
      const updates: boolean[] = [];
      thread.subscribe(() =>
        updates.push(getThreadRuntimeCoreIsRunning(thread)),
      );

      const sent = thread.append(userMessage("hi"));
      await vi.waitFor(() =>
        expect(thread.messages.at(-1)).toMatchObject({
          role: "assistant",
          status: { type: "running" },
          content: [{ type: "text", text: "partial" }],
        }),
      );
      if (operation === "reset") thread.reset();
      else thread.import({ messages: [] });
      expect(updates.at(-1)).toBe(true);

      release();
      await sent;

      expect(updates.at(-1)).toBe(false);
      expect(getThreadRuntimeCoreIsRunning(thread)).toBe(false);
    },
  );

  it("reports an idle thread to runEnd listeners after a hidden answer settles", async () => {
    const { thread, regenerate, release } = await createStreamingRegenerate();
    const observed = vi.fn(() => ({
      running: getThreadRuntimeCoreIsRunning(thread),
      canCancel: thread.composer.canCancel,
    }));
    thread.unstable_on("runEnd", observed);

    release();
    await regenerate;

    expect(observed).toHaveBeenCalledExactlyOnceWith({});
    expect(observed.mock.results[0]?.value).toEqual({
      running: false,
      canCancel: false,
    });
  });

  it("marks the message errored when the adapter rejects", async () => {
    const thread = createPlainThread({
      async run() {
        throw new Error("Model unavailable");
      },
    });

    await expect(thread.append(userMessage("Error test"))).rejects.toThrow(
      "Model unavailable",
    );

    const assistant = thread.messages.at(-1)!;
    expect(assistant.status).toEqual({
      type: "incomplete",
      reason: "error",
      error: { code: "unknown", message: "Model unavailable" },
    });
  });

  it("does not run again after a tool result once maxSteps is reached", async () => {
    const run = vi.fn(async (): Promise<ChatModelRunResult> => ({
      content: [
        {
          type: "tool-call",
          toolCallId: "tc1",
          toolName: "myTool",
          args: {},
          argsText: "{}",
        },
      ],
      status: { type: "requires-action", reason: "tool-calls" },
      metadata: {
        steps: [{ usage: { inputTokens: 10, outputTokens: 5 } }],
      },
    }));
    const thread = createPlainThread({ run }, { maxSteps: 1 });

    await thread.append(userMessage("Tool call"));

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolName: "myTool",
      toolCallId: "tc1",
      result: "result",
      isError: false,
    });
    await flush();

    expect(run).toHaveBeenCalledTimes(1);
    expect(thread.messages.at(-1)?.status).toMatchObject({
      type: "incomplete",
      reason: "tool-calls",
    });
  });

  it("derives capabilities from the configured adapters", () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    const thread = createPlainThread(adapter);

    expect(thread.capabilities.speech).toBe(false);
    expect(thread.capabilities.dictation).toBe(false);
    expect(thread.capabilities.attachments).toBe(false);
    expect(thread.capabilities.feedback).toBe(false);

    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        speech: {} as any,
        dictation: {} as any,
        attachments: {} as any,
        feedback: {} as any,
      },
    });

    expect(thread.capabilities.speech).toBe(true);
    expect(thread.capabilities.dictation).toBe(true);
    expect(thread.capabilities.attachments).toBe(true);
    expect(thread.capabilities.feedback).toBe(true);

    thread.__internal_setOptions({ adapters: { chatModel: adapter } });

    expect(thread.capabilities.speech).toBe(false);
    expect(thread.capabilities.dictation).toBe(false);
    expect(thread.capabilities.attachments).toBe(false);
    expect(thread.capabilities.feedback).toBe(false);
  });

  it("loads history when the adapter arrives after the first load", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    const thread = createPlainThread(adapter);
    const load = vi.fn<ThreadHistoryAdapter["load"]>(async () => ({
      headId: "restored",
      messages: [
        {
          parentId: null,
          message: {
            id: "restored",
            role: "user" as const,
            content: [{ type: "text" as const, text: "hello" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    }));

    thread.__internal_load();
    expect(load).not.toHaveBeenCalled();
    expect(thread.messages).toHaveLength(0);

    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: { load, append: async () => {} },
      },
    });
    await flush();

    expect(load).toHaveBeenCalledOnce();
    expect(thread.messages.map((message) => message.id)).toEqual(["restored"]);
  });

  it("discards an in-flight load when the history adapter changes", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    let resolveFirstLoad!: (
      repo: Awaited<ReturnType<ThreadHistoryAdapter["load"]>>,
    ) => void;
    const firstLoad = new Promise<
      Awaited<ReturnType<ThreadHistoryAdapter["load"]>>
    >((resolve) => {
      resolveFirstLoad = resolve;
    });
    const firstHistory: ThreadHistoryAdapter = {
      scopeId: "first",
      load: () => firstLoad,
      append: async () => {},
    };
    const secondLoad = vi.fn<ThreadHistoryAdapter["load"]>(async () => ({
      headId: "second",
      messages: [
        {
          parentId: null,
          message: {
            id: "second",
            role: "user" as const,
            content: [{ type: "text" as const, text: "second" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    }));
    const thread = createThread(adapter, { history: firstHistory });

    const load = thread.__internal_load();
    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          scopeId: "second",
          load: secondLoad,
          append: async () => {},
        },
      },
    });
    resolveFirstLoad({
      headId: "first",
      messages: [
        {
          parentId: null,
          message: {
            id: "first",
            role: "user" as const,
            content: [{ type: "text" as const, text: "first" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    });

    await load;

    expect(secondLoad).toHaveBeenCalledOnce();
    expect(thread.messages.map((message) => message.id)).toEqual(["second"]);
  });

  it("loads a new history scope without waiting for the previous load", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    let resolveFirstLoad!: (
      repo: Awaited<ReturnType<ThreadHistoryAdapter["load"]>>,
    ) => void;
    const firstLoad = new Promise<
      Awaited<ReturnType<ThreadHistoryAdapter["load"]>>
    >((resolve) => {
      resolveFirstLoad = resolve;
    });
    const secondLoad = vi.fn<ThreadHistoryAdapter["load"]>(async () => ({
      headId: "second",
      messages: [
        {
          parentId: null,
          message: {
            id: "second",
            role: "user" as const,
            content: [{ type: "text" as const, text: "second" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    }));
    const thread = createThread(adapter, {
      history: {
        scopeId: "first",
        load: () => firstLoad,
        append: async () => {},
      },
    });

    const staleLoad = thread.__internal_load();
    thread.__internal_setOptions({ adapters: { chatModel: adapter } });
    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          scopeId: "second",
          load: secondLoad,
          append: async () => {},
        },
      },
    });
    await flush();

    expect(secondLoad).toHaveBeenCalledOnce();
    expect(thread.isLoading).toBe(false);
    expect(thread.messages.map((message) => message.id)).toEqual(["second"]);

    resolveFirstLoad({
      headId: "first",
      messages: [
        {
          parentId: null,
          message: {
            id: "first",
            role: "user" as const,
            content: [{ type: "text" as const, text: "first" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    });
    await staleLoad;

    expect(thread.isLoading).toBe(false);
    expect(thread.messages.map((message) => message.id)).toEqual(["second"]);
  });

  it("accepts a pending load while its adapter is temporarily absent", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    let resolveLoad!: (
      repo: Awaited<ReturnType<ThreadHistoryAdapter["load"]>>,
    ) => void;
    const pendingLoad = new Promise<
      Awaited<ReturnType<ThreadHistoryAdapter["load"]>>
    >((resolve) => {
      resolveLoad = resolve;
    });
    const load = vi.fn<ThreadHistoryAdapter["load"]>(() => pendingLoad);
    const history: ThreadHistoryAdapter = {
      scopeId: "account",
      load,
      append: async () => {},
    };
    const thread = createThread(adapter, { history });

    const loading = thread.__internal_load();
    thread.__internal_setOptions({ adapters: { chatModel: adapter } });
    resolveLoad({
      headId: "restored",
      messages: [
        {
          parentId: null,
          message: {
            id: "restored",
            role: "user" as const,
            content: [{ type: "text" as const, text: "restored" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    });
    await loading;

    thread.__internal_setOptions({
      adapters: { chatModel: adapter, history },
    });
    await flush();

    expect(load).toHaveBeenCalledOnce();
    expect(thread.messages.map((message) => message.id)).toEqual(["restored"]);
  });

  it("retries a failed load when its adapter is reinstalled", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    const firstLoad = vi.fn<ThreadHistoryAdapter["load"]>(async () => {
      throw new Error("session expired");
    });
    const secondLoad = vi.fn<ThreadHistoryAdapter["load"]>(async () => ({
      headId: "restored",
      messages: [
        {
          parentId: null,
          message: {
            id: "restored",
            role: "user" as const,
            content: [{ type: "text" as const, text: "restored" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    }));
    const thread = createThread(adapter, {
      history: {
        scopeId: "account",
        load: firstLoad,
        append: async () => {},
      },
    });

    const loading = thread.__internal_load();
    thread.__internal_setOptions({ adapters: { chatModel: adapter } });
    await expect(loading).rejects.toThrow("session expired");

    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          scopeId: "account",
          load: secondLoad,
          append: async () => {},
        },
      },
    });
    await flush();

    expect(secondLoad).toHaveBeenCalledOnce();
    expect(thread.messages.map((message) => message.id)).toEqual(["restored"]);
  });

  it.each(["account", undefined])(
    "does not retry a recreated adapter in scope %s after a load fails",
    async (scopeId) => {
      const adapter: ChatModelAdapter = {
        run: async () => ({ content: [] }),
      };
      let rejectFirstLoad!: (error: unknown) => void;
      const firstLoad = new Promise<never>((_, reject) => {
        rejectFirstLoad = reject;
      });
      const secondLoad = vi.fn<ThreadHistoryAdapter["load"]>(async () => ({
        headId: "restored",
        messages: [
          {
            parentId: null,
            message: {
              id: "restored",
              role: "user" as const,
              content: [{ type: "text" as const, text: "restored" }],
              attachments: [],
              createdAt: new Date(0),
              metadata: { custom: {} },
            },
          },
        ],
      }));
      const thread = createThread(adapter, {
        history: {
          ...(scopeId !== undefined && { scopeId }),
          load: () => firstLoad,
          append: async () => {},
        },
      });

      const loading = thread.__internal_load();
      thread.__internal_setOptions({
        adapters: {
          chatModel: adapter,
          history: {
            ...(scopeId !== undefined && { scopeId }),
            load: secondLoad,
            append: async () => {},
          },
        },
      });
      rejectFirstLoad(new Error("session expired"));

      await expect(loading).rejects.toThrow("session expired");
      await flush();

      expect(secondLoad).not.toHaveBeenCalled();
      expect(thread.messages).toEqual([]);
      expect(thread.isLoading).toBe(false);
    },
  );

  it("ignores a rejected load from a previous history adapter", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    let rejectFirstLoad!: (error: unknown) => void;
    const firstLoad = new Promise<never>((_, reject) => {
      rejectFirstLoad = reject;
    });
    const secondLoad = vi.fn<ThreadHistoryAdapter["load"]>(async () => ({
      messages: [],
    }));
    const thread = createThread(adapter, {
      history: {
        scopeId: "first",
        load: () => firstLoad,
        append: async () => {},
      },
    });

    const load = thread.__internal_load();
    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          scopeId: "second",
          load: secondLoad,
          append: async () => {},
        },
      },
    });
    rejectFirstLoad(new Error("old history unavailable"));

    await expect(load).resolves.toBeUndefined();
    expect(secondLoad).toHaveBeenCalledOnce();
    expect(thread.messages).toEqual([]);
  });

  it("reloads history when the scope changes after the first load", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    let resolveSecondLoad!: (
      repo: Awaited<ReturnType<ThreadHistoryAdapter["load"]>>,
    ) => void;
    const secondLoad = new Promise<
      Awaited<ReturnType<ThreadHistoryAdapter["load"]>>
    >((resolve) => {
      resolveSecondLoad = resolve;
    });
    const thread = createThread(adapter, {
      history: {
        scopeId: "first",
        load: async () => ({
          headId: "first",
          messages: [
            {
              parentId: null,
              message: {
                id: "first",
                role: "user" as const,
                content: [{ type: "text" as const, text: "first" }],
                attachments: [],
                createdAt: new Date(0),
                metadata: { custom: {} },
              },
            },
          ],
        }),
        append: async () => {},
      },
    });

    await thread.__internal_load();
    expect(thread.messages.map((message) => message.id)).toEqual(["first"]);

    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          scopeId: "second",
          load: () => secondLoad,
          append: async () => {},
        },
      },
    });

    expect(thread.isLoading).toBe(true);
    expect(thread.messages).toEqual([]);

    resolveSecondLoad({
      headId: "second",
      messages: [
        {
          parentId: null,
          message: {
            id: "second",
            role: "user" as const,
            content: [{ type: "text" as const, text: "second" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    });
    await flush();

    expect(thread.isLoading).toBe(false);
    expect(thread.messages.map((message) => message.id)).toEqual(["second"]);
  });

  it("discards pending appends when the history scope changes", async () => {
    const firstAppend = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const secondAppend = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    const thread = createThread(adapter, {
      history: {
        scopeId: "first",
        load: async () => ({ messages: [] }),
        append: firstAppend,
      },
    });
    let releaseInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      releaseInitialization = resolve;
    });

    await thread.__internal_load();
    thread.__internal_setGetInitializePromise(() => initialization);
    const append = thread.append({
      ...userMessage("first scope"),
      startRun: false,
    });
    await Promise.resolve();
    expect(thread.messages).toHaveLength(1);

    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          scopeId: "second",
          load: async () => ({ messages: [] }),
          append: secondAppend,
        },
      },
    });
    releaseInitialization();
    await append;
    await flush();

    expect(firstAppend).not.toHaveBeenCalled();
    expect(secondAppend).not.toHaveBeenCalled();
    expect(thread.messages).toEqual([]);
  });

  it("releases appends waiting on a superseded history load", async () => {
    const firstAppend = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const secondAppend = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    const thread = createThread(adapter, {
      history: {
        scopeId: "first",
        load: () => new Promise(() => {}),
        append: firstAppend,
      },
    });

    thread.__internal_load();
    const staleAppend = thread.append({
      ...userMessage("first scope"),
      startRun: false,
    });
    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          scopeId: "second",
          load: async () => ({ messages: [] }),
          append: secondAppend,
        },
      },
    });

    await staleAppend;
    await thread.append({
      ...userMessage("second scope"),
      startRun: false,
    });

    expect(firstAppend).not.toHaveBeenCalled();
    expect(secondAppend).toHaveBeenCalledOnce();
    expect(thread.messages.map((message) => message.content)).toEqual([
      [{ type: "text", text: "second scope" }],
    ]);
  });

  it("cancels active and queued work when the history scope changes", async () => {
    const firstAppend = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const secondAppend = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const run = vi.fn<ChatModelAdapter["run"]>(
      ({ abortSignal }) =>
        new Promise((resolve) => {
          abortSignal.addEventListener(
            "abort",
            () => resolve({ content: [] }),
            { once: true },
          );
        }),
    );
    const core = new LocalRuntimeCore(
      {
        adapters: {
          chatModel: { run },
          history: {
            scopeId: "first",
            load: async () => ({ messages: [] }),
            append: firstAppend,
          },
        },
        unstable_enableMessageQueue: true,
      },
      undefined,
    );
    const thread = core.threads.getMainThreadRuntimeCore();

    await thread.__internal_load();
    await thread.append(userMessage("running"));
    await flush();
    await thread.append({
      ...userMessage("queued"),
      parentId: thread.messages.at(-1)?.id ?? null,
      steer: false,
    });
    expect(thread.getQueueItems()).toHaveLength(1);

    thread.__internal_setOptions({
      adapters: {
        chatModel: { run },
        history: {
          scopeId: "second",
          load: async () => ({ messages: [] }),
          append: secondAppend,
        },
      },
      unstable_enableMessageQueue: true,
    });
    await flush();

    expect(run).toHaveBeenCalledOnce();
    expect(firstAppend).toHaveBeenCalledOnce();
    expect(firstAppend.mock.calls[0]?.[0].message.role).toBe("user");
    expect(thread.getQueueItems()).toEqual([]);
    expect(secondAppend).not.toHaveBeenCalled();
    expect(thread.messages).toEqual([]);
  });

  it("disconnects voice when the history scope changes", async () => {
    let emitTranscript!: (item: RealtimeVoiceAdapter.TranscriptItem) => void;
    const unsubscribeTranscript = vi.fn();
    const disconnect = vi.fn();
    const session: RealtimeVoiceAdapter.Session = {
      status: { type: "running" },
      isMuted: false,
      disconnect,
      mute: vi.fn(),
      unmute: vi.fn(),
      onStatusChange: () => () => {},
      onTranscript: (callback) => {
        emitTranscript = callback;
        return unsubscribeTranscript;
      },
      onModeChange: () => () => {},
      onVolumeChange: () => () => {},
    };
    const voice: RealtimeVoiceAdapter = { connect: () => session };
    const appendSecond = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const thread = createThread(
      { run: async () => ({ content: [] }) },
      {
        voice,
        history: {
          scopeId: "first",
          load: async () => ({ messages: [] }),
          append: async () => {},
        },
      },
    );

    await thread.__internal_load();
    thread.connectVoice();
    expect(thread.voice).toBeDefined();

    thread.__internal_setOptions({
      adapters: {
        chatModel: { run: async () => ({ content: [] }) },
        voice,
        history: {
          scopeId: "second",
          load: async () => ({ messages: [] }),
          append: appendSecond,
        },
      },
    });

    expect(disconnect).toHaveBeenCalledOnce();
    expect(unsubscribeTranscript).toHaveBeenCalledOnce();
    expect(thread.voice).toBeUndefined();

    emitTranscript({ role: "user", text: "previous scope", isFinal: true });
    await flush();

    expect(appendSecond).not.toHaveBeenCalled();
    expect(thread.messages).toEqual([]);
  });

  it("discards the composer draft when the history scope changes", async () => {
    const appendSecond = vi.fn<ThreadHistoryAdapter["append"]>(async () => {});
    const run = vi.fn<ChatModelAdapter["run"]>(async () => ({ content: [] }));
    const thread = createThread(
      { run },
      {
        history: {
          scopeId: "first",
          load: async () => ({ messages: [] }),
          append: async () => {},
        },
      },
    );
    await thread.__internal_load();
    thread.composer.setText("draft for the first scope");

    thread.__internal_setOptions({
      adapters: {
        chatModel: { run },
        history: {
          scopeId: "second",
          load: async () => ({ messages: [] }),
          append: appendSecond,
        },
      },
    });
    await flush();

    expect(thread.composer.text).toBe("");

    await thread.composer.send();
    await flush();

    expect(appendSecond).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("keeps the composer draft when an adapter keeps its scope", async () => {
    const run = vi.fn<ChatModelAdapter["run"]>(async () => ({ content: [] }));
    const thread = createThread(
      { run },
      {
        history: {
          scopeId: "first",
          load: async () => ({ messages: [] }),
          append: async () => {},
        },
      },
    );
    await thread.__internal_load();
    thread.composer.setText("draft that outlives the adapter object");

    thread.__internal_setOptions({
      adapters: {
        chatModel: { run },
        history: {
          scopeId: "first",
          load: async () => ({ messages: [] }),
          append: async () => {},
        },
      },
    });
    await flush();

    expect(thread.composer.text).toBe("draft that outlives the adapter object");
  });

  it("accepts an in-flight load when an unkeyed adapter is recreated", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    let resolveLoad!: (
      repo: Awaited<ReturnType<ThreadHistoryAdapter["load"]>>,
    ) => void;
    const pendingLoad = new Promise<
      Awaited<ReturnType<ThreadHistoryAdapter["load"]>>
    >((resolve) => {
      resolveLoad = resolve;
    });
    const replacementLoad = vi.fn<ThreadHistoryAdapter["load"]>();
    const thread = createThread(adapter, {
      history: {
        load: () => pendingLoad,
        append: async () => {},
      },
    });

    const load = thread.__internal_load();
    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          load: replacementLoad,
          append: async () => {},
        },
      },
    });
    resolveLoad({
      headId: "restored",
      messages: [
        {
          parentId: null,
          message: {
            id: "restored",
            role: "user" as const,
            content: [{ type: "text" as const, text: "restored" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    });

    await load;

    expect(replacementLoad).not.toHaveBeenCalled();
    expect(thread.messages.map((message) => message.id)).toEqual(["restored"]);
  });

  it("does not load late history over a thread that already has messages", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    const thread = createPlainThread(adapter);
    const load = vi.fn<ThreadHistoryAdapter["load"]>(async () => ({
      headId: "restored",
      messages: [
        {
          parentId: null,
          message: {
            id: "restored",
            role: "user" as const,
            content: [{ type: "text" as const, text: "hello" }],
            attachments: [],
            createdAt: new Date(0),
            metadata: { custom: {} },
          },
        },
      ],
    }));

    thread.__internal_load();
    await thread.append({ ...userMessage("typed"), startRun: false });
    expect(thread.messages).toHaveLength(1);

    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: { load, append: async () => {} },
      },
    });
    await flush();

    expect(load).not.toHaveBeenCalled();
    expect(thread.messages.map((message) => message.content)).toEqual([
      [{ type: "text", text: "typed" }],
    ]);
  });

  it("logs a rejected late history load", async () => {
    const adapter: ChatModelAdapter = {
      run: async () => ({ content: [] }),
    };
    const thread = createPlainThread(adapter);
    const error = new Error("history unavailable");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    thread.__internal_load();
    thread.__internal_setOptions({
      adapters: {
        chatModel: adapter,
        history: {
          load: async () => {
            throw error;
          },
          append: async () => {},
        },
      },
    });
    await flush();

    expect(consoleError).toHaveBeenCalledWith(
      "[assistant-ui] local thread history load failed:",
      error,
    );
  });
});

describe("LocalRuntimeCore composer.canCancel", () => {
  it("is true after append when the thread was created with initial messages", async () => {
    const core = new LocalRuntimeCore(
      {
        adapters: {
          chatModel: {
            async *run({ abortSignal }) {
              await new Promise<void>((resolve) => {
                if (abortSignal.aborted) {
                  resolve();
                  return;
                }
                abortSignal.addEventListener("abort", () => resolve(), {
                  once: true,
                });
              });
            },
          },
        },
      },
      [
        {
          role: "assistant",
          content: [{ type: "text", text: "Hello" }],
          status: { type: "complete", reason: "stop" },
        },
      ],
    );
    const thread = core.threads.getMainThreadRuntimeCore();
    expect(thread.composer.canCancel).toBe(false);

    void thread.append(userMessage("Run"));
    await flush();

    expect(thread.composer.canCancel).toBe(true);
    thread.cancelRun();
  });
});

describe("LocalThreadRuntimeCore imported approvals", () => {
  const pausedOnApproval = (
    approval: { id: string } | undefined,
    extra: Record<string, unknown> = {},
  ): ThreadMessageLike[] => [
    { role: "user", content: [{ type: "text", text: "send an email" }] },
    {
      role: "assistant",
      content: [
        {
          type: "tool-call",
          toolCallId: "call-send_email",
          toolName: "send_email",
          args: {},
          argsText: "{}",
          ...(approval !== undefined ? { approval } : {}),
          ...extra,
        },
      ],
    },
  ];

  const createImportedThread = (
    initialMessages: ThreadMessageLike[],
    history?: LocalRuntimeOptionsBase["adapters"]["history"],
  ) => {
    const runs: ChatModelRunOptions[] = [];
    const core = new LocalRuntimeCore(
      {
        adapters: {
          chatModel: {
            async run(options) {
              runs.push(options);
              return { content: [{ type: "text", text: "done" }] };
            },
          },
          ...(history !== undefined && { history }),
        },
        unstable_humanToolNames: ["send_email"],
      },
      initialMessages,
    );
    return { thread: core.threads.getMainThreadRuntimeCore(), runs };
  };

  it("resumes the run after approving an imported pending approval", async () => {
    const { thread, runs } = createImportedThread(
      pausedOnApproval({ id: "a1" }),
    );

    expect(thread.messages.at(-1)?.status).toMatchObject({
      type: "requires-action",
      reason: "tool-calls",
    });

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it.each([
    {
      label: "an open approval",
      approval: { id: "a1" },
      expected: { id: "a1", resolution: "cancelled" },
    },
    {
      label: "an approval decided without a result",
      approval: { id: "a1", approved: true },
      expected: { id: "a1", approved: true },
    },
  ])(
    "settles an imported pause on $label that a later turn follows",
    ({ approval, expected }) => {
      const { thread } = createImportedThread([
        ...pausedOnApproval(approval),
        {
          role: "user",
          content: [{ type: "text", text: "and cc my manager" }],
        },
        { role: "assistant", content: [{ type: "text", text: "sure" }] },
      ]);

      expect(thread.messages[1]?.status).toEqual({
        type: "incomplete",
        reason: "cancelled",
      });
      expect(
        (thread.messages[1]!.content[0] as ToolCallMessagePart).approval,
      ).toEqual(expected);
      expect(() =>
        thread.respondToToolApproval({ approvalId: "a1", approved: true }),
      ).toThrow("status is not requires-action");
    },
  );

  it("keeps the interrupt reason for an imported interrupted tool call", () => {
    const { thread } = createImportedThread(
      pausedOnApproval(undefined, {
        interrupt: { type: "human", payload: { question: "which one?" } },
      }),
    );

    expect(thread.messages.at(-1)?.status).toMatchObject({
      type: "requires-action",
      reason: "interrupt",
    });
  });

  it("resumes the run after approving an approval restored by the history adapter", async () => {
    const { thread, runs } = createImportedThread([], {
      async load() {
        return ExportedMessageRepository.fromArray(
          pausedOnApproval({ id: "a1" }),
        );
      },
      async append() {},
      async update() {},
    });

    thread.__internal_load();
    await flush();

    expect(thread.messages.at(-1)?.status).toMatchObject({
      type: "requires-action",
      reason: "tool-calls",
    });

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("normalizes a serialized approval pause that lost its auto-status marker", async () => {
    const { thread, runs } = createImportedThread([]);
    thread.import(
      JSON.parse(
        JSON.stringify(
          ExportedMessageRepository.fromArray(pausedOnApproval({ id: "a1" })),
        ),
      ),
    );

    expect(thread.messages.at(-1)?.status).toMatchObject({
      type: "requires-action",
      reason: "tool-calls",
    });

    thread.respondToToolApproval({ approvalId: "a1", approved: true });
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("completes an imported interrupt that has nothing left to act on", () => {
    const { thread } = createImportedThread([
      { role: "user", content: [{ type: "text", text: "send an email" }] },
      {
        role: "assistant",
        status: { type: "requires-action", reason: "interrupt" },
        content: [
          {
            type: "tool-call",
            toolCallId: "call-send_email",
            toolName: "send_email",
            args: {},
            argsText: "{}",
            result: { sent: true },
          },
        ],
      } as ThreadMessageLike,
    ]);

    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("resumes the run after adding a result to an imported resultless tool call", async () => {
    const { thread, runs } = createImportedThread(pausedOnApproval(undefined));

    expect(thread.messages.at(-1)?.status).toMatchObject({
      type: "requires-action",
      reason: "tool-calls",
    });

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(1);
    expect(thread.messages.at(-1)?.status?.type).toBe("complete");
  });

  it("resumes an imported preliminary tool call and clears its marker", async () => {
    const { thread, runs } = createImportedThread([
      { role: "user", content: [{ type: "text", text: "send an email" }] },
      {
        role: "assistant",
        status: { type: "requires-action", reason: "tool-calls" },
        content: [
          {
            type: "tool-call",
            toolCallId: "call-send_email",
            toolName: "send_email",
            args: {},
            argsText: "{}",
            result: { preview: true },
            isPreliminary: true,
          },
        ],
      },
    ]);

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();

    expect(runs).toHaveLength(1);
    const toolCall = runs[0]!
      .unstable_getMessage()
      .content.find((part) => part.type === "tool-call");
    expect(toolCall).toMatchObject({ result: { sent: true } });
    expect(toolCall?.type === "tool-call" && toolCall.isPreliminary).toBe(
      undefined,
    );
  });

  it("persists a final result for a preliminary tool call that remains paused", async () => {
    const updated: ExportedMessageRepositoryItem[] = [];
    const repository = ExportedMessageRepository.fromArray([
      { role: "user", content: [{ type: "text", text: "send an email" }] },
      {
        role: "assistant",
        status: { type: "requires-action", reason: "tool-calls" },
        content: [
          {
            type: "tool-call",
            toolCallId: "call-send_email",
            toolName: "send_email",
            args: {},
            argsText: "{}",
            result: { preview: true },
            isPreliminary: true,
          },
          {
            type: "tool-call",
            toolCallId: "call-other",
            toolName: "send_email",
            args: {},
            argsText: "{}",
          },
        ],
      },
    ]);
    const { thread } = createImportedThread([], {
      async load() {
        return repository;
      },
      async append() {},
      async update(item) {
        updated.push(item);
      },
    });
    await thread.__internal_load();

    thread.addToolResult({
      messageId: thread.messages.at(-1)!.id,
      toolCallId: "call-send_email",
      toolName: "send_email",
      result: { sent: true },
      isError: false,
    });
    await flush();

    expect(updated).toHaveLength(1);
    const toolCall = updated[0]!.message.content.find(
      (part) => part.type === "tool-call",
    );
    expect(toolCall).toMatchObject({ result: { sent: true } });
    expect(toolCall?.type === "tool-call" && toolCall.isPreliminary).toBe(
      undefined,
    );
  });
});

describe("LocalThreadRuntimeCore message queue", () => {
  const createQueuedThread = (
    options: { unstable_queueClearOnCancel?: boolean } = {},
  ) => {
    const dispatched: string[] = [];
    let release!: () => void;
    let gate = new Promise<void>((resolve) => (release = resolve));

    const core = new LocalRuntimeCore(
      {
        adapters: {
          chatModel: {
            async run(options) {
              const last = options.messages.at(-1);
              const text = last?.content
                .filter((part) => part.type === "text")
                .map((part) => (part as { text: string }).text)
                .join("");
              dispatched.push(text ?? "");
              await gate;
              return { content: [{ type: "text", text: "ok" }] };
            },
          },
        },
        unstable_enableMessageQueue: true,
        ...options,
      },
      undefined,
    );

    // the in-flight run already awaits the current gate, so the next gate has
    // to be installed before releasing it or the run dispatched next resolves
    // against an already-settled promise
    const releaseRun = async () => {
      const releaseCurrent = release;
      gate = new Promise<void>((resolve) => (release = resolve));
      releaseCurrent();
      await flush();
    };

    return {
      thread: core.threads.getMainThreadRuntimeCore(),
      dispatched,
      releaseRun,
    };
  };

  it("keeps the steer lane for implicit sends during back-to-back queued runs", async () => {
    const { thread, dispatched, releaseRun } = createQueuedThread();
    // the queue lane is only taken for a message appended onto the tail
    const appendToTail = (text: string, steer?: boolean) =>
      void thread.append({
        ...userMessage(text),
        parentId: thread.messages.at(-1)?.id ?? null,
        ...(steer !== undefined && { steer }),
      });

    appendToTail("first");
    await flush();
    expect(dispatched).toEqual(["first"]);

    // buffers behind the running dispatch, so releasing "first" dispatches it
    appendToTail("second", false);
    await flush();
    await releaseRun();
    expect(dispatched).toEqual(["first", "second"]);

    // "second" is a queue-dispatched run in flight, so an implicit send steers
    // ahead of a bulk item even though it is appended after it
    appendToTail("bulk", false);
    appendToTail("implicit");
    await flush();
    await releaseRun();

    expect(dispatched).toEqual(["first", "second", "implicit"]);

    await releaseRun();
    expect(dispatched).toEqual(["first", "second", "implicit", "bulk"]);
    await releaseRun();
  });

  it("keeps draining after a thread subscriber cancels as the queue empties", async () => {
    const { thread, dispatched, releaseRun } = createQueuedThread({
      unstable_queueClearOnCancel: false,
    });
    const appendToTail = (text: string) =>
      void thread.append({
        ...userMessage(text),
        parentId: thread.messages.at(-1)?.id ?? null,
      });
    appendToTail("first");
    await flush();
    appendToTail("second");
    await flush();

    let armed = true;
    thread.subscribe(() => {
      const queued =
        thread.getQueueItems().length + thread.getSteerQueueItems().length;
      if (!armed || queued !== 0) return;
      armed = false;
      thread.cancelRun();
    });
    await releaseRun();
    await releaseRun();
    appendToTail("third");
    await flush();

    expect(dispatched).toEqual(["first", "second", "third"]);
    await releaseRun();
  });
});

describe("LocalThreadRuntimeCore message queue with other runs", () => {
  const createThread = (options: {
    clearOnCancel?: boolean | undefined;
    history?: boolean;
    historyAdapter?: ThreadHistoryAdapter;
    wait?: (message: ThreadMessage | undefined) => Promise<void>;
    queue?: boolean;
  }) => {
    const dispatched: string[] = [];
    const runtimeOptions: LocalRuntimeOptionsBase = {
      adapters: {
        chatModel: {
          async run(runOptions) {
            const last = runOptions.messages.at(-1);
            dispatched.push(
              last?.content
                .filter((part) => part.type === "text")
                .map((part) => (part as { text: string }).text)
                .join("") ?? "",
            );
            await options.wait?.(last);
            return { content: [{ type: "text", text: "ok" }] };
          },
        },
        ...(options.historyAdapter !== undefined && {
          history: options.historyAdapter,
        }),
      },
      unstable_enableMessageQueue: options.queue ?? true,
      ...(options.clearOnCancel !== undefined && {
        unstable_queueClearOnCancel: options.clearOnCancel,
      }),
    };
    const core = new LocalRuntimeCore(
      runtimeOptions,
      options.history
        ? [
            { id: "u0", role: "user", content: "hi" },
            { id: "a0", role: "assistant", content: "hello" },
          ]
        : undefined,
    );
    const thread = core.threads.getMainThreadRuntimeCore();
    const send = (text: string, steer?: boolean) =>
      void thread.append({
        ...userMessage(text),
        parentId: thread.messages.at(-1)?.id ?? null,
        ...(steer !== undefined && { steer }),
      });
    const enableQueue = (enabled = true) =>
      thread.__internal_setOptions({
        ...runtimeOptions,
        unstable_enableMessageQueue: enabled,
      });
    return { thread, dispatched, send, enableQueue };
  };

  const createGate = () => {
    let release!: () => void;
    let gate = new Promise<void>((resolve) => (release = resolve));
    return {
      wait: () => gate,
      release: async () => {
        const releaseCurrent = release;
        gate = new Promise<void>((resolve) => (release = resolve));
        releaseCurrent();
        await flush();
      },
    };
  };

  const createInitialization = () => {
    let resolve!: () => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };

  it("holds the next queued send when a regenerate ends while a queued send waits to start", async () => {
    const gate = createGate();
    const { thread, dispatched, send } = createThread({
      history: true,
      wait: gate.wait,
    });
    const initialization = createInitialization();
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    send("first");
    await flush();
    send("second");
    await flush();
    void thread.startRun({ parentId: "u0", sourceId: "a0", runConfig: {} });
    await flush();
    await gate.release();

    initialization.resolve();
    await flush();
    expect(dispatched).toEqual(["hi", "first"]);

    await gate.release();
    expect(dispatched).toEqual(["hi", "first", "second"]);
    await gate.release();
  });

  it("keeps sending after a cancel while a queued send waits to start", async () => {
    const gate = createGate();
    const { thread, dispatched, send } = createThread({
      clearOnCancel: false,
      wait: gate.wait,
    });
    const initialization = createInitialization();
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    send("first");
    await flush();
    thread.cancelRun();
    initialization.resolve();
    await flush();
    expect(dispatched).toEqual(["first"]);

    send("second");
    await flush();
    expect(dispatched).toEqual(["first"]);

    await gate.release();
    expect(dispatched).toEqual(["first", "second"]);
    await gate.release();
  });

  it("keeps sending after a cancel stops a regenerate while a queued send waits to start", async () => {
    const gate = createGate();
    const { thread, dispatched, send } = createThread({
      history: true,
      clearOnCancel: false,
      wait: gate.wait,
    });
    const initialization = createInitialization();
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    send("first");
    await flush();
    send("second");
    await flush();
    void thread.startRun({ parentId: "u0", sourceId: "a0", runConfig: {} });
    await flush();
    thread.cancelRun();
    await gate.release();

    initialization.resolve();
    await flush();
    expect(dispatched).toEqual(["hi", "first"]);

    await gate.release();
    expect(dispatched).toEqual(["hi", "first", "second"]);
    await gate.release();
  });

  it("sends a later queued send when a send waiting on the history load is cancelled", async () => {
    let releaseLoad!: () => void;
    const loaded = new Promise<void>((resolve) => (releaseLoad = resolve));
    const gate = createGate();
    const { thread, dispatched, send } = createThread({
      clearOnCancel: false,
      wait: gate.wait,
      historyAdapter: {
        load: () => loaded.then(() => ({ messages: [] })),
        async append() {},
      },
    });

    thread.__internal_load();
    send("first");
    await flush();
    thread.cancelRun();
    send("second");
    await flush();
    releaseLoad();
    await flush();
    expect(dispatched).toEqual(["first"]);

    await gate.release();
    expect(dispatched).toEqual(["first", "second"]);
    await gate.release();
  });

  it("holds a queued send behind a run started in the tick after another run ends", async () => {
    const gate = createGate();
    const { thread, dispatched, send } = createThread({
      history: true,
      wait: gate.wait,
    });
    let followUps = 0;
    thread.unstable_on("runEnd", () => {
      if (followUps++ > 0) return;
      queueMicrotask(() => {
        void thread.startRun({ parentId: "u0", sourceId: null, runConfig: {} });
      });
    });

    void thread.startRun({ parentId: "u0", sourceId: "a0", runConfig: {} });
    await flush();
    await gate.release();
    expect(dispatched).toEqual(["hi", "hi"]);

    send("queued");
    await flush();
    expect(dispatched).toEqual(["hi", "hi"]);

    await gate.release();
    expect(dispatched).toEqual(["hi", "hi", "queued"]);
    await gate.release();
  });

  it("keeps sending after a cancel between a run's end and a run started in the same tick", async () => {
    const gate = createGate();
    const { thread, dispatched, send } = createThread({
      history: true,
      clearOnCancel: false,
      wait: gate.wait,
    });
    let followUps = 0;
    thread.unstable_on("runEnd", () => {
      if (followUps++ > 0) return;
      queueMicrotask(() => {
        thread.cancelRun();
        void thread.startRun({ parentId: "u0", sourceId: null, runConfig: {} });
      });
    });

    void thread.startRun({ parentId: "u0", sourceId: "a0", runConfig: {} });
    await flush();
    await gate.release();
    expect(dispatched).toEqual(["hi", "hi"]);
    await gate.release();

    send("queued");
    await flush();
    expect(dispatched).toEqual(["hi", "hi", "queued"]);
    await gate.release();
  });

  it("holds a queued send behind a running send when a cancelled run settles after the runs that replaced it", async () => {
    const pending: (() => void)[] = [];
    const { thread, dispatched, send } = createThread({
      history: true,
      clearOnCancel: false,
      wait: async (message) => {
        const isRegenerate = message?.id === "u0";
        if (!isRegenerate) await new Promise<void>((r) => pending.push(r));
      },
    });

    send("first");
    await flush();
    thread.cancelRun();
    void thread.startRun({ parentId: "u0", sourceId: null, runConfig: {} });
    await flush();
    void thread.startRun({ parentId: "u0", sourceId: null, runConfig: {} });
    await flush();

    let sent = false;
    thread.unstable_on("runEnd", () => {
      if (sent) return;
      sent = true;
      queueMicrotask(() => send("second"));
    });
    pending.shift()!();
    await flush();
    expect(dispatched).toContain("second");

    send("third");
    await flush();
    expect(dispatched).not.toContain("third");
    for (const release of pending) release();
  });

  it("holds a queued send made after a cancel behind a regenerate that replaces the cancelled run", async () => {
    const pending: (() => void)[] = [];
    const { thread, dispatched, send } = createThread({
      history: true,
      clearOnCancel: false,
      wait: () => new Promise<void>((r) => pending.push(r)),
    });

    send("first");
    await flush();
    thread.cancelRun();
    send("second");
    await flush();
    void thread.startRun({ parentId: "u0", sourceId: "a0", runConfig: {} });
    await flush();
    expect(dispatched).toEqual(["first", "hi"]);

    pending[1]!();
    await flush();
    expect(dispatched).toEqual(["first", "hi", "second"]);
    for (const release of pending) release();
  });

  it("holds a send behind a run that was active when the queue was enabled", async () => {
    const pending: (() => void)[] = [];
    const { dispatched, send, enableQueue } = createThread({
      queue: false,
      wait: () => new Promise<void>((r) => pending.push(r)),
    });

    send("first");
    await flush();
    enableQueue();
    send("second");
    await flush();
    expect(dispatched).toEqual(["first"]);

    pending.shift()!();
    await flush();
    expect(dispatched).toEqual(["first", "second"]);
    pending.shift()!();
  });

  it("holds a send behind an append that was waiting to start when the queue was enabled", async () => {
    const pending: (() => void)[] = [];
    const { thread, dispatched, send, enableQueue } = createThread({
      queue: false,
      wait: () => new Promise<void>((r) => pending.push(r)),
    });
    const initialization = createInitialization();
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    send("first");
    await flush();
    enableQueue();
    send("second");
    await flush();
    initialization.resolve();
    await flush();
    expect(dispatched).toEqual(["first"]);

    pending.shift()!();
    await flush();
    expect(dispatched).toEqual(["first", "second"]);
    pending.shift()!();
  });

  it("holds a send behind an append that was waiting when the queue was enabled while a regenerate ends", async () => {
    const gate = createGate();
    const { thread, dispatched, send, enableQueue } = createThread({
      history: true,
      queue: false,
      wait: gate.wait,
    });
    const initialization = createInitialization();
    thread.__internal_setGetInitializePromise(() => initialization.promise);

    send("first");
    await flush();
    enableQueue();
    send("second");
    void thread.startRun({ parentId: "u0", sourceId: "a0", runConfig: {} });
    await flush();
    await gate.release();
    expect(dispatched).toEqual(["hi"]);

    initialization.resolve();
    await flush();
    expect(dispatched).toEqual(["hi", "first"]);

    await gate.release();
    expect(dispatched).toEqual(["hi", "first", "second"]);
    await gate.release();
  });

  it("holds a send behind an append that was waiting when the queue was enabled during a run", async () => {
    const gate = createGate();
    const { thread, dispatched, send, enableQueue } = createThread({
      queue: false,
      wait: gate.wait,
    });
    const initialization = createInitialization();

    send("first");
    await flush();
    thread.__internal_setGetInitializePromise(() => initialization.promise);
    send("second");
    await flush();
    enableQueue();
    send("third");
    await gate.release();
    expect(dispatched).toEqual(["first"]);

    initialization.resolve();
    await flush();
    expect(dispatched).toEqual(["first", "second"]);

    await gate.release();
    expect(dispatched).toEqual(["first", "second", "third"]);
    await gate.release();
  });

  it("sends after an append that was waiting when the queue was enabled fails to start", async () => {
    const { thread, dispatched, send, enableQueue } = createThread({
      queue: false,
    });
    const initialization = createInitialization();
    let initPromise: Promise<void> | undefined = initialization.promise;
    thread.__internal_setGetInitializePromise(() => initPromise);

    const first = thread.append({
      ...userMessage("first"),
      parentId: null,
    });
    await flush();
    enableQueue();
    initPromise = undefined;
    send("second");
    await flush();
    expect(dispatched).toEqual([]);

    initialization.reject(new Error("init failed"));
    await expect(first).rejects.toSatisfy(isMessageNotSentError);
    await flush();
    expect(dispatched).toEqual(["second"]);
  });

  it("sends one at a time after cancelling a run that was active when the queue was enabled", async () => {
    const pending: (() => void)[] = [];
    const { thread, dispatched, send, enableQueue } = createThread({
      queue: false,
      clearOnCancel: false,
      wait: () => new Promise<void>((r) => pending.push(r)),
    });

    send("first");
    await flush();
    enableQueue();
    thread.cancelRun();
    send("second");
    send("third");
    await flush();
    expect(dispatched).toEqual(["first"]);

    pending.shift()!();
    await flush();
    expect(dispatched).toEqual(["first", "second"]);

    pending.shift()!();
    await flush();
    expect(dispatched).toEqual(["first", "second", "third"]);
    pending.shift()!();
  });

  it("holds a send behind a regenerate that replaces a cancelled run after the queue was re-enabled", async () => {
    const pending: (() => void)[] = [];
    const { thread, dispatched, send, enableQueue } = createThread({
      history: true,
      clearOnCancel: false,
      wait: () => new Promise<void>((r) => pending.push(r)),
    });

    send("first");
    send("second");
    await flush();
    thread.cancelRun();
    enableQueue(false);
    enableQueue();
    send("third");
    send("fourth");
    await flush();
    expect(dispatched).toEqual(["first"]);
    void thread.startRun({ parentId: "u0", sourceId: "a0", runConfig: {} });
    await flush();
    expect(dispatched).toEqual(["first", "hi"]);

    pending[1]!();
    await flush();
    expect(dispatched).toEqual(["first", "hi", "third"]);

    pending[2]!();
    await flush();
    expect(dispatched).toEqual(["first", "hi", "third", "fourth"]);
    for (const release of pending) release();
  });
});

describe("history scope persistence", () => {
  const chatModel: ChatModelAdapter = { run: async () => ({ content: [] }) };
  const historyFor = (
    scopeId: string,
    overrides: Partial<ThreadHistoryAdapter> = {},
  ): ThreadHistoryAdapter => ({
    scopeId,
    load: async () => ({
      messages: [
        {
          parentId: null,
          message: {
            id: "shared",
            role: "assistant",
            content: [{ type: "text", text: scopeId }],
            status: { type: "complete", reason: "stop" },
            createdAt: new Date(0),
            metadata: {
              custom: {},
              unstable_state: {},
              unstable_annotations: [],
              unstable_data: [],
              steps: [],
            },
          },
        },
      ],
    }),
    append: async () => {},
    ...overrides,
  });

  it("keeps the new scope's message when an earlier delete finishes", async () => {
    let finishDelete!: () => void;
    const pendingDelete = new Promise<void>((resolve) => {
      finishDelete = resolve;
    });
    const thread = createThread(chatModel, {
      history: historyFor("first", { delete: () => pendingDelete }),
    });
    await thread.__internal_load();
    const deletion = thread.deleteMessage("shared");

    thread.__internal_setOptions({
      adapters: { chatModel, history: historyFor("second") },
    });
    await thread.__internal_load();
    finishDelete();
    await deletion;

    expect(thread.messages[0]?.content).toEqual([
      { type: "text", text: "second" },
    ]);
  });

  it("does not carry deleted-message tombstones into another scope", async () => {
    const thread = createThread(chatModel, {
      history: historyFor("first", { delete: async () => {} }),
    });
    await thread.__internal_load();
    await thread.deleteMessage("shared");
    const update = vi.fn<NonNullable<ThreadHistoryAdapter["update"]>>(
      async () => {},
    );
    thread.__internal_setOptions({
      adapters: { chatModel, history: historyFor("second", { update }) },
    });
    await thread.__internal_load();

    thread.submitFeedback({ messageId: "shared", type: "positive" });
    await flush();

    expect(update).toHaveBeenCalledOnce();
  });

  it("releases current writes and drops queued writes from the previous scope", async () => {
    let finishUpdate!: () => void;
    const pendingUpdate = new Promise<void>((resolve) => {
      finishUpdate = resolve;
    });
    const firstUpdate = vi.fn(() => pendingUpdate);
    const secondUpdate = vi.fn(async () => {});
    const thread = createThread(chatModel, {
      history: historyFor("first", { update: firstUpdate }),
    });
    await thread.__internal_load();
    thread.submitFeedback({ messageId: "shared", type: "positive" });
    thread.submitFeedback({ messageId: "shared", type: "negative" });

    thread.__internal_setOptions({
      adapters: {
        chatModel,
        history: historyFor("second", { update: secondUpdate }),
      },
    });
    await thread.__internal_load();
    thread.submitFeedback({ messageId: "shared", type: "positive" });
    await flush();
    expect.soft(secondUpdate).toHaveBeenCalledOnce();

    finishUpdate();
    await flush();
    expect(firstUpdate).toHaveBeenCalledOnce();
  });

  it("keeps a replacement message when an older optimistic append rolls back", async () => {
    let finishInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      finishInitialization = resolve;
    });
    const thread = createThread(chatModel, {
      history: historyFor("first", { load: async () => ({ messages: [] }) }),
    });
    await thread.__internal_load();
    thread.__internal_setGetInitializePromise(() => initialization);
    const append = thread.append({
      ...userMessage("pending"),
      startRun: false,
    });
    const id = thread.messages.at(-1)!.id;
    const replacement = await historyFor("second").load();
    const stored = replacement.messages[0]!;
    thread.__internal_setOptions({
      adapters: {
        chatModel,
        history: historyFor("second", {
          load: async () => ({
            messages: [{ ...stored, message: { ...stored.message, id } }],
          }),
        }),
      },
    });
    await thread.__internal_load();
    finishInitialization();
    await append;
    expect(thread.messages[0]?.id).toBe(id);
    expect(thread.messages[0]?.content).toEqual([
      { type: "text", text: "second" },
    ]);
  });

  it("does not settle an old run into the new scope's listeners or suggestions", async () => {
    let finishRun!: (result: ChatModelRunResult) => void;
    const run = vi.fn(
      () =>
        new Promise<ChatModelRunResult>((resolve) => {
          finishRun = resolve;
        }),
    );
    const model: ChatModelAdapter = { run };
    const thread = createThread(model, { history: historyFor("first") });
    await thread.__internal_load();
    const append = thread.append(userMessage("start"));
    await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
    const generate = vi.fn(async () => []);
    thread.__internal_setOptions({
      adapters: {
        chatModel: model,
        history: historyFor("second"),
        suggestion: { generate },
      },
    });
    await thread.__internal_load();
    const runEnd = vi.fn();
    thread.unstable_on("runEnd", runEnd);
    finishRun({ content: [{ type: "text", text: "late answer" }] });
    await append;
    expect.soft(runEnd).not.toHaveBeenCalled();
    expect.soft(generate).not.toHaveBeenCalled();
    expect(thread.messages[0]?.content).toEqual([
      { type: "text", text: "second" },
    ]);
  });

  it("starts new queued work without waiting for an old scope's model", async () => {
    let finishFirst!: (result: ChatModelRunResult) => void;
    const firstResult = new Promise<ChatModelRunResult>((resolve) => {
      finishFirst = resolve;
    });
    const run = vi
      .fn<ChatModelAdapter["run"]>()
      .mockReturnValueOnce(firstResult)
      .mockResolvedValue({ content: [{ type: "text", text: "new answer" }] });
    const model: ChatModelAdapter = { run };
    const thread = new LocalRuntimeCore(
      {
        adapters: { chatModel: model, history: historyFor("first") },
        unstable_enableMessageQueue: true,
      },
      undefined,
    ).threads.getMainThreadRuntimeCore();
    await thread.__internal_load();
    await thread.append({ ...userMessage("first"), parentId: "shared" });
    await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
    thread.__internal_setOptions({
      adapters: { chatModel: model, history: historyFor("second") },
      unstable_enableMessageQueue: true,
    });
    await thread.__internal_load();
    await thread.append({ ...userMessage("second"), parentId: "shared" });
    await flush();
    expect.soft(run).toHaveBeenCalledTimes(2);
    finishFirst({ content: [] });
    await flush();
  });

  it("starts new queued work while an old scope's append waits to start", async () => {
    let finishInitialization!: () => void;
    const initialization = new Promise<void>((resolve) => {
      finishInitialization = resolve;
    });
    const run = vi.fn<ChatModelAdapter["run"]>(async () => ({ content: [] }));
    const model: ChatModelAdapter = { run };
    const thread = new LocalRuntimeCore(
      {
        adapters: { chatModel: model, history: historyFor("first") },
        unstable_enableMessageQueue: true,
      },
      undefined,
    ).threads.getMainThreadRuntimeCore();
    await thread.__internal_load();
    thread.__internal_setGetInitializePromise(() => initialization);
    void thread.append({ ...userMessage("first"), parentId: "shared" });
    await flush();
    expect(run).not.toHaveBeenCalled();

    thread.__internal_setOptions({
      adapters: { chatModel: model, history: historyFor("second") },
      unstable_enableMessageQueue: true,
    });
    thread.__internal_setGetInitializePromise(() => undefined);
    await thread.__internal_load();
    await thread.append({ ...userMessage("second"), parentId: "shared" });
    await flush();
    expect(run).toHaveBeenCalledOnce();

    finishInitialization();
    await flush();
    expect(run).toHaveBeenCalledOnce();
  });

  it("does not report an old write failure to the current scope", async () => {
    const error = new Error("old scope write failed");
    let failUpdate!: (reason: unknown) => void;
    const pendingUpdate = new Promise<void>((_, reject) => {
      failUpdate = reject;
    });
    const thread = createThread(chatModel, {
      history: historyFor("first", { update: () => pendingUpdate }),
    });
    await thread.__internal_load();
    thread.submitFeedback({ messageId: "shared", type: "positive" });
    thread.__internal_setOptions({
      adapters: { chatModel, history: historyFor("second") },
    });
    await thread.__internal_load();
    const listener = vi.fn();
    thread.unstable_on("historyWriteError", listener);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    failUpdate(error);
    await flush();

    expect(listener).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledOnce();
  });
});
