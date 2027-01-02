import { toHtml } from "hast-util-to-html";
import { describe, expect, it } from "vitest";
import type { Action, Step, TrajectoryDocument } from "../types.ts";
import { toTree } from "./convert.ts";
import { highlight } from "./highlight.ts";
import { languageOf } from "./markdown.ts";
import {
  textOf,
  tokenRuns,
  TOKEN_CLASSES,
  type CallNode,
  type Part,
  type StepNode,
  type SubagentNode,
  type TrajectoryNode,
} from "./nodes.ts";
import { toHast } from "./to-hast.ts";

const doc = (
  steps: Step[],
  more: TrajectoryDocument["trajectories"] = [],
): TrajectoryDocument => ({
  meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "root",
      trajectory: {
        status: "completed",
        agent: { name: "claude-code", model: { name: "claude-opus-5-5" } },
        environments: [{ cwd: "/repo" }],
      },
      steps,
    },
    ...more,
  ],
});

const agent = (actions: Action[], text?: string): Step => ({
  source: "agent",
  content: [
    ...(text ? [{ type: "text", text }] : []),
    ...actions.map((a) => ({ type: "action", action_id: a.action_id })),
  ],
  actions,
});

const stepsOf = (tree: TrajectoryNode | undefined) =>
  (tree?.children ?? []).filter((n): n is StepNode => n.type === "step");

const callsOf = (tree: TrajectoryNode | undefined) =>
  stepsOf(tree).flatMap((step) =>
    step.children.filter((c): c is CallNode => c.type === "call"),
  );

