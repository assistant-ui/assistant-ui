import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import type { Action, TrajectoryDocument, Step } from "./trajectory";
import {
  TrajectoryTranscript,
  BAKEOFF_NAMESPACE,
  MESSAGE_NAMESPACE,
  segmentsOf,
} from "./transcript";
import type { TrajectoryFallback } from "./transcript";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

const doc = (
  steps: Step[],
  more: Partial<TrajectoryDocument> = {},
): TrajectoryDocument => ({
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "root",
      trajectory: {
        status: "completed",
        agent: {
          name: "claude-code",
          model: { name: "claude-opus-5-5", reasoning_effort: "medium" },
        },
        environments: [{ cwd: "/repo" }],
      },
      steps,
    },
  ],
  ...more,
});

const agent = (actions: Action[], text?: string): Step => ({
  source: "agent",
  content: [
    ...(text ? [{ type: "text", text }] : []),
    ...actions.map((a) => ({ type: "action", action_id: a.action_id })),
  ],
  actions,
});

describe("TrajectoryTranscript", () => {
  it("reports a raw markup row without a step_id when its step has none", () => {
    const heard: TrajectoryFallback[] = [];
    render(
      <TrajectoryTranscript
        onFallback={(f) => heard.push(f)}
        document={doc([
          {
            source: "system",
            content: [{ type: "text", text: "<local-command-stdout>ok" }],
          },
        ])}
      />,
    );

    expect(heard).toStrictEqual([
      { kind: "system", name: "local-command-stdout" },
    ]);
  });

  it("reports each generic view once: an unknown tool, raw JSON output, raw markup", () => {
    const heard: TrajectoryFallback[] = [];
    const call = (action_id: string, name: string, output: string): Action => ({
      action_id,
      name,
      arguments: {},
      output: [{ type: "text", text: output }],
    });
    render(
      <TrajectoryTranscript
        onFallback={(f) => heard.push(f)}
        document={doc([
          {
            step_id: 1,
            source: "system",
            content: [{ type: "text", text: "<task-notification>done" }],
          },
          agent([
            call("a", "Frobnicate", "ok"),
            call("b", "Frobnicate", "ok again"),
            call("c", "Read", '{"lines": 3}'),
            call("d", "Grep", "src/a.ts:1"),
          ]),
        ])}
      />,
    );

    expect(heard).toEqual([
      { kind: "system", name: "task-notification", step_id: 1 },
      { kind: "tool", name: "Frobnicate", action_id: "a" },
      { kind: "output", name: "Read", action_id: "c" },
    ]);
  });

  it("shows a message that came through a channel apart from a prompt, with where it came from", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          { source: "user", content: [{ type: "text", text: "Typed here" }] },
          {
            source: "user",
            content: [{ type: "text", text: "What is left of it?" }],
            extensions: {
              [MESSAGE_NAMESPACE]: {
                via: { label: "Simon · LIFE-12", channel: "board" },
              },
            },
          },
        ])}
      />,
    );

    expect(screen.getByLabelText("Prompt").textContent).toBe("Typed here");
    const message = screen.getByLabelText("Message");
    expect(within(message).getByText("Simon · LIFE-12")).toBeTruthy();
    expect(within(message).getByText("What is left of it?")).toBeTruthy();
    expect(message.querySelector(".lucide-square-kanban")).toBeTruthy();
  });

  it("draws a tray for a message from any other channel", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          {
            source: "user",
            content: [{ type: "text", text: "Ping" }],
            extensions: {
              [MESSAGE_NAMESPACE]: {
                via: { label: "Ada · chat", channel: "slack" },
              },
            },
          },
        ])}
      />,
    );

    const message = screen.getByLabelText("Message");
    expect(message.querySelector(".lucide-inbox")).toBeTruthy();
    expect(message.querySelector(".lucide-square-kanban")).toBeNull();
  });

  it("shows a system step as a quiet row, its later lines on demand", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          {
            source: "system",
            content: [{ type: "text", text: "board · LIFE-1: Simon replied" }],
          },
          {
            source: "system",
            content: [
              { type: "text", text: "email.received\nFrom Ada: lunch?" },
            ],
          },
          agent([], "On it."),
        ])}
      />,
    );

    const [one, two] = screen.getAllByLabelText("System");
    expect(one!.textContent).toBe("board · LIFE-1: Simon replied");
    const toggle = within(two!).getByRole("button", { name: "email.received" });
    expect(within(two!).queryByText("From Ada: lunch?")).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(within(two!).getByText("From Ada: lunch?")).toBeTruthy();
    expect(toggle.className).not.toContain("truncate");
    expect(screen.getByLabelText("Agent").textContent).toContain("On it.");
  });

  it("folds a system reminder into a quiet row and does not report it as raw markup", () => {
    const heard: TrajectoryFallback[] = [];
    render(
      <TrajectoryTranscript
        onFallback={(f) => heard.push(f)}
        document={doc([
          {
            step_id: 4,
            source: "system",
            content: [
              {
                type: "text",
                text: "<system-reminder>\n<tools-used-before-summary>Monitor</tools-used-before-summary>\n</system-reminder>",
              },
            ],
          },
        ])}
      />,
    );

    const row = screen.getByLabelText("System reminder");
    const toggle = within(row).getByRole("button", { name: "System reminder" });
    expect(row.textContent).toBe("System reminder");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(row.textContent).toContain(
      "<tools-used-before-summary>Monitor</tools-used-before-summary>",
    );
    expect(screen.queryByLabelText("System")).toBeNull();
    expect(heard).toEqual([]);
  });

  it("shows a ToolSearch call as the tools it asked for and loaded", async () => {
    const heard: TrajectoryFallback[] = [];
    const loaded = (...names: string[]) =>
      names.map((tool_name) => ({
        type: "data",
        data: { type: "tool_reference", tool_name },
      }));
    render(
      <TrajectoryTranscript
        onFallback={(f) => heard.push(f)}
        document={doc([
          agent([
            {
              action_id: "select",
              name: "ToolSearch",
              arguments: { query: "select:Monitor,WebFetch" },
              output: loaded("Monitor", "WebFetch"),
            },
            {
              action_id: "partial",
              name: "ToolSearch",
              arguments: { query: "select:Monitor,Nope" },
              output: loaded("Monitor"),
            },
            {
              action_id: "find",
              name: "ToolSearch",
              arguments: { query: "slack send", max_results: 5 },
              output: loaded("mcp__slack__send", "mcp__slack__read"),
            },
            {
              action_id: "none",
              name: "ToolSearch",
              arguments: { query: "fax" },
              output: [
                { type: "text", text: "No matching deferred tools found" },
              ],
            },
          ]),
        ])}
      />,
    );

    const calls = [
      ...document.querySelectorAll('[data-slot="trajectory-transcript-call"]'),
    ];
    expect(calls.map((call) => call.getAttribute("data-tool"))).toEqual([
      "search",
      "search",
      "search",
      "search",
    ]);
    expect(
      calls.map((call) => call.querySelector("button")!.textContent),
    ).toEqual([
      "Load tools Monitor, WebFetch",
      "Load tools Monitor, Nope1 of 2 loaded",
      "Find tools “slack send”2 loaded",
      "Find tools “fax”none found",
    ]);
    expect(heard).toEqual([]);

    fireEvent.click(calls[2]!.querySelector("button")!);
    const popover = await screen.findByRole("dialog");
    expect(within(popover).getByText("slack send")).toBeTruthy();
    expect(
      within(popover)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["mcp__slack__send", "mcp__slack__read"]);
    expect(popover.textContent).not.toContain("tool_reference");
  });

  it("reads the run as a chat headed by the model, closed by its totals", () => {
    render(
      <TrajectoryTranscript
        document={doc(
          [
            {
              source: "user",
              content: [{ type: "text", text: "Add a health check" }],
            },
            {
              source: "agent",
              content: [
                {
                  type: "reasoning",
                  reasoning: { text: "Find the routes first." },
                },
                { type: "text", text: "Looking around." },
              ],
            },
            {
              source: "agent",
              content: [{ type: "text", text: "Done: **added** it." }],
            },
          ],
          {
            sessions: [
              {
                type: "session",
                session_id: "s",
                session: {
                  final_metrics: {
                    total_duration_ms: 18_000,
                    total_steps: 3,
                    total_input_tokens: 140_500,
                    total_output_tokens: 1_500,
                    total_cost_usd: 0.16,
                  },
                },
              },
            ],
          },
        )}
      />,
    );

    expect(screen.getByLabelText("Prompt").textContent).toBe(
      "Add a health check",
    );
    const turn = screen.getByLabelText("Agent");
    expect(within(turn).getByText("Opus 5.5")).toBeTruthy();
    expect(within(turn).getByText("· Medium")).toBeTruthy();
    expect(within(turn).getByText("Find the routes first.")).toBeTruthy();
    expect(within(turn).getByText("added").tagName).toBe("STRONG");
    expect(screen.getByLabelText("The run").textContent).toBe(
      "Worked for 18s · 3 steps · 140.5k in · 1.5k out · $0.16",
    );
  });

  it("names each tool call by what it did, and marks a failed one", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "edit",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/server.ts",
                old_string: "users(app);\nbilling(app);",
                new_string: "users(app);\nbilling(app);\nhealth(app);",
              },
              output: [{ type: "text", text: "Updated." }],
            },
            {
              action_id: "read",
              name: "Read",
              arguments: { file_path: "/repo/src/health.ts" },
              errored: true,
              error: { message: "File does not exist." },
            },
            {
              action_id: "mcp",
              name: "mcp__linear__create_issue",
              arguments: { title: "Point the balancer at /health" },
            },
            {
              action_id: "todo",
              name: "TodoWrite",
              arguments: {
                todos: [
                  { content: "Add the route", status: "completed" },
                  { content: "Test it", status: "in_progress" },
                ],
              },
            },
          ]),
        ])}
      />,
    );

    const calls = document.querySelectorAll(
      '[data-slot="trajectory-transcript-call"]',
    );
    expect([...calls].map((call) => call.getAttribute("data-tool"))).toEqual([
      "edit",
      "read",
      "mcp",
      "todo",
    ]);
    expect(calls[0]!.querySelector("button")!.textContent).toBe(
      "Edit src/server.ts+1",
    );
    expect(calls[1]!.getAttribute("data-status")).toBe("failed");
    expect(calls[1]!.textContent).toContain("File does not exist.");
    expect(calls[2]!.textContent).toBe(
      "linear · create_issue Point the balancer at /health",
    );
    const todos = within(calls[3] as HTMLElement).getByRole("list", {
      name: "Todos",
    });
    expect(
      [...todos.querySelectorAll("li")].map((li) =>
        li.getAttribute("data-status"),
      ),
    ).toEqual(["completed", "in_progress"]);
  });

  it("names Antigravity's and Codex's own tools by what they did", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "steps",
              name: "update_steps",
              arguments: {
                steps: [
                  { status: "done", title: "Add the route" },
                  { status: "in_progress", title: "Test it" },
                ],
              },
            },
            {
              action_id: "read",
              name: "read_file",
              arguments: { Path: "/repo/a.ts", StartLine: 3, EndLine: 9 },
            },
            {
              action_id: "edit",
              name: "edit_file",
              arguments: {
                Path: "/repo/a.ts",
                Edits: [{ Target: "a();", Replacement: "a();\nb();" }],
              },
            },
            {
              action_id: "timer",
              name: "schedule",
              arguments: {
                DurationSeconds: 120,
                Prompt: "Check CI\nthen merge",
              },
            },
            {
              action_id: "tasks",
              name: "manage_task",
              arguments: { Action: "list" },
              output: [
                { type: "text", text: "No background tasks are running." },
              ],
            },
            {
              action_id: "empty",
              name: "manage_task",
              arguments: { Action: "" },
            },
            {
              action_id: "kill",
              name: "manage_task",
              arguments: { Action: "kill", TaskId: "d8ecae2c/task-464" },
            },
            {
              action_id: "stdin",
              name: "write_stdin",
              arguments: { session_id: 7, chars: "y\n" },
            },
            {
              action_id: "patch",
              name: "apply_patch",
              arguments: {
                input:
                  "*** Begin Patch\n*** Update File: /repo/b.txt\n@@\n-a\n+hi\n*** Add File: /repo/c.txt\n+new\n*** End Patch",
              },
            },
            {
              action_id: "ask",
              name: "request_user_input",
              arguments: { questions: [{ question: "Ship it?" }] },
            },
          ]),
        ])}
      />,
    );

    const calls = [
      ...document.querySelectorAll('[data-slot="trajectory-transcript-call"]'),
    ];
    expect(calls.map((call) => call.getAttribute("data-tool"))).toEqual([
      "todo",
      "read",
      "edit",
      "timer",
      "background",
      "background",
      "background",
      "stdin",
      "edit",
      "ask",
    ]);
    const rows = calls.map((call) => call.querySelector("button")!.textContent);
    expect(rows).toEqual([
      "Steps1 of 2 done",
      "Read a.tslines 3–9",
      "Edit a.ts+1",
      "Timer Check CI2m 00s",
      "Background tasksNo background tasks are running.",
      "Background tasks",
      "Stop task task-464",
      'Type "y\\n"session 7',
      "Edit b.txt, c.txt+2 −1",
      "Ask Ship it?",
    ]);
  });

  it("dims each read statement of a command with no record", () => {
    const command = "ls src && rm -rf build && git status";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "mixed",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const dimmed = (line: string) =>
      document
        .querySelector<HTMLElement>(`[data-command-line="${line}"]`)
        ?.style.opacity.includes("0.48");
    return waitFor(
      () => {
        expect([dimmed("0"), dimmed("1"), dimmed("2")]).toEqual([
          true,
          false,
          true,
        ]);
      },
      { timeout: 4000 },
    );
  });

  it("dims a loop that only reads, its done included, and a cd only reads follow", () => {
    const command =
      'for i in $(seq 1 360); do grep -qiE "logged in|error" $f && break; sleep 5; done; tail -3 $f; cd ~/.nomos/coordinator; rm -f RELAUNCH-NEXT.md;';
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "loop",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const dimmed = (line: number) =>
      document
        .querySelector<HTMLElement>(`[data-command-line="${line}"]`)
        ?.style.opacity.includes("0.48");
    // for, grep, break, sleep, done, tail: read; the cd an rm depends on, and the rm: not.
    return waitFor(
      () => {
        expect([0, 1, 2, 3, 4, 5, 6, 7].map(dimmed)).toEqual([
          true,
          true,
          true,
          true,
          true,
          true,
          false,
          false,
        ]);
      },
      { timeout: 4000 },
    );
  });

  it("draws a long scratchpad path and the home short, and copies the command exactly", async () => {
    const command =
      "( cd /Users/yonom/code/nomos && pnpm ship --app > /private/tmp/claude-501/-Users-yonom--nomos-coordinator/11a77779-d707-493d-8d64-6a36c5449997/scratchpad/aui-login.log 2>&1 & ) ;";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "ship",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    await waitFor(
      () => {
        expect(document.querySelectorAll("[data-short]")).toHaveLength(2);
      },
      { timeout: 4000 },
    );
    const shorts = [...document.querySelectorAll<HTMLElement>("[data-short]")];
    expect(shorts.map((s) => [s.dataset["short"], s.title])).toEqual([
      ["~", "/Users/yonom/code/nomos"],
      [
        "…",
        "/private/tmp/claude-501/-Users-yonom--nomos-coordinator/11a77779-d707-493d-8d64-6a36c5449997/scratchpad/aui-login.log",
      ],
    ]);
    // What shows: the prefix hidden, the rest of the path after it.
    const shown = (s: HTMLElement) =>
      [...s.childNodes]
        .filter(
          (n) => !(n instanceof HTMLElement && n.style.display === "none"),
        )
        .map((n) => n.textContent)
        .join("")
        .replace(/\u2060/g, "");
    expect(shorts.map(shown)).toEqual([
      "/code/nomos",
      "/scratchpad/aui-login.log",
    ]);

    const box = document.querySelector<HTMLElement>(
      '[data-slot="trajectory-transcript-command"] > span:nth-child(2)',
    )!;
    const copy = () => {
      let copied = "";
      fireEvent.copy(box, {
        clipboardData: {
          setData: (_: string, text: string) => (copied = text),
        },
      });
      return copied;
    };
    const selection = window.getSelection()!;
    selection.selectAllChildren(box);
    expect(copy()).toBe(command);
    // Part of it: the text as drawn, its paths whole, no wrap hints.
    const range = document.createRange();
    range.selectNodeContents(shorts[1]!);
    selection.removeAllRanges();
    selection.addRange(range);
    expect(copy()).toBe(
      "/private/tmp/claude-501/-Users-yonom--nomos-coordinator/11a77779-d707-493d-8d64-6a36c5449997/scratchpad/aui-login.log",
    );
  });

  it("draws sed -i's script as find → replace and copies the command exactly", async () => {
    const command =
      "sed -i '' -e 's/a\\/b/c/g' -e 's|old||' src/x.ts && sed -n 1p src/x.ts";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "sed",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    await waitFor(
      () => {
        expect(document.querySelectorAll("[data-sed]")).toHaveLength(2);
      },
      { timeout: 4000 },
    );
    const scripts = [...document.querySelectorAll<HTMLElement>("[data-sed]")];
    expect(
      scripts.map((script) => [
        script.title,
        [...script.children].map((c) =>
          (c as HTMLElement).dataset["text"]!.replace(/\u2060/g, ""),
        ),
      ]),
    ).toEqual([
      ["'s/a\\/b/c/g'", ["a/b", "→", "c", "g"]],
      // A deletion: its find alone.
      ["'s|old||'", ["old"]],
    ]);
    // The find struck in red, the replacement highlighted in green.
    const [find, , replace] = [...scripts[0]!.children];
    expect(find!.className).toMatch(/\bline-through\b/);
    expect(find!.className).toMatch(/\btext-red-700\b/);
    expect(replace!.className).toMatch(/\btext-emerald-700\b/);
    const lineText = (n: number) =>
      document
        .querySelector(`[data-command-line="${n}"]`)!
        .textContent!.replace(/\u2060/g, "");
    // The read-only sed after it draws as written.
    expect(lineText(1)).toContain("sed -n 1p src/x.ts");

    const box = document.querySelector<HTMLElement>(
      '[data-slot="trajectory-transcript-command"] > span:nth-child(2)',
    )!;
    let copied = "";
    window.getSelection()!.selectAllChildren(box);
    fireEvent.copy(box, {
      clipboardData: {
        setData: (_: string, text: string) => (copied = text),
      },
    });
    expect(copied).toBe(command);
    // The script stays in the line's text, so a part of it copies as written.
    expect(lineText(0)).toContain("-e 's/a\\/b/c/g' -e 's|old||' src/x.ts");
  });

  it("draws a sed that failed or never ran as written", async () => {
    const recorded = "sed -i '' 's/a/b/' f; echo next";
    const unrecorded = "sed -i '' 's/c/d/' g";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "recorded",
              name: "Bash",
              arguments: { command: recorded },
              canonical: { shell_command: { command: recorded, exit_code: 0 } },
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    { text: "sed -i '' 's/a/b/' f", exit_code: 1 },
                    { text: "echo next", exit_code: 0 },
                  ],
                },
              },
            },
            {
              action_id: "unrecorded",
              name: "Bash",
              arguments: { command: unrecorded },
              canonical: {
                shell_command: { command: unrecorded, exit_code: 1 },
              },
            },
          ]),
        ])}
      />,
    );
    await waitFor(
      () => {
        expect(
          document.querySelectorAll('[data-command-line="0"]'),
        ).toHaveLength(2);
      },
      { timeout: 4000 },
    );
    expect(document.querySelectorAll("[data-sed]")).toHaveLength(0);
  });

  it("highlights inline Python in its language and mutes the plumbing", async () => {
    const command = `board tasks --all --board AUI --json 2>/dev/null | python3 -c "import json,sys;d=json.load(sys.stdin)
for b in d['boards']: print(b['key'])" | tail -8`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "py",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const spans = () =>
      [
        ...document.querySelectorAll<HTMLElement>("[data-command-line] span"),
      ].filter(
        (s) => s.children.length === 0 || s.dataset["var"] === undefined,
      );
    const text = (s: HTMLElement) => s.textContent!.replace(/\u2060/g, "");
    await waitFor(
      () => {
        expect(spans().some((s) => text(s) === "import")).toBe(true);
      },
      { timeout: 4000 },
    );
    const color = (word: string) =>
      spans()
        .find((s) => text(s) === word)
        ?.getAttribute("style");
    // A Python keyword and name, not one string color.
    expect(color("import")).not.toBe(color("json"));
    const muted = spans()
      .filter((s) => s.className.includes("text-muted-foreground"))
      .map(text)
      .join("")
      .replace(/\s+/g, "");
    // The plumbing, and the quotes around the Python.
    expect(muted).toBe('2>/dev/null|""|');
  });

  it("draws a multi-line inline script as a block under its command, in its language", async () => {
    const command = `cd /work && node -e '\nconst fs = require("fs");\nconsole.log(fs.readdirSync("."));\n'`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "node",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const body = () =>
      document.querySelector<HTMLElement>('[data-body-from="2"]');
    await waitFor(
      () => {
        expect(
          [...(body()?.querySelectorAll("span") ?? [])].some(
            (s) => s.textContent!.replace(/\u2060/g, "") === "const",
          ),
        ).toBe(true);
      },
      { timeout: 4000 },
    );
    expect(body()!.dataset["bodyLines"]).toBe("2");
    expect(body()!.style.marginInlineStart).toBe("2ch");
    const color = (word: string) =>
      [...body()!.querySelectorAll("span")]
        .find((s) => s.textContent!.replace(/\u2060/g, "") === word)
        ?.getAttribute("style");
    // A JavaScript keyword and name, not one string color.
    expect(color("const")).toBeDefined();
    expect(color("const")).not.toBe(color("require"));
  });

  it("draws a script's or heredoc's body one level under its command, its common indentation away", async () => {
    const script = ["    const a = 1;", "      console.log(a);"].join("\n");
    const command = `cd /work && node -e '\n${script}\n' && cat <<'EOF' > a.ts\n    x();\n      y();\nEOF`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "dedent",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    await waitFor(
      () => {
        for (const at of [
          '[data-body-from="2"] [data-command-line]',
          '[data-body-from="6"] [data-command-line]',
          '[data-command-line="4"]',
        ])
          expect(document.querySelector(at)).not.toBeNull();
      },
      { timeout: 4000 },
    );
    const style = (line: number) => {
      const { paddingInlineStart, textIndent } =
        document.querySelector<HTMLElement>(
          `[data-command-line="${line}"]`,
        )!.style;
      return `${paddingInlineStart} ${textIndent}`;
    };
    for (const [from, first] of [
      [2, 2],
      [6, 6],
    ] as const) {
      const body = document.querySelector<HTMLElement>(
        `[data-body-from="${from}"]`,
      )!;
      // One level (2 columns) under its command, a rule on its left.
      expect(body.style.marginInlineStart).toBe("2ch");
      expect(body.style.paddingInlineStart).toBe("calc(2ch - 1px)");
      // Its first line's 4 spaces, common to both, drawn away: the line starts at the block's edge, its next 2 in.
      expect(style(first)).toBe("4ch -8ch");
      expect(style(first + 1)).toBe("6ch -10ch");
    }
    // The text is still as written.
    expect(
      document
        .querySelector('[data-command-line="2"]')!
        .textContent!.replace(/\u2060/g, ""),
    ).toBe("    const a = 1;");
    // The closing quote's line under the command, aligned with `node`, its quote muted.
    expect(style(4)).toBe("6ch -4ch");
    const quote = [
      ...document.querySelectorAll<HTMLElement>('[data-command-line="4"] span'),
    ].find((s) => s.textContent === "'");
    expect(quote?.className).toContain("text-muted-foreground");
  });

  it("runs the command's guide through a script's body to its closing quote, with the code's own guides inside", async () => {
    const script = [
      'import("./a.ts").then(({ parse }) => {',
      "  const fs = 1;",
      "",
      "  parse(fs);",
      "});",
    ].join("\n");
    const command = `cd /work && node -e '\n${script}\n'`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "guides",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const line = (n: number) =>
      document.querySelector<HTMLElement>(`[data-command-line="${n}"]`);
    await waitFor(() => expect(line(7)).not.toBeNull(), { timeout: 4000 });
    const lefts = (n: number) =>
      [...line(n)!.querySelectorAll<HTMLElement>(".w-px")].map(
        (guide) => guide.style.left,
      );
    // `node` at column 2 under `cd`: the chain's guide at 0, 4 left of the body's lines (2 in, 2 of padding).
    expect(lefts(1)).toEqual(["0ch"]);
    // The callback's body has its guide, through its blank line.
    expect(lefts(2)).toEqual(["-4ch"]);
    expect(lefts(3)).toEqual(["-4ch", "0ch"]);
    expect(lefts(4)).toEqual(["-4ch", "0ch"]);
    expect(lefts(5)).toEqual(["-4ch", "0ch"]);
    expect(lefts(6)).toEqual(["-4ch"]);
    // The closing quote's line is still the command's.
    expect(lefts(7)).toEqual(["0ch"]);
    // The guides hold no text: the lines read as written.
    expect(line(3)!.textContent!.replace(/[\u200B\u2060]/g, "")).toBe(
      "  const fs = 1;",
    );
  });

  it("draws a tool row's path short, the whole path on hover", () => {
    const scratch =
      "/private/tmp/claude-501/-Users-ada-code/0e9c/scratchpad/att/Screenshot 1.png";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "read",
              name: "Read",
              arguments: { file_path: scratch },
            },
            {
              action_id: "write",
              name: "Write",
              arguments: { file_path: "/Users/ada/notes/a.md", content: "x" },
            },
            {
              action_id: "grep",
              name: "Grep",
              arguments: {
                pattern: "todo",
                path: "/tmp/claude-501/x/y/scratchpad/src",
              },
            },
          ]),
        ])}
      />,
    );
    const shorts = [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="trajectory-transcript-call"] [data-short]',
      ),
    ].map((s) => [s.dataset["short"], s.title]);
    expect(shorts).toEqual([
      ["…", scratch],
      ["~", "/Users/ada/notes/a.md"],
      ["…", "/tmp/claude-501/x/y/scratchpad/src"],
    ]);
  });

  it("dims each read statement of a command with an empty record", () => {
    const command = "ls src && rm -rf build && git status";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "mixed-empty",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
              extensions: { [BAKEOFF_NAMESPACE]: { commands: [] } },
            },
          ]),
        ])}
      />,
    );
    const dimmed = (line: string) =>
      document
        .querySelector<HTMLElement>(`[data-command-line="${line}"]`)
        ?.style.opacity.includes("0.48");
    return waitFor(
      () => {
        expect([dimmed("0"), dimmed("1"), dimmed("2")]).toEqual([
          true,
          false,
          true,
        ]);
      },
      { timeout: 4000 },
    );
  });

  it("dims a loop whose commands only read, its case and done too, and none of an if that edits", () => {
    const command = `for i in $(seq 1 40); do s=$(gh run view 1 --json status -q .status); case "$s" in completed*) break;; waiting*) echo "WAITING approval"; break;; esac; sleep 20; done; if grep -q x f; then rm f; fi; ls`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "loop",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const dimmed = (line: number) =>
      document
        .querySelector<HTMLElement>(`[data-command-line="${line}"]`)
        ?.style.opacity.includes("0.48");
    return waitFor(
      () => {
        // for … do, s=$(…), case … esac, sleep, done; then if … then, rm, fi at full colour; ls dimmed.
        expect(Array.from({ length: 9 }, (_, i) => dimmed(i))).toEqual([
          true,
          true,
          true,
          true,
          true,
          false,
          false,
          false,
          true,
        ]);
      },
      { timeout: 4000 },
    );
  });

  it("never breaks a line between its indentation and its first word", async () => {
    const id = "0123456789abcdef0123456789abcdef";
    const command = `cd /work && CLOUDFLARE_ACCOUNT_ID=${id} npx --no-install wrangler deployments list --name alto-sandbox`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "env",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const line = () =>
      document.querySelector<HTMLElement>('[data-command-line="1"]');
    await waitFor(() => expect(line()).not.toBeNull(), { timeout: 4000 });
    // A word joiner holds the first word to its indentation, so a long `X=…` doesn't wrap below an empty row.
    expect(line()!.textContent!.replace(/\u200B/g, "")).toMatch(
      /^ {2}\u2060C\u2060L/,
    );
  });

  it("keeps a quoted multi-line argument in its statement when it dims reads", () => {
    const command = 'python -c \'f = open("out", "w")\nls\n\' && rm -rf build';
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "quoted",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const dimmed = (line: string) =>
      document
        .querySelector<HTMLElement>(`[data-command-line="${line}"]`)
        ?.style.opacity.includes("0.48");
    return waitFor(
      () => {
        expect([dimmed("0"), dimmed("1"), dimmed("2")]).toEqual([
          false,
          false,
          false,
        ]);
      },
      { timeout: 4000 },
    );
  });

  it("keeps a backslash-continued command in one statement when it dims reads", () => {
    const command =
      "curl -s https://example.com/api \\\n  -d '{\"a\":1}' && ls";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "post",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const dimmed = (line: string) =>
      document
        .querySelector<HTMLElement>(`[data-command-line="${line}"]`)
        ?.style.opacity.includes("0.48");
    return waitFor(
      () => {
        expect([dimmed("0"), dimmed("1"), dimmed("2")]).toEqual([
          false,
          false,
          true,
        ]);
      },
      { timeout: 4000 },
    );
  });

  it("names a Codex agent by what it was asked when a message goes to it", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "spawn",
              name: "spawn_agent",
              arguments: { message: "Audit the sidebar colors\nthen report" },
              output: [{ type: "text", text: '{"agent_id":"019a-agent"}' }],
            },
            {
              action_id: "send",
              name: "send_input",
              arguments: { id: "019a-agent", message: "Also check dark mode" },
            },
            {
              action_id: "wait",
              name: "wait_agent",
              arguments: { ids: ["019a-agent"] },
            },
          ]),
        ])}
      />,
    );

    const rows = [
      ...document.querySelectorAll('[data-slot="trajectory-transcript-call"]'),
    ].map((call) => call.querySelector("button")!.textContent);
    expect(rows.slice(1)).toEqual([
      "Message to Audit the sidebar colors",
      "Wait for Audit the sidebar colors",
    ]);
  });

  it("runs Antigravity's run_command through the shell view and reads write_file's Content", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "run",
              name: "run_command",
              arguments: {
                CommandLine: "git status",
                toolSummary: "Check the tree",
              },
            },
            {
              action_id: "write",
              name: "write_file",
              arguments: { Path: "/repo/notes.md", Content: "one\ntwo\n" },
            },
          ]),
        ])}
      />,
    );

    const command = document.querySelector(
      '[data-slot="trajectory-transcript-command"]',
    )!;
    expect(command.textContent).toContain("git status");
    expect(
      screen.getByRole("button", { name: "Check the tree: show the response" }),
    ).toBeTruthy();
    const write = document.querySelector('[data-tool="write"] button')!;
    expect(write.textContent).toBe("Write notes.md2 lines");
  });

  it("opens a call's response in a popover, and closes it on a second click", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "glob",
              name: "Glob",
              arguments: { pattern: "src/**/*.ts" },
              output: [{ type: "text", text: "src/a.ts\nsrc/b.ts" }],
            },
          ]),
        ])}
      />,
    );

    fireEvent.click(screen.getByText("Glob"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.getAttribute("aria-label")).toBe(
      "Response: Glob src/**/*.ts",
    );
    expect(
      within(dialog).getByText("src/a.ts src/b.ts", {
        normalizer: (s) => s.replace(/\s+/g, " "),
      }),
    ).toBeTruthy();

    fireEvent.click(screen.getByText("Glob"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("wraps a written file's lines to the popover, each hanging past its indentation, and copies the file as written", async () => {
    const url = `https://example.com/${"a".repeat(120)}`;
    const content = `export const links = {\n  docs: "${url}", api: "${url}",\n};\n`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "write",
              name: "Write",
              arguments: { file_path: "/repo/src/links.ts", content },
              output: [{ type: "text", text: "Created." }],
            },
          ]),
        ])}
      />,
    );
    fireEvent.click(screen.getByText("Write"));
    const dialog = await screen.findByRole("dialog");
    const rows = await waitFor(
      () => {
        const found = dialog.querySelectorAll<HTMLElement>("[data-code-line]");
        expect(found).toHaveLength(3);
        return [...found];
      },
      { timeout: 4000 },
    );
    const pre = dialog.querySelector("pre")!;
    expect(pre.parentElement!.className).toContain(
      "[&_pre]:whitespace-pre-wrap!",
    );
    expect(pre.parentElement!.className).toContain(
      "[&_pre]:[overflow-wrap:anywhere]",
    );
    expect(pre.hasAttribute("tabindex")).toBe(false);
    expect(rows.map((row) => row.style.paddingInlineStart)).toEqual([
      "4ch",
      "6ch",
      "4ch",
    ]);
    expect(rows[1]!.style.textIndent).toBe("-6ch");
    // Glued between the characters of a word, free at its spaces: a row breaks at a space, or inside a token
    // too long for any row.
    expect(rows[1]!.textContent).toContain("\u2060a\u2060a");
    expect(rows[1]!.textContent).toContain(", ");

    const copy = () => {
      let copied = "";
      fireEvent.copy(pre, {
        clipboardData: {
          setData: (_: string, text: string) => (copied = text),
        },
      });
      return copied;
    };
    const selection = window.getSelection()!;
    selection.selectAllChildren(pre.parentElement!.parentElement!);
    expect(copy()).toBe(content);
    const range = document.createRange();
    range.setStart(rows[0]!, 0);
    range.setEnd(rows[1]!, rows[1]!.childNodes.length);
    selection.removeAllRanges();
    selection.addRange(range);
    expect(copy()).toBe(
      `export const links = {\n  docs: "${url}", api: "${url}",`,
    );
  });

  it("keeps blank lines and tabs in a wrapped file and its diff: drawn at their columns, copied as written", async () => {
    const content = "import a from 'a';\n\n\tconst b = a;\nexport { b };\n";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "write",
              name: "Write",
              arguments: { file_path: "/repo/src/b.ts", content },
              output: [{ type: "text", text: "Created." }],
            },
            {
              action_id: "edit",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/c.ts",
                old_string: "a();\n\n\tb(1);",
                new_string: "a();\n\n\tb(2);",
              },
              output: [{ type: "text", text: "Updated." }],
            },
          ]),
        ])}
      />,
    );
    const copy = (target: Element, select: (selection: Selection) => void) => {
      const selection = window.getSelection()!;
      selection.removeAllRanges();
      select(selection);
      let copied = "";
      fireEvent.copy(target, {
        clipboardData: {
          setData: (_: string, text: string) => (copied = text),
        },
      });
      return copied;
    };
    const rowsIn = (dialog: HTMLElement, count: number) =>
      waitFor(
        () => {
          const found =
            dialog.querySelectorAll<HTMLElement>("[data-code-line]");
          expect(found).toHaveLength(count);
          return [...found];
        },
        { timeout: 4000 },
      );

    fireEvent.click(screen.getByText("Write"));
    const file = await screen.findByRole("dialog");
    const rows = await rowsIn(file, 4);
    // The tab steps to column 8: its rows hang 4 past that, the tab drawn that wide whatever the padding.
    expect(rows.map((row) => row.style.paddingInlineStart)).toEqual([
      "4ch",
      "4ch",
      "12ch",
      "4ch",
    ]);
    const tab = rows[2]!.querySelector<HTMLElement>('[style*="inline-block"]')!;
    expect(tab.textContent).toBe("\t");
    expect(tab.style.width).toBe("8ch");
    const pre = file.querySelector("pre")!;
    // All the code drawn: the file whole, its last newline too.
    expect(copy(pre, (s) => s.selectAllChildren(pre))).toBe(content);
    // Across the blank line: it stays.
    expect(
      copy(pre, (s) => {
        const range = document.createRange();
        range.setStart(rows[0]!, 0);
        range.setEnd(rows[2]!, rows[2]!.childNodes.length);
        s.addRange(range);
      }),
    ).toBe("import a from 'a';\n\n\tconst b = a;");
    fireEvent.click(screen.getByText("Write"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByText("Edit"));
    const change = await screen.findByRole("dialog");
    const lines = await rowsIn(change, 4);
    // The first context line keeps its leading space; a diff line's tab steps from after its marker.
    expect(lines.map((row) => row.textContent!.replace(/\u2060/g, ""))).toEqual(
      [" a();", " ", "-\tb(1);", "+\tb(2);"],
    );
    expect(lines.map((row) => row.style.paddingInlineStart)).toEqual([
      "5ch",
      "5ch",
      "12ch",
      "12ch",
    ]);
    expect(
      lines[3]!.querySelector<HTMLElement>('[style*="inline-block"]')!.style
        .width,
    ).toBe("7ch");
    fireEvent.click(screen.getByText("Edit"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    // The Edit's inline diff: its blank line kept, its deleted line out.
    const inline = document.querySelectorAll(
      '[data-slot="trajectory-transcript-diff"]',
    )[1]!;
    expect(copy(inline, (s) => s.selectAllChildren(inline))).toBe(
      "a();\n\n\tb(2);",
    );
  });

  it("wraps a change's diff lines past their + or -, and leaves a minified line scrolling", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "edit",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/a.ts",
                old_string: "  a(1);",
                new_string: "  a(2);",
              },
              output: [{ type: "text", text: "Updated." }],
            },
            {
              action_id: "min",
              name: "Write",
              arguments: {
                file_path: "/repo/dist/app.min.js",
                content: `var a=1;${"b();".repeat(300)}`,
              },
              output: [{ type: "text", text: "Created." }],
            },
          ]),
        ])}
      />,
    );
    fireEvent.click(screen.getByText("Edit"));
    const dialog = await screen.findByRole("dialog");
    const rows = await waitFor(
      () => {
        const found = dialog.querySelectorAll<HTMLElement>("[data-code-line]");
        expect(found).toHaveLength(2);
        return [...found];
      },
      { timeout: 4000 },
    );
    expect(rows.map((row) => row.textContent!.replace(/\u2060/g, ""))).toEqual([
      "-  a(1);",
      "+  a(2);",
    ]);
    // The marker, the line's indentation, then 4 columns: the wrapped rows start right of the marker.
    expect(rows.map((row) => row.style.paddingInlineStart)).toEqual([
      "7ch",
      "7ch",
    ]);
    fireEvent.click(screen.getByText("Edit"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByText("Write"));
    const minified = await screen.findByRole("dialog");
    await waitFor(
      () => expect(minified.querySelector("pre .line")).not.toBeNull(),
      { timeout: 4000 },
    );
    expect(minified.querySelector("[data-code-line]")).toBeNull();
    expect(
      minified.querySelector("pre")!.parentElement!.className,
    ).not.toContain("whitespace-pre-wrap");
  });

  it("copies an inline diff without its wrap hints, deleted lines or hunk breaks", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "edit",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/a.ts",
                edits: [
                  {
                    old_string: "const path = '/a/b';",
                    new_string: "const path = '/a/b/c';",
                  },
                  { old_string: "v1", new_string: "v2" },
                ],
              },
              output: [{ type: "text", text: "Updated." }],
            },
          ]),
        ])}
      />,
    );
    const diff = await waitFor(
      () => {
        const found = document.querySelector<HTMLElement>(
          '[data-slot="trajectory-transcript-diff"]',
        );
        expect(found?.querySelectorAll("[data-diff-line]")).toHaveLength(4);
        return found!;
      },
      { timeout: 4000 },
    );
    let copied = "";
    window.getSelection()!.selectAllChildren(diff);
    fireEvent.copy(diff, {
      clipboardData: {
        setData: (_: string, text: string) => (copied = text),
      },
    });
    // The `…` between the hunks is drawn, not copied.
    expect(copied).toBe("const path = '/a/b/c';\nv2");
  });

  it("opens a subagent's steps under the call that spawned it", () => {
    const document = doc([
      agent([
        {
          action_id: "task",
          name: "Task",
          arguments: { description: "Review the route", prompt: "Review" },
          canonical: { subagent: { trajectory_id: "child" } },
        },
      ]),
    ]);
    document.trajectories.push({
      type: "trajectory",
      trajectory_id: "child",
      trajectory: { parent_trajectory_id: "root" },
      steps: [
        { source: "user", content: [{ type: "text", text: "Review" }] },
        {
          source: "agent",
          content: [{ type: "text", text: "Nothing sensitive." }],
        },
      ],
    });
    render(<TrajectoryTranscript document={document} />);

    expect(screen.queryByText("Nothing sensitive.")).toBeNull();
    fireEvent.click(screen.getByText("Review the route"));
    expect(screen.getByText("Nothing sensitive.")).toBeTruthy();
  });

  it("colors shell variables, in double quotes too", async () => {
    const command = `k=$(ls | head -1); echo $k "$k" '$k'`;
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "vars",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    await waitFor(
      () => {
        expect(document.querySelectorAll("[data-var]").length).toBeGreaterThan(
          0,
        );
      },
      { timeout: 4000 },
    );
    expect(
      [...document.querySelectorAll("[data-var]")].map((v) =>
        v.textContent?.replace(/\u2060/g, ""),
      ),
    ).toEqual(["$k", "$k"]);
    for (const v of document.querySelectorAll<HTMLElement>("[data-var]"))
      expect(v.getAttribute("style")).toContain("light-dark(rgb(227, 98, 9)");
  });

  it("leaves no tab stop inside a command row: its highlighted code takes no focus of its own", async () => {
    const command = "ls -la";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "ls",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const row = screen.getByRole("button", { name: /show the response/ });
    await waitFor(() => expect(row.querySelector("pre.shiki")).not.toBeNull(), {
      timeout: 4000,
    });
    expect(row.querySelector("[tabindex]")).toBeNull();
  });

  it("names a skill call by its skill, and shows what it loaded in place of the message that carried it", async () => {
    const body =
      "Base directory for this skill: /repo/.claude/skills/api\n\n# API conventions\n\nRoutes live in `src/routes`.";
    const run = doc([
      agent([
        {
          action_id: "skill",
          name: "Skill",
          arguments: { skill: "api", args: "health" },
          canonical: {
            type: "skill_activate",
            skill_activate: { skill_name: "api" },
          },
          output: [{ type: "text", text: "Launching skill: api" }],
        },
      ]),
      { source: "system", content: [{ type: "text", text: body }] },
    ]);
    run.trajectories[0]!.trajectory.agent!.skills = [
      { name: "api", description: "How the API is laid out." },
    ];
    render(<TrajectoryTranscript document={run} />);

    expect(screen.queryByText(/Base directory for this skill/)).toBeNull();
    fireEvent.click(screen.getByText("Skill"));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("How the API is laid out.")).toBeTruthy();
    expect(within(dialog).getByText("health")).toBeTruthy();
    expect(within(dialog).getByText("API conventions")).toBeTruthy();
    expect(dialog.textContent).not.toContain("Base directory");
    expect(dialog.textContent).not.toContain("Launching skill");
    expect(dialog.textContent).not.toContain('"skill"');
  });

  it("shows flat arguments as name: value rows, and nested ones as JSON", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "flat",
              name: "Frobnicate",
              arguments: { title: "Fix it", count: 2 },
            },
            {
              action_id: "nested",
              name: "Twiddle",
              arguments: { where: { path: "src" } },
            },
          ]),
        ])}
      />,
    );

    fireEvent.click(screen.getByText("Frobnicate"));
    const flat = await screen.findByRole("dialog");
    expect(
      [...flat.querySelectorAll("dt, dd")].map((cell) => cell.textContent),
    ).toEqual(["title", "Fix it", "count", "2"]);
    expect(flat.textContent).not.toContain("{");

    fireEvent.click(screen.getByText("Frobnicate"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByText("Twiddle"));
    const nested = await screen.findByRole("dialog");
    expect(nested.querySelector("dl")).toBeNull();
    await waitFor(() => expect(nested.textContent).toContain('"path": "src"'), {
      timeout: 4000,
    });
  });

  it("strikes through a recorded command that never ran, and opens the call as a terminal", async () => {
    const command = "pnpm build && pnpm test && echo ok";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "bash",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 1 } },
              output: [{ type: "text", text: "1 failed" }],
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    { text: "pnpm build", exit_code: 0, stdout: "built" },
                    {
                      text: "pnpm test",
                      exit_code: 1,
                      stdout: "",
                      stderr: "1 failed",
                    },
                  ],
                },
              },
            },
          ]),
        ])}
      />,
    );

    const row = document.querySelector(
      '[data-slot="trajectory-transcript-command"]',
    )!;
    expect(row.getAttribute("data-status")).toBe("failed");
    const lines = await screen.findAllByText(
      (_, element) => element?.hasAttribute("data-command-line") ?? false,
      {},
      { timeout: 5000 },
    );
    expect(
      lines.map((line) => line.textContent?.replace(/\u2060/g, "")),
    ).toEqual(["pnpm build &&", "  pnpm test &&", "  echo ok"]);
    const struck = (line: HTMLElement) =>
      [...line.querySelectorAll<HTMLElement>("span")]
        .filter((span) => span.style.textDecoration.includes("line-through"))
        .map((span) => span.textContent)
        .join("")
        .replace(/\u2060/g, "");
    expect(struck(lines[2]!)).toBe("echo ok");
    expect(lines[2]!.style.opacity).toBe("0.45");
    expect(struck(lines[1]!)).toBe("");

    fireEvent.click(row);
    const dialog = await screen.findByRole("dialog");
    const terminal = dialog.querySelector(
      '[data-slot="trajectory-transcript-terminal"]',
    )!;
    expect(dialog.getAttribute("aria-label")).toBe(`Response: ${command}`);
    expect(terminal.textContent).toContain("$");
    expect(within(dialog).getByText("1 failed")).toBeTruthy();
    expect(within(dialog).getByText("exit 1")).toBeTruthy();
  });

  it("opens a run's links in a new tab, and drops other schemes and raw HTML", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent(
            [],
            "See [docs](https://example.com/a), [bad](javascript:alert(1)), [mail](mailto:a@b.c) <b>raw</b>",
          ),
        ])}
      />,
    );
    const docs = screen.getByText("docs").closest("a")!;
    expect(docs.getAttribute("href")).toBe("https://example.com/a");
    expect(docs.getAttribute("target")).toBe("_blank");
    expect(docs.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByText("bad").closest("a")).toBeNull();
    expect(screen.getByText("mail").closest("a")!.getAttribute("href")).toBe(
      "mailto:a@b.c",
    );
    expect(document.querySelector("b")).toBeNull();
  });

  it("shows a run's images as links, never loading them", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([], "![pixel](https://example.com/p.png) ![local](./a.png)"),
        ])}
      />,
    );
    expect(document.querySelector("img")).toBeNull();
    const pixel = screen.getByText("pixel").closest("a")!;
    expect(pixel.getAttribute("href")).toBe("https://example.com/p.png");
    expect(pixel.getAttribute("target")).toBe("_blank");
    expect(screen.getByText("local").closest("a")).toBeNull();
  });

  it("shows an image inside a link as text, not a second link", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent(
            [],
            "[![badge](https://example.com/b.svg)](https://example.com) [![](https://example.com/c.svg)](https://example.com/c)",
          ),
        ])}
      />,
    );
    expect(document.querySelector("a a")).toBeNull();
    expect(screen.getByText("badge").closest("a")!.getAttribute("href")).toBe(
      "https://example.com",
    );
    expect(screen.getByText("image").closest("a")!.getAttribute("href")).toBe(
      "https://example.com/c",
    );
  });

  it("shows a background subagent by its description, type and a status chip, its result first, never its launch receipt", async () => {
    // As Claude Code records an Agent call with run_in_background, and the notification that it finished.
    const launch: Action = {
      action_id: "toolu_01MZMY3s1BsELbBLoZ92cY8j",
      name: "Agent",
      arguments: {
        description: "Fix the parser",
        subagent_type: "general-purpose",
        prompt: Array.from({ length: 20 }, (_, i) => `Step ${i + 1}.`).join(
          "\n\n",
        ),
        run_in_background: "true",
      },
      // Started 65 seconds ago.
      start_time: new Date(Date.now() - 65_000).toISOString(),
      output: [
        {
          type: "text",
          text: "Async agent launched successfully. (This tool result is internal metadata — never quote or paste any part of it, including the agentId below, into a user-facing reply.)\nagentId: a096a2e26d02dc57a (internal ID - do not mention to user.)\nThe agent is working in the background.\noutput_file: /private/tmp/claude-501/x/tasks/a096a2e26d02dc57a.output",
        },
      ],
    };
    const finished: Step = {
      source: "system",
      start_time: new Date(Date.now() + 120_000).toISOString(),
      content: [
        {
          type: "text",
          text: '<task-notification>\n<task-id>a096a2e26d02dc57a</task-id>\n<tool-use-id>toolu_01MZMY3s1BsELbBLoZ92cY8j</tool-use-id>\n<status>completed</status>\n<summary>Agent "Fix the parser" finished</summary>\n<result>The parser **handles** empty input now.</result>\n</task-notification>',
        },
      ],
    };
    const { rerender } = render(
      <TrajectoryTranscript document={doc([agent([launch])])} />,
    );
    const row = () =>
      document.querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-call"] button',
      )!;
    const chip = () =>
      row().querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-task-state"]',
      )!;
    // Its title and type, then a chip: running, for how long so far.
    expect(row().textContent).toMatch(
      /^Task Fix the parsergeneral-purposerunning · 1m 0[56]s$/,
    );
    expect(chip().dataset["state"]).toBe("running");
    fireEvent.click(row());
    let dialog = await screen.findByRole("dialog");
    // The result leads (none yet), then the brief, folded, unfolding on a click on it.
    const headings = () =>
      [...dialog.querySelectorAll("h3")].map((h) => h.textContent);
    expect(headings()).toEqual(["Result", "Brief"]);
    expect(dialog.textContent).toContain("Still running");
    const prompt = within(dialog)
      .getAllByRole("button")
      .find((b) => b.getAttribute("aria-expanded") === "false");
    expect(prompt?.textContent).toContain("Step 1.");
    expect(dialog.textContent).not.toMatch(/Async agent|agentId|output_file/);
    fireEvent.click(row());

    rerender(
      <TrajectoryTranscript document={doc([agent([launch]), finished])} />,
    );
    // Done, after the time from its start to the notification.
    expect(row().textContent).toBe(
      "Task Fix the parsergeneral-purposedone · 3m 05s",
    );
    expect(chip().dataset["state"]).toBe("done");
    fireEvent.click(row());
    dialog = await screen.findByRole("dialog");
    expect(headings()).toEqual(["Result", "Brief"]);
    expect(within(dialog).getByText("handles").tagName).toBe("STRONG");
    expect(dialog.textContent).not.toMatch(/Async agent|agentId|output_file/);
    // The notification points back at the call, its result not shown again.
    const notice = screen.getByRole("listitem", { name: "Task notification" });
    expect(notice.textContent).toContain('Agent "Fix the parser" finished');
    expect(
      within(notice).getByRole("button", { name: "Show call" }),
    ).toBeTruthy();
    expect(notice.textContent).not.toContain("handles");
  });

  it("names TaskStop and ListAgents calls by what they did", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "start",
              name: "Agent",
              arguments: { description: "Fix the parser", prompt: "Go." },
              output: [
                {
                  type: "text",
                  text: "Async agent launched successfully.\nagentId: a096a2e26d02dc57a",
                },
              ],
            },
            {
              action_id: "stop",
              name: "TaskStop",
              arguments: { task_id: "a096a2e26d02dc57a" },
              output: [
                {
                  type: "text",
                  text: '{"message":"Successfully stopped task"}',
                },
              ],
            },
            { action_id: "list", name: "ListAgents", arguments: {} },
          ]),
        ])}
      />,
    );
    expect(
      [
        ...document.querySelectorAll(
          '[data-slot="trajectory-transcript-call"] > button',
        ),
      ].map((b) => b.textContent),
    ).toEqual([
      "Task Fix the parserrunning",
      "Stop Fix the parser",
      "List agents",
    ]);
  });

  it("renders a heredoc overwriting an existing file as an inline diff when before is recorded", async () => {
    const command =
      'cat > vite.config.ts <<\'EOF\'\nimport { alto } from "@alto-os/sdk/vite";\nimport react from "@vitejs/plugin-react";\nexport default { plugins: [react(), alto()] };\nEOF';
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "heredoc",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    {
                      text: command,
                      exit_code: 0,
                      redirects: [
                        {
                          path: "vite.config.ts",
                          mode: "write",
                          fd: "stdout",
                          bytes: 138,
                          before:
                            'import react from "@vitejs/plugin-react";\nexport default { plugins: [react()] };\n',
                        },
                      ],
                    },
                  ],
                },
              },
            },
          ]),
        ])}
      />,
    );

    const diffLines = await screen.findAllByText(
      (_, element) => element?.hasAttribute("data-diff-line") ?? false,
      {},
      { timeout: 5000 },
    );
    expect(
      diffLines.map((line) => [
        line.getAttribute("data-diff-line"),
        (line.textContent ?? "").replace(/[\u200B\u2060]/g, ""),
      ]),
    ).toEqual([
      ["add", 'import { alto } from "@alto-os/sdk/vite";'],
      ["context", 'import react from "@vitejs/plugin-react";'],
      ["del", "export default { plugins: [react()] };"],
      ["add", "export default { plugins: [react(), alto()] };"],
    ]);
  });

  it("fades read-only commands per statement and illuminates all on terminal icon hover", async () => {
    const command = "ls -a && pnpm add zod 2>&1 | tail -20";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "mixed",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    { text: "ls -a", exit_code: 0, stdout: "package.json\n" },
                    { text: "pnpm add zod 2>&1", exit_code: 0 },
                    { text: "tail -20", exit_code: 0, stdout: "Done\n" },
                  ],
                },
              },
            },
          ]),
        ])}
      />,
    );

    const lines = await screen.findAllByText(
      (_, element) => element?.hasAttribute("data-command-line") ?? false,
      {},
      { timeout: 5000 },
    );
    // ls -a (read, idx 0) and tail -20 (read, idx 2) fade; pnpm add zod (edit, idx 1) stays full brightness.
    expect(lines[0]!.style.opacity).toContain("--st-0");
    expect(lines[1]!.style.opacity).toBe("");
    expect(lines[2]!.style.opacity).toContain("--st-2");

    // Hovering the terminal icon illuminates all statements in the call (--st-all: 1).
    const row = document.querySelector(
      '[data-slot="trajectory-transcript-command"]',
    )!;
    const icon = row.querySelector("span")!;
    fireEvent.mouseEnter(icon);
    const wrapper = row.querySelectorAll("span")[1] as HTMLElement;
    expect(wrapper.style.getPropertyValue("--st-all")).toBe("1");
    fireEvent.mouseLeave(icon);
    expect(wrapper.style.getPropertyValue("--st-all")).toBe("");
  });

  it("shows Piped to <next> instead of No output when a piped command has no direct output", async () => {
    const command = "pnpm build 2>&1 | tail -20";
    const origCreateRange = document.createRange.bind(document);
    let call = 0;
    document.createRange = () => {
      const range = origCreateRange();
      range.getClientRects = () => {
        const top = (call++ % 2) * 20;
        return [new DOMRect(0, top, 120, 20)] as unknown as DOMRectList;
      };
      return range;
    };
    try {
      render(
        <TrajectoryTranscript
          document={doc([
            agent([
              {
                action_id: "pipe",
                name: "Bash",
                arguments: { command },
                canonical: { shell_command: { command, exit_code: 0 } },
                extensions: {
                  [BAKEOFF_NAMESPACE]: {
                    commands: [
                      { text: "pnpm build 2>&1", exit_code: 0 },
                      { text: "tail -20", exit_code: 0, stdout: "built\n" },
                    ],
                  },
                },
              },
            ]),
          ])}
        />,
      );

      await screen.findAllByText(
        (_, element) => element?.hasAttribute("data-command-line") ?? false,
        {},
        { timeout: 5000 },
      );
      const row = document.querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-command"]',
      )!;
      await waitFor(() => {
        expect(row.querySelectorAll("[data-statement]").length).toBeGreaterThan(
          0,
        );
      });
      fireEvent.click(row, { detail: 1, clientX: 20, clientY: 10 });
      const dialog = await screen.findByRole("dialog");
      expect(dialog.textContent).toContain("Piped to tail -20");
    } finally {
      document.createRange = origCreateRange;
    }
  });

  it("keeps mutating flags and unspaced redirects at full brightness, and avoids double-fading unrecorded read icons", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "unrecorded-read",
              name: "Bash",
              arguments: { command: "ls -la" },
              canonical: { shell_command: { command: "ls -la", exit_code: 0 } },
            },
            {
              action_id: "nospace-redir",
              name: "Bash",
              arguments: { command: "ls>out.txt" },
              canonical: {
                shell_command: { command: "ls>out.txt", exit_code: 0 },
              },
            },
            {
              action_id: "find-delete",
              name: "Bash",
              arguments: { command: "find . -name '*.tmp' -delete" },
              canonical: {
                shell_command: {
                  command: "find . -name '*.tmp' -delete",
                  exit_code: 0,
                },
              },
            },
            {
              action_id: "git-branch-delete",
              name: "Bash",
              arguments: { command: "git branch -D old" },
              canonical: {
                shell_command: { command: "git branch -D old", exit_code: 0 },
              },
            },
          ]),
        ])}
      />,
    );

    const rows = document.querySelectorAll<HTMLElement>(
      '[data-slot="trajectory-transcript-command"]',
    );
    // Unrecorded read row fades on the button only, not a second time on its icon.
    expect(rows[0]!.className).toContain("opacity-[0.48]");
    expect(rows[0]!.querySelector("span")!.className).not.toContain(
      "opacity-[0.48]",
    );
    // Mutating commands stay bright.
    expect(rows[1]!.className).not.toContain("opacity-[0.48]");
    expect(rows[2]!.className).not.toContain("opacity-[0.48]");
    expect(rows[3]!.className).not.toContain("opacity-[0.48]");
  });

  it("skips inline diff for unquoted heredocs with shell expansion, and illuminates recorded read lines on focus", async () => {
    const command = "cat > out.txt <<EOF\nhello $USER\nEOF";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "expanding",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    {
                      text: command,
                      exit_code: 0,
                      redirects: [
                        {
                          path: "out.txt",
                          mode: "write",
                          fd: "stdout",
                          before: "hello world\n",
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              action_id: "read-focus",
              name: "Bash",
              arguments: { command: "ls -a" },
              canonical: { shell_command: { command: "ls -a", exit_code: 0 } },
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [{ text: "ls -a", exit_code: 0, stdout: "a\n" }],
                },
              },
            },
          ]),
        ])}
      />,
    );

    await screen.findAllByText(
      (_, element) => element?.hasAttribute("data-command-line") ?? false,
      {},
      { timeout: 5000 },
    );
    expect(document.querySelectorAll("[data-diff-line]").length).toBe(0);

    const rows = document.querySelectorAll<HTMLElement>(
      '[data-slot="trajectory-transcript-command"]',
    );
    const readRow = rows[1]!;
    const wrapper = readRow.querySelectorAll("span")[1] as HTMLElement;
    fireEvent.focus(readRow);
    expect(wrapper.style.getPropertyValue("--st-all")).toBe("1");
    fireEvent.blur(readRow);
    expect(wrapper.style.getPropertyValue("--st-all")).toBe("");
  });

  it("renders new-file heredocs (before: '') as all-added diffs and wraps all heredoc bodies uniformly", async () => {
    const newCmd =
      "cat > new.ts <<'EOF'\nexport const a = 1;\nexport const b = 2;\nEOF";
    const plainCmd = "cat > unknown.ts <<'EOF'\nexport const c = 3;\nEOF";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "new-file",
              name: "Bash",
              arguments: { command: newCmd },
              canonical: { shell_command: { command: newCmd, exit_code: 0 } },
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    {
                      text: newCmd,
                      exit_code: 0,
                      redirects: [
                        {
                          path: "new.ts",
                          mode: "write",
                          fd: "stdout",
                          bytes: 40,
                          before: "",
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              action_id: "plain-file",
              name: "Bash",
              arguments: { command: plainCmd },
              canonical: { shell_command: { command: plainCmd, exit_code: 0 } },
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    {
                      text: plainCmd,
                      exit_code: 0,
                      redirects: [
                        {
                          path: "unknown.ts",
                          mode: "write",
                          fd: "stdout",
                          bytes: 20,
                        },
                      ],
                    },
                  ],
                },
              },
            },
          ]),
        ])}
      />,
    );

    const diffLines = await screen.findAllByText(
      (_, element) => element?.hasAttribute("data-diff-line") ?? false,
      {},
      { timeout: 5000 },
    );
    expect(
      diffLines.map((line) => [
        line.getAttribute("data-diff-line"),
        (line.textContent ?? "").replace(/[\u200B\u2060]/g, ""),
      ]),
    ).toEqual([
      ["add", "export const a = 1;"],
      ["add", "export const b = 2;"],
    ]);

    // Both diff and non-diff heredoc bodies use the same body wrapper so hover boxes match.
    const bodies = document.querySelectorAll("[data-body-from]");
    expect(bodies.length).toBe(2);
    expect(bodies[1]!.querySelectorAll("[data-diff-line]").length).toBe(0);
  });

  it("draws an Edit hunk's indent guides on its code, its shared indentation and all", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "indented",
              name: "Edit",
              arguments: {
                file_path: "/repo/a.ts",
                old_string: "    if (a) {\n      b();\n    }",
                new_string: "    if (a) {\n      c();\n    }",
              },
              output: [{ type: "text", text: "Updated." }],
            },
          ]),
        ])}
      />,
    );
    const lines = () => [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="trajectory-transcript-diff"] [data-diff-line]',
      ),
    ];
    await waitFor(() => expect(lines().length).toBe(4), { timeout: 4000 });
    // Each line's own guide (the diff's colour) at 0; the `if` block's code guide under its `if`: the text from
    // column 2, the hunk's 4 shared spaces, then column 0 of the code.
    const guides = (line: HTMLElement) =>
      [...line.querySelectorAll<HTMLElement>(".w-px")]
        .map((g) => g.style.left)
        .filter((left) => left !== "0px");
    const [first, removed, added, last] = lines();
    expect(guides(first!)).toEqual([]);
    expect(guides(removed!)).toEqual(["6ch"]);
    expect(guides(added!)).toEqual(["6ch"]);
    expect(guides(last!)).toEqual([]);
  });

  it("renders inline diffs for Edit, MultiEdit, Write, and apply_patch, and omits them for failed edits", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "edit-ok",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/server.ts",
                old_string: "users(app);\nbilling(app);",
                new_string: "users(app);\nbilling(app);\nhealth(app);",
              },
              output: [{ type: "text", text: "Updated." }],
            },
            {
              action_id: "multi-edit",
              name: "MultiEdit",
              arguments: {
                file_path: "/repo/README.md",
                edits: [
                  { old_string: "Hono 3", new_string: "Hono 4" },
                  { old_string: "v1", new_string: "v2" },
                ],
              },
              output: [{ type: "text", text: "Updated." }],
            },
            {
              action_id: "write-new",
              name: "Write",
              arguments: {
                file_path: "/repo/src/hello.ts",
                content: "export const hi = 1;\nexport const bye = 2;\n",
              },
              output: [{ type: "text", text: "Created." }],
            },
            {
              action_id: "patch",
              name: "apply_patch",
              arguments: { file_path: "/repo/src/patch.ts" },
              canonical: {
                file_write: {
                  path: "/repo/src/patch.ts",
                  operation: "edit",
                  diff: "--- a/src/patch.ts\n+++ b/src/patch.ts\n@@ -1,2 +1,2 @@\n-old();\n+next();\n keep();",
                },
              },
              output: [{ type: "text", text: "Patched." }],
            },
            {
              action_id: "edit-fail",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/missing.ts",
                old_string: "a",
                new_string: "b",
              },
              errored: true,
              error: { message: "old_string not found" },
            },
          ]),
        ])}
      />,
    );

    const calls = document.querySelectorAll<HTMLElement>(
      '[data-slot="trajectory-transcript-call"]',
    );
    await waitFor(
      () => {
        expect(
          calls[0]!.querySelectorAll("[data-diff-line]").length,
        ).toBeGreaterThan(0);
        expect(
          calls[1]!.querySelectorAll("[data-diff-line]").length,
        ).toBeGreaterThan(0);
        expect(
          calls[2]!.querySelectorAll("[data-diff-line]").length,
        ).toBeGreaterThan(0);
        expect(
          calls[3]!.querySelectorAll("[data-diff-line]").length,
        ).toBeGreaterThan(0);
      },
      { timeout: 5000 },
    );

    const linesOfCall = (el: HTMLElement) =>
      [...el.querySelectorAll("[data-diff-line]")].map((line) => [
        line.getAttribute("data-diff-line"),
        (line.textContent ?? "").replace(/[\u200B\u2060]/g, ""),
      ]);

    expect(linesOfCall(calls[0]!)).toEqual([
      ["context", "users(app);"],
      ["context", "billing(app);"],
      ["add", "health(app);"],
    ]);
    expect(linesOfCall(calls[1]!)).toEqual([
      ["del", "Hono 3"],
      ["add", "Hono 4"],
      ["del", "v1"],
      ["add", "v2"],
    ]);
    expect(linesOfCall(calls[2]!)).toEqual([
      ["add", "export const hi = 1;"],
      ["add", "export const bye = 2;"],
    ]);
    expect(linesOfCall(calls[3]!)).toEqual([
      ["del", "old();"],
      ["add", "next();"],
      ["context", "keep();"],
    ]);
    expect(
      calls[4]!.querySelector('[data-slot="trajectory-transcript-diff"]'),
    ).toBeNull();
  });

  it("collapses long inline diffs and toggles expansion without opening the response popover", async () => {
    const content = Array.from(
      { length: 20 },
      (_, i) => `export const line${i + 1} = ${i + 1};`,
    ).join("\n");
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "long-write",
              name: "Write",
              arguments: {
                file_path: "/repo/src/long.ts",
                content,
              },
              output: [{ type: "text", text: "Created." }],
            },
          ]),
        ])}
      />,
    );

    const toggle = screen.getByRole("button", { name: "Show 12 more lines" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await waitFor(
      () => {
        expect(document.querySelectorAll("[data-diff-line]").length).toBe(8);
      },
      { timeout: 5000 },
    );

    fireEvent.click(toggle);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Show less" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    await waitFor(
      () => {
        expect(document.querySelectorAll("[data-diff-line]").length).toBe(20);
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Show less" }));
    await waitFor(
      () => {
        expect(document.querySelectorAll("[data-diff-line]").length).toBe(8);
      },
      { timeout: 5000 },
    );
  });

  it("keeps badge counts aligned with LCS inline diffs, parses Codex apply_patch input with -- lines, and renders unknown Writes as plain context", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "middle-unchanged",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/a.ts",
                old_string: "a\nb\nc",
                new_string: "x\nb\ny",
              },
              output: [{ type: "text", text: "Updated." }],
            },
            {
              action_id: "codex-patch",
              name: "apply_patch",
              arguments: {
                input:
                  "*** Begin Patch\n*** Update File: src/query.sql\n@@\n--- old comment\n+++ new comment\n SELECT 1;\n*** End Patch",
              },
              output: [{ type: "text", text: "Patched." }],
            },
            {
              action_id: "write-overwrite",
              name: "Write",
              arguments: {
                file_path: "/repo/src/existing.ts",
                content: "export const v = 2;\n",
              },
              output: [{ type: "text", text: "The file has been updated." }],
            },
            {
              action_id: "noop-edit",
              name: "Edit",
              arguments: {
                file_path: "/repo/src/same.ts",
                old_string: "same",
                new_string: "same",
              },
              output: [{ type: "text", text: "Updated." }],
            },
          ]),
        ])}
      />,
    );

    const calls = document.querySelectorAll<HTMLElement>(
      '[data-slot="trajectory-transcript-call"]',
    );
    expect(calls[0]!.querySelector("button")!.textContent).toBe(
      "Edit src/a.ts+2 −2",
    );
    expect(calls[1]!.querySelector("button")!.textContent).toContain("+1 −1");

    await waitFor(
      () => {
        expect(calls[0]!.querySelectorAll("[data-diff-line]").length).toBe(5);
        expect(calls[1]!.querySelectorAll("[data-diff-line]").length).toBe(3);
        expect(calls[2]!.querySelectorAll("[data-diff-line]").length).toBe(1);
      },
      { timeout: 5000 },
    );

    const linesOfCall = (el: HTMLElement) =>
      [...el.querySelectorAll("[data-diff-line]")].map((line) => [
        line.getAttribute("data-diff-line"),
        (line.textContent ?? "").replace(/[\u200B\u2060]/g, ""),
      ]);

    expect(linesOfCall(calls[1]!)).toEqual([
      ["del", "-- old comment"],
      ["add", "++ new comment"],
      ["context", "SELECT 1;"],
    ]);
    expect(linesOfCall(calls[2]!)).toEqual([
      ["context", "export const v = 2;"],
    ]);
    expect(
      calls[3]!.querySelector('[data-slot="trajectory-transcript-diff"]'),
    ).toBeNull();
  });

  it("reads a plain multi-file diff's later headers as headers, not changes", async () => {
    const diff = [
      "diff -ru a/x.ts b/x.ts",
      "--- a/x.ts",
      "+++ b/x.ts",
      "@@ -1 +1 @@",
      "-a();",
      "+b();",
      "--- a/y.ts",
      "+++ b/y.ts",
      "@@ -1 +1,2 @@",
      " c();",
      "+d();",
    ].join("\n");
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "two-files",
              name: "apply_patch",
              arguments: { input: diff },
            },
          ]),
        ])}
      />,
    );
    const call = document.querySelector<HTMLElement>(
      '[data-slot="trajectory-transcript-call"]',
    )!;
    expect(call.querySelector("button")!.textContent).toContain("+2");
    expect(call.querySelector("button")!.textContent).toContain("−1");
    await waitFor(
      () => {
        expect(call.querySelectorAll("[data-diff-line]").length).toBe(4);
      },
      { timeout: 5000 },
    );
    expect(
      [...call.querySelectorAll("[data-diff-line]")].map((line) => [
        line.getAttribute("data-diff-line"),
        (line.textContent ?? "").replace(/[\u200B\u2060]/g, ""),
      ]),
    ).toEqual([
      ["del", "a();"],
      ["add", "b();"],
      ["context", "c();"],
      ["add", "d();"],
    ]);
  });

  it("strikes through only double tildes", () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent(
            [],
            "Read ~/code/alto and ~/code/x, about ~5 min; ~~dropped~~.",
          ),
        ])}
      />,
    );
    const struck = [...document.querySelectorAll("del")].map(
      (el) => el.textContent,
    );
    expect(struck).toEqual(["dropped"]);
  });

  it("shows a SendMessage call as a message to the agent it started", async () => {
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "start",
              name: "Agent",
              arguments: {
                description: "Fix the parser",
                prompt: "Fix it.",
              },
              output: [
                {
                  type: "text",
                  text: "Async agent launched successfully.\nagentId: a8eb09a5f12a0a93d (internal ID)",
                },
              ],
            },
            {
              action_id: "send",
              name: "SendMessage",
              arguments: {
                to: "a8eb09a5f12a0a93d",
                summary: "Add a test",
                message: "Please add a **test** for it.",
                type: "message",
              },
              output: [
                {
                  type: "text",
                  text: '{"success":true,"message":"Message queued for delivery to a8eb09a5f12a0a93d at its next tool round."}',
                },
              ],
            },
          ]),
        ])}
      />,
    );
    const calls = document.querySelectorAll<HTMLElement>(
      '[data-slot="trajectory-transcript-call"]',
    );
    const row = calls[1]!.querySelector("button")!;
    expect(row.textContent).toBe("Message to Fix the parserAdd a test");
    fireEvent.click(row);
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Message to Fix the parser");
    expect(dialog.textContent).toContain("Add a test");
    expect(dialog.querySelector("strong")?.textContent).toBe("test");
    expect(dialog.textContent).toContain("Queued for its next step");
    expect(dialog.querySelector("details")?.open).toBe(false);
  });

  it("runs a pipeline's guide beside its first command's wrapped rows", async () => {
    const command =
      'board step add X "a long title" --type user.choose 2>&1 | tail -1';
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "pipe",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const guidesOn = (line: string) =>
      [
        ...document.querySelectorAll<HTMLElement>(
          `[data-command-line="${line}"] > .w-px`,
        ),
      ]
        .filter((guide) => guide.style.left === "0ch")
        .map((guide) => guide.style.top);
    await waitFor(
      () => {
        expect(guidesOn("0")).toEqual(["1lh"]);
      },
      { timeout: 4000 },
    );
    expect(guidesOn("1")).toEqual(["0px"]);
  });

  it("draws a heredoc's body under its command, its own columns kept, wrapping, its closing word at the command's level", async () => {
    const command =
      "cd /w && python3 - <<'EOF'\nfor a in b:\n  print(a); print(b)\nEOF\nls";
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "py",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
            },
          ]),
        ])}
      />,
    );
    const line = (n: number) =>
      document.querySelector<HTMLElement>(`[data-command-line="${n}"]`);
    await waitFor(() => expect(line(4)).not.toBeNull(), { timeout: 4000 });
    // The `&&` chain's guide runs from the python3 line through its body to EOF: at the command's column 0, which
    // inside the body's block (2 in, 2 of padding) is 4 columns left of its lines. The loop's body, 2 in, has its
    // own guide at the loop's column.
    const lefts = (n: number) =>
      [...line(n)!.querySelectorAll<HTMLElement>(".w-px")].map(
        (guide) => guide.style.left,
      );
    expect(lefts(1)).toEqual(["0ch"]);
    expect(lefts(2)).toEqual(["-4ch"]);
    expect(lefts(3)).toEqual(["-4ch", "0ch"]);
    expect(lefts(4)).toEqual(["0ch"]);
    for (const n of [2, 3, 4])
      expect(line(n)!.style.paddingInlineStart).toMatch(/^\d+ch$/);
    expect(line(3)!.textContent!.replace(/[\u200B\u2060]/g, "")).toBe(
      "  print(a); print(b)",
    );
    expect(line(3)!.style.paddingInlineStart).toBe("6ch");
    // EOF hangs from the python3 line's column, 2.
    expect(line(4)!.style.paddingInlineStart).toBe("6ch");
    const body = document.querySelector<HTMLElement>('[data-body-from="2"]')!;
    expect(body.style.marginInlineStart).toBe("2ch");
    expect(body.className).toContain("border-s");
    expect(body.className).not.toContain("overflow-x-auto");
    expect(body.firstElementChild!.className).toContain(
      "[&_pre]:whitespace-pre-wrap!",
    );
    // The next command starts back at its own column.
    expect(line(5)!.style.paddingInlineStart).toBe("4ch");
  });

  it("says what became of each message, and reads a canonical-only prompt", async () => {
    const send = (
      action_id: string,
      text: string,
      args: Record<string, unknown> = { to: "a1", message: "Hi." },
    ) => ({
      action_id,
      name: "SendMessage",
      arguments: args,
      output: [{ type: "text" as const, text }],
    });
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            send("delivered", '{"success":true,"message":"Sent."}'),
            send(
              "resumed",
              '{"success":true,"message":"Resuming agent a1","resumedAgentId":"a1"}',
            ),
            send("failed", '{"success":false,"message":"No such agent a1"}'),
            {
              action_id: "split",
              name: "SendMessage",
              arguments: { to: "a1", message: "Hi." },
              output: [
                { type: "text", text: '{"success":fa' },
                { type: "text", text: 'lse,"message":"Agent a1 is gone"}' },
              ],
            },
            {
              action_id: "pending",
              name: "SendMessage",
              arguments: { to: "a0681fdfebbf4f8f4", message: "Still going?" },
            },
            send("broadcast", '{"success":true}', {
              type: "broadcast",
              message: "All stop.",
            }),
            {
              action_id: "canonical",
              name: "Task",
              arguments: {},
              canonical: {
                subagent: { agent_name: "reviewer", prompt: "Review **it**." },
              },
            },
          ]),
        ])}
      />,
    );
    const calls = document.querySelectorAll<HTMLElement>(
      '[data-slot="trajectory-transcript-call"]',
    );
    const open = async (i: number) => {
      fireEvent.click(calls[i]!.querySelector("button")!);
      const dialog = await screen.findByRole("dialog");
      const text = dialog.textContent;
      fireEvent.keyDown(dialog, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      return text;
    };
    expect(await open(0)).toContain("Delivered");
    expect(await open(1)).toContain("Resumed it with the message");
    expect(await open(2)).toContain("No such agent a1");
    expect(await open(3)).toContain("Agent a1 is gone");
    const pending = await open(4);
    expect(pending).toContain("No result recorded");
    expect(pending).not.toContain("Sent");
    expect(calls[4]!.querySelector("button")!.textContent).toBe(
      "Message to a0681fd",
    );
    expect(calls[5]!.querySelector("button")!.textContent).toBe("Broadcast");
    const task = await open(6);
    expect(task).toContain("reviewer");
    expect(task).toContain("Review it.");
  });

  it("shows a message inline, named by the converter when its agent isn't loaded", async () => {
    const long = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}.`).join(
      "\n\n",
    );
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "send",
              name: "SendMessage",
              arguments: { to: "ac98094a0686948eb", message: long },
              extensions: {
                "com.assistant-ui.message": { to_name: "Review+merge #11385" },
              },
            },
          ]),
        ])}
      />,
    );
    const call = document.querySelector<HTMLElement>(
      '[data-slot="trajectory-transcript-call"]',
    )!;
    expect(call.querySelector("button")!.textContent).toBe(
      "Message to Review+merge #11385",
    );
    expect(call.textContent).toContain("Line 1.");
    // No "Show all": the folded text itself unfolds on a click, and folds again, as a thinking summary does.
    expect(within(call).queryByText("Show all")).toBeNull();
    const folded = [
      ...call.querySelectorAll<HTMLElement>('[role="button"]'),
    ].find((b) => b.textContent!.includes("Line 1."))!;
    expect(folded.tabIndex).toBe(0);
    expect(folded.getAttribute("aria-expanded")).toBe("false");
    expect(folded.style.maxHeight).toBe("3lh");
    fireEvent.click(folded);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(folded.getAttribute("aria-expanded")).toBe("true");
    expect(folded.style.maxHeight).toBe("");
    fireEvent.keyDown(folded, { key: "Enter" });
    expect(folded.getAttribute("aria-expanded")).toBe("false");
    // No rule beside it.
    expect(folded.parentElement!.className).not.toContain("border-s");
    // Unfolded, text selected in it (a drag-select ends in a click) keeps it open.
    fireEvent.click(folded);
    expect(folded.getAttribute("aria-expanded")).toBe("true");
    const selection = window.getSelection()!;
    const range = document.createRange();
    range.selectNodeContents(within(folded).getByText(/Line 1\./));
    selection.removeAllRanges();
    selection.addRange(range);
    fireEvent.click(folded);
    expect(folded.getAttribute("aria-expanded")).toBe("true");
    selection.removeAllRanges();
    fireEvent.click(folded);
    expect(folded.getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps a turn's row when earlier steps are added above it", () => {
    const step = (step_id: number, source: "user" | "agent", text: string) =>
      ({
        step_id,
        source,
        content: [{ type: "text", text }],
      }) as Step;
    const later = [
      step(5, "user", "Later question"),
      step(6, "agent", "Later answer"),
    ];
    const { rerender } = render(<TrajectoryTranscript document={doc(later)} />);
    const prompt = screen.getByText("Later question").closest("li");
    const answer = screen.getByText("Later answer").closest("li");
    rerender(
      <TrajectoryTranscript
        document={doc([
          step(3, "user", "Earlier question"),
          step(4, "agent", "Earlier answer"),
          ...later,
        ])}
      />,
    );
    expect(screen.getByText("Later question").closest("li")).toBe(prompt);
    expect(screen.getByText("Later answer").closest("li")).toBe(answer);
  });

  it("keeps an agent turn's row when earlier agent steps join it", () => {
    const step = (step_id: number, text: string) =>
      ({
        step_id,
        source: "agent",
        content: [{ type: "text", text }],
      }) as Step;
    const { rerender } = render(
      <TrajectoryTranscript
        document={doc([step(5, "Fifth"), step(6, "Sixth")])}
      />,
    );
    const row = screen.getByText("Sixth").closest('li[aria-label="Agent"]');
    rerender(
      <TrajectoryTranscript
        document={doc([step(4, "Fourth"), step(5, "Fifth"), step(6, "Sixth")])}
      />,
    );
    expect(screen.getByText("Sixth").closest('li[aria-label="Agent"]')).toBe(
      row,
    );
    expect(row!.textContent).toContain("Fourth");
  });

  it("shows each task notification as one row, in order, linked to its call", async () => {
    const result = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}.`).join(
      "\n\n",
    );
    const xml = [
      "Before the first.",
      "<task-notification>",
      "<task-id>ab12</task-id>",
      "<tool-use-id>toolu_agent</tool-use-id>",
      "<output-file>/tmp/ab12.output</output-file>",
      "<status>completed</status>",
      '<summary>Agent "R&amp;D fix" finished</summary>',
      "<note>Read the output file for more.</note>",
      `<result>Fixed it in **two** files.\n\n${result}</result>`,
      "<usage>total_tokens: 12345\ntool_uses: 7\nduration_ms: 65000</usage>",
      "</task-notification>",
      "Between the two.",
      "<task-notification>",
      "<tool-use-id>toolu_shell</tool-use-id>",
      "<status>failed</status>",
      '<summary>Background command "pnpm test" failed with exit code 1</summary>',
      "</task-notification>",
    ].join("\n");
    render(
      <TrajectoryTranscript
        document={doc([
          agent([
            {
              action_id: "toolu_agent",
              name: "Agent",
              arguments: { description: "R&D fix", prompt: "Fix." },
            },
            {
              action_id: "toolu_shell",
              name: "Bash",
              arguments: { command: "pnpm test" },
              canonical: { shell_command: { command: "pnpm test" } },
            },
          ]),
          { source: "system", content: [{ type: "text", text: xml }] },
        ])}
      />,
    );
    const items = screen
      .getAllByRole("listitem")
      .filter((li) =>
        ["System", "Task notification"].includes(
          li.getAttribute("aria-label")!,
        ),
      );
    expect(items.map((li) => li.getAttribute("aria-label"))).toEqual([
      "System",
      "Task notification",
      "System",
      "Task notification",
    ]);
    const [, agentRow, , shellRow] = items;
    expect(agentRow!.textContent).toContain('Agent "R&D fix" finished');
    // Its call is in the trace: the notice points back at it, the result and usage shown with the call instead.
    for (const hidden of [
      "toolu_agent",
      "/tmp/ab12.output",
      "Read the output file",
      "Fixed it in",
      "tool uses",
    ])
      expect(agentRow!.textContent).not.toContain(hidden);
    expect(
      document
        .querySelector('[data-action-id="toolu_agent"]')!
        .querySelector('[data-slot="trajectory-transcript-task-state"]')!
        .textContent,
    ).toBe("done · 1m 05s");
    fireEvent.click(
      within(agentRow!).getByRole("button", { name: "Show call" }),
    );
    expect(
      document.activeElement?.closest('[data-action-id="toolu_agent"]'),
    ).toBeTruthy();
    const status = shellRow!.querySelector(
      '[data-slot="trajectory-transcript-notice-status"]',
    );
    expect(status?.textContent).toBe("failed");
    expect(status?.className).toContain("text-red");
    fireEvent.click(
      within(shellRow!).getByRole("button", { name: "Show call" }),
    );
    expect(document.activeElement?.getAttribute("data-action-id")).toBe(
      "toolu_shell",
    );
  });

  it("shows a running task's last words from its own steps, which open as a nested transcript", async () => {
    const child = {
      type: "trajectory" as const,
      trajectory_id: "child",
      trajectory: { agent: { name: "claude-code" } },
      steps: [
        { source: "user", content: [{ type: "text", text: "Fix." }] },
        agent([], "Reading the parser first."),
        agent([], "Now the **tests**."),
      ] as Step[],
    };
    const trace = doc([
      agent([
        {
          action_id: "task",
          name: "Agent",
          arguments: {
            description: "Fix the parser",
            prompt: "Fix.",
            run_in_background: true,
          },
          canonical: { subagent: { trajectory_id: "child" } },
        },
      ]),
    ]);
    trace.trajectories.push(child);
    render(<TrajectoryTranscript document={trace} />);
    const row = screen.getByRole("button", { name: /Fix the parser/ });
    // Its steps open under it.
    expect(row.textContent).toContain("Show steps");
    fireEvent.click(row);
    expect(screen.getByText("Reading the parser first.")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "What the task returned" }),
    );
    const dialog = await screen.findByRole("dialog");
    // Still running: the last thing it said, as markdown.
    expect(within(dialog).getByText("tests").tagName).toBe("STRONG");
  });

  it("keeps a task running while its latest notification is an interim one, its earlier updates folded", async () => {
    const notice = (summary: string, result: string) =>
      `<task-notification>\n<tool-use-id>toolu_flue</tool-use-id>\n<status>completed</status>\n<summary>${summary}</summary>\n<result>${result}</result>\n</task-notification>`;
    const step = (text: string): Step => ({
      source: "system",
      content: [{ type: "text", text }],
    });
    const launch: Action = {
      action_id: "toolu_flue",
      name: "Agent",
      arguments: {
        description: "with-flue model update (AUI-1126)",
        prompt: "Update the model.",
        run_in_background: true,
      },
      output: [{ type: "text", text: "Async agent launched successfully." }],
    };
    const waiting = step(
      notice(
        'Agent "with-flue model update (AUI-1126)" is waiting on its own background work',
        "The first check watcher is **still** running.",
      ),
    );
    const finished = step(
      notice(
        'Agent "with-flue model update (AUI-1126)" finished',
        "Updated the model; the checks **passed**.",
      ),
    );
    const { rerender } = render(
      <TrajectoryTranscript document={doc([agent([launch]), waiting])} />,
    );
    const chip = () =>
      document.querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-task-state"]',
      )!;
    // Interim: still running, its words the latest update.
    expect(chip().dataset["state"]).toBe("running");
    const row = () =>
      document.querySelector<HTMLElement>(
        '[data-slot="trajectory-transcript-call"] button',
      )!;
    fireEvent.click(row());
    let dialog = await screen.findByRole("dialog");
    const headings = () =>
      [...dialog.querySelectorAll("h3")].map((h) => h.textContent);
    expect(headings()).toEqual(["Latest update", "Brief"]);
    expect(within(dialog).getByText("still").tagName).toBe("STRONG");
    fireEvent.click(row());

    rerender(
      <TrajectoryTranscript
        document={doc([agent([launch]), waiting, finished])}
      />,
    );
    // Finished: done, the final result first, the interim one folded under "Earlier updates".
    expect(chip().dataset["state"]).toBe("done");
    fireEvent.click(row());
    dialog = await screen.findByRole("dialog");
    expect(headings()).toEqual(["Result", "Earlier updates", "Brief"]);
    expect(within(dialog).getByText("passed").tagName).toBe("STRONG");
    expect(within(dialog).getByText("still").tagName).toBe("STRONG");
  });

  it("shows a notification's result and usage when the trace doesn't hold its call", () => {
    const result = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}.`).join(
      "\n\n",
    );
    const xml = [
      "<task-notification>",
      "<tool-use-id>toolu_elsewhere</tool-use-id>",
      "<status>completed</status>",
      '<summary>Agent "R&amp;D fix" finished</summary>',
      `<result>Fixed it in **two** files.\n\n${result}</result>`,
      "<usage>total_tokens: 12345\ntool_uses: 7\nduration_ms: 65000</usage>",
      "</task-notification>",
    ].join("\n");
    render(
      <TrajectoryTranscript
        document={doc([
          { source: "system", content: [{ type: "text", text: xml }] },
        ])}
      />,
    );
    const row = screen.getByRole("listitem", { name: "Task notification" });
    expect(row.querySelector("strong")?.textContent).toBe("two");
    expect(row.textContent).toContain("1m 05s · 12.3k tokens · 7 tool uses");
    expect(row.querySelector('[role="button"][aria-expanded]')).toBeNull();
    expect(
      row.querySelector<HTMLElement>("strong")!.closest<HTMLElement>("[style]")
        ?.style.maxHeight,
    ).toBe("8lh");
    expect(within(row).queryByRole("button", { name: "Show call" })).toBeNull();
  });

  it("links a notification to a subagent's call, not to another run's, and keeps a malformed reference", async () => {
    const notice = (id: string, summary: string) =>
      `<task-notification><tool-use-id>${id}</tool-use-id><status>completed</status><summary>${summary}</summary></task-notification>`;
    const document = doc([
      agent([
        {
          action_id: "task",
          name: "Task",
          arguments: { description: "Review the route", prompt: "Review" },
          canonical: { subagent: { trajectory_id: "child" } },
        },
      ]),
      {
        source: "system",
        content: [
          {
            type: "text",
            text: [
              notice("toolu_inner", "Inner command finished"),
              notice("toolu_other", "Other run's command &#1114112; finished"),
            ].join("\n"),
          },
        ],
      },
    ]);
    document.trajectories.push(
      {
        type: "trajectory",
        trajectory_id: "child",
        trajectory: { parent_trajectory_id: "root" },
        steps: [
          agent([
            {
              action_id: "toolu_inner",
              name: "Bash",
              arguments: { command: "ls" },
              canonical: { shell_command: { command: "ls" } },
            },
          ]),
        ],
      },
      {
        type: "trajectory",
        trajectory_id: "other",
        trajectory: {},
        steps: [
          agent([
            {
              action_id: "toolu_other",
              name: "Bash",
              arguments: { command: "pwd" },
              canonical: { shell_command: { command: "pwd" } },
            },
          ]),
        ],
      },
    );
    render(<TrajectoryTranscript document={document} />);
    const [inner, other] = screen.getAllByRole("listitem", {
      name: "Task notification",
    });
    expect(
      within(inner!).getByRole("button", { name: "Show call" }),
    ).toBeTruthy();
    expect(
      within(other!).queryByRole("button", { name: "Show call" }),
    ).toBeNull();
    expect(other!.textContent).toContain("&#1114112;");
    // The subagent is collapsed: the link opens it, then focuses its call.
    expect(screen.queryByText("ls")).toBeNull();
    fireEvent.click(within(inner!).getByRole("button", { name: "Show call" }));
    await waitFor(() => {
      expect(
        window.document.activeElement?.getAttribute("data-action-id"),
      ).toBe("toolu_inner");
    });
  });

  it("reads a notification's usage written as tags", () => {
    const xml =
      '<task-notification><tool-use-id>t</tool-use-id><status>completed</status><summary>Agent "x" finished</summary><usage><subagent_tokens>424480</subagent_tokens>\n<tool_uses>6</tool_uses>\n<duration_ms>205680</duration_ms></usage></task-notification>';
    render(
      <TrajectoryTranscript
        document={doc([
          { source: "system", content: [{ type: "text", text: xml }] },
        ])}
      />,
    );
    const row = screen.getByRole("listitem", { name: "Task notification" });
    expect(row.textContent).toContain("3m 25s · 424.5k tokens · 6 tool uses");
    expect(row.textContent).not.toContain("<tool_uses>");
  });
});

describe("segmentsOf", () => {
  it("closes each tag on its own closing tag, a notification inside a reminder kept whole", () => {
    const notification =
      "<task-notification><tool-use-id>toolu_1</tool-use-id><status>completed</status><summary>done</summary></task-notification>";
    expect(
      segmentsOf(
        `<system-reminder>A task ended. ${notification}</system-reminder>`,
      ),
    ).toEqual([{ reminder: `A task ended. ${notification}` }]);
    expect(segmentsOf(`${notification} after`)).toMatchObject([
      { toolUseId: "toolu_1", status: "completed", summary: "done" },
      "after",
    ]);
  });
});
