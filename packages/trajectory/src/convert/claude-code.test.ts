// @vitest-environment node
import { describe, expect, it } from "vitest";
import { toTree } from "../tree/convert.ts";
import { textOf } from "../tree/nodes.ts";
import { inLinearTime } from "../testUtils.ts";
import { claudeCodeFold } from "./claude-code-fold.ts";
import { claudeCode, claudeCodeFiles, subagentOf } from "./claude-code.ts";
import { emptySummary, foldText, usageOf, modelsOf } from "./shared.ts";

const SESSION = "0b6f7a3e-6f1c-4a8e-9d2b-1c3e5f7a9b0d";
const MAIN = `proj/${SESSION}.jsonl`;
const DIR = `proj/${SESSION}`;
const at = (s: number) => `2026-12-18T10:00:${String(s).padStart(2, "0")}Z`;
const base = { cwd: "/repo", version: "2.5.0", gitBranch: "main" };

const user = (
  s: number,
  uuid: string,
  parentUuid: string | null,
  content: unknown,
  extra: object = {},
) =>
  JSON.stringify({
    type: "user",
    uuid,
    parentUuid,
    timestamp: at(s),
    ...base,
    message: { role: "user", content },
    ...extra,
  });
const assistant = (
  s: number,
  uuid: string,
  parentUuid: string,
  id: string,
  content: unknown[],
  extra: object = {},
  message: object = {},
) =>
  JSON.stringify({
    type: "assistant",
    uuid,
    parentUuid,
    timestamp: at(s),
    ...base,
    message: {
      id,
      role: "assistant",
      model: "claude-opus-5",
      content,
      ...message,
    },
    ...extra,
  });
const result = (id: string, content: unknown, extra: object = {}) => ({
  type: "tool_result",
  tool_use_id: id,
  content,
  ...extra,
});
const usage = (output: number) => ({
  input_tokens: 10,
  cache_read_input_tokens: 100,
  cache_creation_input_tokens: 5,
  output_tokens: output,
});

