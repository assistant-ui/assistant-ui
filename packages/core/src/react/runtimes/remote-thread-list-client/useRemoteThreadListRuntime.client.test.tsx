// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Component,
  Fragment,
  StrictMode,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAui } from "@assistant-ui/store";
import {
  useAssistantClientDestroySignal,
  useIsomorphicLayoutEffect,
} from "@assistant-ui/store/internal";
import type { ChatModelAdapter } from "../../../index";
import type { AssistantRuntime } from "../../../runtime/api/assistant-runtime";
import type { ThreadRuntimeImpl } from "../../../runtime/api/thread-runtime";
import type { ThreadRuntimeCore } from "../../../runtime/interfaces/thread-runtime-core";
import { captureThreadRuntimeDisposal } from "../../../runtime/utils/thread-runtime-lifecycle";
import { EMPTY_THREAD_CORE } from "../../../runtimes/remote-thread-list/empty-thread-core";
import type { ThreadMessage } from "../../../types/message";
import { InMemoryThreadListAdapter } from "../../../runtimes/remote-thread-list/adapter/in-memory";
import { createLocalStorageAdapter } from "../../adapters/LocalStorageThreadListAdapter";
import type { RemoteThreadListAdapter } from "../../../runtimes/remote-thread-list/types";
import {
  actSettled,
  deferred,
  makeAdapter,
} from "../../../tests/remote-thread-list-test-helpers";
import { AssistantRuntimeProvider } from "../../AssistantRuntimeProvider";
import { RemoteThreadListHookInstanceManager } from "../RemoteThreadListHookInstanceManager";
import {
  RuntimeAdapterProvider,
  useRuntimeAdapters,
  type RuntimeAdapters,
} from "../RuntimeAdapterProvider";
import { useExternalStoreRuntime } from "../useExternalStoreRuntime";
import { useLocalRuntime } from "../useLocalRuntime";
import { useRemoteThreadListRuntime } from "../useRemoteThreadListRuntime";
import { ClientThreadListRuntimeCore } from "./ClientThreadListRuntimeCore";
import { ThreadListDestroyedError } from "../../../runtimes/remote-thread-list/thread-list-destroyed";

const { legacyConstructed } = vi.hoisted(() => ({
  legacyConstructed: vi.fn(),
}));

vi.mock("../RemoteThreadListThreadListRuntimeCore", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("../RemoteThreadListThreadListRuntimeCore")
    >();
  return {
    ...original,
    RemoteThreadListThreadListRuntimeCore: class
      extends original.RemoteThreadListThreadListRuntimeCore
    {
      constructor(
        ...args: ConstructorParameters<
          typeof original.RemoteThreadListThreadListRuntimeCore
        >
      ) {
        super(...args);
        legacyConstructed();
      }
    },
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  legacyConstructed.mockClear();
});

const useEmptyThreadRuntime = () =>
  useExternalStoreRuntime({ messages: [], onNew: async () => {} } as never);

const renderWithArchivedTarget = async (
  onUnarchive: (
    manager: RemoteThreadListHookInstanceManager,
  ) => void | Promise<void>,
  mode: "client" | "legacy" = "client",
  strict = false,
  runtimeHook = useEmptyThreadRuntime,
) => {
  let manager: RemoteThreadListHookInstanceManager | undefined;
  const startThreadRuntime =
    RemoteThreadListHookInstanceManager.prototype.startThreadRuntime;
  vi.spyOn(
    RemoteThreadListHookInstanceManager.prototype,
    "startThreadRuntime",
  ).mockImplementation(function (
    this: RemoteThreadListHookInstanceManager,
    id,
  ) {
    if (id === "thread-b") manager = this;
    return startThreadRuntime.call(this, id);
  });
  const adapter = makeAdapter({
    ...(mode === "legacy" && {
      unstable_Provider: ({ children }: { children?: ReactNode }) => children,
    }),
    list: vi.fn(async () => ({
      threads: [
        { status: "regular" as const, remoteId: "thread-a" },
        { status: "archived" as const, remoteId: "thread-b" },
      ],
    })),
    unarchive: vi.fn(async () => onUnarchive(manager!)),
  });
  let runtime: AssistantRuntime | undefined;
  class Boundary extends Component<
    { children: ReactNode },
    { failed: boolean }
  > {
    override state = { failed: false };
    static getDerivedStateFromError() {
      return { failed: true };
    }
    override render() {
      return this.state.failed ? null : this.props.children;
    }
  }
  const App = ({ threadId }: { threadId?: string }) => {
    runtime = useRemoteThreadListRuntime({
      adapter,
      runtimeHook,
      threadId,
    });
    return (
      <Boundary>
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      </Boundary>
    );
  };

  const wrap = (children: ReactNode) =>
    strict ? <StrictMode>{children}</StrictMode> : children;
  const { rerender, unmount } = render(wrap(<App />));
  await actSettled(() => runtime!.threads.getLoadThreadsPromise());
  await actSettled(() => runtime!.threads.switchToThread("thread-a"));
  expect(runtime!.threads.getState().mainThreadId).toBe("thread-a");
  return {
    runtime: runtime!,
    getManager: () => manager!,
    unmount,
    controlThreadId: (threadId: string) =>
      rerender(wrap(<App threadId={threadId} />)),
  };
};

const holdThreadPublication = (threadId: string) => {
  const prototype =
    RemoteThreadListHookInstanceManager.prototype as unknown as {
      _publishThreadRuntime: (
        threadId: string,
        runtime: ThreadRuntimeCore,
        generation: number,
      ) => void;
    };
  const publishThreadRuntime = prototype._publishThreadRuntime;
  const held: {
    holding: boolean;
    runtime?: ThreadRuntimeCore;
    release?: () => void;
  } = { holding: false };
  vi.spyOn(prototype, "_publishThreadRuntime").mockImplementation(function (
    this: RemoteThreadListHookInstanceManager,
    id,
    runtime,
    generation,
  ) {
    if (held.holding && id === threadId) {
      held.runtime = runtime;
      held.release = () =>
        publishThreadRuntime.call(this, id, runtime, generation);
      return;
    }
    publishThreadRuntime.call(this, id, runtime, generation);
  });
  return held;
};

