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

  it("resumes only the reviewed interrupt when another is raised before the decision is sent", async () => {
    const [deleteRequest, emailRequest] = reviewRequest.actionRequests;
    const deleteReview = {
      id: "4b11d2603da969b6bacc1e5849605597",
      value: { ...reviewRequest, actionRequests: [deleteRequest] },
    };
    const emailReview = {
      id: "9c2f7d1e0a8b4c6d9e3f5a7b1c2d4e6f",
      value: { ...reviewRequest, actionRequests: [emailRequest] },
    };
    let raiseEmailReview!: () => void;
    const emailReviewRaised = new Promise<void>((resolve) => {
      raiseEmailReview = resolve;
    });
    const stream = vi.fn(async function* (
      _messages: LangChainMessage[],
      config: { command?: LangGraphCommand },
    ) {
      if (config.command) {
        yield { event: "updates", data: { __interrupt__: [emailReview] } };
        return;
      }
      yield { event: "messages/complete", data: [gatedTurn] };
      yield { event: "updates", data: { __interrupt__: [deleteReview] } };
      await emailReviewRaised;
      yield { event: "updates", data: { __interrupt__: [emailReview] } };
    });
    const { runtime } = renderRuntime({ stream });

    act(() => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() =>
      expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
        id: "call-delete",
        prompt: "Delete /tmp/a?",
      }),
    );
    expect(runtime.current.thread.getState().isRunning).toBe(true);

    // The first run has not ended, so the answer is queued behind it.
    let resumed!: Promise<void>;
    act(() => {
      resumed = answer(runtime.current, "call-delete", { approved: true });
    });
    expect(stream).toHaveBeenCalledTimes(1);
    await act(async () => {
      raiseEmailReview();
      await resumed;
    });

    expect(stream).toHaveBeenCalledTimes(2);
    // An unkeyed `{ decisions }` would approve the email review as well.
    expect(stream.mock.calls[1]?.[1].command).toEqual({
      resume: { [deleteReview.id]: { decisions: [{ type: "approve" }] } },
    });
    await waitFor(() =>
      expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
        id: "call-email",
        prompt: "Send the email?",
      }),
    );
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

  it("offers no approvals when parallel tasks each raise an interrupt", async () => {
    const first = { id: "int-1", ...reviewInterrupt };
    const stream = vi.fn(async function* () {
      yield { event: "messages/complete", data: [gatedTurn] };
      yield { event: "updates", data: { __interrupt__: [first] } };
      yield {
        event: "updates",
        data: { __interrupt__: [{ id: "int-2", value: "Confirm the run" }] },
      };
    });
    const { runtime, interrupt } = renderRuntime({ stream });

    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() => {
      expect(runtime.current.thread.getState().isRunning).toBe(false);
      expect(interrupt.current).toBe(first);
      expect(toolCallPart(runtime.current, "call-delete")).toBeDefined();
    });
    expect(
      toolCallPart(runtime.current, "call-delete")?.approval,
    ).toBeUndefined();
    expect(
      toolCallPart(runtime.current, "call-email")?.approval,
    ).toBeUndefined();
  });

  it("keeps the approvals when the parent graph reports a subgraph's interrupt again", async () => {
    const review = { id: "int-1", ...reviewInterrupt };
    const stream = vi.fn(async function* () {
      yield { event: "messages/complete", data: [gatedTurn] };
      yield {
        event: "updates|agent:tools:1",
        data: { __interrupt__: [review] },
      };
      yield { event: "updates", data: { __interrupt__: [{ ...review }] } };
    });
    const { runtime } = renderRuntime({ stream });

    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() => {
      expect(runtime.current.thread.getState().isRunning).toBe(false);
      expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
        id: "call-delete",
        prompt: "Delete /tmp/a?",
      });
    });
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

    await act(() => answer(runtime.current, "call-email", { approved: false }));
    expect(stream).toHaveBeenCalledTimes(2);
    expect(
      toolCallPart(runtime.current, "call-email")?.approval?.approved,
    ).toBe(false);
  });

  it("asks only on the gated call when an earlier turn used the same tool call id", async () => {
    const stream = vi.fn(async function* () {
      yield {
        event: "messages/complete",
        data: [
          {
            id: "ai-0",
            type: "ai",
            content: "",
            tool_calls: [
              {
                id: "call-delete",
                name: "delete_file",
                args: { path: "/tmp/old" },
              },
            ],
          },
          {
            id: "tool-0",
            type: "tool",
            name: "delete_file",
            tool_call_id: "call-delete",
            content: "deleted",
            status: "success",
          },
          { id: "human-1", type: "human", content: "and the other one" },
          gatedTurn,
        ] satisfies LangChainMessage[],
      };
      yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
    });
    const { runtime } = renderRuntime({ stream });

    act(() => {
      runtime.current.thread.append("clean up");
    });
    const approvals = () =>
      runtime.current.thread
        .getState()
        .messages.flatMap((message) =>
          message.content.flatMap((part) =>
            part.type === "tool-call" && part.toolCallId === "call-delete"
              ? [[message.id, part.approval]]
              : [],
          ),
        );
    await waitFor(() =>
      expect(approvals()).toEqual([
        ["ai-0", undefined],
        ["ai-1", { id: "call-delete", prompt: "Delete /tmp/a?" }],
      ]),
    );

    expect(() =>
      runtime.current.thread
        .getMessageById("ai-0")
        .getMessagePartByToolCallId("call-delete")
        .respondToToolApproval({ approved: true }),
    ).toThrow("Tool call has no pending approval");
    expect(stream).toHaveBeenCalledTimes(1);
  });

  it("resumes the pending call when an identical call already has a result", async () => {
    const turn = {
      ...gatedTurn,
      tool_calls: [
        { id: "done", name: "delete_file", args: { path: "/tmp/a" } },
        ...gatedTurn.tool_calls!,
      ],
    };
    const stream = vi.fn(async function* (
      _messages: LangChainMessage[],
      config: { command?: LangGraphCommand },
    ) {
      if (config.command) {
        yield { event: "updates", data: {} };
        return;
      }
      yield {
        event: "messages/complete",
        data: [
          turn,
          {
            id: "result",
            type: "tool",
            content: "deleted",
            tool_call_id: "done",
            name: "delete_file",
            status: "success",
          },
        ],
      };
      yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
    });
    const { runtime } = renderRuntime({ stream });
    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() =>
      expect(runtime.current.thread.getState().isRunning).toBe(false),
    );
    expect(toolCallPart(runtime.current, "done")?.approval).toBeUndefined();
    expect(toolCallPart(runtime.current, "call-delete")?.approval?.id).toBe(
      "call-delete",
    );
    await act(() => answer(runtime.current, "call-delete", { approved: true }));
    await act(() => answer(runtime.current, "call-email", { approved: false }));
    expect(stream.mock.calls[1]?.[1].command).toEqual({
      resume: { decisions: [{ type: "approve" }, { type: "reject" }] },
    });
  });

  it("leaves an initially ambiguous review to the interrupt hooks", async () => {
    const second = {
      ...gatedTurn,
      id: "ai-2",
      tool_calls: gatedTurn.tool_calls!.map((call) => ({
        ...call,
        id: call.id + "-2",
      })),
    };
    const stream = vi.fn(async function* () {
      yield { event: "messages/complete", data: [gatedTurn, second] };
      yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
    });
    const { runtime, interrupt } = renderRuntime({ stream });
    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() => expect(interrupt.current).toBe(reviewInterrupt));
    expect(toolCallPart(runtime.current, "call-delete-2")).toBeDefined();
    expect(
      toolCallPart(runtime.current, "call-delete-2")?.approval,
    ).toBeUndefined();
    expect(
      toolCallPart(runtime.current, "call-delete")?.approval,
    ).toBeUndefined();
  });

  it("keeps the approvals on the reviewed message when a parallel task appends a later AI message", async () => {
    const laterTurn: LangChainMessage = {
      id: "ai-2",
      type: "ai",
      content: "Indexed the folder.",
    };
    const stream = vi.fn(async function* (
      _messages: LangChainMessage[],
      config: { command?: LangGraphCommand },
    ) {
      if (config.command) {
        yield { event: "updates", data: {} };
        return;
      }
      yield { event: "messages/complete", data: [gatedTurn] };
      yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
      yield { event: "messages/complete", data: [laterTurn] };
    });
    const { runtime } = renderRuntime({ stream });

    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() =>
      expect(runtime.current.thread.getState().isRunning).toBe(false),
    );
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    });
    expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
      id: "call-email",
      prompt: "Send the email?",
    });

    await act(() => answer(runtime.current, "call-delete", { approved: true }));
    await act(() =>
      answer(runtime.current, "call-email", {
        approved: false,
        reason: "Hold off",
      }),
    );

    expect(stream).toHaveBeenCalledTimes(2);
    expect(stream.mock.calls[1]?.[1].command).toEqual({
      resume: {
        decisions: [
          { type: "approve" },
          { type: "reject", message: "Hold off" },
        ],
      },
    });
  });

  it("keeps the approval on the originally reviewed message even when a parallel AI message emits an identical pending call", async () => {
    const duplicateLaterTurn: LangChainMessage = {
      id: "ai-2",
      type: "ai",
      content: "",
      tool_calls: [
        {
          id: "call-delete-2",
          name: "delete_file",
          args: { path: "/tmp/a" },
        },
        {
          id: "call-email-2",
          name: "send_email",
          args: { to: "a@example.com" },
        },
      ],
    };
    const stream = vi.fn(async function* (
      _messages: LangChainMessage[],
      config: { command?: LangGraphCommand },
    ) {
      if (config.command) {
        yield { event: "updates", data: {} };
        return;
      }
      yield { event: "messages/complete", data: [gatedTurn] };
      yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
      yield { event: "messages/complete", data: [duplicateLaterTurn] };
    });
    const { runtime } = renderRuntime({ stream });

    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() =>
      expect(runtime.current.thread.getState().isRunning).toBe(false),
    );
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    });
    expect(
      toolCallPart(runtime.current, "call-delete-2")?.approval,
    ).toBeUndefined();
  });

  it("restores the approval on the reviewed message from load even when a later AI message is present", async () => {
    const laterTurn: LangChainMessage = {
      id: "ai-2",
      type: "ai",
      content: "Indexed the folder.",
    };
    const stream = vi.fn(async function* (
      _messages: LangChainMessage[],
      _config: { command?: LangGraphCommand },
    ) {
      yield { event: "updates", data: {} };
    });
    const load = vi.fn(async () => ({
      messages: [gatedTurn, laterTurn],
      interrupts: [reviewInterrupt],
    }));
    const { runtime } = renderRuntime({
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
      expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
        id: "call-delete",
        prompt: "Delete /tmp/a?",
      });
      expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
        id: "call-email",
        prompt: "Send the email?",
      });
    });

    await act(() => answer(runtime.current, "call-delete", { approved: true }));
    await act(() => answer(runtime.current, "call-email", { approved: true }));
    expect(stream).toHaveBeenCalledTimes(1);
    expect(stream.mock.calls[0]?.[1].command).toEqual({
      resume: {
        decisions: [{ type: "approve" }, { type: "approve" }],
      },
    });
  });

  it.each([
    { shape: "with an id", review: { id: "int-1", ...reviewInterrupt } },
    { shape: "without an id", review: reviewInterrupt },
  ])(
    "keeps held decisions when the parent re-emits a subgraph interrupt $shape and values replace messages",
    async ({ review }) => {
      let emitParentUpdate!: () => void;
      const parentUpdated = new Promise<void>((resolve) => {
        emitParentUpdate = resolve;
      });
      const stream = vi.fn(async function* () {
        yield { event: "messages/complete", data: [gatedTurn] };
        yield {
          event: "updates|agent:tools:1",
          data: { __interrupt__: [review] },
        };
        await parentUpdated;
        yield { event: "updates", data: { __interrupt__: [{ ...review }] } };
        yield {
          event: "values",
          data: {
            messages: [
              { ...gatedTurn },
              { id: "ai-2", type: "ai", content: "Parallel note" },
            ],
          },
        };
      });
      const { runtime } = renderRuntime({ stream });

      act(() => {
        runtime.current.thread.append("clean up");
      });
      await waitFor(() =>
        expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
          id: "call-delete",
          prompt: "Delete /tmp/a?",
        }),
      );

      await act(() =>
        answer(runtime.current, "call-delete", { approved: true }),
      );
      expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
        id: "call-delete",
        prompt: "Delete /tmp/a?",
        approved: true,
      });

      await act(async () => {
        emitParentUpdate();
      });
      await waitFor(() =>
        expect(runtime.current.thread.getState().isRunning).toBe(false),
      );
      expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
        id: "call-delete",
        prompt: "Delete /tmp/a?",
        approved: true,
      });
      expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
        id: "call-email",
        prompt: "Send the email?",
      });
    },
  );

  it("does not attach a pending review to an earlier turn whose matching call already has a tool result", async () => {
    const stream = vi.fn(async function* () {
      yield {
        event: "messages/complete",
        data: [
          gatedTurn,
          {
            id: "tool-1",
            type: "tool",
            name: "delete_file",
            tool_call_id: "call-delete",
            content: "deleted",
            status: "success",
          },
          {
            id: "tool-2",
            type: "tool",
            name: "send_email",
            tool_call_id: "call-email",
            content: "sent",
            status: "success",
          },
          { id: "ai-2", type: "ai", content: "Done." },
        ] satisfies LangChainMessage[],
      };
      yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
    });
    const { runtime, interrupt } = renderRuntime({ stream });

    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() => {
      expect(runtime.current.thread.getState().isRunning).toBe(false);
      expect(interrupt.current).toBe(reviewInterrupt);
    });
    expect(
      toolCallPart(runtime.current, "call-delete")?.approval,
    ).toBeUndefined();
    expect(
      toolCallPart(runtime.current, "call-email")?.approval,
    ).toBeUndefined();
  });
});

