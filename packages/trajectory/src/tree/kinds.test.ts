import { toHtml } from "hast-util-to-html";
import { describe, expect, it } from "vitest";
import type { Action, Step, TrajectoryDocument } from "../types.ts";
import { totalsLine } from "../format.ts";
import { foldKeyOf, stepToTree, toTree, treeContext } from "./convert.ts";
import { highlight } from "./highlight.ts";
import { writtenOf } from "./markdown.ts";
import {
  taskState,
  textOf,
  tokenRuns,
  type CallNode,
  type Part,
  type ResultNode,
  type StepNode,
  type TrajectoryNode,
} from "./nodes.ts";
import { toHast } from "./to-hast.ts";

const BAKEOFF = "com.assistant-ui.bakeoff";

const doc = (
  steps: Step[],
  more: TrajectoryDocument["trajectories"] = [],
  extra: Partial<TrajectoryDocument> = {},
): TrajectoryDocument => ({
  meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "root",
      trajectory: {
        status: "completed",
        agent: {
          name: "claude-code",
          model: { name: "claude-opus-5-5", reasoning_effort: "xhigh" },
          skills: [{ name: "review", description: "Reviews a change" }],
        },
        environments: [{ cwd: "/repo" }],
      },
      steps,
    },
    ...more,
  ],
  ...extra,
});

let next = 0;
const act = (
  name: string,
  args: Record<string, unknown> = {},
  more: Partial<Action> = {},
): Action => ({
  action_id: `a${next++}`,
  name,
  arguments: args,
  ...more,
});

const agent = (
  actions: Action[],
  ...content: Step["content"] & object
): Step => ({
  source: "agent",
  content: [
    ...content,
    ...actions.map((a) => ({ type: "action", action_id: a.action_id })),
  ],
  actions,
});

const out = (text: string) => [{ type: "text", text }];

const stepsOf = (tree: TrajectoryNode | undefined) =>
  (tree?.children ?? []).filter((n): n is StepNode => n.type === "step");
const callsOf = (tree: TrajectoryNode | undefined) =>
  stepsOf(tree).flatMap((step) =>
    step.children.filter((c): c is CallNode => c.type === "call"),
  );
const partsOf = (tree: TrajectoryNode | undefined) =>
  stepsOf(tree).flatMap((step) =>
    step.children.filter((c): c is Part => c.type === "root"),
  );
const one = (action: Action) => callsOf(toTree(doc([agent([action])])))[0]!;
const label = (action: Action) => one(action).label;
const result = <K extends ResultNode["kind"]>(call: CallNode, kind: K) => {
  const r = call.children[0];
  expect(r.kind).toBe(kind);
  return r as Extract<ResultNode, { kind: K }>;
};

describe("a call the document holds only a part of", () => {
  it("says how large its input and its output were", () => {
    const output = [{ type: "text", text: "a.ts" }];
    for (const name of ["Read", "Bash"]) {
      const cut = one(
        act(
          name,
          { command: "ls" },
          {
            output,
            truncated_fields: {
              arguments: { original_bytes: 90_000 },
              output: { original_bytes: 48_200 },
            },
          },
        ),
      );
      expect(cut.inputBytes).toBe(90_000);
      expect(cut.children[0].bytes).toBe(48_200);
      const noSize = { truncated_fields: { output: {} } };
      for (const more of [{}, noSize]) {
        const whole = one(act(name, { command: "ls" }, { output, ...more }));
        expect(whole.inputBytes).toBeUndefined();
        expect(whole.children[0].bytes).toBeUndefined();
      }
    }
  });
});

