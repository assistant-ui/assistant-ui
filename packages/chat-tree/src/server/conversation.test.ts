import type { Element } from "hast";
import { applyStatepatch } from "unist-util-statepatch";
import { describe, expect, it } from "vitest";
import { askWeather, readFrames } from "../__tests__/run.ts";
import type { ConversationNode, ProseNode, ToolCallNode } from "../nodes.ts";

const replay = (frames: Parameters<typeof applyStatepatch>[1][]) =>
  frames.reduce<ConversationNode>(
    (tree, ops) => applyStatepatch(tree, ops),
    undefined as never,
  );

const find = (nodes: readonly unknown[], tag: string): Element | undefined => {
  for (const node of nodes as Element[]) {
    if (node.type !== "element") continue;
    if (node.tagName === tag) return node;
    const inner = find(node.children, tag);
    if (inner) return inner;
  }
  return undefined;
};

describe("Conversation", () => {
  it("streams a streamText run as the tree: a user message, then reasoning, a tool call with its result, and prose as hast", async () => {
    const { conversation, frames } = await askWeather();
    expect(frames[0]![0]!.op).toBe("mount");
    const tree = replay(frames);
    expect(tree).toEqual(conversation.tree);
    expect(tree.status).toBe("idle");

    const [user, assistant] = tree.children;
    expect(user!.role).toBe("user");
    expect(user!.children).toEqual([
      {
        type: "prose",
        children: [{ type: "text", value: "What's the weather in Paris?" }],
      },
    ]);
    expect(assistant!.children.map((c) => c.type)).toEqual([
      "reasoning",
      "tool-call",
      "prose",
    ]);
    const call = assistant!.children[1] as ToolCallNode;
    expect(call).toMatchObject({
      name: "get_weather",
      args: { city: "Paris", unit: "celsius" },
      status: "done",
      children: [
        {
          type: "tool-result",
          value: { city: "Paris", temperature: 22, sky: "sunny" },
        },
      ],
    });
    const prose = assistant!.children[2] as ProseNode;
    expect(find(prose.children, "h2")).toBeDefined();
    expect(find(prose.children, "table")).toBeDefined();
    const code = find(prose.children, "code")!;
    expect(code.properties["className"]).toEqual(["language-ts"]);
    expect(code.data?.tokens?.length).toBeGreaterThan(30);
    expect(JSON.stringify(tree)).not.toContain('"position"');
  });

  it("streams a call's args as they parse, and text as appends", async () => {
    const { frames } = await askWeather();
    const args: unknown[] = [];
    let tree: ConversationNode | undefined;
    for (const ops of frames) {
      tree = applyStatepatch(tree as ConversationNode, ops);
      const call = tree.children[1]?.children[1];
      if (call?.type === "tool-call") args.push(call.args);
    }
    expect(args).toContainEqual({ city: "Paris" });
    const appends = frames
      .flat()
      .filter(
        (op) =>
          op.op === "add" &&
          typeof op.value === "string" &&
          op.path.includes("value"),
      );
    expect(appends.length).toBeGreaterThan(200);
  });

  it("gives a client that joins mid-run the tree so far in one mount, then the rest", async () => {
    const { conversation, frames } = await askWeather({ flushMs: 0 });
    // After the run, a follower gets the whole conversation as one mount and nothing else.
    const late = await readFrames(conversation.response());
    expect(late).toEqual([[{ op: "mount", value: conversation.tree }]]);
    expect(replay(frames)).toEqual(conversation.tree);
  });

  it("sends the same tree when frames are batched", async () => {
    const a = await askWeather();
    const b = await askWeather({ flushMs: 5 });
    expect(b.frames.length).toBeLessThan(a.frames.length);
    const strip = (tree: ConversationNode) =>
      JSON.parse(JSON.stringify(tree, (k, v) => (k === "id" ? undefined : v)));
    expect(strip(replay(b.frames))).toEqual(strip(replay(a.frames)));
  });
});
