import { useEffect, useState, useSyncExternalStore } from "react";
import { useResource } from "@assistant-ui/tap";
import { describe, expect, it, vi } from "vitest";
import { flushTapSync, resource, withKey } from "@assistant-ui/tap";
import { AuiConfig, createAssistantClient } from "@assistant-ui/store/client";
import { useAssistantEmit } from "@assistant-ui/store/client";
import type { ThreadHistoryAdapter } from "../../adapters/thread-history";
import type { RemoteThreadListAdapter } from "../../runtimes/remote-thread-list/types";
import { useRuntimeAdapters } from "../runtimes/RuntimeAdapterProvider";
import { RemoteThreadList } from "./RemoteThreadList";

const stubComposer = { getState: () => ({}) };
const stubSuggestions = { getState: () => ({ suggestions: [] }) };

type Tracker = {
  mounts: string[];
  alive: Set<string>;
  running: Set<string>;
  messagesOf?: (id: string) => readonly { status?: { type: string } }[];
};

const useTrackedThread = (props: { threadId: string; tracker: Tracker }) => {
  useState(() => {
    props.tracker.mounts.push(props.threadId);
    return true;
  });
  useEffect(() => {
    const { tracker, threadId } = props;
    tracker.alive.add(threadId);
    return () => {
      tracker.alive.delete(threadId);
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- lifecycle probe tracks the mounted identity
  }, []);
  return {
    getState: () => ({
      isRunning: props.tracker.running.has(props.threadId),
      messages: props.tracker.messagesOf?.(props.threadId) ?? [],
    }),
    composer: () => stubComposer,
    suggestions: () => stubSuggestions,
  };
};
const TrackedThread = resource(useTrackedThread);

const useHistoryLoadingThread = (props: {
  threadId: string;
  tracker: Tracker;
  loads: string[];
}) => {
  const adapters = useRuntimeAdapters();
  useState(() => {
    if (adapters?.history) {
      props.loads.push(props.threadId);
      void adapters.history.load();
    }
    return true;
  });
  return useTrackedThread(props);
};
const HistoryLoadingThread = resource(useHistoryLoadingThread);

const makeAdapter = (
  overrides: Partial<RemoteThreadListAdapter> = {},
): RemoteThreadListAdapter => ({
  list: vi.fn(async () => ({ threads: [] })),
  initialize: vi.fn(async (threadId: string) => ({
    remoteId: `remote-${threadId}`,
    externalId: undefined,
  })),
  rename: vi.fn(async () => {}),
  archive: vi.fn(async () => {}),
  unarchive: vi.fn(async () => {}),
  delete: vi.fn(async () => {}),
  generateTitle: vi.fn(
    async () =>
      new ReadableStream({
        start(controller) {
          controller.close();
        },
      }) as never,
  ),
  fetch: vi.fn(async (id: string) => ({
    status: "regular" as const,
    remoteId: id,
    externalId: undefined,
    title: id,
  })),
  ...overrides,
});

const mountThreadList = (
  adapter: RemoteThreadListAdapter,
  tracker: Tracker,
  backgroundThreads = true,
) => {
  const handle = createAssistantClient(
    AuiConfig({
      threads: RemoteThreadList({
        adapter,
        backgroundThreads,
        thread: (id) =>
          withKey(id, TrackedThread({ threadId: id, tracker }) as never),
      }),
    }),
  );
  handle.subscribe(() => {});
  return handle;
};

const createTracker = (): Tracker => ({
  mounts: [],
  alive: new Set(),
  running: new Set(),
});

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
};

