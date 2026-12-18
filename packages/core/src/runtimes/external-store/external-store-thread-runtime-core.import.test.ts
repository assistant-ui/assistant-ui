import { describe, expect, it, vi } from "vitest";
import type { ModelContextProvider } from "../../model-context/types";
import { ExportedMessageRepository } from "../../runtime/utils/message-repository";
import type { ThreadMessageLike } from "../../runtime/utils/thread-message-like";
import type { ThreadMessage } from "../../types/message";
import type { ExternalStoreAdapter } from "./external-store-adapter";
import { ExternalStoreThreadRuntimeCore } from "./external-store-thread-runtime-core";

const contextProvider: ModelContextProvider = {
  getModelContext: () => ({}),
};

describe("ExternalStoreThreadRuntimeCore import", () => {
  it("publishes imported messages before notifying subscribers", () => {
    const oldMessages = ExportedMessageRepository.fromArray([
      { id: "a1", role: "user", content: "question" },
      { id: "a2", role: "assistant", content: "answer" },
    ]).messages.map(({ message }) => message);
    const runtime = new ExternalStoreThreadRuntimeCore(contextProvider, {
      messages: oldMessages,
      onNew: async () => {},
      onImport: () => {},
    } as ExternalStoreAdapter);

    let listedIds: string[] = [];
    let unresolvedIds: string[] = [];
    runtime.subscribe(() => {
      listedIds = runtime.messages.map(({ id }) => id);
      unresolvedIds = listedIds.filter(
        (id) => runtime.getMessageById(id) === undefined,
      );
    });

    runtime.import(
      ExportedMessageRepository.fromArray([
        { id: "x1", role: "user", content: "replacement" },
      ]),
    );

    expect(listedIds).toEqual(["x1"]);
    expect(unresolvedIds).toEqual([]);
    expect(runtime.messages.map(({ id }) => id)).toEqual(["x1"]);
  });
});

describe("ExternalStoreThreadRuntimeCore import that cannot be placed", () => {
  type Source = { id: string; role: "user" | "assistant"; text: string };
  const sources: Source[] = [
    { id: "u1", role: "user", text: "hi" },
    { id: "a1", role: "assistant", text: "hello" },
  ];
  const createStore = (messages: readonly Source[]) =>
    ({
      messages,
      convertMessage: (message: Source) => ({
        id: message.id,
        role: message.role,
        content: [{ type: "text", text: message.text }],
      }),
      onNew: async () => {},
      onImport: () => {},
      adapters: { feedback: { submit: () => {} } },
    }) as unknown as ExternalStoreAdapter<any>;

  it("keeps submitted feedback applied when the host supplies a new array", () => {
    const runtime = new ExternalStoreThreadRuntimeCore(
      contextProvider,
      createStore(sources),
    );
    runtime.submitFeedback({ messageId: "a1", type: "positive" });

    expect(() =>
      runtime.import({
        headId: "missing",
        messages: [
          {
            parentId: null,
            message: runtime.getMessageById("u1")!.message,
          },
        ],
      }),
    ).toThrow();
    runtime.__internal_setAdapter(createStore([...sources]));

    expect(
      runtime.getMessageById("a1")?.message.metadata.submittedFeedback,
    ).toEqual({ type: "positive" });
  });
});

