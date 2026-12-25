import { describe, expect, it, vi } from "vitest";
import {
  type ThreadRuntimeCoreBinding,
  ThreadRuntimeImpl,
} from "../runtime/api/thread-runtime";
import { ThreadListRuntimeImpl } from "../runtime/api/thread-list-runtime";
import type {
  ThreadListItemCoreState,
  ThreadListRuntimeCore,
} from "../runtime/interfaces/thread-list-runtime-core";
import type { ThreadRuntimeCore } from "../runtime/interfaces/thread-runtime-core";
import { EMPTY_THREAD_CORE } from "../runtimes/remote-thread-list/empty-thread-core";
import { ExternalStoreRuntimeCore } from "../runtimes/external-store/external-store-runtime-core";
import { ExternalStoreThreadListRuntimeCore } from "../runtimes/external-store/external-store-thread-list-runtime-core";
import type { ExternalStoreThreadRuntimeCore } from "../runtimes/external-store/external-store-thread-runtime-core";
import { LocalThreadListRuntimeCore } from "../runtimes/local/local-thread-list-runtime-core";
import type { LocalThreadRuntimeCore } from "../runtimes/local/local-thread-runtime-core";
import type { ThreadMessage } from "../types/message";

// Exposes the binding getById builds, so a test reads the thread core a handle resolves to.
class BindingCapture {
  readonly binding: ThreadRuntimeCoreBinding;
  constructor(binding: ThreadRuntimeCoreBinding) {
    this.binding = binding;
  }
}
const listRuntime = (core: ThreadListRuntimeCore) =>
  new ThreadListRuntimeImpl(
    core,
    BindingCapture as unknown as typeof ThreadRuntimeImpl,
  );
const handleOf = (list: ThreadListRuntimeImpl, threadId: string) =>
  (list.getById(threadId) as unknown as BindingCapture).binding;

const fakeThreadCore = () =>
  ({ subscribe: () => () => {} }) as unknown as ThreadRuntimeCore;

const item = (id: string): ThreadListItemCoreState => ({
  id,
  remoteId: id,
  externalId: undefined,
  status: "regular",
});