describe("toTree", () => {
  it("folds a later notification onto its call and keeps a pointer row in its step", () => {
    const tree = toTree(
      doc([
        agent([
          {
            action_id: "t",
            name: "Task",
            arguments: {
              description: "Look around",
              prompt: "go",
              run_in_background: true,
            },
            output: [{ type: "text", text: "Async agent launched" }],
          },
        ]),
        {
          source: "system",
          content: [
            {
              type: "text",
              text: "<task-notification><tool-use-id>t</tool-use-id><status>completed</status><result>Found **it**</result><usage><duration_ms>2000</duration_ms><tool_uses>3</tool_uses></usage></task-notification>",
            },
          ],
        },
      ]),
    );
    const [task] = callsOf(tree);
    expect(task!.notices?.[0]).toMatchObject({
      status: "completed",
      ms: 2000,
      toolUses: 3,
    });
    expect(toHtml(task!.notices![0]!.result!)).toBe(
      "<p>Found <strong>it</strong></p>",
    );
    const notice = stepsOf(tree)[1]!.children[0]!;
    expect(notice).toMatchObject({
      type: "root",
      data: { part: "notice", toolUseId: "t", linked: [], failed: false },
    });
  });

  it.each<[string, Partial<Step>, string[]]>([
    ["why it failed", { error: { message: "Offline" } }, ["Offline"]],
    [
      "that the context was compacted",
      { compaction: { boundary: "replace" } },
      ["The agent went on from a summary of what is above."],
    ],
    [
      "the summary under that",
      { compaction: { summary: "The cart is fixed.\n" } },
      [
        "The agent went on from a summary of what is above.\nThe cart is fixed.",
      ],
    ],
    [
      "its own words, where it has some",
      {
        content: [{ type: "text", text: "Lost the connection" }],
        error: { message: "Offline" },
      },
      ["Lost the connection"],
    ],
    ["nothing for an error without a reason", { error: { code: "x" } }, []],
    [
      "both, for a compaction that also failed",
      { compaction: {}, error: { message: "Offline" } },
      ["The agent went on from a summary of what is above.", "Offline"],
    ],
  ])("says in a system step %s", (_, step, said) => {
    const tree = toTree(doc([{ source: "system", content: [], ...step }]));
    expect(stepsOf(tree)[0]!.children.map((c) => textOf(c as Part))).toEqual(
      said,
    );
  });

  it("marks a system part that says what went wrong", () => {
    const failed = (step: Partial<Step>) =>
      stepsOf(
        toTree(doc([{ source: "system", content: [], ...step }])),
      )[0]!.children.map((c) => (c.data as { failed?: true }).failed);
    const error = { message: "Offline" };
    expect(failed({ error })).toEqual([true]);
    expect(failed({ compaction: {} })).toEqual([undefined]);
    expect(failed({ compaction: {}, error })).toEqual([undefined, true]);
    expect(failed({ compaction: {}, error: { code: "x" } })).toEqual([
      undefined,
    ]);
    const content = [{ type: "text", text: "Lost the connection" }];
    expect(failed({ content })).toEqual([undefined]);
    expect(failed({ content, error })).toEqual([true]);
    expect(failed({ content, compaction: {}, error })).toEqual([
      undefined,
      true,
    ]);
  });

  it.each([
    ["reminder", "<system-reminder>Be brief</system-reminder>"],
    [
      "notice",
      "<task-notification><summary>Tests passed</summary></task-notification>",
    ],
  ])("keeps what a system step records next to a %s", (kind, text) => {
    const tree = toTree(
      doc([
        {
          source: "system",
          content: [{ type: "text", text: `${text}\n\n${text}` }],
          compaction: {},
          error: { message: "Offline" },
        },
      ]),
    );
    const parts = stepsOf(tree)[0]!.children as Part[];
    expect(parts.map((p) => p.data.part)).toEqual([
      "system",
      "system",
      kind,
      kind,
    ]);
    expect(textOf(parts[1]!)).toBe("Offline");
    expect(toHtml(toHast(tree!))).toContain(
      '<li class="system" data-status="failed"><p>Offline</p></li>',
    );
  });

  it("labels media a step carries instead of dropping it", () => {
    const image = {
      type: "image",
      source: { media_type: "image/png", uri: "data:image/png;base64,AA" },
    };
    const captioned = (text: string) => ({ ...image, text });
    const tree = toTree(
      doc([
        {
          source: "user",
          content: [
            { type: "text", text: "Check the tile" },
            image,
            captioned("Prompt caption"),
          ],
        },
        agent([
          {
            action_id: "r",
            name: "Read",
            arguments: { file_path: "/repo/tile.png" },
            output: [image, captioned("Tool caption")],
          },
        ]),
        { source: "agent", content: [image, captioned("Agent caption")] },
      ]),
    );
    const [prompt, call, reply] = stepsOf(tree);
    const promptText = textOf(prompt!.children[0] as Part);
    expect(promptText).toContain("Check the tile");
    expect(promptText).toContain("[image/png]");
    expect(promptText).toContain("Prompt caption");
    expect(JSON.stringify(call)).toContain("[image/png]");
    expect(JSON.stringify(call)).toContain("Tool caption");
    expect(textOf(reply!.children[0] as Part)).toContain("[image/png]");
    expect(textOf(reply!.children[1] as Part)).toContain("Agent caption");
    expect(JSON.stringify(tree)).not.toContain("base64,AA");
  });

  it("places a subagent after the step whose call started it", () => {
    const tree = toTree(
      doc(
        [
          agent([
            {
              action_id: "t",
              name: "Task",
              arguments: { description: "Dig", prompt: "go" },
              canonical: { subagent: { trajectory_id: "child" } },
            },
          ]),
          agent([], "done"),
        ],
        [
          {
            type: "trajectory",
            trajectory_id: "child",
            trajectory: { parent_trajectory_id: "root" },
            steps: [agent([], "digging")],
          },
        ],
      ),
    );
    expect(tree!.children.map((n) => n.type)).toEqual([
      "step",
      "subagent",
      "step",
    ]);
    const sub = tree!.children[1] as SubagentNode;
    expect(sub).toMatchObject({ id: "child", call: "t" });
  });

  it("makes prose hast and code a language-classed code element", () => {
    const tree = toTree(
      doc([
        agent(
          [],
          "Run this:\n\n```ts\nconst a = 1;\n```\n\n[x](javascript:alert(1))",
        ),
      ]),
    );
    const prose = stepsOf(tree)[0]!.children[0] as Part;
    expect(toHtml(prose)).toBe(
      '<p>Run this:</p><pre><code class="language-ts">const a = 1;</code></pre><p>x</p>',
    );
  });

  it("folds a shell command into pieces, an inline script its own code element, plumbing muted", () => {
    const [call] = callsOf(
      toTree(
        doc([
          agent([
            {
              action_id: "s",
              name: "Bash",
              arguments: { command: "node -e 'console.log(1)' 2>&1 | head -3" },
            },
          ]),
        ]),
      ),
    );
    const piece = call!.shell!.pieces[0]!;
    const text = textOf(piece.code);
    const script = piece.code.children.find(
      (c) => c.type === "element" && c.tagName === "code",
    );
    expect(script && languageOf(script as never)).toBe("javascript");
    expect(textOf(script as never)).toBe("console.log(1)");
    const muted = tokenRuns(piece.muted, 2).map(([s, e]) => text.slice(s, e));
    expect(muted).toEqual(["'", "'", "2>&1", "|"]);
  });
});