/** A session with parallel calls, a rewound branch, a compaction, channel and queued prompts, and a subagent. */
const LOG = [
  JSON.stringify({ type: "api-request", id: "r1", timestamp: at(1) }),
  user(0, "u1", null, "Fix the bug"),
  assistant(
    2,
    "a1",
    "u1",
    "m1",
    [{ type: "thinking", thinking: "Look first", signature: "sig" }],
    { requestRef: "r1", effort: "high" },
    { usage: usage(1) },
  ),
  assistant(3, "a2", "a1", "m1", [
    {
      type: "tool_use",
      id: "t1",
      name: "Bash",
      input: {
        command: "ls",
        timeout: 2000,
        description: "List",
        run_in_background: true,
      },
    },
  ]),
  assistant(
    3,
    "a3",
    "a2",
    "m1",
    [
      {
        type: "tool_use",
        id: "t2",
        name: "Read",
        input: { file_path: "/repo/a.ts", offset: 10, limit: 5 },
      },
    ],
    {},
    {
      stop_reason: "tool_use",
      usage: { ...usage(30), output_tokens_details: { thinking_tokens: 12 } },
    },
  ),
  user(
    4,
    "rt1",
    "a2",
    [
      result(
        "t1",
        "<persisted-output>\nOutput too large. Full output saved to: /x/tool-results/b1.txt\npreview\n</persisted-output>",
      ),
    ],
    {
      toolUseResult: { persistedOutputPath: "/x/tool-results/b1.txt" },
    },
  ),
  user(5, "rt2", "a3", [
    result("t2", [
      { type: "text", text: "line 10" },
      {
        type: "image",
        source: { type: "base64", media_type: "image/png", data: "AA" },
      },
    ]),
  ]),
  assistant(
    6,
    "a4",
    "rt2",
    "m2",
    [
      { type: "text", text: "Editing" },
      {
        type: "tool_use",
        id: "t3",
        name: "Edit",
        input: {
          file_path: "/repo/a.ts",
          old_string: "a\nb",
          new_string: "a\nc\nd",
        },
      },
    ],
    {},
    { stop_reason: "tool_use", usage: usage(5) },
  ),
  user(7, "rt3", "a4", [
    result("t3", [{ type: "text", text: "failed" }], { is_error: true }),
  ]),
  assistant(
    8,
    "a5",
    "rt3",
    "m3",
    [{ type: "text", text: "Retrying" }],
    {},
    { stop_reason: "end_turn", usage: usage(2) },
  ),
  // The person went back and asked again from after the first results: the Edit branch is rewound.
  user(9, "u2", "rt2", "Actually, stop"),
  assistant(
    10,
    "a6",
    "u2",
    "m4",
    [{ type: "text", text: "Stopped." }],
    {},
    { stop_reason: "end_turn", usage: usage(3) },
  ),
  JSON.stringify({
    type: "system",
    subtype: "compact_boundary",
    uuid: "s1",
    parentUuid: null,
    logicalParentUuid: "a6",
    timestamp: at(11),
    compactMetadata: { trigger: "manual", preTokens: 1000, postTokens: 100 },
  }),
  user(12, "cs1", "s1", "Summary of before", { isCompactSummary: true }),
  user(
    13,
    "u3",
    "cs1",
    '<channel source="plugin:board:board" type="message" from="Ada" task="X-1">Hi there</channel>',
    { isMeta: true },
  ),
  JSON.stringify({
    type: "attachment",
    uuid: "q1",
    parentUuid: "u3",
    timestamp: at(14),
    attachment: {
      type: "queued_command",
      prompt: "<task-notification>done</task-notification>",
    },
  }),
  JSON.stringify({
    type: "attachment",
    uuid: "q2",
    parentUuid: "q1",
    timestamp: at(14),
    attachment: {
      type: "queued_command",
      prompt: "<agent-message>ok</agent-message>",
      origin: { kind: "peer", name: "helper" },
    },
  }),
  JSON.stringify({
    type: "attachment",
    uuid: "q3",
    parentUuid: "q2",
    timestamp: at(14),
    attachment: {
      type: "queued_command",
      prompt: "And tests",
      origin: { kind: "human" },
    },
  }),
  JSON.stringify({
    type: "system",
    subtype: "api_error",
    uuid: "se",
    parentUuid: "q3",
    timestamp: at(15),
    content: "Overloaded",
  }),
  JSON.stringify({
    type: "system",
    subtype: "local_command",
    uuid: "sl",
    parentUuid: "se",
    timestamp: at(15),
    content: "/cost",
  }),
  assistant(
    16,
    "a7",
    "sl",
    "m5",
    [
      {
        type: "tool_use",
        id: "t4",
        name: "Task",
        input: {
          subagent_type: "explorer",
          prompt: "Find it",
          description: "Explore",
        },
      },
      { type: "tool_use", id: "t5", name: "mcp__board__reply", input: {} },
      {
        type: "server_tool_use",
        id: "t6",
        name: "web_search",
        input: { query: "x" },
      },
      {
        type: "web_search_tool_result",
        tool_use_id: "t6",
        content: [{ title: "X" }],
      },
      {
        type: "redacted_thinking",
        data: `openrouter.reasoning:${btoa(JSON.stringify({ text: "plain" }))}`,
      },
      { type: "redacted_thinking", data: "opaque" },
      { type: "other_block", n: 1 },
    ],
    {},
    { stop_reason: "pause_turn", usage: usage(7) },
  ),
  user(17, "rt4", "a7", [result("t4", "found"), result("t5", "sent")], {
    toolUseResult: { agentId: "sub1" },
  }),
  assistant(
    18,
    "a8",
    "rt4",
    "m6",
    [
      {
        type: "tool_use",
        id: "t7",
        name: "SendMessage",
        input: { to: "sub1", message: "more" },
      },
    ],
    {},
    { stop_reason: "tool_use", usage: usage(1) },
  ),
  assistant(
    19,
    "a9",
    "a8",
    "m7",
    [{ type: "text", text: "API Error: 500" }],
    { isApiErrorMessage: true },
    { model: "<synthetic>", stop_reason: "stop_sequence" },
  ),
  JSON.stringify({ type: "custom-title", customTitle: "Bug fix" }),
  JSON.stringify({ type: "ai-title", aiTitle: "Fixing a bug" }),
  JSON.stringify({ type: "cost-state", totalCostUSD: 1.25 }),
  "not json",
  "",
].join("\n");

const lines = LOG.split("\n");

