import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import type { Action, AtifTrajectoriesDocument, Step } from "./atif";
import { AtifTranscript, BAKEOFF_NAMESPACE } from "./transcript";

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
  more: Partial<AtifTrajectoriesDocument> = {},
): AtifTrajectoriesDocument => ({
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

describe("AtifTranscript", () => {
  it("reads the run as a chat headed by the model, closed by its totals", () => {
    render(
      <AtifTranscript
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
      <AtifTranscript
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
      '[data-slot="atif-transcript-call"]',
    );
    expect([...calls].map((call) => call.getAttribute("data-tool"))).toEqual([
      "edit",
      "read",
      "mcp",
      "todo",
    ]);
    expect(calls[0]!.textContent).toBe("Edit src/server.ts+1");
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

  it("opens a call's response in a popover, and closes it on a second click", async () => {
    render(
      <AtifTranscript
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
    render(<AtifTranscript document={document} />);

    expect(screen.queryByText("Nothing sensitive.")).toBeNull();
    fireEvent.click(screen.getByText("Review the route"));
    expect(screen.getByText("Nothing sensitive.")).toBeTruthy();
  });

  it("strikes through a recorded command that never ran, and opens the call as a terminal", async () => {
    const command = "pnpm build && pnpm test && echo ok";
    render(
      <AtifTranscript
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
      '[data-slot="atif-transcript-command"]',
    )!;
    expect(row.getAttribute("data-status")).toBe("failed");
    const lines = await screen.findAllByText(
      (_, element) => element?.hasAttribute("data-command-line") ?? false,
      {},
      { timeout: 5000 },
    );
    expect(lines.map((line) => line.textContent)).toEqual([
      "pnpm build &&",
      "  pnpm test &&",
      "  echo ok",
    ]);
    const struck = (line: HTMLElement) =>
      [...line.querySelectorAll<HTMLElement>("span")]
        .filter((span) => span.style.textDecoration.includes("line-through"))
        .map((span) => span.textContent)
        .join("");
    expect(struck(lines[2]!)).toBe("echo ok");
    expect(lines[2]!.style.opacity).toBe("0.45");
    expect(struck(lines[1]!)).toBe("");

    fireEvent.click(row);
    const dialog = await screen.findByRole("dialog");
    const terminal = dialog.querySelector(
      '[data-slot="atif-transcript-terminal"]',
    )!;
    expect(dialog.getAttribute("aria-label")).toBe(`Response: ${command}`);
    expect(terminal.textContent).toContain("$");
    expect(within(dialog).getByText("1 failed")).toBeTruthy();
    expect(within(dialog).getByText("exit 1")).toBeTruthy();
  });

  it("says where a piped command's output went", async () => {
    const command = "git log --oneline | head -3";
    const getClientRects = Range.prototype.getClientRects;
    Range.prototype.getClientRects = function () {
      const line = Number(
        (
          this.startContainer.parentElement?.closest(
            "[data-command-line]",
          ) as HTMLElement | null
        )?.dataset["commandLine"],
      );
      return [new DOMRect(0, line * 20, 100, 20)] as unknown as DOMRectList;
    };
    try {
      render(
        <AtifTranscript
          document={doc([
            agent([
              {
                action_id: "bash",
                name: "Bash",
                arguments: { command },
                canonical: { shell_command: { command, exit_code: 0 } },
                output: [{ type: "text", text: "a\nb\nc" }],
                extensions: {
                  [BAKEOFF_NAMESPACE]: {
                    commands: [
                      { text: "git log --oneline", exit_code: 0 },
                      { text: "head -3", exit_code: 0, stdout: "a\nb\nc" },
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
      const row = document.querySelector(
        '[data-slot="atif-transcript-command"]',
      )!;
      await waitFor(() =>
        expect(
          row.querySelectorAll(".pointer-events-none.absolute").length,
        ).toBeGreaterThan(0),
      );
      fireEvent.click(row, { detail: 1, clientX: 10, clientY: 10 });
      const dialog = await screen.findByRole("dialog");
      expect(dialog.textContent).toContain("Piped to head -3");
      expect(dialog.textContent).not.toContain("No output");
    } finally {
      Range.prototype.getClientRects = getClientRects;
    }
  });

  it("shows a heredoc that overwrote a file as a diff of the file", async () => {
    const command = "cat > notes.txt <<'EOF'\nalpha\nbeta\nEOF";
    render(
      <AtifTranscript
        document={doc([
          agent([
            {
              action_id: "bash",
              name: "Bash",
              arguments: { command },
              canonical: { shell_command: { command, exit_code: 0 } },
              output: [],
              extensions: {
                [BAKEOFF_NAMESPACE]: {
                  commands: [
                    {
                      text: command,
                      exit_code: 0,
                      redirects: [
                        {
                          path: "notes.txt",
                          mode: "write",
                          fd: "stdout",
                          bytes: 11,
                          before: "alpha\ngamma\n",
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

    const rows = await waitFor(
      () => {
        const diff = document.querySelector("[data-diff-from]");
        const lines = [
          ...(diff?.querySelectorAll<HTMLElement>("code > span") ?? []),
        ];
        expect(lines).toHaveLength(3);
        return lines.map((line) => [
          line.textContent?.replace(/[\u200B\u2060\u2063]/g, ""),
          line.style.background.includes("207 34 46")
            ? "del"
            : line.style.background.includes("26 127 55")
              ? "add"
              : "context",
        ]);
      },
      { timeout: 5000 },
    );
    expect(rows).toEqual([
      ["alpha", "context"],
      ["gamma", "del"],
      ["beta", "add"],
    ]);
  });

  it("opens a run's links in a new tab, and drops other schemes and raw HTML", () => {
    render(
      <AtifTranscript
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
      <AtifTranscript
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
      <AtifTranscript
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
});
