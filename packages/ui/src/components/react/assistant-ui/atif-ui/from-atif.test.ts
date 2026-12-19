import { describe, expect, it } from "vitest";
import type { Action, AtifTrajectoriesDocument, Step } from "./atif";
import {
  MUTED,
  spanRuns,
  TOKEN_CLASSES,
  type AtastCall,
  type AtastMarkdown,
  type AtastShell,
} from "./atast";
import { fromAtif } from "./from-atif";
import { highlightAtast } from "./highlight";

const doc = (steps: Step[]): AtifTrajectoriesDocument => ({
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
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

const callIn = (steps: Step[]) =>
  fromAtif(doc(steps)).children[0]!.children.flatMap((step) =>
    step.children.filter((child): child is AtastCall => child.type === "call"),
  );

describe("fromAtif", () => {
  it("makes unprefixed nodes, the row's words decided", () => {
    const view = fromAtif(
      doc([
        { source: "user", content: [{ type: "text", text: "Fix it" }] },
        agent([
          {
            action_id: "r",
            name: "Read",
            arguments: { file_path: "/repo/src/a.ts", offset: 3, limit: 2 },
          },
        ]),
      ]),
    );
    const [trajectory] = view.children;
    expect(trajectory!.data.model).toEqual({ name: "Opus 5.5", claude: true });
    expect(trajectory!.children.map((s) => s.children[0]!.type)).toEqual([
      "prompt",
      "call",
    ]);
    const call = trajectory!.children[1]!.children[0] as AtastCall;
    expect(call.kind).toBe("read");
    expect(call.data.read).toBe(true);
    expect(call.children[0]).toEqual({
      type: "label",
      verb: "Read",
      data: {
        subject: "src/a.ts",
        mono: true,
        whole: true,
        meta: ["lines 3–4"],
      },
    });
  });

  it("parses markdown to mdast with references resolved, raw HTML and unsafe links out", () => {
    const text =
      "See [the docs][d] and [x](javascript:alert(1)) <b>bold</b>\n\n[d]: https://example.com\n\n```ts\n  const a = 1;\n```";
    const step = fromAtif(doc([agent([], text)])).children[0]!.children[0]!;
    const markdown = (step.children[0] as { children: [AtastMarkdown] })
      .children[0];
    const json = JSON.stringify(markdown);
    expect(json).not.toContain("position");
    expect(json).not.toContain('"html"');
    expect(json).not.toContain("linkReference");
    expect(json).toContain('"url":"https://example.com"');
    expect(json).toContain('"url":""');
    expect(json).toContain(
      '{"type":"code","lang":"ts","value":"const a = 1;"}',
    );
  });

  it("puts a later step's word on an earlier call in the call's binding", () => {
    const view = fromAtif(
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
              text: "<task-notification><tool-use-id>t</tool-use-id><status>completed</status><result>Found it</result></task-notification>",
            },
          ],
        },
      ]),
    );
    const [trajectory] = view.children;
    const task = trajectory!.children[0]!.children[0] as AtastCall;
    expect(task.data.binding?.notices?.[0]).toMatchObject({
      status: "completed",
      result: { type: "markdown" },
    });
    const notice = trajectory!.children[1]!.children[0]!;
    expect(notice).toMatchObject({
      type: "taskNotice",
      data: { toolUseId: "t", linked: [], failed: false },
    });
  });
});

describe("highlightAtast", () => {
  it("writes delta-coded spans of token classes, plumbing muted", async () => {
    const [call] = callIn([
      agent([
        {
          action_id: "s",
          name: "Bash",
          arguments: { command: "ls src 2>&1 | head -3" },
        },
      ]),
    ]);
    await highlightAtast(call);
    const shell = call!.children[1] as AtastShell;
    const piece = shell.children[0]!;
    const runs = spanRuns(piece.data.spans);
    expect(runs.length).toBeGreaterThan(0);
    for (const [start, end] of runs) {
      expect(start).toBeLessThan(end);
      expect(end).toBeLessThanOrEqual(piece.value.length);
    }
    const muted = runs
      .filter(([, , cls]) => cls & MUTED)
      .map(([start, end]) => piece.value.slice(start, end).trim());
    expect(muted).toEqual(expect.arrayContaining(["2>&1", "|"]));
    for (const [, , cls] of runs)
      expect(TOKEN_CLASSES[cls & ~MUTED]).toBeDefined();
    expect(piece.data).not.toHaveProperty("parts");
  });
});
