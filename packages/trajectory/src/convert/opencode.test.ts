// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fromOpenCode } from "../convert.ts";
import { toTree } from "../tree/convert.ts";

describe("fromOpenCode", () => {
  it("keeps 1.x calls between text parts and shows the failed read in the transcript", () => {
    const doc = fromOpenCode({
      info: { id: "ses_1", title: "Find the file", directory: "/work" },
      messages: [
        {
          info: { role: "user", id: "msg_1" },
          parts: [{ type: "text", text: "Read the file" }],
        },
        {
          info: { role: "assistant", id: "msg_2", finish: "tool-calls" },
          parts: [
            { type: "step-start" },
            { type: "text", text: "Checking." },
            {
              type: "tool",
              id: "part_1",
              tool: "read",
              callID: "call_1",
              state: {
                status: "error",
                input: { filePath: "/work/example.txt" },
                error: "File not found",
              },
            },
            { type: "text", text: "I’ll try another path." },
          ],
        },
      ],
    });
    expect(doc.sessions).toMatchObject([
      { session_id: "ses_1", session: { title: "Find the file" } },
    ]);
    expect(doc.trajectories).toMatchObject([
      {
        trajectory_id: "ses_1",
        trajectory: { agent: { name: "opencode" }, status: "running" },
        steps: [
          {
            step_id: 1,
            source: "user",
            event_ids: ["msg_1"],
            content: [{ text: "Read the file" }],
          },
          {
            step_id: 2,
            source: "agent",
            content: [
              { text: "Checking." },
              { type: "action", action_id: "call_1" },
              { text: "I’ll try another path." },
            ],
          },
        ],
      },
    ]);
    expect(toTree(doc)?.children[1]).toMatchObject({
      children: [
        { data: { part: "text" } },
        {
          type: "call",
          id: "call_1",
          status: "failed",
          error: "File not found",
          label: { subject: "example.txt" },
        },
        { data: { part: "text" } },
      ],
    });
  });

  it("reads 2.x messages, multipart output and structured errors without losing the edit", () => {
    const doc = fromOpenCode({
      info: { id: "s", location: { directory: "/repo" } },
      messages: [
        { type: "user", text: "Fix it", time: { created: 1000 } },
        {
          type: "assistant",
          time: { created: 2000, completed: 6000 },
          finish: "tool-calls",
          content: [
            {
              type: "tool",
              id: "a",
              name: "read",
              state: {
                status: "error",
                error: { type: "missing", message: "Missing" },
              },
            },
            {
              type: "tool",
              id: "b",
              name: "edit",
              time: { created: 3000, completed: 5000 },
              state: {
                status: "completed",
                input: {
                  filePath: "/repo/x.ts",
                  oldString: "1",
                  newString: "2",
                },
                content: [
                  { type: "text", text: "Updated" },
                  { type: "text", text: "Verified" },
                ],
              },
            },
          ],
        },
        {
          type: "assistant",
          finish: "stop",
          content: [{ type: "text", text: "Done" }],
        },
      ],
    });
    const entry = doc.trajectories[0]!;
    expect(entry.trajectory).toMatchObject({
      status: "completed",
      final_metrics: { total_duration_ms: 5000 },
    });
    expect(entry.steps[0]?.content).toEqual([{ type: "text", text: "Fix it" }]);
    expect(entry.steps[1]?.actions).toMatchObject([
      { action_id: "a", errored: true, error: { message: "Missing" } },
      {
        action_id: "b",
        start_time: "1970-01-01T00:00:03.000Z",
        end_time: "1970-01-01T00:00:05.000Z",
        output: [{ text: "Updated" }, { text: "Verified" }],
      },
    ]);
    expect(toTree(doc)?.children[1]).toMatchObject({
      children: [
        { status: "failed" },
        {
          status: "done",
          label: { subject: "x.ts" },
          diff: { hunks: [{ kinds: "-+" }] },
        },
      ],
    });
  });

  it("only marks completed calls with explicit results as done", () => {
    const states = [
      { status: "pending" },
      { status: "running", output: "partial" },
      { status: "completed", time: { end: 1000 } },
      { status: "completed", content: [] },
      { status: "completed", output: "" },
      { status: "completed", output: "ok" },
    ];
    const doc = fromOpenCode({
      info: { id: "s" },
      messages: [
        {
          info: { role: "assistant" },
          parts: states.map((state, i) => ({
            type: "tool",
            tool: "read",
            callID: String(i),
            state,
          })),
        },
      ],
    });
    expect(toTree(doc)?.children[0]).toMatchObject({
      children: [
        { status: "unknown" },
        { status: "unknown" },
        { status: "unknown" },
        { status: "unknown" },
        { status: "done" },
        { status: "done" },
      ],
    });
    expect(doc.trajectories[0]?.steps[0]?.actions?.[5]?.output).toEqual([
      { type: "text", text: "ok" },
    ]);
  });

  it("skips unsupported or empty messages and preserves an assistant failure without text", () => {
    const doc = fromOpenCode({
      info: { id: "s" },
      messages: [
        null,
        { type: "synthetic", text: "internal" },
        {
          type: "assistant",
          finish: "stop",
          content: [null, { type: "tool" }, { type: "step-finish" }],
        },
        {
          info: {
            role: "assistant",
            error: { data: { message: "Unavailable" } },
          },
          parts: [],
        },
      ],
    });
    expect(doc.trajectories[0]).toMatchObject({
      trajectory: { status: "failed" },
      steps: [{ source: "agent", error: { message: "Unavailable" } }],
    });
    expect(fromOpenCode({ messages: [] }).trajectories).toEqual([]);
  });
});