describe("labels", () => {
  it.each([
    [
      act("Read", { file_path: "/repo/src/a.ts", offset: 3, limit: 4 }),
      {
        verb: "Read",
        subject: "src/a.ts",
        mono: true,
        whole: true,
        meta: ["lines 3–6"],
      },
    ],
    [
      act("read_file", { path: "/repo/b.ts", offset: 9 }),
      { verb: "Read", subject: "b.ts", meta: ["from line 9"] },
    ],
    [
      act("view_image", { path: "/other/x.png" }),
      { verb: "View", subject: "/other/x.png" },
    ],
    [
      act("Write", { file_path: "/repo/n.md", content: "a\nb\n" }),
      { verb: "Write", subject: "n.md", meta: ["2 lines"] },
    ],
    [
      act("Glob", { pattern: "**/*.ts" }, { output: out("a.ts\nb.ts") }),
      { verb: "Glob", subject: "**/*.ts", meta: ["2 files"] },
    ],
    [
      act(
        "Grep",
        { pattern: "TODO", path: "/repo/src", output_mode: "content" },
        { output: out("x") },
      ),
      {
        verb: "Grep",
        subject: "TODO",
        meta: ["in ", { path: "src" }, " · ", "1 line"],
      },
    ],
    [act("Grep", { pattern: "x" }), { verb: "Grep", subject: "x" }],
    [
      act("LS", { path: "/repo" }, { output: out("a\nb\nc") }),
      { verb: "List", subject: ".", meta: ["3 entries"] },
    ],
    [
      act("WebFetch", { url: "https://example.com/a" }),
      { verb: "Fetch", subject: "example.com/a" },
    ],
    [
      act("WebSearch", { query: "shiki" }),
      { verb: "Search", subject: "“shiki”" },
    ],
    [act("tool_search", { query: "x" }), { verb: "Find tools" }],
    [
      act(
        "ToolSearch",
        { query: "select:A,B" },
        { output: [{ data: { type: "tool_reference", tool_name: "A" } }] },
      ),
      { verb: "Load tools", subject: "A, B", meta: ["1 of 2 loaded"] },
    ],
    [
      act("ToolSearch", { query: "select:A" }, { output: [{ text: "none" }] }),
      { meta: ["not found"] },
    ],
    [
      act("ToolSearch", { query: "files" }, { output: [{ text: "none" }] }),
      { verb: "Find tools", subject: "“files”", meta: ["none found"] },
    ],
    [
      act(
        "ToolSearch",
        { query: "files" },
        { output: [{ data: { type: "tool_reference", tool_name: "A" } }] },
      ),
      { meta: ["1 loaded"] },
    ],
    [
      act("TodoWrite", {
        todos: [{ content: "a", status: "completed" }, { content: "b" }],
      }),
      { verb: "Todos", meta: ["1 of 2 done"] },
    ],
    [
      act("update_steps", { steps: [{ step: "a", status: "done" }] }),
      { verb: "Steps", meta: ["1 of 1 done"] },
    ],
    [
      act("Task", { description: "Dig", subagent_type: "explore" }),
      { verb: "Task", subject: "Dig", meta: ["explore"] },
    ],
    [act("ListAgents"), { verb: "List agents" }],
    [
      act("TaskStop", { task_id: "a0123456789abcdef" }),
      { verb: "Stop", subject: "a012345" },
    ],
    [
      act("wait_agent", { ids: ["x", "y"] }),
      { verb: "Wait for", subject: "x, y" },
    ],
    [act("close_agent", { id: "x" }), { verb: "Close", subject: "x" }],
    [act("resume_agent", {}), { verb: "Resume", subject: "agents" }],
    [
      act("write_stdin", { chars: "q", session_id: 3 }),
      { verb: "Type", subject: '"q"', meta: ["session 3"] },
    ],
    [
      act("write_stdin", { session_id: 3 }),
      { verb: "Read terminal", meta: ["session 3"] },
    ],
    [
      act("schedule", { Prompt: "check\nmore", DurationSeconds: 90 }),
      { verb: "Timer", subject: "check", meta: ["1m 30s"] },
    ],
    [
      act("manage_task", {}, { output: out("one\ntwo") }),
      { verb: "Background tasks", meta: ["two"] },
    ],
    [
      act("manage_task", { Action: "kill", TaskId: "t/7" }),
      { verb: "Stop task", subject: "7" },
    ],
    [
      act("manage_task", { Action: "status", TaskId: "7" }),
      { verb: "Status task" },
    ],
    [
      act("request_user_input", {
        questions: [{ question: "Which?" }, { question: "And?" }],
      }),
      { verb: "Ask", subject: "Which?", meta: ["2 questions"] },
    ],
    [
      act("AskUserQuestion", {
        questions: [{ question: "Which one?", header: "Pick", options: [] }],
      }),
      { verb: "Ask", subject: "Which one?" },
    ],
    [
      act("request_permissions", { reason: "Write" }),
      { verb: "Ask permission", subject: "Write" },
    ],
    [
      act("Skill", { skill: "review", args: "--deep" }),
      { verb: "Skill", subject: "review", meta: ["--deep"] },
    ],
    [act("mcp__github__get_pr", { number: 3 }), { verb: "github · get_pr" }],
    [
      act("SendMessage", { to: "worker", summary: "go", message: "Do it" }),
      { verb: "Message to", subject: "worker", meta: ["go"] },
    ],
    [
      act("SendMessage", { type: "broadcast", message: "All" }),
      { verb: "Broadcast" },
    ],
    [act("SendMessage", { message: "?" }), { verb: "Message" }],
    [
      act("Frobnicate", { path: "/repo/x" }),
      { verb: "Frobnicate", subject: "x" },
    ],
  ])("%#: %o", (action, expected) => {
    expect(label(action)).toMatchObject(expected);
  });

  it("shortens paths under a Windows working directory and reads their file's language", () => {
    const document = doc([
      agent([
        act("Read", { file_path: "C:\\repo\\src\\a.ts" }),
        act("Grep", { pattern: "x", path: "C:\\repo\\src" }),
        act("LS", { path: "C:\\repo" }),
        act("Read", { file_path: "C:\\repo-2\\a.ts" }),
        act("Write", {
          file_path: "C:\\repo\\docker\\Dockerfile",
          content: "FROM node",
        }),
      ]),
    ]);
    document.trajectories[0]!.trajectory.environments = [{ cwd: "C:\\repo" }];
    const calls = toTree(document)!.children[0]!.children as CallNode[];

    expect(calls.map((call) => call.label)).toMatchObject([
      { verb: "Read", subject: "src\\a.ts" },
      { verb: "Grep", meta: ["in ", { path: "src" }] },
      { verb: "List", subject: "." },
      { verb: "Read", subject: "C:\\repo-2\\a.ts" },
      { verb: "Write", subject: "docker\\Dockerfile" },
    ]);
    const input = result(calls[4]!, "output").input!;
    expect("content" in input && input.content.properties["className"]).toEqual(
      ["language-docker"],
    );
  });

  it.each([
    ["C:\\", "C:\\src\\a.ts", "src\\a.ts"],
    ["C:\\repo\\", "C:\\repo\\src\\a.ts", "src\\a.ts"],
    ["/repo", "/repo\\a.ts", "/repo\\a.ts"],
    ["/repo", "/repo/src\\a.ts", "src\\a.ts"],
  ])("under %s labels %s as %s", (cwd, file_path, subject) => {
    const document = doc([agent([act("Read", { file_path })])]);
    document.trajectories[0]!.trajectory.environments = [{ cwd }];
    const [call] = toTree(document)!.children[0]!.children as CallNode[];
    expect(call!.label).toMatchObject({ verb: "Read", subject });
  });

  it.each([
    ["/repo", "/repo/a\\Dockerfile", "text"],
    ["/repo", "a\\Dockerfile", "text"],
    ["C:\\repo", "a\\Dockerfile", "docker"],
    ["C:\\repo", "/repo/a\\Dockerfile", "text"],
  ])("under %s reads %s as %s in both views", (cwd, file_path, language) => {
    const document = doc([
      agent([act("Write", { file_path, content: "FROM node" })]),
    ]);
    document.trajectories[0]!.trajectory.environments = [{ cwd }];
    const [call] = toTree(document)!.children[0]!.children as CallNode[];
    const input = result(call!, "output").input!;
    const expected = [`language-${language}`];
    expect("content" in input && input.content.properties["className"]).toEqual(
      expected,
    );
    expect(call!.diff!.hunks[0]!.code.properties["className"]).toEqual(
      expected,
    );
  });

  it("labels an edit with its lines added and deleted, and many files' patch by its files", () => {
    expect(
      label(
        act("MultiEdit", {
          file_path: "/repo/a.ts",
          edits: [
            { old_string: "a", new_string: "b" },
            { old_string: "c\nd", new_string: "c" },
          ],
        }),
      ),
    ).toMatchObject({
      verb: "Edit",
      subject: "a.ts",
      meta: ["2 edits ", { added: 1, deleted: 2 }],
    });
    expect(
      label(
        act("apply_patch", {
          input:
            "*** Begin Patch\n*** Update File: a.ts\n@@\n-x\n+y\n*** Update File: b.ts\n@@\n+z\n*** End Patch",
        }),
      ),
    ).toMatchObject({
      subject: "a.ts, b.ts",
      meta: [{ added: 2, deleted: 1 }],
    });
    expect(
      label(
        act(
          "Edit",
          {},
          {
            canonical: {
              file_write: {
                path: "/repo/c.ts",
                lines_added: 4,
                lines_deleted: 1,
              },
            },
          },
        ),
      ),
    ).toMatchObject({ subject: "c.ts", meta: [{ added: 4, deleted: 1 }] });
  });
});

