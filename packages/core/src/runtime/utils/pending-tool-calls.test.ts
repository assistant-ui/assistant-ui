import { describe, expect, it } from "vitest";
import {
  createToolCallCancellationStub,
  matchPendingToolApproval,
  type ToolApprovalBinding,
  scanPendingToolCalls,
} from "./pending-tool-calls";

type Message =
  | { type: "user" }
  | { type: "assistant"; toolCalls: { id: string; name: string }[] }
  | { type: "tool"; toolCallId: string };

const getPendingToolCalls = (messages: readonly Message[]) =>
  scanPendingToolCalls(
    messages,
    (message) =>
      message.type === "assistant"
        ? { toolCalls: message.toolCalls }
        : message.type === "tool"
          ? { toolCallId: message.toolCallId }
          : undefined,
    (toolCall) => toolCall.id,
  );

describe("scanPendingToolCalls", () => {
  it("returns tool calls without matching results in history order", () => {
    expect(
      getPendingToolCalls([
        { type: "user" },
        {
          type: "assistant",
          toolCalls: [
            { id: "call-1", name: "first" },
            { id: "call-2", name: "second" },
          ],
        },
        { type: "tool", toolCallId: "call-1" },
        { type: "user" },
        {
          type: "assistant",
          toolCalls: [{ id: "call-3", name: "third" }],
        },
      ]),
    ).toEqual([
      { id: "call-2", name: "second" },
      { id: "call-3", name: "third" },
    ]);
  });
});

describe("createToolCallCancellationStub", () => {
  it("creates an error tool result with the cancellation payload", () => {
    expect(
      createToolCallCancellationStub({ id: "call-1", name: "lookup" }),
    ).toEqual({
      type: "tool",
      name: "lookup",
      tool_call_id: "call-1",
      content: JSON.stringify({ cancelled: true }),
      status: "error",
    });
  });
});

describe("matchPendingToolApproval", () => {
  const first = { id: "a", calls: [{ id: "call-1" }] };
  const second = { id: "b", calls: [{ id: "call-2" }] };
  const match = (
    messages: (typeof first)[],
    previous: ToolApprovalBinding | null = null,
    key = "review",
  ) =>
    matchPendingToolApproval(
      key,
      previous,
      messages,
      messages.flatMap((message) => message.calls),
      (message) => message.calls,
      (calls) => calls.map((call) => ({ toolCallId: call.id })),
    );

  it("keeps the original binding through missing or replaced calls until a new review", () => {
    const initial = match([first]);
    const missing = match([second], initial.binding);
    expect(missing.gates).toEqual([]);
    expect(
      match([{ ...first, calls: second.calls }], missing.binding).gates,
    ).toEqual([]);
    expect(match([{ ...first }, second], missing.binding).gates).toEqual([
      { toolCallId: "call-1" },
    ]);
    expect(match([second], missing.binding, "next").message).toBe(second);
  });

  it("does not choose between matching turns or duplicate ids", () => {
    expect(match([first, second]).binding).toBeNull();
    const duplicate = { id: "call-1" };
    expect(
      matchPendingToolApproval(
        "review",
        null,
        [{ ...first, calls: [...first.calls, duplicate] }],
        [duplicate],
        (message) => message.calls,
        (calls) => calls.map((call) => ({ toolCallId: call.id })),
      ).binding,
    ).toBeNull();
  });
});