describe("highlight", () => {
  it("writes delta-coded tokens of the token classes", async () => {
    const tree = toTree(
      doc([
        agent([
          {
            action_id: "s",
            name: "Bash",
            arguments: { command: "echo $HOME && ls src" },
          },
        ]),
      ]),
    );
    await highlight(tree);
    const piece = callsOf(tree)[0]!.shell!.pieces[0]!;
    const text = textOf(piece.code);
    const runs = tokenRuns(piece.code.data?.tokens);
    expect(runs.length).toBeGreaterThan(0);
    for (const [start, end, cls] of runs) {
      expect(start).toBeLessThan(end);
      expect(end).toBeLessThanOrEqual(text.length);
      expect(TOKEN_CLASSES[cls]).toBeDefined();
    }
    const variable = TOKEN_CLASSES.findIndex(([name]) => name === "variable");
    expect(
      runs.some(
        ([s, e, cls]) => cls === variable && text.slice(s, e) === "$HOME",
      ),
    ).toBe(true);
  });
});

describe("toHast", () => {
  it("draws calls as details folds holding their command and output", () => {
    const tree = toTree(
      doc([
        agent(
          [
            {
              action_id: "s",
              name: "Bash",
              arguments: { command: "ls", description: "List files" },
              output: [{ type: "text", text: "a.ts" }],
            },
          ],
          "Looking.",
        ),
      ]),
    )!;
    const html = toHtml(toHast(tree));
    expect(html).toContain("<details><summary>List files</summary>");
    expect(html).toContain(
      '<pre dir="ltr" style="text-align:left"><code class="language-bash">ls</code></pre>',
    );
    expect(html).toContain("<pre><code>a.ts</code></pre>");
    expect(html).toContain('<li class="text"><p>Looking.</p></li>');
  });

  it("reads code left to right on any page and lets prose follow it", () => {
    const write = (name: string, content: string) => ({
      action_id: name,
      name: "Write",
      arguments: { file_path: `/repo/${name}`, content },
      output: [{ type: "text" as const, text: "Created." }],
    });
    const tree = toTree(
      doc([
        agent(
          [
            write("e.ts", "run();\n"),
            write("README.md", "مرحبا.\n"),
            { action_id: "c", name: "Bash", arguments: { command: "run;" } },
          ],
          "- Run:\n\n  ```ts\n  run();\n  ```\n\n```text\nجاهز.\n```",
        ),
      ]),
    )!;
    const before = structuredClone(tree);
    const html = toHtml(toHast(tree));
    const ltr = '<pre dir="ltr" style="text-align:left">';
    expect(html).toContain(`${ltr}<code class="language-ts">run();`);
    expect(html).toContain(`${ltr}<code class="language-diff">+run();`);
    expect(html).toContain('<pre><code class="language-diff">+مرحبا.');
    expect(html).toContain('<pre><code class="language-text">جاهز.');
    expect(html).toContain('<summary><span dir="ltr">run;</span></summary>');
    expect(tree).toEqual(before);

    const block = (stepsOf(tree)[0]!.children[0] as Part).children.at(-1)!;
    if (block.type !== "element") throw new Error("no code block");
    block.children = [...block.children, { type: "text", value: "after" }];
    expect(toHtml(toHast(tree))).toContain("</code>after</pre>");
  });
});
