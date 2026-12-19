// Wire size, frame count, client CPU and resume cost of one AI SDK run, sent as
// the AI SDK's UI message stream, assistant-transport, AG-UI's event stream and
// the tree stream. Run: node bench/measure.ts
import { gzipSync } from "node:zlib";
import { HttpAgent } from "@ag-ui/client";
import type { BaseEvent } from "@ag-ui/core";
import {
  DefaultChatTransport,
  readUIMessageStream,
  type UIMessageChunk,
} from "ai";
import {
  AssistantMessageAccumulator,
  AssistantTransportDecoder,
  AssistantTransportEncoder,
  UIMessageStreamDecoder,
} from "assistant-stream";
import { diffTrees, type StatepatchOp } from "unist-util-statepatch";
import {
  AgUiTreeBuilder,
  fromUIMessageChunks,
  TreeAgent,
} from "../src/ag-ui.ts";
import { TreeChatTransport, UIMessageTreeBuilder } from "../src/ai-sdk.ts";
import type { ThreadNode } from "../src/nodes.ts";
import {
  aiSdkRun,
  collect,
  streamOf,
  userMessage,
} from "../src/__tests__/run.ts";
import {
  applyFrame,
  decodeFrames,
  diffOptions,
  encodeFrame,
} from "../src/wire.ts";

const enc = new TextEncoder();
const sse = (values: readonly unknown[], done = false) =>
  enc.encode(
    values.map((v) => `data: ${JSON.stringify(v)}\n\n`).join("") +
      (done ? "data: [DONE]\n\n" : ""),
  );
const join = (parts: readonly Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) (out.set(p, at), (at += p.length));
  return out;
};
const body = (bytes: Uint8Array) => new Response(bytes.slice()).body!;
const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

const chunks = await collect(aiSdkRun());

// Model pace: 60 tokens/s, a delta every 16.7 ms; other chunks arrive at once.
const times: number[] = [];
let t = 0;
for (const c of chunks)
  times.push((t += c.type.endsWith("-delta") ? 1000 / 60 : 0));

/** The tree's frames: a mount, then a diff per group of chunks (per chunk, or per `ms` window). */
function treeFrames<C>(
  items: readonly C[],
  build: { push(c: C): ThreadNode; tree: ThreadNode },
  at: readonly number[],
  ms: number,
) {
  const frames: StatepatchOp[][] = [[{ op: "mount", value: build.tree }]];
  let sent = build.tree;
  let window = -1;
  items.forEach((item, i) => {
    const tree = build.push(item);
    const w = ms === 0 ? i : Math.floor(at[i]! / ms);
    const last =
      i === items.length - 1 ||
      (ms === 0 ? true : Math.floor(at[i + 1]! / ms) !== w);
    window = w;
    if (!last) return;
    const ops = diffTrees(sent, tree, diffOptions);
    if (ops.length) frames.push(ops);
    sent = tree;
  });
  void window;
  return frames;
}
const frameBytes = (frames: StatepatchOp[][]) => join(frames.map(encodeFrame));

// --- AI SDK run -----------------------------------------------------------
const uiBytes = sse(chunks, true);
const atChunks = await collect(
  new Response(uiBytes.slice()).body!.pipeThrough(new UIMessageStreamDecoder()),
);
const atBytes = join(
  await collect(
    streamOf(atChunks).pipeThrough(new AssistantTransportEncoder()),
  ),
);
const tree0 = treeFrames(chunks, new UIMessageTreeBuilder(), times, 0);
const tree50 = treeFrames(chunks, new UIMessageTreeBuilder(), times, 50);
const tree0Bytes = frameBytes(tree0);
const tree50Bytes = frameBytes(tree50);

// The fair comparison for 50 ms frames: the UI message stream with each window's deltas to one part merged.
const merged: UIMessageChunk[] = [];
chunks.forEach((c, i) => {
  const prev = merged[merged.length - 1];
  const w = Math.floor(times[i]! / 50);
  if (
    prev &&
    c.type === prev.type &&
    w === Math.floor((times[i - 1] ?? 0) / 50)
  ) {
    if (c.type === "text-delta" || c.type === "reasoning-delta") {
      if ((prev as typeof c).id === c.id)
        return void ((prev as typeof c).delta += c.delta);
    } else if (
      c.type === "tool-input-delta" &&
      (prev as typeof c).toolCallId === c.toolCallId
    )
      return void ((prev as typeof c).inputTextDelta += c.inputTextDelta);
  }
  merged.push({ ...c });
});
const uiMergedBytes = sse(merged, true);

// --- AG-UI run (the same run as AG-UI events) -----------------------------
const agEvents = await collect(
  fromUIMessageChunks(aiSdkRun(), { threadId: "t", runId: "r" }),
);
const agTimes: number[] = [];
t = 0;
for (const e of agEvents)
  agTimes.push((t += /CONTENT|ARGS/.test(e.type) ? 1000 / 60 : 0));
const agBytes = sse(agEvents);
const agTree0 = treeFrames(
  agEvents.slice(1),
  new AgUiTreeBuilder({ threadId: "t", runId: "r" }),
  agTimes.slice(1),
  0,
);
const agTree50 = treeFrames(
  agEvents.slice(1),
  new AgUiTreeBuilder({ threadId: "t", runId: "r" }),
  agTimes.slice(1),
  50,
);

