// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseTrajectory, readAtif } from "./parse.ts";

const ndjson = (...rows: unknown[]) =>
  rows.map((row) => JSON.stringify(row)).join("\n");

const meta = {
  type: "meta",
  meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
};

const atifMeta = {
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
    ).toThrow("Trajectory line 3 is not JSON");
  });

  it("refuses what it cannot read as a trajectories document", () => {
    expect(() => parseTrajectory(ndjson({ type: "trajectory" }))).toThrow(
      "no meta row",
    );
    expect(() =>
      parseTrajectory(
        ndjson({ type: "meta", meta: { schema_version: "ATIF-v1.8" } }),
      ),
    ).toThrow(
      "Unsupported schema version ATIF-v1.8 (expected trajectory-v1 or ATIF-v2.x)",
    );
    expect(() =>
      parseTrajectory(
        ndjson({
          type: "meta",
          meta: { schema_version: "ATIF-v2.0", document_type: "events" },
        }),
      ),
    ).toThrow('got "events"');
  });

  it("reads an ATIF v2 document as it came", () => {
    const document = parseTrajectory(
      ndjson(atifMeta, {
        type: "step",
        trajectory_id: "root",
        step: { step_id: 1, source: "user" },
      }),
    );

    expect(document.meta.schema_version).toBe("ATIF-v2.0");
    expect(document.trajectories[0]?.steps).toEqual([
      { step_id: 1, source: "user" },
    ]);
  });
});

describe("readAtif", () => {
  it("reads an ATIF v2 file as a trajectory-v1 document", () => {
    const document = readAtif(
      ndjson(atifMeta, {
        type: "step",
        trajectory_id: "root",
        step: { step_id: 1, source: "user" },
      }),
    );

    expect(document.meta).toEqual({
      schema_version: "trajectory-v1",
      document_type: "trajectories",
    });
    expect(document.trajectories[0]?.steps).toEqual([
      { step_id: 1, source: "user" },
    ]);
  });

  it("refuses a document that is not ATIF", () => {
    expect(() => readAtif(ndjson(meta))).toThrow(
      "Unsupported schema version trajectory-v1 (expected ATIF-v2.x)",
    );
  });
});
