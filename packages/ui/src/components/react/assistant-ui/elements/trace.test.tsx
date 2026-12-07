import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import type {
  AtifTrajectoriesDocument,
  Step,
  Trajectory,
} from "../atif-ui/atif";
import { Trace } from "./trace";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

const at = (seconds: number) =>
  new Date(Date.UTC(2026, 11, 6, 10, 0, seconds)).toISOString();

const doc = (
  ...trajectories: [id: string, trajectory: Trajectory, steps: Step[]][]
): AtifTrajectoriesDocument => ({
  meta: { schema_version: "ATIF-v2.0", document_type: "trajectories" },
  trajectories: trajectories.map(([trajectory_id, trajectory, steps]) => ({
    type: "trajectory",
    trajectory_id,
    trajectory,
    steps,
  })),
});

const session = doc(
  [
    "root",
    {
      agent: { name: "claude-code", model: { name: "claude-opus-4-5" } },
      status: "completed",
    },
    [
      {
        step_id: 1,
        source: "user",
        content: [{ type: "text", text: "Why does the login test fail?" }],
      },
      {
        step_id: 2,
        source: "agent",
        content: [
          { type: "reasoning", reasoning: { signature: "sig-abc" } },
          { type: "text", text: "Running the tests." },
          { type: "action", action_id: "bash-1" },
          { type: "action", action_id: "task-1" },
        ],
        actions: [
          {
            action_id: "bash-1",
            name: "Bash",
            arguments: { command: "pnpm test" },
            output: [
              {
                type: "text",
                text: Array.from(
                  { length: 30 },
                  (_, i) => `line ${i + 1}`,
                ).join("\n"),
              },
            ],
            canonical: {
              shell_command: { command: "pnpm test", exit_code: 1 },
            },
          },
          {
            action_id: "task-1",
            name: "Task",
            arguments: { prompt: "Find the session check" },
            canonical: {
              subagent: { trajectory_id: "explore", agent_name: "Explore" },
            },
          },
        ],
      },
      {
        step_id: 3,
        source: "agent",
        content: [{ type: "text", text: "The cookie expired." }],
      },
    ],
  ],
  [
    "explore",
    {
      parent_trajectory_id: "root",
      parent_reason: "subagent",
      title: "Explore",
    },
    [
      {
        step_id: 1,
        source: "agent",
        content: [{ type: "text", text: "Found it in session.ts." }],
      },
    ],
  ],
  [
    "root#retry-1",
    { parent_trajectory_id: "root", parent_reason: "retry", parent_step_id: 2 },
    [
      {
        step_id: 3,
        source: "agent",
        content: [{ type: "text", text: "A discarded answer." }],
      },
    ],
  ],
);

