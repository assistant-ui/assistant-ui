// @vitest-environment jsdom

import { act, render, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AssistantRuntimeProvider } from "@assistant-ui/core/react";
import type {
  AssistantRuntime,
  RemoteThreadListAdapter,
} from "@assistant-ui/core";
import { useLangGraphRuntime } from "./useLangGraphRuntime";
import { useLangGraphSend } from "./hooks";
import type { ReactNode } from "react";
import { mockStreamCallbackFactory } from "./testUtils";

const emptyStream = () => vi.fn(() => mockStreamCallbackFactory([])());

const createThreadListAdapter = (): RemoteThreadListAdapter => ({
  list: vi.fn(async () => ({
    threads: [
      {
        status: "regular" as const,
        remoteId: "thread-1",
        externalId: "thread-1",
        title: "Thread",
      },
    ],
  })),
  initialize: vi.fn(async () => ({
    remoteId: "thread-1",
    externalId: "thread-1",
  })),
  rename: vi.fn(async () => {}),
  archive: vi.fn(async () => {}),
  unarchive: vi.fn(async () => {}),
  delete: vi.fn(async () => {}),
  generateTitle: vi.fn(async () => new ReadableStream()),
  fetch: vi.fn(async () => ({
    status: "regular" as const,
    remoteId: "thread-1",
    externalId: "thread-1",
  })),
});

const metadataEvent = {
  event: "metadata",
  data: { thread_id: "123", run_attempt: 1 },
};

const aiWith = (ids: string[]) => ({
  event: "messages/partial",
  data: [
    {
      id: "calls",
      type: "ai" as const,
      content: [],
      tool_calls: ids.map((id, index) => ({
        id,
        index,
        name: "ask",
        args: {},
        args_json: "{}",
      })),
      tool_call_chunks: ids.map((id, index) => ({
        id,
        index,
        name: "ask",
        args_json: "{}",
      })),
    },
  ],
});

