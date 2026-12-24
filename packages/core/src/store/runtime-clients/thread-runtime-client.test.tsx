// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import {
  AuiConfig,
  AuiProvider,
  type AssistantClient,
} from "@assistant-ui/store";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ThreadListItemRuntimeState } from "../../runtime/api/bindings";
import type { ThreadRuntimeCore } from "../../runtime/interfaces/thread-runtime-core";
import { EMPTY_THREAD_CORE } from "../../runtimes/remote-thread-list/empty-thread-core";
import {
  ThreadRuntimeImpl,
  type ThreadListItemRuntimeBinding,
} from "../../runtime/api/thread-runtime";
import type { ExternalStoreAdapter } from "../../runtimes/external-store/external-store-adapter";
import { ExternalStoreThreadRuntimeCore } from "../../runtimes/external-store/external-store-thread-runtime-core";
import type { ThreadMessage } from "../../types/message";
import { ThreadClient } from "./thread-runtime-client";
import { WritableSubscribable } from "../../subscribable/subscribable";

const path = {
  ref: "threads.main",
  threadSelector: { type: "main" as const },
};

const threadListItem: ThreadListItemRuntimeState = {
  id: "thread-1",
  remoteId: undefined,
  externalId: undefined,
  isMain: true,
  isRunning: false,
  isMounted: true,
  status: "regular",
};

const userMessage = {
  id: "u1",
  role: "user",
  content: [{ type: "text", text: "Hello" }],
  createdAt: new Date(0),
  attachments: [],
  metadata: { custom: {} },
} as ThreadMessage;

const renderThreadClient = (
  core: ThreadRuntimeCore,
  configureRuntime?: (runtime: ThreadRuntimeImpl) => void,
  item?: ThreadListItemRuntimeBinding,
) => {
  const runtime = new ThreadRuntimeImpl(
    {
      path,
      getState: () => core,
      subscribe: (callback) => core.subscribe(callback),
      outerSubscribe: (callback) => core.subscribe(callback),
    },
    {
      path,
      getState: () => threadListItem,
      subscribe: () => () => {},
    },
  );
  configureRuntime?.(runtime);
  const captured: { current: AssistantClient | null } = { current: null };
  const App = () => (
    <AuiProvider
      config={AuiConfig({
        thread: ThreadClient({
          runtime,
          ...(item && { threadListItem: item }),
        }),
      })}
      ref={(client: AssistantClient | null) => {
        captured.current = client;
      }}
    >
      {null}
    </AuiProvider>
  );
  let unmount!: () => void;
  act(() => {
    ({ unmount } = render(<App />));
  });
  if (!captured.current) throw new Error("Expected the client to mount.");
  return { runtime, client: captured.current, unmount };
};

const assistantReply = (
  text: string,
  status: ThreadMessage["status"],
): ThreadMessage =>
  ({
    id: "a1",
    role: "assistant",
    content: [{ type: "text", text }],
    status,
    createdAt: new Date(0),
    metadata: {
      unstable_state: null,
      unstable_annotations: [],
      unstable_data: [],
      steps: [],
      custom: {},
    },
  }) as ThreadMessage;

const runError = (code: string): ThreadMessage["status"] => ({
  type: "incomplete",
  reason: "error",
  error: { code, message: code },
});

