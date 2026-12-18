import { describe, expect, it } from "vitest";
import type { ThreadAssistantMessage } from "../../types/message";
import { shouldContinue } from "./should-continue";

const makeMessage = (
  overrides: Partial<ThreadAssistantMessage>,
): ThreadAssistantMessage => ({
  id: "msg-1",
  role: "assistant",
  createdAt: new Date(),
  content: [],
  status: { type: "complete", reason: "stop" },
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
  ...overrides,
});

const toolCall = (toolName: string, result?: unknown) => ({
  type: "tool-call" as const,
  toolCallId: `call-${toolName}`,
  toolName,
  args: {},
  argsText: "{}",
  ...(result !== undefined ? { result } : {}),
});

describe("shouldContinue", () => {
  it("returns false when status is not requires-action", () => {
    const msg = makeMessage({
      status: { type: "complete", reason: "stop" },
    });
    expect(shouldContinue(msg, undefined)).toBe(false);
  });

  it("returns false when reason is not tool-calls", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "interrupt" },
    });
    expect(shouldContinue(msg, undefined)).toBe(false);
  });

  it("returns true when all tool calls have results (no humanToolNames)", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [toolCall("search", "found it"), toolCall("calculate", 42)],
    });
    expect(shouldContinue(msg, undefined)).toBe(true);
  });

  it("returns false when some tool calls have no result (no humanToolNames)", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [toolCall("search", "found it"), toolCall("calculate")],
    });
    expect(shouldContinue(msg, undefined)).toBe(false);
  });

  it("returns true when unresolved tool call is not a human tool", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [toolCall("auto-tool")],
    });
    expect(shouldContinue(msg, ["human-approval"])).toBe(true);
  });

  it("returns false when unresolved tool call IS a human tool", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [toolCall("human-approval")],
    });
    expect(shouldContinue(msg, ["human-approval"])).toBe(false);
  });

  it("returns true for non-tool-call content parts", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [
        { type: "text", text: "Hello" } as any,
        toolCall("search", "done"),
      ],
    });
    expect(shouldContinue(msg, undefined)).toBe(true);
  });

  it("returns false while a tool call has a pending approval", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [{ ...toolCall("deploy"), approval: { id: "a1" } }],
    });
    expect(shouldContinue(msg, undefined)).toBe(false);
    expect(shouldContinue(msg, ["human-approval"])).toBe(false);
  });

  it("does not read a null approval as a pending one", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [
        { ...toolCall("deploy"), approval: null } as never,
        toolCall("search", "ok"),
      ],
    });
    expect(shouldContinue(msg, [])).toBe(true);
  });

  it("does not count a null approval as an answer to a human tool", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [{ ...toolCall("confirm"), approval: null } as never],
    });
    expect(shouldContinue(msg, ["confirm"])).toBe(false);
    expect(shouldContinue(msg, undefined)).toBe(false);
  });

  it("returns true when a decided approval has no result", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [
        { ...toolCall("deploy"), approval: { id: "a1", approved: true } },
      ],
    });
    expect(shouldContinue(msg, undefined)).toBe(true);
    expect(shouldContinue(msg, ["human-approval"])).toBe(true);
  });

  it("exempts approval-gated tool calls from the human tool result requirement", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [
        {
          ...toolCall("human-approval"),
          approval: { id: "a1", approved: true },
        },
      ],
    });
    expect(shouldContinue(msg, ["human-approval"])).toBe(true);
  });

  it("returns false when a human tool call only has a preliminary result", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [
        {
          ...toolCall("human-approval", { preview: true }),
          isPreliminary: true,
        },
      ],
    });
    expect(shouldContinue(msg, ["human-approval"])).toBe(false);
    expect(shouldContinue(msg, undefined)).toBe(false);
  });

  it("returns false while a pending approval only has a preliminary result", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [
        {
          ...toolCall("deploy", { preview: true }),
          isPreliminary: true,
          approval: { id: "a1" },
        },
      ],
    });
    expect(shouldContinue(msg, undefined)).toBe(false);
    expect(shouldContinue(msg, ["human-approval"])).toBe(false);
  });

  it("returns true when a preliminary result is on a tool that is not a human tool", () => {
    const msg = makeMessage({
      status: { type: "requires-action", reason: "tool-calls" },
      content: [
        { ...toolCall("auto-tool", { progress: 0.5 }), isPreliminary: true },
      ],
    });
    expect(shouldContinue(msg, ["human-approval"])).toBe(true);
  });
});
