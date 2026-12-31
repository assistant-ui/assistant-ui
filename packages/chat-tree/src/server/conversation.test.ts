import type { Element } from "hast";
import { applyStatepatch } from "unist-util-statepatch";
import { describe, expect, it, vi } from "vitest";
import { LONG_ANSWER } from "../__tests__/model.ts";
import { askWeather, readFrames } from "../__tests__/run.ts";
import { Conversation } from "./conversation.ts";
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
  it("keeps the page's id for a message, and refuses one it already has or one that is no id", async () => {
    const conversation = new Conversation("c");
    const run = (id: unknown) =>
      conversation.run({ id: id as string, text: "Hi" }, async (builder) => {
        builder.startAssistant("reply");
      });
    await run("a-1_B").text();
    const before = conversation.tree;
    expect(before.children.map((m) => m.id)).toEqual(["a-1_B", "reply"]);
    for (const id of ["a-1_B", "reply"]) expect(run(id).status).toBe(409);
    for (const id of [
      "",
      "a b",
      "a\n",
      "é",
      "a".repeat(65),
      undefined,
      1,
      ["a"],
    ])
      expect(run(id).status).toBe(400);
    expect(conversation.tree).toBe(before);
    expect(run("a".repeat(64)).status).toBe(200);
  });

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
    const conversation = new Conversation("c", { flushMs: 0 });
    let joined: Response | undefined;
    const run = conversation.run(
      { id: "hi", text: "Hi" },
      async (builder, changed) => {
        builder.appendText("prose", "t", "One");
        await changed();
        joined = conversation.response({
          headers: new Headers({ "x-a": "1" }),
        });
        builder.appendText("prose", "t", " two");
        await changed();
      },
    );
    await readFrames(run);
    expect(joined!.headers.get("x-a")).toBe("1");
    expect(joined!.headers.get("content-type")).toBe("text/event-stream");
    const [mount, ...rest] = await readFrames(joined!);
    expect(JSON.stringify(mount)).toContain("One");
    expect(JSON.stringify(mount)).not.toContain("two");
    expect(rest.length).toBeGreaterThan(0);
    expect(replay([mount!, ...rest])).toEqual(conversation.tree);
    // After the run, a follower gets the whole conversation as one mount and nothing else.
    expect(await readFrames(conversation.response())).toEqual([
      [{ op: "mount", value: conversation.tree }],
    ]);
  });

  it("sends the same tree when frames are batched", async () => {
    const a = await askWeather();
    const b = await askWeather({ flushMs: 5 });
    expect(b.frames.length).toBeLessThan(a.frames.length);
    const strip = (tree: ConversationNode) =>
      JSON.parse(JSON.stringify(tree, (k, v) => (k === "id" ? undefined : v)));
    expect(strip(replay(b.frames))).toEqual(strip(replay(a.frames)));
  });

  it("parses a frame's deltas once, after the frame's wait", async () => {
    const { frames, conversation } = await askWeather({
      flushMs: 20,
      delayMs: 1,
    });
    const deltas = Math.ceil(LONG_ANSWER.length / 4);
    expect(frames.length).toBeLessThan(deltas / 2);
    expect(replay(frames)).toEqual(conversation.tree);
  });

  it("parses incrementally by default: a settled block is never sent again", async () => {
    const { frames, conversation } = await askWeather();
    let tree: ConversationNode | undefined;
    let heading: unknown;
    for (const ops of frames) {
      tree = applyStatepatch(tree as ConversationNode, ops);
      const prose = tree.children[1]?.children[2] as ProseNode | undefined;
      if (heading === undefined && (prose?.children.length ?? 0) > 2)
        heading = prose!.children[0];
    }
    const prose = tree!.children[1]!.children[2] as ProseNode;
    expect(prose.children[0]).toBe(heading);
    expect(tree).toEqual(conversation.tree);
    expect(find(prose.children, "h2")).toBeDefined();
    expect(find(prose.children, "table")).toBeDefined();
    expect(find(prose.children, "code")?.data?.tokens?.length).toBeGreaterThan(
      30,
    );
  });

  describe("ends a text's markdown when its stream ends, so `**bold` is not closed in the final tree", () => {
    const bold = [
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [{ type: "text", value: "**bold" }],
      },
    ];
    const strongs = (frames: Parameters<typeof replay>[0]) => {
      let tree: ConversationNode | undefined;
      let seen = 0;
      for (const ops of frames) {
        tree = applyStatepatch(tree as ConversationNode, ops);
        const prose = tree.children[1]?.children.at(-1);
        if (prose?.type === "prose" && find(prose.children, "strong")) seen++;
      }
      return seen;
    };

    it("on text-end", async () => {
      const { frames, conversation } = await askWeather({ answer: "**bold" });
      expect(strongs(frames)).toBeGreaterThan(0);
      const tree = replay(frames);
      expect(tree).toEqual(conversation.tree);
      expect(tree.children[1]!.children.at(-1)!.children).toEqual(bold);
    });

    it("when the run ends without a text-end", async () => {
      const conversation = new Conversation("c2", { flushMs: 0 });
      const frames = await readFrames(
        conversation.run({ id: "hi", text: "Hi" }, async (builder, changed) => {
          builder.appendText("prose", "t", "**bo");
          await changed();
          builder.appendText("prose", "t", "ld");
          await changed();
        }),
      );
      expect(strongs(frames)).toBe(2);
      expect(replay(frames).children[1]!.children[0]!.children).toEqual(bold);
    });
  });

  it("fails the calls a failed run left unfinished, and keeps the others", async () => {
    const conversation = new Conversation("c", { onError: () => {} });
    const frames = await readFrames(
      conversation.run({ id: "hi", text: "Hi" }, async (builder) => {
        builder.setToolArgs("done", "search", {});
        builder.setToolResult("done", { value: 1 });
        builder.setToolArgs("refused", "search", {});
        builder.setToolResult("refused", { error: "denied" });
        builder.setToolArgs("half", "search", {});
        builder.setToolResult("half", { value: "some", preliminary: true });
        builder.setToolArgs("running", "search", {});
        builder.setToolArgs("waiting", "search", {});
        builder.requestToolApproval("waiting");
        builder.startToolCall("streaming", "search");
        builder.appendToolArgs("streaming", '{"q":"par');
        throw new Error("boom");
      }),
    );
    const tree = replay(frames);
    expect(tree).toEqual(conversation.tree);
    const interrupted = {
      status: "failed",
      children: [
        {
          type: "tool-result",
          error: "The run failed before this tool finished.",
        },
      ],
    };
    expect(tree.children[1]!.children).toMatchObject([
      { id: "done", status: "done", children: [{ value: 1 }] },
      { id: "refused", status: "failed", children: [{ error: "denied" }] },
      { id: "half", ...interrupted },
      { id: "running", ...interrupted },
      { id: "waiting", ...interrupted },
      { id: "streaming", args: { q: "par" }, ...interrupted },
    ]);
  });

  it("sends later frames after one failed, even when onError throws", async () => {
    const onError = vi.fn(() => {
      throw new Error("reporter");
    });
    const conversation = new Conversation("c", { flushMs: 1, onError });
    const parse = conversation.builder.parse.bind(conversation.builder);
    const frames = readFrames(
      conversation.run({ id: "hi", text: "Hi" }, async (builder, changed) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        vi.spyOn(builder, "parse").mockRejectedValueOnce(new Error("frame"));
        builder.appendText("prose", "t", "One");
        void changed();
        await new Promise((resolve) => setTimeout(resolve, 20));
        builder.parse = parse;
      }),
    );
    expect(replay(await frames)).toEqual(conversation.tree);
    expect(JSON.stringify(conversation.tree)).toContain("One");
    expect(onError).toHaveBeenCalledExactlyOnceWith(new Error("frame"));
  });

  it("drops a follower that stops reading, and only that one", async () => {
    const conversation = new Conversation("c", { flushMs: 0 });
    let stuck: Response | undefined;
    const run = conversation.run(
      { id: "hi", text: "Hi" },
      async (builder, changed) => {
        stuck = conversation.response();
        for (let i = 0; i < 1100; i++) {
          builder.appendText("prose", "t", "a");
          await changed();
          // Lets the reader of the first response keep up.
          if (i % 50 === 0) await new Promise((resolve) => setTimeout(resolve));
        }
      },
    );
    expect(replay(await readFrames(run))).toEqual(conversation.tree);
    await expect(readFrames(stuck!)).rejects.toThrow("too slowly");
  });

  it("keeps a second run's followers when it starts as the first one ends", async () => {
    const conversation = new Conversation("c3");
    const first = conversation.run({ id: "a", text: "a" }, async (builder) => {
      builder.appendText("prose", "0", "```ts\nconst a = 1;\n```");
    });
    while (conversation.running) await Promise.resolve();
    const second = conversation.run({ id: "b", text: "b" }, async (builder) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      builder.appendText("prose", "0", "late");
    });
    expect(replay(await readFrames(first)).children).toHaveLength(2);
    expect(replay(await readFrames(second))).toEqual(conversation.tree);
    expect(conversation.tree.children).toHaveLength(4);
  });

  it("waits longer for the next frame when frames are slow to make", async () => {
    vi.useFakeTimers();
    try {
      const wait = (ms: number) =>
        new Promise<void>((resolve) => setTimeout(resolve, ms));
      const conversation = new Conversation("c4", { flushMs: 10 });
      const { builder } = conversation;
      const parse = builder.parse.bind(builder);
      vi.spyOn(builder, "parse").mockImplementation(async () => {
        await wait(100);
        await parse();
      });
      const frames = readFrames(
        conversation.run({ id: "a", text: "a" }, async (_, changed) => {
          for (let i = 0; i < 300; i++) {
            builder.appendText("prose", "0", "word ");
            void changed();
            await wait(10);
          }
        }),
      );
      await vi.runAllTimersAsync();
      // 3 seconds of text: a frame each 300 ms, beside the mount, the message and the end.
      expect((await frames).length).toBeGreaterThan(5);
      expect((await frames).length).toBeLessThanOrEqual(14);
      expect(replay(await frames)).toEqual(conversation.tree);
    } finally {
      vi.useRealTimers();
    }
  });
});
