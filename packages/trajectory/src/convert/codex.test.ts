// @vitest-environment node
import { describe, expect, it } from "vitest";
import { toTree } from "../tree/convert.ts";
import type { CallNode } from "../tree/nodes.ts";
import { codex, codexFold } from "./codex.ts";
import { foldText } from "./shared.ts";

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

describe("codex token counts", () => {
  const says = (role: string, text: string) =>
    item(1, { type: "message", role, content: [{ type: "text", text }] });
  const call = (call_id: string) =>
    item(1, { type: "function_call", name: "shell", call_id, arguments: "{}" });
  const output = (call_id: string) =>
    item(1, { type: "function_call_output", call_id, output: "done" });
  const count = (input_tokens: number, output_tokens: number, s = 1) =>
    event(s, {
      type: "token_count",
      info: { last_token_usage: { input_tokens, output_tokens } },
    });
  const read = (lines: string[]) =>
    codex.convert(new Map([[PATH, lines.join("\n")]])).trajectories[0]!;

  it.each([
    ["before its tool's output", [call("a"), count(100, 10), output("a")]],
    ["after its tool's output", [call("a"), output("a"), count(100, 10)]],
    [
      "after the outputs of several tools",
      [call("a"), call("b"), output("b"), output("a"), count(100, 10)],
    ],
    [
      "after what the user wrote meanwhile",
      [call("a"), says("user", "Also"), output("a"), count(100, 10)],
    ],
  ])("counts an answer's tokens %s, once", (_, answer) => {
    const lines = [...answer, count(100, 10), says("assistant", "Done")];
    const { steps, trajectory } = read([...lines, count(200, 5)]);
    const agent = steps.filter(({ source }) => source === "agent");
    expect(agent.map(({ metrics }) => metrics)).toEqual([
      { input_tokens: 100, output_tokens: 10 },
      { input_tokens: 200, output_tokens: 5 },
    ]);
    expect(trajectory.final_metrics).toMatchObject({
      total_input_tokens: 300,
      total_output_tokens: 15,
    });
  });

  it.each([
    ["a stopped turn", event(1, { type: "turn_aborted" })],
    ["a rollback", event(1, { type: "thread_rolled_back", num_turns: 1 })],
    ["a compaction", row(1, "compacted", { message: "So far" })],
    ["an error", event(1, { type: "error", message: "offline" })],
    ["the next turn's start", event(1, { type: "task_started" })],
  ])("doesn't give an answer the tokens counted after %s", (_, end) => {
    const { steps } = read([call("a"), output("a"), end, count(9, 9)]);
    expect(steps[0]).not.toHaveProperty("metrics");
  });

  it("reports an answer counted late as changed, and leaves its end where it was", () => {
    const fold = codexFold({ path: PATH, session: THREAD });
    [call("a"), output("a")].forEach((text, i) => fold.line(text, i + 1));
    fold.takeChanges();
    fold.line(count(100, 10, 30), 3);
    expect([...fold.takeChanges().changed]).toEqual([fold.steps[0]]);
    expect(fold.steps[0]).toMatchObject({
      end_time: at(1),
      metrics: { output_tokens: 10 },
    });
  });
});