const open = (name: RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("Trace", () => {
  it("renders the turns in order, each call as one line, a failed one red and open to its output", () => {
    render(<Trace document={session} />);
    const text = document.body.textContent ?? "";

    expect(text.indexOf("Why does the login test fail?")).toBeLessThan(
      text.indexOf("Running the tests."),
    );
    expect(text.indexOf("Running the tests.")).toBeLessThan(
      text.indexOf("The cookie expired."),
    );
    const bash = screen.getByRole("button", {
      name: /^pnpm test exited with code 1/,
    });
    expect(bash.dataset["status"]).toBe("error");
    expect(bash.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/line 2/)).toBeTruthy();
  });

  it("shows a silent call in a finished run as done", () => {
    render(
      <Trace
        document={doc([
          "root",
          { environments: [{ cwd: "/repo" }], status: "completed" },
          [
            {
              step_id: 1,
              source: "agent",
              actions: [
                {
                  action_id: "mkdir",
                  name: "Bash",
                  canonical: { shell_command: { command: "mkdir -p dist" } },
                },
              ],
            },
          ],
        ])}
      />,
    );

    const line = screen.getByRole("button", { name: "Ran mkdir -p dist" });
    expect(line.dataset["status"]).toBeUndefined();
  });

  it("names a command by what happened to it, a file tool by its tool and subject with a write's lines, and any other tool in words", () => {
    render(
      <Trace
        document={doc([
          "root",
          { environments: [{ cwd: "/repo" }], status: "running" },
          [
            {
              step_id: 1,
              source: "agent",
              actions: [
                {
                  action_id: "bash",
                  name: "Bash",
                  arguments: { command: "pnpm i", description: "Install" },
                  canonical: { shell_command: { command: "pnpm i" } },
                },
                {
                  action_id: "weather",
                  name: "get_weather",
                  arguments: { city: "Paris" },
                  output: [{ type: "text", text: "18°C" }],
                },
                {
                  action_id: "deploy",
                  name: "Bash",
                  approval: { decision: "rejected", authority: "user" },
                  canonical: { shell_command: { command: "vercel deploy" } },
                },
                {
                  action_id: "edit",
                  name: "Edit",
                  canonical: {
                    file_write: {
                      path: "/repo/src/app.tsx",
                      lines_added: 12,
                      lines_deleted: 3,
                    },
                  },
                },
              ],
            },
          ],
        ])}
      />,
    );

    expect(screen.getByRole("button", { name: "Running pnpm i" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Ran get weather Paris" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Denied vercel deploy" }).dataset[
        "status"
      ],
    ).toBe("pending");
    expect(
      screen.getByRole("button", { name: "Edit src/app.tsx +12 −3" }),
    ).toBeTruthy();
  });

  it("shows nothing for thinking it can't read, and thinking it can once opened", () => {
    const { rerender } = render(<Trace document={session} />);
    expect(screen.queryByText("sig-abc")).toBeNull();
    expect(screen.queryByRole("button", { name: /Thinking/ })).toBeNull();

    rerender(
      <Trace
        document={doc([
          "root",
          {},
          [
            {
              step_id: 1,
              source: "agent",
              content: [
                {
                  type: "reasoning",
                  reasoning: { text: "Maybe the cookie.", signature: "s" },
                },
              ],
            },
          ],
        ])}
      />,
    );
    const thinking = screen.getByRole("button", { name: "Thinking" });
    expect(screen.queryByText("Maybe the cookie.")).toBeNull();
    fireEvent.click(thinking);
    expect(screen.getByText("Maybe the cookie.")).toBeTruthy();
  });

  it("lays out a shell command with formatCommand and collapses long output", () => {
    render(
      <Trace
        document={session}
        formatCommand={(command) => `folded: ${command}`}
      />,
    );
    expect(screen.getByText("folded: pnpm test")).toBeTruthy();
    expect(screen.queryByText(/line 30/)).toBeNull();
    open(/Show all 30 lines/);
    expect(screen.getByText(/line 30/)).toBeTruthy();
  });

  it("shows a failure's stack as one line that opens to its frames, framework frames folded", () => {
    render(
      <Trace
        document={doc([
          "root",
          {},
          [
            {
              step_id: 1,
              source: "agent",
              actions: [
                {
                  action_id: "seed",
                  name: "seed",
                  errored: true,
                  error: {
                    message: [
                      "TypeError: Cannot read properties of undefined (reading 'id')",
                      "    at seedUsers (prisma/seed.ts:27:22)",
                      "    at main (prisma/seed.ts:40:3)",
                      "    at Module._compile (node:internal/modules/cjs/loader:1554:14)",
                      "    at Object.run (node_modules/tsx/dist/run.js:9:5)",
                    ].join("\n"),
                  },
                },
              ],
            },
          ],
        ])}
      />,
    );

    open(/^Failed: TypeError: Cannot read properties/);
    expect(screen.getByText("seedUsers")).toBeTruthy();
    expect(screen.queryByText("Module._compile")).toBeNull();
    open(/^2 framework frames/);
    expect(screen.getByText("Module._compile")).toBeTruthy();
  });

  it("draws what was said with renderText", () => {
    render(
      <Trace
        document={session}
        renderText={(text) => <em data-testid="said">{text}</em>}
      />,
    );

    expect(
      screen.getAllByTestId("said").map((node) => node.textContent),
    ).toContain("The cookie expired.");
  });

  it("nests a subagent under the action that spawned it, not as a root", () => {
    render(<Trace document={session} />);

    expect(screen.queryByText("Found it in session.ts.")).toBeNull();
    open(/Subagent\s*Explore/);
    expect(screen.getByText("Found it in session.ts.")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: /Subagent\s*Explore/ })
        .closest('[data-slot="trace-action"]'),
    ).not.toBeNull();
  });

  it("places a retry right after the step it left from", () => {
    render(<Trace document={session} />);
    const text = document.body.textContent ?? "";

    expect(text.indexOf("Retry")).toBeGreaterThan(
      text.indexOf("Running the tests."),
    );
    expect(text.indexOf("Retry")).toBeLessThan(
      text.indexOf("The cookie expired."),
    );
  });

  it("says so when a run has no steps yet", () => {
    render(
      <Trace
        document={doc([
          "root",
          { agent: { name: "codex" }, status: "running" },
          [],
        ])}
      />,
    );
    expect(screen.getByText("No steps yet.")).toBeTruthy();
  });

  it("shows a self-contained fork's own steps, not the ones it copied", () => {
    render(
      <Trace
        document={doc(
          [
            "root",
            { agent: { name: "claude-code" } },
            [
              {
                step_id: 1,
                source: "user",
                start_time: at(0),
                content: [{ text: "Why does it fail?" }],
              },
              {
                step_id: 2,
                source: "agent",
                start_time: at(1),
                end_time: at(2),
                content: [{ text: "First answer." }],
              },
            ],
          ],
          [
            "fork",
            {
              parent_trajectory_id: "root",
              parent_reason: "fork",
              parent_step_id: 1,
            },
            [
              {
                step_id: 1,
                source: "user",
                start_time: at(0),
                original_trajectory_id: "root",
                content: [{ text: "Why does it fail?" }],
              },
              {
                step_id: 2,
                source: "agent",
                start_time: at(5),
                end_time: at(6),
                content: [{ text: "Forked answer." }],
              },
            ],
          ],
        )}
      />,
    );
    open(/Fork/);
    const text = document.body.textContent ?? "";

    expect(text).toContain("Forked answer.");
    expect(text.split("Why does it fail?")).toHaveLength(2);
    expect(text).toContain("1 step");
  });

  it("still renders trajectories whose lineage points in a circle", () => {
    render(
      <Trace
        document={doc(
          [
            "a",
            { parent_trajectory_id: "b" },
            [{ step_id: 1, source: "user", content: [{ text: "from a" }] }],
          ],
          [
            "b",
            { parent_trajectory_id: "a" },
            [{ step_id: 1, source: "user", content: [{ text: "from b" }] }],
          ],
        )}
      />,
    );

    expect(document.body.textContent).toContain("from a");
  });
});