describe("calls", () => {
  it("draws an edit's change as hunks in the file's language, a long one with a preview", () => {
    const call = one(
      act("Edit", {
        file_path: "/repo/a.ts",
        old_string: Array.from({ length: 20 }, (_, i) => `line ${i}`).join(
          "\n",
        ),
        new_string: Array.from(
          { length: 20 },
          (_, i) => `line ${i}${i % 2 ? "!" : ""}`,
        ).join("\n"),
      }),
    );
    const [hunk] = call.diff!.hunks;
    expect(hunk!.code.properties["className"]).toEqual(["language-typescript"]);
    expect(hunk!.kinds).toMatch(/^[ +-]+$/);
    expect(hunk!.preview).toHaveLength(8);
    const input = result(call, "output").input!;
    expect("change" in input && textOf(input.change)).toContain("-line 1");
  });

  it("reads a unified diff, a write of a new file and an overwrite", () => {
    const patch = one(
      act(
        "Edit",
        {},
        {
          canonical: {
            file_write: {
              path: "/repo/a.py",
              diff: "diff --git a/a.py b/a.py\n--- a/a.py\n+++ b/a.py\n@@ -1,2 +1,2 @@\n-a\n+b\n c\n\\ No newline\n@@ -9 +9 @@\n-x\n+y\n",
            },
          },
        },
      ),
    );
    expect(patch.diff!.hunks.map((h) => h.kinds)).toEqual(["-+ ", "-+"]);
    const created = one(
      act(
        "Write",
        { file_path: "/repo/n.rs", content: "fn main() {}\n" },
        { output: out("File created") },
      ),
    );
    expect(created.diff!.hunks[0]!.kinds).toBe("+");
    const input = result(created, "output").input!;
    expect("content" in input && input.content.properties["className"]).toEqual(
      ["language-rust"],
    );
    const overwrite = one(
      act(
        "Write",
        { file_path: "/repo/n.go", content: "a\nb" },
        { output: out("updated") },
      ),
    );
    expect(overwrite.diff!.hunks[0]!.kinds).toBe("  ");
  });

  it("keeps an edit's text and a written file exactly: indentation, tabs and final newlines", () => {
    const inputOf = (action: Action) => result(one(action), "output").input!;
    /** An edit's text before and after, read back from its change's lines. */
    const sidesOf = (diff: string) => {
      const end = diff.endsWith("\n") ? "\n" : "";
      const lines = diff.slice(0, diff.length - end.length).split("\n");
      const side = (skip: string) =>
        lines
          .filter((line) => line[0] !== skip)
          .map((line) => line.slice(1))
          .join("\n") + end;
      return [side("+"), side("-")];
    };
    for (const [before, after] of [
      ["  a(1);\n\tb();\n", "  a(2);\n\tb();\n"],
      ["\tx = 1", "\tx = 2  "],
      [" keep\nold\n", " keep\n"],
      ["a\n", ""],
      ["", "a\n"],
      ["a\n", "b"],
      ["a", "b\n"],
    ] as const) {
      const input = inputOf(
        act("Edit", {
          file_path: "/repo/a.ts",
          old_string: before,
          new_string: after,
        }),
      );
      expect("change" in input && sidesOf(textOf(input.change))).toEqual([
        before,
        after,
      ]);
    }
    const twice = inputOf(
      act("MultiEdit", {
        file_path: "/repo/a.ts",
        edits: [
          { old_string: "\ta\n", new_string: "\tb\n" },
          { old_string: "c", new_string: "d" },
        ],
      }),
    );
    expect("change" in twice && textOf(twice.change)).toBe(
      "-\ta\n+\tb\n@@\n-c\n+d",
    );
    const patch = "--- a/a.py\n+++ b/a.py\n@@ -1 +1 @@\n-  a\n+  b\n";
    const recorded = inputOf(
      act("apply_patch", { input: patch }, { output: out("Done") }),
    );
    expect("change" in recorded && textOf(recorded.change)).toBe(patch);

    for (const content of ["  \tfirst\n\tsecond\n\n", "\n\nlate start", ""]) {
      const input = inputOf(
        act(
          "Write",
          { file_path: "/repo/n.py", content },
          { output: out("File created") },
        ),
      );
      expect("content" in input && textOf(input.content)).toBe(content);
    }
  });

  it("keeps todos, a message's words, generic inputs and JSON outputs", () => {
    const todo = one(
      act("TodoWrite", { todos: [{ content: "a", status: "in_progress" }, 3] }),
    );
    expect(todo.todos).toEqual([{ status: "in_progress", text: "a" }]);
    const message = one(
      act(
        "SendMessage",
        { to: "w", message: "**hi**" },
        { output: out('{"success":true,"message":"Message queued for w"}') },
      ),
    );
    expect(toHtml(message.message!)).toBe("<p><strong>hi</strong></p>");
    const sent = result(message, "message");
    expect(sent.delivery).toEqual({
      text: "Queued for its next step",
      failed: false,
    });
    expect(
      result(
        one(
          act(
            "SendMessage",
            { to: "w", message: { a: 1 } },
            { output: out('{"resumedAgentId":"x"}') },
          ),
        ),
        "message",
      ),
    ).toMatchObject({
      delivery: { text: "Resumed it with the message" },
      message: { tagName: "code" },
    });
    expect(
      result(
        one(
          act(
            "SendMessage",
            { to: "w", message: "x" },
            { output: out("plain words\nmore") },
          ),
        ),
        "message",
      ).delivery.text,
    ).toBe("plain words");
    expect(
      result(
        one(
          act(
            "SendMessage",
            { to: "w", message: "x" },
            { output: out('{"success":false,"error":"no such agent"}') },
          ),
        ),
        "message",
      ).delivery,
    ).toEqual({ text: "no such agent", failed: true });
    expect(
      result(one(act("SendMessage", { to: "w", message: "x" })), "message")
        .delivery.text,
    ).toBe("No result recorded");
    expect(
      result(
        one(
          act(
            "SendMessage",
            { to: "w", message: "x" },
            { output: out('{"ok":1}') },
          ),
        ),
        "message",
      ).delivery.text,
    ).toBe("Delivered");
    const generic = one(
      act("Frobnicate", { a: 1, b: "x" }, { output: out('{"z":1}') }),
    );
    expect(generic.fallback).toEqual({ tool: true, output: true });
    expect(result(generic, "output").input).toEqual({
      fields: [
        ["a", "1"],
        ["b", "x"],
      ],
    });
    const nested = one(act("mcp__s__t", { a: { b: 1 } }));
    const json = result(nested, "output").input!;
    expect("json" in json && languageClass(json.json)).toBe("language-json");
    const stopped = one(
      act(
        "TaskStop",
        { task_id: "t" },
        { output: out('{"message":"Stopped t"}') },
      ),
    );
    expect(result(stopped, "output")).toMatchObject({
      agents: true,
      output: { children: [{ value: "Stopped t" }] },
    });
    expect(
      result(one(act("ListAgents", {}, { output: out("none") })), "output")
        .output,
    ).toBeDefined();
    const timer = one(act("schedule", { Prompt: "wake", DurationSeconds: 5 }));
    expect(result(timer, "output").input).toMatchObject({
      prompt: { type: "root" },
    });
  });

  it("says what a tool search found and a skill loaded", () => {
    const search = one(
      act(
        "ToolSearch",
        { query: "x" },
        { output: [{ text: "found" }], error: { message: "bad" } },
      ),
    );
    expect(result(search, "toolSearch")).toMatchObject({
      query: "x",
      said: "found",
      error: "bad",
    });
    const skill = one(
      act("Skill", { skill: "review" }, { error: { message: "no skill" } }),
    );
    expect(result(skill, "skill")).toMatchObject({
      name: "review",
      failure: "no skill",
      description: "Reviews a change",
    });
    expect(skill.error).toBe("no skill");
  });

  it("names a failed call's error by its first line", () => {
    expect(
      one(
        act(
          "Read",
          { file_path: "x" },
          { output: out("ENOENT\nstack"), errored: true },
        ),
      ).error,
    ).toBe("ENOENT");
    expect(
      one(
        act(
          "Bash",
          { command: "false" },
          { canonical: { shell_command: { command: "false", exit_code: 1 } } },
        ),
      ).status,
    ).toBe("failed");
    expect(
      one(act("Read", {}, { end_time: "2026-01-01T00:00:00Z" })).status,
    ).toBe("done");
    expect(one(act("Read", {})).status).toBe("unknown");
  });

  it("folds a skill's instructions onto its call and hides the step that carried them", () => {
    const skill = act(
      "Skill",
      { skill: "review" },
      { output: out("Launching skill") },
    );
    const tree = toTree(
      doc([
        agent([skill]),
        {
          source: "user",
          content: [
            {
              type: "text",
              text: "Base directory for this skill: /x\n\n# Review\nRead it.",
            },
          ],
        },
      ]),
    );
    const call = callsOf(tree)[0]!;
    expect(toHtml(call.instructions!)).toContain("<h1>Review</h1>");
    expect(stepsOf(tree)[1]!.hiddenBy).toBe(call.id);
  });
});