describe("codex scripts (exec)", () => {
  const ms = (s: number) => Date.parse(at(s));
  const exec = (s: number, call_id: string) =>
    item(s, {
      type: "custom_tool_call",
      call_id,
      name: "exec",
      input: "text(await tools.exec_command({cmd}))",
    });
  const said = (s: number, call_id: string, head: string, text = "") =>
    item(s, {
      type: "custom_tool_call_output",
      call_id,
      output: [
        { type: "input_text", text: `${head}\nWall time 1 seconds\nOutput:\n` },
        { type: "input_text", text },
      ],
    });
  /** Something a script ran, from one second to another. */
  const ran = (from: number, to: number, it: object) =>
    event(to, {
      type: "item_completed",
      item: it,
      started_at_ms: ms(from),
      completed_at_ms: ms(to),
    });
  const command = (id: string, script: string, exit_code = 0) => ({
    type: "CommandExecution",
    id,
    command: ["/bin/bash", "-lc", script],
    cwd: "file:///repo",
    status: exit_code ? "failed" : "completed",
    aggregated_output: `ran ${script}`,
    exit_code,
  });
  const convert = (...lines: string[]) =>
    codex.convert(
      new Map([
        [PATH, [row(0, "session_meta", { cwd: "/repo" }), ...lines].join("\n")],
      ]),
    );
  const callsOf = (...lines: string[]) =>
    toTree(convert(...lines))!.children.flatMap((step) =>
      step.children.filter((node): node is CallNode => node.type === "call"),
    );

  it("shows a script's command as the exec_command it is, with its failure and duration", () => {
    const [call, ...rest] = callsOf(
      exec(1, "c1"),
      ran(2, 5, command("exec-1", "npm test", 1)),
      said(6, "c1", "Script completed", "ran npm test\n"),
    );

    expect(rest).toEqual([]);
    expect(call).toMatchObject({
      id: "c1",
      tool: "exec_command",
      kind: "shell",
      status: "failed",
      error: "exit code 1",
      start: ms(2),
      end: ms(5),
      shell: { command: "npm test" },
      children: [
        {
          terminals: [{ stdout: { children: [{ value: "ran npm test" }] } }],
        },
      ],
    });
  });

  it("shows each thing a script ran as a call of its own", () => {
    const calls = callsOf(
      exec(1, "c1"),
      ran(1, 2, command("exec-1", "ls")),
      ran(2, 3, {
        type: "McpToolCall",
        id: "exec-2",
        server: "docs",
        tool: "find_page",
        arguments: { query: "tax" },
        status: "failed",
        error: { message: "no such index" },
      }),
      ran(3, 3, {
        type: "ImageView",
        id: "exec-3",
        path: "file:///repo/a%20b.png",
      }),
      ran(3, 4, {
        type: "Extension",
        kind: "web.search",
        id: "exec-4",
        query: "vat rates",
        action: { type: "search" },
      }),
      said(5, "c1", "Script completed"),
    );

    expect(
      calls.map(({ id, tool, status, label }) => [
        id,
        tool,
        status,
        label.verb,
        label.subject,
      ]),
    ).toEqual([
      ["c1", "exec_command", "done", expect.anything(), undefined],
      ["exec-2", "mcp__docs__find_page", "failed", "docs · find_page", "tax"],
      ["exec-3", "view_image", "done", "View", "a b.png"],
      ["exec-4", "web_search", "done", "Search", "“vat rates”"],
    ]);
    expect(calls[1]!.error).toBe("no such index");
  });

  it("shows a script's file changes as a patch, and a refused one as failed", () => {
    const changes = {
      "/repo/total.ts": {
        type: "update",
        unified_diff: "@@ -1 +1 @@\n-a - b\n+a + b\n",
        move_path: "/repo/sum.ts",
      },
      "/repo/new.ts": { type: "add", content: "one\ntwo\n" },
      "/repo/empty.ts": { type: "add", content: "" },
      "/repo/old.ts": { type: "delete", content: "gone\n" },
    };
    const patch = (id: string, extra: object) => ({
      type: "FileChange",
      id,
      changes,
      ...extra,
    });
    const lines = [
      exec(1, "c1"),
      ran(1, 2, patch("exec-1", { status: "completed", stdout: "Success" })),
      ran(2, 3, patch("exec-2", { status: "failed", stderr: "No match\n" })),
      said(4, "c1", "Script completed"),
    ];

    expect(
      convert(...lines).trajectories[0]!.steps[0]!.actions![0]!.arguments,
    ).toEqual({
      input: [
        "*** Begin Patch",
        "*** Update File: /repo/total.ts",
        "*** Move to: /repo/sum.ts",
        "@@ -1 +1 @@",
        "-a - b",
        "+a + b",
        "*** Add File: /repo/new.ts",
        "+one",
        "+two",
        "*** Add File: /repo/empty.ts",
        "*** Delete File: /repo/old.ts",
        "*** End Patch",
      ].join("\n"),
    });
    const [done, failed] = callsOf(...lines);
    expect(done).toMatchObject({
      tool: "apply_patch",
      status: "done",
      label: { meta: [{ added: 3, deleted: 1 }] },
    });
    expect(done!.diff!.hunks.map((hunk) => hunk.kinds)).toEqual(["-+", "++"]);
    expect(failed).toMatchObject({ status: "failed", error: "No match" });
    expect(failed!.diff).toBeUndefined();
  });

  it.each([
    [["powershell.exe", "-Command", "Get-Date"], "Get-Date"],
    [
      [
        "C:\\Program Files\\PowerShell\\7\\pwsh.exe",
        "-NoProfile",
        "-Command",
        "ls",
      ],
      "ls",
    ],
    [["C:\\Windows\\system32\\cmd.exe", "/c", "dir"], "dir"],
    [["node", "-Command", "x"], "node -Command x"],
    [["pwsh", "-ExecutionPolicy", "Bypass", "-command", "clean"], "clean"],
    [
      ["pwsh", "-File", "build.ps1", "-c", "Release"],
      "pwsh -File build.ps1 -c Release",
    ],
    [
      [
        "C:\\PS\\PowerShell.EXE",
        "-ep",
        "Bypass",
        "-f",
        "b.ps1",
        "-Command",
        "x",
      ],
      "C:\\PS\\PowerShell.EXE -ep Bypass -f b.ps1 -Command x",
    ],
    [
      ["powershell.exe", "-NoProfile", "dotnet", "build", "-c", "Release"],
      "powershell.exe -NoProfile dotnet build -c Release",
    ],
    [
      ["pwsh", "-Command", "./build.ps1", "-c", "Release"],
      "pwsh -Command ./build.ps1 -c Release",
    ],
    [["pwsh", "/NoLogo", "-exec", "Bypass", "-c", "Get-Date"], "Get-Date"],
    [
      ["pwsh", "-wd", "/work", "build.ps1", "-c", "Release"],
      "pwsh -wd /work build.ps1 -c Release",
    ],
    [["pwsh", "-EncodedCommand", "bHM="], "pwsh -EncodedCommand bHM="],
    [["pwsh", "-l", "-CustomPipeName", "p", "-c", "Get-Date"], "Get-Date"],
    [
      ["pwsh", "-int", "build.ps1", "-c", "Release"],
      "pwsh -int build.ps1 -c Release",
    ],
    [["pwsh", "-NoProfileLoadTime", "-c", "Get-Date"], "Get-Date"],
    [["pwsh", "-ep", "-c", "Release"], "pwsh -ep -c Release"],
    [["cmd.exe", "/d", "/v:on", "/c", "dir"], "dir"],
    [["cmd", "/d/s", "/v", "/c", "dir"], "dir"],
    [["cmd.exe", "/c", "cl", "/c", "main.c"], "cmd.exe /c cl /c main.c"],
  ])("reads the Windows command %j", (words, script) => {
    const doc = convert(
      exec(1, "c1"),
      ran(1, 2, {
        ...command("exec-1", ""),
        command: words,
        cwd: "file:///C:/shop",
      }),
      said(3, "c1", "Script completed"),
    );
    expect(
      doc.trajectories[0]!.steps[0]!.actions![0]!.canonical!.shell_command,
    ).toEqual({ command: script, cwd: "C:\\shop" });
  });

  it("puts what ends late in the script that started it", () => {
    const lines = [
      exec(1, "c1"),
      said(3, "c1", "Script completed"),
      exec(5, "c2"),
      // Started by c1, which returned while it ran.
      ran(2, 6, command("exec-1", "npm run dev")),
      said(7, "c2", "Script running with cell ID 4", ""),
      item(8, {
        type: "function_call",
        name: "wait",
        call_id: "w1",
        arguments: JSON.stringify({ cell_id: "4" }),
      }),
      ran(9, 10, command("exec-2", "npm test")),
      item(11, {
        type: "function_call_output",
        call_id: "w1",
        output: "Script completed\nWall time 2 seconds\nOutput:\n",
      }),
      ran(9, 12, command("exec-3", "npm run lint")),
      exec(13, "c3"),
      said(14, "c3", "Script completed"),
    ];

    expect(
      callsOf(...lines).map(({ id, tool, shell }) => [
        id,
        tool,
        shell?.command,
      ]),
    ).toEqual([
      ["c1", "exec_command", "npm run dev"],
      ["c2", "exec_command", "npm test"],
      ["exec-3", "exec_command", "npm run lint"],
      ["w1", "wait", undefined],
      ["c3", "exec", undefined],
    ]);
  });

  it("puts an item with no start time in the script still running, and leaves out one with none", () => {
    const untimed = (s: number, id: string, script: string) =>
      event(s, { type: "item_completed", item: command(id, script) });
    const calls = callsOf(
      untimed(0, "exec-0", "before"),
      exec(1, "c1"),
      untimed(2, "exec-1", "npm test"),
      said(3, "c1", "Script completed"),
      untimed(4, "exec-2", "after"),
    );
    expect(calls.map(({ shell }) => shell?.command)).toEqual(["npm test"]);
    expect(calls[0]!.end).toBe(ms(2));
  });

  it("leaves out an item that started before the script still running", () => {
    const calls = callsOf(
      exec(2, "c1"),
      ran(1, 3, command("exec-1", "npm run dev")),
    );
    expect(calls.map(({ id, tool }) => [id, tool])).toEqual([["c1", "exec"]]);
  });

  it("keeps a script that returned an image, with the image", () => {
    const doc = convert(
      exec(1, "c1"),
      ran(2, 3, {
        type: "ImageView",
        id: "exec-1",
        path: "file:///repo/a.png",
      }),
      item(4, {
        type: "custom_tool_call_output",
        call_id: "c1",
        output: [
          {
            type: "input_text",
            text: "Script completed\nWall time 1 seconds\nOutput:\n",
          },
          { type: "input_image", image_url: "data:image/png;base64,AAAA" },
        ],
      }),
    );
    const actions = doc.trajectories![0]!.steps.flatMap((s) => s.actions ?? []);
    expect(actions.map((a) => a.name)).toEqual(["view_image", "exec"]);
    expect(actions[1]!.output).toContainEqual({
      type: "image",
      source: { media_type: "image/png", uri: "data:image/png;base64,AAAA" },
    });
  });

  /** A command's result as a script gets it, and prints it. */
  const result = (output: string, exit_code = 0) => ({
    chunk_id: "a1b2c3",
    wall_time_seconds: 0.4,
    exit_code,
    original_token_count: 3,
    output,
  });

  it("doesn't show a script again that printed its commands' whole results", () => {
    const calls = callsOf(
      exec(1, "c1"),
      ran(1, 2, command("exec-1", "ls")),
      said(3, "c1", "Script completed", JSON.stringify(result("ran ls"))),
      exec(4, "c2"),
      ran(4, 5, command("exec-2", "npm test", 1)),
      ran(4, 5, { ...command("exec-3", "true"), aggregated_output: "" }),
      item(6, {
        type: "custom_tool_call_output",
        call_id: "c2",
        output: [
          "Script completed\nWall time 1 seconds\nOutput:\n",
          JSON.stringify(result("ran npm test", 1), null, 2),
          JSON.stringify(result("")),
        ].map((text) => ({ type: "input_text", text })),
      }),
      // Its command is recorded after the script ended.
      exec(7, "c3"),
      said(8, "c3", "Script completed", JSON.stringify(result("ran pwd"))),
      ran(7, 8, command("exec-4", "pwd")),
    );
    expect(calls.map(({ id, tool, status }) => [id, tool, status])).toEqual([
      ["c1", "exec_command", "done"],
      ["c2", "exec_command", "failed"],
      ["exec-3", "exec_command", "done"],
      ["c3", "exec_command", "done"],
    ]);
  });

  it.each([
    ["output none of its commands had", result("ran something else")],
    ["a failure none of its commands had", result("", 1)],
    ["a field of its own", { ...result("ran ls"), note: "looks fine" }],
    ["a command still running", { session_id: 7, output: "ran ls" }],
    ["a list of its own", [result("ran ls")]],
  ])("keeps a script that printed a result with %s", (_, printed) => {
    const calls = callsOf(
      exec(1, "c1"),
      ran(1, 2, command("exec-1", "ls")),
      said(3, "c1", "Script completed", JSON.stringify(printed)),
    );
    expect(calls.map(({ id }) => id)).toEqual(["c1", "c1.script"]);
  });

  it.each([
    [
      "a third, after typing into a terminal",
      [result("ran ls"), result("ran npm test", 1), result("")],
    ],
    ["one's output with the other's failure", [result("ran ls", 1)]],
    ["one's result twice", [result("ran ls"), result("ran ls")]],
    ["no output where one had some", [result("")]],
  ])(
    "keeps a script that printed a result its commands had not: %s",
    (_, printed) => {
      const calls = callsOf(
        exec(1, "c1"),
        ran(1, 2, command("exec-1", "ls")),
        ran(1, 2, command("exec-2", "npm test", 1)),
        item(3, {
          type: "custom_tool_call_output",
          call_id: "c1",
          output: printed.map((one) => ({
            type: "input_text",
            text: JSON.stringify(one),
          })),
        }),
      );
      expect(calls.map(({ id }) => id)).toEqual(["c1", "exec-2", "c1.script"]);
    },
  );

  it.each([
    [
      "part of its command's output",
      { aggregated_output: "ran ls\nran pwd" },
      result("ran ls"),
    ],
    [
      "its command's output with another indent",
      { aggregated_output: "cart:\n  total: 3" },
      result("cart:\ntotal: 3"),
    ],
    [
      "a success, where its command failed without an exit code",
      { status: "failed", exit_code: undefined },
      result("ran ls"),
    ],
  ])("keeps a script that printed %s", (_, fields, printed) => {
    const calls = callsOf(
      exec(1, "c1"),
      ran(1, 2, { ...command("exec-1", "ls"), ...fields }),
      said(3, "c1", "Script completed", JSON.stringify(printed)),
    );
    expect(calls.map(({ id }) => id)).toEqual(["c1", "c1.script"]);
  });

  it("keeps a script that printed a line none of its calls did", () => {
    const calls = callsOf(
      exec(1, "c1"),
      said(2, "c1", "Script completed", "nothing ran"),
      exec(3, "c2"),
      ran(3, 4, command("exec-1", "12 passed")),
      said(5, "c2", "Script completed", "ran 12 passed\n12"),
      // Ends after the script did: the script stays, and stays behind its calls.
      ran(4, 6, command("exec-2", "ls", 1)),
      exec(7, "c3"),
      said(8, "c3", "Script completed", "started"),
      ran(7, 9, command("exec-3", "npm run dev")),
    );
    expect(calls.map(({ id, tool }) => [id, tool])).toEqual([
      ["c1", "exec"],
      ["c2", "exec_command"],
      ["exec-2", "exec_command"],
      ["c2.script", "exec"],
      ["c3", "exec_command"],
      ["c3.script", "exec"],
    ]);
    expect(JSON.stringify(calls[3]!.children)).toContain("12 passed\\n12");
  });

  it("shows an MCP result that is only structured", () => {
    const outputOf = (result: object) =>
      convert(
        exec(1, "c1"),
        ran(1, 2, {
          type: "McpToolCall",
          id: "exec-1",
          server: "db",
          tool: "count",
          status: "completed",
          result,
        }),
      ).trajectories[0]!.steps[0]!.actions![0]!.output;
    const structuredContent = { rows: 3 };

    expect(outputOf({ content: [], structuredContent })).toEqual([
      { type: "text", text: '{"rows":3}' },
    ]);
    const content = [{ type: "text", text: "3 rows" }];
    expect(outputOf({ content, structuredContent })).toEqual(content);
    expect(outputOf({ content: [], structuredContent: null })).toEqual([]);
    const blank = [{ type: "text", text: " \n" }];
    expect(outputOf({ content: blank, structuredContent })).toEqual([
      { type: "text", text: '{"rows":3}' },
    ]);
    expect(outputOf({ content: blank })).toEqual(blank);
    const picture = { type: "image", data: "AAAA", mimeType: "image/png" };
    expect(
      outputOf({ content: [...blank, picture], structuredContent }),
    ).toMatchObject([{ type: "image" }, { type: "text", text: '{"rows":3}' }]);
  });

  it("shows a script that failed as failed, whatever it ran and whenever it did", () => {
    const failed = "Script error:\nTypeError: x is not a function\nat main";
    const calls = callsOf(
      exec(1, "c1"),
      said(2, "c1", "Script failed", failed),
      exec(3, "c2"),
      ran(3, 4, command("exec-1", "grep x", 1)),
      said(5, "c2", "Script failed", failed),
      exec(6, "c3"),
      ran(6, 7, command("exec-2", "ls")),
      said(8, "c3", "Script running with cell ID 4"),
      item(9, {
        type: "function_call",
        name: "wait",
        call_id: "w1",
        arguments: JSON.stringify({ cell_id: "4" }),
      }),
      item(10, {
        type: "function_call_output",
        call_id: "w1",
        output: "Script failed\nWall time 1 seconds\nOutput:\n",
      }),
    );
    expect(
      calls.map(({ id, tool, status, error }) => [id, tool, status, error]),
    ).toEqual([
      ["c1", "exec", "failed", "TypeError: x is not a function"],
      ["c2", "exec_command", "failed", "exit code 1"],
      ["c2.script", "exec", "failed", "TypeError: x is not a function"],
      ["c3", "exec_command", "done", undefined],
      ["c3.script", "exec", "failed", "Script failed"],
      ["w1", "wait", "done", undefined],
    ]);
  });

  it("leaves a script that ended alone when a later wait doesn't find it", () => {
    const wait = (s: number, call_id: string) =>
      item(s, {
        type: "function_call",
        name: "wait",
        call_id,
        arguments: JSON.stringify({ cell_id: "1" }),
      });
    const waited = (s: number, call_id: string, head: string, text = "") =>
      item(s, {
        type: "function_call_output",
        call_id,
        output: `${head}\nWall time 1 seconds\nOutput:\n${text}`,
      });
    const calls = callsOf(
      exec(1, "c1"),
      ran(1, 2, command("exec-1", "ls")),
      said(3, "c1", "Script running with cell ID 1"),
      wait(4, "w1"),
      waited(5, "w1", "Script completed"),
      wait(6, "w2"),
      waited(7, "w2", "Script failed", "Script error:\nexec cell 1 not found"),
    );
    expect(calls.map(({ id, tool, status }) => [id, tool, status])).toEqual([
      ["c1", "exec_command", "done"],
      ["w1", "wait", "done"],
      ["w2", "wait", "done"],
    ]);
  });

  it("leaves out what the user ran meanwhile, and an MCP call without its names", () => {
    const calls = callsOf(
      exec(1, "c1"),
      ran(1, 2, { ...command("user-1", "whoami"), source: "user_shell" }),
      ran(1, 2, { type: "McpToolCall", id: "exec-1", status: "completed" }),
      said(3, "c1", "Script completed"),
    );
    expect(calls.map(({ id, tool }) => [id, tool])).toEqual([["c1", "exec"]]);
  });

  it("leaves a tool the model called itself alone", () => {
    const calls = callsOf(
      exec(1, "c1"),
      item(1, {
        type: "function_call",
        name: "exec_command",
        call_id: "c2",
        arguments: JSON.stringify({ cmd: "ls" }),
      }),
      ran(1, 2, command("c2", "ls")),
      said(3, "c1", "Script completed"),
    );
    expect(calls.map(({ id, tool }) => [id, tool])).toEqual([
      ["c1", "exec"],
      ["c2", "exec_command"],
    ]);
  });
});