// A thread list whose items and mounted runtimes a test sets directly.
const makeCore = () => {
  const items = new Map([["main", item("main")]]);
  const runtimes = new Map<string, ThreadRuntimeCore>();
  const listeners = new Set<() => void>();
  const core = {
    mainThreadId: "main",
    getMainThreadRuntimeCore: () => runtimes.get("main") ?? EMPTY_THREAD_CORE,
    getThreadRuntimeCore: (id: string) => runtimes.get(id),
    getItemById: (id: string) => items.get(id),
    subscribe: (callback: () => void) => {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
  } as unknown as ThreadListRuntimeCore;
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return { core, items, runtimes, notify };
};

describe("ThreadListRuntime.getById", () => {
  it("throws for a thread the list does not know, naming it", () => {
    const { core } = makeCore();
    const list = listRuntime(core);
    expect(() => list.getById("missing")).toThrow(
      'Thread "missing" not found.',
    );
    expect(() => list.getItemById("missing")).toThrow(
      'Thread "missing" not found.',
    );
  });

  it("resolves a listed thread without a runtime to the empty thread, then to its runtime once it mounts", () => {
    const { core, items, runtimes } = makeCore();
    items.set("t1", item("t1"));
    const handle = handleOf(listRuntime(core), "t1");
    expect(handle.getState()).toBe(EMPTY_THREAD_CORE);

    const mounted = fakeThreadCore();
    runtimes.set("t1", mounted);
    expect(handle.getState()).toBe(mounted);
  });

  it("keeps a resolved runtime once its thread has none or leaves the list", () => {
    const { core, items, runtimes, notify } = makeCore();
    const mounted = fakeThreadCore();
    items.set("t1", item("t1"));
    runtimes.set("t1", mounted);
    const handle = handleOf(listRuntime(core), "t1");
    const unsubscribe = handle.subscribe(() => {});
    expect(handle.getState()).toBe(mounted);

    runtimes.delete("t1");
    notify();
    expect(handle.getState()).toBe(mounted);

    items.delete("t1");
    notify();
    expect(handle.getState()).toBe(mounted);
    unsubscribe();
  });

  it("resolves the main thread of a local runtime and throws for any other thread, naming it", () => {
    const main = fakeThreadCore() as unknown as LocalThreadRuntimeCore;
    const core = new LocalThreadListRuntimeCore(() => main);
    const list = listRuntime(core);
    expect(handleOf(list, core.mainThreadId).getState()).toBe(main);
    expect(core.getItemById("x")).toBeUndefined();
    expect(() => list.getById("x")).toThrow(new Error('Thread "x" not found.'));
    expect(() => list.getItemById("x")).toThrow(
      new Error('Thread "x" not found.'),
    );
  });

  it("resolves the main thread of an external store runtime and the empty thread for its other listed threads", () => {
    const main = fakeThreadCore() as unknown as ExternalStoreThreadRuntimeCore;
    const core = new ExternalStoreThreadListRuntimeCore(
      {
        threadId: "alpha",
        threads: [
          { id: "alpha", status: "regular" },
          { id: "beta", status: "regular" },
        ],
      },
      () => main,
    );
    const list = listRuntime(core);
    expect(handleOf(list, "alpha").getState()).toBe(main);
    expect(handleOf(list, "beta").getState()).toBe(EMPTY_THREAD_CORE);
    expect(() => list.getById("gamma")).toThrow('Thread "gamma" not found.');
  });
});

describe("a tool call retained from a thread list runtime", () => {
  const approvalMessage = (id: string): ThreadMessage => ({
    id: "message",
    role: "assistant",
    content: [
      {
        type: "tool-call",
        toolCallId: "call",
        toolName: "deploy",
        args: {},
        argsText: "{}",
        approval: { id: `approval-${id}` },
      },
    ],
    status: { type: "requires-action", reason: "tool-calls" },
    createdAt: new Date(0),
    metadata: {
      unstable_state: null,
      unstable_annotations: [],
      unstable_data: [],
      steps: [],
      custom: {},
    },
  });

  const mountThreads = () => {
    const { core, items, runtimes, notify } = makeCore();
    const mount = (id: string) => {
      const respond = vi.fn();
      items.set(id, item(id));
      runtimes.set(
        id,
        new ExternalStoreRuntimeCore({
          messages: [approvalMessage(id)],
          onNew: async () => {},
          onRespondToToolApproval: respond,
          onAddToolResult: respond,
          onResumeToolCall: respond,
          unstable_onRecordToolInteraction: respond,
        }).threads.getMainThreadRuntimeCore(),
      );
      return respond;
    };
    const respondA = mount("a");
    const respondB = mount("b");
    Object.assign(core, {
      mainThreadId: "a",
      getMainThreadRuntimeCore: () => runtimes.get(core.mainThreadId),
    });
    const switchTo = (id: string) => {
      Object.assign(core, { mainThreadId: id });
      notify();
    };
    const list = new ThreadListRuntimeImpl(core);
    return { list, items, runtimes, notify, switchTo, respondA, respondB };
  };

  it.each([{ subscribed: true }, { subscribed: false }])(
    "answers on its own thread after the main thread switches (subscribed: $subscribed)",
    async ({ subscribed }) => {
      const { list, switchTo, respondA, respondB } = mountThreads();
      const unsubscribe = subscribed ? list.main.subscribe(() => {}) : () => {};
      const part = list.main.getMessageByIndex(0).getMessagePartByIndex(0);

      switchTo("b");
      expect(list.mainItem.getState()).toMatchObject({ id: "b", isMain: true });
      await part.respondToToolApproval({ approved: true });

      expect(respondA).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ approvalId: "approval-a", approved: true }),
      );
      expect(respondB).not.toHaveBeenCalled();
      unsubscribe();
    },
  );

  it.each(["thread", "list"] as const)(
    "routes retained interactions to the original thread during the first %s notification",
    async (source) => {
      const { list, switchTo, respondA, respondB } = mountThreads();
      const part = list.main.getMessageByIndex(0).getMessagePartByIndex(0);
      let approval: Promise<void> | undefined;
      const stop = (source === "list" ? list : list.main).subscribe(() => {
        if (approval) return;
        approval = part.respondToToolApproval({ approved: true });
        part.addToolResult("done");
        part.resumeToolCall("continue");
      });
      const stopThread = list.main.subscribe(() => {});

      switchTo("b");
      stopThread();
      stop();
      await approval;

      expect(respondB).not.toHaveBeenCalled();
      expect(respondA).toHaveBeenCalledWith(
        expect.objectContaining({ approvalId: "approval-a", approved: true }),
      );
      expect(respondA).toHaveBeenCalledWith(
        expect.objectContaining({ toolCallId: "call", result: "done" }),
      );
      expect(respondA).toHaveBeenCalledWith(
        expect.objectContaining({ toolCallId: "call", payload: "continue" }),
      );
      expect(respondA).toHaveBeenCalledWith(
        expect.objectContaining({
          interaction: expect.objectContaining({ type: "human-response" }),
        }),
      );
    },
  );

  it("answers through a handle whose thread left the list", async () => {
    const { list, items, runtimes, notify, switchTo, respondA, respondB } =
      mountThreads();
    const handle = list.getById("a");
    const part = handle.getMessageByIndex(0).getMessagePartByIndex(0);

    switchTo("b");
    runtimes.delete("a");
    items.delete("a");
    notify();
    expect(handle.getState().messages).toHaveLength(1);
    await part.respondToToolApproval({ approved: false });

    expect(respondA).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ approvalId: "approval-a", approved: false }),
    );
    expect(respondB).not.toHaveBeenCalled();
  });

  it("uses a replacement runtime in the first list callback without announcing an item change", async () => {
    const { list, runtimes, notify, respondA } = mountThreads();
    const part = list.main.getMessageByIndex(0).getMessagePartByIndex(0);
    const itemChanged = vi.fn();
    let response: Promise<void> | undefined;
    const stopList = list.subscribe(() => {
      response = part.respondToToolApproval({ approved: true });
    });
    const stop = list.mainItem.subscribe(itemChanged);
    const replacement = vi.fn();
    runtimes.set(
      "a",
      new ExternalStoreRuntimeCore({
        messages: [approvalMessage("replacement")],
        onNew: async () => {},
        onRespondToToolApproval: replacement,
      }).threads.getMainThreadRuntimeCore(),
    );
    notify();
    await response;
    stop();
    stopList();

    expect(replacement).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ approvalId: "approval-replacement" }),
    );
    expect(respondA).not.toHaveBeenCalled();
    expect(itemChanged).not.toHaveBeenCalled();
  });
});

