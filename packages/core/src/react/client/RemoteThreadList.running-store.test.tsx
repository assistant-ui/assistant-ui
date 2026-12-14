// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import { flushTapSync, resource } from "@assistant-ui/tap";
import { AuiProvider, useAui } from "@assistant-ui/store";
import { AuiConfig, createAssistantClient } from "@assistant-ui/store/client";
import { expect, it, vi } from "vitest";
import { makeAdapter } from "../../tests/remote-thread-list-test-helpers";
import type { ThreadMessage } from "../../types/message";
import { RemoteThreadList } from "./RemoteThreadList";
import { useExternalStoreRuntime } from "../runtimes/useExternalStoreRuntime";
import { ClientThreadListRuntimeCore } from "../runtimes/remote-thread-list-client/ClientThreadListRuntimeCore";

const threadState = { isRunning: false, messages: [] };
const composer = { getState: () => ({}) };
const suggestions = { getState: () => ({ suggestions: [] }) };
const StubThread = resource(() => ({
  getState: () => threadState,
  composer: () => composer,
  suggestions: () => suggestions,
}));

// A store kept as a class instance reads through its own `this`, which a
// detached method reference loses.
class RunningStore {
  private readonly listeners = new Set<() => void>();
  private running = new Set<string>(["other"]);

  public getSnapshot() {
    return this.running;
  }

  public subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public set(running: string[]) {
    this.running = new Set(running);
    for (const listener of this.listeners) listener();
  }
}

it("reads and subscribes to a running store held as a class instance", async () => {
  const store = new RunningStore();
  const adapter = makeAdapter({
    list: vi.fn(async () => ({
      threads: [{ status: "regular" as const, remoteId: "other" }],
    })),
    unstable_runningThreads: store,
  });
  let facade!: ClientThreadListRuntimeCore;
  const handle = createAssistantClient(
    AuiConfig({
      threads: RemoteThreadList({
        adapter,
        __internal_initialThreadIdSeed: "test",
        __internal_ensureThread: (item) => facade.__internal_ensureThread(item),
        thread: () => StubThread() as never,
      }),
    }),
  );
  facade = new ClientThreadListRuntimeCore(
    "test",
    handle,
    function useThreadRuntime() {
      useAui().threadListItem.getState().id;
      return useExternalStoreRuntime<ThreadMessage>({
        messages: [],
        isRunning: false,
        onNew: async () => {},
      });
    },
  );
  handle.subscribe(() => {});
  const view = render(
    <AuiProvider value={handle.getClient()}>
      <facade.__internal_RenderComponent />
    </AuiProvider>,
  );
  await handle.getClient().threads.getLoadThreadsPromise();
  flushTapSync(() => {});

  const item = () =>
    handle
      .getClient()
      .threads.getState()
      .threadItems.find((thread) => thread.remoteId === "other");
  // The backend runs a thread this session never mounted, so only the store
  // can report it.
  await waitFor(() => expect(item()?.isRunning).toBe(true));
  expect(facade.unstable_isThreadRunning("other")).toBe(true);

  act(() => store.set([]));

  await waitFor(() => expect(item()?.isRunning).toBe(false));
  expect(facade.unstable_isThreadRunning("other")).toBe(false);

  view.unmount();
  facade.__internal_dispose();
  handle.destroy();
});
