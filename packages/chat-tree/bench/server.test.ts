/**
 * Server CPU per frame on the long answer: the time to parse a frame's text
 * into hast, diff the tree against the one sent, and encode the frame. The
 * answer arrives in 4-character deltas at a steady rate, on a virtual clock;
 * a frame is sent per delta, or per 50 ms window, and a last one once the
 * stream ends, which parses the text as final.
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

/** `text` with other code in its blocks, so running it leaves nothing for `text` in the highlight cache. */
const otherCode = (text: string) =>
  text.replace(/^```\w+$/gm, (fence) => `${fence}\nwarm-up`);

/**
 * Streams the answer through a fresh highlight cache, making a frame each
 * time `frameOf` says. The modules that hold the cache are new each time, so
 * they run once untimed first: that compiles them and loads Shiki's grammars.
 */
async function measure(frameOf: (delta: number) => number, text: string) {
  vi.resetModules();
  const { ConversationBuilder, emptyConversation } =
    await import("../src/server/builder.ts");
  const run = async (deltas: string[]) => {
    const builder = new ConversationBuilder(emptyConversation("c"));
    builder.startAssistant("a");
    builder.setStatus("running");
    let sent = builder.tree;
    let frames = 0;
    const send = async () => {
      const t = performance.now();
      await builder.parse();
      const ops = diffTrees(sent, builder.tree, diffOptions);
      sent = builder.tree;
      if (ops.length > 0) {
        encodeFrame(ops);
        frames++;
      }
      return performance.now() - t;
    };
    const times: number[] = [];
    for (let i = 0; i < deltas.length; i++) {
      builder.appendText("prose", "t", deltas[i]!);
      // The stream's end sends a window still open, as `Conversation` does.
      if (frameOf(i) !== frameOf(i + 1)) times.push(await send());
    }
    builder.endTexts();
    builder.setStatus("idle");
    const final = await send();
    return { frames, final, ...stats([...times, final]) };
  };
  await run(pieces(otherCode(text)));
  return run(pieces(text));
}

it("server CPU per frame", async () => {
  const rows: [string, Awaited<ReturnType<typeof measure>>][] = [];
  const cases: [string, (i: number) => number][] = [
    ["a frame per delta", (i) => i],
    ["50 ms frames, 60 deltas/s", (i) => Math.floor((i * 1000) / 60 / 50)],
    ["50 ms frames, 150 deltas/s", (i) => Math.floor((i * 1000) / 150 / 50)],
  ];
  const runs = [
    ["incremental", ANSWER],
    ["incremental, a footnote first", NOTED],
  ] as const;
  for (const [label, text] of runs)
    for (const [name, frameOf] of cases)
      rows.push([`${label}, ${name}`, await measure(frameOf, text)]);
  const f = (n: number) => (n >= 100 ? n.toFixed(0) : n.toFixed(2));
  console.log(
    [
      `answer: ${ANSWER.length} chars in ${pieces(ANSWER).length} deltas`,
      "",
      "| parse, frames | frames | ms per frame: mean / p95 / max | ms for the final frame | ms for the answer |",
      "|---|---|---|---|---|",
      ...rows.map(
        ([name, s]) =>
          `| ${name} | ${s.frames} | ${f(s.mean)} / ${f(s.p95)} / ${f(s.max)} | ${f(s.final)} | ${f(s.sum)} |`,
      ),
    ].join("\n"),
  );
});