describe("ExternalStoreThreadRuntimeCore import of tool calls", () => {
  const question: ThreadMessageLike = {
    id: "u1",
    role: "user",
    content: "which design is better?",
  };
  const toolCall = (id: string, name: string): ThreadMessageLike => ({
    id,
    role: "assistant",
    content: [
      {
        type: "tool-call",
        toolCallId: `call-${id}`,
        toolName: "deleteProject",
        args: { name },
      },
    ],
  });
  const toMessages = (messages: readonly ThreadMessageLike[]) =>
    ExportedMessageRepository.fromArray(messages).messages.map(
      ({ message }) => message,
    );

  const createHost = () => {
    const pending: Array<(value: string) => void> = [];
    const execute = vi.fn(
      (_args: unknown) =>
        new Promise<string>((resolve) => {
          pending.push(resolve);
        }),
    );
    const onAddToolResult = vi.fn();
    const provider: ModelContextProvider = {
      getModelContext: () => ({
        tools: {
          deleteProject: {
            parameters: { type: "object", properties: {} },
            execute,
          },
        },
      }),
    };
    const show = (messages: readonly ThreadMessage[]) =>
      runtime.__internal_setAdapter(adapter(messages));
    const adapter = (messages: readonly ThreadMessage[]) =>
      ({
        messages,
        isRunning: false,
        unstable_enableToolInvocations: true,
        onNew: async () => {},
        onAddToolResult,
        setMessages: show,
        onImport: show,
      }) as ExternalStoreAdapter;
    const runtime = new ExternalStoreThreadRuntimeCore(provider, adapter([]));
    // Calls start in snapshot order: by the time a call streamed after the
    // import has started, an imported call that was going to run has as well.
    const executedAfterLiveCall = async (
      showLive = (message: ThreadMessage) =>
        show([...runtime.messages, message]),
    ) => {
      showLive(toMessages([toolCall("live", "scratch")])[0]!);
      await vi.waitFor(() =>
        expect(execute).toHaveBeenCalledWith(
          { name: "scratch" },
          expect.anything(),
        ),
      );
      return execute.mock.calls.map(([args]) => args);
    };
    return {
      runtime,
      adapter,
      pending,
      onAddToolResult,
      show,
      executedAfterLiveCall,
    };
  };

  it("does not run an imported tool call that has no result", async () => {
    const { runtime, executedAfterLiveCall } = createHost();

    runtime.import(
      ExportedMessageRepository.fromArray([
        question,
        toolCall("a1", "payroll"),
      ]),
    );

    expect(runtime.messages.map(({ id }) => id)).toEqual(["u1", "a1"]);
    expect(await executedAfterLiveCall()).toEqual([{ name: "scratch" }]);
  });

  it("does not run an imported tool call whose arguments the host writes out again", async () => {
    const { runtime, show, executedAfterLiveCall } = createHost();
    const rewritten = toMessages([question, toolCall("a1", "payroll")]);
    const [user, cutOff] = toMessages([
      question,
      {
        id: "a1",
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "call-a1",
            toolName: "deleteProject",
            args: { name: "payroll" },
            argsText: '{"name":"payroll"',
          },
        ],
      },
    ]);
    runtime.__internal_setAdapter({
      messages: [],
      isRunning: false,
      unstable_enableToolInvocations: true,
      onNew: async () => {},
      onAddToolResult: () => {},
      onImport: () => show(rewritten),
    } as ExternalStoreAdapter);

    runtime.import({
      headId: "a1",
      messages: [
        { parentId: null, message: user! },
        { parentId: "u1", message: cutOff! },
      ],
    });

    expect(await executedAfterLiveCall()).toEqual([{ name: "scratch" }]);
  });

  it("does not run an imported tool call on a branch the user switches to", async () => {
    const { runtime, executedAfterLiveCall } = createHost();
    const [user, offBranch, head] = toMessages([
      question,
      toolCall("a1", "payroll"),
      { id: "a2", role: "assistant", content: "the second one" },
    ]);

    runtime.import({
      headId: "a2",
      messages: [
        { parentId: null, message: user! },
        { parentId: "u1", message: offBranch! },
        { parentId: "u1", message: head! },
      ],
    });
    runtime.switchToBranch("a1");

    expect(runtime.messages.map(({ id }) => id)).toEqual(["u1", "a1"]);
    expect(await executedAfterLiveCall()).toEqual([{ name: "scratch" }]);
  });

  it("does not run a tool call on a loaded branch the user switches to", async () => {
    const { runtime, executedAfterLiveCall } = createHost();
    const [user, offBranch, head] = toMessages([
      question,
      toolCall("a1", "payroll"),
      { id: "a2", role: "assistant", content: "the second one" },
    ]);
    const loaded = (
      headId: string,
      isLoading: boolean,
      streamed: readonly ThreadMessage[] = [],
    ): ExternalStoreAdapter =>
      ({
        messageRepository: {
          headId,
          messages: [
            { parentId: null, message: user! },
            { parentId: "u1", message: offBranch! },
            { parentId: "u1", message: head! },
            ...streamed.map((message) => ({ parentId: "a1", message })),
          ],
        },
        isRunning: false,
        isLoading,
        unstable_enableToolInvocations: true,
        onNew: async () => {},
        onAddToolResult: () => {},
        setMessages: (messages: readonly ThreadMessage[]) =>
          runtime.__internal_setAdapter(loaded(messages.at(-1)!.id, false)),
      }) as ExternalStoreAdapter;
    runtime.__internal_setAdapter(loaded("a2", true));
    runtime.__internal_setAdapter(loaded("a2", false));

    runtime.switchToBranch("a1");

    expect(runtime.messages.map(({ id }) => id)).toEqual(["u1", "a1"]);
    expect(
      await executedAfterLiveCall((message) =>
        runtime.__internal_setAdapter(loaded(message.id, false, [message])),
      ),
    ).toEqual([{ name: "scratch" }]);
  });

  it("does not run a tool call in the messages a reset starts from", async () => {
    const { runtime, executedAfterLiveCall } = createHost();

    runtime.reset([question, toolCall("a1", "payroll")]);

    expect(runtime.messages.map(({ id }) => id)).toEqual(["u1", "a1"]);
    expect(await executedAfterLiveCall()).toEqual([{ name: "scratch" }]);
  });

  it("keeps a running tool call that the import carries", async () => {
    const { runtime, pending, onAddToolResult, show } = createHost();
    show(toMessages([toolCall("a1", "scratch")]));
    await vi.waitFor(() => expect(pending).toHaveLength(1));

    runtime.import({
      headId: "a1",
      messages: [
        {
          parentId: null,
          message: toMessages([toolCall("h1", "payroll")])[0]!,
        },
        { parentId: "h1", message: runtime.messages[0]! },
      ],
    });
    pending[0]!("deleted");

    await vi.waitFor(() =>
      expect(onAddToolResult).toHaveBeenCalledWith(
        expect.objectContaining({ toolCallId: "call-a1", result: "deleted" }),
      ),
    );
    expect(pending).toHaveLength(1);
  });

  it("does not run a stored tool call published in the commit that ends loading", async () => {
    const { runtime, adapter, executedAfterLiveCall } = createHost();
    runtime.__internal_setAdapter({ ...adapter([]), isLoading: true });

    runtime.__internal_setAdapter({
      ...adapter(toMessages([question, toolCall("a1", "payroll")])),
      isLoading: false,
    });

    expect(await executedAfterLiveCall()).toEqual([{ name: "scratch" }]);
  });

  it("runs the first live tool call after loading ends with no messages", async () => {
    const { runtime, adapter, executedAfterLiveCall } = createHost();
    const empty: readonly ThreadMessage[] = [];
    runtime.__internal_setAdapter({ ...adapter(empty), isLoading: true });
    runtime.__internal_setAdapter({ ...adapter(empty), isLoading: false });

    expect(await executedAfterLiveCall()).toEqual([{ name: "scratch" }]);
  });
});