describe("ThreadClient run state", () => {
  afterEach(() => {
    cleanup();
  });

  const mount = (store: ExternalStoreAdapter<ThreadMessage>) => {
    const core = new ExternalStoreThreadRuntimeCore(
      { getModelContext: () => ({}) },
      store,
    );
    const { client } = renderThreadClient(core);
    return { core, client };
  };

  it("does not show the empty state while the thread is mounting", () => {
    const { client } = renderThreadClient(EMPTY_THREAD_CORE);
    expect(client.thread.getState()).toMatchObject({
      isLoading: true,
      isEmpty: false,
    });
  });

  it("reads in-progress while this tab runs the reply, and nothing once it settles", () => {
    const store: ExternalStoreAdapter<ThreadMessage> = {
      messages: [userMessage],
      isRunning: true,
      onNew: async () => {},
    };
    const { core, client } = mount(store);
    expect(client.thread.getState()).toMatchObject({
      isRunning: true,
      runState: "in-progress",
    });

    act(() => {
      core.__internal_setAdapter({
        ...store,
        isRunning: false,
        messages: [
          userMessage,
          assistantReply("hi", { type: "complete", reason: "stop" }),
        ],
      });
    });
    expect(client.thread.getState().isRunning).toBe(false);
    expect(client.thread.getState().runState).toBeUndefined();
  });

  it("reads the state a history adapter reports for an unanswered user message, until a reply follows", () => {
    const store: ExternalStoreAdapter<ThreadMessage> = {
      messages: [userMessage],
      onNew: async () => {},
    };
    const { core, client } = mount(store);
    expect(client.thread.getState().runState).toBeUndefined();

    act(() => core.__internal_setReplyRunState("in-progress"));
    expect(client.thread.getState()).toMatchObject({
      isRunning: false,
      runState: "in-progress",
    });
    act(() => core.__internal_setReplyRunState("interrupted"));
    expect(client.thread.getState().runState).toBe("interrupted");

    act(() => {
      core.__internal_setAdapter({
        ...store,
        messages: [
          userMessage,
          assistantReply("hi", { type: "complete", reason: "stop" }),
        ],
      });
    });
    expect(client.thread.getState().runState).toBeUndefined();
  });

  it.each([
    [
      "in progress",
      runError("run_in_progress"),
      "x",
      "in-progress",
      "in-progress",
    ],
    ["stale and empty", runError("run_stale"), "", "interrupted", "stale"],
    [
      "stale with content",
      runError("run_stale"),
      "partial",
      undefined,
      undefined,
    ],
  ] as const)(
    "reads a stored reply whose run another tab drove (%s) on the thread, and keeps the deprecated message alias",
    (_label, status, text, threadRunState, messageRunState) => {
      const { client } = mount({
        messages: [userMessage, assistantReply(text, status)],
        onNew: async () => {},
      });
      expect(client.thread.getState().runState).toBe(threadRunState);
      expect(client.thread.message({ index: 1 }).getState().runState).toBe(
        messageRunState,
      );
    },
  );
});