const tool = (id: string, name: string, input: object) => ({
  type: "tool_use",
  id,
  name,
  input,
});
/** A log that is rewound, then goes back to the branch it left, with every tool Claude Code ships. */
const BACK = [
  user(0, "u1", null, "Go"),
  assistant(
    1,
    "a1",
    "u1",
    "m1",
    [tool("w", "Write", { file_path: "/repo/n.ts", content: "x\ny" })],
    {},
    { stop_reason: "tool_use" },
  ),
  user(2, "r1", "a1", [result("w", "ok")]),
  assistant(
    3,
    "a2",
    "r1",
    "m2",
    [{ type: "text", text: "branch A" }],
    {},
    { stop_reason: "end_turn" },
  ),
  user(4, "u2", "r1", "rewind"),
  assistant(
    5,
    "a3",
    "u2",
    "m3",
    [{ type: "text", text: "branch B" }],
    {},
    { stop_reason: "end_turn" },
  ),
  // A line naming a parent written after it.
  user(6, "u4", "u3", "waited for its parent"),
  user(6, "u3", "a2", "back to A"),
  assistant(
    7,
    "a4",
    "u4",
    "m4",
    [
      tool("me", "MultiEdit", {
        file_path: "/repo/a.ts",
        edits: [{ old_string: "a", new_string: "b" }],
      }),
      tool("nb", "NotebookEdit", {
        notebook_path: "/repo/n.ipynb",
        new_source: "x",
      }),
      tool("nb2", "NotebookEdit", {}),
      tool("gr", "Grep", { pattern: "TODO", path: "src" }),
      tool("gl", "Glob", { pattern: "*.ts" }),
      tool("wf", "WebFetch", { url: "https://example.com" }),
      tool("ws", "WebSearch", { query: "vitest" }),
      tool("sk", "Skill", { skill: "review" }),
      tool("q", "AskUserQuestion", { questions: [{ question: "Which?" }] }),
      tool("to", "TaskOutput", { task_id: "b1" }),
      tool("ts", "KillShell", { shell_id: "b2" }),
      tool("bash", "Bash", {}),
    ],
    {},
    { stop_reason: "tool_use" },
  ),
  // Lines without a uuid: kept when they belong to a step on the path.
  JSON.stringify({
    type: "assistant",
    timestamp: at(8),
    message: {
      id: "m4",
      content: [tool("gl2", "Glob", {}), tool("wf2", "WebFetch", {})],
    },
  }),
  JSON.stringify({
    type: "user",
    timestamp: at(8),
    message: { content: [result("me", "edited")] },
  }),
  JSON.stringify({
    type: "user",
    timestamp: at(8),
    message: { content: [result("nope", "x")] },
  }),
  JSON.stringify({
    type: "system",
    subtype: "informational",
    parentUuid: "a4",
    timestamp: at(8),
    content: "note",
  }),
  JSON.stringify({
    type: "attachment",
    uuid: "q1",
    parentUuid: "a4",
    timestamp: at(9),
    attachment: {
      type: "queued_command",
      prompt: '<channel source="x" type="ping">up</channel>',
      origin: { kind: "channel" },
    },
  }),
  JSON.stringify({
    type: "attachment",
    uuid: "q2",
    parentUuid: "q1",
    timestamp: at(9),
    attachment: {
      type: "queued_command",
      prompt: [{ type: "text", text: "pasted" }],
      origin: { kind: "cron" },
    },
  }),
  JSON.stringify({
    type: "attachment",
    uuid: "q3",
    parentUuid: "q2",
    timestamp: at(9),
    attachment: { type: "queued_command", prompt: 3 },
  }),
  JSON.stringify({
    type: "attachment",
    uuid: "q4",
    parentUuid: "q2",
    timestamp: at(9),
    attachment: { type: "other" },
  }),
  // A line written again: one event, built where it was first written.
  JSON.stringify({
    type: "attachment",
    uuid: "q1",
    parentUuid: "a4",
    timestamp: at(10),
    attachment: {
      type: "queued_command",
      prompt: "again",
      origin: { kind: "channel" },
    },
  }),
  user(11, "u5", "q2", "after"),
  assistant(
    12,
    "a5",
    "u5",
    "m5",
    [{ type: "text", text: "end" }],
    {},
    { stop_reason: "max_tokens" },
  ),
];
const persisted = (name: string) =>
  name === `${DIR}/tool-results/b1.txt` ? "the whole output" : undefined;

/** Folds the lines one at a time, as a live reader does, replaying when the fold asks. */
function live(upTo: number, lines: string[] = LOG.split("\n")) {
  const fold = claudeCodeFold({ path: MAIN, session: SESSION, persisted });
  for (let i = 0; i < upTo; i++) {
    fold.line(lines[i]!, i + 1);
    const replay = fold.replay;
    if (replay)
      for (let j = 0; j < replay.upTo; j++) fold.replayLine(lines[j]!, j + 1);
  }
  return fold;
}

