// @vitest-environment node
import { describe, expect, it } from "vitest";
import { antigravity, antigravityFold } from "./antigravity.ts";
import { emptySummary } from "./shared.ts";

const ID = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const DIR = `brain/${ID}/`;
const LOG = `${DIR}.system_generated/logs/transcript_full.jsonl`;
const at = (s: number) => `2026-12-18T10:00:${String(s).padStart(2, "0")}Z`;
const line = (step_index: number, fields: Record<string, unknown>) =>
  JSON.stringify({ step_index, created_at: at(step_index), ...fields });

const transcript = [
  line(0, {
    source: "USER_EXPLICIT",
    type: "USER_INPUT",
    content:
      "<USER_REQUEST>\nRun the tests\n</USER_REQUEST>\nLocal time: 10:00",
  }),
  line(1, {
    source: "MODEL",
    type: "PLANNER_RESPONSE",
    status: "DONE",
    model: "gemini-4-neon-medium",
    thinking: "Tests first",
    content: "Running them.",
    input_tokens: 900,
    output_tokens: 40,
    cache_read_tokens: 600,
    tool_calls: [
      { name: "run_command", args: { CommandLine: "pnpm test" } },
      { name: "view_file", args: { AbsolutePath: "/repo/a.ts" } },
      { name: "grep" },
    ],
  }),
  line(2, {
    source: "MODEL",
    type: "GENERIC",
    status: "DONE",
    content: "short output",
  }),
  line(3, {
    source: "MODEL",
    type: "GENERIC",
    status: "ERROR",
    error: "no such file",
    content: "",
  }),
  line(4, { source: "MODEL", type: "GENERIC", status: "RUNNING", content: "" }),
  line(5, {
    source: "SYSTEM",
    type: "SYSTEM_MESSAGE",
    content:
      "The following is a <SYSTEM_MESSAGE> from the system.\n\n<SYSTEM_MESSAGE>\n[Message] timestamp=1 sender=agy content=Reminder\n</SYSTEM_MESSAGE>",
  }),
  line(6, {
    source: "SYSTEM_SDK",
    type: "USER_INPUT",
    content:
      '<USER_REQUEST>\n<channel source="board" type="message" from="Ada" task="X-1">Hello there</channel>\n</USER_REQUEST>',
  }),
  line(7, {
    source: "MODEL",
    type: "PLANNER_RESPONSE",
    status: "DONE",
    model: "gemini-4-neon",
    output_tokens: 5,
    content: "All green.",
  }),
  line(8, { source: "MODEL", type: "PLANNER_RESPONSE", content: "" }),
  "{oops",
  "[]",
  "",
].join("\n");

const output = (n: number) => `${DIR}.system_generated/steps/${n}/output.txt`;

