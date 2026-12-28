// @vitest-environment node
import { describe, expect, it } from "vitest";
import { toTree } from "../tree/convert.ts";
import { codex, codexFold } from "./codex.ts";

const THREAD = "0199a1b2-c3d4-4e5f-8a9b-0c1d2e3f4a5b";
const PATH = `sessions/2026/12/18/rollout-2026-12-18T10-00-00-${THREAD}.jsonl`;

const at = (s: number) => `2026-12-18T10:00:${String(s).padStart(2, "0")}Z`;
const row = (s: number, type: string, payload: unknown) =>
  JSON.stringify({ timestamp: at(s), type, payload });
const item = (s: number, payload: unknown) => row(s, "response_item", payload);
const event = (s: number, payload: unknown) => row(s, "event_msg", payload);

const rollout = [
  row(0, "session_meta", {
    id: THREAD,
    cwd: "/repo",
    cli_version: "0.80.0",
    git: { branch: "main" },
  }),
  row(0, "turn_context", { model: "gpt-6", effort: "high", cwd: "/repo" }),
  item(1, {
    type: "message",
    role: "user",
    content: [
      {
        type: "input_text",
        text: "<environment_context>cwd</environment_context>",
      },
    ],
  }),
  item(2, {
    type: "message",
    role: "user",
    content: [
      { type: "input_text", text: "List the files" },
      { type: "input_image", image_url: "data:image/jpeg;base64,AAAA" },
      { type: "other", value: 1 },
    ],
  }),
  item(3, { type: "reasoning", summary: [{ text: "Look around" }, "first"] }),
  item(3, {
    type: "function_call",
    name: "shell",
    call_id: "c1",
    arguments: JSON.stringify({
      command: ["bash", "-lc", "ls -la"],
      workdir: "/repo",
      timeout_ms: 5000,
    }),
  }),
  event(4, {
    type: "token_count",
    info: {
      last_token_usage: {
        input_tokens: 1000,
        output_tokens: 50,
        cached_input_tokens: 800,
        reasoning_output_tokens: 20,
      },
    },
  }),
  item(5, {
    type: "function_call_output",
    call_id: "c1",
    output: JSON.stringify({ output: "a\nb", metadata: { exit_code: 2 } }),
  }),
  item(6, {
    type: "custom_tool_call",
    call_id: "c2",
    name: "apply_patch",
    input: "*** Begin Patch",
  }),
  item(7, { type: "custom_tool_call_output", call_id: "c2", output: "Done!" }),
  item(8, {
    type: "local_shell_call",
    call_id: "c3",
    action: { command: ["git", "status"] },
  }),
  item(9, {
    type: "local_shell_call_output",
    call_id: "c3",
    output: [{ type: "output_text", text: "clean" }],
  }),
  item(10, {
    type: "web_search_call",
    id: "ws1",
    status: "completed",
    action: { type: "search", query: "vitest coverage" },
  }),
  item(10, {
    type: "function_call",
    name: "tool_x",
    call_id: "c4",
    arguments: "not json",
  }),
  item(11, {
    type: "function_call_output",
    call_id: "c4",
    output: { odd: true },
  }),
  item(11, { type: "function_call_output", call_id: "unknown", output: "x" }),
  item(12, {
    type: "message",
    role: "assistant",
    content: [{ type: "output_text", text: "Two files." }],
  }),
  event(13, { type: "task_complete" }),
  row(14, "compacted", { message: "Summary so far" }),
  event(15, { type: "error", message: "stream disconnected" }),
  item(16, { type: "message", role: "developer", content: "Be brief." }),
  "not json",
  "",
].join("\n");

