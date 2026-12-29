// @vitest-environment jsdom

import { act, render, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";
import {
  AssistantRuntimeProvider,
  useAssistantTool,
} from "@assistant-ui/core/react";
import type { AssistantRuntime } from "@assistant-ui/core";
import type { AdkEvent, AdkMessage } from "./types";
import { useAdkRuntime } from "./useAdkRuntime";

const callsEvent = (names: Record<string, string>, run = 1): AdkEvent => ({
  id: `calls-${run}`,
  invocationId: `run-${run}`,
  author: "agent",
  longRunningToolIds: Object.keys(names),
  content: {
    role: "model",
    parts: Object.entries(names).map(([id, name]) => ({
      functionCall: { id, name, args: {} },
    })),
  },
});

/** The agent's last run has ended and `lookup` runs in the browser. */
const startLookup = async (
  runs: Record<string, string> | Record<string, string>[],
  options: {
    honorsAbort?: boolean;
    autoCancelPendingToolCalls?: boolean;
    /** What the agent calls in the third run. */
    thirdRun?: Record<string, string>;
    /** The run that throws, before its first event unless `afterEvent`. */
    failure?: { run: number; afterEvent?: boolean };
  } = {},
) => {
  const { honorsAbort = false, thirdRun, failure, ...runtimeOptions } = options;
  if (failure) {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    onTestFinished(() => consoleError.mockRestore());
  }
  const runCalls = [runs].flat();
  const sent: AdkMessage[][] = [];
  const stream = vi.fn(async function* (messages: AdkMessage[]) {
    sent.push(messages);
    if (sent.length === failure?.run) {
      if (failure.afterEvent)
        yield {
          id: "partial",
          invocationId: `run-${sent.length}`,
          author: "agent",
          content: { role: "model", parts: [{ text: "partial" }] },
        };
      throw new Error("request failed");
    }
    const calls = sent.length === 3 ? thirdRun : runCalls[sent.length - 1];
    if (calls) yield callsEvent(calls, sent.length);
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
  for (const [index] of runCalls.entries()) {
    await act(async () => runtime.thread.append("hi"));
    await waitFor(() => expect(sent).toHaveLength(index + 1));
  }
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

it("keeps the held result when Stop is called again", async () => {
  const { runtime, sent, stop } = await startLookup({ c1: "lookup" });
  await stop();
  await stop();
  expect(sent).toHaveLength(1);

  await act(async () => runtime.thread.append("next"));
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ type: "human" }),
  ]);
});

it("does not send the held result when a later run ends", async () => {
  const { runtime, sent, stop } = await startLookup(
    [{ c0: "ask_user" }, { c1: "lookup" }],
    { autoCancelPendingToolCalls: false },
  );
  await stop();
  expect(sent).toHaveLength(2);

  await act(async () =>
    runtime.thread
      .getMessageByIndex(1)
      .getMessagePartByToolCallId("c0")
      .addToolResult("yes"),
  );
  await waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));
  expect(sent).toHaveLength(3);
  expect(sent[2]).toEqual([expect.objectContaining({ tool_call_id: "c0" })]);

  await act(async () => runtime.thread.append("next"));
  await waitFor(() => expect(sent).toHaveLength(4));
  expect(sent[3]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ type: "human" }),
  ]);
});

it("keeps an answer that was finished when Stop ended another tool", async () => {
  const { runtime, sent, stop } = await startLookup({
    c1: "lookup",
    c2: "ask_user",
  });
  const answered = () =>
    runtime.thread.getMessageByIndex(1).getMessagePartByToolCallId("c2");
  await act(async () => answered().addToolResult("noon"));
  await stop();
  expect(sent).toHaveLength(1);
  expect(answered().getState()).toMatchObject({
    result: "noon",
    responseDeliveryStatus: "queued",
  });

  await act(async () => runtime.thread.append("next"));
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ tool_call_id: "c2", status: "success" }),
    expect.objectContaining({ type: "human" }),
  ]);
  expect(JSON.stringify(sent[1])).toContain("noon");
});

