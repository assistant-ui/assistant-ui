// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { AssistantRuntime, ToolCallMessagePart } from "@assistant-ui/core";
import { AssistantRuntimeProvider } from "@assistant-ui/core/react";
import { useAui } from "@assistant-ui/store";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { LangChainBaseMessage } from "./types";

const { mockUseStream } = vi.hoisted(() => ({
  mockUseStream: vi.fn(),
}));

vi.mock("@langchain/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@langchain/react")>()),
  useChannel: vi.fn(() => []),
  useMessageMetadata: vi.fn(),
  useStream: mockUseStream,
}));

import { useStreamRuntime } from "./useStreamRuntime";

afterEach(() => cleanup());

const gatedTurn: LangChainBaseMessage = {
  id: "ai-1",
  _getType: () => "ai",
  content: "",
  tool_calls: [
    { id: "call-delete", name: "delete_file", args: { path: "/tmp/a" } },
  ],
};

// A Python server sends the review request in snake_case.
const review = {
  id: "interrupt-1",
  value: {
    action_requests: [
      {
        name: "delete_file",
        args: { path: "/tmp/a" },
        description: "Delete /tmp/a?",
      },
    ],
    review_configs: [
      { action_name: "delete_file", allowed_decisions: ["approve", "reject"] },
    ],
  },
};

const twoCallTurn: LangChainBaseMessage = {
  id: "ai-1",
  _getType: () => "ai",
  content: "",
  tool_calls: [
    { id: "call-delete", name: "delete_file", args: { path: "/tmp/a" } },
    { id: "call-email", name: "send_email", args: { to: "a@example.com" } },
  ],
};

const twoCallReview = {
  id: "interrupt-1",
  value: {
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
      { actionName: "delete_file", allowedDecisions: ["approve", "reject"] },
      { actionName: "send_email", allowedDecisions: ["approve", "reject"] },
    ],
  },
};

const renderWithInterrupts = (
  interrupts: unknown[],
  messages: LangChainBaseMessage[] = [gatedTurn],
) => {
  const stream = {
    messages,
    isLoading: false,
    isThreadLoading: false,
    values: {},
    interrupts,
    interrupt: interrupts[0],
    toolCalls: [],
    subagents: new Map(),
    subgraphs: [],
    error: undefined,
    submit: vi.fn(async () => {}),
    respond: vi.fn(async () => {}),
    respondAll: vi.fn(),
    stop: vi.fn(async () => {}),
    client: {},
  };
  mockUseStream.mockReturnValue(stream);
  const { result, rerender } = renderHook(() =>
    useStreamRuntime({ apiUrl: "/api" } as never),
  );
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AssistantRuntimeProvider runtime={result.current}>
      {children}
    </AssistantRuntimeProvider>
  );
  renderHook(() => useAui(), { wrapper: Wrapper });
  return { stream, runtime: result, rerender };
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

it("answers a human-in-the-loop review from the tool approval UI", async () => {
  const { stream, runtime } = renderWithInterrupts([review]);

  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    }),
  );

  await act(() =>
    answer(runtime.current, "call-delete", {
      approved: false,
      reason: "Keep it",
    }),
  );

  expect(stream.respond).toHaveBeenCalledOnce();
  expect(stream.respond).toHaveBeenCalledWith(
    { decisions: [{ type: "reject", message: "Keep it" }] },
    { interruptId: "interrupt-1" },
  );
  expect(stream.submit).not.toHaveBeenCalled();
});

it("responds once every gated call has an answer, in the order the review lists them", async () => {
  const { stream, runtime } = renderWithInterrupts(
    [twoCallReview],
    [twoCallTurn],
  );
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
      id: "call-email",
      prompt: "Send the email?",
    }),
  );

  await act(() =>
    answer(runtime.current, "call-email", {
      approved: false,
      reason: "Not today",
    }),
  );
  expect(stream.respond).not.toHaveBeenCalled();
  expect(toolCallPart(runtime.current, "call-email")?.approval).toEqual({
    id: "call-email",
    prompt: "Send the email?",
    approved: false,
    reason: "Not today",
  });

  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  expect(stream.respond).toHaveBeenCalledOnce();
  expect(stream.respond).toHaveBeenCalledWith(
    {
      decisions: [
        { type: "approve" },
        { type: "reject", message: "Not today" },
      ],
    },
    { interruptId: "interrupt-1" },
  );
});

