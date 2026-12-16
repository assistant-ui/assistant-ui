// @vitest-environment jsdom

import { act, useEffect } from "react";
import { installFastRefresh } from "@assistant-ui/x-react18/testing";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import {
  AssistantRuntimeProvider,
  useCloudThreadListAdapter,
  useRemoteThreadListRuntime,
} from "@assistant-ui/core/react";
import { useStreamRuntime } from "./useStreamRuntime";
import { useLangChainStream } from "./hooks";

const { rendererState, fiberRoots, scheduleRefresh } = installFastRefresh(vi);
const { cleanup, render, waitFor } = await import("@testing-library/react");

afterEach(() => {
  cleanup();
  rendererState.current!.setRefreshHandler(() => undefined);
  fiberRoots.clear();
});
afterAll(() => vi.unstubAllGlobals());

it("replays hosted setup without executing a pending headless tool twice on Fast Refresh", async () => {
  const execute = vi.fn(() => new Promise<unknown>(() => {}));
  const tools = [{ tool: { name: "lookup" }, execute }];
  const interrupt = {
    id: "interrupt-one",
    value: {
      type: "tool",
      toolCall: { id: "call-one", name: "lookup", args: { query: "hello" } },
    },
  };
  const transport = {
    stream: async () =>
      (async function* () {
        yield {
          event: "values",
          data: { messages: [], __interrupt__: [interrupt] },
        };
      })(),
  };
  const setup = vi.fn();
  let runtime!: ReturnType<typeof useStreamRuntime>;
  let stream: ReturnType<typeof useLangChainStream>;
  const Probe = () => {
    stream = useLangChainStream();
    return null;
  };
  let rendered = "";
  const host = (name: string) => () => {
    rendered = name;
    const adapter = useCloudThreadListAdapter({
      create: async () => ({ externalId: "thread-one" }),
    });
    runtime = useRemoteThreadListRuntime({
      adapter,
      runtimeHook: function useHostedStreamRuntime() {
        useEffect(() => {
          setup(name);
        }, []);
        return useStreamRuntime({ transport, tools });
      },
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <Probe />
      </AssistantRuntimeProvider>
    );
  };
  const Before = host("before");
  const After = host("after");
  const view = render(<Before />);
  await act(async () => {
    runtime.thread.append({
      role: "user",
      content: [{ type: "text", text: "hello" }],
    });
  });
  await waitFor(() => expect(execute).toHaveBeenCalledOnce());
  expect(execute).toHaveBeenCalledWith({ query: "hello" });
  expect(setup).toHaveBeenLastCalledWith("before");
  view.rerender(<Before />);
  await act(async () => {});
  expect(setup).toHaveBeenCalledOnce();
  expect(execute).toHaveBeenCalledOnce();
  const originalRuntime = runtime;
  const submit = stream!.submit;
  const threadId = runtime.threads.getState().mainThreadId;

  await scheduleRefresh(Before, After, act);
  await act(async () => {});

  expect(rendered).toBe("after");
  expect(runtime).toBe(originalRuntime);
  expect(runtime.threads.getState().mainThreadId).toBe(threadId);
  expect(stream!.values).toMatchObject({ __interrupt__: [interrupt] });
  expect(stream!.submit).toBe(submit);
  expect(execute).toHaveBeenCalledOnce();
  expect(setup).toHaveBeenCalledTimes(2);
  expect(setup).toHaveBeenLastCalledWith("after");
  view.unmount();
});
