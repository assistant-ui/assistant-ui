import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Action, Step, TrajectoryDocument } from "../types.ts";
import { toTree } from "../tree/convert.ts";
import { highlight } from "../tree/highlight.ts";
import { TrajectoryTranscript } from "./document.tsx";
import { TrajectoryTreeTranscript } from "./transcript.tsx";

const doc = (steps: Step[]): TrajectoryDocument => ({
  meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "root",
      trajectory: { status: "completed", environments: [{ cwd: "/repo" }] },
      steps,
    },
  ],
});

const shellAction = (id: string, command: string, exit: number): Action => ({
  action_id: id,
  name: "Bash",
  arguments: { command },
  canonical: { shell_command: { command, exit_code: exit } },
});

const agent = (action: Action): Step => ({
  source: "agent",
  content: [{ type: "action", action_id: action.action_id }],
  actions: [action],
});

describe("TrajectoryTreeTranscript", () => {
  it("sends a tree's prose as text from a server, and a command's tokens in their classes' colors", async () => {
    const tree = await highlight(
      toTree(
        doc([
          {
            source: "user",
            content: [{ type: "text", text: "Fix **it**\n\nNow" }],
          },
          {
            source: "agent",
            content: [{ type: "action", action_id: "s" }],
            actions: [
              {
                action_id: "s",
                name: "Bash",
                arguments: { command: "ls src | head" },
              },
            ],
          },
        ]),
      ),
    );
    const html = renderToStaticMarkup(<TrajectoryTreeTranscript tree={tree} />);
    expect(html).toMatch(
      /<safe-hast class="[^"]*"><span style="white-space:pre-wrap">Fix it\nNow<\/span><\/safe-hast>/,
    );
    expect(html).toContain('data-slot="trajectory-transcript-command"');
    expect(html).toMatch(
      /<span style="color:var\(--aui-tok-type[^"]*">l\u2060s<\/span>/,
    );
    expect(html).toMatch(
      /<span class="text-muted-foreground!"[^>]*> \|<\/span>/,
    );
  });

  it("draws sed -i's scripts as find → replace, the command kept in its text", async () => {
    const command =
      "sed -i '' -e 's/a\\/b/c/g' -e 's|old||' src/x.ts && sed -n 1p src/x.ts";
    const tree = await highlight(
      toTree(doc([agent(shellAction("sed", command, 0))])),
    );
    const html = renderToStaticMarkup(<TrajectoryTreeTranscript tree={tree} />);
    const scripts = [
      ...html.matchAll(
        /<span data-sed="" title="([^"]*)">(.*?)<\/span><\/span>/g,
      ),
    ].map(([, title, inner]) => [
      title!.replace(/&#x27;/g, "'"),
      [...inner!.matchAll(/data-text="([^"]*)"/g)].map(([, text]) =>
        text!.replace(/\u2060/g, ""),
      ),
    ]);
    expect(scripts).toEqual([
      ["'s/a\\/b/c/g'", ["a/b", "→", "c", "g"]],
      // A deletion: its find alone.
      ["'s|old||'", ["old"]],
    ]);
    // The find struck in red, the replacement highlighted in green.
    const find = html.match(/data-text="a\u2060\/\u2060b" class="([^"]*)"/)![1];
    expect(find).toMatch(/\bline-through\b/);
    expect(find).toMatch(/\btext-red-700\b/);
    expect(html).toMatch(/data-text="c" class="[^"]*\btext-emerald-700\b/);
    // Each script stays in the line's text, hidden, so a copy gives it as written.
    expect(html).toContain(
      '<span style="display:none">&#x27;s/a\\/b/c/g&#x27;</span>',
    );
    expect(html).toContain(
      '<span style="display:none">&#x27;s|old||&#x27;</span>',
    );
    // The read-only sed on the next line draws as written.
    const next = html.slice(html.indexOf('data-command-line="1"'));
    expect(next).toContain("1\u2060p");
    expect(next).not.toContain("data-sed");
  });

  it("draws a sed that failed or never ran as written", async () => {
    const recorded = "sed -i '' 's/a/b/' f; echo next";
    const unrecorded = "sed -i '' 's/c/d/' g";
    const tree = await highlight(
      toTree(
        doc([
          agent({
            ...shellAction("recorded", recorded, 0),
            extensions: {
              "com.assistant-ui.bakeoff": {
                commands: [
                  { text: "sed -i '' 's/a/b/' f", exit_code: 1 },
                  { text: "echo next", exit_code: 0 },
                ],
              },
            },
          }),
          agent(shellAction("unrecorded", unrecorded, 1)),
        ]),
      ),
    );
    const html = renderToStaticMarkup(<TrajectoryTreeTranscript tree={tree} />);
    expect(html).toContain('data-command-line="0"');
    expect(html).not.toContain("data-sed");
  });

  it("says so when there is no run", () => {
    const html = renderToStaticMarkup(
      <TrajectoryTreeTranscript tree={undefined} />,
    );
    expect(html).toContain("No steps recorded.");
  });

  it("draws a tree the same through TrajectoryTranscript", () => {
    const tree = toTree(
      doc([{ source: "user", content: [{ type: "text", text: "Hi" }] }]),
    );
    expect(renderToStaticMarkup(<TrajectoryTranscript tree={tree} />)).toBe(
      renderToStaticMarkup(<TrajectoryTreeTranscript tree={tree} />),
    );
  });
});