it.each([
  { event: "messages/complete", snapshot: "without an id", identity: {} },
  {
    event: "messages/complete",
    snapshot: "with a server id",
    identity: { id: "assigned" },
  },
  { event: "messages", snapshot: "without an id", identity: {} },
])(
  "keeps the approval when values replace an idless $event message $snapshot",
  async ({ event, identity }) => {
    const turn = { type: "ai", content: "", tool_calls: gatedTurn.tool_calls };
    const stream = vi.fn(async function* () {
      yield {
        event,
        data:
          event === "messages"
            ? [
                {
                  ...turn,
                  tool_call_chunks: turn.tool_calls!.map((call, index) => ({
                    ...call,
                    index,
                    args: JSON.stringify(call.args),
                  })),
                },
                {},
              ]
            : [turn],
      };
      yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
      yield { event: "values", data: { messages: [{ ...turn, ...identity }] } };
    });
    const { runtime } = renderRuntime({ stream });
    await act(async () => {
      runtime.current.thread.append("clean up");
    });
    await waitFor(() =>
      expect(runtime.current.thread.getState().isRunning).toBe(false),
    );
    expect(toolCallPart(runtime.current, "call-delete")?.approval?.id).toBe(
      "call-delete",
    );
  },
);

it("restores the partial review after a failed reload", async () => {
  const stream = vi.fn(async function* () {
    if (stream.mock.calls.length > 1) throw new Error("reload refused");
    yield { event: "messages/complete", data: [gatedTurn] };
    yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
  });
  const { runtime } = renderRuntime({
    stream,
    getCheckpointId: async () => "cp-1",
  });
  await act(async () => {
    runtime.current.thread.append("clean up");
  });
  await waitFor(() =>
    expect(runtime.current.thread.getState().isRunning).toBe(false),
  );
  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await act(async () => {
      runtime.current.thread.getMessageById("ai-1").reload();
    });
    await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        toolCallPart(runtime.current, "call-delete")?.approval?.approved,
      ).toBe(true),
    );
  } finally {
    log.mockRestore();
  }
});

