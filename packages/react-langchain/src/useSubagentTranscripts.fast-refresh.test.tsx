// @vitest-environment jsdom

import { act, useMemo, useSyncExternalStore } from "react";
import { installFastRefresh } from "@assistant-ui/x-react18/testing";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import type { LangChainBaseMessage, UIMessage } from "./types";

const { mockUseChannel, mockUseMessages } = vi.hoisted(() => ({
  mockUseChannel: vi.fn(),
  mockUseMessages: vi.fn(),
}));

vi.mock("@langchain/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@langchain/react")>()),
  useChannel: mockUseChannel,
  useMessages: mockUseMessages,
}));

const { rendererState, fiberRoots, scheduleRefresh } = installFastRefresh(vi);
const { cleanup, render, waitFor } = await import("@testing-library/react");
const { useSubagentTranscripts } = await import("./useSubagentTranscripts");

afterEach(() => {
  cleanup();
  rendererState.current?.setRefreshHandler(() => undefined);
  fiberRoots.clear();
});
afterAll(() => vi.unstubAllGlobals());

it("keeps a live subagent's subscription and streaming timing through Fast Refresh, then stops reading on unmount", async () => {
  const listeners = new Set<() => void>();
  let messages: LangChainBaseMessage[] = [
    { id: "message-one", _getType: () => "ai", content: "partial" },
  ];
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const getSnapshot = () => messages;
  mockUseMessages.mockImplementation(function useFakeMessages() {
    return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  });
  const noEvents: unknown[] = [];
  mockUseChannel.mockReturnValue(noEvents);
  const snapshot = (status: "running" | "complete") => ({
    id: "task-one",
    name: "researcher",
    namespace: ["tools:task-one"],
    status,
    parentId: null,
    depth: 1,
    startedAt: new Date(1_000),
    completedAt: status === "complete" ? new Date(4_000) : null,
  });
  const stream = {
    subagents: new Map([["task-one", snapshot("running")]]),
  };
  const uiMaps = new Set<Map<string, UIMessage[]>>();
  let transcript:
    | ReturnType<typeof useSubagentTranscripts>["transcripts"]
    | undefined;
  let rendered: string | undefined;
  const host = (name: string) => () => {
    const uiMessagesByParent = useMemo(
      () => new Map<string, UIMessage[]>(),
      [],
    );
    uiMaps.add(uiMessagesByParent);
    rendered = name;
    transcript = useSubagentTranscripts(
      stream as never,
      uiMessagesByParent,
    ).transcripts;
    return null;
  };
  const Before = host("before");
  const After = host("after");
  const view = render(<Before />);

  await waitFor(() => expect(transcript?.has("task-one")).toBe(true));
  expect(listeners.size).toBe(1);
  await act(async () => {
    messages = [
      { id: "message-one", _getType: () => "ai", content: "partial answer" },
    ];
    for (const listener of listeners) listener();
  });

  await scheduleRefresh(Before, After, act);
  await act(async () => {});

  expect(rendered).toBe("after");
  expect(uiMaps.size).toBeGreaterThan(1);
  expect(listeners.size).toBe(1);

  stream.subagents = new Map([["task-one", snapshot("complete")]]);
  view.rerender(<After />);
  await waitFor(() =>
    expect(
      transcript?.get("task-one")?.messages[0]?.metadata?.timing,
    ).toMatchObject({
      totalChunks: 2,
    }),
  );

  view.unmount();
  await act(async () => {});
  expect(listeners.size).toBe(0);
});