describe.each(["class", "client"] as const)(
  "%s selection contracts",
  (path) => {
    it("waits for hosted history to finish loading before claiming an automatic title", async () => {
      const adapter = makeAdapter({
        ...(path === "class" ? { unstable_Provider: Fragment } : {}),
      });
      const partialMessages: readonly ThreadMessage[] = [
        {
          id: "partial",
          role: "user",
          content: [{ type: "text", text: "Partial history" }],
          attachments: [],
          createdAt: new Date(0),
          metadata: { custom: {} },
        },
      ];
      const loadedMessages: readonly ThreadMessage[] = [
        ...partialMessages,
        {
          id: "loaded",
          role: "user",
          content: [{ type: "text", text: "Loaded history" }],
          attachments: [],
          createdAt: new Date(1),
          metadata: { custom: {} },
        },
      ];
      let runtime!: AssistantRuntime;
      const App = ({
        isLoading,
        messages,
      }: {
        isLoading: boolean;
        messages: readonly ThreadMessage[];
      }) => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: function useThreadRuntime() {
            return useExternalStoreRuntime({
              isLoading,
              messages,
              onNew: async () => {},
            });
          },
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        );
      };
      const view = render(<App isLoading messages={partialMessages} />);
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      await actSettled(() => runtime.threads.mainItem.initialize());
      const remoteId = runtime.threads.mainItem.getState().remoteId;
      expect(runtime.thread.getState().isLoading).toBe(true);
      expect(adapter.generateTitle).not.toHaveBeenCalled();

      view.rerender(<App isLoading messages={loadedMessages} />);
      await act(async () => {});
      expect(adapter.generateTitle).not.toHaveBeenCalled();

      view.rerender(<App isLoading={false} messages={loadedMessages} />);
      await waitFor(() =>
        expect(adapter.generateTitle).toHaveBeenCalledExactlyOnceWith(
          remoteId,
          loadedMessages.map((message) => expect.objectContaining(message)),
        ),
      );
      view.rerender(<App isLoading={false} messages={partialMessages} />);
      await act(async () => {});
      expect(adapter.generateTitle).toHaveBeenCalledTimes(1);
    });

    it.each([
      { origin: "listed", outcome: "retained" },
      { origin: "promoted", outcome: "retained" },
      { origin: "listed", outcome: "removed" },
      { origin: "listed", outcome: "failed" },
    ] as const)(
      "reconciles a replacement adapter with a $outcome $origin active runtime",
      async ({ origin, outcome }) => {
        const error = new Error("replacement offline");
        if (outcome === "failed") {
          vi.spyOn(console, "error").mockImplementation(() => {});
        }
        const adapter = makeAdapter({
          list: vi.fn(async () => ({
            threads: [
              { status: "regular" as const, remoteId: "one" },
              { status: "regular" as const, remoteId: "removed" },
            ],
          })),
          initialize: vi.fn(async () => ({ remoteId: "promoted" })),
          ...(path === "class" ? { unstable_Provider: Fragment } : {}),
        });
        const listed =
          deferred<Awaited<ReturnType<RemoteThreadListAdapter["list"]>>>();
        const replacement = makeAdapter({
          list: vi.fn(() => listed.promise),
          ...(path === "class" ? { unstable_Provider: Fragment } : {}),
        });
        const model = { run: vi.fn(async () => ({ content: [] })) };
        const mounted = vi.fn();
        const retired = vi.fn();
        let runtime!: AssistantRuntime;
        const App = ({ adapter }: { adapter: RemoteThreadListAdapter }) => {
          runtime = useRemoteThreadListRuntime({
            adapter,
            runtimeHook: function useThreadRuntime() {
              const id = useAui().threadListItem.getState().id;
              useEffect(() => {
                mounted(id);
                return () => {
                  retired(id);
                };
              }, [id]);
              return useLocalRuntime(model);
            },
          });
          return (
            <AssistantRuntimeProvider runtime={runtime}>
              {null}
            </AssistantRuntimeProvider>
          );
        };
        const view = render(<App adapter={adapter} />);
        await actSettled(() => runtime.threads.getLoadThreadsPromise());
        const activeId =
          origin === "listed" ? "one" : runtime.threads.getState().mainThreadId;
        if (origin === "promoted") {
          await actSettled(() => runtime.threads.mainItem.initialize());
        }
        await actSettled(() => runtime.threads.switchToThread("removed"));
        await actSettled(() => runtime.threads.switchToThread(activeId));
        act(() => runtime.thread.composer.setText("keep composing"));
        mounted.mockClear();
        retired.mockClear();

        view.rerender(<App adapter={replacement} />);
        await waitFor(() => expect(replacement.list).toHaveBeenCalledTimes(1));
        expect(runtime.threads.getState().mainThreadId).toBe(activeId);
        expect(runtime.thread.composer.getState().text).toBe("keep composing");
        expect(retired).not.toHaveBeenCalled();

        await act(async () => {
          if (outcome === "failed") listed.reject(error);
          else
            listed.resolve({
              threads:
                outcome === "removed"
                  ? []
                  : [
                      {
                        status: "regular",
                        remoteId: origin === "listed" ? "one" : "promoted",
                        title: "replacement title",
                      },
                    ],
            });
        });
        await waitFor(() =>
          expect(runtime.threads.getState().isLoading).toBe(false),
        );

        expect(retired).toHaveBeenCalledWith("removed");
        expect(mounted).not.toHaveBeenCalledWith(activeId);
        if (outcome === "retained") {
          expect(runtime.threads.getState().mainThreadId).toBe(activeId);
          expect(runtime.thread.getState().threadId).toBe(activeId);
          expect(runtime.thread.composer.getState().text).toBe(
            "keep composing",
          );
          expect(runtime.threads.mainItem.getState().title).toBe(
            "replacement title",
          );
          expect(retired).not.toHaveBeenCalledWith(activeId);
          expect(runtime.threads.getState().threadIds).toEqual([activeId]);
        } else {
          expect(runtime.threads.getState().mainThreadId).not.toBe(activeId);
          expect(runtime.threads.mainItem.getState().status).toBe("new");
          expect(runtime.thread.composer.getState().text).toBe("");
          expect(retired).toHaveBeenCalledWith(activeId);
          expect(runtime.threads.getState().threadIds).toEqual([]);
          expect(runtime.threads.getState().loadError).toBe(
            outcome === "failed" ? error : undefined,
          );
        }
      },
    );

    it("keeps replacing the list when a reload supersedes the replacement load", async () => {
      const adapter = makeAdapter({
        list: vi.fn(async () => ({
          threads: [
            { status: "regular" as const, remoteId: "one" },
            { status: "regular" as const, remoteId: "removed" },
          ],
        })),
        ...(path === "class" ? { unstable_Provider: Fragment } : {}),
      });
      const firstPage =
        deferred<Awaited<ReturnType<RemoteThreadListAdapter["list"]>>>();
      const secondPage =
        deferred<Awaited<ReturnType<RemoteThreadListAdapter["list"]>>>();
      const replacement = makeAdapter({
        list: vi
          .fn()
          .mockReturnValueOnce(firstPage.promise)
          .mockReturnValueOnce(secondPage.promise),
        ...(path === "class" ? { unstable_Provider: Fragment } : {}),
      });
      const model = { run: vi.fn(async () => ({ content: [] })) };
      const retired = vi.fn();
      let runtime!: AssistantRuntime;
      const App = ({ adapter }: { adapter: RemoteThreadListAdapter }) => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: function useThreadRuntime() {
            const id = useAui().threadListItem.getState().id;
            useEffect(
              () => () => {
                retired(id);
              },
              [id],
            );
            return useLocalRuntime(model);
          },
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        );
      };
      const view = render(<App adapter={adapter} />);
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      await actSettled(() => runtime.threads.switchToThread("removed"));
      await actSettled(() => runtime.threads.switchToThread("one"));
      retired.mockClear();

      view.rerender(<App adapter={replacement} />);
      await waitFor(() => expect(replacement.list).toHaveBeenCalledTimes(1));
      let reloaded!: Promise<void>;
      act(() => {
        reloaded = runtime.threads.reload();
      });
      await waitFor(() => expect(replacement.list).toHaveBeenCalledTimes(2));

      await act(async () => {
        firstPage.resolve({ threads: [] });
        secondPage.resolve({
          threads: [{ status: "regular", remoteId: "one" }],
        });
        await reloaded;
      });
      await waitFor(() =>
        expect(runtime.threads.getState().isLoading).toBe(false),
      );

      expect(retired).toHaveBeenCalledWith("removed");
      expect(retired).not.toHaveBeenCalledWith("one");
      expect(runtime.threads.getState().mainThreadId).toBe("one");
      expect(runtime.threads.getState().threadIds).toEqual(["one"]);
    });

    it.each(["existing", "fresh"] as const)(
      "publishes the attached %s draft before switchToNewThread resolves",
      async (draft) => {
        const adapter = makeAdapter({
          list: vi.fn(async () => ({
            threads: [{ status: "regular" as const, remoteId: "one" }],
          })),
          ...(path === "class" ? { unstable_Provider: Fragment } : {}),
        });
        const model = { run: vi.fn(async () => ({ content: [] })) };
        let runtime!: AssistantRuntime;
        const App = () => {
          runtime = useRemoteThreadListRuntime({
            adapter,
            runtimeHook: function useThreadRuntime() {
              return useLocalRuntime(model);
            },
          });
          return (
            <AssistantRuntimeProvider runtime={runtime}>
              {null}
            </AssistantRuntimeProvider>
          );
        };
        render(<App />);
        await actSettled(() => runtime.threads.getLoadThreadsPromise());
        if (draft === "fresh") {
          await actSettled(() => runtime.threads.mainItem.initialize());
        }
        await actSettled(() => runtime.threads.switchToThread("one"));
        act(() => runtime.thread.composer.setText("keep one"));

        let selectedId!: string;
        let runtimeId!: string;
        await actSettled(() =>
          runtime.threads.switchToNewThread().then(() => {
            selectedId = runtime.threads.getState().mainThreadId;
            runtimeId = runtime.thread.getState().threadId;
            runtime.thread.composer.setText("draft text");
          }),
        );

        expect(selectedId).not.toBe("one");
        expect(runtimeId).toBe(selectedId);
        expect(runtime.threads.mainItem.getState().status).toBe("new");
        expect(runtime.thread.composer.getState().text).toBe("draft text");
        expect(runtime.threads.getById("one").composer.getState().text).toBe(
          "keep one",
        );
      },
    );
  },
);

