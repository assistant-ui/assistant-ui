// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from "@testing-library/react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { useAui } from "@assistant-ui/store";
import { afterEach, expect, it, vi } from "vitest";
import {
  actSettled,
  makeAdapter,
} from "../../../tests/remote-thread-list-test-helpers";
import type { AssistantRuntime } from "../../../runtime/api/assistant-runtime";
import type { ThreadMessage } from "../../../types/message";
import { AssistantRuntimeProvider } from "../../AssistantRuntimeProvider";
import { useExternalStoreRuntime } from "../useExternalStoreRuntime";
import { useRemoteThreadListRuntime } from "../useRemoteThreadListRuntime";

afterEach(cleanup);

// A thread handle's subscriber (the cloud run lease tracker, an app's own)
// unsubscribes in an effect, after the thread has left the list. A run that
// starts or ends on another thread in between notifies it.
it("keeps a thread handle subscribed past its thread's removal while another thread runs", async () => {
  const setRunning = new Map<string, Dispatch<SetStateAction<boolean>>>();
  const adapter = makeAdapter({
    list: vi.fn(async () => ({
      threads: [{ status: "regular" as const, remoteId: "other" }],
    })),
    initialize: vi.fn(async (id: string) => ({ remoteId: `remote-${id}` })),
  });
  let runtime!: AssistantRuntime;
  const App = () => {
    runtime = useRemoteThreadListRuntime({
      adapter,
      runtimeHook: function useThreadRuntime() {
        const id = useAui().threadListItem.getState().id;
        const [isRunning, updateRunning] = useState(false);
        setRunning.set(id, updateRunning);
        return useExternalStoreRuntime<ThreadMessage>({
          messages: [],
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
  render(<App />);
  await actSettled(() => runtime.threads.getLoadThreadsPromise());
  const removedId = runtime.threads.getState().mainThreadId;
  await actSettled(() => runtime.threads.getItemById(removedId).initialize());
  await actSettled(() => runtime.threads.switchToThread("other"));
  await waitFor(() => expect(setRunning.has("other")).toBe(true));

  const removed = runtime.threads.getById(removedId);
  const before = removed.getState();
  const notified = vi.fn();
  const unsubscribe = removed.subscribe(notified);

  await actSettled(() => runtime.threads.getItemById(removedId).delete());
  expect(runtime.threads.getState().threadIds).not.toContain(removedId);

  notified.mockClear();
  act(() => setRunning.get("other")!(true));
  await waitFor(() =>
    expect(runtime.threads.getItemById("other").getState().isRunning).toBe(
      true,
    ),
  );
  expect(notified).not.toHaveBeenCalled();
  expect(removed.getState().threadId).toBe(before.threadId);

  unsubscribe();
});
