// @vitest-environment node
import { describe, expect, it } from "vitest";
import { claudeCode } from "./claude-code.ts";
import {
  emptySummary,
  finish,
  interrupted,
  isoTime,
  stretchTimes,
  traceFiles,
} from "./shared.ts";
import { fromTracehub } from "./tracehub.ts";

describe("a converter's document", () => {
  it("says it is trajectory-v1 and names the converter that wrote it", () => {
    const tracehub = fromTracehub({
      id: "s",
      agent: "claude-code",
      committedAt: "2026-12-18T10:00:00Z",
      turns: [],
    });
    const log = JSON.stringify({
      type: "user",
      uuid: "u1",
      timestamp: "2026-12-18T10:00:00Z",
      message: { role: "user", content: "hi" },
    });
    const claude = claudeCode.convert(
      new Map([["project/0b6f7a3e-6f1c-4a8e-9d2b-1c3e5f7a9b0d.jsonl", log]]),
    );

    expect(tracehub.meta).toEqual({
      schema_version: "trajectory-v1",
      document_type: "trajectories",
      extensions: { "com.assistant-ui.tracelake": { converter: "tracehub" } },
    });
    expect(claude.meta).toEqual({
      schema_version: "trajectory-v1",
      document_type: "trajectories",
      extensions: {
        "com.assistant-ui.tracelake": { converter: "claude-code@2" },
      },
    });
  });
});

describe("finish", () => {
  const trajectory = (steps: object[]) =>
    finish({
      type: "trajectory",
      trajectory_id: "t",
      trajectory: {},
      steps: steps as never,
    });

  it("numbers the steps, spans their times and sums their metrics", () => {
    const t = trajectory([
      { source: "user", start_time: "2026-12-18T10:00:00Z" },
      {
        source: "agent",
        end_time: "2026-12-18T10:00:05Z",
        stop_reason: "completed",
        metrics: { input_tokens: 10, output_tokens: 2 },
        actions: [{ action_id: "a", end_time: "2026-12-18T10:00:09Z" }],
      },
      { source: "system", start_time: "not a time" },
    ]);

    expect(t.steps.map((s) => s.step_id)).toEqual([1, 2, 3]);
    expect(t.trajectory).toMatchObject({
      start_time: "2026-12-18T10:00:00Z",
      end_time: "2026-12-18T10:00:09Z",
      status: "completed",
      final_metrics: {
        total_steps: 3,
        total_input_tokens: 10,
        total_output_tokens: 2,
        total_duration_ms: 9000,
      },
    });
  });

  it("spans times by instant, keeping the first spelling of the start and the last of the end", () => {
    const t = trajectory([
      {
        source: "agent",
        start_time: "2026-12-18T10:00:05Z",
        end_time: "2026-12-18T10:00:09Z",
        actions: [
          {
            action_id: "a",
            start_time: "2026-12-18T11:00:00+01:00",
            end_time: "2026-12-18T11:00:09+01:00",
          },
        ],
      },
      { source: "system", start_time: "2026-12-18T10:00:00Z" },
    ]);

    expect(t.trajectory).toMatchObject({
      start_time: "2026-12-18T11:00:00+01:00",
      end_time: "2026-12-18T11:00:09+01:00",
      final_metrics: { total_duration_ms: 9000 },
    });
  });

  it("totals only the metrics some step recorded, a recorded zero included", () => {
    const t = trajectory([
      { source: "user" },
      { source: "agent", metrics: { output_tokens: 0, reasoning_tokens: 3 } },
      { source: "agent", metrics: { reasoning_tokens: 4 } },
    ]);

    expect(t.trajectory.final_metrics).toEqual({
      total_steps: 3,
      total_output_tokens: 0,
      total_reasoning_tokens: 7,
    });
  });

  it("reads the status from the last agent step", () => {
    const status = (step: object) => trajectory([step]).trajectory.status;
    expect(status({ source: "agent", stop_reason: "max_tokens" })).toBe(
      "failed",
    );
    expect(
      status({ source: "agent", stop_reason: "completed", error: {} }),
    ).toBe("failed");
    expect(status({ source: "agent", stop_reason: "context_limit" })).toBe(
      "context_limit",
    );
    expect(status({ source: "agent", stop_reason: "tools" })).toBe("running");
    expect(status({ source: "user" })).toBe("running");
  });

  it("reads an old running trajectory as interrupted", () => {
    const old = trajectory([
      { source: "user", start_time: "2020-01-01T00:00:00Z" },
    ]);
    const recent = trajectory([
      { source: "user", start_time: new Date().toISOString() },
    ]);
    expect(interrupted(old).trajectory.status).toBe("interrupted");
    expect(interrupted(recent).trajectory.status).toBe("running");
  });
});

describe("summaries and traces", () => {
  it("keeps a summary's first and last times as instants", () => {
    const s = emptySummary();
    stretchTimes(s, "2026-12-18T18:00:00+01:00");
    stretchTimes(s, "2026-12-18T17:01:00Z");
    stretchTimes(s, "not a time");
    expect([s.first, s.last]).toEqual([
      "2026-12-18T17:00:00.000Z",
      "2026-12-18T17:01:00.000Z",
    ]);
    expect(isoTime(undefined)).toBeUndefined();
  });

  it("puts a trace's pieces back together by path", () => {
    expect(
      traceFiles([
        { path: "a", text: "1" },
        { path: "b", text: "x" },
        { path: "a", text: "2" },
      ]),
    ).toEqual(
      new Map([
        ["a", "12"],
        ["b", "x"],
      ]),
    );
  });
});
