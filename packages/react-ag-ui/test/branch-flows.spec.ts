"use client";

import { agUiWireMessageId } from "../src/runtime/adapter/conversions";

import { describe, expect, it, vi } from "vitest";
import { ExportedMessageRepository } from "@assistant-ui/core";
import type {
  AppendMessage,
  ChatModelRunResult,
  ThreadAssistantMessage,
  ThreadHistoryAdapter,
  ThreadMessage,
} from "@assistant-ui/core";
import type { HttpAgent } from "@ag-ui/client";
import { iterateToolCallParts } from "@assistant-ui/core/internal";
import { AgUiThreadController } from "../src/runtime/AgUiThreadController";
import { makeLogger } from "../src/runtime/logger";

const localId = (core: AgUiThreadController, wireId: string) => {
  const item = core
    .getMessageRepository()
    .messages.find(({ message }) => agUiWireMessageId(message) === wireId);
  expect(item, `Missing message with wire id "${wireId}"`).toBeDefined();
  return item!.message.id;
};

const createAppendMessage = (
  overrides: Partial<AppendMessage> = {},
): AppendMessage => ({
  role: "user",
  content: [{ type: "text" as const, text: "hi" }],
  attachments: [],
  metadata: { custom: {} },
  createdAt: new Date(),
  parentId: overrides.parentId ?? null,
  sourceId: overrides.sourceId ?? null,
  runConfig: overrides.runConfig ?? {},
  startRun: overrides.startRun ?? true,
});

const noopLogger = makeLogger();

const createCore = (
  agent: HttpAgent,
  hooks: { history?: ThreadHistoryAdapter } = {},
) =>
  new AgUiThreadController({
    agent,
    logger: noopLogger,
    showThinking: true,
    ...(hooks.history ? { history: hooks.history } : {}),
  });

const finalizingAgent = (text: string) =>
  ({
    runAgent: vi.fn(async (_input, subscriber) => {
      subscriber.onTextMessageContentEvent?.({
        event: { type: "TEXT_MESSAGE_CONTENT", delta: text },
      });
      subscriber.onRunFinalized?.();
    }),
  }) as unknown as HttpAgent;

const emitAssistantText = (
  subscriber: any,
  messageId: string,
  delta: string,
) => {
  subscriber.onTextMessageStartEvent?.({
    event: { type: "TEXT_MESSAGE_START", messageId },
  });
  subscriber.onTextMessageContentEvent?.({
    event: { type: "TEXT_MESSAGE_CONTENT", messageId, delta },
  });
  subscriber.onTextMessageEndEvent?.({
    event: { type: "TEXT_MESSAGE_END", messageId },
  });
};

const emitReasoning = (subscriber: any, messageId: string, delta: string) => {
  subscriber.onReasoningMessageStartEvent?.({
    event: { type: "REASONING_MESSAGE_START", messageId },
  });
  subscriber.onReasoningMessageContentEvent?.({
    event: { type: "REASONING_MESSAGE_CONTENT", messageId, delta },
  });
  subscriber.onReasoningMessageEndEvent?.({
    event: { type: "REASONING_MESSAGE_END", messageId },
  });
};

