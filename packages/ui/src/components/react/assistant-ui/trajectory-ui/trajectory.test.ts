// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  trajectoryActionLabel,
  trajectoryActionTitle,
  trajectoryModels,
  trajectoryTotals,
  parseTrajectory,
} from "./trajectory";

const ndjson = (...rows: unknown[]) =>
  rows.map((row) => JSON.stringify(row)).join("\n");

const meta = {
  type: "meta",
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
};

describe("parseTrajectory", () => {
  it("groups steps under their trajectory in step order, even interleaved", () => {
    const document = parseTrajectory(
      ndjson(
        meta,
        { type: "trajectory", trajectory_id: "root", trajectory: {} },
        { type: "trajectory", trajectory_id: "sub", trajectory: {} },
        {
          type: "step",
          trajectory_id: "sub",
          step: { step_id: 1, source: "user" },
        },
        {
          type: "step",
          trajectory_id: "root",
          step: { step_id: 2, source: "agent" },
        },
        {
          type: "step",
          trajectory_id: "root",
          step: { step_id: 1, source: "user" },
        },
      ),
    );

    expect(
      document.trajectories.map((entry) => [
        entry.trajectory_id,
        entry.steps.map((step) => step.step_id),
      ]),
    ).toEqual([
      ["root", [1, 2]],
      ["sub", [1]],
    ]);
  });

  it("keeps unknown fields and extensions, and skips unknown row types", () => {
    const document = parseTrajectory(
      ndjson(
        {
          ...meta,
          meta: { ...meta.meta, schema_version: "ATIF-v2.3", future: 1 },
        },
        { type: "annotation", note: "a later minor version's row" },
        {
          type: "trajectory",
          trajectory_id: "root",
          trajectory: {
            future_field: true,
            extensions: { "com.example.tracelake": { raw: "a.jsonl" } },
          },
        },
        {
          type: "extension",
          extension: {
            namespace: "com.example.annotation",
            data: { score: 1 },
          },
        },
      ),
    );

    expect(document.trajectories[0]?.trajectory).toEqual({
      future_field: true,
      extensions: { "com.example.tracelake": { raw: "a.jsonl" } },
    });
    expect(document.extensions?.map((row) => row.extension.namespace)).toEqual([
      "com.example.annotation",
    ]);
  });

  it("reads integers a Proto3 encoder wrote as decimal strings", () => {
    const document = parseTrajectory(
      ndjson(meta, {
        type: "step",
        trajectory_id: "root",
        step: {
          step_id: "1",
          source: "agent",
          content: [{ type: "text", text: "42" }],
          metrics: {
            input_tokens: "1200",
            duration_ms: "2400",
            cost_usd: 0.01,
          },
          actions: [
            {
              action_id: "a",
              arguments: { step_id: "007", seq: "12" },
              canonical: { shell_command: { command: "ls", exit_code: "2" } },
              extensions: { "acme.dev": { input_tokens: "9" } },
            },
          ],
        },
      }),
    );
    const step = document.trajectories[0]?.steps[0];
    const action = step?.actions?.[0];

    expect(step?.step_id).toBe(1);
    expect(step?.metrics?.input_tokens).toBe(1200);
    expect(step?.metrics?.duration_ms).toBe(2400);
    expect(step?.content?.[0]?.text).toBe("42");
    expect(action?.canonical?.shell_command?.exit_code).toBe(2);
    // A tool's own arguments and an extension's payload keep what they wrote.
    expect(action?.arguments).toEqual({ step_id: "007", seq: "12" });
    expect(action?.extensions).toEqual({ "acme.dev": { input_tokens: "9" } });
  });

  it("drops a last line cut short mid-write, but not a broken line before it", () => {
    const rows = ndjson(meta, {
      type: "trajectory",
      trajectory_id: "root",
      trajectory: {},
    });

    expect(
      parseTrajectory(`${rows}\n{"type":"step","traj`).trajectories,
    ).toHaveLength(1);
    expect(() =>
      parseTrajectory(`${rows}\n{"type":"step","traj\n${JSON.stringify(meta)}`),
    ).toThrow("ATIF line 3 is not JSON");
  });

  it("refuses what it cannot read as a v2 trajectories document", () => {
    expect(() => parseTrajectory(ndjson({ type: "trajectory" }))).toThrow(
      "no meta row",
    );
    expect(() =>
      parseTrajectory(
        ndjson({ type: "meta", meta: { schema_version: "ATIF-v1.8" } }),
      ),
    ).toThrow("Unsupported ATIF version ATIF-v1.8");
    expect(() =>
      parseTrajectory(
        ndjson({
          type: "meta",
          meta: { schema_version: "ATIF-v2.0", document_type: "events" },
        }),
      ),
    ).toThrow('got "events"');
  });
});

