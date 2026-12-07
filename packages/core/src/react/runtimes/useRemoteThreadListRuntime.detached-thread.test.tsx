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
import type { ThreadMessage } from "../../types/message";
import { AssistantRuntimeProvider } from "../AssistantRuntimeProvider";
import { useExternalStoreRuntime } from "./useExternalStoreRuntime";
import { useRemoteThreadListRuntime } from "./useRemoteThreadListRuntime";

afterEach(cleanup);

const Provider = ({ children }: PropsWithChildren) => <>{children}</>;

// Detach stops a thread's runtime and leaves it listed. A thread handle's
// subscriber (the cloud run lease tracker, an app's own) unsubscribes in an
// effect, after the runtime stopped; a run that starts on another thread in
// between notifies it.
it("keeps a thread handle subscribed past its thread's detach while another thread runs", async () => {
  const setRunning = new Map<string, Dispatch<SetStateAction<boolean>>>();
  const adapter = makeAdapter({
    list: vi.fn(async () => ({
      threads: [
        { status: "regular" as const, remoteId: "detached" },
        { status: "regular" as const, remoteId: "other" },
      ],
    })),
    unstable_Provider: Provider,
  });
  let runtime!: AssistantRuntime;
  const App = () => {
    runtime = useRemoteThreadListRuntime({
      adapter,
      runtimeHook: function useThreadRuntime() {
        const remoteId = useAui().threadListItem.getState().remoteId;
        const [isRunning, updateRunning] = useState(false);
        if (remoteId !== undefined) setRunning.set(remoteId, updateRunning);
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
  await actSettled(() => runtime.threads.switchToThread("detached"));
  await actSettled(() => runtime.threads.switchToThread("other"));
  await waitFor(() => expect(setRunning.has("other")).toBe(true));

  const detached = runtime.threads.getById("detached");
  const before = detached.getState();
  const notified = vi.fn();
  const unsubscribe = detached.subscribe(notified);

  act(() => runtime.threads.getItemById("detached").detach());
  // A fresh handle has no runtime to keep, so its lookup throws, as one for an unknown thread does.
  await waitFor(() =>
    expect(() => runtime.threads.getById("detached").getState()).toThrow(),
  );
  expect(() => runtime.threads.getById("unknown").getState()).toThrow();
  expect(runtime.threads.getState().threadIds).toContain(
    runtime.threads.getItemById("detached").getState().id,
  );

  notified.mockClear();
  act(() => setRunning.get("other")!(true));
  await waitFor(() =>
    expect(runtime.threads.getItemById("other").getState().isRunning).toBe(
      true,
    ),
  );
  expect(notified).not.toHaveBeenCalled();
  expect(detached.getState().threadId).toBe(before.threadId);

  unsubscribe();
});
