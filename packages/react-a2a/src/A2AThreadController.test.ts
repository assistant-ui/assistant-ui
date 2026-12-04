import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  applyA2uiOperations,
  convertSurfaceToUISpec,
} from "@assistant-ui/generative-ui/a2ui";
import { A2AThreadController } from "./A2AThreadController";
import type { A2AClient } from "./A2AClient";
import type {
  A2AAgentCard,
  A2AMessage,
  A2APart,
  A2AStreamEvent,
  A2ATask,
} from "./types";
import type {
  AppendMessage,
  ExportedMessageRepository,
  ThreadMessage,
} from "@assistant-ui/core";

// --- Mock client factory ---

function createMockClient(overrides: Partial<A2AClient> = {}): A2AClient {
  return {
    getAgentCard: vi.fn().mockRejectedValue(new Error("not found")),
    sendMessage: vi.fn().mockResolvedValue({
      id: "t1",
      status: { state: "completed" },
    } satisfies A2ATask),
    streamMessage: vi.fn().mockImplementation(async function* () {
      // default: empty stream
    }),
    getTask: vi.fn(),
    listTasks: vi.fn(),
    cancelTask: vi.fn().mockResolvedValue({
      id: "t1",
      status: { state: "canceled" },
    }),
    subscribeToTask: vi.fn(),
    getExtendedAgentCard: vi.fn(),
    createTaskPushNotificationConfig: vi.fn(),
    getTaskPushNotificationConfig: vi.fn(),
    listTaskPushNotificationConfigs: vi.fn(),
    deleteTaskPushNotificationConfig: vi.fn(),
    ...overrides,
  } as unknown as A2AClient;
}

function createUserAppendMessage(text: string): AppendMessage {
  return {
    parentId: null,
    role: "user",
    content: [{ type: "text", text }],
  } as unknown as AppendMessage;
}

function createHistoryMessage(
  id: string,
  role: "user" | "assistant",
  text: string,
): ThreadMessage {
  return {
    id,
    role,
    createdAt: new Date(),
    content: [{ type: "text", text }],
    status: { type: "complete", reason: "stop" },
    ...(role === "assistant"
      ? {
          metadata: {
            unstable_state: null,
            unstable_annotations: [],
            unstable_data: [],
            steps: [],
            custom: {},
          },
        }
      : {}),
  } as ThreadMessage;
}

function createBranchedHistory() {
  const user = createHistoryMessage("user", "user", "Question");
  const firstAssistant = createHistoryMessage(
    "assistant-a",
    "assistant",
    "First answer",
  );
  const secondAssistant = createHistoryMessage(
    "assistant-b",
    "assistant",
    "Second answer",
  );
  const history = {
    load: vi.fn().mockResolvedValue({
      headId: secondAssistant.id,
      messages: [
        { parentId: null, message: user },
        { parentId: user.id, message: firstAssistant },
        { parentId: user.id, message: secondAssistant },
      ],
    }),
    append: vi.fn().mockResolvedValue(undefined),
  };
  return { user, firstAssistant, secondAssistant, history };
}

function statusUpdateEvent(
  state: string,
  text?: string,
  parts?: A2APart[],
): A2AStreamEvent {
  return {
    type: "statusUpdate",
    event: {
      taskId: "t1",
      contextId: "ctx-1",
      status: {
        state: state as any,
        ...(text !== undefined || parts !== undefined
          ? {
              message: {
                messageId: "s1",
                role: "agent" as const,
                parts: parts ?? [{ text }],
              },
            }
          : {}),
      },
    },
  };
}

function artifactUpdateEvent(
  artifactId: string,
  parts: A2APart[],
  opts: { append?: boolean; lastChunk?: boolean } = {},
): A2AStreamEvent {
  return {
    type: "artifactUpdate",
    event: {
      taskId: "t1",
      contextId: "ctx-1",
      artifact: { artifactId, name: artifactId, parts },
      append: opts.append,
      lastChunk: opts.lastChunk,
    },
  };
}

const toolInteraction = {
  type: "action" as const,
  occurredAt: 1_700_000_000_000,
  payload: { value: "selected" },
};