describe("tasks", () => {
  it("knows a foreground task's result, a running one's progress, and a failure", () => {
    const fg = one(
      act(
        "Task",
        { description: "d", prompt: "go" },
        { output: out("Done it\nagentId: a1\n<usage>x</usage>") },
      ),
    );
    expect(toHtml(fg.task!.result!)).toBe("<p>Done it</p>");
    expect(taskState({ ...fg, task: fg.task! }).state).toBe("done");
    const running = act(
      "Task",
      { description: "d", prompt: "go", run_in_background: true },
      { canonical: { subagent: { trajectory_id: "c" } } },
    );
    const tree = toTree(
      doc(
        [agent([running])],
        [
          {
            type: "trajectory",
            trajectory_id: "c",
            trajectory: {},
            steps: [agent([], { type: "text", text: "halfway" })],
          },
        ],
      ),
    );
    const call = callsOf(tree)[0]!;
    expect(toHtml(call.progress!)).toBe("<p>halfway</p>");
    expect(taskState({ ...call, task: call.task! })).toMatchObject({
      state: "running",
    });
    const failed = one(
      act("Task", { description: "d" }, { output: out("boom"), errored: true }),
    );
    expect(failed.task).toMatchObject({ failure: "boom" });
    expect(taskState({ ...failed, task: failed.task! }).state).toBe("failed");
  });

  it("reads where a task stands from its notifications", () => {
    const base = {
      status: "done" as const,
      start: 1000,
      task: { background: true, output: true },
    };
    expect(
      taskState({ ...base, notices: [{ status: "killed", at: 4000 }] }),
    ).toEqual({ state: "failed", word: "killed", since: 1000, ms: 3000 });
    expect(
      taskState({ ...base, notices: [{ status: "completed", ms: 50 }] }),
    ).toMatchObject({ state: "done", ms: 50 });
    expect(
      taskState({ ...base, notices: [{ summary: "It is still running" }] })
        .state,
    ).toBe("running");
    expect(taskState(base)).toEqual({ state: "background", since: 1000 });
    expect(taskState({ ...base, status: "running" }).state).toBe("running");
    expect(
      taskState({
        ...base,
        end: 1500,
        task: { background: false, output: true },
      }),
    ).toMatchObject({ state: "done", ms: 500 });
  });

  it("turns a notification's usage into its facts, or keeps it as written", () => {
    const notice = (usage: string) =>
      toTree(
        doc([
          {
            source: "system",
            content: [
              {
                type: "text",
                text: `<task-notification><tool-use-id>q</tool-use-id><status>failed</status><summary>S &amp; T &#38; &#x26; &#99999999;</summary><usage>${usage}</usage></task-notification>`,
              },
            ],
          },
        ]),
      );
    const [part] = partsOf(notice("total_tokens: 4100\nduration_ms: 2000"));
    expect(part!.data).toMatchObject({
      part: "notice",
      tokens: 4100,
      ms: 2000,
      failed: true,
      summary: "S & T & & &#99999999;",
    });
    expect(partsOf(notice("about\nan hour"))[0]!.data).toMatchObject({
      usage: "about · an hour",
    });
  });

  it("says when what later steps fold onto a call changes", () => {
    const task = act(
      "Task",
      { description: "d", run_in_background: true },
      { output: out("Async agent launched") },
    );
    const steps: Step[] = [agent([task])];
    const document = doc(steps);
    const before = foldKeyOf(
      task,
      document.trajectories[0]!,
      treeContext(document),
    );
    steps.push({
      source: "system",
      content: [
        {
          type: "text",
          text: `<task-notification><tool-use-id>${task.action_id}</tool-use-id><status>completed</status></task-notification>`,
        },
      ],
    });
    expect(
      foldKeyOf(task, document.trajectories[0]!, treeContext(document)),
    ).not.toBe(before);
  });
});

