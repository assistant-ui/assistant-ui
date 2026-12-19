import { readUIMessageStream, type UIMessage, type UIMessageChunk } from "ai";
import { applyStatepatch, type StatepatchOp } from "unist-util-statepatch";
import { describe, expect, it } from "vitest";
import {
  createTreeStreamResponse,
  toTreeRun,
  treeStreamToUIMessageChunks,
  TreeChatTransport,
  UIMessageTreeBuilder,
} from "./ai-sdk.ts";
import type { ThreadNode } from "./nodes.ts";
import { aiSdkRun, collect, streamOf, userMessage } from "./__tests__/run.ts";
import { fromUIMessage, toUIMessage } from "./ui-message.ts";
import { decodeFrames, encodeFrame, TreeRunStore } from "./wire.ts";

const lastMessage = async (stream: ReadableStream<UIMessageChunk>) => {
  let message: UIMessage | undefined;
  for await (const m of readUIMessageStream({ stream })) message = m;
  return message!;
};

const send = (transport: TreeChatTransport) =>
  transport.sendMessages({
    trigger: "submit-message",
    chatId: "chat-1",
    messageId: undefined,
    messages: [userMessage],
    abortSignal: undefined,
  });

const frames = async (response: Response) =>
  collect(decodeFrames(response.body!));

const treeOf = (all: readonly StatepatchOp[][]) =>
  all.reduce<ThreadNode | undefined>(
    (tree, ops) => applyStatepatch(tree as ThreadNode, ops),
    undefined,
  )!;

/** A seeded shuffle of where frames split: the same operations, regrouped. */
const regroup = (all: readonly StatepatchOp[][], seed: number) => {
  const ops = all.flat();
  const out: StatepatchOp[][] = [];
  let x = seed;
  for (let i = 0; i < ops.length;) {
    x = (x * 1103515245 + 12345) % 2 ** 31;
    const n = 1 + (x % 7);
    out.push(ops.slice(i, i + n));
    i += n;
  }
  return out;
};

const bytes = (all: readonly StatepatchOp[][]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      for (const ops of all) controller.enqueue(encodeFrame(ops));
      controller.close();
    },
  });

describe("AI SDK transport", () => {
  it("gives useChat the message the UI message stream gives it", async () => {
    const chunks = await collect(aiSdkRun());
    const expected = await lastMessage(streamOf(chunks));
    const transport = new TreeChatTransport({
      fetch: async () =>
        createTreeStreamResponse({
          stream: streamOf(chunks),
          originalMessages: [userMessage],
        }),
    });
    expect(await lastMessage(await send(transport))).toEqual(expected);
    expect(expected.parts.map((p) => p.type)).toEqual([
      "step-start",
      "reasoning",
      "text",
      "tool-get_weather",
      "step-start",
      "text",
    ]);
  });

  it("maps the tree to the UIMessage and back", async () => {
    const chunks = await collect(aiSdkRun());
    const expected = await lastMessage(streamOf(chunks));
    const builder = new UIMessageTreeBuilder();
    for (const chunk of chunks) builder.push(chunk);
    const message = builder.tree.children[0]!;
    expect(toUIMessage(message)).toEqual(expected);
    expect(toUIMessage(fromUIMessage(expected))).toEqual(expected);
  });

  it("builds the same tree however the text deltas are split", async () => {
    const chunks = await collect(aiSdkRun());
    const split = chunks.flatMap((c): UIMessageChunk[] =>
      c.type === "text-delta" || c.type === "reasoning-delta"
        ? [...c.delta].map((ch) => ({ ...c, delta: ch }))
        : [c],
    );
    const tree = (cs: UIMessageChunk[]) => {
      const b = new UIMessageTreeBuilder();
      for (const c of cs) b.push(c);
      return b.tree;
    };
    expect(tree(split)).toEqual(tree(chunks));
  });

  it("gives the same tree and the same message however the operations are framed", async () => {
    const chunks = await collect(aiSdkRun());
    const all = await frames(
      createTreeStreamResponse({
        stream: streamOf(chunks),
        originalMessages: [userMessage],
      }),
    );
    const expected = await lastMessage(streamOf(chunks));
    for (const seed of [1, 7, 42]) {
      const again = regroup(all, seed);
      expect(treeOf(again)).toEqual(treeOf(all));
      expect(
        await lastMessage(treeStreamToUIMessageChunks(bytes(again))),
      ).toEqual(expected);
    }
    // One frame per 50 ms of a 30 token/s model: the same tree in fewer, larger frames.
    const coalesced = await frames(
      toTreeRun({ stream: slow(chunks), flushMs: 50 }).response(),
    );
    expect(coalesced.length).toBeLessThan(all.length / 4);
    expect(treeOf(coalesced)).toEqual(treeOf(all));
  });

  it("resumes from a mount of the tree so far", async () => {
    const chunks = await collect(aiSdkRun());
    const expected = await lastMessage(streamOf(chunks));
    const store = new TreeRunStore();
    const { stream, release } = gated(chunks, Math.floor(chunks.length / 2));
    const first = toTreeRun({ stream, store, id: "chat-1" });
    const full = frames(first.response());
    await new Promise((r) => setTimeout(r, 10));
    const transport = new TreeChatTransport({
      fetch: async () => store.resume("chat-1"),
    });
    const resumed = transport.reconnectToStream({ chatId: "chat-1" });
    const stream2 = (await resumed)!;
    release();
    const got = await lastMessage(stream2);
    expect(got).toEqual(expected);
    const followed = await frames(new Response(first.follow()));
    expect(followed).toEqual([[{ op: "mount", value: first.tree }]]);
    expect(treeOf(await full)).toEqual(first.tree);
    expect(store.resume("chat-1").status).toBe(204);
  });

  it("continues the request's assistant message after a tool result", async () => {
    const chunks = await collect(aiSdkRun());
    const half = chunks.findIndex((c) => c.type === "finish-step") + 1;
    const firstHalf = await lastMessage(streamOf(chunks.slice(0, half)));
    const rest: UIMessageChunk[] = [
      { type: "start", messageId: firstHalf.id },
      ...chunks.slice(half),
    ];
    const expected = await lastMessage(streamOf(chunks));
    const transport = new TreeChatTransport({
      fetch: async () =>
        createTreeStreamResponse({
          stream: streamOf(rest),
          originalMessages: [userMessage, firstHalf],
        }),
    });
    const stream = await transport.sendMessages({
      trigger: "submit-message",
      chatId: "chat-1",
      messageId: undefined,
      messages: [userMessage, firstHalf],
      abortSignal: undefined,
    });
    let message: UIMessage | undefined;
    for await (const m of readUIMessageStream({
      stream,
      message: structuredClone(firstHalf),
    }))
      message = m;
    expect(message).toEqual(expected);
  });
});

function slow(
  chunks: readonly UIMessageChunk[],
): ReadableStream<UIMessageChunk> {
  let i = 0;
  return new ReadableStream({
    async pull(controller) {
      if (i === chunks.length) return controller.close();
      if (chunks[i]!.type.endsWith("-delta"))
        await new Promise((r) => setTimeout(r, 2));
      controller.enqueue(chunks[i++]!);
    },
  });
}

function gated(chunks: readonly UIMessageChunk[], at: number) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let i = 0;
  const stream = new ReadableStream<UIMessageChunk>({
    async pull(controller) {
      if (i === at) await gate;
      if (i === chunks.length) return controller.close();
      controller.enqueue(chunks[i++]!);
    },
  });
  return { stream, release };
}
