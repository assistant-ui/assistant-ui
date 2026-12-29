// @vitest-environment node
import { describe, expect, it } from "vitest";
import { codexStream } from "./codex-stream.ts";
import { logFormats, readMessages } from "./read-messages.ts";

const startedAtMs = Date.UTC(2026, 11, 18, 10);
// Codex 0.180.0 gives the time on the item and beside it.
const item = (method: string, item: Record<string, unknown>) => ({
  method: `item/${method}`,
  params: { threadId: "t1", item: { ...item, startedAtMs }, startedAtMs },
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

  it("is the message the rollout gives, through a web search and items it doesn't know", () => {
    const { push } = codexStream();
    push(item("started", { type: "reasoning", id: "rs1", summary: [] }));
    push(thinks("Look it up"));
    push(
      item("completed", { type: "reasoning", id: "rs1", summary: ["Look"] }),
    );
    push(item("started", { type: "webSearch", id: "ws1", query: "x" }));
    push(item("started", { type: "new", id: "n1" }));
    push({ method: "item/started" });
    push(item("started", { type: "agentMessage", id: "msg1", text: "" }));
    const streamed = push(delta("agentMessage/delta", "msg1", "Found"))!;

    const line = (type: string, payload: object) =>
      JSON.stringify({ type, timestamp: "2026-12-18T10:00:00.000Z", payload });
    const said = (type: string, more: object) =>
      line("response_item", { type, ...more });
    const text = (text: string) => [{ type: "text", text }];
    let end = 0;
    const entries = [
      line("session_meta", { id: "t1", cwd: "/repo" }),
      line("event_msg", { type: "task_started" }),
      said("message", { id: "u1", role: "user", content: text("Begin") }),
      said("reasoning", { id: "rs1", summary: ["Look"] }),
      said("web_search_call", { id: "ws1", action: { query: "x" } }),
      said("message", {
        id: "msg1",
        role: "assistant",
        content: text("Found"),
      }),
    ].map((text) => ({ text, at: end, end: (end += text.length + 1) }));
    const format = logFormats.codex({ path: "rollout.jsonl", session: "t1" });
    const read = readMessages(format, entries.toReversed(), { count: 9 });
    const written = read.messages.at(-1)!;
    expect(streamed.id).toBe(written.id);
    expect(streamed.children).toEqual(
      written.children.filter(({ type }) => type !== "call"),
    );
  });

  it("takes whatever a server sends, without throwing or growing", () => {
    const { push } = codexStream();
    const late = { type: "reasoning", id: "rs1", summary: [] };
    const started = push({
      method: "item/started",
      params: { item: { ...late, startedAtMs: 1e16 }, startedAtMs: "x" },
    })!;
    expect(started).toMatchObject({ id: "rs1" });
    expect(started).not.toHaveProperty("at");
    for (const index of [1e9, -1, 1.5, { toString: null }, "0", null])
      expect(push(thinks("x", index as number))!.children).toEqual([]);
    expect(push(thinks("Third", 2))!.children).toEqual([
      { type: "reasoning", text: "Third" },
    ]);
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