describe("steps", () => {
  it("keeps each source's parts: prompts, messages, system text, reminders and thoughts", () => {
    const tree = toTree(
      doc([
        { source: "user", content: [{ type: "text", text: "Hi" }] },
        {
          source: "user",
          content: [{ type: "text", text: "From the board" }],
          extensions: {
            "com.assistant-ui.message": {
              via: { label: "Simon · AUI-1", channel: "board" },
            },
          },
        },
        {
          source: "system",
          content: [
            {
              type: "text",
              text: "<local-command>x</local-command> after <system-reminder>Be nice</system-reminder> tail",
            },
          ],
        },
        {
          source: "agent",
          step_id: 7,
          start_time: "2026-01-01T00:00:00Z",
          end_time: "2026-01-01T00:00:02Z",
          metrics: { input_tokens: 10, output_tokens: 2 },
          content: [
            { type: "reasoning", reasoning: { text: "Hmm **so**" } },
            { type: "text", text: "Ok" },
          ],
        },
      ]),
    );
    expect(partsOf(tree).map((p) => p.data.part)).toEqual([
      "prompt",
      "message",
      "system",
      "reminder",
      "system",
      "thought",
      "text",
    ]);
    expect(partsOf(tree)[2]!.data).toMatchObject({ tag: "local-command" });
    expect(stepsOf(tree)[3]).toMatchObject({
      id: "7",
      stepId: 7,
      start: 1767225600000,
      end: 1767225602000,
      tokens: { input: 10, output: 2 },
    });
    expect(tree!.model).toEqual({
      name: "Opus 5.5",
      claude: true,
      effort: "Extra high",
    });
  });

  it("converts one step on its own, from a server's copy", () => {
    const step = agent([], { type: "text", text: "x" });
    const document = doc([step]);
    const node = stepToTree(
      { ...step },
      0,
      document.trajectories[0]!,
      treeContext(document),
      step,
    );
    expect(node.id).toBe("#0");
  });

  it("totals a document's cost", () => {
    const tree = toTree(
      doc([
        {
          source: "agent",
          start_time: "2026-01-01T00:00:00Z",
          end_time: "2026-01-01T00:03:00Z",
          metrics: { input_tokens: 1200, output_tokens: 30, cost_usd: 0.004 },
          content: [{ type: "text", text: "x" }],
        },
      ]),
    );
    expect(totalsLine(tree!.totals)).toEqual([
      "Worked for 3m 00s",
      "1 step",
      "1.2k in · 30 out",
      "<$0.01",
    ]);
    expect(totalsLine(undefined)).toEqual([]);
    expect(toTree({ ...doc([]), trajectories: [] })).toBeUndefined();
  });
});

