/**
 * A fit check, not part of the package: trajectory's prose (a hast `root`
 * with `data.lines` and `data.chars`) made by `@assistant-ui/markdown`'s hast
 * output instead of trajectory's own micromark pipeline.
 */
import { createMarkdownHastSession } from "@assistant-ui/markdown/hast";
import type { TrajectoryDocument } from "@assistant-ui/trajectory";
import { toTree, type Prose } from "@assistant-ui/trajectory/tree";
import type { ElementContent } from "hast";
import { expect, it } from "vitest";

const isSafeUrl = (url: string) => /^(?:https?:|mailto:)/i.test(url.trim());

const countLines = (text: string) =>
  text === "" ? 0 : text.replace(/\n$/, "").split("\n").length;

/** What trajectory's `proseOf` would become: the session per streaming text, `data` as it is. */
const proseSession = () => {
  const session = createMarkdownHastSession({ allowUrl: isSafeUrl });
  return (text: string, final: boolean) => ({
    type: "root" as const,
    children: session.update(text, { final }).children,
    data: { lines: countLines(text), chars: text.length },
  });
};

/** The prose of an agent step's text part. */
const agentText = (text: string): Prose => {
  const doc: TrajectoryDocument = {
    meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
    trajectories: [
      {
        type: "trajectory",
        trajectory_id: "root",
        trajectory: { status: "done", environments: [{ cwd: "/repo" }] },
        steps: [{ source: "agent", content: [{ type: "text", text }] }],
      },
    ],
  };
  const step = toTree(doc)!.children[0]!;
  return (step as { children: Prose[] }).children[0]!;
};

const stream = (text: string) => {
  const prose = proseSession();
  for (let n = 3; n < text.length; n += 3) prose(text.slice(0, n), false);
  return prose(text, true);
};

const TEXT = `## Found it

The bug is in **parse.ts**: see [the line][l].

- It drops the last row.
  - Nested.
- It keeps the header.

| a | b |
| :- | -: |
| 1 | 2 |

> Quoted.

[l]: https://example.com/parse.ts#L4`;

it("makes the same prose, data.lines and data.chars included, for text without code", () => {
  const { data, ...part } = agentText(TEXT);
  expect(stream(TEXT)).toEqual({
    ...part,
    data: { lines: data.lines, chars: data.chars },
  });
});

it("differs on code: trajectory names a fence without a language `text`, and trims the code", () => {
  const text = "```\n  x\n```";
  const code = (hast: { children: readonly unknown[] }) =>
    (hast.children[0] as { children: ElementContent[] }).children[0];
  expect(code(stream(text))).toMatchObject({
    properties: {},
    children: [{ type: "text", value: "  x" }],
  });
  expect(code(agentText(text))).toMatchObject({
    properties: { className: ["language-text"] },
    children: [{ type: "text", value: "x" }],
  });
});

it("differs on raw HTML and task items: trajectory keeps a tag as the text it is, and draws a box as a character", () => {
  const html = "See <b>this</b>.";
  expect(JSON.stringify(stream(html))).not.toContain("<b>");
  expect(JSON.stringify(agentText(html))).toContain("<b>");
  const task = "- [x] Done";
  expect(JSON.stringify(stream(task))).toContain('"ariaLabel":"Done"');
  expect(JSON.stringify(agentText(task))).toContain("☑");
});