describe("a turn that ended without its answer", () => {
  const stopped = [
    event(0, { type: "task_started" }),
    item(0, { type: "message", role: "user", content: "Go" }),
    event(1, { type: "turn_aborted", reason: "interrupted" }),
  ];
  const statusOf = (lines: string[]) =>
    foldText(
      codexFold({ path: PATH, session: THREAD }),
      lines.join("\n"),
    ).trajectory().trajectory.status;

  it("leaves the run cancelled, until the next one starts", () => {
    expect(statusOf(stopped)).toBe("cancelled");
    const next = [
      event(2, { type: "task_started" }),
      item(2, { type: "message", role: "user", content: "Go on" }),
    ];
    expect(statusOf([...stopped, ...next])).toBe("running");
    expect(
      statusOf([
        ...stopped,
        ...next,
        item(3, { type: "message", role: "assistant", content: "Done" }),
        event(3, { type: "task_complete" }),
      ]),
    ).toBe("completed");
  });

  it("leaves the run cancelled when the last words got no answer", () => {
    const said = (role: string, content: string) =>
      item(1, { type: "message", role, content });
    expect(
      statusOf([
        ...stopped.slice(0, 2),
        said("assistant", "Looking"),
        said("user", "The docs too"),
        stopped[2]!,
      ]),
    ).toBe("cancelled");
  });

  it("cancels what was asked, not a compaction under it", () => {
    const fold = codexFold({ path: PATH, session: THREAD });
    const compacted = row(1, "compacted", { message: "So far" });
    const { trajectory, steps } = foldText(
      fold,
      [...stopped.slice(0, 2), compacted, stopped[2]!].join("\n"),
    ).trajectory();
    expect(trajectory.status).toBe("cancelled");
    expect(steps.map((step) => step.stop_reason)).toEqual([
      "cancelled",
      undefined,
    ]);
  });

  it("leaves the run cancelled when nobody had typed anything", () => {
    const content = "<subagent_notification>{}</subagent_notification>";
    const notice = item(0, { type: "message", role: "user", content });
    expect(statusOf([stopped[0]!, notice, stopped[2]!])).toBe("cancelled");
  });

  it.each([
    ["before any answer", []],
    [
      "after a tool",
      [
        item(1, {
          type: "function_call",
          name: "exec_command",
          call_id: "c",
          arguments: '{"cmd":"ls"}',
        }),
        item(1, { type: "function_call_output", call_id: "c", output: "a.ts" }),
      ],
    ],
  ])(
    "reads a turn that ended in an error %s as failed, until the next one",
    (_, before) => {
      const lines = [
        ...stopped.slice(0, 2),
        ...before,
        event(2, {
          type: "task_complete",
          last_agent_message: null,
          error: { message: "Too many retries", codex_error_info: "other" },
        }),
      ];
      const fold = foldText(
        codexFold({ path: PATH, session: THREAD }),
        lines.join("\n"),
      );
      expect(fold.trajectory().trajectory.status).toBe("failed");
      expect(fold.steps.at(-1)).toMatchObject({
        source: "system",
        error: { message: "Too many retries" },
      });
      const next = [
        event(3, { type: "task_started" }),
        item(3, { type: "message", role: "user", content: "Again" }),
      ];
      expect(statusOf([...lines, ...next])).toBe("running");
      expect(
        statusOf([
          ...lines,
          ...next,
          item(4, { type: "message", role: "assistant", content: "Done" }),
          event(4, { type: "task_complete", last_agent_message: "Done" }),
        ]),
      ).toBe("completed");
    },
  );

  const failed = (message: string) =>
    event(2, { type: "task_complete", error: { message } });

  it("reads as the turn after an error ended, though it said nothing", () => {
    const start = event(3, { type: "task_started" });
    const compacted = row(3, "compacted", { message: "So far" });
    const end = event(4, { type: "task_complete" });
    const before = [...stopped.slice(0, 2), failed("Too many retries")];
    expect(statusOf([...before, start])).toBe("failed");
    expect(statusOf([...before, start, end])).toBe("completed");
    expect(statusOf([...before, start, compacted, end])).toBe("completed");
  });

  const errorsOf = (...lines: string[]) =>
    foldText(
      codexFold({ path: PATH, session: THREAD }),
      [...stopped.slice(0, 2), ...lines].join("\n"),
    ).steps.flatMap(({ error }) => error?.message ?? []);

  it("says that something went wrong where Codex doesn't say what", () => {
    for (const message of ["", " \n "])
      expect(errorsOf(failed(message))).toEqual(["Something went wrong"]);
  });

  it("doesn't cut a long error inside an emoji", () => {
    const long = "e".repeat(1999);
    expect(errorsOf(failed(`${long}😀`))).toEqual([long]);
  });

  it("shows an error that was written twice in a turn once", () => {
    const first = event(1, { type: "error", message: "Too many retries" });
    const again = failed("Too many retries");
    expect(errorsOf(first, again)).toHaveLength(1);
    expect(errorsOf(first, failed("Offline"))).toHaveLength(2);
    const next = event(3, { type: "task_started" });
    expect(errorsOf(first, again, next, again)).toHaveLength(2);
  });

  it("doesn't call a turn that ended by itself without an answer completed", () => {
    expect(
      statusOf([...stopped.slice(0, 2), event(1, { type: "task_complete" })]),
    ).toBe("running");
  });
});