describe("AgUiThreadController branch flows", () => {
  it("append: records the visible pair and persists user then assistant with correct parents", async () => {
    const agent = finalizingAgent("Hello");
    const append = vi.fn().mockResolvedValue(undefined);
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
    };

    const core = createCore(agent, { history: historyAdapter });
    await core.append(createAppendMessage());

    const messages = core.getMessages();
    expect(messages).toHaveLength(2);
    expect(messages[0]!.role).toBe("user");
    expect(messages[1]!.role).toBe("assistant");

    const userId = messages[0]!.id;
    const assistantId = messages[1]!.id;

    expect(append.mock.calls[0]?.[0]).toMatchObject({
      parentId: null,
      message: { id: userId, role: "user" },
    });
    expect(append.mock.calls[1]?.[0]).toMatchObject({
      parentId: userId,
      message: { id: assistantId, role: "assistant" },
    });
  });

  it("append at the root again replaces the visible pair with a fresh sibling turn", async () => {
    let callCount = 0;
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        callCount++;
        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            delta: callCount === 1 ? "first reply" : "second reply",
          },
        });
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const append = vi.fn().mockResolvedValue(undefined);
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());
    const firstUserId = core.getMessages()[0]!.id;
    const firstAssistantId = core.getMessages()[1]!.id;

    append.mockClear();
    await core.append(createAppendMessage({ parentId: null }));

    const messages = core.getMessages();
    expect(messages).toHaveLength(2);
    expect(messages.map((m) => m.id)).not.toContain(firstUserId);
    expect(messages.map((m) => m.id)).not.toContain(firstAssistantId);
    expect(messages[0]!.role).toBe("user");
    expect(messages[1]!.role).toBe("assistant");

    const newUserId = messages[0]!.id;
    expect(append.mock.calls[0]?.[0]).toMatchObject({
      parentId: null,
      message: { id: newUserId, role: "user" },
    });
  });

  it("reload: regenerates the assistant reply and persists it under the same parent", async () => {
    let callCount = 0;
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        callCount++;
        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            delta: callCount === 1 ? "first" : "second",
          },
        });
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const append = vi.fn().mockResolvedValue(undefined);
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());
    const userId = core.getMessages()[0]!.id;

    append.mockClear();
    await core.reload(userId);

    const messages = core.getMessages();
    expect(messages).toHaveLength(2);
    expect(messages[0]!.id).toBe(userId);
    const newAssistant = messages[1] as ThreadAssistantMessage;
    expect(newAssistant.content[0]).toMatchObject({
      type: "text",
      text: "second",
    });

    expect(append.mock.calls.at(-1)?.[0]).toMatchObject({
      parentId: userId,
      message: { id: newAssistant.id, role: "assistant" },
    });
  });

  it("reload: preserves branch parents and snapshot-delivered assistant ids", async () => {
    let runCount = 0;
    let userId = "";
    let previousAssistantId = "";
    const regeneratedAssistantId = "assistant-regenerated";
    const snapshotAssistantId = "assistant-from-snapshot";
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        runCount++;
        if (runCount === 1) {
          subscriber.onTextMessageContentEvent?.({
            event: { type: "TEXT_MESSAGE_CONTENT", delta: "first" },
          });
          subscriber.onRunFinalized?.();
          return;
        }

        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [
              { id: userId, role: "user", content: "hi" },
              {
                id: runCount === 2 ? previousAssistantId : snapshotAssistantId,
                role: "assistant",
                content: runCount === 2 ? "first" : "snapshot",
              },
            ],
          },
        });
        emitAssistantText(
          subscriber,
          runCount === 2 ? regeneratedAssistantId : snapshotAssistantId,
          runCount === 2 ? "second" : "continued",
        );
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const append = vi.fn().mockResolvedValue(undefined);
    const update = vi.fn().mockResolvedValue(undefined);
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
      update,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());
    const initialMessages = core.getMessages();
    userId = initialMessages[0]!.id;
    previousAssistantId = initialMessages[1]!.id;
    append.mockClear();

    await core.reload(userId);

    expect
      .soft(core.getMessages().map((message) => agUiWireMessageId(message)))
      .toEqual([userId, regeneratedAssistantId]);
    expect.soft(append.mock.calls.at(-1)?.[0]).toMatchObject({
      parentId: userId,
      message: { id: localId(core, regeneratedAssistantId), role: "assistant" },
    });

    await core.reload(userId);

    const messages = core.getMessages();
    expect(messages.map((message) => agUiWireMessageId(message))).toEqual([
      userId,
      snapshotAssistantId,
    ]);
    expect((messages[1] as ThreadAssistantMessage).content[0]).toMatchObject({
      type: "text",
      text: "snapshotcontinued",
    });
    expect(update).not.toHaveBeenCalled();
    expect(append.mock.calls.at(-1)?.[0]).toMatchObject({
      parentId: userId,
      message: {
        id: snapshotAssistantId,
        role: "assistant",
        content: [{ type: "text", text: "snapshotcontinued" }],
      },
    });
  });

  it("reload: keeps an earlier answer when a tool snapshot ends at its parent", async () => {
    let runCount = 0;
    let userId = "";
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        runCount++;
        if (runCount === 1) {
          subscriber.onToolCallStartEvent?.({
            event: {
              type: "TOOL_CALL_START",
              toolCallId: "c1",
              toolCallName: "lookup",
              parentMessageId: "a1",
            },
          });
          subscriber.onToolCallEndEvent?.({
            event: { type: "TOOL_CALL_END", toolCallId: "c1" },
          });
          subscriber.onToolCallResultEvent?.({
            event: {
              type: "TOOL_CALL_RESULT",
              toolCallId: "c1",
              messageId: "t1",
              content: "ok",
            },
          });
        } else {
          subscriber.onMessagesSnapshotEvent?.({
            event: {
              type: "MESSAGES_SNAPSHOT",
              messages: [
                { id: userId, role: "user", content: "hi" },
                {
                  id: "a1",
                  role: "assistant",
                  toolCalls: [
                    {
                      id: "c1",
                      type: "function",
                      function: { name: "lookup", arguments: "{}" },
                    },
                  ],
                },
                {
                  id: "t1",
                  role: "tool",
                  toolCallId: "c1",
                  content: "ok",
                },
              ],
            },
          });
        }

        emitAssistantText(subscriber, `b${runCount}`, `answer ${runCount}`);
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const core = createCore(agent);

    await core.append(createAppendMessage());
    userId = core.getMessages()[0]!.id;
    await core.reload(localId(core, "a1"));

    const repository = core.getMessageRepository();
    const answerBranches = repository.messages
      .filter(
        ({ message }) =>
          agUiWireMessageId(message) === "b1" ||
          agUiWireMessageId(message) === "b2",
      )
      .map(({ message, parentId }) => [message.id, parentId]);
    expect(answerBranches).toEqual([
      [localId(core, "b1"), localId(core, "a1")],
      [localId(core, "b2"), localId(core, "a1")],
    ]);
    expect(
      core.getMessages().map((message) => agUiWireMessageId(message)),
    ).toEqual([userId, "a1", "b2"]);
  });

  it("reload: follows a snapshot head introduced during a branch run", async () => {
    let runCount = 0;
    let userId = "";
    const snapshotStepId = "assistant-snapshot-step";
    const followupAssistantId = "assistant-followup";
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        runCount++;
        if (runCount === 1) {
          subscriber.onTextMessageContentEvent?.({
            event: { type: "TEXT_MESSAGE_CONTENT", delta: "first" },
          });
          subscriber.onRunFinalized?.();
          return;
        }

        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [
              { id: userId, role: "user", content: "hi" },
              {
                id: snapshotStepId,
                role: "assistant",
                content: "snapshot step",
              },
            ],
          },
        });
        emitAssistantText(subscriber, followupAssistantId, "continued");
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const core = createCore(agent);

    await core.append(createAppendMessage());
    userId = core.getMessages()[0]!.id;

    await core.reload(userId);

    expect(
      core.getMessages().map((message) => agUiWireMessageId(message)),
    ).toEqual([userId, snapshotStepId, followupAssistantId]);
    expect(
      core
        .getMessageRepository()
        .messages.find(
          ({ message }) => agUiWireMessageId(message) === followupAssistantId,
        ),
    ).toMatchObject({ parentId: snapshotStepId });
  });

  it.each(["finished", "eof"])(
    "settles the previous assistant when a snapshot advances the head (%s)",
    async (ending) => {
      let runCount = 0;
      let userId = "";
      const agent = {
        runAgent: vi.fn(async (_input, subscriber) => {
          if (++runCount === 1) {
            subscriber.onRunFinalized?.();
            return;
          }
          emitAssistantText(subscriber, "assistant-a", "streamed A");
          subscriber.onMessagesSnapshotEvent?.({
            event: {
              type: "MESSAGES_SNAPSHOT",
              messages: [
                { id: userId, role: "user", content: "hi" },
                { id: "assistant-a", role: "assistant", content: "snapshot A" },
                { id: "assistant-b", role: "assistant", content: "snapshot B" },
              ],
            },
          });
          if (ending === "finished") {
            subscriber.onRunFinishedEvent?.({
              event: {
                type: "RUN_FINISHED",
                threadId: "thread",
                runId: "run",
                outcome: { type: "success" },
              },
              outcome: "success",
              pendingToolCallIds: [],
            });
          }
          subscriber.onRunFinalized?.();
        }),
      } as unknown as HttpAgent;
      const core = createCore(agent);

      await core.append(createAppendMessage());
      userId = core.getMessages()[0]!.id;
      await core.reload(userId);

      expect(
        core.getMessages().map((message) => agUiWireMessageId(message)),
      ).toEqual([userId, "assistant-a", "assistant-b"]);
      expect(core.getMessages()[1]).toMatchObject({
        content: [{ type: "text", text: "snapshot A" }],
        status: { type: "complete" },
      });
      expect(core.getMessages()[2]).toMatchObject({
        content: [{ type: "text", text: "snapshot B" }],
      });
      expect(core.getMessages()[2]?.status?.type).toBe("complete");
    },
  );

  it("updates history when a snapshot refreshes the active server assistant", async () => {
    const serverAssistantId = "assistant-server";
    const update = vi.fn().mockResolvedValue(undefined);
    const append = vi.fn().mockResolvedValue(undefined);
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        const userId = input.messages.find(
          ({ role }: { role: string }) => role === "user",
        ).id;
        subscriber.onTextMessageStartEvent?.({
          event: {
            type: "TEXT_MESSAGE_START",
            messageId: serverAssistantId,
          },
        });
        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            messageId: serverAssistantId,
            delta: "before",
          },
        });
        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [
              { id: userId, role: "user", content: "hi" },
              {
                id: serverAssistantId,
                role: "assistant",
                content: "snapshot",
              },
            ],
          },
        });
        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            messageId: serverAssistantId,
            delta: " after",
          },
        });
        subscriber.onTextMessageEndEvent?.({
          event: {
            type: "TEXT_MESSAGE_END",
            messageId: serverAssistantId,
          },
        });
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
      update,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());

    const messages = core.getMessages();
    const assistant = messages[1] as ThreadAssistantMessage;
    const writes = append.mock.calls.filter(
      ([item]) => agUiWireMessageId(item.message) === serverAssistantId,
    );
    expect(writes).toHaveLength(1);
    expect(writes[0]?.[0]).toMatchObject({
      parentId: messages[0]!.id,
      message: { id: localId(core, serverAssistantId), role: "assistant" },
    });
    expect(writes[0]?.[0].message.content).toEqual(assistant.content);
    expect(update).not.toHaveBeenCalled();
  });

  it("does not rewrite a previous assistant when regeneration reuses its id", async () => {
    let runCount = 0;
    let userId = "";
    let previousAssistantId = "";
    const update = vi.fn().mockResolvedValue(undefined);
    const append = vi.fn().mockResolvedValue(undefined);
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        runCount++;
        if (runCount === 1) {
          subscriber.onTextMessageContentEvent?.({
            event: { type: "TEXT_MESSAGE_CONTENT", delta: "first" },
          });
          subscriber.onRunFinalized?.();
          return;
        }

        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [
              { id: userId, role: "user", content: "hi" },
              {
                id: previousAssistantId,
                role: "assistant",
                content: "first",
              },
            ],
          },
        });
        emitAssistantText(subscriber, previousAssistantId, "replacement");
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
      update,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());
    const initialMessages = core.getMessages();
    userId = initialMessages[0]!.id;
    previousAssistantId = initialMessages[1]!.id;
    append.mockClear();

    await core.reload(userId);

    const messages = core.getMessages();
    expect(messages.map(({ id }) => id)).toEqual([userId, previousAssistantId]);
    expect((messages[1] as ThreadAssistantMessage).content).toEqual([
      { type: "text", text: "first" },
    ]);
    expect(update).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
  });

  it("persists snapshot assistants with append-only history", async () => {
    const serverAssistantId = "assistant-server";
    const append = vi.fn().mockResolvedValue(undefined);
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        const userId = input.messages.find(
          ({ role }: { role: string }) => role === "user",
        ).id;
        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [
              { id: userId, role: "user", content: "hi" },
              {
                id: serverAssistantId,
                role: "assistant",
                content: "snapshot",
              },
            ],
          },
        });
        emitAssistantText(subscriber, serverAssistantId, " after");
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());

    expect(
      append.mock.calls.some(([item]) => item.message.id === serverAssistantId),
    ).toBe(true);
  });

  it("retains persisted assistants after a snapshot clears the visible path", async () => {
    const serverAssistantId = "assistant-server";
    let runCount = 0;
    const append = vi.fn().mockResolvedValue(undefined);
    const agent = {
      runAgent: vi.fn(async (_input: any, subscriber: any) => {
        runCount++;
        emitAssistantText(
          subscriber,
          serverAssistantId,
          runCount === 1 ? "first" : "second",
        );
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());
    core.applyExternalMessages([]);
    await core.reload(null);

    expect(
      append.mock.calls.filter(
        ([item]) => agUiWireMessageId(item.message) === serverAssistantId,
      ),
    ).toHaveLength(1);
  });

  it("retries a failed append on the next persistable transition", async () => {
    const serverAssistantId = "assistant-server";
    let assistantAppends = 0;
    const append = vi.fn().mockImplementation(({ message }: any) => {
      if (
        agUiWireMessageId(message) === serverAssistantId &&
        ++assistantAppends === 1
      ) {
        return Promise.reject(new Error("write failed"));
      }
      return Promise.resolve(undefined);
    });
    const agent = {
      runAgent: vi.fn(async (_input: any, subscriber: any) => {
        emitAssistantText(subscriber, serverAssistantId, "answer");
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());
    await vi.waitFor(() => expect(assistantAppends).toBe(1));
    const persistedId = core.getMessages().at(-1)!.id;

    core.applyExternalMessages([]);
    await core.reload(null);
    await vi.waitFor(() => expect(assistantAppends).toBe(2));
    expect(
      append.mock.calls
        .filter(
          ([item]) => agUiWireMessageId(item.message) === serverAssistantId,
        )
        .map(([item]) => item.message.id),
    ).toEqual([persistedId, persistedId]);

    core.applyExternalMessages([]);
    await core.reload(null);
    expect(assistantAppends).toBe(2);
  });

  it("does not start a second append while one is in flight", async () => {
    const serverAssistantId = "assistant-server";
    let resolveAppend = () => {};
    const gate = new Promise<void>((resolve) => {
      resolveAppend = resolve;
    });
    const append = vi.fn().mockImplementation(({ message }: any) => {
      if (agUiWireMessageId(message) === serverAssistantId) return gate;
      return Promise.resolve(undefined);
    });
    const agent = {
      runAgent: vi.fn(async (_input: any, subscriber: any) => {
        emitAssistantText(subscriber, serverAssistantId, "answer");
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
    };
    const core = createCore(agent, { history: historyAdapter });

    const assistantAppends = () =>
      append.mock.calls.filter(
        ([item]: any[]) =>
          agUiWireMessageId(item.message) === serverAssistantId,
      ).length;

    await core.append(createAppendMessage());
    expect(assistantAppends()).toBe(1);

    core.applyExternalMessages([]);
    await core.reload(null);
    expect(assistantAppends()).toBe(1);

    resolveAppend();
    core.applyExternalMessages([]);
    await core.reload(null);
    expect(assistantAppends()).toBe(1);
  });

  it("retries a failed append and routes the persisted id to update", async () => {
    const serverAssistantId = "assistant-server";
    let serverAppends = 0;
    const append = vi.fn().mockImplementation((item: any) => {
      if (item.message.id !== serverAssistantId) return Promise.resolve();
      serverAppends++;
      if (serverAppends === 1) return Promise.reject(new Error("write failed"));
      return Promise.resolve(undefined);
    });
    const update = vi.fn().mockResolvedValue(undefined);
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        const userId = input.messages.find(
          ({ role }: { role: string }) => role === "user",
        )?.id;
        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [
              ...(userId ? [{ id: userId, role: "user", content: "hi" }] : []),
              {
                id: serverAssistantId,
                role: "assistant",
                content: "snapshot",
              },
            ],
          },
        });
        emitAssistantText(subscriber, serverAssistantId, " after");
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({ messages: [] }),
      append,
      update,
    };
    const core = createCore(agent, { history: historyAdapter });

    await core.append(createAppendMessage());
    await vi.waitFor(() => expect(serverAppends).toBe(1));

    core.applyExternalMessages([]);
    await core.reload(null);
    await vi.waitFor(() => expect(serverAppends).toBe(2));
    expect(update).not.toHaveBeenCalled();

    core.applyExternalMessages([]);
    await core.reload(null);
    await vi.waitFor(() =>
      expect(
        update.mock.calls.some(
          ([item]) => item.message.id === serverAssistantId,
        ),
      ).toBe(true),
    );
    expect(serverAppends).toBe(2);
  });

  it("keeps a recreated stable assistant after switching branches", async () => {
    const serverAssistantId = "server-assistant";
    let assistantLocalId!: string;
    let core: AgUiThreadController;
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        subscriber.onTextMessageStartEvent?.({
          event: {
            type: "TEXT_MESSAGE_START",
            messageId: serverAssistantId,
          },
        });
        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            messageId: serverAssistantId,
            delta: "Hello",
          },
        });

        const userMessage = core
          .getMessages()
          .find(({ role }) => role === "user");
        assistantLocalId = core.getMessages().at(-1)!.id;
        core.applyExternalMessages([userMessage!]);

        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            messageId: serverAssistantId,
            delta: " world",
          },
        });
        subscriber.onTextMessageEndEvent?.({
          event: {
            type: "TEXT_MESSAGE_END",
            messageId: serverAssistantId,
          },
        });
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;
    core = createCore(agent);

    await core.append(createAppendMessage());

    const assistant = core.getMessages().at(-1) as ThreadAssistantMessage;
    expect(assistant.id).toBe(assistantLocalId);
    expect(agUiWireMessageId(assistant)).toBe(serverAssistantId);
    expect(assistant.metadata.isOptimistic).not.toBe(true);
    await core.append(createAppendMessage({ parentId: null, startRun: false }));
    expect(
      core
        .getMessageRepository()
        .messages.map(({ message }) => agUiWireMessageId(message)),
    ).toContain(serverAssistantId);
  });

  it("reload: runAgent input reflects only the visible message path", async () => {
    const runInputs: any[] = [];
    let callCount = 0;
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        runInputs.push(input);
        callCount++;
        subscriber.onTextMessageContentEvent?.({
          event: {
            type: "TEXT_MESSAGE_CONTENT",
            delta: callCount === 1 ? "first" : "second",
          },
        });
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const core = createCore(agent);
    await core.append(createAppendMessage());
    const userId = core.getMessages()[0]!.id;

    await core.reload(userId);

    const secondInput = runInputs[1];
    expect(secondInput.messages).toHaveLength(1);
    expect(secondInput.messages[0]).toMatchObject({ id: userId, role: "user" });
  });

  it("append after a branchable load persists the new turn under the visible head", async () => {
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const repository = ExportedMessageRepository.fromBranchableArray(
      [
        {
          message: {
            id: "u1",
            role: "user",
            content: [{ type: "text", text: "Hello" }],
          },
          parentId: null,
        },
        {
          message: {
            id: "a1",
            role: "assistant",
            content: [{ type: "text", text: "Option A" }],
          },
          parentId: "u1",
        },
        {
          message: {
            id: "a2",
            role: "assistant",
            content: [{ type: "text", text: "Option B" }],
          },
          parentId: "u1",
        },
      ],
      { headId: "a2" },
    );

    const append = vi.fn().mockResolvedValue(undefined);
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue(repository),
      append,
    };

    const core = createCore(agent, { history: historyAdapter });
    await core.__internal_load();

    await core.append(createAppendMessage({ parentId: "a2" }));

    const messages = core.getMessages();
    expect(messages[0]!.id).toBe("u1");
    expect(messages[1]!.id).toBe("a2");
    expect(messages[2]!.role).toBe("user");

    const newUserId = messages[2]!.id;
    expect(append.mock.calls[0]?.[0]).toMatchObject({
      parentId: "a2",
      message: { id: newUserId, role: "user" },
    });
  });

  it("MESSAGES_SNAPSHOT echoing the appended user id refreshes the visible path with the server assistant", async () => {
    let echoedUserId = "";
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        echoedUserId = input.messages.find(
          (m: { role: string }) => m.role === "user",
        ).id;
        subscriber.onMessagesSnapshotEvent?.({
          event: {
            type: "MESSAGES_SNAPSHOT",
            messages: [
              { id: echoedUserId, role: "user", content: "hi" },
              {
                id: "server-assistant-1",
                role: "assistant",
                content: "hello there",
              },
            ],
          },
        });
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const core = createCore(agent);
    await core.append(createAppendMessage());

    const messages = core.getMessages();
    expect(messages).toHaveLength(2);
    expect(messages[0]!.id).toBe(echoedUserId);
    expect(messages[0]!.role).toBe("user");
    const assistant = messages[1] as ThreadAssistantMessage;
    expect(assistant.id).toBe("server-assistant-1");
    expect(assistant.content[0]).toMatchObject({
      type: "text",
      text: "hello there",
    });
  });

  it("resume after loading a linear two-message history replays without re-running the agent", async () => {
    const runAgent = vi.fn(async (_input, subscriber) => {
      subscriber.onRunFinalized?.();
    });
    const agent = { runAgent } as unknown as HttpAgent;

    const userMessage: ThreadMessage = {
      id: "msg-1",
      role: "user",
      createdAt: new Date(),
      content: [{ type: "text", text: "Hello" }],
      attachments: [],
      metadata: { custom: {} },
    };
    const assistantMessage: ThreadAssistantMessage = {
      id: "msg-2",
      role: "assistant",
      createdAt: new Date(),
      status: { type: "complete", reason: "unknown" },
      content: [{ type: "text", text: "partial" }],
      metadata: {
        unstable_state: null,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
    };

    let runningId!: string;
    const resume = vi.fn(async function* (): AsyncGenerator<
      ChatModelRunResult,
      void,
      unknown
    > {
      yield { content: [{ type: "text", text: "resumed content" }] };
      const inFlight = core.getMessages().at(-1) as ThreadAssistantMessage;
      runningId = inFlight.id;
      expect(inFlight.metadata.isOptimistic).toBe(true);
      yield { status: { type: "complete", reason: "unknown" } };
    });

    const append = vi.fn().mockResolvedValue(undefined);
    const historyAdapter: ThreadHistoryAdapter = {
      load: vi.fn().mockResolvedValue({
        headId: "msg-2",
        messages: [
          { message: userMessage, parentId: null },
          { message: assistantMessage, parentId: "msg-1" },
        ],
        unstable_resume: true,
      }),
      resume,
      append,
    };

    const core = createCore(agent, { history: historyAdapter });
    await core.__internal_load();

    expect(runAgent).not.toHaveBeenCalled();
    expect(resume).toHaveBeenCalledTimes(1);

    const messages = core.getMessages();
    const tail = messages.at(-1) as ThreadAssistantMessage;
    expect(messages.map((m) => m.id)).toEqual(["msg-1", "msg-2", runningId]);
    expect(tail.id).toBe(runningId);
    expect(tail.content.at(-1)).toMatchObject({
      type: "text",
      text: "resumed content",
    });
    expect(tail.metadata.isOptimistic).toBe(false);

    const repository = core.getMessageRepository();
    expect(repository.headId).toBe(runningId);
    expect(
      repository.messages.map(({ message, parentId }) => ({
        id: message.id,
        parentId,
      })),
    ).toEqual([
      { id: "msg-1", parentId: null },
      { id: "msg-2", parentId: "msg-1" },
      { id: runningId, parentId: "msg-2" },
    ]);
    await vi.waitFor(() =>
      expect(append).toHaveBeenCalledWith({
        parentId: "msg-2",
        message: expect.objectContaining({
          id: runningId,
          role: "assistant",
          metadata: expect.objectContaining({ isOptimistic: false }),
        }),
      }),
    );
  });

  it("edit: adds the edited message as a sibling branch and keeps the original turn", async () => {
    let callCount = 0;
    const agent = {
      runAgent: vi.fn(async (_input, subscriber) => {
        callCount++;
        emitAssistantText(
          subscriber,
          `assistant-${callCount}`,
          `answer ${callCount}`,
        );
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const core = createCore(agent);

    await core.append(createAppendMessage());
    const originalUserId = core.getMessages()[0]!.id;
    const originalAssistantId = core.getMessages()[1]!.id;

    await core.edit(
      createAppendMessage({
        parentId: null,
        sourceId: originalUserId,
        startRun: false,
      }),
    );
    const editedUserId = core.getMessages()[0]!.id;

    const entries = core.getMessageRepository().messages;
    expect(entries.map(({ message }) => message.id)).toContain(originalUserId);
    expect(entries.map(({ message }) => message.id)).toContain(
      originalAssistantId,
    );
    expect(
      entries.find(({ message }) => message.id === originalAssistantId)
        ?.parentId,
    ).toBe(originalUserId);
    expect(
      entries.find(({ message }) => message.id === editedUserId)?.parentId,
    ).toBeNull();
    expect(core.getMessages().map(({ id }) => id)).toEqual([editedUserId]);
  });

  it.each([
    { showThinking: true, expected: ["reasoning", "text"] },
    { showThinking: false, expected: ["text"] },
  ])(
    "MESSAGES_SNAPSHOT without reasoning records keeps earlier reasoning only while showThinking is $showThinking",
    async ({ showThinking, expected }) => {
      let runCount = 0;
      let userId = "";
      const agent = {
        runAgent: vi.fn(async (input: any, subscriber: any) => {
          runCount++;
          if (runCount === 1) {
            userId = input.messages.find(
              (m: { role: string }) => m.role === "user",
            ).id;
            emitReasoning(subscriber, "reasoning-1", "thinking");
            emitAssistantText(subscriber, "assistant-1", "Hello.");
            subscriber.onRunFinalized?.();
            return;
          }
          subscriber.onMessagesSnapshotEvent?.({
            event: {
              type: "MESSAGES_SNAPSHOT",
              messages: [
                { id: userId, role: "user", content: "hi" },
                { id: "assistant-1", role: "assistant", content: "Hello." },
              ],
            },
          });
          emitAssistantText(subscriber, "assistant-2", "Hi again.");
          subscriber.onRunFinalized?.();
        }),
      } as unknown as HttpAgent;

      const core = createCore(agent);
      await core.append(createAppendMessage());
      core.updateOptions({ agent, logger: noopLogger, showThinking });
      await core.append(
        createAppendMessage({ parentId: core.getMessages().at(-1)!.id }),
      );

      const first = core
        .getMessages()
        .find(
          (message) => agUiWireMessageId(message) === "assistant-1",
        ) as ThreadAssistantMessage;
      expect(first.content.map((part) => part.type)).toEqual(expected);
      expect(first.content.at(-1)).toMatchObject({
        type: "text",
        text: "Hello.",
      });
      if (showThinking) {
        expect(first.content[0]).toMatchObject({
          type: "reasoning",
          text: "thinking",
        });
      }
    },
  );

  it("MESSAGES_SNAPSHOT without activity keeps streamed activity after its text", async () => {
    let runCount = 0;
    let userId = "";
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        runCount++;
        if (runCount === 1) {
          userId = input.messages.find(
            (message: { role: string }) => message.role === "user",
          ).id;
          emitAssistantText(subscriber, "assistant-1", "Hello.");
          subscriber.onActivitySnapshotEvent?.({
            event: {
              type: "ACTIVITY_SNAPSHOT",
              messageId: "activity-1",
              activityType: "progress",
              content: { step: 1 },
            },
          });
        } else {
          subscriber.onMessagesSnapshotEvent?.({
            event: {
              type: "MESSAGES_SNAPSHOT",
              messages: [
                { id: userId, role: "user", content: "hi" },
                { id: "assistant-1", role: "assistant", content: "Hello." },
              ],
            },
          });
          emitAssistantText(subscriber, "assistant-2", "Hi again.");
        }
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const core = createCore(agent);
    await core.append(createAppendMessage());
    expect(
      (core.getMessages()[1] as ThreadAssistantMessage).content,
    ).toMatchObject([
      { type: "text", text: "Hello." },
      { type: "data", name: "agui-activity/progress", data: { step: 1 } },
    ]);
    await core.append(
      createAppendMessage({ parentId: core.getMessages().at(-1)!.id }),
    );

    const first = core
      .getMessages()
      .find(
        (message) => agUiWireMessageId(message) === "assistant-1",
      ) as ThreadAssistantMessage;
    expect(first.content).toMatchObject([
      { type: "text", text: "Hello." },
      { type: "data", name: "agui-activity/progress", data: { step: 1 } },
    ]);
  });

  it("MESSAGES_SNAPSHOT without reasoning keeps reasoning around a tool call", async () => {
    let runCount = 0;
    let userId = "";
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        runCount++;
        if (runCount === 1) {
          userId = input.messages.find(
            (message: { role: string }) => message.role === "user",
          ).id;
          emitReasoning(subscriber, "reasoning-a", "A");
          subscriber.onToolCallStartEvent?.({
            event: {
              type: "TOOL_CALL_START",
              toolCallId: "tool-x",
              toolCallName: "lookup",
              parentMessageId: "assistant-1",
            },
          });
          subscriber.onToolCallEndEvent?.({
            event: { type: "TOOL_CALL_END", toolCallId: "tool-x" },
          });
          emitReasoning(subscriber, "reasoning-b", "B");
          emitAssistantText(subscriber, "assistant-1", "Hello.");
        } else {
          subscriber.onMessagesSnapshotEvent?.({
            event: {
              type: "MESSAGES_SNAPSHOT",
              messages: [
                { id: userId, role: "user", content: "hi" },
                {
                  id: "tool-x",
                  role: "assistant",
                  toolCalls: [
                    {
                      id: "tool-x",
                      type: "function",
                      function: { name: "lookup", arguments: "{}" },
                    },
                  ],
                },
                { id: "assistant-1", role: "assistant", content: "Hello." },
              ],
            },
          });
          emitAssistantText(subscriber, "assistant-2", "Hi again.");
        }
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const core = createCore(agent);
    await core.append(createAppendMessage());
    expect(
      (core.getMessages()[1] as ThreadAssistantMessage).content,
    ).toMatchObject([
      { type: "reasoning", text: "A" },
      { type: "tool-call", toolCallId: "tool-x" },
      { type: "reasoning", text: "B" },
      { type: "text", text: "Hello." },
    ]);
    await core.append(
      createAppendMessage({ parentId: core.getMessages().at(-1)!.id }),
    );

    const first = core
      .getMessages()
      .find(
        (message) => agUiWireMessageId(message) === "assistant-1",
      ) as ThreadAssistantMessage;
    expect(first.content).toMatchObject([
      { type: "reasoning", text: "A" },
      { type: "tool-call", toolCallId: "tool-x" },
      { type: "reasoning", text: "B" },
      { type: "text", text: "Hello." },
    ]);
  });

  it("keeps flattened snapshot tool results on one nested subagent call", async () => {
    let runCount = 0;
    let userId = "";
    const agent = {
      runAgent: vi.fn(async (input: any, subscriber: any) => {
        runCount++;
        if (runCount === 1) {
          userId = input.messages.find(
            (message: { role: string }) => message.role === "user",
          ).id;
          emitReasoning(subscriber, "root-reasoning", "root thinking");
          emitAssistantText(subscriber, "assistant-1", "Root");
          subscriber.onToolCallStartEvent?.({
            event: {
              type: "TOOL_CALL_START",
              toolCallId: "tool-1",
              toolCallName: "delegate",
              parentMessageId: "assistant-1",
            },
          });
          subscriber.onToolCallEndEvent?.({
            event: { type: "TOOL_CALL_END", toolCallId: "tool-1" },
          });
          subscriber.onSubagentStartedEvent?.({
            event: {
              type: "SUBAGENT_STARTED",
              subagentRunId: "sub-1",
              name: "worker",
              parentToolCallId: "tool-1",
            },
          });
          subscriber.onReasoningMessageStartEvent?.({
            event: {
              type: "REASONING_MESSAGE_START",
              messageId: "reasoning-1",
              subagentRunId: "sub-1",
            },
          });
          subscriber.onReasoningMessageContentEvent?.({
            event: {
              type: "REASONING_MESSAGE_CONTENT",
              messageId: "reasoning-1",
              delta: "thinking",
              subagentRunId: "sub-1",
            },
          });
          subscriber.onReasoningMessageEndEvent?.({
            event: {
              type: "REASONING_MESSAGE_END",
              messageId: "reasoning-1",
              subagentRunId: "sub-1",
            },
          });
          subscriber.onTextMessageStartEvent?.({
            event: {
              type: "TEXT_MESSAGE_START",
              messageId: "sub-message",
              subagentRunId: "sub-1",
            },
          });
          subscriber.onTextMessageContentEvent?.({
            event: {
              type: "TEXT_MESSAGE_CONTENT",
              messageId: "sub-message",
              delta: "Nested transcript",
              subagentRunId: "sub-1",
            },
          });
          subscriber.onTextMessageEndEvent?.({
            event: {
              type: "TEXT_MESSAGE_END",
              messageId: "sub-message",
              subagentRunId: "sub-1",
            },
          });
          subscriber.onActivitySnapshotEvent?.({
            event: {
              type: "ACTIVITY_SNAPSHOT",
              messageId: "activity-1",
              activityType: "progress",
              content: { step: 1 },
              subagentRunId: "sub-1",
            },
          });
          subscriber.onToolCallStartEvent?.({
            event: {
              type: "TOOL_CALL_START",
              toolCallId: "tool-2",
              toolCallName: "search",
              subagentRunId: "sub-1",
            },
          });
          subscriber.onToolCallEndEvent?.({
            event: {
              type: "TOOL_CALL_END",
              toolCallId: "tool-2",
              subagentRunId: "sub-1",
            },
          });
        } else {
          subscriber.onMessagesSnapshotEvent?.({
            event: {
              type: "MESSAGES_SNAPSHOT",
              messages: [
                { id: userId, role: "user", content: "hi" },
                {
                  id: "assistant-1",
                  role: "assistant",
                  content: "Root",
                  toolCalls: [
                    {
                      id: "tool-1",
                      type: "function",
                      function: { name: "delegate", arguments: "{}" },
                    },
                    {
                      id: "tool-2",
                      type: "function",
                      function: { name: "search", arguments: "{}" },
                    },
                  ],
                },
                {
                  id: "tool-result",
                  role: "tool",
                  toolCallId: "tool-2",
                  content: '{"answer":42}',
                  isError: true,
                },
              ],
            },
          });
        }
        subscriber.onRunFinalized?.();
      }),
    } as unknown as HttpAgent;

    const core = createCore(agent);
    await core.append(createAppendMessage());

    const parent = () =>
      core
        .getMessages()
        .find(
          (message) => agUiWireMessageId(message) === "assistant-1",
        ) as ThreadAssistantMessage;
    expect(
      [...iterateToolCallParts(parent().content)].filter(
        ({ toolCallId }) => toolCallId === "tool-2",
      ),
    ).toHaveLength(1);
    expect(
      parent().content.find((part) => part.type === "tool-call"),
    ).toMatchObject({
      messages: [
        {
          content: [
            { type: "reasoning", text: "thinking" },
            { type: "text", text: "Nested transcript" },
            { type: "data", name: "agui-activity/progress", data: { step: 1 } },
            { type: "tool-call", toolCallId: "tool-2" },
          ],
        },
      ],
    });

    await core.append(
      createAppendMessage({ parentId: core.getMessages().at(-1)!.id }),
    );

    const calls = [...iterateToolCallParts(parent().content)].filter(
      ({ toolCallId }) => toolCallId === "tool-2",
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      result: { answer: 42 },
      isError: true,
    });
    expect(
      parent().content.find((part) => part.type === "reasoning"),
    ).toMatchObject({ text: "root thinking" });
    expect(
      parent().content.filter(
        (part) => part.type === "tool-call" && part.toolCallId === "tool-2",
      ),
    ).toHaveLength(0);
    expect(
      parent().content.find((part) => part.type === "tool-call"),
    ).toMatchObject({
      messages: [
        {
          content: [
            { type: "reasoning", text: "thinking" },
            { type: "text", text: "Nested transcript" },
            { type: "data", name: "agui-activity/progress", data: { step: 1 } },
            { type: "tool-call", toolCallId: "tool-2", result: { answer: 42 } },
          ],
        },
      ],
    });
  });
});