// --- client CPU -------------------------------------------------------------
async function time(
  label: string,
  frames: number,
  run: () => Promise<unknown>,
) {
  for (let i = 0; i < 30; i++) await run();
  const samples: number[] = [];
  for (let i = 0; i < 200; i++) {
    const start = performance.now();
    await run();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const median = samples[samples.length >> 1]!;
  return { label, frames, ms: median, perFrame: (median * 1000) / frames };
}
const consume = async (stream: ReadableStream<UIMessageChunk>) => {
  for await (const _ of readUIMessageStream({ stream })) void _;
};
const sendWith = (transport: DefaultChatTransport<never> | TreeChatTransport) =>
  transport.sendMessages({
    trigger: "submit-message",
    chatId: "c",
    messageId: undefined,
    messages: [userMessage as never],
    abortSignal: undefined,
  });

const defaultTransport = new DefaultChatTransport({
  fetch: async () => new Response(uiBytes.slice()),
});
const tree0Transport = new TreeChatTransport({
  fetch: async () => new Response(tree0Bytes.slice()),
});
const tree50Transport = new TreeChatTransport({
  fetch: async () => new Response(tree50Bytes.slice()),
});
const applyOnly = async (bytes: Uint8Array) => {
  let tree: ThreadNode | undefined;
  for (const ops of await collect(decodeFrames(body(bytes))))
    tree = applyFrame(tree, ops);
  return tree;
};
const agSse = (bytes: Uint8Array) => async () =>
  new Response(bytes.slice(), {
    headers: { "content-type": "text/event-stream" },
  });
const runAgent = (agent: HttpAgent) => () => {
  agent.messages = [];
  agent.state = {};
  return agent.runAgent({ runId: "r" });
};

const cpu = [
  await time(
    "AI SDK UI message stream → useChat",
    chunks.length + 1,
    async () => consume(await sendWith(defaultTransport)),
  ),
  await time(
    "assistant-transport → AssistantMessageAccumulator",
    atChunks.length,
    () =>
      collect(
        body(atBytes)
          .pipeThrough(new AssistantTransportDecoder())
          .pipeThrough(new AssistantMessageAccumulator()),
      ),
  ),
  await time(
    "tree, frame per chunk → TreeChatTransport → useChat",
    tree0.length,
    async () => consume(await sendWith(tree0Transport)),
  ),
  await time(
    "tree, 50 ms frames → TreeChatTransport → useChat",
    tree50.length,
    async () => consume(await sendWith(tree50Transport)),
  ),
  await time(
    "tree, frame per chunk → apply only (a tree renderer)",
    tree0.length,
    () => applyOnly(tree0Bytes),
  ),
  await time("tree, 50 ms frames → apply only", tree50.length, () =>
    applyOnly(tree50Bytes),
  ),
  await time(
    "AG-UI SSE → HttpAgent.runAgent",
    agEvents.length,
    runAgent(new HttpAgent({ url: "http://x", fetch: agSse(agBytes) })),
  ),
  await time(
    "tree, frame per event → TreeAgent.runAgent",
    agTree0.length,
    runAgent(
      new TreeAgent({ url: "http://x", fetch: agSse(frameBytes(agTree0)) }),
    ),
  ),
];

// --- resume ---------------------------------------------------------------
function resumeAt(fraction: number) {
  const n = Math.floor(chunks.length * fraction);
  const b = new UIMessageTreeBuilder();
  for (const c of chunks.slice(0, n)) b.push(c);
  return {
    fraction,
    replayUi: sse(chunks.slice(0, n)).length,
    replayAt: join(atChunks.slice(0, n).map((c) => sse([c]))).length,
    mount: encodeFrame([{ op: "mount", value: b.tree }]).length,
  };
}

const row = (name: string, bytes: Uint8Array, events: number) =>
  `| ${name} | ${events} | ${kb(bytes.length)} | ${kb(gzipSync(bytes).length)} |`;
console.log(
  `Run: ${chunks.length} UI message chunks, ${agEvents.length} AG-UI events.\n`,
);
console.log(
  "| Wire | Frames (SSE events) | Bytes | Gzip (whole body) |\n|---|---|---|---|",
);
console.log(row("AI SDK UI message stream", uiBytes, chunks.length + 1));
console.log(
  row(
    "AI SDK UI message stream, deltas merged per 50 ms",
    uiMergedBytes,
    merged.length + 1,
  ),
);
console.log(row("assistant-transport", atBytes, atChunks.length + 1));
console.log(row("tree, frame per chunk", tree0Bytes, tree0.length));
console.log(row("tree, 50 ms frames", tree50Bytes, tree50.length));
console.log(row("AG-UI events", agBytes, agEvents.length));
console.log(
  row("tree from AG-UI, frame per event", frameBytes(agTree0), agTree0.length),
);
console.log(
  row("tree from AG-UI, 50 ms frames", frameBytes(agTree50), agTree50.length),
);
console.log(
  "\n| Client path | Frames | Whole run (median) | Per frame |\n|---|---|---|---|",
);
for (const c of cpu)
  console.log(
    `| ${c.label} | ${c.frames} | ${c.ms.toFixed(2)} ms | ${c.perFrame.toFixed(1)} µs |`,
  );
console.log(
  "\n| Resume at | Replay UI chunks so far | Replay assistant-transport so far | Tree mount |\n|---|---|---|---|",
);
for (const f of [0.5, 0.95]) {
  const r = resumeAt(f);
  console.log(
    `| ${f * 100}% | ${kb(r.replayUi)} | ${kb(r.replayAt)} | ${kb(r.mount)} |`,
  );
}
void (null as unknown as BaseEvent);