describe("RemoteThreadList backgroundThreads", () => {
  it.each([false, true])(
    "gates run-end titles on backgroundThreads=%s even without an assistant message",
    async (backgroundThreads) => {
      let isRunning = false;
      const listeners = new Set<() => void>();
      const messages = [
        { role: "user", content: [{ type: "text", text: "hello" }] },
      ];
      const useRunningThread = () => {
        const running = useSyncExternalStore(
          (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
          () => isRunning,
        );
        return {
          getState: () => ({ isRunning: running, messages }),
          composer: () => stubComposer,
          suggestions: () => stubSuggestions,
        };
      };
      const RunningThread = resource(useRunningThread);
      const adapter = makeAdapter();
      const handle = createAssistantClient(
        AuiConfig({
          threads: RemoteThreadList({
            adapter,
            backgroundThreads,
            thread: () => RunningThread() as never,
          }),
        }),
      );
      handle.subscribe(() => {});
      try {
        const aui = handle.getClient();
        await aui.threads.getLoadThreadsPromise();
        await aui.threads.item("main").initialize();
        if (backgroundThreads)
          await vi.waitFor(() =>
            expect(adapter.generateTitle).toHaveBeenCalledTimes(1),
          );
        for (const running of [true, false, true, false]) {
          flushTapSync(() => {
            isRunning = running;
            for (const listener of listeners) listener();
          });
          await vi.waitFor(() =>
            expect(aui.thread.getState().isRunning).toBe(running),
          );
        }
        await vi.waitFor(() =>
          expect(adapter.generateTitle).toHaveBeenCalledTimes(
            backgroundThreads ? 2 : 0,
          ),
        );
        if (backgroundThreads)
          expect(adapter.generateTitle).toHaveBeenLastCalledWith(
            aui.threads.item("main").getState().remoteId,
            messages,
          );
      } finally {
        handle.destroy();
      }
    },
  );

  it("keeps background emissions global while filtering thread scope to main", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "t1", title: "One" }],
      })),
    });
    const emitters = new Map<string, () => void>();
    const useEmittingThread = ({ threadId }: { threadId: string }) => {
      const emit = useAssistantEmit();
      emitters.set(threadId, () =>
        emit("composer.send", { threadId, chars: 1, attachments: 0 }),
      );
      return {
        getState: () => ({ isRunning: false, messages: [] }),
        composer: () => stubComposer,
        suggestions: () => stubSuggestions,
      };
    };
    const EmittingThread = resource(useEmittingThread);
    const handle = createAssistantClient(
      AuiConfig({
        threads: RemoteThreadList({
          adapter,
          backgroundThreads: true,
          thread: (id) =>
            withKey(id, EmittingThread({ threadId: id }) as never),
        }),
      }),
    );
    handle.subscribe(() => {});
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    const previousId = aui.threads.getState().mainThreadId;
    const scoped = vi.fn();
    const global = vi.fn();
    aui.on({ scope: "thread", event: "composer.send" }, scoped);
    aui.on({ scope: "*", event: "composer.send" }, global);

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    emitters.get("t1")!();
    emitters.get(previousId)!();
    await new Promise((resolve) => setTimeout(resolve));

    expect(scoped).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ threadId: "t1" }),
    );
    expect(global).toHaveBeenCalledTimes(2);
    expect(global).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: previousId }),
    );
    handle.destroy();
  });

  it("keeps the running initialized body when its listed duplicate is selected", async () => {
    const list = deferred<{
      threads: [
        {
          status: "regular";
          remoteId: string;
          externalId: string;
          title: string;
        },
      ];
    }>();
    const initialize = deferred<{
      remoteId: string;
      externalId: undefined;
    }>();
    const adapter = makeAdapter({
      list: vi.fn(() => list.promise),
      initialize: vi.fn(() => initialize.promise),
    });
    const tracker = createTracker();
    const handle = mountThreadList(adapter, tracker);
    const aui = handle.getClient();
    const loadPromise = aui.threads.getLoadThreadsPromise();
    const localId = aui.threads.getState().mainThreadId;
    tracker.running.add(localId);
    const initializePromise = aui.threads.item("main").initialize();

    list.resolve({
      threads: [
        {
          status: "regular",
          remoteId: "remote-1",
          externalId: "remote-1",
          title: "Listed thread",
        },
      ],
    });
    await loadPromise;
    flushTapSync(() => aui.threads.switchToThread("remote-1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("remote-1");
      expect(tracker.alive.has("remote-1")).toBe(true);
    });
    const localMountCount = tracker.mounts.filter(
      (id) => id === localId,
    ).length;

    initialize.resolve({ remoteId: "remote-1", externalId: undefined });
    await initializePromise;
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(localId);
      expect(aui.threads.getState().threadIds).toEqual([localId]);
      expect(tracker.alive.has(localId)).toBe(true);
      expect(tracker.alive.has("remote-1")).toBe(false);
    });

    expect(aui.threads.item({ id: "remote-1" }).getState().id).toBe(localId);
    expect(aui.threads.item("main").getState().id).toBe(localId);
    expect(aui.threads.item("main").getState().externalId).toBe("remote-1");
    expect(aui.threads.item("main").getState().title).toBe("Listed thread");
    expect(aui.threads.item("main").getState().isRunning).toBe(true);
    expect(tracker.mounts.filter((id) => id === localId)).toHaveLength(
      localMountCount,
    );
    handle.destroy();
  });

  it("keeps the mounted listed body when an unmounted initialization completes", async () => {
    const list = deferred<{
      threads: [
        {
          status: "regular";
          remoteId: string;
          externalId: string;
          title: string;
        },
      ];
    }>();
    const initialize = deferred<{
      remoteId: string;
      externalId: undefined;
    }>();
    const adapter = makeAdapter({
      list: vi.fn(() => list.promise),
      initialize: vi.fn(() => initialize.promise),
    });
    const tracker = createTracker();
    const handle = mountThreadList(adapter, tracker, false);
    const aui = handle.getClient();
    const loadPromise = aui.threads.getLoadThreadsPromise();
    const localId = aui.threads.getState().mainThreadId;
    const initializePromise = aui.threads.item("main").initialize();

    list.resolve({
      threads: [
        {
          status: "regular",
          remoteId: "remote-1",
          externalId: "external-1",
          title: "Listed thread",
        },
      ],
    });
    await loadPromise;
    flushTapSync(() => aui.threads.switchToThread("remote-1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("remote-1");
      expect(tracker.alive.has(localId)).toBe(false);
      expect(tracker.alive.has("remote-1")).toBe(true);
    });
    const listedMountCount = tracker.mounts.filter(
      (id) => id === "remote-1",
    ).length;

    initialize.resolve({ remoteId: "remote-1", externalId: undefined });
    await initializePromise;
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("remote-1");
      expect(aui.threads.getState().threadIds).toEqual(["remote-1"]);
      expect(tracker.alive.has("remote-1")).toBe(true);
    });

    expect(aui.threads.item("main").getState()).toMatchObject({
      id: "remote-1",
      externalId: "external-1",
      title: "Listed thread",
    });
    expect(tracker.mounts.filter((id) => id === "remote-1")).toHaveLength(
      listedMountCount,
    );
    handle.destroy();
  });

  it.each([false, true])(
    "reports a listed thread as mounted only while its body is mounted (backgroundThreads=%s)",
    async (backgroundThreads) => {
      const adapter = makeAdapter({
        list: vi.fn(async () => ({
          threads: [
            { status: "regular" as const, remoteId: "t1", title: "One" },
            { status: "regular" as const, remoteId: "t2", title: "Two" },
          ],
        })),
      });
      const tracker = createTracker();
      const handle = mountThreadList(adapter, tracker, backgroundThreads);
      try {
        const aui = handle.getClient();
        const mountedIds = () =>
          aui.threads
            .getState()
            .threadItems.filter((item) => item.isMounted)
            .map((item) => item.id);
        await aui.threads.getLoadThreadsPromise();
        await vi.waitFor(() => {
          expect(aui.threads.getState().threadIds).toEqual(["t1", "t2"]);
        });
        const draftId = aui.threads.getState().mainThreadId;
        expect(mountedIds()).toEqual([draftId]);

        flushTapSync(() => aui.threads.switchToThread("t1"));
        await vi.waitFor(() => {
          expect(aui.threads.getState().mainThreadId).toBe("t1");
        });
        expect(mountedIds()).toEqual(
          backgroundThreads ? [draftId, "t1"] : ["t1"],
        );

        flushTapSync(() => aui.threads.switchToThread("t2"));
        await vi.waitFor(() => {
          expect(aui.threads.getState().mainThreadId).toBe("t2");
        });
        expect(mountedIds()).toEqual(
          backgroundThreads ? [draftId, "t1", "t2"] : ["t2"],
        );

        flushTapSync(() => aui.threads.item({ id: "t1" }).detach());
        await vi.waitFor(() => {
          expect(tracker.alive.has("t1")).toBe(false);
        });
        expect(mountedIds()).not.toContain("t1");
        expect(aui.threads.getState().threadIds).toContain("t1");
      } finally {
        handle.destroy();
      }
    },
  );

  it("keeps a switched-away thread mounted with live isRunning", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "t1", title: "One" }],
      })),
    });
    const tracker = createTracker();
    const handle = mountThreadList(adapter, tracker);
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    await vi.waitFor(() => {
      expect(aui.threads.getState().threadIds).toEqual(["t1"]);
    });
    const newThreadId = aui.threads.getState().mainThreadId;

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
      expect(tracker.mounts).toContain("t1");
    });
    const t1MountsAfterFirstVisit = tracker.mounts.filter(
      (id) => id === "t1",
    ).length;

    tracker.running.add("t1");
    flushTapSync(() => aui.threads.switchToThread(newThreadId));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(newThreadId);
    });

    expect(tracker.alive.has("t1")).toBe(true);
    await vi.waitFor(() => {
      expect(aui.threads.item({ id: "t1" }).getState().isRunning).toBe(true);
    });
    expect(aui.threads.item("main").getState().isRunning).toBe(false);
    expect(tracker.mounts.filter((id) => id === "t1")).toHaveLength(
      t1MountsAfterFirstVisit,
    );
    handle.destroy();
  });

  it("keeps archived bodies mounted and unmounts on delete and detach", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [
          { status: "regular" as const, remoteId: "t1", title: "One" },
          { status: "regular" as const, remoteId: "t2", title: "Two" },
        ],
      })),
    });
    const tracker = createTracker();
    const handle = mountThreadList(adapter, tracker);
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    await vi.waitFor(() => {
      expect(aui.threads.getState().threadIds).toEqual(["t1", "t2"]);
    });

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    flushTapSync(() => aui.threads.switchToThread("t2"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t2");
    });

    flushTapSync(() => aui.threads.item({ id: "t1" }).archive());
    await vi.waitFor(() => {
      expect(aui.threads.getState().archivedThreadIds).toEqual(["t1"]);
    });
    expect(tracker.alive.has("t1")).toBe(true);

    flushTapSync(() => aui.threads.item({ id: "t1" }).delete());
    await vi.waitFor(() => {
      expect(tracker.alive.has("t1")).toBe(false);
    });

    flushTapSync(() => aui.threads.item({ id: "t2" }).detach());
    await vi.waitFor(() => {
      expect(tracker.alive.has("t2")).toBe(false);
    });
    expect(aui.threads.getState().mainThreadId).not.toBe("t2");
    handle.destroy();
  });

  it.each(["unmount", "detach"] as const)(
    "unmounts a visited thread's body on %s() and keeps it listed",
    async (method) => {
      const adapter = makeAdapter({
        list: vi.fn(async () => ({
          threads: [
            { status: "regular" as const, remoteId: "t1", title: "One" },
            { status: "regular" as const, remoteId: "t2", title: "Two" },
          ],
        })),
      });
      const tracker = createTracker();
      const handle = mountThreadList(adapter, tracker);
      const aui = handle.getClient();
      await aui.threads.getLoadThreadsPromise();
      await vi.waitFor(() => {
        expect(aui.threads.getState().threadIds).toEqual(["t1", "t2"]);
      });
      flushTapSync(() => aui.threads.switchToThread("t1"));
      await vi.waitFor(() => {
        expect(aui.threads.getState().mainThreadId).toBe("t1");
      });
      flushTapSync(() => aui.threads.switchToThread("t2"));
      await vi.waitFor(() => {
        expect(aui.threads.getState().mainThreadId).toBe("t2");
      });
      expect(tracker.alive.has("t1")).toBe(true);

      flushTapSync(() => aui.threads.item({ id: "t1" })[method]());
      await vi.waitFor(() => {
        expect(tracker.alive.has("t1")).toBe(false);
      });
      expect(aui.threads.getState().threadIds).toEqual(["t1", "t2"]);
      expect(tracker.alive.has("t2")).toBe(true);
      handle.destroy();
    },
  );

  it("loads history once per thread body instead of once per switch", async () => {
    const history: ThreadHistoryAdapter = {
      load: async () => ({ messages: [] }),
      append: async () => {},
    };
    const useAdapters = () => ({ history });
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "t1", title: "One" }],
      })),
      unstable_useAdapters: useAdapters,
    });
    const tracker = createTracker();
    const loads: string[] = [];
    const handle = createAssistantClient(
      AuiConfig({
        threads: RemoteThreadList({
          adapter,
          backgroundThreads: true,
          thread: (id) =>
            HistoryLoadingThread({ threadId: id, tracker, loads }) as never,
        }),
      }),
    );
    handle.subscribe(() => {});
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    await vi.waitFor(() => {
      expect(aui.threads.getState().threadIds).toEqual(["t1"]);
    });
    const newThreadId = aui.threads.getState().mainThreadId;

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(loads).toContain("t1");
    });
    const t1LoadsAfterFirstVisit = loads.filter((id) => id === "t1").length;
    flushTapSync(() => aui.threads.switchToThread(newThreadId));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(newThreadId);
    });
    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });

    expect(loads.filter((id) => id === "t1")).toHaveLength(
      t1LoadsAfterFirstVisit,
    );
    expect(tracker.alive.has("t1")).toBe(true);
    handle.destroy();
  });

  it("generates a title once after a new thread initializes, never for loaded threads", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "t1", title: "One" }],
      })),
    });
    const tracker = createTracker();
    tracker.messagesOf = () => [{ status: { type: "complete" } }];
    const handle = mountThreadList(adapter, tracker);
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    await vi.waitFor(() => {
      expect(aui.threads.getState().threadIds).toEqual(["t1"]);
    });
    const newThreadId = aui.threads.getState().mainThreadId;

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    flushTapSync(() => aui.threads.switchToThread(newThreadId));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(newThreadId);
    });
    expect(adapter.generateTitle).not.toHaveBeenCalled();

    await aui.threads.item("main").initialize();
    await vi.waitFor(() => {
      expect(adapter.generateTitle).toHaveBeenCalledOnce();
    });
    expect(adapter.generateTitle).toHaveBeenCalledWith(
      `remote-${newThreadId}`,
      expect.any(Array),
    );

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    expect(adapter.generateTitle).toHaveBeenCalledOnce();
    handle.destroy();
  });

  it("titles a new thread once when its body remounts during initialization", async () => {
    const initialization = deferred<{
      remoteId: string;
      externalId: undefined;
    }>();
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "t1", title: "One" }],
      })),
      initialize: vi.fn(() => initialization.promise),
    });
    let messages: readonly { status: { type: string } }[] = [];
    const listeners = new Set<() => void>();
    const mounts: string[] = [];
    const alive = new Set<string>();
    const useMessageThread = ({ threadId }: { threadId: string }) => {
      useState(() => {
        mounts.push(threadId);
        return true;
      });
      useEffect(() => {
        alive.add(threadId);
        return () => {
          alive.delete(threadId);
        };
      }, [threadId]);
      const currentMessages = useSyncExternalStore(
        (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        () => messages,
      );
      return {
        getState: () => ({ isRunning: false, messages: currentMessages }),
        composer: () => stubComposer,
        suggestions: () => stubSuggestions,
      };
    };
    const MessageThread = resource(useMessageThread);
    const handle = createAssistantClient(
      AuiConfig({
        threads: RemoteThreadList({
          adapter,
          backgroundThreads: true,
          thread: (id) => withKey(id, MessageThread({ threadId: id }) as never),
        }),
      }),
    );
    handle.subscribe(() => {});
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    const newThreadId = aui.threads.getState().mainThreadId;
    const initializePromise = aui.threads.item("main").initialize();

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    flushTapSync(() => aui.threads.item({ id: newThreadId }).detach());
    await vi.waitFor(() => {
      expect(alive.has(newThreadId)).toBe(false);
    });
    flushTapSync(() => aui.threads.switchToThread(newThreadId));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(newThreadId);
      expect(alive.has(newThreadId)).toBe(true);
      expect(mounts.filter((id) => id === newThreadId).length).toBeGreaterThan(
        1,
      );
    });

    initialization.resolve({
      remoteId: `remote-${newThreadId}`,
      externalId: undefined,
    });
    await initializePromise;
    messages = [{ status: { type: "complete" } }];
    flushTapSync(() => {
      for (const listener of listeners) listener();
    });
    await vi.waitFor(() => {
      expect(aui.thread.getState().messages).toEqual(messages);
    });
    await vi.waitFor(() => {
      expect(adapter.generateTitle).toHaveBeenCalledExactlyOnceWith(
        `remote-${newThreadId}`,
        messages,
      );
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(adapter.generateTitle).toHaveBeenCalledTimes(1);
    handle.destroy();
  });

  it("retains a settled title source when an empty body replaces it before initialization", async () => {
    const initialization = deferred<{
      remoteId: string;
      externalId: undefined;
    }>();
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "t1", title: "One" }],
      })),
      initialize: vi.fn(() => initialization.promise),
    });
    let messages: readonly { role: "user" }[] = [];
    const listeners = new Set<() => void>();
    const mounts: string[] = [];
    const useMessageThread = ({ threadId }: { threadId: string }) => {
      useState(() => {
        mounts.push(threadId);
        return true;
      });
      const currentMessages = useSyncExternalStore(
        (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        () => messages,
      );
      return {
        getState: () => ({ isRunning: false, messages: currentMessages }),
        composer: () => stubComposer,
        suggestions: () => stubSuggestions,
      };
    };
    const MessageThread = resource(useMessageThread);
    const handle = createAssistantClient(
      AuiConfig({
        threads: RemoteThreadList({
          adapter,
          backgroundThreads: true,
          thread: (id) => withKey(id, MessageThread({ threadId: id }) as never),
        }),
      }),
    );
    handle.subscribe(() => {});
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    const newThreadId = aui.threads.getState().mainThreadId;
    const initializePromise = aui.threads.item("main").initialize();

    const settledMessages = [{ role: "user" as const }];
    messages = settledMessages;
    flushTapSync(() => {
      for (const listener of listeners) listener();
    });
    await vi.waitFor(() => {
      expect(aui.thread.getState().messages).toEqual(settledMessages);
    });
    expect(adapter.generateTitle).not.toHaveBeenCalled();

    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    flushTapSync(() => aui.threads.item({ id: newThreadId }).detach());
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    messages = [];
    flushTapSync(() => {
      for (const listener of listeners) listener();
    });
    flushTapSync(() => aui.threads.switchToThread(newThreadId));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(newThreadId);
      expect(aui.thread.getState().messages).toEqual([]);
      expect(mounts.filter((id) => id === newThreadId).length).toBeGreaterThan(
        1,
      );
    });

    initialization.resolve({
      remoteId: `remote-${newThreadId}`,
      externalId: undefined,
    });
    await initializePromise;
    await vi.waitFor(() => {
      expect(adapter.generateTitle).toHaveBeenCalledExactlyOnceWith(
        `remote-${newThreadId}`,
        settledMessages,
      );
    });
    handle.destroy();
  });

  it("keeps the mode fixed when the prop flips after mount", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "t1", title: "One" }],
      })),
    });
    const tracker = createTracker();
    let flip!: () => void;
    const useFlippingThreads = () => {
      const [background, setBackground] = useState(true);
      flip = () => setBackground(false);
      return useResource(
        RemoteThreadList({
          adapter,
          backgroundThreads: background,
          thread: (id) =>
            withKey(id, TrackedThread({ threadId: id, tracker }) as never),
        }),
      );
    };
    const FlippingThreads = resource(useFlippingThreads);
    const handle = createAssistantClient(
      AuiConfig({ threads: FlippingThreads() as never }),
    );
    handle.subscribe(() => {});
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    await vi.waitFor(() => {
      expect(aui.threads.getState().threadIds).toEqual(["t1"]);
    });
    const newThreadId = aui.threads.getState().mainThreadId;
    flushTapSync(() => aui.threads.switchToThread("t1"));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe("t1");
    });
    flushTapSync(() => aui.threads.switchToThread(newThreadId));
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(newThreadId);
    });
    expect(tracker.alive.has("t1")).toBe(true);

    flushTapSync(() => flip());
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).toBe(newThreadId);
    });
    expect(tracker.alive.has("t1")).toBe(true);
    handle.destroy();
  });

  it("keeps one body when a reload remaps a local thread to its remote id", async () => {
    let listed: { status: "regular"; remoteId: string; title: string }[] = [];
    const adapter = makeAdapter({
      list: vi.fn(async () => ({ threads: listed })),
    });
    const tracker = createTracker();
    const handle = mountThreadList(adapter, tracker);
    const aui = handle.getClient();
    await aui.threads.getLoadThreadsPromise();
    const localId = aui.threads.getState().mainThreadId;

    await aui.threads.item("main").initialize();
    const remoteId = `remote-${localId}`;
    listed = [{ status: "regular" as const, remoteId, title: "One" }];
    await aui.threads.reload();
    await vi.waitFor(() => {
      expect(aui.threads.getState().threadIds).toContain(localId);
    });
    expect(aui.threads.getState().threadIds).not.toContain(remoteId);

    flushTapSync(() => aui.threads.switchToNewThread());
    await vi.waitFor(() => {
      expect(aui.threads.getState().mainThreadId).not.toBe(localId);
    });
    const localMounts = tracker.mounts.filter((id) => id === localId).length;
    flushTapSync(() => aui.threads.switchToThread(remoteId));
    await vi.waitFor(() => {
      expect(aui.threads.item("main").getState().remoteId).toBe(remoteId);
    });

    expect(tracker.alive.has(localId)).toBe(true);
    expect(tracker.alive.has(remoteId)).toBe(false);
    expect(tracker.mounts.filter((id) => id === localId)).toHaveLength(
      localMounts,
    );
    handle.destroy();
  });
});
