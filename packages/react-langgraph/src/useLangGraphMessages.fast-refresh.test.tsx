// @vitest-environment jsdom

import { act, StrictMode, useEffect } from "react";
import { installFastRefresh } from "@assistant-ui/x-react18/testing";
import { afterAll, afterEach, expect, it, vi } from "vitest";

const { rendererState, fiberRoots, scheduleRefresh } = installFastRefresh(vi);
const { cleanup, render, waitFor } = await import("@testing-library/react");
const { useLangGraphMessages } = await import("./useLangGraphMessages");
const { appendLangChainChunk } = await import("./appendLangChainChunk");

afterEach(() => {
  cleanup();
  rendererState.current?.setRefreshHandler(() => undefined);
  fiberRoots.clear();
});
afterAll(() => vi.unstubAllGlobals());

const refresh = async (Before: unknown, After: unknown) => {
  await scheduleRefresh(Before, After, act);
  await act(async () => {});
};

it("keeps a direct useLangGraphMessages stream through Fast Refresh and cancels on unmount", async () => {
  let signal: AbortSignal | undefined;
  let send: (() => void) | undefined;
  let rendered: string | undefined;
  const stream = vi.fn((_messages, config: { abortSignal: AbortSignal }) => {
    signal = config.abortSignal;
    return new Promise<never>(() => {});
  });
  const host = (name: string) => () => {
    rendered = name;
    const { sendMessage } = useLangGraphMessages({
      stream: stream as never,
      appendMessage: appendLangChainChunk,
    });
    send = () => {
      void sendMessage([{ type: "human", content: "hello" }], {});
    };
    return null;
  };
  const Before = host("before");
  const After = host("after");
  const view = render(<Before />);

  act(() => send!());
  await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));
  expect(signal!.aborted).toBe(false);

  await refresh(Before, After);
  expect(rendered).toBe("after");
  expect(signal!.aborted).toBe(false);
  expect(stream).toHaveBeenCalledTimes(1);

  view.unmount();
  await act(async () => {});
  expect(signal!.aborted).toBe(true);
});

it("keeps a stream started during StrictMode's effect replay", async () => {
  let signal: AbortSignal | undefined;
  let launched = false;
  const stream = vi.fn((_messages, config: { abortSignal: AbortSignal }) => {
    signal = config.abortSignal;
    return new Promise<never>(() => {});
  });
  const Host = () => {
    const { sendMessage } = useLangGraphMessages({
      stream: stream as never,
      appendMessage: appendLangChainChunk,
    });
    useEffect(() => {
      if (launched) return;
      launched = true;
      void sendMessage([{ type: "human", content: "hello" }], {});
    }, [sendMessage]);
    return null;
  };
  const view = render(
    <StrictMode>
      <Host />
    </StrictMode>,
  );
  await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));
  expect(signal!.aborted).toBe(false);
  view.unmount();
  await act(async () => {});
  expect(signal!.aborted).toBe(true);
});
