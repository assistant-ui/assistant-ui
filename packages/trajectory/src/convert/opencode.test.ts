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
          parts: [
            { type: "text", text: "Read the file" },
            { type: "text", synthetic: true, text: "Called the Read tool" },
            { type: "text", synthetic: true, text: "file contents" },
          ],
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

  it("preserves 1.x tools without IDs alongside native IDs", () => {
    const read = {
      type: "tool",
      tool: "read",
      state: { status: "completed", output: "contents" },
    };
    const session = {
      info: { id: "s" },
      messages: [
        {
          info: { role: "assistant" },
          parts: [
            read,
            { type: "text", text: "Next" },
            {
              type: "tool",
              tool: "read",
              state: { status: "error", error: "Missing" },
            },
          ],
        },
        {
          info: { role: "assistant" },
          parts: [{ ...read, callID: "opencode:1" }, read],
        },
      ],
    };
    const doc = fromOpenCode(session);
    const steps = doc.trajectories[0]!.steps;
    const ids = steps.flatMap(
      (step) => step.actions?.map((action) => action.action_id) ?? [],
    );
    expect(new Set(ids).size).toBe(4);
    expect(ids[2]).toBe("opencode:1");
    expect(steps[0]?.content).toMatchObject([
      { type: "action", action_id: ids[0] },
      { text: "Next" },
      { type: "action", action_id: ids[1] },
    ]);
    expect(steps[0]?.actions).toMatchObject([
      { output: [{ text: "contents" }] },
      { errored: true, error: { message: "Missing" } },
    ]);
    expect(toTree(doc)?.children[0]).toMatchObject({
      children: [
        { type: "call", status: "done" },
        { data: { part: "text" } },
        { type: "call", status: "failed", error: "Missing" },
      ],
    });
    expect(fromOpenCode(session)).toEqual(doc);
  });

  it("keeps timing-only tools in metadata archives without inferring success", () => {
    const doc = fromOpenCode({
      info: { id: "s" },
      messages: [
        {
          info: { role: "assistant" },
          parts: [
            {
              type: "tool",
              tool: "read",
              state: { time: { start: 1000, end: 2000 } },
            },
          ],
        },
      ],
    });
    expect(doc.trajectories[0]?.steps[0]?.actions?.[0]?.start_time).toBe(
      "1970-01-01T00:00:01.000Z",
    );
    expect(toTree(doc)?.children[0]).toMatchObject({
      children: [{ type: "call", status: "unknown" }],
    });
  });

  it("preserves native ID selection for flat 2.x tools", () => {
    const tool = { type: "tool", name: "read", state: { status: "pending" } };
    const doc = fromOpenCode({
      info: { id: "s" },
      messages: [
        {
          type: "assistant",
          content: [
            tool,
            { ...tool, callID: "", id: "skipped" },
            { ...tool, id: "kept" },
          ],
        },
      ],
    });
    expect(
      doc.trajectories[0]?.steps[0]?.actions?.map((a) => a.action_id),
    ).toEqual(["kept"]);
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

  it.each([
    {
      part: { tool: "plot", callID: "plot" },
      result: {
        output: "",
        attachments: [
          {
            type: "file",
            mime: "image/png",
            filename: "plot.png",
            url: "file:///plot.png",
          },
        ],
      },
    },
    {
      part: { name: "plot", id: "plot" },
      result: {
        content: [
          {
            type: "file",
            mime: "image/png",
            name: "plot.png",
            uri: "file:///plot.png",
          },
        ],
      },
    },
  ])("preserves file results without needing text", ({ part, result }) => {
    const call = {
      type: "tool",
      ...part,
      state: { status: "completed", ...result },
    };
    const doc = fromOpenCode({
      info: { id: "s" },
      messages: [
        "tool" in part
          ? { info: { role: "assistant" }, parts: [call] }
          : { type: "assistant", content: [call] },
      ],
    });
    expect(doc.trajectories[0]?.steps[0]?.actions?.[0]?.output?.at(-1)).toEqual(
      {
        type: "image",
        text: "plot.png",
        source: {
          media_type: "image/png",
          uri: "file:///plot.png",
          filename: "plot.png",
        },
      },
    );
    expect(toTree(doc)?.children[0]).toMatchObject({
      children: [{ status: "done" }],
    });
  });

  it("uses the command outcome even when the shell tool itself completed", () => {
    const input = { command: "npm test" };
    const doc = fromOpenCode({
      info: { id: "s" },
      messages: [
        {
          info: { role: "assistant" },
          parts: [
            {
              type: "tool",
              callID: "test",
              tool: "bash",
              state: {
                status: "completed",
                input,
                metadata: { exit: 1 },
                output: "1 failed",
              },
            },
          ],
        },
        {
          type: "assistant",
          content: [{ timeout: true }, { status: "running" }, { exit: 0 }].map(
            (metadata, i) => ({
              type: "tool",
              id: String(i),
              name: "shell",
              state: {
                status: "completed",
                input,
                metadata,
                content: [{ type: "text", text: "log" }],
              },
            }),
          ),
        },
      ],
    });
    expect(doc.trajectories[0]?.steps[0]?.actions?.[0]).toMatchObject({
      canonical: { shell_command: { command: "npm test", exit_code: 1 } },
      output: [{ text: "1 failed" }],
    });
    expect(toTree(doc)?.children).toMatchObject([
      { children: [{ status: "failed" }] },
      {
        children: [
          { status: "failed" },
          { status: "unknown" },
          { status: "done" },
        ],
      },
    ]);
  });

  it.each([
    {
      info: {
        role: "assistant",
        error: { name: "MessageAbortedError", data: { message: "Aborted" } },
      },
      parts: [],
    },
    {
      type: "assistant",
      error: { type: "aborted", message: "Step interrupted" },
      content: [{ type: "text", text: "Partial" }],
    },
  ])("distinguishes cancellation from a failed response", (message) => {
    const doc = fromOpenCode({ info: { id: "s" }, messages: [message] });
    expect(doc.trajectories[0]?.trajectory.status).toBe("cancelled");
  });

  it.each(["length", "content-filter"])(
    "preserves an empty terminal %s response",
    (finish) => {
      const doc = fromOpenCode({
        info: { id: "s" },
        messages: [{ type: "assistant", finish, content: [] }],
      });
      expect(doc.trajectories[0]?.trajectory.status).toBe("failed");
    },
  );

  it("applies the 2.x idle outcome only to the turn it ends", () => {
    const messages = [
      { type: "user", text: "Run it" },
      {
        type: "idle",
        outcome: "failed",
        error: { type: "unknown", message: "Quota exhausted" },
      },
    ];
    const read = (more: unknown[]) =>
      fromOpenCode({ info: { id: "s" }, messages: [...messages, ...more] })
        .trajectories[0]!;
    const failed = read([]);
    expect(failed.trajectory.status).toBe("failed");
    expect(failed.steps.at(-1)).toMatchObject({
      source: "system",
      content: [{ text: "Quota exhausted" }],
    });
    const retry = { type: "user", text: "Retry" };
    expect(read([retry]).trajectory.status).toBe("running");
    expect(
      read([retry, { type: "idle", outcome: "interrupted" }]).trajectory.status,
    ).toBe("cancelled");
    expect(
      read([
        retry,
        { type: "assistant", content: [{ type: "text", text: "Done" }] },
        { type: "idle", outcome: "succeeded" },
      ]).trajectory.status,
    ).toBe("completed");
  });

  it.each(["Unavailable", { data: { message: "Unavailable" } }])(
    "skips unsupported or empty messages and preserves an assistant failure without text",
    (error) => {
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
            info: { role: "assistant", error },
            parts: [],
          },
        ],
      });
      expect(doc.trajectories[0]).toMatchObject({
        trajectory: { status: "failed" },
        steps: [
          {
            source: "agent",
            error: { message: "Unavailable" },
            content: [{ text: "Unavailable" }],
          },
        ],
      });
      expect(toTree(doc)?.children[0]).toMatchObject({
        children: [{ data: { part: "text" } }],
      });
      expect(fromOpenCode({ messages: [] }).trajectories).toEqual([]);
    },
  );
});