describe("useLangGraphRuntime parallel tool results", () => {
  it("holds a tool result while the producing run can still add tool calls", async () => {
    const sent: unknown[][] = [];
    let resolveSecondCall!: () => void;
    const secondCall = new Promise<void>((resolve) => {
      resolveSecondCall = resolve;
    });
    let call = 0;
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (call++ === 0) {
        yield metadataEvent;
        yield aiWith(["c1"]);
        await secondCall;
        yield aiWith(["c1", "c2"]);
      }
    });

    const host = renderHook(() =>
      useLangGraphRuntime({ stream: emptyStream() }),
    );
    const capture: { runtime: AssistantRuntime | null } = { runtime: null };
    const Nested = () => {
      capture.runtime = useLangGraphRuntime({
        stream,
        unstable_threadListAdapter: createThreadListAdapter(),
      });
      return null;
    };
    render(
      <AssistantRuntimeProvider runtime={host.result.current}>
        <Nested />
      </AssistantRuntimeProvider>,
    );

    const runtime = capture.runtime!;

    act(() => {
      runtime.thread.append("go");
    });

    await waitForCall(runtime, "c1");

    const assistantIndex = runtime.thread
      .getState()
      .messages.findIndex((m) => m.role === "assistant");
    expect(assistantIndex).toBeGreaterThanOrEqual(0);
    act(() => {
      runtime.thread
        .getMessageByIndex(assistantIndex)
        .getMessagePartByToolCallId("c1")
        .addToolResult({ ok: 1 });
    });

    act(() => resolveSecondCall());
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    expect(sent.length).toBe(1);

    await waitFor(() => {
      expect(
        runtime.thread
          .getState()
          .messages.some(
            (m) =>
              m.role === "assistant" &&
              (m.content ?? []).some(
                (p: any) => p?.type === "tool-call" && p?.toolCallId === "c2",
              ),
          ),
      ).toBe(true);
    });

    act(() => {
      runtime.thread
        .getMessageByIndex(assistantIndex)
        .getMessagePartByToolCallId("c2")
        .addToolResult({ ok: 2 });
    });

    await waitFor(() => {
      expect(sent.length).toBe(2);
    });

    const resumed = sent[1]!;
    const toolMessages = resumed.filter(
      (m) => (m as { type?: string }).type === "tool",
    );
    expect(toolMessages).toHaveLength(2);
    expect(
      toolMessages.map((m) => (m as { tool_call_id: string }).tool_call_id),
    ).toEqual(["c1", "c2"]);
  });

  const mount = (
    stream: (messages: unknown[]) => AsyncGenerator<any>,
    allowCancellation = false,
    autoCancelPendingToolCalls = true,
  ) => {
    const host = renderHook(() =>
      useLangGraphRuntime({ stream: emptyStream() }),
    );
    const capture: { runtime: AssistantRuntime | null } = { runtime: null };
    const Nested = () => {
      capture.runtime = useLangGraphRuntime({
        stream,
        ...(allowCancellation && { unstable_allowCancellation: true }),
        autoCancelPendingToolCalls,
        unstable_threadListAdapter: createThreadListAdapter(),
      });
      return null;
    };
    render(
      <AssistantRuntimeProvider runtime={host.result.current}>
        <Nested />
      </AssistantRuntimeProvider>,
    );
    return capture.runtime!;
  };

  const addResult = (runtime: AssistantRuntime, id: string) => {
    const index = runtime.thread
      .getState()
      .messages.findIndex((message) =>
        message.content.some(
          (part) => part.type === "tool-call" && part.toolCallId === id,
        ),
      );
    runtime.thread
      .getMessageByIndex(index)
      .getMessagePartByToolCallId(id)
      .addToolResult({ ok: true });
  };

  const waitForCall = (runtime: AssistantRuntime, id: string) =>
    waitFor(() => {
      expect(
        runtime.thread
          .getState()
          .messages.some((message) =>
            message.content.some(
              (part) => part.type === "tool-call" && part.toolCallId === id,
            ),
          ),
      ).toBe(true);
    });

  const deliveryStatus = (runtime: AssistantRuntime, id: string) => {
    for (const message of runtime.thread.getState().messages) {
      for (const part of message.content) {
        if (part.type === "tool-call" && part.toolCallId === id)
          return part.responseDeliveryStatus;
      }
    }
    throw new Error(`Missing tool call ${id}`);
  };

  it("marks a reply queued while its producing run is active", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length !== 1) return;
      yield metadataEvent;
      yield aiWith(["c1"]);
      await gate;
    });
    const runtime = mount(stream);

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c1");
    act(() => addResult(runtime, "c1"));

    await waitFor(() => expect(deliveryStatus(runtime, "c1")).toBe("queued"));
    expect(sent).toHaveLength(1);
    act(() => finish());
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
  });

  it("clears queued status after the buffered reply is sent", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length !== 1) return;
      yield metadataEvent;
      yield aiWith(["c1"]);
      await gate;
      yield aiWith(["c1", "c2"]);
    });
    const runtime = mount(stream);

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c1");
    act(() => addResult(runtime, "c1"));
    await waitFor(() => expect(deliveryStatus(runtime, "c1")).toBe("queued"));

    act(() => finish());
    await waitForCall(runtime, "c2");
    act(() => addResult(runtime, "c2"));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "tool", tool_call_id: "c1" }),
      ]),
    );
    await waitFor(() => expect(deliveryStatus(runtime, "c1")).toBeUndefined());
  });

  it("marks a second group's resume queued until its request is sent", async () => {
    let finishFirstResume!: () => void;
    const firstResumeGate = new Promise<void>((resolve) => {
      finishFirstResume = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length === 1) yield aiWith(["c1"]);
      if (sent.length === 2) {
        yield {
          event: "messages/complete",
          data: [
            {
              id: "second-calls",
              type: "ai" as const,
              content: "",
              tool_calls: [{ id: "c2", name: "ask", args: {} }],
            },
          ],
        };
      }
      if (sent.length === 3) await firstResumeGate;
    });
    const runtime = mount(stream);
    const { result: send } = renderHook(() => useLangGraphSend(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <AssistantRuntimeProvider runtime={runtime}>
          {children}
        </AssistantRuntimeProvider>
      ),
    });

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c1");
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    act(() => {
      void send.current([], {});
    });
    await waitForCall(runtime, "c2");
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    act(() => addResult(runtime, "c1"));
    await waitFor(() => expect(sent).toHaveLength(3));
    act(() => addResult(runtime, "c2"));

    await waitFor(() => expect(deliveryStatus(runtime, "c2")).toBe("queued"));
    expect(sent).toHaveLength(3);
    act(() => finishFirstResume());
    await waitFor(() => expect(sent).toHaveLength(4));
    expect(sent[3]).toMatchObject([{ type: "tool", tool_call_id: "c2" }]);
    await waitFor(() => expect(deliveryStatus(runtime, "c2")).toBeUndefined());
  });

  it("holds a messages-tuple tool result until every streamed call is answered", async () => {
    let releaseSecondCall!: () => void;
    const secondCall = new Promise<void>((resolve) => {
      releaseSecondCall = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length !== 1) return;
      yield metadataEvent;
      yield {
        event: "messages",
        data: [
          {
            id: "calls",
            type: "AIMessageChunk",
            content: "",
            tool_call_chunks: [{ id: "c1", index: 0, name: "ask", args: "{}" }],
          },
          { langgraph_node: "agent" },
        ],
      };
      await secondCall;
      yield {
        event: "messages",
        data: [
          {
            id: "calls",
            type: "AIMessageChunk",
            content: "",
            tool_call_chunks: [{ id: "c2", index: 1, name: "ask", args: "{}" }],
          },
          { langgraph_node: "agent" },
        ],
      };
      yield {
        event: "updates",
        data: {
          agent: {
            messages: [
              {
                id: "calls",
                type: "ai",
                content: "",
                tool_calls: [
                  { id: "c1", name: "ask", args: {} },
                  { id: "c2", name: "ask", args: {} },
                ],
              },
            ],
          },
        },
      };
    });
    const runtime = mount(stream);
    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c1");

    act(() => addResult(runtime, "c1"));
    expect(sent).toHaveLength(1);
    act(() => releaseSecondCall());
    await waitForCall(runtime, "c2");
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    expect(sent).toHaveLength(1);

    act(() => addResult(runtime, "c2"));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(
      sent[1]!.map(
        (message) => (message as { tool_call_id: string }).tool_call_id,
      ),
    ).toEqual(["c1", "c2"]);
  });

  it("waits for every finished-run call when a result arrives before the final commit", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length !== 1) return;
      yield aiWith(["c1"]);
      await gate;
      yield aiWith(["c1", "c2"]);
    });
    const runtime = mount(stream);
    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c1");

    await act(async () => {
      finish();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(
        runtime.thread
          .getState()
          .messages.some((message) =>
            message.content.some(
              (part) => part.type === "tool-call" && part.toolCallId === "c2",
            ),
          ),
      ).toBe(false);
      addResult(runtime, "c1");
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(sent).toHaveLength(1);
    });

    await waitForCall(runtime, "c2");
    act(() => addResult(runtime, "c2"));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(
      sent[1]!.map(
        (message) => (message as { tool_call_id: string }).tool_call_id,
      ),
    ).toEqual(["c1", "c2"]);
  });

  it("releases a finished-run call after a separate send answers its sibling", async () => {
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length === 1) yield aiWith(["c1", "c2"]);
    });
    const runtime = mount(stream);
    const { result: send } = renderHook(() => useLangGraphSend(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <AssistantRuntimeProvider runtime={runtime}>
          {children}
        </AssistantRuntimeProvider>
      ),
    });

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c2");
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );

    await act(async () => {
      await send.current(
        [
          {
            type: "tool",
            tool_call_id: "c2",
            name: "ask",
            content: "done",
            status: "success",
          },
        ],
        {},
      );
    });
    expect(sent).toHaveLength(2);

    act(() => addResult(runtime, "c1"));
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]).toMatchObject([{ type: "tool", tool_call_id: "c1" }]);
  });

  it("keeps a finished run's buffered result when a later run is stopped", async () => {
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (
      messages: unknown[],
      config?: { abortSignal: AbortSignal },
    ) {
      sent.push(messages);
      if (sent.length === 1) {
        yield aiWith(["c1", "c2"]);
      } else if (sent.length === 2) {
        await new Promise<void>((resolve) => {
          config!.abortSignal.addEventListener("abort", () => resolve(), {
            once: true,
          });
        });
      }
    });
    const runtime = mount(stream, true);
    const { result: send } = renderHook(() => useLangGraphSend(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <AssistantRuntimeProvider runtime={runtime}>
          {children}
        </AssistantRuntimeProvider>
      ),
    });

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c2");
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    act(() => addResult(runtime, "c1"));
    expect(sent).toHaveLength(1);

    act(() => {
      void send.current([], {});
    });
    await waitFor(() => expect(sent).toHaveLength(2));
    await act(async () => runtime.thread.cancelRun());
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );

    act(() => addResult(runtime, "c2"));
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(
      sent[2]!.map(
        (message) => (message as { tool_call_id: string }).tool_call_id,
      ),
    ).toEqual(["c1", "c2"]);
  });

  it("releases a buffered client result when its server sibling has a result", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length !== 1) return;
      yield metadataEvent;
      yield aiWith(["s1", "c1"]);
      await gate;
      yield {
        event: "messages/complete",
        data: [
          {
            id: "server-result",
            type: "tool",
            tool_call_id: "s1",
            content: "done",
          },
        ],
      };
    });
    const runtime = mount(stream);
    act(() => {
      runtime.thread.append("go");
    });
    await waitForCall(runtime, "c1");
    act(() => addResult(runtime, "c1"));
    act(() => finish());
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject([{ type: "tool", tool_call_id: "c1" }]);
  });

  it("flushes a call added to an existing assistant message by its own run", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      yield metadataEvent;
      if (sent.length === 1) yield aiWith(["c0"]);
      if (sent.length === 2) {
        yield aiWith(["c0", "c1"]);
        await gate;
      }
    });
    const runtime = mount(stream);
    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c0");
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    act(() => addResult(runtime, "c0"));
    await waitForCall(runtime, "c1");
    act(() => addResult(runtime, "c1"));
    expect(sent).toHaveLength(2);
    act(() => finish());
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]).toMatchObject([{ type: "tool", tool_call_id: "c1" }]);
  });

  it("keeps buffered results after a top-level run error", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length !== 1) return;
      yield aiWith(["c1", "c2"]);
      await gate;
      yield { event: "error", data: { message: "graph failed" } };
    });
    const runtime = mount(stream);
    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c2");
    act(() => {
      addResult(runtime, "c1");
      addResult(runtime, "c2");
    });
    act(() => finish());
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    expect(sent).toHaveLength(1);
    act(() => addResult(runtime, "c2"));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(
      sent[1]!.map(
        (message) => (message as { tool_call_id: string }).tool_call_id,
      ),
    ).toEqual(["c1", "c2"]);
  });

  it("releases finished-run siblings when a late call leaves the visible group", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    let finishReplacement!: () => void;
    const replacementGate = new Promise<void>((resolve) => {
      finishReplacement = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length === 1) {
        yield aiWith(["c1", "c2"]);
        await gate;
      } else if (sent.length === 2) {
        yield { event: "values", data: { messages: [] } };
        await replacementGate;
      }
    });
    const runtime = mount(stream);
    const { result: send } = renderHook(() => useLangGraphSend(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <AssistantRuntimeProvider runtime={runtime}>
          {children}
        </AssistantRuntimeProvider>
      ),
    });
    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c2");
    const assistantIndex = runtime.thread
      .getState()
      .messages.findIndex((message) => message.role === "assistant");
    const latePart = runtime.thread
      .getMessageByIndex(assistantIndex)
      .getMessagePartByToolCallId("c2");
    act(() => addResult(runtime, "c1"));
    act(() => finish());
    await waitFor(() =>
      expect(runtime.thread.getState().isRunning).toBe(false),
    );
    act(() => {
      void send.current([], {});
    });
    await waitFor(() =>
      expect(
        runtime.thread
          .getState()
          .messages.some((message) =>
            message.content.some(
              (part) => part.type === "tool-call" && part.toolCallId === "c2",
            ),
          ),
      ).toBe(false),
    );
    act(() => {
      latePart.addToolResult({ attempt: 1 });
      latePart.addToolResult({ attempt: 2 });
    });
    act(() => finishReplacement());
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(
      sent[2]!.map(
        (message) => (message as { tool_call_id: string }).tool_call_id,
      ),
    ).toEqual(["c1", "c2"]);
    expect(sent[2]).toMatchObject([
      { content: JSON.stringify({ ok: true }) },
      { content: JSON.stringify({ attempt: 2 }) },
    ]);
  });

  it("reports a rejected resume started by run completion", async () => {
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const failure = new Error("resume failed");
    const reported = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      let calls = 0;
      const stream = vi.fn(async function* (_messages: unknown[]) {
        if (calls++ > 0) throw failure;
        yield metadataEvent;
        yield aiWith(["c1"]);
        await gate;
      });
      const runtime = mount(stream);
      act(() => {
        runtime.thread.append("go");
      });
      await waitForCall(runtime, "c1");
      act(() => addResult(runtime, "c1"));
      act(() => finish());
      await waitFor(() =>
        expect(reported).toHaveBeenCalledWith(
          "useLangGraphRuntime: tool result resume failed",
          failure,
        ),
      );
    } finally {
      reported.mockRestore();
    }
  });

  it.each([true, false])(
    "sends a held result with a new user turn (autoCancelPendingToolCalls: %s)",
    async (autoCancel) => {
      const sent: unknown[][] = [];
      const stream = vi.fn(async function* (messages: unknown[]) {
        sent.push(messages);
        if (sent.length === 1) yield aiWith(["c1", "c2", "c3"]);
      });
      const runtime = mount(stream, false, autoCancel);

      act(() => runtime.thread.append("go"));
      await waitForCall(runtime, "c3");
      await waitFor(() =>
        expect(runtime.thread.getState().isRunning).toBe(false),
      );
      act(() => addResult(runtime, "c2"));
      act(() => runtime.thread.append("never mind"));

      const cancelled = (id: string) => ({
        type: "tool",
        tool_call_id: id,
        content: JSON.stringify({ cancelled: true }),
        status: "error",
      });
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(sent[1]).toMatchObject([
        ...(autoCancel ? [cancelled("c1")] : []),
        {
          type: "tool",
          tool_call_id: "c2",
          content: JSON.stringify({ ok: true }),
          status: "success",
        },
        ...(autoCancel ? [cancelled("c3")] : []),
        { type: "human", content: "never mind" },
      ]);
    },
  );

  it.each([
    ["a new user turn", ["never mind"]],
    ["the user turn that replaces a queued one", ["never mind", "actually"]],
  ])(
    "sends a result queued behind another run with %s, again if that turn fails",
    async (_, turns) => {
      let finish!: () => void;
      const finished = new Promise<void>((resolve) => {
        finish = resolve;
      });
      const sent: unknown[][] = [];
      const stream = vi.fn(async function* (messages: unknown[]) {
        sent.push(messages);
        if (sent.length === 1) yield aiWith(["c1"]);
        if (sent.length === 2) await finished;
        if (sent.length === 3) throw new Error("offline");
      });
      const runtime = mount(stream, false, false);
      const settled = () =>
        waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));

      act(() => runtime.thread.append("go"));
      await waitForCall(runtime, "c1");
      await settled();
      act(() => runtime.thread.append("meanwhile"));
      await waitFor(() => expect(sent).toHaveLength(2));
      act(() => addResult(runtime, "c1"));
      for (const turn of turns)
        await act(async () => runtime.thread.append(turn));
      expect(sent).toHaveLength(2);
      expect(deliveryStatus(runtime, "c1")).toBe("queued");
      await act(async () => finish());
      await waitFor(() => expect(sent).toHaveLength(3));
      await settled();
      act(() => runtime.thread.append("hello?"));
      await waitFor(() => expect(sent).toHaveLength(4));

      for (const [index, content] of [
        [2, turns.at(-1)],
        [3, "hello?"],
      ] as const)
        expect(sent[index]).toMatchObject([
          { type: "tool", tool_call_id: "c1", status: "success" },
          { type: "human", content },
        ]);
    },
  );

  it.each(["is stopped", "reports an error", "throws"] as const)(
    "keeps the result of a queued user turn when the run ahead of it %s",
    async (outcome) => {
      let finish!: () => void;
      const finished = new Promise<void>((resolve) => {
        finish = resolve;
      });
      const sent: unknown[][] = [];
      const stream = vi.fn(async function* (messages: unknown[]) {
        sent.push(messages);
        if (sent.length === 1) yield aiWith(["c1"]);
        if (sent.length === 2) {
          yield {
            event: "messages/complete",
            data: [{ id: "reply", type: "ai" as const, content: "working" }],
          };
          await finished;
          if (outcome === "throws") throw new Error("connection lost");
          yield { event: "error", data: { message: "model down" } };
        }
      });
      const runtime = mount(stream, true, false);
      const settled = () =>
        waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));

      act(() => runtime.thread.append("go"));
      await waitForCall(runtime, "c1");
      await settled();
      act(() => runtime.thread.append("meanwhile"));
      await waitFor(() =>
        expect(
          runtime.thread.getState().messages.map((message) => message.id),
        ).toContain("reply"),
      );
      act(() => addResult(runtime, "c1"));
      await act(async () => runtime.thread.append("never mind"));
      await act(async () => {
        if (outcome === "is stopped") runtime.thread.cancelRun();
        else finish();
      });
      await settled();
      expect(sent).toHaveLength(2);
      await waitFor(() => expect(deliveryStatus(runtime, "c1")).toBe("queued"));

      act(() => runtime.thread.append("retry"));
      await waitFor(() => expect(sent).toHaveLength(3));
      expect(sent[2]).toMatchObject([
        {
          type: "tool",
          tool_call_id: "c1",
          content: JSON.stringify({ ok: true }),
          status: "success",
        },
        { type: "human", content: "retry" },
      ]);
      await waitFor(() =>
        expect(deliveryStatus(runtime, "c1")).toBeUndefined(),
      );
    },
  );

  it("sends the results of a resume that failed before its first event with the next user turn", async () => {
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length === 1) yield aiWith(["c1", "c2"]);
      if (sent.length === 2)
        throw new Error("connection lost after persisting the results");
    });
    const runtime = mount(stream);
    const settled = () =>
      waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c2");
    await settled();
    act(() => addResult(runtime, "c1"));
    act(() => addResult(runtime, "c2"));
    await waitFor(() => expect(sent).toHaveLength(2));
    await settled();
    await waitFor(() => expect(deliveryStatus(runtime, "c1")).toBe("queued"));
    expect(deliveryStatus(runtime, "c2")).toBe("queued");
    expect(sent).toHaveLength(2);

    act(() => runtime.thread.append("retry"));
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]!.slice(0, 2)).toEqual(sent[1]);
    expect(sent[2]).toMatchObject([
      {
        id: expect.any(String),
        type: "tool",
        tool_call_id: "c1",
        status: "success",
      },
      {
        id: expect.any(String),
        type: "tool",
        tool_call_id: "c2",
        status: "success",
      },
      { type: "human", content: "retry" },
    ]);
    await waitFor(() => expect(deliveryStatus(runtime, "c1")).toBeUndefined());
  });

  it("does not send the results of a resume again once it had an event", async () => {
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length === 1) yield aiWith(["c1"]);
      if (sent.length === 2) {
        yield metadataEvent;
        throw new Error("model down");
      }
    });
    const runtime = mount(stream);
    const settled = () =>
      waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c1");
    await settled();
    act(() => addResult(runtime, "c1"));
    await waitFor(() => expect(sent).toHaveLength(2));
    await settled();
    act(() => runtime.thread.append("retry"));
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]).toMatchObject([{ type: "human", content: "retry" }]);
  });

  it("sends a result queued behind a failed run with the next user turn", async () => {
    let fail!: () => void;
    const failed = new Promise<void>((resolve) => {
      fail = resolve;
    });
    const sent: unknown[][] = [];
    const stream = vi.fn(async function* (messages: unknown[]) {
      sent.push(messages);
      if (sent.length === 1) yield aiWith(["c1"]);
      if (sent.length === 2) {
        await failed;
        yield { event: "error", data: { message: "model down" } };
      }
    });
    const runtime = mount(stream, false, false);
    const settled = () =>
      waitFor(() => expect(runtime.thread.getState().isRunning).toBe(false));

    act(() => runtime.thread.append("go"));
    await waitForCall(runtime, "c1");
    await settled();
    act(() => runtime.thread.append("meanwhile"));
    await waitFor(() => expect(sent).toHaveLength(2));
    act(() => addResult(runtime, "c1"));
    await act(async () => fail());
    await settled();
    expect(sent).toHaveLength(2);

    act(() => runtime.thread.append("retry"));
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]).toMatchObject([
      { type: "tool", tool_call_id: "c1", status: "success" },
      { type: "human", content: "retry" },
    ]);
  });
});