const languageClass = (code: { properties: Record<string, unknown> }) =>
  (code.properties["className"] as string[])[0];

describe("shell", () => {
  it("lays out a recorded run: statements, what never ran, heredoc overwrites and redirects", async () => {
    const command =
      "cd /repo &&\n  cat > notes.md <<'EOF'\nnew\nEOF\nfalse && echo $X";
    const call = one(
      act(
        "Bash",
        { command, description: "Write notes" },
        {
          output: out("out"),
          extensions: {
            [BAKEOFF]: {
              commands: [
                { text: "cd /repo", exit_code: 0, start_time: "x" },
                {
                  text: "cat > notes.md <<'EOF'",
                  exit_code: 0,
                  start_time: "x",
                  redirects: [
                    {
                      path: "notes.md",
                      mode: "write",
                      fd: "stdout",
                      bytes: 4,
                      before: "old\n",
                    },
                  ],
                },
                {
                  text: "false",
                  start_time: "x",
                  stdout: "",
                  stderr: "nope",
                  discarded: { stderr: "x" },
                },
              ],
            },
          },
        },
      ),
    );
    const shell = call.shell!;
    expect(shell.statements!.map((s) => s.state)).toEqual([
      "done",
      "done",
      "unknown",
      "skipped",
    ]);
    expect(shell.statements![2]!.noExit).toBe(true);
    expect(shell.skipped).toEqual([5]);
    const overwrite = shell.pieces.find((p) => p.kinds);
    expect(overwrite!.kinds).toBe("-+");
    const terminals = result(call, "terminal").terminals;
    expect(terminals[0]!.command).toBeDefined();
    expect(terminals[2]).toMatchObject({
      redirects: [{ path: "notes.md", bytes: 4 }],
    });
    expect(terminals[4]).toEqual({
      command: {
        type: "element",
        tagName: "code",
        properties: { className: ["language-bash"] },
        children: [{ type: "text", value: "" }],
      },
    });
    await highlight(call);
    expect(textOf(overwrite!.code)).toBe("old\nnew");
  });

  it.each(["Bash", "PowerShell"])(
    "knows %s by its name when a document has no canonical action",
    (name) => {
      const command = "npm test";
      const [call] = toTree(doc([agent([act(name, { command })])]))!
        .children[0]!.children as CallNode[];
      expect(call).toMatchObject({ kind: "shell", shell: { command } });
    },
  );

  it("dims reads, draws a heredoc's body in its file's language and an inline script in its own", async () => {
    const call = one(
      act("Bash", {
        command:
          "for f in *.md; do\n  cat \"$f\"\ndone\npython3 - <<'PY'\nprint(1)\nPY\nnode -e '\nconsole.log(1)\n' | head",
      }),
    );
    const shell = call.shell!;
    expect(shell.quiet.length).toBeGreaterThan(0);
    const languages = shell.pieces.map((p) => languageClass(p.code));
    expect(languages).toContain("language-python");
    expect(languages).toContain("language-javascript");
    await highlight(call);
    const closing = shell.pieces.find((p) => textOf(p.code).startsWith("'"));
    expect(closing).toBeDefined();
    const muted = tokenRuns(closing!.muted, 2).map(([s, e]) =>
      textOf(closing!.code).slice(s, e).trim(),
    );
    expect(muted).toEqual(["' |"]);
  });
});