it("reopens the approval when the response fails", async () => {
  const failure = new Error("respond rejected");
  const { stream, runtime } = renderWithInterrupts([review]);
  stream.respond.mockRejectedValueOnce(failure);
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    }),
  );

  await act(async () => {
    await expect(
      answer(runtime.current, "call-delete", { approved: true }),
    ).rejects.toBe(failure);
  });

  expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
    id: "call-delete",
    prompt: "Delete /tmp/a?",
  });
});

it("keeps a newer partial review when the previous response rejects late", async () => {
  const { stream, runtime, rerender } = renderWithInterrupts([review]);
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_, fail) => {
    reject = fail;
  });
  stream.respond.mockReturnValueOnce(pending);
  let first!: Promise<void>;
  act(() => {
    first = answer(runtime.current, "call-delete", { approved: true });
  });

  const next = { ...twoCallReview, id: "interrupt-2" };
  mockUseStream.mockReturnValue({
    ...stream,
    messages: [twoCallTurn],
    interrupt: next,
    interrupts: [next],
  });
  rerender();
  await act(() =>
    answer(runtime.current, "call-delete", {
      approved: false,
      reason: "Keep it",
    }),
  );
  expect(stream.respond).toHaveBeenCalledOnce();

  const failure = new Error("previous response rejected");
  await act(async () => {
    reject(failure);
    await expect(first).rejects.toBe(failure);
  });
  expect(toolCallPart(runtime.current, "call-delete")?.approval).toMatchObject({
    approved: false,
    reason: "Keep it",
  });
  await act(() => answer(runtime.current, "call-email", { approved: true }));
  expect(stream.respond).toHaveBeenLastCalledWith(
    {
      decisions: [{ type: "reject", message: "Keep it" }, { type: "approve" }],
    },
    { interruptId: "interrupt-2" },
  );
});

it("offers no approval while a second interrupt is also pending", async () => {
  const { runtime } = renderWithInterrupts([
    review,
    { id: "interrupt-2", value: { question: "Which folder?" } },
  ]);

  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")).toMatchObject({
      toolCallId: "call-delete",
    }),
  );
  expect(
    toolCallPart(runtime.current, "call-delete")?.approval,
  ).toBeUndefined();
});

it("asks only on the gated call when an earlier turn used the same tool call id", async () => {
  const { stream, runtime } = renderWithInterrupts(
    [review],
    [
      {
        id: "ai-0",
        _getType: () => "ai",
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
        _getType: () => "tool",
        content: "deleted",
        tool_call_id: "call-delete",
      },
      { id: "human-1", _getType: () => "human", content: "and the other one" },
      gatedTurn,
    ],
  );

  const approvals = () =>
    runtime.current.thread
      .getState()
      .messages.flatMap((message) =>
        message.content.flatMap((part) =>
          part.type === "tool-call" ? [[message.id, part.approval]] : [],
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
  expect(stream.respond).not.toHaveBeenCalled();
});

it("keeps approvals on the reviewed message when a parallel task appends a later AI message", async () => {
  const laterTurn: LangChainBaseMessage = {
    id: "ai-2",
    _getType: () => "ai",
    content: "Indexed the folder.",
  };
  const { stream, runtime, rerender } = renderWithInterrupts(
    [review],
    [gatedTurn],
  );
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    }),
  );

  stream.messages = [gatedTurn, laterTurn];
  mockUseStream.mockReturnValue({ ...stream });
  rerender();

  await waitFor(() =>
    expect(
      runtime.current.thread
        .getState()
        .messages.some((message) =>
          message.content.some(
            (part) =>
              part.type === "text" && part.text === "Indexed the folder.",
          ),
        ),
    ).toBe(true),
  );
  expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
    id: "call-delete",
    prompt: "Delete /tmp/a?",
  });

  await act(() =>
    answer(runtime.current, "call-delete", {
      approved: false,
      reason: "Keep it",
    }),
  );
  expect(stream.respond).toHaveBeenCalledOnce();
  expect(stream.respond).toHaveBeenCalledWith(
    { decisions: [{ type: "reject", message: "Keep it" }] },
    { interruptId: "interrupt-1" },
  );
});