describe("codex", () => {
  it("reads a rollout's steps, calls, outputs and metrics", () => {
    const doc = codex.convert(new Map([[PATH, rollout]]));
    const [t] = doc.trajectories;
    const steps = t!.steps;

    expect(doc.meta.extensions).toEqual({
      "com.assistant-ui.tracelake": { converter: "codex@1" },
    });
    expect(t!.trajectory.agent).toEqual({
      name: "codex",
      version: "0.80.0",
      model: { name: "gpt-6", provider: "openai", reasoning_effort: "high" },
    });
    expect(t!.trajectory.environments).toEqual([
      { cwd: "/repo", vcs: { system: "git", branch: "main" } },
    ]);
    expect(steps.map((s) => s.source)).toEqual([
      "system",
      "user",
      "agent",
      "agent",
      "agent",
      "agent",
      "agent",
      "system",
      "system",
      "system",
    ]);
    expect(steps[1]!.content).toEqual([
      { type: "text", text: "List the files" },
      {
        type: "image",
        source: {
          media_type: "image/jpeg",
          uri: "data:image/jpeg;base64,AAAA",
        },
      },
      { type: "data", data: { type: "other", value: 1 } },
    ]);

    const first = steps[2]!;
    expect(first.content![0]).toEqual({
      type: "reasoning",
      reasoning: { text: "Look around\nfirst", summarized: true },
    });
    expect(first.metrics).toEqual({
      input_tokens: 1000,
      output_tokens: 50,
      cache_read_tokens: 800,
      reasoning_tokens: 20,
    });
    const shell = first.actions![0]!;
    expect(shell.canonical).toEqual({
      type: "shell_command",
      shell_command: { command: "ls -la", cwd: "/repo", timeout_sec: 5 },
    });
    expect(shell.output).toEqual([{ type: "text", text: "a\nb" }]);
    expect(shell.error).toEqual({ message: "exit code 2" });

    const actions = steps.flatMap((s) => s.actions ?? []);
    expect(actions.map((a) => [a.name, a.arguments])).toEqual([
      [
        "shell",
        {
          command: ["bash", "-lc", "ls -la"],
          workdir: "/repo",
          timeout_ms: 5000,
        },
      ],
      ["apply_patch", { input: "*** Begin Patch" }],
      ["local_shell", { command: ["git", "status"] }],
      ["web_search", { type: "search", query: "vitest coverage" }],
      ["tool_x", { input: "not json" }],
    ]);
    expect(actions[2]!.canonical?.shell_command?.command).toBe("git status");
    expect(actions[2]!.output).toEqual([{ type: "text", text: "clean" }]);
    expect(actions[3]!.canonical).toEqual({
      type: "search",
      search: { query: "vitest coverage", source: "web" },
    });
    expect(actions[4]!.output).toEqual([
      { type: "text", text: '{"odd":true}' },
    ]);

    const reply = steps[6]!;
    expect(reply.content).toEqual([{ type: "text", text: "Two files." }]);
    expect(steps[5]!.content).toEqual([
      { type: "action", action_id: "ws1" },
      { type: "action", action_id: "c4" },
    ]);
    expect(reply.stop_reason).toBe("completed");
    expect(steps[7]!.compaction).toEqual({
      boundary: "replace",
      summary: "Summary so far",
    });
    expect(steps[8]!.error).toEqual({ message: "stream disconnected" });
    expect(t!.trajectory.status).toBe("completed");
  });

  it("knows a rollout by its path, dated or archived", () => {
    expect(codex.roleOf(PATH)).toEqual({
      session: THREAD,
      role: "main",
      log: true,
    });
    expect(
      codex.roleOf(`archived_sessions/rollout-x-${THREAD}.jsonl`)?.session,
    ).toBe(THREAD);
    expect(
      codex.roleOf(`sessions/2026/12/rollout-x-${THREAD}.jsonl`),
    ).toBeUndefined();
    expect(
      codex.roleOf(`sessions/../12/18/rollout-x-${THREAD}.jsonl`),
    ).toBeUndefined();
    expect(codex.convert(new Map([["notes.txt", ""]])).trajectories).toEqual(
      [],
    );
  });

  it.each([
    {
      form: "a finished exec_command",
      name: "exec_command",
      output:
        "Chunk ID: 1a2b3c\nWall time: 0.0512 seconds\nProcess exited with code 2\nOriginal token count: 7\nOutput:\nExit code: 0\n",
      text: "Exit code: 0\n",
      status: "failed",
    },
    {
      form: "an exec_command that succeeded silently",
      name: "exec_command",
      output:
        "Wall time: 0.0512 seconds\nProcess exited with code 0\nOutput:\n",
      text: "",
      status: "done",
    },
    {
      form: "a running exec_command",
      name: "exec_command",
      output:
        "Wall time: 10.0021 seconds\nProcess running with session ID 41\nOutput:\nready",
      text: "Wall time: 10.0021 seconds\nProcess running with session ID 41\nOutput:\nready",
      status: "done",
    },
    {
      form: "a patch that failed in exec_command",
      name: "exec_command",
      output: "Exit code: 1\nWall time: 0 seconds\nOutput:\nno such file",
      text: "no such file",
      status: "failed",
    },
    {
      form: "a write_stdin its process finished in",
      name: "write_stdin",
      output:
        "Wall time: 5.0001 seconds\nProcess exited with code 1\nOutput:\n1 failed",
      text: "1 failed",
      status: "failed",
    },
    {
      form: "an apply_patch",
      type: "custom_tool_call",
      name: "apply_patch",
      output: "Exit code: 1\nWall time: 0.1 seconds\nOutput:\nno such file",
      text: "no such file",
      status: "failed",
    },
    {
      form: "a shell_command",
      name: "shell_command",
      output:
        "Exit code: -1\nWall time: 0.1 seconds\nTotal output lines: 900\nOutput:\nfirst\nlast",
      text: "first\nlast",
      status: "failed",
    },
    {
      form: "another tool that returns a command's result",
      name: "read_log",
      output: "Exit code: 2\nWall time: 0.1 seconds\nOutput:\nboom",
      text: "Exit code: 2\nWall time: 0.1 seconds\nOutput:\nboom",
      status: "done",
    },
  ])(
    "reads the text result of $form",
    ({ type = "function_call", name, output, text, status }) => {
      const doc = codex.convert(
        new Map([
          [
            PATH,
            [
              item(1, { type, name, call_id: "c", arguments: "{}" }),
              item(2, { type: `${type}_output`, call_id: "c", output }),
            ].join("\n"),
          ],
        ]),
      );

      expect(doc.trajectories[0]!.steps[0]!.actions![0]!.output).toEqual([
        { type: "text", text },
      ]);
      expect(toTree(doc)).toMatchObject({
        children: [{ children: [{ type: "call", status }] }],
      });
    },
  );

  it("marks a turn that was stopped as cancelled, and reports what changed", () => {
    const fold = codexFold({ path: PATH, session: THREAD });
    fold.line(event(0, { type: "turn_aborted" }), 1);
    fold.line(
      item(1, { type: "message", role: "assistant", content: "On it" }),
      2,
    );
    fold.line(item(1, { type: "reasoning" }), 3);
    fold.line(event(2, { type: "token_count", info: {} }), 4);
    fold.line(event(2, { type: "turn_aborted" }), 5);
    fold.line(
      item(3, { type: "function_call", name: "shell", arguments: "{}" }),
      6,
    );
    fold.line(
      item(3, {
        type: "function_call",
        name: "shell",
        call_id: "c",
        arguments: '"ls"',
      }),
      7,
    );
    fold.line(
      item(3, {
        type: "function_call",
        name: "shell",
        call_id: "d",
        arguments: JSON.stringify({ command: [] }),
      }),
      8,
    );
    fold.line(
      item(3, { type: "function_call_output", call_id: "c", output: "plain" }),
      9,
    );
    fold.line("[1]", 10);
    fold.toolResult("x", "y");

    const { changed, removed } = fold.takeChanges();
    expect(removed).toBe(false);
    expect(changed.size).toBe(2);
    expect(fold.takeChanges().changed.size).toBe(0);
    expect(fold.steps[0]!.content).toEqual([{ type: "text", text: "On it" }]);
    expect(fold.steps[0]!.stop_reason).toBe("cancelled");
    expect(fold.steps[1]!.actions![0]!.arguments).toEqual({ value: "ls" });
    expect(fold.steps[1]!.actions![0]!.output).toEqual([
      { type: "text", text: "plain" },
    ]);
    expect(fold.steps[1]!.actions![1]!.canonical).toBeUndefined();
    expect(fold.title).toBeUndefined();
    expect(fold.cost).toBeUndefined();
  });
});