it("sends the answer to a later call that reuses the id of a stopped one", async () => {
  const { runtime, sent, stop } = await startLookup(
    { c1: "lookup" },
    { thirdRun: { c1: "ask_user" } },
  );
  const answer = (index: number, value: string) =>
    act(async () =>
      runtime.thread
        .getMessageByIndex(index)
        .getMessagePartByToolCallId("c1")
        .addToolResult(value),
    );
  // The call has its answer, so the tool that still runs reports nothing.
  await answer(1, "rain");
  await waitFor(() => expect(sent).toHaveLength(2));
  await stop();

  await act(async () => runtime.thread.append("go on"));
  await waitFor(() => expect(sent).toHaveLength(3));
  await waitFor(() =>
    expect(runtime.thread.getState().messages.at(-1)?.role).toBe("assistant"),
  );
  await answer(runtime.thread.getState().messages.length - 1, "sunny");
  await waitFor(() => expect(sent).toHaveLength(4));
  expect(JSON.stringify(sent[3])).toContain("sunny");
});

it("keeps the held results when the next message fails before its first event", async () => {
  const { runtime, sent, stop } = await startLookup(
    { c1: "lookup", c2: "ask_user" },
    { failure: { run: 2 } },
  );
  const call = (id: string) =>
    runtime.thread.getMessageByIndex(1).getMessagePartByToolCallId(id);
  await act(async () => call("c2").addToolResult("noon"));
  await stop();

  await act(async () => runtime.thread.append("next"));
  await waitFor(() => expect(sent).toHaveLength(2));
  await waitFor(() =>
    expect(call("c1").getState()).toMatchObject({
      isError: true,
      responseDeliveryStatus: "queued",
    }),
  );
  expect(call("c2").getState()).toMatchObject({
    result: "noon",
    responseDeliveryStatus: "queued",
  });
  expect(sent).toHaveLength(2);

  await act(async () => runtime.thread.append("again"));
  await waitFor(() => expect(sent).toHaveLength(3));
  expect(sent[2]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ tool_call_id: "c2", content: '"noon"' }),
    expect.objectContaining({ type: "human", content: "again" }),
  ]);
});

it("does not send a result kept from a failed message when a later run ends", async () => {
  const { runtime, sent, stop } = await startLookup(
    [{ c0: "ask_user" }, { c1: "lookup" }],
    { autoCancelPendingToolCalls: false, failure: { run: 3 } },
  );
  await stop();
  await act(async () => runtime.thread.append("next"));
  await waitFor(() => expect(sent).toHaveLength(3));
  await waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));

  await act(async () =>
    runtime.thread
      .getMessageByIndex(1)
      .getMessagePartByToolCallId("c0")
      .addToolResult("yes"),
  );
  await waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));
  expect(sent).toHaveLength(4);
  expect(sent[3]).toEqual([expect.objectContaining({ tool_call_id: "c0" })]);

  await act(async () => runtime.thread.append("again"));
  await waitFor(() => expect(sent).toHaveLength(5));
  expect(sent[4]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ type: "human", content: "again" }),
  ]);
});

it("keeps the stopped tool's result when the user's answer fails to send", async () => {
  const { runtime, sent, stop } = await startLookup(
    { c1: "lookup", c2: "ask_user" },
    { failure: { run: 2 } },
  );
  const call = (id: string) =>
    runtime.thread.getMessageByIndex(1).getMessagePartByToolCallId(id);
  await stop();
  await act(async () => call("c2").addToolResult("yes"));
  await waitFor(() => expect(sent).toHaveLength(2));
  await waitFor(() =>
    expect(call("c1").getState()).toMatchObject({
      responseDeliveryStatus: "queued",
    }),
  );
  expect(call("c2").getState()).not.toHaveProperty("result", "yes");

  await act(async () => call("c2").addToolResult("yes"));
  await waitFor(() => expect(sent).toHaveLength(3));
  expect(sent[2]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ tool_call_id: "c2", status: "success" }),
  ]);
});

it("does not send held results again when messages sent together fail after the first event", async () => {
  const { runtime, sent, stop } = await startLookup(
    { c1: "lookup" },
    { failure: { run: 2, afterEvent: true } },
  );
  await stop();
  await act(async () => {
    runtime.thread.append("first");
    runtime.thread.append("second");
  });
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toEqual([
    expect.objectContaining({ tool_call_id: "c1", status: "error" }),
    expect.objectContaining({ type: "human", content: "first" }),
    expect.objectContaining({ type: "human", content: "second" }),
  ]);
  await waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));

  await act(async () => runtime.thread.append("again"));
  await waitFor(() => expect(sent).toHaveLength(3));
  expect(sent[2]).toEqual([
    expect.objectContaining({ type: "human", content: "again" }),
  ]);
});
