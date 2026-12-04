// @vitest-environment jsdom

import { act, type ReactNode } from "react";
import { installFastRefresh } from "@assistant-ui/x-react18/testing";
import { afterAll, afterEach, expect, it, vi } from "vitest";

const { scheduleRefresh } = installFastRefresh(vi);
const { cleanup, render, waitFor } = await import("@testing-library/react");
const { AssistantRuntimeProvider } = await import("@assistant-ui/core/react");
const { useChatRuntime } = await import("./useChatRuntime");
const { createCancellableTransport, createStreamHarness } =
  await import("./__tests__/controlled-transport");

afterEach(cleanup);
afterAll(() => vi.unstubAllGlobals());

it("keeps a running thread across a Fast Refresh of its host and aborts it on unmount", async () => {
  const { transport, getCancelCount } = createCancellableTransport();
  const { Probe, send, isRunning, client } = createStreamHarness();
  const runtimes: unknown[] = [];
  let rendered: string | undefined;
  const createHost =
    (name: string) =>
    ({ children }: { children: ReactNode }) => {
      rendered = name;
      const runtime = useChatRuntime({ transport });
      runtimes.push(runtime);
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {children}
        </AssistantRuntimeProvider>
      );
    };
  const Before = createHost("before");
  const After = createHost("after");

  const view = render(
    <Before>
      <Probe />
    </Before>,
  );
  await act(async () => send());
  await waitFor(() => expect(isRunning()).toBe(true));
  const runtime = runtimes.at(-1);
  const threadId = client().threads.getState().mainThreadId;
  const messages = client().thread.getState().messages;
  const error = vi.spyOn(console, "error");

  await scheduleRefresh(Before, After, act);
  await act(async () => {});

  expect(rendered).toBe("after");
  expect(runtimes.at(-1)).toBe(runtime);
  expect(isRunning()).toBe(true);
  expect(getCancelCount()).toBe(0);
  expect(client().threads.getState().mainThreadId).toBe(threadId);
  expect(client().thread.getState().messages).toEqual(messages);
  expect(error).not.toHaveBeenCalled();

  view.unmount();
  await waitFor(() => expect(getCancelCount()).toBe(1));
});
