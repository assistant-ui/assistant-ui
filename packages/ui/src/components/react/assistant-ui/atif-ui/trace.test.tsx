import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import type { AtifTrajectoriesDocument, Step, Trajectory } from "./atif";
import { AtifTrace } from "./trace";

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

describe("AtifTrace", () => {
  it("renders the turns in order, with a failed command marked failed", () => {
    render(<AtifTrace document={session} />);
    const text = document.body.textContent ?? "";

    expect(text.indexOf("Why does the login test fail?")).toBeLessThan(
      text.indexOf("Running the tests."),
    );
    expect(text.indexOf("Running the tests.")).toBeLessThan(
      text.indexOf("The cookie expired."),
    );
    expect(
      screen.getByRole("button", { name: /Bash\s*pnpm test/ }),
    ).toBeTruthy();
    expect(screen.getByRole("img", { name: "Failed" })).toBeTruthy();
  });

  it("keeps a signature-only thinking block closed until it is opened", () => {
    render(<AtifTrace document={session} />);

    expect(screen.queryByText("sig-abc")).toBeNull();
    open(/Redacted thinking/);
    expect(screen.getByText("sig-abc")).toBeTruthy();
  });

  it("lays out a shell command with formatCommand and collapses long output", () => {
    render(
      <AtifTrace
        document={session}
        formatCommand={(command) => `folded: ${command}`}
      />,
    );
    open(/Bash\s*pnpm test/);

    expect(screen.getByText("folded: pnpm test")).toBeTruthy();
    expect(screen.getByText(/Output, exit 1/)).toBeTruthy();
    expect(screen.queryByText(/line 30/)).toBeNull();
    open(/Show all 30 lines/);
    expect(screen.getByText(/line 30/)).toBeTruthy();
  });

  it("nests a subagent under the action that spawned it, not as a root", () => {
    render(<AtifTrace document={session} />);

    expect(screen.queryByText("Found it in session.ts.")).toBeNull();
    open(/Subagent\s*Explore/);
    expect(screen.getByText("Found it in session.ts.")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: /Subagent\s*Explore/ })
        .closest('[data-slot="atif-trace-action"]'),
    ).not.toBeNull();
  });

  it("places a retry right after the step it left from", () => {
    render(<AtifTrace document={session} />);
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
      <AtifTrace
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
      <AtifTrace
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
      <AtifTrace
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
