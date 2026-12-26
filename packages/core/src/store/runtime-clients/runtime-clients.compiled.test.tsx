// @vitest-environment jsdom

import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { act, cleanup, render } from "@testing-library/react";
import { flushTapSync } from "@assistant-ui/tap";
import {
  AuiConfig,
  AuiProvider,
  type AssistantClient,
} from "@assistant-ui/store";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssistantRuntimeImpl } from "../../runtime/api/assistant-runtime";
import type {
  AttachmentRuntime,
  AttachmentState,
} from "../../runtime/api/attachment-runtime";
import type {
  MessagePartRuntime,
  MessagePartState,
} from "../../runtime/api/message-part-runtime";
import type { ThreadListItemRuntime } from "../../runtime/api/thread-list-item-runtime";
import { createMessageQueue } from "../../runtime/queue/message-queue";
import type { ThreadMessageLike } from "../../runtime/utils/thread-message-like";
import type { ExternalStoreAdapter } from "../../runtimes/external-store/external-store-adapter";
import { ExternalStoreRuntimeCore } from "../../runtimes/external-store/external-store-runtime-core";
import { AttachmentRuntimeClient } from "./attachment-runtime-client";
import { ComposerClient } from "./composer-runtime-client";
import { MessagePartClient } from "./message-part-runtime-client";
import { MessageClient } from "./message-runtime-client";
import { ThreadListItemClient } from "./thread-list-item-runtime-client";

setFlagsFromString("--expose-gc");
const gc = runInNewContext("gc") as () => void;

const collectUntilCleared = async (ref: WeakRef<object>) => {
  for (let round = 0; round < 10; round++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    gc();
    if (ref.deref() === undefined) return;
  }
};

const mountConfig = (config: ReturnType<typeof AuiConfig>) => {
  const captured: { current: AssistantClient | null } = { current: null };
  const App = () => (
    <AuiProvider
      config={config}
      ref={(client: AssistantClient | null) => {
        captured.current = client;
      }}
    >
      {null}
    </AuiProvider>
  );

  act(() => {
    render(<App />);
  });
  if (!captured.current) throw new Error("Expected the client to mount.");
  return captured.current;
};