describe("A2AThreadController", () => {
  let onUpdate = vi.fn<() => void>();

  beforeEach(() => {
    onUpdate = vi.fn<() => void>();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createCore(
    clientOverrides: Partial<A2AClient> = {},
    coreOverrides: Record<string, unknown> = {},
  ) {
    const core = new A2AThreadController({
      client: createMockClient(clientOverrides),
      ...coreOverrides,
    });
    core.subscribe(onUpdate);
    return core;
  }

  describe("late history loading", () => {
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    function createLateHistory() {
      const user = createHistoryMessage("user", "user", "Question");
      return {
        user,
        history: {
          load: vi.fn().mockResolvedValue({
            headId: user.id,
            messages: [{ parentId: null, message: user }],
          }),
          append: vi.fn().mockResolvedValue(undefined),
        },
      };
    }

    it("loads history when the adapter arrives after the first load", async () => {
      const client = createMockClient();
      const core = createCore(client);
      const { user, history } = createLateHistory();

      await core.__internal_load();
      expect(history.load).not.toHaveBeenCalled();
      expect(core.getMessages()).toEqual([]);

      core.updateOptions({ client, history });
      await flush();

      expect(history.load).toHaveBeenCalledOnce();
      expect(core.getMessages().map((message) => message.id)).toEqual([
        user.id,
      ]);
      expect(core.isLoading).toBe(false);
    });

    it("fetches the agent card once across the early load and the late history load", async () => {
      const agentCard = { name: "Agent", url: "https://agent.example" };
      const client = createMockClient({
        getAgentCard: vi.fn().mockResolvedValue(agentCard),
      });
      const core = createCore(client);
      const { history } = createLateHistory();

      await core.__internal_load();
      expect(core.getAgentCard()).toEqual(agentCard);

      core.updateOptions({ client, history });
      await flush();

      expect(client.getAgentCard).toHaveBeenCalledOnce();
      expect(history.load).toHaveBeenCalledOnce();
    });

    it("does not load late history over a thread that already has messages", async () => {
      const client = createMockClient();
      const core = createCore(client);
      const { history } = createLateHistory();

      await core.__internal_load();
      await core.append({
        ...createUserAppendMessage("Typed"),
        startRun: false,
      } as AppendMessage);
      expect(core.getMessages()).toHaveLength(1);

      core.updateOptions({ client, history });
      await flush();

      expect(history.load).not.toHaveBeenCalled();
      expect(core.getMessages()).toHaveLength(1);
    });

    it("does not reload when the adapter is replaced after a completed load", async () => {
      const client = createMockClient();
      const { history } = createLateHistory();
      const core = createCore(client, { history });
      const replacement = createLateHistory().history;

      await core.__internal_load();
      expect(history.load).toHaveBeenCalledOnce();

      core.updateOptions({ client, history: replacement });
      await flush();

      expect(replacement.load).not.toHaveBeenCalled();
    });
  });

  // --- Basic state ---

  describe("initial state", () => {
    it("starts with no messages", () => {
      const core = createCore();
      expect(core.getMessages()).toEqual([]);
    });

    it("starts not running", () => {
      const core = createCore();
      expect(core.isRunning()).toBe(false);
    });

    it("starts with no task", () => {
      const core = createCore();
      expect(core.getTask()).toBeUndefined();
    });

    it("starts with no artifacts", () => {
      const core = createCore();
      expect(core.getArtifacts()).toEqual([]);
    });
  });

  describe("history loading", () => {
    it("loads persisted history without waiting for agent-card discovery", async () => {
      const restored = createHistoryMessage(
        "restored",
        "user",
        "Saved history",
      );
      const history = {
        load: vi.fn().mockResolvedValue({
          headId: restored.id,
          messages: [{ parentId: null, message: restored }],
        }),
        append: vi.fn().mockResolvedValue(undefined),
      };
      const getAgentCard = vi.fn(() => new Promise<A2AAgentCard>(() => {}));
      const core = createCore({ getAgentCard }, { history });

      const result = await Promise.race([
        core.__internal_load().then(() => "loaded"),
        new Promise<"timed out">((resolve) => {
          setTimeout(() => resolve("timed out"), 0);
        }),
      ]);

      expect(result).toBe("loaded");
      expect(getAgentCard).toHaveBeenCalledOnce();
      expect(core.getMessages()).toEqual([restored]);
      expect(core.isLoading).toBe(false);
    });

    it("keeps initial history loading across same-thread message resyncs", async () => {
      let resolve!: (repo: ExportedMessageRepository) => void;
      const pending = new Promise<ExportedMessageRepository>((res) => {
        resolve = res;
      });
      const core = createCore(
        {},
        { history: { load: () => pending, append: async () => {} } },
      );
      const loading = core.__internal_load();
      core.applyExternalMessages([]);
      const wasLoading = core.isLoading;
      const restored = createHistoryMessage(
        "restored",
        "user",
        "Saved history",
      );
      resolve({
        headId: restored.id,
        messages: [{ parentId: null, message: restored }],
      });
      await loading;
      expect(wasLoading).toBe(true);
      expect(core.getMessages()).toEqual([restored]);
      expect(core.isLoading).toBe(false);
    });

    it.each(["resolve", "reject"])(
      "ignores an initial history load that later %s after a thread switch",
      async (outcome) => {
        let resolve!: (repo: ExportedMessageRepository) => void;
        let reject!: (error: Error) => void;
        const pending = new Promise<ExportedMessageRepository>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        const onError = vi.fn();
        const history = {
          load: vi.fn(() => pending),
          append: vi.fn().mockResolvedValue(undefined),
        };
        const core = createCore({}, { history, onError });
        const loading = core.__internal_load();
        const replacement = createHistoryMessage(
          "selected",
          "user",
          "Selected thread",
        );
        core.applyExternalMessages([replacement]);
        core.resetContext();

        if (outcome === "resolve") {
          const previous = createHistoryMessage(
            "previous",
            "user",
            "Previous thread",
          );
          resolve({
            headId: previous.id,
            messages: [{ parentId: null, message: previous }],
          });
        } else {
          reject(new Error("Old history failed"));
        }
        await loading;

        expect(core.getMessages()).toEqual([replacement]);
        expect(core.isLoading).toBe(false);
        expect(onError).not.toHaveBeenCalled();
        await core.__internal_load();
        expect(history.load).toHaveBeenCalledTimes(1);
      },
    );

    it("ends initial loading immediately when switching threads", async () => {
      let resolve!: (repo: ExportedMessageRepository) => void;
      const pending = new Promise<ExportedMessageRepository>((res) => {
        resolve = res;
      });
      const core = createCore(
        {},
        { history: { load: () => pending, append: async () => {} } },
      );
      const loading = core.__internal_load();
      expect(core.isLoading).toBe(true);
      core.applyExternalMessages([]);
      core.resetContext();
      const updatesAfterReplacement = onUpdate.mock.calls.length;
      expect(core.isLoading).toBe(false);
      resolve({ messages: [] });
      await loading;
      expect(onUpdate).toHaveBeenCalledTimes(updatesAfterReplacement);
    });

    it("does not import old history when agent-card discovery settles after a thread switch", async () => {
      let resolveCard!: (card: A2AAgentCard) => void;
      const card = new Promise<A2AAgentCard>((resolve) => {
        resolveCard = resolve;
      });
      const { history } = createBranchedHistory();
      const core = createCore({ getAgentCard: () => card }, { history });
      const loading = core.__internal_load();
      await Promise.resolve();
      core.applyExternalMessages([]);
      core.resetContext();
      resolveCard({ name: "Agent" } as A2AAgentCard);
      await loading;
      expect(core.getMessages()).toEqual([]);
      expect(core.getAgentCard()?.name).toBe("Agent");
      expect(core.isLoading).toBe(false);
    });

    it("preserves sibling branches and selects the persisted head", async () => {
      const { user, firstAssistant, secondAssistant, history } =
        createBranchedHistory();
      const core = createCore({}, { history });

      await core.__internal_load();

      expect(core.getMessages().map((message) => message.id)).toEqual([
        user.id,
        secondAssistant.id,
      ]);
      expect(
        core.getMessageRepository().messages.map(({ message, parentId }) => ({
          id: message.id,
          parentId,
        })),
      ).toEqual([
        { id: user.id, parentId: null },
        { id: firstAssistant.id, parentId: user.id },
        { id: secondAssistant.id, parentId: user.id },
      ]);
    });

    it("falls back to linear history when stored parents are invalid", async () => {
      const user = createHistoryMessage("user", "user", "Question");
      const assistant = createHistoryMessage(
        "assistant",
        "assistant",
        "Answer",
      );
      const history = {
        load: vi.fn().mockResolvedValue({
          headId: assistant.id,
          messages: [
            { parentId: "missing", message: user },
            { parentId: user.id, message: assistant },
          ],
        }),
        append: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore({}, { history });

      await expect(core.__internal_load()).resolves.toBeUndefined();

      expect(core.getMessages().map((message) => message.id)).toEqual([
        user.id,
        assistant.id,
      ]);
      expect(
        core.getMessageRepository().messages.map(({ message, parentId }) => ({
          id: message.id,
          parentId,
        })),
      ).toEqual([
        { id: user.id, parentId: null },
        { id: assistant.id, parentId: user.id },
      ]);
    });

    it("falls back to linear history when stored ids are duplicated", async () => {
      const first = createHistoryMessage("duplicate", "user", "First");
      const replacement = createHistoryMessage(
        "duplicate",
        "assistant",
        "Replacement",
      );
      const tail = createHistoryMessage("tail", "user", "Tail");
      const history = {
        load: vi.fn().mockResolvedValue({
          headId: tail.id,
          messages: [
            { parentId: null, message: first },
            { parentId: null, message: replacement },
            { parentId: replacement.id, message: tail },
          ],
        }),
        append: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore({}, { history });

      await expect(core.__internal_load()).resolves.toBeUndefined();

      const repository = core.getMessageRepository();
      expect(
        repository.messages.map(({ message, parentId }) => ({
          id: message.id,
          parentId,
        })),
      ).toEqual([
        { id: replacement.id, parentId: null },
        { id: tail.id, parentId: replacement.id },
      ]);
      expect(repository.messages[0]!.message.content).toEqual(
        replacement.content,
      );
    });

    it("falls back to linear history when stored parents form a cycle", async () => {
      const first = createHistoryMessage("first", "user", "First");
      const second = createHistoryMessage("second", "assistant", "Second");
      const history = {
        load: vi.fn().mockResolvedValue({
          headId: second.id,
          messages: [
            { parentId: second.id, message: first },
            { parentId: first.id, message: second },
          ],
        }),
        append: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore({}, { history });

      await expect(core.__internal_load()).resolves.toBeUndefined();

      expect(
        core.getMessageRepository().messages.map(({ message, parentId }) => ({
          id: message.id,
          parentId,
        })),
      ).toEqual([
        { id: first.id, parentId: null },
        { id: second.id, parentId: first.id },
      ]);
    });

    it("keeps hidden siblings when the visible branch changes", async () => {
      const { user, firstAssistant, secondAssistant, history } =
        createBranchedHistory();
      const core = createCore({}, { history });

      await core.__internal_load();
      core.applyExternalMessages([user, firstAssistant]);

      expect(core.getMessages().map((message) => message.id)).toEqual([
        user.id,
        firstAssistant.id,
      ]);
      expect(core.getMessageRepository().headId).toBe(firstAssistant.id);
      expect(
        core.getMessageRepository().messages.map(({ message }) => message.id),
      ).toEqual([user.id, firstAssistant.id, secondAssistant.id]);
    });

    it("replaces stored branches when external messages change parentage", async () => {
      const { secondAssistant, history } = createBranchedHistory();
      const core = createCore({}, { history });

      await core.__internal_load();
      core.applyExternalMessages([secondAssistant]);

      expect(core.getMessages().map((message) => message.id)).toEqual([
        secondAssistant.id,
      ]);
      expect(
        core.getMessageRepository().messages.map(({ message, parentId }) => ({
          id: message.id,
          parentId,
        })),
      ).toEqual([{ id: secondAssistant.id, parentId: null }]);
    });

    it("adds regenerated responses without dropping loaded siblings", async () => {
      const { user, firstAssistant, secondAssistant, history } =
        createBranchedHistory();
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("completed", "Regenerated answer");
          }),
        },
        { history },
      );

      await core.__internal_load();
      await core.reload(user.id);

      const visibleMessages = core.getMessages();
      const regenerated = visibleMessages[1]!;
      expect(visibleMessages.map((message) => message.id)).toEqual([
        user.id,
        regenerated.id,
      ]);
      expect(regenerated.content).toEqual([
        { type: "text", text: "Regenerated answer" },
      ]);
      expect(
        core.getMessageRepository().messages.map(({ message }) => message.id),
      ).toEqual([
        user.id,
        firstAssistant.id,
        secondAssistant.id,
        regenerated.id,
      ]);
    });
  });

  describe("updateOptions", () => {
    it("keeps the server-assigned contextId across re-renders", async () => {
      const streamMessage = vi.fn().mockImplementation(async function* () {
        yield statusUpdateEvent("completed", "Answer");
      });
      const client = createMockClient({ streamMessage });
      const core = new A2AThreadController({
        client,
      });

      await core.append(createUserAppendMessage("First"));

      core.updateOptions({ client, contextId: undefined });

      await core.append(createUserAppendMessage("Second"));

      const secondSend = streamMessage.mock.calls[1]?.[0];
      expect(secondSend?.contextId).toBe("ctx-1");
    });

    it("resets the contextId when the thread is switched", async () => {
      const streamMessage = vi.fn().mockImplementation(async function* () {
        yield statusUpdateEvent("completed", "Answer");
      });
      const client = createMockClient({ streamMessage });
      const core = new A2AThreadController({
        client,
      });

      await core.append(createUserAppendMessage("First"));
      core.applyExternalMessages([]);
      core.resetContext();
      await core.append(createUserAppendMessage("Fresh thread"));

      const secondSend = streamMessage.mock.calls[1]?.[0];
      expect(secondSend?.contextId).toBeUndefined();
    });

    it("does not persist a partial message when switching away mid-run", async () => {
      let releaseStream!: () => void;
      const gate = new Promise<void>((resolve) => {
        releaseStream = resolve;
      });
      const streamMessage = vi.fn().mockImplementation(async function* () {
        yield statusUpdateEvent("working");
        await gate;
      });
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore({ streamMessage }, { history });

      const run = core.append(createUserAppendMessage("First"));
      await vi.waitFor(() => {
        expect(streamMessage).toHaveBeenCalledTimes(1);
      });
      history.append.mockClear();

      core.applyExternalMessages([]);
      core.resetContext();
      releaseStream();
      await run.catch(() => {});

      const cancelledAppend = history.append.mock.calls.find((call) => {
        const entry = call[0] as
          | { message?: { status?: { reason?: string } } }
          | undefined;
        return entry?.message?.status?.reason === "cancelled";
      });
      expect(cancelledAppend).toBeUndefined();
    });

    it("keeps the contextId across a bare external apply", async () => {
      const streamMessage = vi.fn().mockImplementation(async function* () {
        yield statusUpdateEvent("completed", "Answer");
      });
      const client = createMockClient({ streamMessage });
      const core = new A2AThreadController({
        client,
      });

      await core.append(createUserAppendMessage("First"));
      // Branch switches, deletes, and cancel resyncs route through
      // applyExternalMessages without a thread switch.
      core.applyExternalMessages(core.getMessages());
      await core.append(createUserAppendMessage("Second"));

      const secondSend = streamMessage.mock.calls[1]?.[0];
      expect(secondSend?.contextId).toBe("ctx-1");
    });

    it("applies a changed contextId option", async () => {
      const streamMessage = vi.fn().mockImplementation(async function* () {
        yield statusUpdateEvent("completed", "Answer");
      });
      const client = createMockClient({ streamMessage });
      const core = new A2AThreadController({
        client,
      });

      await core.append(createUserAppendMessage("First"));
      core.updateOptions({ client, contextId: "ctx-override" });
      await core.append(createUserAppendMessage("Second"));

      const secondSend = streamMessage.mock.calls[1]?.[0];
      expect(secondSend?.contextId).toBe("ctx-override");
    });
  });

  // --- Edit & Reload ---

  describe("edit", () => {
    it("delegates to append", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield statusUpdateEvent("completed", "Edited response");
        }),
      });

      await core.edit(createUserAppendMessage("Edited"));

      const messages = core.getMessages();
      expect(messages).toHaveLength(2);
      expect(messages[0]!.role).toBe("user");
      expect(messages[1]!.role).toBe("assistant");
    });

    it("keeps the replaced message subtree as a sibling branch", async () => {
      const root = createHistoryMessage("root", "user", "First question");
      const parent = createHistoryMessage(
        "parent",
        "assistant",
        "First answer",
      );
      const source = createHistoryMessage(
        "source",
        "user",
        "Original follow-up",
      );
      const child = createHistoryMessage(
        "child",
        "assistant",
        "Original response",
      );
      const sibling = createHistoryMessage(
        "sibling",
        "user",
        "Alternate follow-up",
      );
      const history = {
        load: vi.fn().mockResolvedValue({
          headId: child.id,
          messages: [
            { parentId: null, message: root },
            { parentId: root.id, message: parent },
            { parentId: parent.id, message: source },
            { parentId: source.id, message: child },
            { parentId: parent.id, message: sibling },
          ],
        }),
        append: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore({}, { history });

      await core.__internal_load();
      await core.edit({
        ...createUserAppendMessage("Edited follow-up"),
        parentId: parent.id,
        sourceId: source.id,
        startRun: false,
      });

      const edited = core.getMessages().at(-1)!;
      expect(core.getMessages().map((message) => message.id)).toEqual([
        root.id,
        parent.id,
        edited.id,
      ]);
      expect(
        core.getMessageRepository().messages.map(({ message, parentId }) => ({
          id: message.id,
          parentId,
        })),
      ).toEqual([
        { id: root.id, parentId: null },
        { id: parent.id, parentId: root.id },
        { id: source.id, parentId: parent.id },
        { id: child.id, parentId: source.id },
        { id: sibling.id, parentId: parent.id },
        { id: edited.id, parentId: parent.id },
      ]);

      core.applyExternalMessages([root, parent, source, child]);
      expect(core.getMessages().map((message) => message.id)).toEqual([
        root.id,
        parent.id,
        source.id,
        child.id,
      ]);
    });
  });

  describe("reload", () => {
    it("resets to parent and re-runs", async () => {
      let runCount = 0;
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          runCount++;
          yield statusUpdateEvent("completed", `Run ${runCount}`);
        }),
      });

      await core.append(createUserAppendMessage("Hello"));
      expect(core.getMessages()).toHaveLength(2);

      const userId = core.getMessages()[0]!.id;
      await core.reload(userId);

      // After reload: user message + new assistant message
      expect(core.getMessages()).toHaveLength(2);
      const assistant = core.getMessages()[1]!;
      expect(assistant.content).toEqual([{ type: "text", text: "Run 2" }]);
    });
  });

  // --- Streaming run ---

  describe("streaming run", () => {
    it("processes status update events into messages", async () => {
      const events: A2AStreamEvent[] = [
        statusUpdateEvent("working", "Thinking..."),
        statusUpdateEvent("completed", "Done!"),
      ];

      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          for (const e of events) yield e;
        }),
      });

      await core.append(createUserAppendMessage("Hello"));

      const messages = core.getMessages();
      expect(messages).toHaveLength(2); // user + assistant
      expect(messages[0]!.role).toBe("user");
      expect(messages[1]!.role).toBe("assistant");

      const assistant = messages[1]!;
      // Final content should be "Done!"
      expect(assistant.content).toEqual([{ type: "text", text: "Done!" }]);
      expect(assistant.status).toEqual({
        type: "complete",
        reason: "stop",
      });
    });

    it("handles malformed status message parts", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield {
            type: "statusUpdate",
            event: {
              taskId: "t1",
              contextId: "ctx-1",
              status: { state: "completed", message: {} },
            },
          } as unknown as A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getMessages()[1]!.content).toEqual([]);
    });

    it("tracks task state from status updates", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield statusUpdateEvent("working", "...");
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const task = core.getTask();
      expect(task).toBeDefined();
      expect(task!.id).toBe("t1");
      expect(task!.status.state).toBe("completed");
    });

    it("tracks context ID from events", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const task = core.getTask();
      expect(task!.contextId).toBe("ctx-1");
    });

    it("is running during stream and not after", async () => {
      let wasRunningDuringStream = false;
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          // Capture isRunning state mid-stream
          wasRunningDuringStream = core.isRunning();
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(wasRunningDuringStream).toBe(true);
      expect(core.isRunning()).toBe(false);
    });

    it("rebuilds an A2UI surface across status updates with replayable operations", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield statusUpdateEvent("working", undefined, [
            {
              data: [
                {
                  version: "v0.9",
                  createSurface: { surfaceId: "summary" },
                },
              ],
            },
          ]);
          yield statusUpdateEvent("completed", undefined, [
            {
              data: [
                {
                  version: "v0.9",
                  updateComponents: {
                    surfaceId: "summary",
                    components: [
                      {
                        id: "root",
                        component: "Text",
                        text: { path: "/summary" },
                      },
                    ],
                  },
                },
                {
                  version: "v0.9",
                  updateDataModel: {
                    surfaceId: "summary",
                    contents: { summary: "Ready" },
                  },
                },
              ],
            },
          ]);
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const assistant = core.getMessages()[1]!;
      expect(assistant.content).toHaveLength(1);
      const part = assistant.content[0]!;
      if (part.type !== "tool-call") throw new Error("expected A2UI tool call");
      expect(part).toMatchObject({
        toolCallId: "a2ui:summary",
        toolName: "present",
        result: {},
      });

      const artifact = part.artifact as { a2ui: unknown };
      const replayed = applyA2uiOperations(new Map(), artifact.a2ui);
      const surface = replayed.state.get("summary");
      expect(replayed.warnings).toEqual([]);
      expect(surface).toBeDefined();
      expect(convertSurfaceToUISpec(surface!).spec).toEqual(part.args);
    });

    it("keeps a recorded A2UI interaction through later stream updates and writes it when settled", async () => {
      let release!: () => void;
      const continueStream = new Promise<void>((resolve) => {
        release = resolve;
      });
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("working", undefined, [
              {
                data: [
                  {
                    version: "v0.9",
                    createSurface: { surfaceId: "summary" },
                  },
                  {
                    version: "v0.9",
                    updateComponents: {
                      surfaceId: "summary",
                      components: [
                        {
                          id: "root",
                          component: "Text",
                          text: "Ready",
                        },
                      ],
                    },
                  },
                ],
              },
            ]);
            await continueStream;
            yield statusUpdateEvent("working", "Status update");
            yield artifactUpdateEvent("a1", [
              {
                data: [
                  {
                    version: "v0.9",
                    updateDataModel: {
                      surfaceId: "summary",
                      contents: { summary: "Updated" },
                    },
                  },
                ],
              },
            ]);
            yield statusUpdateEvent("completed", "Done");
          }),
        },
        { history },
      );

      const run = core.append(createUserAppendMessage("Go"));
      await vi.waitFor(() => {
        const part = core.getMessages()[1]?.content[0];
        expect(part).toMatchObject({
          type: "tool-call",
          toolCallId: "a2ui:summary",
        });
      });

      const assistantId = core.getMessages()[1]!.id;
      await core.recordToolInteraction({
        messageId: assistantId,
        toolCallId: "a2ui:summary",
        interaction: toolInteraction,
      });
      expect(core.getMessages()[1]!.content[0]).toMatchObject({
        unstable_interactions: { entries: [toolInteraction] },
      });

      release();
      await run;

      await vi.waitFor(() => expect(history.append).toHaveBeenCalledTimes(2));
      const persisted = history.append.mock.calls[1]![0].message;
      const part = persisted.content.find(
        (content: { type: string; toolCallId?: string }) =>
          content.type === "tool-call" && content.toolCallId === "a2ui:summary",
      );
      expect(part).toMatchObject({
        unstable_interactions: { entries: [toolInteraction] },
      });
    });

    it("rebuilds A2UI state from a task snapshot in full-state order", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield statusUpdateEvent("working", undefined, [
            {
              data: [
                {
                  version: "v0.9",
                  createSurface: { surfaceId: "obsolete" },
                },
                {
                  version: "v0.9",
                  updateComponents: {
                    surfaceId: "obsolete",
                    components: [
                      { id: "root", component: "Text", text: "Obsolete" },
                    ],
                  },
                },
              ],
            },
          ]);
          yield {
            type: "artifactUpdate",
            event: {
              taskId: "t1",
              contextId: "ctx-1",
              artifact: {
                artifactId: "a1",
                parts: [
                  {
                    data: [
                      {
                        version: "v0.9",
                        updateDataModel: {
                          surfaceId: "obsolete",
                          contents: { summary: "Stale artifact event" },
                        },
                      },
                    ],
                  },
                ],
              },
            },
          } satisfies A2AStreamEvent;
          yield {
            type: "task",
            task: {
              id: "t1",
              contextId: "ctx-1",
              status: {
                state: "completed",
                message: {
                  messageId: "s1",
                  role: "agent",
                  parts: [
                    {
                      data: [
                        {
                          version: "v0.9",
                          updateDataModel: {
                            surfaceId: "summary",
                            path: "/summary",
                            contents: "From task status",
                          },
                        },
                      ],
                    },
                  ],
                },
              },
              history: [
                {
                  messageId: "h1",
                  role: "agent",
                  parts: [
                    {
                      data: [
                        {
                          version: "v0.9",
                          createSurface: { surfaceId: "summary" },
                        },
                        {
                          version: "v0.9",
                          updateComponents: {
                            surfaceId: "summary",
                            components: [
                              {
                                id: "root",
                                component: "Text",
                                text: { path: "/summary" },
                              },
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
              artifacts: [
                {
                  artifactId: "a1",
                  parts: [
                    {
                      data: [
                        {
                          version: "v0.9",
                          updateDataModel: {
                            surfaceId: "summary",
                            path: "/summary",
                            contents: "From task artifact",
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          } satisfies A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getMessages()[1]!.content).toHaveLength(1);
      const part = core.getMessages()[1]!.content[0]!;
      if (part.type !== "tool-call") throw new Error("expected A2UI tool call");
      const replayed = applyA2uiOperations(
        new Map(),
        (part.artifact as { a2ui: unknown }).a2ui,
      );
      expect(replayed.state.get("summary")?.dataModel).toEqual({
        summary: "From task status",
      });
      expect(replayed.state.has("obsolete")).toBe(false);
    });

    it("keeps an A2UI surface when a partial task snapshot repeats an artifact", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield artifactUpdateEvent("a1", [
            {
              data: [
                {
                  version: "v0.9",
                  createSurface: { surfaceId: "summary" },
                },
              ],
            },
          ]);
          yield statusUpdateEvent("working", undefined, [
            {
              data: [
                {
                  version: "v0.9",
                  updateComponents: {
                    surfaceId: "summary",
                    components: [
                      { id: "root", component: "Text", text: "Ready" },
                    ],
                  },
                },
                {
                  version: "v0.9",
                  updateDataModel: {
                    surfaceId: "summary",
                    contents: { summary: "Ready" },
                  },
                },
              ],
            },
          ]);
          yield {
            type: "task",
            task: {
              id: "t1",
              contextId: "ctx-1",
              status: { state: "completed" },
              artifacts: [
                {
                  artifactId: "a1",
                  parts: [
                    {
                      data: [
                        {
                          version: "v0.9",
                          createSurface: { surfaceId: "summary" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          } satisfies A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getMessages()[1]!.content).toHaveLength(1);
      const part = core.getMessages()[1]!.content[0]!;
      if (part.type !== "tool-call") throw new Error("expected A2UI tool call");
      const replayed = applyA2uiOperations(
        new Map(),
        (part.artifact as { a2ui: unknown }).a2ui,
      );
      expect(replayed.state.get("summary")?.dataModel).toEqual({
        summary: "Ready",
      });
    });

    it("does not replay A2UI history already applied when a partial task snapshot carries history", async () => {
      const created = {
        messageId: "agent-1",
        role: "agent" as const,
        parts: [
          {
            data: [
              { version: "v0.9", createSurface: { surfaceId: "summary" } },
            ],
          },
        ],
      };
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield { type: "message", message: created } satisfies A2AStreamEvent;
          yield statusUpdateEvent("working", undefined, [
            {
              data: [
                {
                  version: "v0.9",
                  updateComponents: {
                    surfaceId: "summary",
                    components: [
                      { id: "root", component: "Text", text: "Ready" },
                    ],
                  },
                },
                {
                  version: "v0.9",
                  updateDataModel: {
                    surfaceId: "summary",
                    contents: { summary: "Ready" },
                  },
                },
              ],
            },
          ]);
          yield {
            type: "task",
            task: {
              id: "t1",
              contextId: "ctx-1",
              status: { state: "completed" },
              history: [created],
            },
          } satisfies A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const part = core
        .getMessages()[1]!
        .content.find((candidate) => candidate.type === "tool-call");
      if (part?.type !== "tool-call")
        throw new Error("expected A2UI tool call");
      const replayed = applyA2uiOperations(
        new Map(),
        (part.artifact as { a2ui: unknown }).a2ui,
      );
      expect(replayed.state.get("summary")?.dataModel).toEqual({
        summary: "Ready",
      });
    });

    it("removes a deleted A2UI surface", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield statusUpdateEvent("working", undefined, [
            {
              data: [
                {
                  version: "v0.9",
                  createSurface: { surfaceId: "summary" },
                },
                {
                  version: "v0.9",
                  updateComponents: {
                    surfaceId: "summary",
                    components: [
                      { id: "root", component: "Text", text: "Ready" },
                    ],
                  },
                },
              ],
            },
          ]);
          yield statusUpdateEvent("completed", undefined, [
            {
              data: [
                {
                  version: "v0.9",
                  deleteSurface: { surfaceId: "summary" },
                },
              ],
            },
          ]);
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getMessages()[1]!.content).toEqual([]);
    });
  });

  // --- Sync (non-streaming) fallback ---

  describe("sync fallback", () => {
    it("retries agent card discovery after a transient failure", async () => {
      let now = 1_000;
      vi.spyOn(Date, "now").mockImplementation(() => now);
      let resolveRecovery!: (card: A2AAgentCard) => void;
      const transportOrder: string[] = [];
      const getAgentCard = vi
        .fn()
        .mockRejectedValueOnce(new Error("temporary failure"))
        .mockImplementationOnce(
          () =>
            new Promise<A2AAgentCard>((resolve) => {
              resolveRecovery = resolve;
            }),
        );
      const sendMessage = vi.fn().mockImplementation(async () => {
        transportOrder.push("sync");
        return {
          id: "t1",
          status: { state: "completed" },
        } satisfies A2ATask;
      });
      const streamMessage = vi.fn().mockImplementation(async function* () {
        transportOrder.push("stream");
        yield statusUpdateEvent("completed");
      });
      const core = createCore({ getAgentCard, sendMessage, streamMessage });

      await core.append(createUserAppendMessage("First"));
      now += 5_000;
      await core.append(createUserAppendMessage("Second"));
      resolveRecovery({
        name: "Agent",
        capabilities: { streaming: false },
      } as A2AAgentCard);
      await vi.waitFor(() => expect(core.getAgentCard()).toBeDefined());
      await core.append(createUserAppendMessage("Third"));

      expect(getAgentCard).toHaveBeenCalledTimes(2);
      expect(streamMessage).toHaveBeenCalledTimes(2);
      expect(sendMessage).toHaveBeenCalledOnce();
      expect(transportOrder).toEqual(["stream", "stream", "sync"]);
    });

    it("does not repeat failed discovery during the retry delay", async () => {
      vi.spyOn(Date, "now").mockReturnValue(1_000);
      const getAgentCard = vi.fn().mockRejectedValue(new Error("unavailable"));
      const streamMessage = vi.fn().mockImplementation(async function* () {
        yield statusUpdateEvent("completed");
      });
      const core = createCore({ getAgentCard, streamMessage });

      await core.append(createUserAppendMessage("First"));
      await core.append(createUserAppendMessage("Second"));

      expect(getAgentCard).toHaveBeenCalledOnce();
      expect(streamMessage).toHaveBeenCalledTimes(2);
    });

    it("backs off persistent failures without blocking later sends", async () => {
      let now = 1_000;
      vi.spyOn(Date, "now").mockImplementation(() => now);
      let rejectSecond!: (error: Error) => void;
      const getAgentCard = vi
        .fn()
        .mockRejectedValueOnce(new Error("first failure"))
        .mockImplementationOnce(
          () =>
            new Promise<A2AAgentCard>((_resolve, reject) => {
              rejectSecond = reject;
            }),
        )
        .mockRejectedValue(new Error("still unavailable"));
      const streamMessage = vi.fn().mockImplementation(async function* () {
        yield statusUpdateEvent("completed");
      });
      const core = createCore({ getAgentCard, streamMessage });

      await core.append(createUserAppendMessage("First"));
      now = 6_000;
      await core.append(createUserAppendMessage("Second"));
      expect(streamMessage).toHaveBeenCalledTimes(2);
      rejectSecond(new Error("second failure"));
      await vi.waitFor(() => expect(getAgentCard).toHaveBeenCalledTimes(2));

      now = 15_999;
      await core.append(createUserAppendMessage("Third"));
      expect(getAgentCard).toHaveBeenCalledTimes(2);

      now = 16_000;
      await core.append(createUserAppendMessage("Fourth"));
      expect(getAgentCard).toHaveBeenCalledTimes(3);
      expect(streamMessage).toHaveBeenCalledTimes(4);
    });

    it("waits for agent capabilities before choosing the first send method", async () => {
      let resolveAgentCard!: (value: A2AAgentCard) => void;
      const getAgentCard = vi.fn(
        () =>
          new Promise<A2AAgentCard>((resolve) => {
            resolveAgentCard = resolve;
          }),
      );
      const sendMessage = vi.fn().mockResolvedValue({
        id: "t1",
        status: { state: "completed" },
      } satisfies A2ATask);
      const streamMessage = vi.fn();
      const core = createCore({ getAgentCard, sendMessage, streamMessage });

      const run = core.append(createUserAppendMessage("Hello"));
      expect(sendMessage).not.toHaveBeenCalled();
      expect(streamMessage).not.toHaveBeenCalled();

      resolveAgentCard({
        name: "Agent",
        capabilities: { streaming: false },
      } as A2AAgentCard);
      await run;

      expect(getAgentCard).toHaveBeenCalledOnce();
      expect(sendMessage).toHaveBeenCalledOnce();
      expect(streamMessage).not.toHaveBeenCalled();
    });

    it("stops waiting for agent capabilities when the run is cancelled", async () => {
      const getAgentCard = vi.fn(() => new Promise<A2AAgentCard>(() => {}));
      const sendMessage = vi.fn();
      const streamMessage = vi.fn();
      const core = createCore({ getAgentCard, sendMessage, streamMessage });

      const run = core.append(createUserAppendMessage("Hello"));
      expect(core.isRunning()).toBe(true);

      await core.cancel();
      await run;

      expect(core.isRunning()).toBe(false);
      expect(sendMessage).not.toHaveBeenCalled();
      expect(streamMessage).not.toHaveBeenCalled();
    });

    it("uses sendMessage when streaming is false in agent card", async () => {
      const sendMessage = vi.fn().mockResolvedValue({
        id: "t1",
        status: {
          state: "completed",
          message: {
            messageId: "s1",
            role: "agent",
            parts: [{ text: "Sync response" }],
          },
        },
      } satisfies A2ATask);

      const streamMessage = vi.fn();

      const core = createCore({ sendMessage, streamMessage });
      // Simulate agent card with streaming: false
      (core as any).state = {
        ...(core as any).state,
        agentCard: { capabilities: { streaming: false } },
      };

      await core.append(createUserAppendMessage("Hello"));

      expect(sendMessage).toHaveBeenCalledTimes(1);
      expect(streamMessage).not.toHaveBeenCalled();

      const messages = core.getMessages();
      const assistant = messages[1]!;
      expect(assistant.content).toEqual([
        { type: "text", text: "Sync response" },
      ]);
    });

    it("handles Message-only response (stateless agent)", async () => {
      const sendMessage = vi.fn().mockResolvedValue({
        messageId: "m2",
        role: "agent",
        parts: [{ text: "Quick answer" }],
      } satisfies A2AMessage);

      const core = createCore({ sendMessage });
      (core as any).state = {
        ...(core as any).state,
        agentCard: { capabilities: { streaming: false } },
      };

      await core.append(createUserAppendMessage("Hello"));

      const messages = core.getMessages();
      expect(messages[1]!.content).toEqual([
        { type: "text", text: "Quick answer" },
      ]);
      expect(messages[1]!.status).toEqual({
        type: "complete",
        reason: "stop",
      });
    });
  });

  // --- Artifact handling ---

  describe("artifacts", () => {
    it("treats malformed artifact parts as empty", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield {
            type: "artifactUpdate",
            event: {
              taskId: "t1",
              contextId: "ctx-1",
              artifact: { artifactId: "a1", parts: {} },
            },
          } as unknown as A2AStreamEvent;
          yield artifactUpdateEvent("a1", [{ text: "part" }], {
            append: true,
          });
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getArtifacts()).toEqual([
        { artifactId: "a1", parts: [{ text: "part" }] },
      ]);
    });

    it("accumulates artifacts from artifact update events", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield artifactUpdateEvent("a1", [{ text: "code1" }]);
          yield artifactUpdateEvent("a2", [{ text: "code2" }]);
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const artifacts = core.getArtifacts();
      expect(artifacts).toHaveLength(2);
      expect(artifacts[0]!.artifactId).toBe("a1");
      expect(artifacts[1]!.artifactId).toBe("a2");
    });

    it("appends parts to existing artifact when append=true", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield artifactUpdateEvent("a1", [{ text: "part1" }]);
          yield artifactUpdateEvent("a1", [{ text: "part2" }], {
            append: true,
          });
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const artifacts = core.getArtifacts();
      expect(artifacts).toHaveLength(1);
      expect(artifacts[0]!.parts).toHaveLength(2);
      expect(artifacts[0]!.parts[0]!.text).toBe("part1");
      expect(artifacts[0]!.parts[1]!.text).toBe("part2");
    });

    it("stores merged task artifacts on the assistant message", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield artifactUpdateEvent("a1", [{ text: "part1" }]);
          yield artifactUpdateEvent("a1", [{ text: "part2" }], {
            append: true,
          });
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getMessages()[1]!.metadata.custom.a2a).toEqual({
        artifacts: [
          {
            artifactId: "a1",
            name: "a1",
            parts: [{ text: "part1" }, { text: "part2" }],
          },
        ],
      });
    });

    it("stores artifact files on the assistant message without their inline bytes", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield artifactUpdateEvent("a1", [
            {
              raw: "JVBERi0xLjQK",
              mediaType: "application/pdf",
              filename: "report.pdf",
            },
            { url: "https://example.com/chart.png", mediaType: "image/png" },
          ]);
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getArtifacts()[0]!.parts[0]!.raw).toBe("JVBERi0xLjQK");
      expect(core.getMessages()[1]!.metadata.custom.a2a).toEqual({
        artifacts: [
          {
            artifactId: "a1",
            name: "a1",
            parts: [
              { mediaType: "application/pdf", filename: "report.pdf" },
              { url: "https://example.com/chart.png", mediaType: "image/png" },
            ],
          },
        ],
      });
    });

    it("replaces artifact when append=false", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield artifactUpdateEvent("a1", [{ text: "old" }]);
          yield artifactUpdateEvent("a1", [{ text: "new" }]);
          yield statusUpdateEvent("completed", "Done");
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const artifacts = core.getArtifacts();
      expect(artifacts).toHaveLength(1);
      expect(artifacts[0]!.parts).toHaveLength(1);
      expect(artifacts[0]!.parts[0]!.text).toBe("new");
    });

    it("calls onArtifactComplete when lastChunk=true", async () => {
      const onArtifactComplete = vi.fn();

      const core = new A2AThreadController({
        client: createMockClient({
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield artifactUpdateEvent("a1", [{ text: "code" }], {
              lastChunk: true,
            });
            yield statusUpdateEvent("completed", "Done");
          }),
        }),
        onArtifactComplete,
      });

      await core.append(createUserAppendMessage("Go"));

      expect(onArtifactComplete).toHaveBeenCalledTimes(1);
      expect(onArtifactComplete.mock.calls[0]![0].artifactId).toBe("a1");
    });

    it("passes the completed artifact even if a subscriber clears the thread", async () => {
      const onArtifactComplete = vi.fn();

      const core = new A2AThreadController({
        client: createMockClient({
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield artifactUpdateEvent("a1", [{ text: "code" }], {
              lastChunk: true,
            });
          }),
        }),
        onArtifactComplete,
      });
      let cleared = false;
      core.subscribe(() => {
        if (cleared || core.getArtifacts().length === 0) return;
        cleared = true;
        core.applyExternalMessages([]);
      });

      await core.append(createUserAppendMessage("Go"));

      expect(onArtifactComplete).toHaveBeenCalledTimes(1);
      expect(onArtifactComplete.mock.calls[0]![0]?.artifactId).toBe("a1");
    });

    it.each(["throws", "rejects"] as const)(
      "continues streaming when onArtifactComplete %s",
      async (failureMode) => {
        const callbackError = new Error("artifact callback failed");
        const consoleError = vi
          .spyOn(console, "error")
          .mockImplementation(() => {});
        const onError = vi.fn();
        const core = createCore(
          {
            streamMessage: vi.fn().mockImplementation(async function* () {
              yield artifactUpdateEvent("a1", [{ text: "code" }], {
                lastChunk: true,
              });
              yield statusUpdateEvent("completed", "Done");
            }),
          },
          {
            onArtifactComplete: () => {
              if (failureMode === "throws") throw callbackError;
              return Promise.reject(callbackError);
            },
            onError,
          },
        );

        await expect(
          core.append(createUserAppendMessage("Go")),
        ).resolves.toBeUndefined();

        expect(onError).not.toHaveBeenCalled();
        expect(core.getMessages()[1]!.content).toEqual([
          { type: "text", text: "Done" },
        ]);
        expect(core.getMessages()[1]!.status).toEqual({
          type: "complete",
          reason: "stop",
        });
        await vi.waitFor(() => {
          expect(consoleError).toHaveBeenCalledWith(
            "[react-a2a] onArtifactComplete callback threw an error",
            callbackError,
          );
        });
      },
    );

    it("resets artifacts on new run", async () => {
      let runCount = 0;

      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          runCount++;
          if (runCount === 1) {
            yield artifactUpdateEvent("a1", [{ text: "first" }]);
            yield statusUpdateEvent("completed", "Done");
          } else {
            yield statusUpdateEvent("completed", "Done");
          }
        }),
      });

      await core.append(createUserAppendMessage("First"));
      expect(core.getArtifacts()).toHaveLength(1);

      await core.append(createUserAppendMessage("Second"));
      expect(core.getArtifacts()).toHaveLength(0);
    });
  });

  // --- Task lifecycle ---

  describe("task lifecycle", () => {
    it("clears task after terminal state for new message", async () => {
      let runCount = 0;

      const streamMessage = vi.fn().mockImplementation(async function* () {
        runCount++;
        yield statusUpdateEvent("completed", `Run ${runCount}`);
      });

      const core = createCore({ streamMessage });

      await core.append(createUserAppendMessage("First"));
      expect(core.getTask()!.status.state).toBe("completed");

      await core.append(createUserAppendMessage("Second"));

      // Verify the second call didn't include the old taskId
      const secondCallMsg = streamMessage.mock.calls[1]![0] as A2AMessage;
      expect(secondCallMsg.taskId).toBeUndefined();
    });

    it("keeps taskId for non-terminal states (input_required)", async () => {
      let runCount = 0;

      const streamMessage = vi.fn().mockImplementation(async function* () {
        runCount++;
        if (runCount === 1) {
          yield statusUpdateEvent("input_required", "Need more info");
        } else {
          yield statusUpdateEvent("completed", "Done");
        }
      });

      const core = createCore({ streamMessage });

      await core.append(createUserAppendMessage("Start"));
      expect(core.getTask()!.status.state).toBe("input_required");

      await core.append(createUserAppendMessage("More info"));

      // Second call should include the taskId
      const secondCallMsg = streamMessage.mock.calls[1]![0] as A2AMessage;
      expect(secondCallMsg.taskId).toBe("t1");
    });

    it("persists a paused assistant message and updates it when it settles", async () => {
      let release!: () => void;
      const settled = new Promise<void>((resolve) => {
        release = resolve;
      });
      const stored = new Map<string, ThreadMessage>();
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn(async (item: { message: ThreadMessage }) => {
          stored.set(item.message.id, item.message);
        }),
        update: vi.fn(async (item: { message: ThreadMessage }) => {
          stored.set(item.message.id, item.message);
        }),
      };
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("input_required", "What should I do?");
            await settled;
            yield statusUpdateEvent("completed", "Done");
          }),
        },
        { history },
      );

      const run = core.append(createUserAppendMessage("Start"));

      await vi.waitFor(() => expect(history.append).toHaveBeenCalledTimes(2));
      const paused = history.append.mock.calls[1]![0].message;
      expect(paused.status).toEqual({
        type: "requires-action",
        reason: "interrupt",
      });
      expect(paused.content).toEqual([
        { type: "text", text: "What should I do?" },
      ]);

      release();
      await run;

      await vi.waitFor(() => expect(history.update).toHaveBeenCalledOnce());
      expect(stored.get(paused.id)).toMatchObject({
        content: [{ type: "text", text: "Done" }],
        status: { type: "complete", reason: "stop" },
      });
    });

    it("appends only the settled assistant message without history updates", async () => {
      let release!: () => void;
      const settled = new Promise<void>((resolve) => {
        release = resolve;
      });
      const stored = new Map<string, ThreadMessage>();
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn(async (item: { message: ThreadMessage }) => {
          stored.set(item.message.id, item.message);
        }),
      };
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("input_required", "What should I do?");
            await settled;
            yield statusUpdateEvent("completed", "Done");
          }),
        },
        { history },
      );

      const run = core.append(createUserAppendMessage("Start"));
      await vi.waitFor(() => expect(history.append).toHaveBeenCalledOnce());
      release();
      await run;
      await vi.waitFor(() => expect(history.append).toHaveBeenCalledTimes(2));
      const assistant = core.getMessages()[1]!;
      expect(stored.get(assistant.id)).toMatchObject({
        content: [{ type: "text", text: "Done" }],
        status: { type: "complete", reason: "stop" },
      });
    });

    it("retries a rejected final history update", async () => {
      let releaseSettlement!: () => void;
      const settlement = new Promise<void>((resolve) => {
        releaseSettlement = resolve;
      });
      let releaseRetry!: () => void;
      const retry = new Promise<void>((resolve) => {
        releaseRetry = resolve;
      });
      const error = new Error("history update failed");
      const stored = new Map<string, ThreadMessage>();
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn(async (item: { message: ThreadMessage }) => {
          stored.set(item.message.id, item.message);
        }),
        update: vi
          .fn()
          .mockRejectedValueOnce(error)
          .mockImplementation(async (item: { message: ThreadMessage }) => {
            stored.set(item.message.id, item.message);
          }),
      };
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("input_required", "What should I do?");
            await settlement;
            yield statusUpdateEvent("completed", "Done");
            await retry;
            yield statusUpdateEvent("completed", "Done");
          }),
        },
        { history },
      );

      const run = core.append(createUserAppendMessage("Start"));
      await vi.waitFor(() => expect(history.append).toHaveBeenCalledTimes(2));
      releaseSettlement();
      await vi.waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          "[react-a2a] failed to update history entry",
          error,
        );
      });
      releaseRetry();
      await run;

      await vi.waitFor(() => expect(history.update).toHaveBeenCalledTimes(2));
      const assistant = core.getMessages()[1]!;
      expect(stored.get(assistant.id)).toMatchObject({
        content: [{ type: "text", text: "Done" }],
        status: { type: "complete", reason: "stop" },
      });
    });

    it("retries a rejected final history append", async () => {
      let releaseSettlement!: () => void;
      const settlement = new Promise<void>((resolve) => {
        releaseSettlement = resolve;
      });
      let releaseRetry!: () => void;
      const retry = new Promise<void>((resolve) => {
        releaseRetry = resolve;
      });
      const error = new Error("history append failed");
      const stored = new Map<string, ThreadMessage>();
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      let assistantAppendAttempts = 0;
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn(async (item: { message: ThreadMessage }) => {
          if (
            item.message.role === "assistant" &&
            assistantAppendAttempts++ === 0
          ) {
            throw error;
          }
          stored.set(item.message.id, item.message);
        }),
      };
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("input_required", "What should I do?");
            await settlement;
            yield statusUpdateEvent("completed", "Done");
            await retry;
            yield statusUpdateEvent("completed", "Done");
          }),
        },
        { history },
      );

      const run = core.append(createUserAppendMessage("Start"));
      await vi.waitFor(() => expect(history.append).toHaveBeenCalledOnce());
      releaseSettlement();
      await vi.waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          "[react-a2a] failed to append history entry",
          error,
        );
      });
      releaseRetry();
      await run;

      await vi.waitFor(() => expect(history.append).toHaveBeenCalledTimes(3));
      const assistant = core.getMessages()[1]!;
      expect(stored.get(assistant.id)).toMatchObject({
        content: [{ type: "text", text: "Done" }],
        status: { type: "complete", reason: "stop" },
      });
    });
  });

  describe("tool interactions", () => {
    const surfaceParts: A2APart[] = [
      {
        data: [
          {
            version: "v0.9",
            createSurface: { surfaceId: "summary" },
          },
          {
            version: "v0.9",
            updateComponents: {
              surfaceId: "summary",
              components: [
                {
                  id: "root",
                  component: "Text",
                  text: "Ready",
                },
              ],
            },
          },
        ],
      },
    ];

    it("updates a settled assistant message in history", async () => {
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("completed", undefined, surfaceParts);
          }),
        },
        { history },
      );

      await core.append(createUserAppendMessage("Go"));
      await vi.waitFor(() => expect(history.append).toHaveBeenCalledTimes(2));

      await core.recordToolInteraction({
        messageId: core.getMessages()[1]!.id,
        toolCallId: "a2ui:summary",
        interaction: toolInteraction,
      });

      await vi.waitFor(() => expect(history.update).toHaveBeenCalledOnce());
      expect(history.update.mock.calls[0]![0].parentId).toBe(
        core.getMessages()[0]!.id,
      );
      expect(history.update.mock.calls[0]![0].message.content).toContainEqual(
        expect.objectContaining({
          toolCallId: "a2ui:summary",
          unstable_interactions: { entries: [toolInteraction] },
        }),
      );
    });

    it.each(["completed", "input_required"])(
      "retries the %s assistant append that rejects after a branch switch",
      async (state) => {
        let rejectAppend!: (error: Error) => void;
        const pending = new Promise<void>((_, reject) => {
          rejectAppend = reject;
        });
        const history = {
          load: vi.fn().mockResolvedValue({ messages: [] }),
          append: vi
            .fn()
            .mockResolvedValue(undefined)
            .mockResolvedValueOnce(undefined)
            .mockReturnValueOnce(pending),
          update: vi.fn().mockResolvedValue(undefined),
        };
        const core = createCore(
          {
            streamMessage: vi.fn().mockImplementation(async function* () {
              yield statusUpdateEvent(state, undefined, surfaceParts);
            }),
          },
          { history },
        );
        await core.append(createUserAppendMessage("Go"));
        const messages = core.getMessages();
        const user = messages[0]!;
        const assistant = messages[1]!;
        expect(history.append).toHaveBeenNthCalledWith(2, {
          parentId: user.id,
          message: assistant,
        });

        const sibling = createHistoryMessage(
          "sibling",
          "assistant",
          "Other answer",
        );
        core.applyExternalMessages([user, sibling]);
        core.applyExternalMessages(messages);
        vi.spyOn(console, "error").mockImplementation(() => {});
        const error = new Error("Assistant append failed");
        rejectAppend(error);
        await expect(pending).rejects.toBe(error);

        await core.recordToolInteraction({
          messageId: assistant.id,
          toolCallId: "a2ui:summary",
          interaction: toolInteraction,
        });
        expect(history.append).toHaveBeenNthCalledWith(3, {
          parentId: user.id,
          message: expect.objectContaining({
            id: assistant.id,
            content: [
              expect.objectContaining({
                unstable_interactions: { entries: [toolInteraction] },
              }),
            ],
          }),
        });
        expect(history.update).not.toHaveBeenCalled();
      },
    );

    it("updates a reused assistant message with its new parent after the previous thread's append rejects", async () => {
      let rejectAppend!: (error: Error) => void;
      const pending = new Promise<void>((_, reject) => {
        rejectAppend = reject;
      });
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi
          .fn()
          .mockResolvedValue(undefined)
          .mockResolvedValueOnce(undefined)
          .mockReturnValueOnce(pending),
        update: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("completed", undefined, surfaceParts);
          }),
        },
        { history },
      );
      await core.append(createUserAppendMessage("Original question"));
      const messages = core.getMessages();
      const assistant = messages[1]!;
      expect(history.append).toHaveBeenNthCalledWith(2, {
        parentId: messages[0]!.id,
        message: assistant,
      });

      core.applyExternalMessages([]);
      core.resetContext();
      const newParent = createHistoryMessage(
        "new-parent",
        "user",
        "New question",
      );
      core.applyExternalMessages([newParent, assistant]);
      vi.spyOn(console, "error").mockImplementation(() => {});
      const error = new Error("Old assistant append failed");
      rejectAppend(error);
      await expect(pending).rejects.toBe(error);

      await core.recordToolInteraction({
        messageId: assistant.id,
        toolCallId: "a2ui:summary",
        interaction: toolInteraction,
      });
      expect(history.update).toHaveBeenCalledWith({
        parentId: newParent.id,
        message: expect.objectContaining({ id: assistant.id }),
      });
      expect(history.append).toHaveBeenCalledTimes(2);
    });

    it("rejects an unknown message or tool call", async () => {
      const core = createCore();
      core.applyExternalMessages([
        {
          id: "assistant",
          role: "assistant",
          createdAt: new Date(),
          status: { type: "complete", reason: "stop" },
          content: [
            {
              type: "tool-call",
              toolCallId: "known",
              toolName: "present",
              args: {},
              argsText: "{}",
              result: {},
            },
          ],
          metadata: {
            unstable_state: null,
            unstable_annotations: [],
            unstable_data: [],
            steps: [],
            custom: {},
          },
        } as ThreadMessage,
      ]);

      await expect(
        core.recordToolInteraction({
          messageId: "missing",
          toolCallId: "known",
          interaction: toolInteraction,
        }),
      ).rejects.toThrow("non-existing message");
      await expect(
        core.recordToolInteraction({
          messageId: "assistant",
          toolCallId: "missing",
          interaction: toolInteraction,
        }),
      ).rejects.toThrow("non-existing tool call");
    });
  });

  // --- Task snapshot ---

  describe("task snapshot", () => {
    it("treats malformed artifact parts as empty", async () => {
      const taskSnapshot = {
        id: "t1",
        status: { state: "completed" },
        artifacts: [{ artifactId: "a1", parts: {} }],
      } as unknown as A2ATask;

      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield { type: "task", task: taskSnapshot } as A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getArtifacts()).toEqual([{ artifactId: "a1", parts: [] }]);
      expect(core.getTask()?.artifacts).toEqual([
        { artifactId: "a1", parts: [] },
      ]);
    });

    it.each([undefined, null, {}, "not-an-array"])(
      "does not consume malformed task artifacts: %j",
      async (artifacts) => {
        const taskSnapshot = {
          id: "t1",
          status: { state: "completed" },
          artifacts,
          history: artifacts,
        } as unknown as A2ATask;
        const core = createCore({
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield { type: "task", task: taskSnapshot } as A2AStreamEvent;
          }),
        });

        await core.append(createUserAppendMessage("Go"));

        expect(core.getArtifacts()).toEqual([]);
        if (artifacts === undefined) {
          expect(core.getTask()?.artifacts).toBeUndefined();
          expect(core.getTask()?.history).toBeUndefined();
        } else {
          expect(core.getTask()?.artifacts).toEqual([]);
          expect(core.getTask()?.history).toEqual([]);
        }
      },
    );

    it("handles malformed status message parts", async () => {
      const taskSnapshot = {
        id: "t1",
        status: { state: "completed", message: {} },
      } as unknown as A2ATask;
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield { type: "task", task: taskSnapshot } as A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getMessages()[1]!.content).toEqual([]);
    });

    it("handles full task snapshot from stream", async () => {
      const taskSnapshot: A2ATask = {
        id: "t1",
        contextId: "ctx-1",
        status: {
          state: "completed",
          message: {
            messageId: "s1",
            role: "agent",
            parts: [{ text: "Full snapshot" }],
          },
        },
        artifacts: [
          {
            artifactId: "a1",
            parts: [{ text: "artifact content" }],
          },
        ],
      };

      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield { type: "task", task: taskSnapshot } as A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      expect(core.getTask()).toEqual(taskSnapshot);
      expect(core.getArtifacts()).toHaveLength(1);

      const assistant = core.getMessages()[1]!;
      expect(assistant.content).toEqual([
        { type: "text", text: "Full snapshot" },
      ]);
    });
  });

  // --- Message event ---

  describe("message event", () => {
    it("handles standalone agent message event", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield {
            type: "message",
            message: {
              messageId: "m2",
              role: "agent",
              parts: [{ text: "Direct message" }],
            },
          } as A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const assistant = core.getMessages()[1]!;
      expect(assistant.content).toEqual([
        { type: "text", text: "Direct message" },
      ]);
    });

    it("ignores user-role message events", async () => {
      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* () {
          yield {
            type: "message",
            message: {
              messageId: "m2",
              role: "user",
              parts: [{ text: "Echo" }],
            },
          } as A2AStreamEvent;
        }),
      });

      await core.append(createUserAppendMessage("Go"));

      const assistant = core.getMessages()[1]!;
      expect(assistant.content).toEqual([]); // No content from user message
    });
  });

  // --- Runtime detachment ---

  describe("runtime detachment", () => {
    it("keeps an onCancel replacement run abortable", async () => {
      const streamSignals: AbortSignal[] = [];
      const releaseStreams: Array<() => void> = [];
      const streamMessage = vi.fn().mockImplementation(async function* (
        _msg: any,
        _cfg: any,
        _meta: any,
        signal: AbortSignal,
      ) {
        const streamIndex = streamSignals.push(signal) - 1;
        yield statusUpdateEvent("working");
        if (signal.aborted) return;
        await new Promise<void>((resolve) => {
          releaseStreams[streamIndex] = resolve;
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      });
      let core!: A2AThreadController;
      let replacementRun: Promise<void> | undefined;
      let startReplacement = true;
      core = createCore(
        {
          getAgentCard: vi.fn().mockResolvedValue({
            name: "Agent",
            url: "https://agent.example",
          }),
          streamMessage,
        },
        {
          onCancel: () => {
            if (!startReplacement) return;
            startReplacement = false;
            replacementRun = core.append(
              createUserAppendMessage("Replacement"),
            );
          },
        },
      );

      const firstRun = core.append(createUserAppendMessage("First"));
      await vi.waitFor(() => expect(streamSignals).toHaveLength(1));

      core.detachRuntime();
      await vi.waitFor(() => expect(streamSignals).toHaveLength(2));
      await vi.waitFor(() => expect(releaseStreams[1]).toBeTypeOf("function"));

      await core.cancel();
      const replacementWasAborted = streamSignals[1]!.aborted;
      releaseStreams[1]!();
      await Promise.all([firstRun, replacementRun]);

      expect(streamSignals[0]!.aborted).toBe(true);
      expect(replacementWasAborted).toBe(true);
    });
  });

  // --- Cancel ---

  describe("cancel", () => {
    it("updates task from server cancel response", async () => {
      const cancelTask = vi.fn().mockResolvedValue({
        id: "t1",
        status: { state: "canceled" },
      });

      const core = createCore({ cancelTask });

      // Manually set task state to simulate a running task
      (core as any).state = {
        ...(core as any).state,
        currentTask: { id: "t1", status: { state: "working" } },
      };
      (core as any).abortController = new AbortController();
      onUpdate.mockClear();

      await core.cancel();

      expect(cancelTask).toHaveBeenCalledWith("t1");
      expect(core.getTask()!.status.state).toBe("canceled");
      expect(onUpdate).toHaveBeenCalledOnce();
    });

    it("does nothing when no abort controller", async () => {
      const cancelTask = vi.fn();
      const core = createCore({ cancelTask });

      await core.cancel();

      expect(cancelTask).not.toHaveBeenCalled();
    });

    it("ignores a cancellation response that resolves after a newer task snapshot", async () => {
      let resolveCancel!: (task: A2ATask) => void;
      const cancelTask = vi.fn().mockReturnValue(
        new Promise<A2ATask>((resolve) => {
          resolveCancel = resolve;
        }),
      );
      const streamMessage = vi.fn().mockImplementation(async function* (
        _msg: any,
        _cfg: any,
        _meta: any,
        signal: AbortSignal,
      ) {
        if (streamMessage.mock.calls.length === 1) {
          yield statusUpdateEvent("working");
          await new Promise<void>((resolve) => {
            if (signal.aborted) resolve();
            else
              signal.addEventListener("abort", () => resolve(), {
                once: true,
              });
          });
          return;
        }
        yield statusUpdateEvent("working", "Second answer");
      });
      const core = createCore({ cancelTask, streamMessage });

      const firstRun = core.append(createUserAppendMessage("First"));
      await vi.waitFor(() => expect(core.getTask()?.id).toBe("t1"));

      const cancelPromise = core.cancel();
      await firstRun;

      await core.append(createUserAppendMessage("Second"));
      expect(core.getTask()?.status.state).toBe("working");

      resolveCancel({ id: "t1", status: { state: "canceled" } });
      await cancelPromise;

      expect(cancelTask).toHaveBeenCalledExactlyOnceWith("t1");
      expect(core.getTask()).toMatchObject({
        id: "t1",
        status: { state: "working" },
      });
    });

    it("ignores a cancellation response that resolves after a newer run starts", async () => {
      let resolveCancel!: (task: A2ATask) => void;
      const cancelTask = vi.fn().mockReturnValue(
        new Promise<A2ATask>((resolve) => {
          resolveCancel = resolve;
        }),
      );
      // The follow-up run never emits, so it leaves the non-terminal task
      // object from the first run in place: only the run itself is newer.
      const streamMessage = vi.fn().mockImplementation(async function* (
        _msg: any,
        _cfg: any,
        _meta: any,
        signal: AbortSignal,
      ) {
        if (streamMessage.mock.calls.length === 1) {
          yield statusUpdateEvent("working");
        }
        await new Promise<void>((resolve) => {
          if (signal.aborted) resolve();
          else
            signal.addEventListener("abort", () => resolve(), { once: true });
        });
      });
      const core = createCore({ cancelTask, streamMessage });

      const firstRun = core.append(createUserAppendMessage("First"));
      await vi.waitFor(() => expect(core.getTask()?.id).toBe("t1"));

      const cancelPromise = core.cancel();
      await firstRun;

      void core.append(createUserAppendMessage("Second"));
      await vi.waitFor(() => expect(streamMessage).toHaveBeenCalledTimes(2));
      expect(core.isRunning()).toBe(true);

      resolveCancel({ id: "t1", status: { state: "canceled" } });
      await cancelPromise;

      expect(core.getTask()?.status.state).toBe("working");
    });

    it("keeps the run onCancel starts when a send supersedes the active run", async () => {
      const signals: AbortSignal[] = [];
      const streamMessage = vi.fn().mockImplementation(async function* (
        _msg: any,
        _cfg: any,
        _meta: any,
        signal: AbortSignal,
      ) {
        signals.push(signal);
        await new Promise<void>((resolve) => {
          if (signal.aborted) resolve();
          else
            signal.addEventListener("abort", () => resolve(), { once: true });
        });
      });
      let restarted = false;
      let core!: A2AThreadController;
      core = createCore(
        { streamMessage },
        {
          onCancel: () => {
            if (restarted) return;
            restarted = true;
            void core.append({
              ...createUserAppendMessage("from onCancel"),
              parentId: core.getMessages().at(-1)!.id,
            });
          },
        },
      );

      void core.append(createUserAppendMessage("first"));
      await vi.waitFor(() => expect(signals).toHaveLength(1));
      void core.append({
        ...createUserAppendMessage("second"),
        parentId: core.getMessages().at(-1)!.id,
      });
      await vi.waitFor(() => expect(signals).toHaveLength(2));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(signals).toHaveLength(2);
      expect(
        core.getMessages().map((message) => ({
          role: message.role,
          text: message.content.map((part) =>
            part.type === "text" ? part.text : "",
          ),
        })),
      ).toEqual([
        { role: "user", text: ["first"] },
        { role: "assistant", text: [] },
        { role: "user", text: ["second"] },
        { role: "user", text: ["from onCancel"] },
        { role: "assistant", text: [] },
      ]);

      await core.cancel();

      expect(signals.every((signal) => signal.aborted)).toBe(true);
      expect(core.isRunning()).toBe(false);
    });

    it("still cancels the server task when onCancel clears the thread", async () => {
      let resolveCancel!: (task: A2ATask) => void;
      const cancelTask = vi.fn().mockReturnValue(
        new Promise<A2ATask>((resolve) => {
          resolveCancel = resolve;
        }),
      );
      const streamMessage = vi.fn().mockImplementation(async function* (
        _msg: any,
        _cfg: any,
        _meta: any,
        signal: AbortSignal,
      ) {
        yield statusUpdateEvent("working");
        await new Promise<void>((resolve) => {
          if (signal.aborted) resolve();
          else
            signal.addEventListener("abort", () => resolve(), { once: true });
        });
      });
      let core!: A2AThreadController;
      core = createCore(
        { cancelTask, streamMessage },
        { onCancel: () => core.applyExternalMessages([]) },
      );

      const runPromise = core.append(createUserAppendMessage("Go"));
      await vi.waitFor(() => expect(core.getTask()?.id).toBe("t1"));

      const cancelPromise = core.cancel();
      await runPromise;

      expect(cancelTask).toHaveBeenCalledExactlyOnceWith("t1");

      resolveCancel({ id: "t1", status: { state: "canceled" } });
      await cancelPromise;

      expect(core.getTask()).toBeUndefined();
      expect(core.getMessages()).toEqual([]);
    });

    it.each(["throws", "rejects"] as const)(
      "isolates onCancel callbacks that %s",
      async (failureMode) => {
        const callbackError = new Error("cancel callback failed");
        const consoleError = vi
          .spyOn(console, "error")
          .mockImplementation(() => {});
        let signalStreamStarted!: () => void;
        const streamStarted = new Promise<void>((resolve) => {
          signalStreamStarted = resolve;
        });
        const core = createCore(
          {
            streamMessage: vi.fn().mockImplementation(async function* (
              _message,
              _configuration,
              _metadata,
              signal: AbortSignal,
            ) {
              signalStreamStarted();
              await new Promise<void>((resolve) => {
                if (signal.aborted) resolve();
                else
                  signal.addEventListener("abort", () => resolve(), {
                    once: true,
                  });
              });
            }),
          },
          {
            onCancel: () => {
              if (failureMode === "throws") throw callbackError;
              return Promise.reject(callbackError);
            },
          },
        );

        const appendPromise = core.append(createUserAppendMessage("Go"));
        await streamStarted;
        await expect(core.cancel()).resolves.toBeUndefined();
        await expect(appendPromise).resolves.toBeUndefined();

        expect(core.getMessages()[1]!.status).toEqual({
          type: "incomplete",
          reason: "cancelled",
        });
        await vi.waitFor(() => {
          expect(consoleError).toHaveBeenCalledWith(
            "[react-a2a] onCancel callback threw an error",
            callbackError,
          );
        });
      },
    );
  });

  // --- Error handling ---

  describe("error handling", () => {
    it("sets error status and re-throws on stream failure", async () => {
      const onError = vi.fn();

      const core = new A2AThreadController({
        client: createMockClient({
          streamMessage: vi.fn().mockImplementation(() => ({
            async next() {
              throw new Error("Network error");
            },
            [Symbol.asyncIterator]() {
              return this;
            },
          })),
        }),
        onError,
      });

      await expect(core.append(createUserAppendMessage("Go"))).rejects.toThrow(
        "Network error",
      );

      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0]![0].message).toBe("Network error");

      const assistant = core.getMessages()[1]!;
      expect(assistant.status).toEqual({
        type: "incomplete",
        reason: "error",
      });
    });

    it.each(["throws", "rejects"] as const)(
      "preserves the stream error when onError %s",
      async (failureMode) => {
        const streamError = new Error("Network error");
        const callbackError = new Error("error callback failed");
        const consoleError = vi
          .spyOn(console, "error")
          .mockImplementation(() => {});
        const core = createCore(
          {
            streamMessage: vi.fn().mockImplementation(() => ({
              async next() {
                throw streamError;
              },
              [Symbol.asyncIterator]() {
                return this;
              },
            })),
          },
          {
            onError: () => {
              if (failureMode === "throws") throw callbackError;
              return Promise.reject(callbackError);
            },
          },
        );

        await expect(core.append(createUserAppendMessage("Go"))).rejects.toBe(
          streamError,
        );

        expect(core.getMessages()[1]!.status).toEqual({
          type: "incomplete",
          reason: "error",
        });
        await vi.waitFor(() => {
          expect(consoleError).toHaveBeenCalledWith(
            "[react-a2a] onError callback threw an error",
            callbackError,
          );
        });
      },
    );

    it("rejects a stream that ends without any events", async () => {
      const onError = vi.fn();
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            return;
          }),
        },
        {
          onError,
        },
      );

      await expect(core.append(createUserAppendMessage("Go"))).rejects.toThrow(
        "A2A message stream ended without any events.",
      );

      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "A2A message stream ended without any events.",
        }),
      );
      const assistant = core.getMessages()[1]!;
      expect(assistant.status).toEqual({
        type: "incomplete",
        reason: "error",
      });
    });

    it("appends the first skipped frame reason to the empty-stream error", async () => {
      const onError = vi.fn();
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            return "unrecognized event shape (frame: {})";
          }),
        },
        { onError },
      );

      await expect(core.append(createUserAppendMessage("Go"))).rejects.toThrow(
        "A2A message stream ended without any events. First skipped frame: unrecognized event shape (frame: {})",
      );
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            "A2A message stream ended without any events. First skipped frame: unrecognized event shape (frame: {})",
        }),
      );
    });

    it("ignores the skipped frame reason when the stream produced events", async () => {
      const onError = vi.fn();
      const core = createCore(
        {
          streamMessage: vi.fn().mockImplementation(async function* () {
            yield statusUpdateEvent("completed", "Done");
            return "unrecognized event shape (frame: {})";
          }),
        },
        { onError },
      );

      await core.append(createUserAppendMessage("Go"));

      expect(onError).not.toHaveBeenCalled();
      expect(core.getMessages()[1]!.status).toEqual({
        type: "complete",
        reason: "stop",
      });
    });
  });

  // --- Concurrent run protection ---

  describe("concurrent runs", () => {
    it("aborts previous run when new message is sent", async () => {
      let streamCount = 0;
      const abortedSignals: boolean[] = [];

      const core = createCore({
        streamMessage: vi.fn().mockImplementation(async function* (
          _msg: any,
          _cfg: any,
          _meta: any,
          signal: AbortSignal,
        ) {
          streamCount++;
          abortedSignals.push(signal.aborted);

          if (streamCount === 1) {
            // First stream: hang until aborted
            await new Promise((resolve) => {
              signal.addEventListener("abort", resolve, { once: true });
            });
            return;
          }

          yield statusUpdateEvent("completed", "Second run done");
        }),
      });

      // Start first run (don't await)
      const first = core.append(createUserAppendMessage("First"));

      // Small delay to let stream start
      await new Promise((r) => setTimeout(r, 10));

      // Start second run - should abort first
      await core.append(createUserAppendMessage("Second"));

      await first;

      // Second run should have completed
      expect(core.isRunning()).toBe(false);
    });

    it("stays running when an aborted run settles after its replacement starts", async () => {
      let resolveFirst!: () => void;
      let resolveSecond!: () => void;
      const firstPending = new Promise<void>((resolve) => {
        resolveFirst = resolve;
      });
      const secondPending = new Promise<void>((resolve) => {
        resolveSecond = resolve;
      });
      const streamMessage = vi.fn().mockImplementation(() => {
        const pending =
          streamMessage.mock.calls.length === 1 ? firstPending : secondPending;
        return (async function* () {
          await pending;
          yield statusUpdateEvent("completed", "Done");
        })();
      });
      const core = createCore({ streamMessage });

      const first = core.append(createUserAppendMessage("First"));
      await vi.waitFor(() => expect(streamMessage).toHaveBeenCalledTimes(1));

      const second = core.append(createUserAppendMessage("Second"));
      await vi.waitFor(() => expect(streamMessage).toHaveBeenCalledTimes(2));
      expect(core.isRunning()).toBe(true);

      resolveFirst();
      await first;

      expect(core.isRunning()).toBe(true);

      resolveSecond();
      await second;
      expect(core.isRunning()).toBe(false);
    });
  });

  // --- applyExternalMessages ---

  describe("applyExternalMessages", () => {
    it("keeps a reused message ID recorded when a previous thread's append rejects", async () => {
      let rejectAppend!: (error: Error) => void;
      const pending = new Promise<void>((_, reject) => {
        rejectAppend = reject;
      });
      const history = {
        load: vi.fn().mockResolvedValue({ messages: [] }),
        append: vi.fn(() => pending),
        update: vi.fn().mockResolvedValue(undefined),
      };
      const core = createCore({}, { history });
      const original = createHistoryMessage("shared", "user", "Original");
      core.appendVoiceTranscript(original);
      expect(history.append).toHaveBeenCalledWith({
        parentId: null,
        message: original,
      });

      core.applyExternalMessages([]);
      core.resetContext();
      core.applyExternalMessages([
        {
          ...createHistoryMessage("shared", "assistant", ""),
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call",
              toolName: "present",
              args: {},
              argsText: "{}",
            },
          ],
        } as ThreadMessage,
      ]);
      vi.spyOn(console, "error").mockImplementation(() => {});
      const error = new Error("Old append failed");
      rejectAppend(error);
      await expect(pending).rejects.toBe(error);

      await core.recordToolInteraction({
        messageId: "shared",
        toolCallId: "call",
        interaction: toolInteraction,
      });
      expect(history.update).toHaveBeenCalledWith({
        parentId: null,
        message: expect.objectContaining({ id: "shared" }),
      });
    });

    it("replaces all messages", () => {
      const core = createCore();

      const msgs: ThreadMessage[] = [
        {
          id: "ext-1",
          role: "user",
          createdAt: new Date(),
          content: [{ type: "text", text: "External" }],
          status: { type: "complete", reason: "stop" },
        } as unknown as ThreadMessage,
      ];

      core.applyExternalMessages(msgs);

      expect(core.getMessages()).toHaveLength(1);
      expect(core.getMessages()[0]!.id).toBe("ext-1");
    });
  });
});