it("restores approvals on the reviewed message when a later AI message is already in history", async () => {
  const laterTurn: LangChainBaseMessage = {
    id: "ai-2",
    _getType: () => "ai",
    content: "Indexed the folder.",
  };
  const { stream, runtime } = renderWithInterrupts(
    [review],
    [gatedTurn, laterTurn],
  );

  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    }),
  );

  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  expect(stream.respond).toHaveBeenCalledOnce();
  expect(stream.respond).toHaveBeenCalledWith(
    { decisions: [{ type: "approve" }] },
    { interruptId: "interrupt-1" },
  );
});

it("keeps approvals on the originally reviewed message when a later parallel AI message adds an identical pending call", async () => {
  const duplicateLaterTurn: LangChainBaseMessage = {
    id: "ai-2",
    _getType: () => "ai",
    content: "",
    tool_calls: [
      { id: "call-delete-2", name: "delete_file", args: { path: "/tmp/a" } },
    ],
  };
  const { stream, runtime, rerender } = renderWithInterrupts(
    [review],
    [gatedTurn],
  );
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    }),
  );

  stream.messages = [gatedTurn, duplicateLaterTurn];
  mockUseStream.mockReturnValue({ ...stream });
  rerender();

  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete-2")).toBeDefined(),
  );
  expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
    id: "call-delete",
    prompt: "Delete /tmp/a?",
  });
  expect(
    toolCallPart(runtime.current, "call-delete-2")?.approval,
  ).toBeUndefined();
});

it("keeps approvals visible during a staged edit when stream.messages replaces the message object", async () => {
  const human1: LangChainBaseMessage = {
    id: "h-1",
    _getType: () => "human",
    content: "clean up",
  };
  const human2: LangChainBaseMessage = {
    id: "h-2",
    _getType: () => "human",
    content: "follow up",
  };
  const { stream, runtime, rerender } = renderWithInterrupts(
    [review],
    [human1, gatedTurn, human2],
  );
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    }),
  );

  await act(async () => {
    runtime.current.thread.append({
      role: "user",
      parentId: "ai-1",
      content: [{ type: "text", text: "edited follow up" }],
      startRun: false,
    });
  });

  // Stream replaces the underlying AI message with a fresh object for the same id.
  stream.messages = [
    { ...human1 },
    { ...gatedTurn, tool_calls: [...(gatedTurn.tool_calls ?? [])] },
    { ...human2 },
  ];
  mockUseStream.mockReturnValue({ ...stream });
  rerender();

  await waitFor(() => {
    expect(toolCallPart(runtime.current, "call-delete")?.approval).toEqual({
      id: "call-delete",
      prompt: "Delete /tmp/a?",
    });
  });

  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  expect(stream.respond).toHaveBeenCalledOnce();
  expect(stream.respond).toHaveBeenCalledWith(
    { decisions: [{ type: "approve" }] },
    { interruptId: "interrupt-1" },
  );
});

it("does not attach a pending review to an earlier turn whose matching call already has a tool result", async () => {
  const { runtime } = renderWithInterrupts(
    [review],
    [
      gatedTurn,
      {
        id: "tool-1",
        _getType: () => "tool",
        content: "deleted",
        tool_call_id: "call-delete",
      },
      { id: "ai-2", _getType: () => "ai", content: "Done." },
    ],
  );

  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")).toBeDefined(),
  );
  expect(
    toolCallPart(runtime.current, "call-delete")?.approval,
  ).toBeUndefined();
});

