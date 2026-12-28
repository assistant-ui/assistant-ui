// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  AssistantRuntimeProvider,
  useAssistantTool,
} from "@assistant-ui/core/react";
import type { AssistantRuntime } from "@assistant-ui/core";
import type { AdkEvent, AdkMessage } from "./types";
import { useAdkRuntime } from "./useAdkRuntime";

const callsEvent = (names: Record<string, string>): AdkEvent => ({
  id: "calls",
  invocationId: "run-1",
  author: "agent",
  longRunningToolIds: Object.keys(names),
  content: {
    role: "model",
    parts: Object.entries(names).map(([id, name]) => ({
      functionCall: { id, name, args: {} },
    })),
  },
});

/** The agent's run has ended and `lookup` runs in the browser. */
const startLookup = async (
  names: Record<string, string>,
  options: { honorsAbort?: boolean; autoCancelPendingToolCalls?: boolean } = {},
) => {
  const { honorsAbort = false, ...runtimeOptions } = options;
  const sent: AdkMessage[][] = [];
  const stream = vi.fn(async function* (messages: AdkMessage[]) {
    sent.push(messages);
    if (sent.length === 1) yield callsEvent(names);
  });
  const execute = vi.fn(
    (_args: unknown, { abortSignal }: { abortSignal: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        if (honorsAbort)
          abortSignal.addEventListener("abort", () =>
            reject(abortSignal.reason),
          );
      }),
  );
  const LookupTool = () => {
    useAssistantTool({
      toolName: "lookup",
      type: "frontend",
      parameters: { type: "object", properties: {} },
      execute,
    });
    return null;
  };
  let runtime!: AssistantRuntime;
  const App = () => {
    runtime = useAdkRuntime({
      stream,
      unstable_allowCancellation: true,
      ...runtimeOptions,
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <LookupTool />
      </AssistantRuntimeProvider>
    );
  };
  render(<App />);
  await act(async () => runtime.thread.append("hi"));
  await waitFor(() => expect(execute).toHaveBeenCalledOnce());
  const stop = async () => {
    await act(async () => runtime.thread.cancelRun());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };
  return { runtime, sent, stop };
};

it.each([
  { tool: "ignores", honorsAbort: false, autoCancelPendingToolCalls: true },
  { tool: "honors", honorsAbort: true, autoCancelPendingToolCalls: true },
  { tool: "honors", honorsAbort: true, autoCancelPendingToolCalls: false },
])(
  "ends the turn on Stop while a frontend tool that $tool the signal runs (auto-cancel: $autoCancelPendingToolCalls)",
  async ({ tool: _tool, ...options }) => {
    const { runtime, sent, stop } = await startLookup(
      { c1: "lookup" },
      options,
    );
    await stop();
    expect(sent).toHaveLength(1);
    expect(runtime.thread.getState().isRunning).toBe(false);

    await act(async () => runtime.thread.append("next"));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toEqual([
      expect.objectContaining({
        type: "tool",
        tool_call_id: "c1",
        status: "error",
      }),
      expect.objectContaining({ type: "human" }),
    ]);
  },
);

it("continues once the user answers a call that Stop left open", async () => {
  const { runtime, sent, stop } = await startLookup({
    c1: "lookup",
    c2: "ask_user",
  });
  await stop();
  expect(sent).toHaveLength(1);

  act(() =>
    runtime.thread
      .getMessageByIndex(1)
      .getMessagePartByToolCallId("c2")
      .addToolResult("yes"),
  );
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ tool_call_id: "c2", status: "success" }),
  ]);
});

it("continues with both results when the user answers before the cancellation arrives", async () => {
  const { runtime, sent } = await startLookup({ c1: "lookup", c2: "ask_user" });
  await act(async () => {
    runtime.thread.cancelRun();
    runtime.thread
      .getMessageByIndex(1)
      .getMessagePartByToolCallId("c2")
      .addToolResult("yes");
  });
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toEqual([
    expect.objectContaining({ tool_call_id: "c1" }),
    expect.objectContaining({ tool_call_id: "c2" }),
  ]);
});
