/**
 * Server CPU per frame on the long answer: the time to parse a frame's text
 * into hast, diff the tree against the one sent, and encode the frame. The
 * answer arrives in 4-character deltas at a steady rate, on a virtual clock;
 * a frame is sent per delta, or per 50 ms window.
 *
 * `pnpm --filter @assistant-ui/chat-tree bench`
 */
import { diffTrees } from "unist-util-statepatch";
import { it, vi } from "vitest";
import { LONG_ANSWER, pieces } from "../src/__tests__/model.ts";
import { diffOptions, encodeFrame } from "../src/wire.ts";

const ANSWER = Array.from({ length: 4 }, () => LONG_ANSWER).join("\n");
/** A footnote defined at the start: every frame after it parses the whole text again, the worst case. */
const NOTED = `Claim[^1].\n\n[^1]: A note.\n\n${ANSWER}`;

const stats = (xs: number[]) => {
  const sorted = xs.slice().sort((a, b) => a - b);
  const sum = xs.reduce((a, b) => a + b, 0);
  return {
    mean: sum / xs.length,
    p95: sorted[Math.min(sorted.length - 1, Math.floor(0.95 * sorted.length))]!,
    max: sorted.at(-1)!,
    sum,
  };
};

/** Runs the answer through a fresh builder (and fresh highlight cache), sending a frame each time `window` says. */
async function measure(
  markdown: "full" | "incremental",
  frameOf: (delta: number) => number,
  deltas: string[],
) {
  vi.resetModules();
  const { ConversationBuilder, emptyConversation } =
    await import("../src/server/builder.ts");
  const { proseOf } = await import("../src/server/prose.ts");
  const { proseSession } = await import("../src/server/prose-session.ts");
  // Shiki loads its grammars once per process; load them before timing.
  await proseOf("```ts\nconst a = 1;\n```\n\n```bash\necho a\n```");
  const builder = new ConversationBuilder(emptyConversation("c"), {
    parser: markdown === "incremental" ? proseSession : () => proseOf,
  });
  builder.startAssistant("a");
  let sent = builder.tree;
  const times: number[] = [];
  const send = async () => {
    const t = performance.now();
    await builder.parse();
    encodeFrame(diffTrees(sent, builder.tree, diffOptions));
    sent = builder.tree;
    times.push(performance.now() - t);
  };
  for (let i = 0; i < deltas.length; i++) {
    builder.appendText("prose", "t", deltas[i]!);
    const last = i === deltas.length - 1;
    if (last || frameOf(i) !== frameOf(i + 1)) await send();
  }
  return stats(times);
}

it("server CPU per frame", async () => {
  const rows: [string, number, Awaited<ReturnType<typeof measure>>][] = [];
  const cases: [string, (i: number) => number][] = [
    ["a frame per delta", (i) => i],
    ["50 ms frames, 60 deltas/s", (i) => Math.floor((i * 1000) / 60 / 50)],
    ["50 ms frames, 150 deltas/s", (i) => Math.floor((i * 1000) / 150 / 50)],
  ];
  const runs = [
    ["full", ANSWER],
    ["incremental", ANSWER],
    ["incremental, a footnote first", NOTED],
  ] as const;
  for (const [label, text] of runs)
    for (const [name, frameOf] of cases) {
      const deltas = pieces(text);
      rows.push([
        `${label}, ${name}`,
        frameOf(deltas.length - 1) + 1,
        await measure(
          label === "full" ? "full" : "incremental",
          frameOf,
          deltas,
        ),
      ]);
    }
  const f = (n: number) => (n >= 100 ? n.toFixed(0) : n.toFixed(2));
  console.log(
    [
      `answer: ${ANSWER.length} chars in ${pieces(ANSWER).length} deltas`,
      "",
      "| parse, frames | frames | ms per frame: mean / p95 / max | ms for the answer |",
      "|---|---|---|---|",
      ...rows.map(
        ([name, frames, s]) =>
          `| ${name} | ${frames} | ${f(s.mean)} / ${f(s.p95)} / ${f(s.max)} | ${f(s.sum)} |`,
      ),
    ].join("\n"),
  );
});