it("does not show the approval on an earlier message when a staged edit truncates the reviewed turn", async () => {
  const earlierTurn: LangChainBaseMessage = {
    id: "ai-0",
    _getType: () => "ai",
    content: "",
    tool_calls: [
      { id: "call-delete", name: "delete_file", args: { path: "/tmp/old" } },
    ],
  };
  const earlierResult: LangChainBaseMessage = {
    id: "tool-0",
    _getType: () => "tool",
    content: "deleted",
    tool_call_id: "call-delete",
  };
  const human1: LangChainBaseMessage = {
    id: "h-1",
    _getType: () => "human",
    content: "and this one",
  };
  const { runtime } = renderWithInterrupts(
    [review],
    [earlierTurn, earlierResult, human1, gatedTurn],
  );
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")).toBeDefined(),
  );

  await act(async () => {
    runtime.current.thread.append({
      role: "user",
      parentId: "ai-0",
      content: [{ type: "text", text: "different follow up" }],
      startRun: false,
    });
  });

  await waitFor(() =>
    expect(runtime.current.thread.getState().messages).toHaveLength(2),
  );
  expect(
    toolCallPart(runtime.current, "call-delete")?.approval,
  ).toBeUndefined();
});

it("answers the pending call when an identical call already has a result", async () => {
  const turn = {
    ...gatedTurn,
    tool_calls: [
      { id: "done", name: "delete_file", args: { path: "/tmp/a" } },
      ...gatedTurn.tool_calls!,
    ],
  };
  const { runtime, stream } = renderWithInterrupts(
    [review],
    [
      turn,
      {
        id: "result",
        _getType: () => "tool",
        content: "deleted",
        tool_call_id: "done",
      },
    ],
  );
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.approval?.id).toBe(
      "call-delete",
    ),
  );
  expect(toolCallPart(runtime.current, "done")?.approval).toBeUndefined();
  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  expect(stream.respond).toHaveBeenCalledWith(
    { decisions: [{ type: "approve" }] },
    { interruptId: review.id },
  );
});

it.each(["other", "call-delete"])(
  "leaves an ambiguous review in history to the interrupt hooks with id %s",
  async (id) => {
    const second = {
      ...gatedTurn,
      id: "ai-2",
      tool_calls: [{ id, name: "delete_file", args: { path: "/tmp/a" } }],
    };
    const { runtime } = renderWithInterrupts(
      [review],
      [
        gatedTurn,
        { id: "human", _getType: () => "human", content: "again" },
        second,
      ],
    );

    await waitFor(() =>
      expect(runtime.current.thread.getState().messages).toHaveLength(3),
    );
    expect(
      runtime.current.thread
        .getState()
        .messages.flatMap((message) =>
          message.content.flatMap((part) =>
            part.type === "tool-call" ? [part.approval] : [],
          ),
        ),
    ).toEqual([undefined, undefined]);
  },
);

it("withholds approval when the staged call has different arguments for the same ids", async () => {
  const human = { id: "h-2", _getType: () => "human", content: "follow up" };
  const old = {
    ...gatedTurn,
    tool_calls: [
      { name: "delete_file", id: "call-delete", args: { path: "/tmp/other" } },
    ],
  };
  const { stream, runtime, rerender } = renderWithInterrupts([], [old, human]);
  await waitFor(() =>
    expect(toolCallPart(runtime.current, "call-delete")?.args).toEqual({
      path: "/tmp/other",
    }),
  );
  await act(async () => {
    runtime.current.thread.append({
      role: "user",
      parentId: "ai-1",
      content: [{ type: "text", text: "edited follow up" }],
      startRun: false,
    });
  });
  mockUseStream.mockReturnValue({
    ...stream,
    messages: [gatedTurn, human],
    interrupt: review,
    interrupts: [review],
  });
  rerender();
  expect(toolCallPart(runtime.current, "call-delete")?.args).toEqual({
    path: "/tmp/other",
  });
  expect(
    toolCallPart(runtime.current, "call-delete")?.approval,
  ).toBeUndefined();
  expect(() =>
    answer(runtime.current, "call-delete", { approved: true }),
  ).toThrow("Tool call has no pending approval");
  expect(stream.respond).not.toHaveBeenCalled();
});

