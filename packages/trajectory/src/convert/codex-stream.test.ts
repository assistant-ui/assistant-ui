// @vitest-environment node
import { describe, expect, it } from "vitest";
import { codexStream } from "./codex-stream.ts";

const item = (method: string, item: Record<string, unknown>) => ({
  method: `item/${method}`,
  params: { threadId: "t1", item, startedAtMs: Date.UTC(2026, 11, 18, 10) },
});
const delta = (method: string, itemId: string, delta: string, more = {}) => ({
  method: `item/${method}`,
  params: { threadId: "t1", itemId, delta, ...more },
});
const turn = (method: string) => ({ method: `turn/${method}`, params: {} });
const thinks = (text: string, summaryIndex = 0) =>
  delta("reasoning/summaryTextDelta", "rs1", text, { summaryIndex });

describe("codexStream", () => {
  it("grows one message through thinking and text, under its first item's id", () => {
    const { push } = codexStream();
    expect(push(turn("started"))).toBeUndefined();
    expect(
      push(item("started", { type: "reasoning", id: "rs1", summary: [] })),
    ).toEqual({
      type: "message",
      id: "rs1",
      role: "assistant",
      status: "streaming",
      harness: "codex",
      at: "2026-12-18T10:00:00.000Z",
      children: [],
    });
    push(thinks("First"));
    push(thinks("Sec", 1));
    expect(push(thinks("ond", 1))!.children).toEqual([
      { type: "reasoning", text: "First\nSecond" },
    ]);
    push(item("started", { type: "agentMessage", id: "a1", text: "" }));
    push(delta("agentMessage/delta", "a1", "He"));
    expect(push(delta("agentMessage/delta", "a1", "llo"))).toMatchObject({
      id: "rs1",
      children: [{ type: "reasoning" }, { type: "text", text: "Hello" }],
    });
    // the finished item's own text counts, whatever the pieces were
    expect(
      push(item("completed", { type: "agentMessage", id: "a1", text: "Hi" }))!
        .children[1],
    ).toEqual({ type: "text", text: "Hi" });
  });

  it("stays through the answer's calls, until the next one begins", () => {
    const { push } = codexStream();
    push(item("started", { type: "agentMessage", id: "a1", text: "One" }));
    const calls = item("started", { type: "commandExecution", id: "c1" });
    expect(push(calls)!.id).toBe("a1");
    expect(
      push(item("started", { type: "agentMessage", id: "a2", text: "" }))!.id,
    ).toBe("a2");
  });

  it("begins a new message after a model call that made no call", () => {
    const { push } = codexStream();
    push(item("started", { type: "agentMessage", id: "a1", text: "One" }));
    push({ method: "thread/tokenUsage/updated", params: {} });
    expect(
      push(item("started", { type: "agentMessage", id: "a2", text: "Two" })),
    ).toMatchObject({ id: "a2", children: [{ text: "Two" }] });
  });

  it("is gone when the turn ends, and takes nothing it doesn't know", () => {
    const { push } = codexStream();
    expect(push({ method: "item/started" })).toBeUndefined();
    expect(push(delta("agentMessage/delta", "a0", "x"))).toBeUndefined();
    push(item("started", { type: "agentMessage", id: "a1", text: "One" }));
    expect(
      push(delta("commandExecution/outputDelta", "a1", "x"))!.children,
    ).toEqual([{ type: "text", text: "One" }]);
    expect(push(turn("completed"))).toBeUndefined();
  });
});
