import { act, renderHook, waitFor } from "@testing-library/react";
import type { AssistantRuntime, ToolCallMessagePart } from "@assistant-ui/core";
import { AssistantRuntimeProvider } from "@assistant-ui/core/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useLangGraphRuntime } from "./useLangGraphRuntime";
import { useLangGraphInterruptState } from "./hooks";
import type { LangChainMessage, UseLangGraphRuntimeOptions } from "./types";
import type {
  LangGraphCommand,
  LangGraphInterruptState,
} from "./useLangGraphMessages";

const gatedTurn: LangChainMessage = {
  id: "ai-1",
  type: "ai",
  content: "",
  tool_calls: [
    { id: "call-delete", name: "delete_file", args: { path: "/tmp/a" } },
    { id: "call-read", name: "read_file", args: { path: "/tmp/b" } },
    { id: "call-email", name: "send_email", args: { to: "a@example.com" } },
  ],
};

// What humanInTheLoopMiddleware raises when delete_file and send_email are
// gated and read_file is not.
const reviewRequest = {
  actionRequests: [
    {
      name: "delete_file",
      args: { path: "/tmp/a" },
      description: "Delete /tmp/a?",
    },
    {
      name: "send_email",
      args: { to: "a@example.com" },
      description: "Send the email?",
    },
  ],
  reviewConfigs: [
    {
      actionName: "delete_file",
      allowedDecisions: ["approve", "edit", "reject"],
    },
    { actionName: "send_email", allowedDecisions: ["approve", "reject"] },
  ],
};

const reviewInterrupt = { value: reviewRequest };
const multipleInterrupts = [reviewInterrupt, { value: "Confirm the run" }];

const renderRuntime = (options: UseLangGraphRuntimeOptions) => {
  const { result: runtime } = renderHook(() => useLangGraphRuntime(options));
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AssistantRuntimeProvider runtime={runtime.current}>
      {children}
    </AssistantRuntimeProvider>
  );
  const { result: interrupt } = renderHook(useLangGraphInterruptState, {
    wrapper: Wrapper,
  });
  return { runtime, interrupt };
};

const renderInterruptedRun = (
  resume: (command: LangGraphCommand) => AsyncGenerator<{
    event: string;
    data: unknown;
  }>,
  interrupts: LangGraphInterruptState[] = [reviewInterrupt],
) => {
  const stream = vi.fn(async function* (
    _messages: LangChainMessage[],
    config: { command?: LangGraphCommand },
  ) {
    if (config.command) {
      yield* resume(config.command);
      return;
    }
    yield { event: "messages/complete", data: [gatedTurn] };
    yield {
      event: "updates",
      data: { __interrupt__: interrupts },
    };
  });
  return { stream, ...renderRuntime({ stream }) };
};

const toolCallPart = (runtime: AssistantRuntime, toolCallId: string) =>
  runtime.thread
    .getState()
    .messages.flatMap((message) =>
      message.role === "assistant" ? message.content : [],
    )
    .find(
      (part): part is ToolCallMessagePart =>
        part.type === "tool-call" && part.toolCallId === toolCallId,
    );

const answer = (
  runtime: AssistantRuntime,
  toolCallId: string,
  response: { approved: boolean; reason?: string },
) =>
  runtime.thread
    .getMessageById("ai-1")
    .getMessagePartByToolCallId(toolCallId)
    .respondToToolApproval(response);

describe("useLangGraphRuntime human-in-the-loop approvals", () => {
  it("shows each reviewed call as an approval and resumes once with every decision", async () => {
    const { stream, runtime } = renderInterruptedRun(async function* () {
      yield { event: "updates", data: {} };
    });

    act(() => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() => {
      expect(runtime.current.thread.getState().isRunning).toBe(false);
      expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
        id: "call-email",
        prompt: "Send the email?",
      });
    });
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    });
    expect(
      toolCallPart(runtime.current, "call-read")?.approval,
    ).toBeUndefined();

    await act(() =>
      answer(runtime.current, "call-email", {
        approved: false,
        reason: "Not today",
      }),
    );
    expect(stream).toHaveBeenCalledTimes(1);
    expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
      id: "call-email",
      prompt: "Send the email?",
      approved: false,
      reason: "Not today",
    });

    await act(() => answer(runtime.current, "call-delete", { approved: true }));
    expect(stream).toHaveBeenCalledTimes(2);
    expect(stream.mock.calls[1]?.[0]).toEqual([]);
    expect(stream.mock.calls[1]?.[1].command).toEqual({
      resume: {
        decisions: [
          { type: "approve" },
          { type: "reject", message: "Not today" },
        ],
      },
    });
    await waitFor(() => {
      expect(
        toolCallPart(runtime.current, "call-delete")?.approval,
      ).toBeUndefined();
      expect(
        toolCallPart(runtime.current, "call-email")?.approval,
      ).toBeUndefined();
    });
  });

  it("offers no approvals when a stream update includes multiple interrupts", async () => {
    const { runtime, interrupt } = renderInterruptedRun(async function* () {
      yield { event: "updates", data: {} };
    }, multipleInterrupts);

    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() => {
      expect(runtime.current.thread.getState().isRunning).toBe(false);
      expect(interrupt.current).toBe(reviewInterrupt);
      expect(toolCallPart(runtime.current, "call-delete")).toBeDefined();
      expect(toolCallPart(runtime.current, "call-email")).toBeDefined();
    });
    expect(
      toolCallPart(runtime.current, "call-delete")?.approval,
    ).toBeUndefined();
    expect(
      toolCallPart(runtime.current, "call-email")?.approval,
    ).toBeUndefined();
  });

  it("offers no approvals when thread history includes multiple interrupts", async () => {
    const stream = vi.fn(async function* () {
      yield { event: "updates", data: {} };
    });
    const load = vi.fn(async () => ({
      messages: [gatedTurn],
      interrupts: multipleInterrupts,
    }));
    const { runtime, interrupt } = renderRuntime({
      stream,
      load,
      threadId: "thread-1",
      unstable_threadListAdapter: {
        list: async () => ({ threads: [] }),
        fetch: async (threadId) => ({
          status: "regular",
          remoteId: threadId,
          externalId: threadId,
        }),
        initialize: async (threadId) => ({ remoteId: threadId }),
        rename: async () => {},
        archive: async () => {},
        unarchive: async () => {},
        delete: async () => {},
        generateTitle: async () => new ReadableStream(),
      },
    });

    await waitFor(() => {
      expect(interrupt.current).toBe(reviewInterrupt);
      expect(toolCallPart(runtime.current, "call-delete")).toBeDefined();
      expect(toolCallPart(runtime.current, "call-email")).toBeDefined();
    });
    expect(
      toolCallPart(runtime.current, "call-delete")?.approval,
    ).toBeUndefined();
    expect(
      toolCallPart(runtime.current, "call-email")?.approval,
    ).toBeUndefined();
  });

  it("reopens the approvals when the resume fails", async () => {
    const failure = new Error("resume rejected");
    const { stream, runtime } = renderInterruptedRun(async function* () {
      throw failure;
    });

    act(() => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() =>
      expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
        id: "call-email",
        prompt: "Send the email?",
      }),
    );

    await act(() => answer(runtime.current, "call-delete", { approved: true }));
    await act(async () => {
      await expect(
        answer(runtime.current, "call-email", { approved: true }),
      ).rejects.toBe(failure);
    });

    expect(stream).toHaveBeenCalledTimes(2);
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    });
    expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
      id: "call-email",
      prompt: "Send the email?",
    });
  });
});