describe("outbound message conversion", () => {
  function createCoreWithStream() {
    const streamMessage = vi.fn().mockImplementation(async function* () {
      yield statusUpdateEvent("completed", "Done");
    });
    const core = new A2AThreadController({
      client: createMockClient({ streamMessage }),
    });
    return { core, streamMessage };
  }

  it("forwards attachment content to the wire with the attachment MIME type", async () => {
    const { core, streamMessage } = createCoreWithStream();

    await core.append({
      parentId: null,
      role: "user",
      content: [{ type: "text", text: "See attached" }],
      attachments: [
        {
          id: "att-1",
          type: "document",
          name: "doc.pdf",
          contentType: "application/pdf",
          status: { type: "complete" },
          content: [
            {
              type: "file",
              data: "https://files.com/doc.pdf",
              mimeType: "",
              filename: "doc.pdf",
            },
          ],
        },
      ],
    } as unknown as AppendMessage);

    const sent = streamMessage.mock.calls[0]![0] as A2AMessage;
    expect(sent.parts).toEqual([
      { text: "See attached" },
      {
        url: "https://files.com/doc.pdf",
        mediaType: "application/pdf",
        filename: "doc.pdf",
      },
    ]);
  });

  it("forwards file parts in message content to the wire", async () => {
    const { core, streamMessage } = createCoreWithStream();

    await core.append({
      parentId: null,
      role: "user",
      content: [
        {
          type: "file",
          data: "data:text/csv;base64,ZmlsZQ==",
          mimeType: "text/csv",
        },
      ],
    } as unknown as AppendMessage);

    const sent = streamMessage.mock.calls[0]![0] as A2AMessage;
    expect(sent.parts).toEqual([{ raw: "ZmlsZQ==", mediaType: "text/csv" }]);
  });

  it("does not throw for user messages missing attachments at runtime", async () => {
    const { core, streamMessage } = createCoreWithStream();
    const message = {
      id: "u1",
      role: "user",
      createdAt: new Date(),
      content: [{ type: "text", text: "Loaded" }],
      status: { type: "complete", reason: "stop" },
    } as unknown as ThreadMessage;

    core.applyExternalMessages([message]);
    await core.reload("u1");

    const sent = streamMessage.mock.calls[0]![0] as A2AMessage;
    expect(sent.parts).toEqual([{ text: "Loaded" }]);
  });

  it("forwards data URL image attachments as raw bytes", async () => {
    const { core, streamMessage } = createCoreWithStream();

    await core.append({
      parentId: null,
      role: "user",
      content: [{ type: "text", text: "See image" }],
      attachments: [
        {
          id: "att-2",
          type: "image",
          name: "a.png",
          contentType: "image/png",
          status: { type: "complete" },
          content: [{ type: "image", image: "data:image/png;base64,aGVsbG8=" }],
        },
      ],
    } as unknown as AppendMessage);

    const sent = streamMessage.mock.calls[0]![0] as A2AMessage;
    expect(sent.parts).toEqual([
      { text: "See image" },
      { raw: "aGVsbG8=", mediaType: "image/png" },
    ]);
  });

  it("does not throw for attachments missing content at runtime", async () => {
    const { core, streamMessage } = createCoreWithStream();
    const message = {
      id: "u2",
      role: "user",
      createdAt: new Date(),
      content: [{ type: "text", text: "Loaded" }],
      attachments: [
        {
          id: "att-3",
          type: "file",
          name: "x.txt",
          contentType: "text/plain",
          status: { type: "complete" },
        },
      ],
      status: { type: "complete", reason: "stop" },
    } as unknown as ThreadMessage;

    core.applyExternalMessages([message]);
    await core.reload("u2");

    const sent = streamMessage.mock.calls[0]![0] as A2AMessage;
    expect(sent.parts).toEqual([{ text: "Loaded" }]);
  });
});