describe("compiled runtime clients", () => {
  afterEach(() => {
    cleanup();
  });

  it("MessagePartClient releases the first render's state after a subsequent update", async () => {
    const makeState = (result: string): MessagePartState => ({
      type: "tool-call",
      toolCallId: "call-1",
      toolName: "weather",
      args: {},
      argsText: "{}",
      result,
      status: { type: "complete" },
    });

    const mount = () => {
      const listeners = new Set<() => void>();
      let currentState = makeState("first");
      const firstRef = new WeakRef(currentState);
      const addToolResult = vi.fn();
      const runtime: MessagePartRuntime = {
        path: {
          ref: "threads.main.messages[0].content[0]",
          threadSelector: { type: "main" },
          messageSelector: { type: "index", index: 0 },
          messagePartSelector: { type: "index", index: 0 },
        },
        getState: () => currentState,
        subscribe: (cb) => {
          listeners.add(cb);
          return () => listeners.delete(cb);
        },
        addToolResult,
        resumeToolCall: () => {},
        respondToToolApproval: async () => {},
      };
      const client = mountConfig(
        AuiConfig({ part: MessagePartClient({ runtime }) }),
      );
      const setState = (next: MessagePartState) => {
        act(() => {
          flushTapSync(() => {
            currentState = next;
            for (const listener of listeners) listener();
          });
        });
      };
      return { client, firstRef, addToolResult, setState };
    };

    const { client, firstRef, addToolResult, setState } = mount();
    expect(client.part().getState()).toMatchObject({ result: "first" });

    const nextState = makeState("second");
    setState(nextState);
    expect(client.part().getState()).toBe(nextState);

    client.part().addToolResult({ result: "ok" });
    expect(addToolResult).toHaveBeenCalledWith({ result: "ok" });

    await collectUntilCleared(firstRef);
    expect(firstRef.deref()).toBeUndefined();
  });

  it("AttachmentRuntimeClient releases the first render's state after a subsequent update", async () => {
    const makeState = (name: string): AttachmentState => ({
      id: "att-1",
      type: "file",
      name,
      contentType: "text/plain",
      status: { type: "complete" },
      content: [],
      source: "message",
    });

    const mount = () => {
      const listeners = new Set<() => void>();
      let currentState = makeState("first.txt");
      const firstRef = new WeakRef(currentState);
      const runtime = {
        getState: () => currentState,
        subscribe: (cb: () => void) => {
          listeners.add(cb);
          return () => listeners.delete(cb);
        },
        remove: async () => {},
      } as unknown as AttachmentRuntime;
      const client = mountConfig(
        AuiConfig({ attachment: AttachmentRuntimeClient({ runtime }) }),
      );
      const setState = (next: AttachmentState) => {
        act(() => {
          flushTapSync(() => {
            currentState = next;
            for (const listener of listeners) listener();
          });
        });
      };
      return { client, firstRef, setState };
    };

    const { client, firstRef, setState } = mount();
    expect(client.attachment().getState()).toMatchObject({ name: "first.txt" });

    const nextState = makeState("second.txt");
    setState(nextState);
    expect(client.attachment().getState()).toBe(nextState);

    await collectUntilCleared(firstRef);
    expect(firstRef.deref()).toBeUndefined();
  });

  it("ThreadListItemClient releases the first render's state after a subsequent update", async () => {
    type ThreadListItemState = ReturnType<ThreadListItemRuntime["getState"]>;
    const makeState = (title: string): ThreadListItemState => ({
      id: "thread-1",
      remoteId: undefined,
      externalId: undefined,
      title,
      status: "regular",
      isMain: false,
      isRunning: false,
      isMounted: false,
    });

    const mount = () => {
      const listeners = new Set<() => void>();
      let currentState = makeState("first");
      const firstRef = new WeakRef(currentState);
      const runtime = {
        getState: () => currentState,
        subscribe: (cb: () => void) => {
          listeners.add(cb);
          return () => listeners.delete(cb);
        },
        switchTo: async () => {},
        rename: async () => {},
        updateCustom: async () => {},
        archive: async () => {},
        unarchive: async () => {},
        delete: async () => {},
        generateTitle: async () => {},
        initialize: async () => ({ remoteId: "r", externalId: undefined }),
        unmount: () => {},
      } as unknown as ThreadListItemRuntime;
      const client = mountConfig(
        AuiConfig({ threadListItem: ThreadListItemClient({ runtime }) }),
      );
      const setState = (next: ThreadListItemState) => {
        act(() => {
          flushTapSync(() => {
            currentState = next;
            for (const listener of listeners) listener();
          });
        });
      };
      return { client, firstRef, setState };
    };

    const { client, firstRef, setState } = mount();
    expect(client.threadListItem().getState()).toMatchObject({
      title: "first",
    });

    const nextState = makeState("second");
    setState(nextState);
    expect(client.threadListItem().getState()).toBe(nextState);

    await collectUntilCleared(firstRef);
    expect(firstRef.deref()).toBeUndefined();
  });

  it("MessageClient releases the first render's state after a subsequent update", async () => {
    const makeAdapter = (
      text: string,
    ): ExternalStoreAdapter<ThreadMessageLike> => ({
      messages: [
        {
          id: "m1",
          role: "assistant",
          content: [{ type: "text", text }],
        },
      ],
      convertMessage: (m) => m,
      onNew: async () => {},
    });

    const mount = () => {
      const core = new ExternalStoreRuntimeCore(makeAdapter("first"));
      const runtime = new AssistantRuntimeImpl(core);
      const client = mountConfig(
        AuiConfig({
          message: MessageClient({
            runtime: runtime.thread.getMessageByIndex(0),
            threadId: "thread-1",
            threadIdRef: { current: "thread-1" },
          }),
        }),
      );
      const firstRef = new WeakRef(client.message().getState());
      const update = (text: string) => {
        act(() => {
          flushTapSync(() => core.setAdapter(makeAdapter(text)));
        });
      };
      return { client, firstRef, update };
    };

    const { client, firstRef, update } = mount();
    expect(client.message().getState().content).toEqual([
      { type: "text", text: "first" },
    ]);

    update("second");
    expect(client.message().getState().content).toEqual([
      { type: "text", text: "second" },
    ]);

    await collectUntilCleared(firstRef);
    expect(firstRef.deref()).toBeUndefined();
  });

  it("ComposerClient releases a removed item that was queued at mount", async () => {
    const queue = createMessageQueue({ run: () => {} });
    queue.hold();
    const enqueue = (text: string) =>
      queue.adapter.enqueue({
        parentId: null,
        sourceId: null,
        role: "user",
        content: [{ type: "text", text }],
        attachments: [],
        createdAt: new Date(0),
        metadata: { custom: {} },
        runConfig: {},
      });
    enqueue("first");

    const store = {
      messages: [],
      onNew: async () => {},
      queue: queue.adapter,
    };
    const core = new ExternalStoreRuntimeCore(store);
    const runtime = new AssistantRuntimeImpl(core);
    const unsubscribe = queue.subscribe(() => core.setAdapter({ ...store }));
    try {
      const client = mountConfig(
        AuiConfig({
          composer: ComposerClient({
            runtime: runtime.thread.composer,
            threadIdRef: { current: "thread-1" },
          }),
        }),
      );
      const first = new WeakRef(client.composer().getState().queue[0]!);
      act(() => {
        flushTapSync(() => {
          client.composer().queueItem({ index: 0 }).remove();
          enqueue("second");
        });
      });
      const next = queue.adapter.items[0]!;
      expect(next.prompt).toBe("second");
      expect(client.composer().getState().queue).toEqual([next]);
      expect(client.composer().queueItem({ id: next.id }).getState()).toBe(
        next,
      );
      expect(client.composer().queueItem({ index: 0 }).getState()).toBe(next);
      await collectUntilCleared(first);
      expect(first.deref()).toBeUndefined();
    } finally {
      unsubscribe();
    }
  });

  it("ComposerClient releases a removed sibling queued before mount", async () => {
    const queue = createMessageQueue({ run: () => {} });
    queue.hold();
    const enqueue = (text: string) =>
      queue.adapter.enqueue({
        parentId: null,
        sourceId: null,
        role: "user",
        content: [{ type: "text", text }],
        attachments: [],
        createdAt: new Date(0),
        metadata: { custom: {} },
        runConfig: {},
      });
    enqueue("first");
    enqueue("second");

    const store = {
      messages: [],
      onNew: async () => {},
      queue: queue.adapter,
    };
    const core = new ExternalStoreRuntimeCore(store);
    const runtime = new AssistantRuntimeImpl(core);
    const unsubscribe = queue.subscribe(() => core.setAdapter({ ...store }));
    try {
      const client = mountConfig(
        AuiConfig({
          composer: ComposerClient({
            runtime: runtime.thread.composer,
            threadIdRef: { current: "thread-1" },
          }),
        }),
      );
      const first = new WeakRef(client.composer().getState().queue[0]!);
      const second = client.composer().getState().queue[1]!;
      act(() => {
        flushTapSync(() => {
          client.composer().queueItem({ index: 0 }).remove();
        });
      });
      expect(client.composer().getState().queue).toEqual([second]);
      await collectUntilCleared(first);
      expect(first.deref()).toBeUndefined();
    } finally {
      unsubscribe();
    }
  });
});
