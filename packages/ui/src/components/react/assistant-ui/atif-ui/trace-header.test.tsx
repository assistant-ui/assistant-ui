import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { AtifTrajectoriesDocument, Step, Trajectory } from "./atif";
import { AtifTraceHeader } from "./trace-header";

afterEach(cleanup);

const doc = (
  ...trajectories: [id: string, trajectory: Trajectory, steps: Step[]][]
): AtifTrajectoriesDocument => ({
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  trajectories: trajectories.map(([trajectory_id, trajectory, steps]) => ({
    type: "trajectory",
    trajectory_id,
    trajectory,
    steps,
  })),
});

const at = (seconds: number) =>
  new Date(Date.UTC(2026, 11, 6, 10, 0, seconds)).toISOString();

describe("AtifTraceHeader", () => {
  it("shows what the run cost", () => {
    render(
      <AtifTraceHeader
        document={doc([
          "root",
          { agent: { name: "claude-code", version: "2.0.15" } },
          [
            {
              step_id: 1,
              source: "agent",
              start_time: at(0),
              end_time: at(90),
              model: { name: "claude-opus-4-5" },
              metrics: {
                input_tokens: 48_200,
                output_tokens: 950,
                cost_usd: 1.5,
              },
            },
          ],
        ])}
      />,
    );
    const text = document.body.textContent ?? "";

    for (const fact of [
      "claude-code 2.0.15",
      "claude-opus-4-5",
      "48.2k in · 950 out",
      "$1.50",
      "1m 30s",
    ]) {
      expect(text).toContain(fact);
    }
  });

  it("leaves out a token count the trace does not report", () => {
    const { container } = render(
      <AtifTraceHeader
        document={doc([
          "root",
          { agent: { name: "codex" } },
          [{ step_id: 1, source: "agent", metrics: { input_tokens: 1_200 } }],
        ])}
      />,
    );
    expect(container.textContent).toContain("1.2k in");
    expect(container.textContent).not.toContain("out");
  });

  it("shows an interrupted run in grey, not in the running or failed color", () => {
    const { getByText } = render(
      <AtifTraceHeader
        document={doc([
          "root",
          { agent: { name: "codex" }, status: "interrupted" },
          [{ step_id: 1, source: "agent" }],
        ])}
      />,
    );
    expect(getByText("interrupted").className).toBe("text-muted-foreground");
  });
});
