import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Step, TrajectoryDocument } from "../types.ts";
import { toTree } from "../tree/convert.ts";
import { highlight } from "../tree/highlight.ts";
import { TrajectoryTranscript } from "./transcript.tsx";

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

describe("TrajectoryTranscript", () => {
  it("draws a tree's prose, and a command's tokens in their classes' colors", async () => {
    const tree = await highlight(
      toTree(
        doc([
          { source: "user", content: [{ type: "text", text: "Fix **it**" }] },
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
    const html = renderToStaticMarkup(<TrajectoryTranscript tree={tree} />);
    expect(html).toContain("<p>Fix <strong>it</strong></p>");
    expect(html).toContain('data-slot="trajectory-transcript-command"');
    expect(html).toMatch(
      /<span style="color:var\(--aui-tok-type[^"]*">l\u2060s<\/span>/,
    );
    expect(html).toMatch(
      /<span class="text-muted-foreground!"[^>]*> \|<\/span>/,
    );
  });

  it("says so when there is no run", () => {
    const html = renderToStaticMarkup(
      <TrajectoryTranscript tree={undefined} />,
    );
    expect(html).toContain("No steps recorded.");
  });
});