describe("highlight", () => {
  it("colors an inline script in its language, its quotes plain and muted", async () => {
    const call = one(
      act("Bash", {
        command:
          "python3 -c 'print(1)' 2>&1 | head\nnode -e 'a()\nb()\nc()' \"$X\" | tail",
      }),
    );
    await highlight(call);
    const pieces = call.shell!.pieces;
    const first = pieces[0]!;
    const text = textOf(first.code);
    const runs = tokenRuns(first.code.data?.tokens).map(([s, e]) =>
      text.slice(s, e),
    );
    expect(runs).toContain("print");
    const muted = tokenRuns(first.muted, 2).map(([s, e]) =>
      text.slice(s, e).trim(),
    );
    expect(muted).toEqual(["'", "' 2>&1 |", "'"]);
    const closing = pieces.find((p) => textOf(p.code).startsWith("c()'"))!;
    const variable = tokenRuns(closing.code.data?.tokens).find(
      ([s, e]) => textOf(closing.code).slice(s, e) === "$X",
    );
    expect(variable).toBeDefined();
  });

  it("colors prose code, embedded languages, and leaves unknown languages plain", async () => {
    const tree = toTree(
      doc([
        agent([], {
          type: "text",
          text: "```md\n# T\n\n```js\nlet a\n```\n```\n\n```nonsense\nx\n```",
        }),
      ]),
    );
    await highlight(tree);
    const codes: { data?: { tokens?: number[] } }[] = [];
    JSON.stringify(tree, (_key, value) => {
      if (value?.tagName === "code") codes.push(value);
      return value;
    });
    expect(codes[0]!.data?.tokens?.length).toBeGreaterThan(0);
    expect(codes.at(-1)!.data?.tokens).toBeUndefined();
    expect(await highlight({})).toEqual({});
  });
});

describe("markdown", () => {
  it("resolves references, and keeps raw HTML, pictures and unsafe links as their text", () => {
    const tree = toTree(
      doc([
        agent([], {
          type: "text",
          text: '[a][r] ![i][img] [b][none] <b>x</b>\n\n[r]: https://x.dev "T"\n[img]: javascript:x\n```\nplain\n```',
        }),
      ]),
    );
    expect(toHtml(partsOf(tree)[0]!)).toBe(
      '<p><a href="https://x.dev/">a</a> i [b][none] &#x3C;b>x&#x3C;/b></p><pre><code class="language-text">plain</code></pre>',
    );
  });
});

it("reads a notice folded onto its call, and its key, as the context says", () => {
  const task = act("Task", { description: "Dig", prompt: "go" });
  const note = (words: string): Step => ({
    source: "system",
    content: [
      {
        type: "text",
        text: `<task-notification><tool-use-id>${task.action_id}</tool-use-id><status>completed</status><result>${words}</result></task-notification>`,
      },
    ],
  });
  const document = doc([agent([task]), note("**Done**")]);
  const entry = document.trajectories[0]!;
  const context = { ...treeContext(document), read: writtenOf };
  const step = stepToTree(entry.steps[0]!, 0, entry, context);
  const [call] = step.children as [CallNode];
  expect(textOf(call.notices![0]!.result!)).toBe("**Done**");
  expect(foldKeyOf(task, entry, context)).not.toBe(
    foldKeyOf(task, entry, treeContext(document)),
  );
  const other = doc([agent([task]), note("Other")]);
  expect(foldKeyOf(task, entry, treeContext(document))).not.toBe(
    foldKeyOf(task, other.trajectories[0]!, treeContext(other)),
  );
});