it("answers the original review after a later turn reuses and completes the call id", async () => {
  const stream = vi.fn(async function* (
    _messages: LangChainMessage[],
    config: { command?: LangGraphCommand },
  ) {
    if (config.command) {
      yield { event: "updates", data: {} };
      return;
    }
    yield { event: "messages/complete", data: [gatedTurn] };
    yield { event: "updates", data: { __interrupt__: [reviewInterrupt] } };
    yield {
      event: "messages/complete",
      data: [
        { id: "h", type: "human", content: "another task" },
        {
          ...gatedTurn,
          id: "ai-2",
          tool_calls: gatedTurn.tool_calls!.slice(0, 1),
        },
        {
          id: "t",
          type: "tool",
          name: "delete_file",
          content: "deleted",
          status: "success",
          tool_call_id: "call-delete",
        },
      ],
    };
  });
  const { runtime } = renderRuntime({ stream });
  await act(async () => {
    runtime.current.thread.append("clean up");
  });
  await waitFor(() =>
    expect(runtime.current.thread.getState().isRunning).toBe(false),
  );
  expect(toolCallPart(runtime.current, "call-delete")?.approval?.id).toBe(
    "call-delete",
  );
  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  await act(() => answer(runtime.current, "call-email", { approved: false }));
  expect(stream.mock.calls[1]?.[1].command).toEqual({
    resume: { decisions: [{ type: "approve" }, { type: "reject" }] },
  });
});
