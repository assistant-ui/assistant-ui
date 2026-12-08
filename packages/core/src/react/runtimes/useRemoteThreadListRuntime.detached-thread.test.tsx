// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from "@testing-library/react";
import {
  useState,
  type Dispatch,
  type PropsWithChildren,
  type SetStateAction,
} from "react";
import { useAui } from "@assistant-ui/store";
import { afterEach, expect, it, vi } from "vitest";
import {
  actSettled,
  makeAdapter,
} from "../../tests/remote-thread-list-test-helpers";
import type { AssistantRuntime } from "../../runtime/api/assistant-runtime";
import { AssistantRuntimeProvider } from "../AssistantRuntimeProvider";
import { useExternalStoreRuntime } from "./useExternalStoreRuntime";
import { useRemoteThreadListRuntime } from "./useRemoteThreadListRuntime";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Provider = ({ children }: PropsWithChildren) => <>{children}</>;

type TestMessage = { id: string; role: "user"; content: string };
const MESSAGES: TestMessage[] = [{ id: "m", role: "user", content: "hello" }];

// Detach stops a thread's runtime and leaves it listed. A thread handle's
// subscriber (the cloud run lease tracker, an app's own) unsubscribes in an
// effect, after the runtime stopped; detach itself and a run that starts on
// another thread in between reach it. Detach notifies it once, as its thread
// is no longer mounted; the handle keeps reading the runtime it had.
it.each([true, false])(
  "keeps a thread handle on its runtime past its thread's detach while another thread runs (legacy provider: %s)",
  async (legacy) => {
    const setRunning = new Map<string, Dispatch<SetStateAction<boolean>>>();
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [
          { status: "regular" as const, remoteId: "detached" },
          { status: "regular" as const, remoteId: "other" },
          { status: "regular" as const, remoteId: "unmounted" },
        ],
      })),
      ...(legacy ? { unstable_Provider: Provider } : {}),
    });
    let runtime!: AssistantRuntime;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: function useThreadRuntime() {
          const remoteId = useAui().threadListItem.getState().remoteId;
          const [isRunning, updateRunning] = useState(false);
          if (remoteId !== undefined) setRunning.set(remoteId, updateRunning);
          return useExternalStoreRuntime({
            messages: MESSAGES,
            convertMessage: (message: TestMessage) => message,
            isRunning,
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
    // A fresh handle on a listed thread without a runtime resolves to the empty thread.
    const expectNoRuntime = (id: string) =>
      expect(runtime.threads.getById(id).getState().messages).toEqual([]);

    render(<App />);
    await actSettled(() => runtime.threads.getLoadThreadsPromise());
    await actSettled(() => runtime.threads.switchToThread("detached"));
    await actSettled(() => runtime.threads.switchToThread("other"));
    await waitFor(() => expect(setRunning.has("other")).toBe(true));
    expectNoRuntime("unmounted");
    expect(() => runtime.threads.getById("unknown")).toThrow(
      'Thread "unknown" not found.',
    );

    const detached = runtime.threads.getById("detached");
    const before = detached.getState();
    expect(before.messages).toHaveLength(1);
    expect(before.metadata.isMounted).toBe(true);
    const notified = vi.fn();
    const unsubscribe = detached.subscribe(notified);

    act(() => runtime.threads.getItemById("detached").detach());
    await waitFor(() => expectNoRuntime("detached"));
    expect(runtime.threads.getState().threadIds).toContain(
      runtime.threads.getItemById("detached").getState().id,
    );
    const afterDetach = detached.getState();
    expect(afterDetach.metadata.isMounted).toBe(false);
    expect(afterDetach.messages).toBe(before.messages);
    expect(notified).toHaveBeenCalledTimes(1);

    act(() => setRunning.get("other")!(true));
    await waitFor(() =>
      expect(runtime.threads.getItemById("other").getState().isRunning).toBe(
        true,
      ),
    );
    expect(notified).toHaveBeenCalledTimes(1);
    expect(detached.getState()).toBe(afterDetach);

    unsubscribe();
  },
);

// Detach changes no list state; only the thread's runtime stops. The thread
// list still tells its subscribers, so state they derive from a thread's
// runtime is read again.
it.each([true, false])(
  "tells thread list subscribers when detach stops a thread's runtime (legacy provider: %s)",
  async (legacy) => {
    const adapter = makeAdapter({
      list: vi.fn(async () => ({
        threads: [
          { status: "regular" as const, remoteId: "detached" },
          { status: "regular" as const, remoteId: "other" },
        ],
      })),
      ...(legacy ? { unstable_Provider: Provider } : {}),
    });
    let runtime!: AssistantRuntime;
    const App = () => {
      runtime = useRemoteThreadListRuntime({
        adapter,
        runtimeHook: function useThreadRuntime() {
          return useExternalStoreRuntime({
            messages: MESSAGES,
            convertMessage: (message: TestMessage) => message,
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

    render(<App />);
    await actSettled(() => runtime.threads.getLoadThreadsPromise());
    await actSettled(() => runtime.threads.switchToThread("detached"));
    await actSettled(() => runtime.threads.switchToThread("other"));
    await waitFor(() =>
      expect(
        runtime.threads.getById("detached").getState().messages,
      ).toHaveLength(1),
    );

    const notified = vi.fn();
    const unsubscribe = runtime.threads.subscribe(notified);
    await act(async () => {
      await runtime.threads.getItemById("detached").detach();
    });
    await waitFor(() =>
      expect(runtime.threads.getById("detached").getState().messages).toEqual(
        [],
      ),
    );
    await waitFor(() => expect(notified).toHaveBeenCalled());
    unsubscribe();
  },
);

// The legacy provider's core refuses to detach the new thread. The deprecated
// detach() returns nothing, so it logs that failure like the store's actions
// do instead of leaving it unhandled.
it("logs a failed detach() of the new thread on the legacy provider and leaves nothing unhandled", async () => {
  const adapter = makeAdapter({ unstable_Provider: Provider });
  let runtime!: AssistantRuntime;
  const App = () => {
    runtime = useRemoteThreadListRuntime({
      adapter,
      runtimeHook: function useThreadRuntime() {
        return useExternalStoreRuntime({
          messages: [] as TestMessage[],
          convertMessage: (message: TestMessage) => message,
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

  render(<App />);
  await actSettled(() => runtime.threads.getLoadThreadsPromise());
  const newThreadId = runtime.threads.getState().mainThreadId;
  expect(runtime.threads.getItemById(newThreadId).getState().status).toBe(
    "new",
  );

  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const unhandled = vi.fn();
  process.on("unhandledRejection", unhandled);
  try {
    act(() => runtime.threads.getItemById(newThreadId).detach());
    // Node reports an unhandled rejection once the microtasks drain.
    await waitFor(() => expect(error).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve));
  } finally {
    process.off("unhandledRejection", unhandled);
  }

  expect(unhandled).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledExactlyOnceWith(
    "[assistant-ui] thread list detach failed:",
    expect.objectContaining({
      message: `Thread "${newThreadId}" has status "new", so it cannot be detached.`,
    }),
  );
});