it.each(["constructor", "__proto__", "toString"])(
  "reads the name %j as any other a tool or a file can have",
  async (name) => {
    const one = act(name, { command: "ls" });
    const file = act("Read", { file_path: `a.${name}` }, { output: out("x") });
    const tree = await highlight(
      toTree(
        doc([
          agent([one, file], {
            type: "text",
            text: `\`\`\`${name}\nx\n\`\`\``,
          }),
        ]),
      ),
    );
    expect(callsOf(tree).map(({ kind }) => kind)).toEqual(["other", "read"]);
    expect(JSON.stringify(tree)).not.toContain("language-function");
  },
);

describe("toHast", () => {
  it("draws every part, call and result as plain HTML", async () => {
    const task = act(
      "Task",
      { description: "Dig", prompt: "go" },
      { output: out("found"), canonical: { subagent: { trajectory_id: "c" } } },
    );
    const tree = toTree(
      doc(
        [
          { source: "user", content: [{ type: "text", text: "Hi" }] },
          {
            source: "user",
            content: [{ type: "text", text: "Via" }],
            extensions: { "com.assistant-ui.message": { via: { label: "L" } } },
          },
          {
            source: "system",
            content: [
              {
                type: "text",
                text: "one\ntwo <system-reminder>r</system-reminder> plain",
              },
            ],
          },
          {
            source: "system",
            content: [
              {
                type: "text",
                text: "<task-notification><tool-use-id>zz</tool-use-id><result>R</result></task-notification>",
              },
            ],
          },
          agent(
            [
              task,
              act("Edit", {
                file_path: "a.ts",
                old_string: "a",
                new_string: "b",
              }),
              act("TodoWrite", {
                todos: [
                  { content: "t", status: "completed" },
                  { content: "u" },
                ],
              }),
              act("SendMessage", { to: "w", message: "m" }),
              act("SendMessage", { to: "w", message: { j: 1 } }),
              act("ToolSearch", { query: "q" }, { output: [{ text: "said" }] }),
              act("Skill", { skill: "s" }, { output: out("ran") }),
              act("Skill", { skill: "t" }),
              act(
                "Frobnicate",
                {},
                { output: out("o"), error: { message: "e" } },
              ),
              act(
                "Bash",
                { command: "ls" },
                {
                  output: out("a"),
                  error: { message: "warn" },
                  canonical: { shell_command: { command: "ls", exit_code: 2 } },
                },
              ),
            ],
            { type: "reasoning", reasoning: { text: "think" } },
          ),
        ],
        [
          {
            type: "trajectory",
            trajectory_id: "c",
            trajectory: {},
            steps: [agent([], { type: "text", text: "inside" })],
          },
        ],
      ),
    )!;
    const html = toHtml(toHast(tree));
    for (const text of [
      "<header>Opus 5.5 · Extra high</header>",
      '<li class="prompt"><p>Hi</p></li>',
      '<li class="message"><p>L</p><p>Via</p></li>',
      "<details><summary>one</summary><pre>two</pre></details>",
      "<details><summary>System reminder</summary><pre>r</pre></details>",
      '<li class="notice"><p>Task finished</p><p>R</p></li>',
      "<details><summary>Thinking</summary><p>think</p></details>",
      "<summary>Task Dig</summary>",
      "<p>inside</p>",
      '<code class="language-diff">-a\n+b</code>',
      "☑ t",
      "☐ u",
      "<p>No result recorded</p>",
      "<p>said</p>",
      "<p>ran</p>",
      "<p>e</p>",
      "<p>exit 2</p>",
    ])
      expect(html).toContain(text);
  });
});

describe("text cut to a length", () => {
  it("uses the message when a parsed agent name is null", () => {
    const spawn = act(
      "spawn_agent",
      { message: "Find files" },
      {
        canonical: JSON.parse(
          '{"subagent":{"trajectory_id":"w","agent_name":null}}',
        ),
        output: out('{"agent_id":"w"}'),
      },
    );
    expect(treeContext(doc([agent([spawn])])).agents.get("w")).toBe(
      "Find files",
    );
  });

  it.each([
    ["😀", ""],
    ["\ud83dx", "\ud83d"],
  ])("shortens a message at %j only for a complete pair", (suffix, kept) => {
    const spawn = act(
      "spawn_agent",
      { message: `${"a".repeat(59)}${suffix} and more\nsecond line` },
      { output: out('{"agent_id":"w"}') },
    );
    const { agents } = treeContext(doc([agent([spawn])]));
    expect(agents.get("w")).toBe("a".repeat(59) + kept);
  });
});