describe("ThreadListItemRuntime.unmount", () => {
  it.each(["unmount", "detach"] as const)(
    "%s() asks the thread list to detach the item's thread",
    (method) => {
      const { core, items } = makeCore();
      items.set("t1", item("t1"));
      const detach = vi.fn(async () => {});
      Object.assign(core, { detach });

      listRuntime(core).getItemById("t1")[method]();

      expect(detach).toHaveBeenCalledExactlyOnceWith("t1");
    },
  );

  it("does nothing on an external store runtime, whose main thread stays mounted", async () => {
    const main = fakeThreadCore() as unknown as ExternalStoreThreadRuntimeCore;
    const core = new ExternalStoreThreadListRuntimeCore(
      { threadId: "alpha", threads: [{ id: "alpha", status: "regular" }] },
      () => main,
    );
    const itemRuntime = listRuntime(core).getItemById("alpha");

    expect(() => itemRuntime.unmount()).not.toThrow();
    await Promise.resolve();
    expect(itemRuntime.getState().isMounted).toBe(true);
    expect(core.getMainThreadRuntimeCore()).toBe(main);
  });
});

describe("ThreadListItemRuntime state isMounted", () => {
  const isMounted = (core: ThreadListRuntimeCore, threadId: string) =>
    listRuntime(core).getItemById(threadId).getState().isMounted;

  it("is false for a listed thread without a runtime, true once it mounts, and false again once it has none", () => {
    const { core, items, runtimes, notify } = makeCore();
    items.set("t1", item("t1"));
    const itemRuntime = listRuntime(core).getItemById("t1");
    const states: boolean[] = [];
    const unsubscribe = itemRuntime.subscribe(() =>
      states.push(itemRuntime.getState().isMounted),
    );
    expect(itemRuntime.getState().isMounted).toBe(false);

    runtimes.set("t1", fakeThreadCore());
    notify();
    runtimes.delete("t1");
    notify();
    expect(states).toEqual([true, false]);
    unsubscribe();
  });

  it("is true for the main thread of a local runtime", () => {
    const main = fakeThreadCore() as unknown as LocalThreadRuntimeCore;
    const core = new LocalThreadListRuntimeCore(() => main);
    expect(isMounted(core, core.mainThreadId)).toBe(true);
  });

  it("is true for the main thread of an external store runtime and false for its other listed threads", () => {
    const main = fakeThreadCore() as unknown as ExternalStoreThreadRuntimeCore;
    const core = new ExternalStoreThreadListRuntimeCore(
      {
        threadId: "alpha",
        threads: [
          { id: "alpha", status: "regular" },
          { id: "beta", status: "regular" },
        ],
      },
      () => main,
    );
    expect(isMounted(core, "alpha")).toBe(true);
    expect(isMounted(core, "beta")).toBe(false);
  });
});