describe("ThreadClient", () => {
  afterEach(() => {
    cleanup();
  });

  it("does not mark the runtime's last message as last while a sent message follows it", async () => {
    const upload = Promise.withResolvers<void>();
    const onNew = vi.fn();
    const store: ExternalStoreAdapter<ThreadMessage> = {
      messages: [userMessage],
      onNew,
      adapters: {
        attachments: {
          accept: "*",
          add: async ({ file }) => ({
            id: "f",
            type: "file",
            name: file.name,
            contentType: file.type,
            file,
            status: { type: "requires-action", reason: "composer-send" },
          }),
          remove: async () => {},
          send: async (attachment) => {
            await upload.promise;
            return {
              ...attachment,
              status: { type: "complete" },
              content: [],
            };
          },
        },
      },
    };
    const core = new ExternalStoreThreadRuntimeCore(
      { getModelContext: () => ({}) },
      store,
    );
    const { runtime, client } = renderThreadClient(core);
    const rows = () =>
      client.thread
        .getState()
        .messages.map(({ id, isLast }) => ({ id, isLast }));

    await act(async () => {
      await runtime.composer.addAttachment(
        new File(["content"], "f.txt", { type: "text/plain" }),
      );
      runtime.composer.setText("hello");
    });
    await act(async () => {
      runtime.composer.send();
    });

    expect(rows().map(({ isLast }) => isLast)).toEqual([false, true]);

    await act(async () => {
      upload.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onNew).toHaveBeenCalledTimes(1);
    expect(rows().map(({ isLast }) => isLast)).toEqual([false, true]);

    act(() => {
      core.__internal_setAdapter({
        ...store,
        messages: [userMessage, { ...userMessage, id: "u2" }],
      });
    });
    expect(rows()).toEqual([
      { id: "u1", isLast: false },
      { id: "u2", isLast: true },
    ]);
  });

  it("renders a run cancelled before its placeholder reached the client", async () => {
    const adapter = (
      overrides: Partial<ExternalStoreAdapter<ThreadMessage>>,
    ): ExternalStoreAdapter<ThreadMessage> => ({
      messages: [],
      onNew: vi.fn(),
      onCancel: vi.fn(),
      ...overrides,
    });
    const core = new ExternalStoreThreadRuntimeCore(
      { getModelContext: () => ({}) },
      adapter({}),
    );
    const { runtime, client } = renderThreadClient(core);

    act(() => {
      core.__internal_setAdapter(
        adapter({ messages: [userMessage], isRunning: true }),
      );
      expect(core.messages).toHaveLength(2);
      runtime.cancelRun();
    });

    expect(client.thread.getState().messages.map(({ id }) => id)).toEqual([
      "u1",
    ]);

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(client.thread.getState().messages.map(({ id }) => id)).toEqual([
      "u1",
    ]);
  });

  it.each([
    { source: "runtime", bound: false, expected: "thread-1" },
    { source: "live list item", bound: true, expected: "next" },
  ])("attributes a send to the $source", async ({ bound, expected }) => {
    const core = new ExternalStoreThreadRuntimeCore(
      { getModelContext: () => ({}) },
      { messages: [], onNew: vi.fn() },
    );
    let id = "first";
    const item = {
      path,
      getState: () => ({ ...threadListItem, id }),
      subscribe: () => () => {},
    };
    const { client, unmount } = renderThreadClient(
      core,
      undefined,
      bound ? item : undefined,
    );
    const listener = vi.fn();
    const unsubscribe = client.on(
      { scope: "*", event: "composer.send" },
      listener,
    );
    id = "next";
    await act(async () => client.thread.append("hello"));
    expect(listener).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        threadId: expected,
      }),
    );
    unsubscribe();
    unmount();
  });

  it("refreshes message event identity when only the supplied item changes", async () => {
    const core = new ExternalStoreThreadRuntimeCore(
      { getModelContext: () => ({}) },
      { messages: [userMessage], onNew: vi.fn() },
    );
    const item = new WritableSubscribable(threadListItem);
    const { client, unmount } = renderThreadClient(core, undefined, {
      path,
      subscribe: item.subscribe,
      getState: item.getState,
    });
    const listener = vi.fn();
    const unsubscribe = client.on(
      { scope: "*", event: "message.copied" },
      listener,
    );
    try {
      await act(async () => item.setState({ ...threadListItem, id: "next" }));
      await act(async () =>
        client.thread.message({ index: 0 }).setIsCopied(true),
      );
      expect(listener).toHaveBeenCalledExactlyOnceWith({
        threadId: "next",
        messageId: "u1",
      });
    } finally {
      unsubscribe();
      unmount();
    }
  });

  it("attempts every event cleanup when one unsubscribe throws", () => {
    const core = new ExternalStoreThreadRuntimeCore(
      { getModelContext: () => ({}) },
      {
        messages: [],
        onNew: vi.fn(),
        onCancel: vi.fn(),
      },
    );
    const cleanupError = new Error("cleanup failed");
    const cleanupOrder: number[] = [];
    let subscriptionCount = 0;
    const { unmount } = renderThreadClient(core, (runtime) => {
      vi.spyOn(runtime, "unstable_on").mockImplementation((() => {
        const index = subscriptionCount++;
        return () => {
          cleanupOrder.push(index);
          if (index === 0) throw cleanupError;
        };
      }) as never);
    });

    expect(() => unmount()).toThrow(cleanupError);
    expect(subscriptionCount).toBeGreaterThan(1);
    expect(cleanupOrder).toEqual(
      Array.from({ length: subscriptionCount }, (_, index) => index),
    );
  });

  it("attempts every composer event cleanup when one unsubscribe throws", () => {
    const core = new ExternalStoreThreadRuntimeCore(
      { getModelContext: () => ({}) },
      {
        messages: [],
        onNew: vi.fn(),
        onCancel: vi.fn(),
      },
    );
    const cleanupError = new Error("cleanup failed");
    const cleanupOrder: number[] = [];
    let subscriptionCount = 0;
    const { unmount } = renderThreadClient(core, (runtime) => {
      vi.spyOn(runtime.composer, "unstable_on").mockImplementation((() => {
        const index = subscriptionCount++;
        return () => {
          cleanupOrder.push(index);
          if (index === 0) throw cleanupError;
        };
      }) as never);
    });

    expect(() => unmount()).toThrow(cleanupError);
    expect(subscriptionCount).toBeGreaterThan(1);
    expect(cleanupOrder).toEqual(
      Array.from({ length: subscriptionCount }, (_, index) => index),
    );
  });
});
