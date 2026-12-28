import { describe, expect, it } from "vitest";
import type { ToolCallNode } from "../nodes.ts";
import { ConversationBuilder, emptyConversation } from "./builder.ts";

const start = () => {
  const builder = new ConversationBuilder(emptyConversation("c"));
  builder.startAssistant("a");
  return builder;
};
const contentOf = (builder: ConversationBuilder) =>
  builder.tree.children[0]!.children;

describe("ConversationBuilder", () => {
  it("starts a new text when a step reuses the id of one that ended", async () => {
    const builder = start();
    builder.appendText("prose", "0", "one");
    builder.endText("prose", "0");
    builder.setToolArgs("t", "search", {});
    builder.appendText("prose", "0", "");
    builder.appendText("prose", "0", "two");
    await builder.parse();
    expect(contentOf(builder).map((node) => node.type)).toEqual([
      "prose",
      "tool-call",
      "prose",
    ]);
    expect(JSON.stringify(contentOf(builder)[0])).toContain("one");
    expect(JSON.stringify(contentOf(builder)[2])).toContain("two");
  });

  it("parses a call's args once per frame, and before the call runs", async () => {
    const builder = start();
    const call = () => contentOf(builder)[0] as ToolCallNode;
    builder.startToolCall("t", "write");
    builder.appendToolArgs("t", '{"text":"a');
    expect(call().args).toEqual({});
    await builder.parse();
    expect(call().args).toEqual({ text: "a" });
    builder.appendToolArgs("t", 'b"}');
    builder.setToolArgs("t", "write");
    expect(call()).toMatchObject({ args: { text: "ab" }, status: "running" });
  });

  it("keeps the input a call was given over its streamed text", async () => {
    const builder = start();
    builder.startToolCall("t", "write");
    builder.appendToolArgs("t", '{"n":1}');
    builder.setToolArgs("t", "write", { n: 2 });
    await builder.parse();
    expect(contentOf(builder)[0]).toMatchObject({ args: { n: 2 } });
  });

  it("holds results as the client reads them, and refuses what JSON cannot hold", () => {
    const builder = start();
    builder.setToolArgs("t", "search", {});
    builder.setToolResult("t", { value: { at: new Date(0), n: NaN } });
    expect(contentOf(builder)[0]).toMatchObject({
      children: [{ value: { at: "1970-01-01T00:00:00.000Z", n: null } }],
    });
    expect(() => builder.setToolResult("t", { value: 1n })).toThrow(TypeError);
    builder.setToolResult("t", { value: undefined });
    expect(contentOf(builder)[0]).toMatchObject({
      children: [{ value: null }],
    });
    builder.setToolArgs("u", "search", { n: NaN });
    expect(contentOf(builder)[1]).toMatchObject({ args: { n: null } });
    expect(() => builder.setToolArgs("u", "search", 1n)).toThrow(TypeError);
  });

  it("runs a call on through its preliminary results", () => {
    const builder = start();
    builder.setToolArgs("t", "search", {});
    builder.setToolResult("t", { value: "half", preliminary: true });
    expect(contentOf(builder)[0]).toMatchObject({
      status: "running",
      children: [{ value: "half" }],
    });
    builder.setToolResult("t", { value: "all" });
    expect(contentOf(builder)[0]).toMatchObject({
      status: "done",
      children: [{ value: "all" }],
    });
  });
});