describe("antigravity", () => {
  it("reads a transcript's requests, model calls and tool runs", () => {
    const doc = antigravity.convert(
      new Map([
        [LOG, transcript],
        [
          output(2),
          "Created At: x\nCompleted At: y\nCommand exited with code 1.\n\nCommand output:\nFAIL a.test.ts",
        ],
        [`conversations/${ID}.db`, ""],
      ]),
    );
    const [t] = doc.trajectories;
    const steps = t!.steps;

    expect(doc.sessions?.[0]?.session_id).toBe(ID);
    expect(t!.trajectory.agent).toEqual({
      name: "antigravity-cli",
      model: {
        name: "gemini-4-neon",
        provider: "google",
        reasoning_effort: "medium",
      },
    });
    expect(steps.map((s) => s.source)).toEqual([
      "user",
      "agent",
      "system",
      "user",
      "agent",
      "agent",
    ]);
    expect(steps[0]!.content).toEqual([
      { type: "text", text: "Run the tests" },
    ]);
    expect(steps[0]!.extensions?.["com.assistant-ui.tracelake"]).toEqual({
      lines: [1, 1],
      context: "Local time: 10:00",
    });

    const model = steps[1]!;
    expect(model.content).toEqual([
      { type: "reasoning", reasoning: { text: "Tests first" } },
      { type: "text", text: "Running them." },
      { type: "action", action_id: "1.0" },
      { type: "action", action_id: "1.1" },
      { type: "action", action_id: "1.2" },
    ]);
    expect(model.metrics).toEqual({
      input_tokens: 900,
      output_tokens: 40,
      cache_read_tokens: 600,
    });
    expect(model.stop_reason).toBe("tools");
    const [run, view, grep] = model.actions!;
    expect(run!.canonical).toEqual({
      type: "shell_command",
      shell_command: { command: "pnpm test" },
    });
    expect(run!.output).toEqual([{ type: "text", text: "FAIL a.test.ts" }]);
    expect(run!.error).toEqual({ message: "exit code 1" });
    expect(run!.end_time).toBe(at(2));
    expect(view!.error).toEqual({ message: "no such file" });
    expect(grep!.name).toBe("grep");
    expect(grep!.end_time).toBeUndefined();

    expect(steps[2]!.content).toEqual([{ type: "text", text: "Reminder" }]);
    expect(steps[3]!.content).toEqual([{ type: "text", text: "Hello there" }]);
    expect(steps[4]!.stop_reason).toBe("completed");
    expect(steps[5]!.content).toEqual([]);
    expect(steps[5]!.stop_reason).toBeUndefined();
  });

  it("takes a run's whole output when it arrives after its line", () => {
    const fold = antigravityFold({ path: LOG, session: ID });
    fold.line(
      line(1, {
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        tool_calls: [{ name: "run_command", args: {} }],
      }),
      1,
    );
    fold.line(
      line(2, { source: "MODEL", type: "GENERIC", status: "CANCELED" }),
      2,
    );
    fold.takeChanges();
    fold.toolResult(output(2), "Command exited with code 3.\n\nlate");
    fold.toolResult(output(9), "nobody's");
    fold.toolResult("elsewhere/output.txt", "x");

    const action = fold.steps[0]!.actions![0]!;
    expect(action.output).toEqual([{ type: "text", text: "late" }]);
    expect(action.error).toEqual({ message: "canceled" });
    expect(fold.takeChanges().changed.size).toBe(1);
    expect(fold.trajectory().trajectory.agent).toEqual({
      name: "antigravity-cli",
    });

    const plain = antigravityFold({ path: LOG, session: ID });
    plain.line(line(1, { source: "MODEL", tool_calls: [{ name: "x" }] }), 1);
    plain.line(
      line(2, { source: "MODEL", type: "GENERIC", status: "DONE" }),
      2,
    );
    plain.toolResult(output(2), "Command exited with code 4.\n\nfailed late");
    expect(plain.steps[0]!.actions![0]!.error).toEqual({
      message: "exit code 4",
    });
  });

  it("sorts agy's files into sessions and sums a transcript's usage", () => {
    expect(antigravity.roleOf(LOG)).toEqual({
      session: ID,
      role: "main",
      log: true,
    });
    expect(antigravity.roleOf(`${DIR}tasks/1.md`)).toEqual({
      session: ID,
      role: "part",
      log: false,
    });
    expect(antigravity.roleOf(`conversations/${ID}.db-wal`)?.role).toBe("part");
    expect(antigravity.roleOf("conversations/notes.db")).toBeUndefined();
    expect(antigravity.roleOf(`brain/${ID}`)).toBeUndefined();
    expect(antigravity.roleOf("brain//x")).toBeUndefined();

    const summary = emptySummary();
    for (const l of transcript.split("\n")) antigravity.summarize(summary, l);
    expect(summary.usage).toEqual({
      input: 900,
      output: 45,
      cacheRead: 600,
      cacheWrite: 0,
    });
    expect(summary.models).toEqual({
      "gemini-4-neon-medium": 40,
      "gemini-4-neon": 5,
    });
    expect(summary.first).toBe("2026-12-18T10:00:00.000Z");
    expect(summary.last).toBe("2026-12-18T10:00:08.000Z");
  });

  it("ignores non-object JSON lines in summarize without throwing", () => {
    const summary = emptySummary();
    for (const line of ["null", "42", '"text"', "[]", "{invalid"]) {
      antigravity.summarize(summary, line);
    }
    expect(summary.lines).toBe(0);
    expect(summary.usage).toEqual({
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
    });
  });
});
