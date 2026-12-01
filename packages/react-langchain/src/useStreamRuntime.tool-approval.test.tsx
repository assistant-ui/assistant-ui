// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { AssistantRuntime, ToolCallMessagePart } from "@assistant-ui/core";
import { AssistantRuntimeProvider } from "@assistant-ui/core/react";
import { useAui } from "@assistant-ui/store";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { LangChainBaseMessage } from "./types";

const { mockUseStream, streamController } = vi.hoisted(() => ({
  mockUseStream: vi.fn(),
  streamController: Symbol("STREAM_CONTROLLER"),
}));

vi.mock("@langchain/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@langchain/react")>()),
  STREAM_CONTROLLER: streamController,
  useChannel: vi.fn(() => []),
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
    [streamController]: {
      messageMetadataStore: { getSnapshot: vi.fn() },
      resolveSubagentNamespace: vi.fn(async () => {}),
      registry: { acquire: vi.fn() },
    },
  };
  mockUseStream.mockReturnValue(stream);
  const { result } = renderHook(() =>
    useStreamRuntime({ apiUrl: "/api" } as never),
  );
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AssistantRuntimeProvider runtime={result.current}>
      {children}
    </AssistantRuntimeProvider>
  );
  renderHook(() => useAui(), { wrapper: Wrapper });
  return { stream, runtime: result };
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
