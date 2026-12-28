// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { HttpAgent } from "@ag-ui/client";
import {
  AssistantRuntimeProvider,
  useAssistantTool,
} from "@assistant-ui/core/react";
import type { AssistantRuntime } from "@assistant-ui/core";
import { useAgUiRuntime } from "./useAgUiRuntime";

type Subscriber = Record<string, ((payload: any) => void) | undefined>;

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

/** The agent's run has ended and `lookup` runs in the browser. */
const startLookup = async (
  names: Record<string, string>,
  options: { honorsAbort?: boolean; autoCancelPendingToolCalls?: boolean } = {},
) => {
  const { honorsAbort = false, ...runtimeOptions } = options;
  const sent: { role: string; toolCallId?: string; error?: string }[][] = [];
  const runAgent = vi.fn(
    async (input: { messages: (typeof sent)[number] }, on: Subscriber) => {
      sent.push(input.messages);
      if (sent.length === 1) {
        for (const [toolCallId, toolCallName] of Object.entries(names)) {
          on.onToolCallStartEvent?.({
            event: { type: "TOOL_CALL_START", toolCallId, toolCallName },
          });
          on.onToolCallArgsEvent?.({
            event: { type: "TOOL_CALL_ARGS", toolCallId, delta: "{}" },
          });
          on.onToolCallEndEvent?.({
            event: { type: "TOOL_CALL_END", toolCallId },
          });
        }
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      on.onRunFinishedEvent?.({
        event: { type: "RUN_FINISHED", runId: `run-${sent.length}` },
      });
      on.onRunFinalized?.(undefined);
    },
  );
  const agent = { runAgent, abortRun: vi.fn() } as unknown as HttpAgent;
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
    runtime = useAgUiRuntime({ agent, ...runtimeOptions });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <LookupTool />
      </AssistantRuntimeProvider>
    );
  };
  render(<App />);
  await flush();
  await act(async () => runtime.thread.append("hi"));
  await waitFor(() => expect(execute).toHaveBeenCalledOnce());
  const stop = async () => {
    await act(async () => runtime.thread.cancelRun());
    await flush();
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
    expect(sent[1]!.slice(-2)).toEqual([
      expect.objectContaining({
        role: "tool",
        toolCallId: "c1",
        error: expect.any(String),
      }),
      expect.objectContaining({ role: "user", content: "next" }),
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
  expect(sent[1]!.slice(-2)).toEqual([
    expect.objectContaining({ role: "tool", toolCallId: "c1" }),
    expect.objectContaining({ role: "tool", toolCallId: "c2" }),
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
  expect(sent[1]!.slice(-2)).toEqual([
    expect.objectContaining({ toolCallId: "c1" }),
    expect.objectContaining({ toolCallId: "c2" }),
  ]);
});