describe("trajectoryTotals", () => {
  it("rolls up native steps across trajectories, leaving copied steps out", () => {
    const totals = trajectoryTotals(
      parseTrajectory(
        ndjson(
          meta,
          {
            type: "trajectory",
            trajectory_id: "root",
            trajectory: { start_time: "2026-12-06T10:00:00Z" },
          },
          {
            type: "step",
            trajectory_id: "root",
            step: {
              step_id: 1,
              source: "agent",
              start_time: "2026-12-06T10:00:00Z",
              stop_reason: "completed",
              metrics: {
                input_tokens: 1000,
                output_tokens: 50,
                cost_usd: 0.25,
              },
            },
          },
          {
            type: "step",
            trajectory_id: "fork",
            step: {
              step_id: 1,
              source: "agent",
              original_trajectory_id: "root",
              metrics: {
                input_tokens: 1000,
                output_tokens: 50,
                cost_usd: 0.25,
              },
            },
          },
          {
            type: "step",
            trajectory_id: "sub",
            step: {
              step_id: 1,
              source: "agent",
              end_time: "2026-12-06T10:01:30Z",
              stop_reason: "completed",
              metrics: { input_tokens: 400, output_tokens: 20, cost_usd: 0.05 },
            },
          },
        ),
      ),
    );

    expect(totals).toEqual({
      total_steps: 2,
      total_llm_calls: 2,
      total_input_tokens: 1400,
      total_output_tokens: 70,
      total_cost_usd: 0.3,
      total_duration_ms: 90_000,
    });
  });

  it("leaves the cost out when any model call did not report one", () => {
    const totals = trajectoryTotals(
      parseTrajectory(
        ndjson(
          meta,
          {
            type: "step",
            trajectory_id: "root",
            step: { step_id: 1, source: "agent", metrics: { cost_usd: 0.25 } },
          },
          {
            type: "step",
            trajectory_id: "root",
            step: {
              step_id: 2,
              source: "agent",
              content: [{ type: "text", text: "Done." }],
            },
          },
        ),
      ),
    );

    expect(totals.total_llm_calls).toBe(2);
    expect(totals.total_cost_usd).toBeUndefined();
  });

  it("keeps a single session's own final metrics", () => {
    const final_metrics = { total_input_tokens: 9, total_cost_usd: 1 };

    expect(
      trajectoryTotals(
        parseTrajectory(
          ndjson(meta, {
            type: "session",
            session_id: "s",
            session: { final_metrics },
          }),
        ),
      ),
    ).toEqual(final_metrics);
  });
});

describe("trajectoryModels", () => {
  it("lists each model once, in the order the document names it", () => {
    expect(
      trajectoryModels(
        parseTrajectory(
          ndjson(
            meta,
            {
              type: "trajectory",
              trajectory_id: "root",
              trajectory: { agent: { name: "a", model: { name: "opus" } } },
            },
            {
              type: "step",
              trajectory_id: "root",
              step: { step_id: 1, source: "agent", model: { name: "haiku" } },
            },
            {
              type: "trajectory",
              trajectory_id: "sub",
              trajectory: { agent: { name: "b", model: { name: "opus" } } },
            },
          ),
        ),
      ),
    ).toEqual(["opus", "haiku"]);
  });
});

describe("trajectoryActionLabel", () => {
  it("names a call by the agent's words for it, else its tool and subject, a path from the working directory", () => {
    const bash = trajectoryActionLabel({
      action_id: "a",
      name: "Bash",
      arguments: { command: "pnpm i", description: "Install deps" },
      canonical: { shell_command: { command: "pnpm i" } },
    });
    expect(bash).toEqual({
      name: "Bash",
      description: "Install deps",
      subject: "pnpm i",
    });
    expect(trajectoryActionTitle(bash)).toBe("Install deps");

    const write = trajectoryActionLabel(
      {
        action_id: "b",
        name: "Write",
        canonical: {
          file_write: { path: "/repo/src/a.ts", lines_added: 4 },
        },
      },
      "/repo",
    );
    expect(trajectoryActionTitle(write)).toBe("Write src/a.ts +4");

    // A description that is also the call's only text is said once.
    expect(
      trajectoryActionLabel({
        action_id: "c",
        name: "Task",
        arguments: { description: "Look around" },
      }),
    ).toEqual({ name: "Task", description: "Look around" });
  });
});