it("does not reuse a partial approval when the same ids now refer to different arguments", async () => {
  const { runtime, stream, rerender } = renderWithInterrupts(
    [twoCallReview],
    [twoCallTurn],
  );
  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  const args = { path: "/tmp/other" };
  const changed = {
    ...twoCallReview,
    value: {
      ...twoCallReview.value,
      actionRequests: twoCallReview.value.actionRequests.map((request) =>
        request.name === "delete_file" ? { ...request, args } : request,
      ),
    },
  };
  const turn = {
    ...twoCallTurn,
    tool_calls: twoCallTurn.tool_calls!.map((call) =>
      call.name === "delete_file" ? { ...call, args } : call,
    ),
  };
  mockUseStream.mockReturnValue({
    ...stream,
    messages: [turn],
    interrupt: changed,
    interrupts: [changed],
  });
  rerender();
  expect(
    toolCallPart(runtime.current, "call-delete")?.approval?.approved,
  ).toBeUndefined();
  await act(() => answer(runtime.current, "call-email", { approved: true }));
  expect(stream.respond).not.toHaveBeenCalled();
});

it("retains the original review while another interrupt hides its approvals", async () => {
  const { runtime, stream, rerender } = renderWithInterrupts([review]);
  const later = {
    ...gatedTurn,
    id: "ai-2",
    tool_calls: [
      { name: "delete_file", id: "other", args: { path: "/tmp/a" } },
    ],
  };
  mockUseStream.mockReturnValue({
    ...stream,
    interrupts: [review, { id: "second" }],
  });
  rerender();
  expect(
    toolCallPart(runtime.current, "call-delete")?.approval,
  ).toBeUndefined();
  mockUseStream.mockReturnValue({ ...stream, messages: [later] });
  rerender();
  expect(toolCallPart(runtime.current, "other")).toBeDefined();
  expect(toolCallPart(runtime.current, "other")?.approval).toBeUndefined();

  mockUseStream.mockReturnValue({ ...stream, messages: [gatedTurn, later] });
  rerender();
  expect(toolCallPart(runtime.current, "call-delete")?.approval?.id).toBe(
    "call-delete",
  );
  expect(toolCallPart(runtime.current, "other")?.approval).toBeUndefined();
});

it("discards a decision when the provider mutates the reviewed arguments in place", async () => {
  const args = { path: "/tmp/a" };
  const turn = {
    ...twoCallTurn,
    tool_calls: twoCallTurn.tool_calls!.map((call) =>
      call.name === "delete_file" ? { ...call, args } : call,
    ),
  };
  const request = structuredClone(twoCallReview);
  const { runtime, stream, rerender } = renderWithInterrupts([request], [turn]);
  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  args.path = "/tmp/other";
  request.value.actionRequests[0]!.args.path = args.path;
  mockUseStream.mockReturnValue({
    ...stream,
    messages: [{ ...turn }],
    interrupts: [request],
  });
  rerender();
  expect(
    toolCallPart(runtime.current, "call-delete")?.approval?.approved,
  ).toBeUndefined();
  await act(() => answer(runtime.current, "call-email", { approved: true }));
  expect(stream.respond).not.toHaveBeenCalled();
});

it("answers the original review after a later turn reuses and completes the call id", async () => {
  const { runtime, stream, rerender } = renderWithInterrupts([review]);
  expect(toolCallPart(runtime.current, "call-delete")?.approval?.id).toBe(
    "call-delete",
  );
  mockUseStream.mockReturnValue({
    ...stream,
    messages: [
      gatedTurn,
      { id: "h", _getType: () => "human", content: "another task" },
      { ...gatedTurn, id: "ai-2" },
      {
        id: "t",
        _getType: () => "tool",
        tool_call_id: "call-delete",
        content: "deleted",
      },
    ],
  });
  rerender();
  expect(toolCallPart(runtime.current, "call-delete")?.approval?.id).toBe(
    "call-delete",
  );
  await act(() => answer(runtime.current, "call-delete", { approved: true }));
  expect(stream.respond).toHaveBeenCalledWith(
    { decisions: [{ type: "approve" }] },
    { interruptId: review.id },
  );
});