describe("claudeCodeFold", () => {
  it("builds the winning path's steps", () => {
    const t = foldText(
      claudeCodeFold({ path: MAIN, session: SESSION, persisted }),
      LOG,
    ).trajectory();
    const text = (i: number) =>
      t.steps[i]!.content?.map((c) => c.text ?? c.type);

    expect(t.trajectory.title).toBe("Bug fix");
    expect(t.trajectory.agent).toEqual({
      name: "claude-code",
      version: "2.5.0",
      model: {
        name: "claude-opus-5",
        provider: "anthropic",
        reasoning_effort: "high",
      },
    });
    expect(t.trajectory.environments).toEqual([
      { cwd: "/repo", vcs: { system: "git", branch: "main" } },
    ]);
    expect(t.trajectory.final_metrics?.total_cost_usd).toBe(1.25);
    expect(t.steps.map((s) => s.source)).toEqual([
      "user",
      "agent",
      "user",
      "agent",
      "system",
      "user",
      "system",
      "system",
      "user",
      "system",
      "system",
      "agent",
      "agent",
      "agent",
    ]);
    // The rewound Edit branch is gone.
    expect(
      t.steps.flatMap((s) => s.actions ?? []).map((a) => a.action_id),
    ).toEqual(["t1", "t2", "t4", "t5", "t6", "t7"]);

    const first = t.steps[1]!;
    expect(first.start_time).toBe(at(1));
    expect(first.content?.[0]).toEqual({
      type: "reasoning",
      reasoning: { text: "Look first", signature: "sig" },
    });
    expect(first.metrics).toEqual({
      input_tokens: 115,
      output_tokens: 30,
      cache_read_tokens: 100,
      cache_write_tokens: 5,
      reasoning_tokens: 12,
      response_id: "m1",
      duration_ms: 2000,
    });
    const [bash, read] = first.actions!;
    expect(bash!.canonical).toEqual({
      type: "shell_command",
      shell_command: { command: "ls", cwd: "/repo", timeout_sec: 2 },
    });
    expect(bash!.task_detached).toBe(true);
    expect(bash!.output).toEqual([{ type: "text", text: "the whole output" }]);
    expect(bash!.extensions?.["com.assistant-ui.tracelake"]).toEqual({
      persisted_output: "tool-results/b1.txt",
    });
    expect(read!.canonical).toEqual({
      type: "file_read",
      file_read: { path: "/repo/a.ts", line_start: 10, line_end: 15 },
    });
    expect(read!.output).toEqual([
      { type: "text", text: "line 10" },
      {
        type: "image",
        source: { media_type: "image/png", uri: "data:image/png;base64,AA" },
      },
    ]);

    expect(text(2)).toEqual(["Actually, stop"]);
    expect(t.steps[4]!.compaction).toEqual({
      trigger: "manual",
      boundary: "replace",
      tokens_before: 1000,
      tokens_after: 100,
      summary: "Summary of before",
    });
    expect(t.steps[5]!.extensions?.["com.assistant-ui.message"]).toEqual({
      via: { label: "Ada · X-1", channel: "board" },
    });
    expect(text(6)).toEqual(["<task-notification>done</task-notification>"]);
    expect(text(7)).toEqual(["helper: ok"]);
    expect(text(8)).toEqual(["And tests"]);
    expect(t.steps[9]!.error).toEqual({
      code: "api_error",
      message: "Overloaded",
    });
    expect(text(10)).toEqual(["/cost"]);

    const task = t.steps[11]!;
    expect(task.stop_reason).toBe("tools");
    expect(task.actions!.map((a) => [a.executor, a.canonical?.type])).toEqual([
      ["client", "subagent"],
      ["external", "mcp_tool"],
      ["provider", undefined],
    ]);
    expect(task.actions![0]!.canonical?.subagent).toEqual({
      agent_name: "explorer",
      prompt: "Find it",
      trajectory_id: "sub1",
    });
    expect(task.actions![2]!.output).toEqual([
      { type: "data", data: { content: [{ title: "X" }] } },
    ]);
    expect(task.content!.filter((c) => c.type === "reasoning")).toEqual([
      { type: "reasoning", reasoning: { text: "plain" } },
      { type: "reasoning", reasoning: { signature: "opaque" } },
    ]);
    expect(t.steps[12]!.actions![0]!.extensions).toEqual({
      "com.assistant-ui.message": { to_name: "Explore" },
    });
    expect(t.steps[13]!.error).toEqual({
      code: "api_error",
      message: "API Error: 500",
    });
    expect(t.steps[13]!.model).toBeUndefined();
  });

  it.each([
    ["the session", lines],
    ["a log that returns to a rewound branch", BACK],
  ])(
    "gives at every line of %s, read live, what a fresh read of the lines so far gives",
    (_, log) => {
      for (let k = 1; k <= log.length; k++) {
        const whole = foldText(
          claudeCodeFold({ path: MAIN, session: SESSION, persisted }),
          log.slice(0, k).join("\n"),
        );
        expect(
          JSON.stringify(live(k, log).trajectory()),
          `after line ${k}`,
        ).toBe(JSON.stringify(whole.trajectory()));
      }
    },
  );

  it("asks for a replay when a rewound branch comes back, and keeps its steps", () => {
    const fold = claudeCodeFold({ path: MAIN, session: SESSION });
    let replays = 0;
    for (let i = 0; i < BACK.length; i++) {
      fold.line(BACK[i]!, i + 1);
      const replay = fold.replay;
      if (!replay) continue;
      replays++;
      expect(() => fold.line(BACK[i]!, i + 1)).toThrow(
        "replay the lines first",
      );
      for (let j = 0; j < replay.upTo; j++) fold.replayLine(BACK[j]!, j + 1);
    }
    expect(replays).toBeGreaterThan(0);
    const texts = fold.steps
      .flatMap((s) => s.content ?? [])
      .map((c) => c.text)
      .filter(Boolean);
    expect(texts).toContain("branch A");
    expect(texts).not.toContain("branch B");
  });

  it("reads each tool Claude Code ships as its canonical action", () => {
    const t = foldText(
      claudeCodeFold({ path: MAIN, session: SESSION }),
      BACK.join("\n"),
    ).trajectory();
    const canonical = Object.fromEntries(
      t.steps
        .flatMap((s) => s.actions ?? [])
        .map((a) => [a.action_id, a.canonical]),
    );
    expect(canonical).toEqual({
      w: {
        type: "file_write",
        file_write: {
          path: "/repo/n.ts",
          operation: "create",
          lines_added: 2,
          lines_deleted: 0,
        },
      },
      me: {
        type: "file_write",
        file_write: {
          path: "/repo/a.ts",
          operation: "edit",
          lines_added: 1,
          lines_deleted: 1,
        },
      },
      nb: {
        type: "file_write",
        file_write: { path: "/repo/n.ipynb", operation: "edit" },
      },
      gr: {
        type: "file_search",
        file_search: { query: "TODO", directory: "src" },
      },
      gl: {
        type: "file_list",
        file_list: { directory: "/repo", glob_pattern: "*.ts" },
      },
      wf: { type: "web_fetch", web_fetch: { url: "https://example.com" } },
      ws: { type: "search", search: { query: "vitest", source: "web" } },
      sk: { type: "skill_activate", skill_activate: { skill_name: "review" } },
      q: { type: "elicitation", elicitation: { question: "Which?" } },
      to: { type: "task_status", task_status: { task_id: "b1" } },
      ts: { type: "task_stop", task_stop: { task_id: "b2" } },
      nb2: undefined,
      bash: undefined,
      gl2: { type: "file_list", file_list: { directory: "/repo" } },
      wf2: undefined,
    });
  });

  it("reads a PowerShell call, Claude Code's shell on Windows, as the shell command it is", () => {
    const input = {
      command: "npm test\nGet-Content out.log",
      timeout: 2000,
      run_in_background: true,
    };
    const lines = [
      user(0, "u1", null, "Test it"),
      assistant(1, "a1", "u1", "m1", [
        { type: "tool_use", id: "ps", name: "PowerShell", input },
      ]),
      user(2, "r1", "a1", [
        { ...result("ps", "Exit code 1\n1 failed"), is_error: true },
      ]),
    ];
    const doc = claudeCode.convert(new Map([[MAIN, lines.join("\n")]]));

    expect(doc.trajectories[0]!.steps[1]!.actions![0]).toMatchObject({
      task_detached: true,
      canonical: {
        type: "shell_command",
        shell_command: {
          command: input.command,
          cwd: "/repo",
          timeout_sec: 2,
        },
      },
    });
    const [call] = toTree(doc)!.children[1]!.children;
    expect(call).toMatchObject({
      kind: "shell",
      status: "failed",
      shell: { command: input.command },
    });
    if (call?.type !== "call") throw new Error("no call");
    expect(call.shell!.pieces.map((p) => textOf(p.code)).join("\n")).toBe(
      input.command,
    );
    const [output] = call.children;
    if (output?.type !== "result" || output.kind !== "terminal")
      throw new Error("no terminal");
    expect(output.terminals.map((t) => t.stdout && textOf(t.stdout))).toEqual([
      "Exit code 1\n1 failed",
    ]);
  });

  it.each(["Bash", "PowerShell"])(
    "keeps a background %s call detached when its command is missing",
    (name) => {
      const input = { run_in_background: true };
      const lines = [
        user(0, "u1", null, "Test it"),
        assistant(1, "a1", "u1", "m1", [
          { type: "tool_use", id: "sh", name, input },
        ]),
      ];
      const doc = claudeCode.convert(new Map([[MAIN, lines.join("\n")]]));
      const [action] = doc.trajectories[0]!.steps[1]!.actions!;
      expect(action!.task_detached).toBe(true);
    },
  );

  it("drops a rewound branch's steps live and says so", () => {
    const fold = live(10);
    fold.takeChanges();
    fold.line(lines[10]!, 11);
    const { removed } = fold.takeChanges();
    expect(removed).toBe(true);
    expect(
      fold.steps.map((s) => s.content?.[0]?.text ?? s.source),
    ).not.toContain("Editing");
  });

  it("puts a saved output in place when it arrives after its result", () => {
    const fold = claudeCodeFold({ path: MAIN, session: SESSION });
    for (let i = 0; i < 6; i++) fold.line(lines[i]!, i + 1);
    const bash = () => fold.steps[1]!.actions![0]!;
    expect(bash().output?.[0]?.text).toContain("<persisted-output>");
    fold.takeChanges();
    fold.toolResult(`${DIR}/tool-results/b1.txt`, "arrived later");
    fold.toolResult(`${DIR}/tool-results/other.txt`, "nobody's");
    expect(bash().output).toEqual([{ type: "text", text: "arrived later" }]);
    expect(fold.takeChanges().changed.size).toBe(1);
  });

  describe("a run that was stopped", () => {
    const words = "[Request interrupted by user]";
    const harness = { rowSource: "harness", interruptedByCancel: true };
    const stop = (uuid: string, parentUuid: string, text = words) =>
      user(5, uuid, parentUuid, [{ type: "text", text }], harness);
    const says = (uuid: string, parentUuid: string, stop_reason: unknown) =>
      assistant(
        2,
        uuid,
        parentUuid,
        `m-${uuid}`,
        [{ type: "text", text: "Looking" }],
        {},
        { stop_reason },
      );
    const runs = (uuid: string, parentUuid: string, id: string) =>
      assistant(
        3,
        uuid,
        parentUuid,
        `m-${uuid}`,
        [{ type: "tool_use", id, name: "Bash", input: { command: "ls" } }],
        {},
        { stop_reason: "tool_use" },
      );
    /** What Claude Code writes after a stop, once the person goes on. */
    const filler = (uuid: string, parentUuid: string) =>
      assistant(
        6,
        uuid,
        parentUuid,
        `m-${uuid}`,
        [{ type: "text", text: "No response requested." }],
        {},
        { model: "<synthetic>", stop_reason: "stop_sequence" },
      );
    /** The run's status and its steps, the same live and read whole. */
    const read = (...lines: string[]) => {
      const run = live(lines.length, lines).trajectory();
      expect(run).toEqual(
        foldText(
          claudeCodeFold({ path: MAIN, session: SESSION }),
          lines.join("\n"),
        ).trajectory(),
      );
      return [
        run.trajectory.status,
        ...run.steps.map((s) => [
          s.source,
          s.content?.[0]?.text,
          s.stop_reason,
        ]),
      ];
    };
    const asked = user(0, "u1", null, "Fix it");
    const prompt = ["user", "Fix it", undefined];
    const note = ["system", words, "cancelled"];

    it("while it answered, and before it did", () => {
      expect(read(asked, says("a1", "u1", null), stop("s1", "a1"))).toEqual([
        "cancelled",
        prompt,
        ["agent", "Looking", "cancelled"],
        note,
      ]);
      expect(read(asked, stop("s1", "u1"))).toEqual([
        "cancelled",
        prompt,
        note,
      ]);
      expect(read(asked, stop("s1", "u1", ` ${words}\n`))[0]).toBe("cancelled");
    });

    it("once it had answered, which leaves the run as the answer did", () => {
      const done = [asked, says("a1", "u1", "end_turn")];
      const late = ["system", words, undefined];
      const answer = ["agent", "Looking", "completed"];
      expect(read(...done, stop("s1", "a1"))).toEqual([
        "completed",
        prompt,
        answer,
        late,
      ]);
      for (const stop_reason of ["stop_sequence", null]) {
        const failed = assistant(
          2,
          "a1",
          "u1",
          "m-a1",
          [{ type: "text", text: "API Error" }],
          { isApiErrorMessage: true },
          { stop_reason },
        );
        expect(read(asked, failed, stop("s1", "a1"))[0]).toBe("failed");
      }
      // Something new came in between, and got no answer.
      expect(
        read(...done, user(4, "u2", "a1", "And the docs"), stop("s1", "u2")),
      ).toEqual([
        "cancelled",
        prompt,
        answer,
        ["user", "And the docs", undefined],
        note,
      ]);
    });

    const noted = (subtype: string) =>
      JSON.stringify({
        type: "system",
        uuid: "n1",
        parentUuid: "a1",
        timestamp: at(4),
        subtype,
        content: "Note",
      });
    it.each([
      [
        "a finished answer and a note",
        [says("a1", "u1", "end_turn"), noted("informational")],
        ["completed", "completed"],
      ],
      [
        "a finished answer and a stop",
        [says("a1", "u1", "end_turn"), stop("n1", "a1")],
        ["completed", "completed"],
      ],
      [
        "a finished answer and a task's end",
        [
          says("a1", "u1", "end_turn"),
          user(4, "n1", "a1", "<task-notification>x</task-notification>", {
            isMeta: true,
          }),
        ],
        ["cancelled", "completed"],
      ],
      [
        "a finished answer and a reminder",
        [
          says("a1", "u1", "end_turn"),
          user(4, "n1", "a1", "<system-reminder>x</system-reminder>", {
            isMeta: true,
          }),
        ],
        ["completed", "completed"],
      ],
      [
        "a finished answer and a reminder's tags typed by a person",
        [
          says("a1", "u1", "end_turn"),
          user(4, "n1", "a1", "<system-reminder>x</system-reminder>"),
        ],
        ["cancelled", "completed"],
      ],
      [
        "a tool's answer and words typed meanwhile",
        [runs("a1", "u1", "t1"), user(4, "n1", "a1", "The docs too")],
        ["cancelled", "cancelled"],
      ],
      [
        "a tool's answer and a retry",
        [runs("a1", "u1", "t1"), noted("api_error")],
        ["cancelled", "cancelled"],
      ],
    ])("under %s", (_, above, [status, reason]) => {
      const run = read(asked, ...above, stop("s1", "n1"));
      expect(run[0]).toBe(status);
      expect(run[2]![2]).toBe(reason);
    });

    it("while a tool ran", () => {
      const forTool = "[Request interrupted by user for tool use]";
      const denied = user(4, "r1", "a1", [
        result("t1", "The tool use was rejected", { is_error: true }),
      ]);
      expect(
        read(asked, runs("a1", "u1", "t1"), denied, stop("s1", "r1", forTool)),
      ).toEqual([
        "cancelled",
        prompt,
        ["agent", undefined, "cancelled"],
        ["system", forTool, "cancelled"],
      ]);
    });

    it("reads as usual once the person goes on, without the line Claude Code fills in", () => {
      const next = user(7, "u2", "f1", "Now the docs");
      const lines = [
        asked,
        says("a1", "u1", null),
        stop("s1", "a1"),
        filler("f1", "s1"),
        next,
      ];
      const before = [
        prompt,
        ["agent", "Looking", "cancelled"],
        note,
        ["user", "Now the docs", undefined],
      ];
      expect(read(...lines.slice(0, 4))).toEqual([
        "cancelled",
        ...before.slice(0, 3),
      ]);
      expect(read(...lines)).toEqual(["running", ...before]);
      expect(read(...lines, says("a2", "u2", "end_turn"))).toEqual([
        "completed",
        ...before,
        ["agent", "Looking", "completed"],
      ]);
    });

    it("goes on when the line Claude Code fills in is written late", () => {
      const next = user(7, "u2", "f1", "Now the docs");
      expect(read(asked, stop("s1", "u1"), next, filler("f1", "s1"))).toEqual([
        "running",
        prompt,
        note,
        ["user", "Now the docs", undefined],
      ]);
    });

    it("takes the stop back with a rewind to before it", () => {
      expect(
        read(
          asked,
          runs("a1", "u1", "t1"),
          user(4, "r1", "a1", [result("t1", "a.ts")]),
          stop("s1", "r1"),
          says("a2", "r1", "end_turn"),
        ),
      ).toEqual([
        "completed",
        prompt,
        ["agent", undefined, "tools"],
        ["agent", "Looking", "completed"],
      ]);
    });

    it.each([
      ["typed", words, { rowSource: "local", promptSource: "sdk" }],
      ["typed, in an older log", words, {}],
      [
        "sent as a block",
        [{ type: "text", text: words }],
        { promptSource: "sdk" },
      ],
      [
        "sent as a block, by its row",
        [{ type: "text", text: words }],
        { rowSource: "local" },
      ],
      [
        "beside others",
        [{ type: "text", text: `${words} What is that?` }],
        harness,
      ],
    ])("keeps a person's same words theirs: %s", (_, content, extra) => {
      const [status, step] = read(user(0, "u1", null, content, extra));
      expect(status).toBe("running");
      expect(step![0]).toBe("user");
    });

    it("is a subagent's too", () => {
      const doc = claudeCode.convert(
        new Map([
          [MAIN, [asked, runs("a1", "u1", "t1")].join("\n")],
          [
            `${DIR}/subagents/agent-x1.jsonl`,
            [
              user(1, "v1", null, "Look around"),
              says("b1", "v1", null),
              stop("s1", "b1"),
            ].join("\n"),
          ],
        ]),
      );
      expect(doc.trajectories[1]!.trajectory.status).toBe("cancelled");
    });
  });

  it("refuses lines out of turn around a replay", () => {
    const fold = claudeCodeFold({ path: MAIN, session: SESSION });
    expect(() => fold.replayLine("{}", 1)).toThrow("no replay asked for");
  });

  it("names a subagent's trajectory after its meta", () => {
    const fold = claudeCodeFold({
      path: `${DIR}/subagents/agent-sub1.jsonl`,
      session: SESSION,
      sub: {
        id: "sub1",
        parent: SESSION,
        meta: {
          agentType: "explorer",
          description: "Explore",
          toolUseId: "t4",
          model: "claude-haiku-5",
        },
      },
    });
    fold.line(
      JSON.stringify({
        type: "user",
        uuid: "x",
        message: { role: "user", content: "Find it" },
      }),
      1,
    );
    expect(fold.trajectory().trajectory).toMatchObject({
      parent_trajectory_id: SESSION,
      parent_reason: "subagent",
      parent_action_id: "t4",
      title: "Explore",
      agent: {
        name: "claude-code",
        role: "explorer",
        model: { name: "claude-haiku-5", provider: "anthropic" },
      },
    });
  });
});

