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
  const first = {
    id: "a",
    calls: [{ id: "call-1", name: "lookup", args: {} }],
  };
  const second = {
    id: "b",
    calls: [{ id: "call-2", name: "lookup", args: {} }],
  };
  const match = (
    messages: { id?: string; calls: typeof first.calls }[],
    previous: ToolApprovalBinding | null = null,
    key = "review",
  ) =>
    matchPendingToolApproval(
      [{ id: key }],
      previous,
      messages,
      (message) => ({ messageId: message.id, toolCalls: message.calls }),
      (_, calls) => calls.map((call) => ({ toolCallId: call.id })),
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

  it("does not choose between matching turns even when both use the same call id", () => {
    expect(match([first, second]).binding).toBeNull();
    expect(match([first, { ...first, id: "b" }]).binding).toBeNull();
  });

  it("retains the reviewed occurrence when a snapshot assigns a server id", () => {
    const original = match([{ calls: first.calls }]);
    expect(original.binding).not.toBeNull();
    const replay = match([first], original.binding);
    expect(replay.message).toBe(first);
    expect(replay.binding).toBe(original.binding);
    expect(match([second], replay.binding).gates).toEqual([]);
  });

  it("keeps an idless review from moving to a later reuse of the call id after a result", () => {
    const turn = { toolCalls: first.calls, messageId: undefined };
    const result = { toolCallId: "call-1" };
    const resolve = (
      messages: (typeof turn | typeof result)[],
      previous: ToolApprovalBinding | null,
    ) =>
      matchPendingToolApproval(
        [{ id: "review" }],
        previous,
        messages,
        (message) => message,
        (_, calls) => calls.map((call) => ({ toolCallId: call.id })),
      );
    const original = resolve([turn], null);
    expect(original.gates).toHaveLength(1);
    expect(resolve([turn, { ...turn }, result], original.binding).message).toBe(
      turn,
    );
    expect(
      resolve([turn, result, { ...turn }], original.binding).gates,
    ).toEqual([]);
  });
});