describe("useRemoteThreadListRuntime client bridge", () => {
  it("selects an attached controlled thread in the prop commit layout phase", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [
          { status: "regular" as const, remoteId: "thread-a" },
          { status: "regular" as const, remoteId: "thread-b" },
        ],
      })),
    });
    let runtime!: AssistantRuntime;
    let observeCommit = false;
    let mainThreadIdAtCommit: string | undefined;
    const App = ({ threadId }: { threadId: string }) => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        threadId,
        runtimeHook: useEmptyThreadRuntime,
      });
      useIsomorphicLayoutEffect(() => {
        if (observeCommit) {
          mainThreadIdAtCommit = runtime.threads.getState().mainThreadId;
        }
      }, [threadId]);
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    const view = render(<App threadId="thread-a" />);

    try {
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      await waitFor(() =>
        expect(runtime.threads.getState().mainThreadId).toBe("thread-a"),
      );

      view.rerender(<App threadId="thread-b" />);
      await waitFor(() =>
        expect(runtime.threads.getState().mainThreadId).toBe("thread-b"),
      );
      observeCommit = true;

      act(() => view.rerender(<App threadId="thread-a" />));

      expect(mainThreadIdAtCommit).toBe("thread-a");
      await waitFor(() =>
        expect(runtime.threads.getState().mainThreadId).toBe("thread-a"),
      );
    } finally {
      view.unmount();
    }
  });

  it.each(["no provider", "useAdapters"] as const)(
    "warns once per provider-only interval and rearms after %s",
    async (exit) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      let runtime!: AssistantRuntime;
      const App = ({ adapter }: { adapter: RemoteThreadListAdapter }) => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: useEmptyThreadRuntime,
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        );
      };
      const view = render(<App adapter={makeAdapter()} />);
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      expect(warn).not.toHaveBeenCalled();

      for (let render = 0; render < 3; render++) {
        view.rerender(
          <App adapter={makeAdapter({ unstable_Provider: Fragment })} />,
        );
        await actSettled(() => runtime.threads.getLoadThreadsPromise());
        expect(warn).toHaveBeenCalledTimes(1);
      }
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("unstable_useAdapters"),
      );

      view.rerender(
        <App
          adapter={makeAdapter(
            exit === "useAdapters"
              ? {
                  unstable_Provider: Fragment,
                  unstable_useAdapters: () => ({}),
                }
              : {},
          )}
        />,
      );
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      expect(warn).toHaveBeenCalledTimes(1);

      view.rerender(
        <App adapter={makeAdapter({ unstable_Provider: Fragment })} />,
      );
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      expect(warn).toHaveBeenCalledTimes(2);
    },
  );

  it.each(["supersede", "dispose"] as const)(
    "settles an unattached draft switch on %s",
    async (action) => {
      const adapter = makeAdapter({
        list: vi.fn(async () => ({
          threads: [{ status: "regular" as const, remoteId: "one" }],
        })),
      });
      const model = { run: vi.fn(async () => ({ content: [] })) };
      let runtime!: AssistantRuntime;
      const App = ({ hosted }: { hosted: boolean }) => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: function useThreadRuntime() {
            return useLocalRuntime(model);
          },
        });
        return hosted ? (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        ) : null;
      };
      const view = render(<App hosted />);
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      await actSettled(() => runtime.threads.mainItem.initialize());
      await actSettled(() => runtime.threads.switchToThread("one"));
      view.rerender(<App hosted={false} />);

      const settled = vi.fn();
      let task!: Promise<void>;
      await act(async () => {
        task = runtime.threads.switchToNewThread();
        void task.then(settled, settled);
      });
      expect(settled).not.toHaveBeenCalled();
      expect(runtime.threads.getState().mainThreadId).toBe("one");

      if (action === "supersede") {
        await actSettled(() => runtime.threads.switchToThread("one"));
      } else {
        view.unmount();
      }
      await waitFor(() => expect(settled).toHaveBeenCalledTimes(1));
      if (action === "dispose") {
        await expect(task).rejects.toThrow(
          "Thread list was destroyed while an operation was pending.",
        );
      } else {
        await task;
      }
      if (action === "supersede") {
        view.rerender(<App hosted />);
        await act(async () => {});
        expect(runtime.threads.getState().mainThreadId).toBe("one");
      }
    },
  );

  it.each(["client", "legacy"] as const)(
    "%s rejects an unmounted owner's switch before unarchive settles",
    async (mode) => {
      const unarchive = deferred<void>();
      const onUnarchive = vi.fn(() => unarchive.promise);
      const { runtime, getManager, unmount } = await renderWithArchivedTarget(
        onUnarchive,
        mode,
        true,
      );
      const fulfilled = vi.fn();
      const rejected = vi.fn();
      await act(async () => {
        void runtime.threads
          .switchToThread("thread-b")
          .then(fulfilled, rejected);
      });
      await waitFor(() => expect(onUnarchive).toHaveBeenCalledTimes(1));
      const manager = getManager();
      const start = vi.spyOn(manager, "startThreadRuntime");
      const startsBeforeUnmount = start.mock.calls.length;
      await act(async () => unmount());
      const rejectionBeforeUnarchive = rejected.mock.calls[0]?.[0];
      await act(async () => {
        unarchive.resolve();
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      });

      expect(rejectionBeforeUnarchive).toBeInstanceOf(ThreadListDestroyedError);
      expect(rejected).toHaveBeenCalledTimes(1);
      expect(fulfilled).not.toHaveBeenCalled();
      expect(start).toHaveBeenCalledTimes(startsBeforeUnmount);
      expect(manager.__internal_hasThreadInstance("thread-b")).toBe(false);
    },
  );

  it.each([
    ["client", "render"],
    ["client", "layout"],
    ["legacy", "render"],
    ["legacy", "layout"],
  ] as const)(
    "%s rejects a switch with its replacement runtime's %s mount error",
    async (mode, phase) => {
      const error = new Error("replacement mount failed");
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { runtime } = await renderWithArchivedTarget(
        (manager) => {
          manager.setRuntimeHook(function useFailingRuntime() {
            const id = useAui().threadListItem.getState().id;
            useIsomorphicLayoutEffect(() => {
              if (id === "thread-b" && phase === "layout") throw error;
            }, [id]);
            if (id === "thread-b" && phase === "render") throw error;
            return useEmptyThreadRuntime();
          });
        },
        mode,
        true,
      );
      const fulfilled = vi.fn();
      const rejected = vi.fn();
      await act(async () => {
        void runtime.threads
          .switchToThread("thread-b")
          .then(fulfilled, rejected);
      });
      await act(async () => {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      });

      expect(rejected).toHaveBeenCalledExactlyOnceWith(error);
      expect(fulfilled).not.toHaveBeenCalled();
    },
  );

  it.each(["before", "after"] as const)(
    "rejects a switch when a sibling render fails %s its replacement renders",
    async (order) => {
      const error = new Error("sibling render failed");
      const renders: string[] = [];
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { runtime } = await renderWithArchivedTarget((manager) => {
        if (order === "after") {
          manager.stopThreadRuntime("thread-a");
          void manager.startThreadRuntime("thread-a").catch(() => {});
        }
        manager.setRuntimeHook(function useFailingRuntime() {
          const id = useAui().threadListItem.getState().id;
          renders.push(id);
          if (id === "thread-a") throw error;
          return useEmptyThreadRuntime();
        });
      });
      const fulfilled = vi.fn();
      const rejected = vi.fn();
      await act(async () => {
        void runtime.threads
          .switchToThread("thread-b")
          .then(fulfilled, rejected);
      });
      await act(async () => {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      });

      expect(rejected).toHaveBeenCalledExactlyOnceWith(error);
      expect(fulfilled).not.toHaveBeenCalled();
      if (order === "before") {
        expect(renders).not.toContain("thread-b");
      } else {
        expect(renders.indexOf("thread-b")).toBeGreaterThanOrEqual(0);
        expect(renders.indexOf("thread-b")).toBeLessThan(
          renders.indexOf("thread-a"),
        );
      }
    },
  );

  it.each(["client", "legacy"] as const)(
    "%s allows switching to an attached sibling after a shared host effect fails",
    async (mode) => {
      const error = new Error("sibling effect failed");
      vi.spyOn(console, "error").mockImplementation(() => {});
      let fail = false;
      const { runtime, getManager } = await renderWithArchivedTarget(
        (manager) => {
          fail = true;
          void manager
            .__internal_restartThreadRuntime("thread-b")
            .catch(() => {});
        },
        mode,
        false,
        function useFailingRuntime() {
          const id = useAui().threadListItem.getState().id;
          useIsomorphicLayoutEffect(() => {
            if (id === "thread-b" && fail) throw error;
          }, [id]);
          return useEmptyThreadRuntime();
        },
      );
      const sibling = (
        runtime.threads.getById("thread-a") as ThreadRuntimeImpl
      ).__internal_threadBinding.getState();
      await expect(
        actSettled(() => runtime.threads.switchToThread("thread-b")),
      ).rejects.toBe(error);

      await expect(
        actSettled(() => runtime.threads.switchToThread("thread-a")),
      ).resolves.toBeUndefined();
      expect(getManager().__internal_isThreadRuntimeAttached("thread-a")).toBe(
        true,
      );
      expect(getManager().getThreadRuntimeCore("thread-a")).toBe(sibling);
      expect(runtime.threads.getState().mainThreadId).toBe("thread-a");
    },
  );

  it.each([
    ["client", "attachment"],
    ["client", "stop"],
    ["client", "supersession"],
    ["client", "disposal"],
    ["legacy", "attachment"],
    ["legacy", "stop"],
    ["legacy", "supersession"],
    ["legacy", "disposal"],
  ] as const)(
    "%s rechecks a retired replacement before %s",
    async (mode, outcome) => {
      const held = holdThreadPublication("thread-b");
      const { runtime, getManager, unmount } = await renderWithArchivedTarget(
        (manager) => {
          held.holding = true;
          manager.stopThreadRuntime("thread-b");
        },
        mode,
        true,
      );
      const settled = vi.fn();
      let switchToB!: Promise<void>;
      await act(async () => {
        switchToB = runtime.threads.switchToThread("thread-b");
        void switchToB.then(settled, settled);
      });
      await waitFor(() => expect(held.release).toBeDefined());
      const manager = getManager();
      await act(async () => {
        held.release!();
        delete held.release;
        manager.setRuntimeHook(useEmptyThreadRuntime);
      });
      await waitFor(() => expect(held.release).toBeDefined());
      await act(async () => {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      });
      expect(manager.__internal_isThreadRuntimeAttached("thread-b")).toBe(
        false,
      );
      expect(settled).not.toHaveBeenCalled();

      if (outcome === "stop" || outcome === "disposal") {
        await actSettled(() => {
          if (outcome === "stop") manager.stopThreadRuntime("thread-b");
          else unmount();
          return expect(switchToB).rejects.toThrow(
            outcome === "stop"
              ? "Thread was deleted before runtime was started"
              : "Thread list was destroyed while an operation was pending.",
          );
        });
        expect(settled).toHaveBeenCalledTimes(1);
        return;
      }
      if (outcome === "supersession") {
        await actSettled(() => runtime.threads.switchToThread("thread-a"));
        await expect(switchToB).resolves.toBeUndefined();
        expect(settled).toHaveBeenCalledExactlyOnceWith(undefined);
        expect(runtime.threads.getState().mainThreadId).toBe("thread-a");
        return;
      }
      held.holding = false;
      await actSettled(() => {
        held.release!();
        return switchToB;
      });
      expect(settled).toHaveBeenCalledExactlyOnceWith(undefined);
      expect(manager.__internal_isThreadRuntimeAttached("thread-b")).toBe(true);
    },
  );

  it("settles a switch only after a replacement runtime attaches", async () => {
    const { runtime, getManager } = await renderWithArchivedTarget((manager) =>
      manager.stopThreadRuntime("thread-b"),
    );

    let targetAtSettlement: unknown;
    await actSettled(() =>
      runtime.threads.switchToThread("thread-b").then(() => {
        targetAtSettlement = getManager().getThreadRuntimeCore("thread-b");
      }),
    );
    expect(runtime.threads.getState().mainThreadId).toBe("thread-b");
    expect(targetAtSettlement).toBeDefined();
    expect(
      (runtime.thread as ThreadRuntimeImpl).__internal_threadBinding.getState(),
    ).not.toBe(EMPTY_THREAD_CORE);
  });

  it("settles a switch only after the target's current runtime generation attaches", async () => {
    const held = holdThreadPublication("thread-b");
    const { runtime, getManager } = await renderWithArchivedTarget(
      (manager) => {
        held.holding = true;
        manager.setRuntimeHook(useEmptyThreadRuntime);
      },
    );

    const settled = vi.fn();
    let targetAtSettlement: unknown;
    let switchToB!: Promise<void>;
    await act(async () => {
      switchToB = runtime.threads.switchToThread("thread-b").then(() => {
        targetAtSettlement = getManager().getThreadRuntimeCore("thread-b");
      });
      void switchToB.then(settled, settled);
    });
    await waitFor(() => expect(held.release).toBeDefined());
    await act(async () => {});
    expect(settled).not.toHaveBeenCalled();

    held.holding = false;
    await actSettled(() => {
      held.release!();
      return switchToB;
    });
    expect(runtime.threads.getState().mainThreadId).toBe("thread-b");
    expect(targetAtSettlement).toBe(held.runtime);
  });

  it("joins a same-target switch while a controlled switch waits for attachment", async () => {
    const held = holdThreadPublication("thread-b");
    const { runtime, getManager, controlThreadId } =
      await renderWithArchivedTarget((manager) => {
        held.holding = true;
        manager.stopThreadRuntime("thread-b");
      });

    act(() => controlThreadId("thread-b"));
    await waitFor(() => expect(held.release).toBeDefined());
    expect(runtime.threads.getState().mainThreadId).toBe("thread-b");

    const settled = vi.fn();
    let targetAtSettlement: unknown;
    let switchToB!: Promise<void>;
    await act(async () => {
      switchToB = runtime.threads.switchToThread("thread-b").then(() => {
        targetAtSettlement = getManager().getThreadRuntimeCore("thread-b");
      });
      void switchToB.then(settled, settled);
    });
    await act(async () => {});
    expect(settled).not.toHaveBeenCalled();

    held.holding = false;
    await actSettled(() => {
      held.release!();
      return switchToB;
    });
    expect(targetAtSettlement).toBe(held.runtime);
  });

  it("waits for reload after a failed list when the controlled ID changes", async () => {
    const error = new Error("offline");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const list = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({
        threads: [{ status: "regular", remoteId: "one" }],
      });
    const updateCustom = vi.fn(async () => {});
    const adapter = makeAdapter({ list, updateCustom });
    let runtime: AssistantRuntime | undefined;
    const App = ({ threadId }: { threadId: string }) => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        threadId,
        runtimeHook: useEmptyThreadRuntime,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };

    const { rerender } = render(<App threadId="one" />);
    await waitFor(() =>
      expect(runtime!.threads.getState().loadError).toBe(error),
    );
    expect(list).toHaveBeenCalledTimes(1);

    rerender(<App threadId="two" />);
    await act(async () => {});
    expect(list).toHaveBeenCalledTimes(1);

    await actSettled(() => runtime!.threads.reload());
    expect(list).toHaveBeenCalledTimes(2);
    expect(runtime!.threads.getState().loadError).toBeUndefined();
    await act(async () =>
      runtime!.threads.getItemById("one").updateCustom({ recovered: true }),
    );
    expect(updateCustom).toHaveBeenCalledWith("one", { recovered: true });
  });

  it("forwards item custom updates to the adapter", async () => {
    const custom = { color: "blue" };
    const updateCustom = vi.fn(async () => {});
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "one", custom: {} }],
      })),
      updateCustom,
    });
    let runtime: AssistantRuntime | undefined;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: useEmptyThreadRuntime,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };

    render(<App />);
    await waitFor(() =>
      expect(runtime!.threads.getState().threadIds).toContain("one"),
    );
    await act(async () =>
      runtime!.threads.getItemById("one").updateCustom(custom),
    );
    expect(updateCustom).toHaveBeenCalledWith("one", custom);
    expect(runtime!.threads.getItemById("one").getState().custom).toEqual(
      custom,
    );
  });

  it("generates an item title from its hosted messages", async () => {
    const messages: readonly ThreadMessage[] = [
      {
        id: "message-one",
        role: "user",
        content: [{ type: "text", text: "Hello" }],
        attachments: [],
        createdAt: new Date(0),
        metadata: { custom: {} },
      },
    ];
    const generateTitle = vi.fn(
      async () =>
        new ReadableStream({
          start(controller) {
            controller.close();
          },
        }),
    );
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "one" }],
      })),
      generateTitle,
    });
    let runtime: AssistantRuntime | undefined;
    const useThreadRuntime = () =>
      useExternalStoreRuntime({ messages, onNew: async () => {} });
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        threadId: "one",
        runtimeHook: useThreadRuntime,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };

    render(<App />);
    await waitFor(() =>
      expect(runtime!.threads.getState().threadIds).toContain("one"),
    );
    await waitFor(() =>
      expect(runtime!.thread.getState().messages).toHaveLength(1),
    );
    generateTitle.mockClear();
    await act(async () => runtime!.threads.getItemById("one").generateTitle());
    expect(generateTitle).toHaveBeenCalledWith(
      "one",
      expect.arrayContaining([
        expect.objectContaining({ id: "message-one", role: "user" }),
      ]),
    );
  });

  it("lists threads, initializes a sent draft, and keeps the main runtime bound across switches", async () => {
    const adapter = new InMemoryThreadListAdapter();
    const initialize = vi.spyOn(adapter, "initialize");
    const model = {
      run: vi.fn(async (_args: Parameters<ChatModelAdapter["run"]>[0]) => ({
        content: [],
      })),
    };
    let runtime: AssistantRuntime | undefined;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: () => useLocalRuntime(model),
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    expect(legacyConstructed).not.toHaveBeenCalled();
    expect(runtime!.threads.getState().threadIds).toEqual([]);
    expect(runtime!.thread).toBe(runtime!.threads.main);
    const firstId = runtime!.threads.getState().mainThreadId;

    await act(async () => {
      runtime!.thread.composer.setText("first");
      runtime!.thread.composer.send();
    });
    await waitFor(() => expect(initialize).toHaveBeenCalledWith(firstId));
    await waitFor(() =>
      expect(runtime!.threads.getState().threadIds).toContain(firstId),
    );

    await actSettled(() => runtime!.threads.switchToNewThread());
    const nextId = runtime!.threads.getState().mainThreadId;
    expect(nextId).not.toBe(firstId);
    await act(async () => {
      runtime!.thread.composer.setText("hello");
      runtime!.thread.composer.send();
    });
    await waitFor(() => expect(initialize).toHaveBeenCalledWith(nextId));
    await waitFor(() =>
      expect(runtime!.threads.getState().threadIds).toContain(nextId),
    );
    await waitFor(() => expect(model.run).toHaveBeenCalled());
    expect(model.run.mock.calls[0]?.[0].unstable_threadId).toBeDefined();

    await actSettled(() => runtime!.threads.switchToThread(firstId));
    await waitFor(() =>
      expect(runtime!.threads.getState().mainThreadId).toBe(firstId),
    );
    expect(runtime!.thread.getState().threadId).toBe(firstId);
    expect(runtime!.thread).toBe(runtime!.threads.main);
  });

  it("stops the previous thread's runtime on a switch when backgroundThreads is false", async () => {
    const adapter = new InMemoryThreadListAdapter();
    adapter.register("one");
    adapter.register("two");
    const model = { run: vi.fn(async () => ({ content: [] })) };
    const captures = new Map<
      string,
      { runtime: AssistantRuntime; signal: AbortSignal | undefined }
    >();
    let runtime: AssistantRuntime | undefined;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        backgroundThreads: false,
        runtimeHook: function useThreadRuntime() {
          const id = useAui().threadListItem.getState().id;
          const signal = useAssistantClientDestroySignal();
          const threadRuntime = useLocalRuntime(model);
          captures.set(id, { runtime: threadRuntime, signal });
          return threadRuntime;
        },
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    const draftId = runtime!.threads.getState().mainThreadId;
    await waitFor(() => expect(captures.get(draftId)).toBeDefined());
    const draft = captures.get(draftId)!;
    const draftDisposed = captureThreadRuntimeDisposal(
      (
        draft.runtime.thread as ThreadRuntimeImpl
      ).__internal_threadBinding.getState(),
    );
    expect(draft.signal?.aborted).toBe(false);
    expect(draftDisposed.aborted).toBe(false);

    await actSettled(() => runtime!.threads.switchToThread("one"));
    await waitFor(() => expect(captures.get("one")).toBeDefined());
    expect(runtime!.threads.getState().mainThreadId).toBe("one");
    expect(draft.signal?.aborted).toBe(true);
    expect(draftDisposed.aborted).toBe(true);

    const one = captures.get("one")!;
    const oneDisposed = captureThreadRuntimeDisposal(
      (
        one.runtime.thread as ThreadRuntimeImpl
      ).__internal_threadBinding.getState(),
    );
    await actSettled(() => runtime!.threads.switchToThread("two"));
    await waitFor(() => expect(captures.get("two")).toBeDefined());
    expect(one.signal?.aborted).toBe(true);
    expect(oneDisposed.aborted).toBe(true);

    await actSettled(() => runtime!.threads.switchToThread("one"));
    await waitFor(() => expect(captures.get("one")).not.toBe(one));
    const remounted = captures.get("one")!;
    expect(runtime!.threads.getState().mainThreadId).toBe("one");
    expect(remounted.signal?.aborted).toBe(false);
    await act(async () => {
      await remounted.runtime.thread.append({
        parentId: null,
        sourceId: null,
        runConfig: {},
        role: "user",
        content: [{ type: "text", text: "remounted" }],
        attachments: [],
        metadata: { custom: {} },
        createdAt: new Date(),
        startRun: false,
      });
    });
    expect(remounted.runtime.thread.getState().messages).toHaveLength(1);
  });

  it("provides inherited and thread list adapters to each hosted runtime hook", async () => {
    const attachments = {
      accept: "image/*",
      add: vi.fn(),
      remove: vi.fn(),
      send: vi.fn(),
    };
    const history = {
      load: vi.fn(async () => ({ messages: [] })),
      append: vi.fn(async () => {}),
    };
    const adapter = Object.assign(new InMemoryThreadListAdapter(), {
      unstable_useAdapters: () => ({ history }),
    });
    const model = { run: vi.fn(async () => ({ content: [] })) };
    const seen = new Map<string, RuntimeAdapters | null>();
    let runtime: AssistantRuntime | undefined;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: function useThreadRuntime() {
          const id = useAui().threadListItem.getState().id;
          seen.set(id, useRuntimeAdapters());
          return useLocalRuntime(model);
        },
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    render(
      <RuntimeAdapterProvider adapters={{ attachments }}>
        <App />
      </RuntimeAdapterProvider>,
    );
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    expect(legacyConstructed).not.toHaveBeenCalled();
    const firstId = runtime!.threads.getState().mainThreadId;
    await waitFor(() => expect(seen.get(firstId)?.history).toBe(history));
    expect(seen.get(firstId)?.attachments).toBe(attachments);

    await act(async () => {
      runtime!.thread.composer.setText("first");
      runtime!.thread.composer.send();
    });
    await waitFor(() =>
      expect(runtime!.threads.getState().threadIds).toContain(firstId),
    );
    await actSettled(() => runtime!.threads.switchToNewThread());
    const nextId = runtime!.threads.getState().mainThreadId;
    expect(nextId).not.toBe(firstId);
    await waitFor(() => expect(seen.get(nextId)?.history).toBe(history));
    expect(seen.get(nextId)?.attachments).toBe(attachments);
  });

  it.each(["adds", "removes", "replaces"] as const)(
    "preserves the hosted runtime when an adapter swap %s unstable_useAdapters",
    async (change) => {
      const errors = vi.spyOn(console, "error");
      const inheritedHistory = {
        load: vi.fn(async () => ({ messages: [] })),
        append: vi.fn(async () => {}),
      };
      const suppliedHistory = {
        load: vi.fn(async () => ({ messages: [] })),
        append: vi.fn(async () => {}),
      };
      const replacementHistory = {
        load: vi.fn(async () => ({ messages: [] })),
        append: vi.fn(async () => {}),
      };
      const plain = new InMemoryThreadListAdapter();
      const hooked = Object.assign(new InMemoryThreadListAdapter(), {
        unstable_useAdapters: function useAdapters() {
          const [history] = useState(suppliedHistory);
          return { history };
        },
      });
      const replacement = Object.assign(new InMemoryThreadListAdapter(), {
        unstable_useAdapters: function useAdapters() {
          const [history] = useState(replacementHistory);
          useEffect(() => {}, []);
          return { history };
        },
      });
      const initial = change === "adds" ? plain : hooked;
      const next =
        change === "adds" ? hooked : change === "removes" ? plain : replacement;
      const model = { run: vi.fn(async () => ({ content: [] })) };
      let seen: RuntimeAdapters | null = null;
      let runtime!: AssistantRuntime;
      const App = ({ adapter }: { adapter: RemoteThreadListAdapter }) => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: function useThreadRuntime() {
            seen = useRuntimeAdapters();
            return useLocalRuntime(model);
          },
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        );
      };
      const view = render(<App adapter={initial} />, {
        wrapper: ({ children }) => (
          <RuntimeAdapterProvider adapters={{ history: inheritedHistory }}>
            {children}
          </RuntimeAdapterProvider>
        ),
      });
      await waitFor(() => {
        expect(runtime.threads.getState().isLoading).toBe(false);
        expect(seen?.history).toBe(
          change === "adds" ? inheritedHistory : suppliedHistory,
        );
      });
      const threadId = runtime.threads.getState().mainThreadId;
      act(() => runtime.thread.composer.setText("keep composing"));

      expect(() => view.rerender(<App adapter={next} />)).not.toThrow();
      await waitFor(() => {
        expect(runtime.threads.getState().isLoading).toBe(false);
        expect(seen?.history).toBe(
          {
            adds: suppliedHistory,
            removes: inheritedHistory,
            replaces: replacementHistory,
          }[change],
        );
      });
      expect(runtime.threads.getState().mainThreadId).toBe(threadId);
      expect(runtime.thread.composer.getState().text).toBe("keep composing");
      expect(errors).not.toHaveBeenCalled();
      expect(legacyConstructed).not.toHaveBeenCalled();
    },
  );

  it("resolves a promoted draft by remote ID and switches back to its hosted runtime", async () => {
    const initialize = vi.fn(async (id: string) => ({
      remoteId: `remote-${id}`,
    }));
    const adapter = makeAdapter({ initialize });
    const model = {
      run: vi.fn(async (_args: Parameters<ChatModelAdapter["run"]>[0]) => ({
        content: [],
      })),
    };
    let runtime: AssistantRuntime | undefined;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: () => useLocalRuntime(model),
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    expect(legacyConstructed).not.toHaveBeenCalled();
    const localId = runtime!.threads.getState().mainThreadId;
    const remoteId = `remote-${localId}`;

    await act(async () => {
      runtime!.thread.composer.setText("first");
      runtime!.thread.composer.send();
    });
    await waitFor(() => expect(initialize).toHaveBeenCalledWith(localId));
    await waitFor(() =>
      expect(runtime!.threads.getItemById(localId).getState().remoteId).toBe(
        remoteId,
      ),
    );
    expect(runtime!.threads.getItemById(remoteId).getState()).toEqual(
      runtime!.threads.getItemById(localId).getState(),
    );
    expect(runtime!.threads.getItemById(remoteId).getState().id).toBe(localId);
    await waitFor(() => expect(model.run).toHaveBeenCalledTimes(1));
    const firstRunThreadId = model.run.mock.calls[0]?.[0].unstable_threadId;
    expect(firstRunThreadId).toBe(remoteId);

    await actSettled(() => runtime!.threads.switchToNewThread());
    expect(runtime!.threads.getState().mainThreadId).not.toBe(localId);
    await actSettled(() => runtime!.threads.switchToThread(remoteId));
    expect(runtime!.threads.getState().mainThreadId).toBe(localId);
    expect(runtime!.thread.getState().threadId).toBe(localId);
    model.run.mockClear();
    await act(async () => {
      runtime!.thread.composer.setText("again");
      runtime!.thread.composer.send();
    });
    await waitFor(() => expect(model.run).toHaveBeenCalledTimes(1));
    expect(model.run.mock.calls[0]?.[0].unstable_threadId).toBe(
      firstRunThreadId,
    );
  });

  it("hands the remote ID to a runtime the hook swaps in while the thread initializes", async () => {
    const initialization = deferred<{
      remoteId: string;
      externalId: string | undefined;
    }>();
    const initialize = vi.fn(() => initialization.promise);
    const adapter = makeAdapter({ initialize });
    const makeModel = () => ({
      run: vi.fn(async (_args: Parameters<ChatModelAdapter["run"]>[0]) => ({
        content: [],
      })),
    });
    const firstModel = makeModel();
    const secondModel = makeModel();
    let swap!: () => void;
    const useSwappingRuntime = () => {
      const first = useLocalRuntime(firstModel);
      const second = useLocalRuntime(secondModel);
      const [swapped, setSwapped] = useState(false);
      swap = () => setSwapped(true);
      return swapped ? second : first;
    };
    let runtime: AssistantRuntime | undefined;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: useSwappingRuntime,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    const localId = runtime!.threads.getState().mainThreadId;

    await act(async () => {
      runtime!.thread.composer.setText("first");
      runtime!.thread.composer.send();
    });
    await waitFor(() => expect(initialize).toHaveBeenCalledTimes(1));
    await act(async () => swap());
    await act(async () => {
      runtime!.thread.composer.setText("second");
      runtime!.thread.composer.send();
    });
    await act(async () =>
      initialization.resolve({
        remoteId: `remote-${localId}`,
        externalId: undefined,
      }),
    );

    await waitFor(() => expect(secondModel.run).toHaveBeenCalledTimes(1));
    expect(secondModel.run.mock.calls[0]?.[0].unstable_threadId).toBe(
      `remote-${localId}`,
    );
  });

  it.each(["delete", "archive"] as const)(
    "hosts the fallback draft after the main thread is %sd",
    async (action) => {
      const adapter = new InMemoryThreadListAdapter();
      const initialize = vi.spyOn(adapter, "initialize");
      const model = {
        run: vi.fn(async (_args: Parameters<ChatModelAdapter["run"]>[0]) => ({
          content: [],
        })),
      };
      let runtime: AssistantRuntime | undefined;
      const App = () => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: () => useLocalRuntime(model),
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        );
      };
      render(<App />);
      await waitFor(() =>
        expect(runtime!.threads.getState().isLoading).toBe(false),
      );
      expect(legacyConstructed).not.toHaveBeenCalled();
      const firstId = runtime!.threads.getState().mainThreadId;

      await act(async () => {
        runtime!.thread.composer.setText("first");
        runtime!.thread.composer.send();
      });
      await waitFor(() => expect(initialize).toHaveBeenCalledWith(firstId));
      await waitFor(() => expect(model.run).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(runtime!.threads.getState().threadIds).toContain(firstId),
      );

      await actSettled(() => runtime!.threads.getItemById(firstId)[action]());
      const nextId = runtime!.threads.getState().mainThreadId;
      expect(nextId).not.toBe(firstId);
      expect(runtime!.threads.mainItem.getState().status).toBe("new");
      expect(runtime!.thread).toBe(runtime!.threads.main);

      await act(async () => {
        runtime!.thread.composer.setText("next");
        runtime!.thread.composer.send();
      });
      await waitFor(() => expect(initialize).toHaveBeenCalledWith(nextId));
      await waitFor(() => expect(model.run).toHaveBeenCalledTimes(2));
      expect(runtime!.thread.getState().threadId).toBe(nextId);
    },
  );

  it.each(["delete", "detach"] as const)(
    "tears down a thread's hosted runtime on %s without unmounting the main thread",
    async (action) => {
      const adapter = new InMemoryThreadListAdapter();
      const model = {
        run: vi.fn(async (_args: Parameters<ChatModelAdapter["run"]>[0]) => ({
          content: [],
        })),
      };
      const mounts: string[] = [];
      const cleanups: string[] = [];
      let runtime: AssistantRuntime | undefined;
      const App = () => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: function useThreadRuntime() {
            const id = useAui().threadListItem.getState().id;
            useEffect(() => {
              mounts.push(id);
              return () => {
                cleanups.push(id);
              };
            }, [id]);
            return useLocalRuntime(model);
          },
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        );
      };
      render(<App />);
      await waitFor(() =>
        expect(runtime!.threads.getState().isLoading).toBe(false),
      );
      expect(legacyConstructed).not.toHaveBeenCalled();
      const firstId = runtime!.threads.getState().mainThreadId;

      await act(async () => {
        runtime!.thread.composer.setText("first");
        runtime!.thread.composer.send();
      });
      await waitFor(() => expect(model.run).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(runtime!.threads.getState().threadIds).toContain(firstId),
      );

      await actSettled(() => runtime!.threads.switchToNewThread());
      const mainId = runtime!.threads.getState().mainThreadId;
      expect(mainId).not.toBe(firstId);
      await act(async () => {
        runtime!.thread.composer.setText("second");
        runtime!.thread.composer.send();
      });
      await waitFor(() => expect(model.run).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(runtime!.threads.getState().threadIds).toContain(mainId),
      );
      await waitFor(() => expect(mounts).toContain(mainId));
      const firstCleanups = cleanups.filter((id) => id === firstId).length;
      const mainCleanups = cleanups.filter((id) => id === mainId).length;
      expect(mounts.filter((id) => id === firstId).length).toBeGreaterThan(
        firstCleanups,
      );

      await act(async () => {
        await runtime!.threads.getItemById(firstId)[action]();
      });
      await waitFor(() =>
        expect(cleanups.filter((id) => id === firstId).length).toBeGreaterThan(
          firstCleanups,
        ),
      );
      expect(cleanups.filter((id) => id === mainId)).toHaveLength(mainCleanups);
      expect(runtime!.threads.getState().mainThreadId).toBe(mainId);
    },
  );

  it("switches to a new thread before unmounting the main thread, and leaves the new thread mounted", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [{ status: "regular" as const, remoteId: "thread-a" }],
      })),
    });
    const model = { run: vi.fn(async () => ({ content: [] })) };
    let runtime!: AssistantRuntime;
    let aui!: ReturnType<typeof useAui>;
    const Capture = () => {
      aui = useAui();
      return null;
    };
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: function useThreadRuntime() {
          return useLocalRuntime(model);
        },
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Capture />
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await actSettled(() => runtime.threads.getLoadThreadsPromise());
    await actSettled(() => runtime.threads.switchToThread("thread-a"));

    await act(async () => {
      await runtime.threads.getItemById("thread-a").unmount();
    });
    await waitFor(() =>
      expect(runtime.threads.getItemById("thread-a").getState().isMounted).toBe(
        false,
      ),
    );
    expect(runtime.threads.getState().mainThreadId).not.toBe("thread-a");
    expect(runtime.threads.getState().threadIds).toEqual(["thread-a"]);

    const newThreadId = runtime.threads.getState().mainThreadId;
    const unhandled = vi.fn();
    const error = vi.spyOn(console, "error");
    process.on("unhandledRejection", unhandled);
    try {
      await act(async () => {
        await runtime.threads.getItemById(newThreadId).unmount();
        aui.threads.item({ id: newThreadId }).unmount();
        aui.threads.item({ id: newThreadId }).detach();
      });
      // Node reports an unhandled rejection once the microtasks drain.
      await new Promise((resolve) => setTimeout(resolve));
    } finally {
      process.off("unhandledRejection", unhandled);
    }

    expect(unhandled).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(runtime.threads.getState().mainThreadId).toBe(newThreadId);
    expect(runtime.threads.getItemById(newThreadId).getState().isMounted).toBe(
      true,
    );
  });

  it.each(["unmount", "detach"] as const)(
    "stops a listed thread's runtime on the store item's %s() and keeps it listed",
    async (method) => {
      const adapter = makeAdapter({
        list: vi.fn(async () => ({
          threads: [
            { status: "regular" as const, remoteId: "thread-a" },
            { status: "regular" as const, remoteId: "thread-b" },
          ],
        })),
      });
      const model = { run: vi.fn(async () => ({ content: [] })) };
      let runtime!: AssistantRuntime;
      let aui!: ReturnType<typeof useAui>;
      const Capture = () => {
        aui = useAui();
        return null;
      };
      const App = () => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: function useThreadRuntime() {
            return useLocalRuntime(model);
          },
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            <Capture />
          </AssistantRuntimeProvider>
        );
      };
      render(<App />);
      const threadCore = () =>
        (
          runtime.threads.getById("thread-a") as ThreadRuntimeImpl
        ).__internal_threadBinding.getState();
      await actSettled(() => runtime.threads.getLoadThreadsPromise());
      await actSettled(() => runtime.threads.switchToThread("thread-a"));
      await actSettled(() => runtime.threads.switchToThread("thread-b"));
      expect(threadCore()).not.toBe(EMPTY_THREAD_CORE);

      await act(async () => {
        aui.threads.item({ id: "thread-a" })[method]();
      });
      await waitFor(() => expect(threadCore()).toBe(EMPTY_THREAD_CORE));
      expect(runtime.threads.getState().threadIds).toEqual([
        "thread-a",
        "thread-b",
      ]);
    },
  );

  it.each(["unmount", "detach"] as const)(
    "reports a failed %s() on the store item instead of leaving it unhandled",
    async (method) => {
      const failure = new Error("detach failed");
      vi.spyOn(
        ClientThreadListRuntimeCore.prototype,
        "detach",
      ).mockRejectedValue(failure);
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      let runtime!: AssistantRuntime;
      let aui!: ReturnType<typeof useAui>;
      const Capture = () => {
        aui = useAui();
        return null;
      };
      const App = () => {
        runtime = useRemoteThreadListRuntime({
          adapter: makeAdapter(),
          runtimeHook: useEmptyThreadRuntime,
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            <Capture />
          </AssistantRuntimeProvider>
        );
      };
      render(<App />);
      await actSettled(() => runtime.threads.getLoadThreadsPromise());

      const unhandled = vi.fn();
      process.on("unhandledRejection", unhandled);
      try {
        await act(async () => {
          aui.threads.item("main")[method]();
        });
        await new Promise((resolve) => setTimeout(resolve));
      } finally {
        process.off("unhandledRejection", unhandled);
      }

      expect(unhandled).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledWith(
        `[assistant-ui] thread list ${method} failed:`,
        failure,
      );
    },
  );

  it("reports a listed thread as mounted only while it has a hosted runtime", async () => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [
          { status: "regular" as const, remoteId: "thread-a" },
          { status: "regular" as const, remoteId: "thread-b" },
        ],
      })),
    });
    let runtime!: AssistantRuntime;
    let aui!: ReturnType<typeof useAui>;
    const Capture = () => {
      aui = useAui();
      return null;
    };
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: useEmptyThreadRuntime,
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Capture />
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    const mountedIds = () =>
      aui.threads
        .getState()
        .threadItems.filter((item) => item.isMounted)
        .map((item) => item.id)
        .filter((id) => id === "thread-a" || id === "thread-b");

    await actSettled(() => runtime.threads.getLoadThreadsPromise());
    await waitFor(() =>
      expect(aui.threads.getState().threadIds).toEqual([
        "thread-a",
        "thread-b",
      ]),
    );
    expect(mountedIds()).toEqual([]);

    await actSettled(() => runtime.threads.switchToThread("thread-a"));
    await waitFor(() => expect(mountedIds()).toEqual(["thread-a"]));

    await actSettled(() => runtime.threads.switchToThread("thread-b"));
    await waitFor(() => expect(mountedIds()).toEqual(["thread-a", "thread-b"]));

    await act(async () => {
      await runtime.threads.getItemById("thread-a").detach();
    });
    await waitFor(() => expect(mountedIds()).toEqual(["thread-b"]));
    expect(aui.threads.getState().threadIds).toContain("thread-a");
  });

  describe("reloadMainThread", () => {
    const mountListedThread = async () => {
      const adapter = makeAdapter({
        list: vi.fn(async () => ({
          threads: [{ status: "regular" as const, remoteId: "thread-a" }],
        })),
      });
      const model = { run: vi.fn(async () => ({ content: [] })) };
      let runtime: AssistantRuntime | undefined;
      const App = () => {
        runtime = useRemoteThreadListRuntime({
          adapter,
          runtimeHook: function useThreadRuntime() {
            return useLocalRuntime(model);
          },
        });
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            {null}
          </AssistantRuntimeProvider>
        );
      };
      render(<App />);
      await actSettled(() => runtime!.threads.getLoadThreadsPromise());
      await actSettled(() => runtime!.threads.switchToThread("thread-a"));
      expect(runtime!.threads.getState().mainThreadId).toBe("thread-a");
      return runtime!;
    };

    it.each(["delete", "detach"] as const)(
      "resolves quietly when %s moves the main thread away mid-reload",
      async (action) => {
        const runtime = await mountListedThread();
        vi.spyOn(
          RemoteThreadListHookInstanceManager.prototype,
          "__internal_restartThreadRuntime",
        ).mockImplementationOnce(async () => {
          const item = runtime.threads.getItemById("thread-a");
          if (action === "delete") await item.delete();
          else item.detach();
          await waitFor(() =>
            expect(runtime.threads.getState().mainThreadId).not.toBe(
              "thread-a",
            ),
          );
          throw new Error("Thread was deleted before runtime was started");
        });

        await actSettled(() =>
          expect(runtime.threads.reloadMainThread()).resolves.toBeUndefined(),
        );
      },
    );

    it("surfaces a restart failure while the thread is still main", async () => {
      const runtime = await mountListedThread();
      vi.spyOn(
        RemoteThreadListHookInstanceManager.prototype,
        "__internal_restartThreadRuntime",
      ).mockRejectedValueOnce(new Error("boom"));

      await actSettled(() =>
        expect(runtime.threads.reloadMainThread()).rejects.toThrow("boom"),
      );
    });
  });

  it("serves a replacement adapter through unstable_useAdapters and warns when it only has unstable_Provider", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const makeHistory = () => ({
      load: vi.fn(async () => ({ messages: [] })),
      append: vi.fn(async () => {}),
    });
    const providedHistory = makeHistory();
    const suppliedHistory = makeHistory();
    const ProvidedHistory = ({ children }: { children?: ReactNode }) => (
      <RuntimeAdapterProvider adapters={{ history: providedHistory }}>
        {children}
      </RuntimeAdapterProvider>
    );
    const withBothFaces = Object.assign(new InMemoryThreadListAdapter(), {
      unstable_useAdapters: () => ({ history: suppliedHistory }),
      unstable_Provider: ProvidedHistory,
    });
    const providerOnly = Object.assign(new InMemoryThreadListAdapter(), {
      unstable_Provider: ProvidedHistory,
    });
    const model = { run: vi.fn(async () => ({ content: [] })) };
    const seen = new Map<string, RuntimeAdapters | null>();
    let runtime: AssistantRuntime | undefined;
    const App = ({ adapter }: { adapter: RemoteThreadListAdapter }) => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: function useThreadRuntime() {
          const id = useAui().threadListItem.getState().id;
          seen.set(id, useRuntimeAdapters());
          return useLocalRuntime(model);
        },
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    const { rerender } = render(
      <App adapter={new InMemoryThreadListAdapter()} />,
    );
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    const mainId = () => runtime!.threads.getState().mainThreadId;

    rerender(<App adapter={withBothFaces} />);
    await waitFor(() =>
      expect(seen.get(mainId())?.history).toBe(suppliedHistory),
    );

    rerender(<App adapter={providerOnly} />);
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        "[assistant-ui] useRemoteThreadListRuntime mounted with an adapter without unstable_Provider, so it ignores RemoteThreadListAdapter.unstable_Provider on this adapter. Expose unstable_useAdapters so per-thread history loads.",
      ),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(seen.get(mainId())?.history).not.toBe(providedHistory);
    expect(legacyConstructed).not.toHaveBeenCalled();
  });

  it("runs the local storage adapter on the client with its per-thread history", async () => {
    const values = new Map<string, string>();
    const adapter = createLocalStorageAdapter({
      storage: {
        getItem: async (key) => values.get(key) ?? null,
        setItem: async (key, value) => {
          values.set(key, value);
        },
        removeItem: async (key) => {
          values.delete(key);
        },
      },
    });
    const model = { run: vi.fn(async () => ({ content: [] })) };
    const seen = new Map<string, RuntimeAdapters | null>();
    let runtime: AssistantRuntime | undefined;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: function useThreadRuntime() {
          const id = useAui().threadListItem.getState().id;
          seen.set(id, useRuntimeAdapters());
          return useLocalRuntime(model);
        },
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    expect(legacyConstructed).not.toHaveBeenCalled();
    const mainId = runtime!.threads.getState().mainThreadId;
    await waitFor(() => expect(seen.get(mainId)?.history).toBeDefined());
  });

  it("rebinds local storage history when the adapter switches storage", async () => {
    const createStore = () => {
      const values = new Map<string, string>();
      return {
        values,
        getItem: async (key: string) => values.get(key) ?? null,
        setItem: async (key: string, value: string) => {
          values.set(key, value);
        },
        removeItem: async (key: string) => {
          values.delete(key);
        },
      };
    };
    const firstStore = createStore();
    const secondStore = createStore();
    const first = createLocalStorageAdapter({ storage: firstStore });
    const second = createLocalStorageAdapter({ storage: secondStore });
    const model = { run: vi.fn(async () => ({ content: [] })) };
    const seen = new Map<string, RuntimeAdapters | null>();
    let runtime: AssistantRuntime | undefined;
    const App = ({ adapter }: { adapter: typeof first }) => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: function useThreadRuntime() {
          const id = useAui().threadListItem.getState().id;
          seen.set(id, useRuntimeAdapters());
          return useLocalRuntime(model);
        },
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    const { rerender } = render(<App adapter={first} />);
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    const mainId = runtime!.threads.getState().mainThreadId;
    await waitFor(() => expect(seen.get(mainId)?.history).toBeDefined());
    const firstHistory = seen.get(mainId)?.history;

    rerender(<App adapter={second} />);
    await waitFor(() =>
      expect(runtime!.threads.getState().isLoading).toBe(false),
    );
    expect(runtime!.threads.getState().mainThreadId).toBe(mainId);
    await waitFor(() =>
      expect(seen.get(mainId)?.history).not.toBe(firstHistory),
    );

    await act(async () => {
      runtime!.thread.append("hello");
    });
    await waitFor(() =>
      expect(
        [...secondStore.values.values()].some((value) =>
          value.includes("hello"),
        ),
      ).toBe(true),
    );
    expect(
      [...firstStore.values.values()].some((value) => value.includes("hello")),
    ).toBe(false);
  });

  it("uses the frozen class path when unstable_Provider is present", async () => {
    const adapter = Object.assign(new InMemoryThreadListAdapter(), {
      unstable_Provider: ({ children }: { children?: ReactNode }) => children,
    });
    const model = { run: vi.fn(async () => ({ content: [] })) };
    const App = () => {
      const runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: () => useLocalRuntime(model),
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    render(<App />);
    await waitFor(() => expect(legacyConstructed).toHaveBeenCalledTimes(1));
  });
});