describe("claudeCode", () => {
  const sub = [
    user(20, "x1", null, "Find it"),
    assistant(
      21,
      "x2",
      "x1",
      "n1",
      [{ type: "text", text: "Here." }],
      {},
      { stop_reason: "end_turn", usage: usage(4) },
    ),
  ].join("\n");

  it("converts a session with its subagents", () => {
    const doc = claudeCode.convert(
      new Map([
        [MAIN, LOG],
        [`${DIR}/tool-results/b1.txt`, "the whole output"],
        [`${DIR}/subagents/agent-sub1.jsonl`, sub],
        [
          `${DIR}/subagents/agent-sub1.meta.json`,
          JSON.stringify({ agentType: "explorer", toolUseId: "t4" }),
        ],
      ]),
    );
    const [main, child] = doc.trajectories;

    expect(child!.trajectory.parent_trajectory_id).toBe(SESSION);
    expect(child!.trajectory.parent_step_id).toBe(12);
    expect(main!.trajectory.status).toBe("failed");
    expect(doc.sessions?.[0]?.session.title).toBe("Bug fix");
    expect(doc.sessions?.[0]?.session.final_metrics).toMatchObject({
      total_cost_usd: 1.25,
      cost_source: "reported",
    });
  });

  it("converts a subagent whose session log isn't there", () => {
    const doc = claudeCode.convert(
      new Map([[`${DIR}/subagents/agent-sub1.jsonl`, sub]]),
    );
    expect(doc.trajectories.map((t) => t.trajectory_id)).toEqual(["sub1"]);
    expect(doc.sessions?.[0]?.session_id).toBe(SESSION);
  });

  it("sorts Claude Code's files into sessions", () => {
    expect(claudeCodeFiles.roleOf(MAIN)).toEqual({
      session: SESSION,
      role: "main",
      log: true,
    });
    expect(claudeCodeFiles.roleOf(`${DIR}/subagents/agent-a.jsonl`)).toEqual({
      session: SESSION,
      role: "part",
      log: true,
    });
    expect(claudeCodeFiles.roleOf(`${DIR}/tool-results/b1.txt`)).toEqual({
      session: SESSION,
      role: "part",
      log: false,
    });
    expect(claudeCodeFiles.roleOf("proj/notes.jsonl")).toBeUndefined();
    expect(claudeCodeFiles.roleOf("proj/x/y.txt")).toBeUndefined();
    expect(claudeCodeFiles.roleOf("top.jsonl")).toBeUndefined();
    expect(claudeCodeFiles.roleOf("proj/../a.jsonl")).toBeUndefined();
  });

  it("reads a subagent's meta when it parses", () => {
    expect(subagentOf("a/agent-z.jsonl", undefined)).toEqual({ id: "z" });
    expect(subagentOf("a/agent-z.jsonl", "{")).toEqual({ id: "z" });
    expect(subagentOf("a/agent-z.jsonl", "[]")).toEqual({ id: "z" });
    expect(subagentOf("a/agent-z.jsonl", '{"agentType":"e"}')).toEqual({
      id: "z",
      meta: { agentType: "e" },
    });
  });

  it("sums a log's usage by message, the last line of each counting", () => {
    const s = emptySummary();
    for (const l of lines) claudeCodeFiles.summarize(s, l);
    for (let i = 0; i < 20; i++)
      claudeCodeFiles.summarize(
        s,
        assistant(30, `z${i}`, "a9", `zz${i}`, [], {}, { usage: usage(1) }),
      );
    claudeCodeFiles.summarize(s, "[1]");

    expect(s.title).toBe("Bug fix");
    expect(s.titleFrom).toBe("custom");
    expect(s.cwd).toBe("/repo");
    expect(s.first).toBe("2026-12-18T10:00:00.000Z");
    expect(usageOf(s).output).toBe(30 + 5 + 2 + 3 + 7 + 1 + 20);
    expect(modelsOf(s)).toEqual({ "claude-opus-5": 68 });
  });

  describe("reads long adversarial names and text in linear time", () => {
    const N = 50_000;
    const folded = (of: (n: number) => { path?: string; line: object }) =>
      inLinearTime((n) => {
        const { path = MAIN, line } = of(n);
        const fold = claudeCodeFold({ path, session: SESSION });
        fold.line(JSON.stringify(line), 1);
        return fold.trajectory();
      }, N);

    it("an MCP tool's name with no tool after its server", () => {
      const t = folded((n) => ({
        line: {
          type: "assistant",
          uuid: "a",
          message: {
            id: "m",
            content: [tool("t", `mcp__${"_".repeat(n)}\n`, {})],
          },
        },
      }));
      expect(t.steps[0]!.actions![0]!.canonical).toBeUndefined();
      expect(t.steps[0]!.actions![0]!.executor).toBe("environment");
    });

    it("agent-message tags that never close", () => {
      const prompt = (n: number) => "<agent-message".repeat(n);
      const t = folded((n) => ({
        line: {
          type: "attachment",
          uuid: "q",
          attachment: {
            type: "queued_command",
            prompt: prompt(n),
            origin: { kind: "peer", name: "p" },
          },
        },
      }));
      expect(t.steps[0]!.content).toEqual([
        { type: "text", text: `p: ${prompt(N)}` },
      ]);
    });

    it("a log path of many subagents folders", () => {
      const path = (n: number) => `${"/subagents/".repeat(n)}\n`;
      const t = folded((n) => ({
        path: path(n),
        line: { type: "user", uuid: "u", message: { content: "hi" } },
      }));
      expect(t.trajectory.extensions?.["com.assistant-ui.tracelake"]).toEqual({
        raw: path(N),
      });
    });

    it("a log name of many agent- prefixes", () => {
      expect(
        inLinearTime(
          (n) => subagentOf(`a/${"agent-".repeat(n)}x.jsonl`, undefined).id,
          N,
        ),
      ).toBe(`${"agent-".repeat(N - 1)}x`);
      inLinearTime(
        (n) =>
          expect(() =>
            subagentOf(`${"agent-".repeat(n)}.jsonlx`, undefined),
          ).toThrow("Not a sub-agent's log"),
        N,
      );
    });
  });
});
