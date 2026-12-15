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
  it("renders the turns in order, each call with its command and first lines of output, a failed one marked failed", () => {
    render(<AtifTrace document={session} />);
    const text = document.body.textContent ?? "";

    expect(text.indexOf("Why does the login test fail?")).toBeLessThan(
      text.indexOf("Running the tests."),
    );
    expect(text.indexOf("Running the tests.")).toBeLessThan(
      text.indexOf("The cookie expired."),
    );
    expect(screen.getByRole("button", { name: /^Bash\s*exit 1/ })).toBeTruthy();
    expect(screen.getByText("$ pnpm test")).toBeTruthy();
    expect(screen.getByText("line 2")).toBeTruthy();
    expect(screen.queryByText("line 3")).toBeNull();
  });

  it("names a call by the agent's own words for it, else by its tool and subject, with a write's lines", () => {
    render(
      <AtifTrace
        document={doc([
          "root",
          { environments: [{ cwd: "/repo" }] },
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

    expect(screen.getByRole("button", { name: "Install" })).toBeTruthy();
    expect(screen.getByText("$ pnpm i")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Edit src/app.tsx +12 −3" }),
    ).toBeTruthy();
  });

  it("shows nothing for thinking it can't read, and the start of thinking it can, whole once opened", () => {
    const { rerender } = render(<AtifTrace document={session} />);
    expect(screen.queryByText("sig-abc")).toBeNull();
    expect(screen.queryByRole("button", { name: /Thinking/ })).toBeNull();

    rerender(
      <AtifTrace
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
    expect(thinking.querySelector(".line-clamp-2")?.textContent).toBe(
      "Maybe the cookie.",
    );
    fireEvent.click(thinking);
    expect(thinking.querySelector(".line-clamp-2")).toBeNull();
  });

  it("lays out a shell command with formatCommand and collapses long output", () => {
    render(
      <AtifTrace
        document={session}
        formatCommand={(command) => `folded: ${command}`}
      />,
    );
    open(/^Bash/);

    expect(screen.getByText("folded: pnpm test")).toBeTruthy();
    expect(screen.getByText(/Output, exit 1/)).toBeTruthy();
    expect(screen.queryByText(/line 30/)).toBeNull();
    open(/Show all 30 lines/);
    expect(screen.getByText(/line 30/)).toBeTruthy();
  });

  it("draws what was said with renderText", () => {
    render(
      <AtifTrace
        document={session}
        renderText={(text) => <em data-testid="said">{text}</em>}
      />,
    );

    expect(
      screen.getAllByTestId("said").map((node) => node.textContent),
    ).toContain("The cookie expired.");
  });

  it("hands renderText the text without its blank lines around it, keeping the first line's indent", () => {
    render(
      <AtifTrace
        document={doc([
          "root",
          {},
          [
            {
              step_id: 1,
              source: "agent",
              content: [
                { type: "text", text: "\n  \n    indented code\nnext\n\n" },
              ],
            },
          ],
        ])}
        renderText={(text) => <pre data-testid="said">{text}</pre>}
      />,
    );

    expect(screen.getByTestId("said").textContent).toBe(
      "    indented code\nnext",
    );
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

  it("hints a model call's recorded duration, not the time its tools ran", () => {
    render(
      <AtifTrace
        document={doc([
          "root",
          { agent: { name: "claude-code" } },
          [
            {
              step_id: 1,
              source: "agent",
              start_time: at(0),
              end_time: at(28),
              metrics: { duration_ms: 1000 },
              content: [{ type: "action", action_id: "read-1" }],
              actions: [
                {
                  action_id: "read-1",
                  name: "Read",
                  arguments: { file_path: "a.ts" },
                  start_time: at(1),
                  end_time: at(28),
                },
              ],
            },
          ],
        ])}
      />,
    );
    expect(screen.getByText("27s").getAttribute("title")).toBe(
      "Model call: 1s",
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

  it("draws a long thread a page of steps at a time, and the branches after it once every step is shown", () => {
    const PAGE = 100;
    const count = PAGE * 2 + 5;
    render(
      <AtifTrace
        document={doc(
          [
            "root",
            {},
            Array.from({ length: count }, (_, index) => ({
              step_id: index + 1,
              source: "agent",
              content: [{ type: "text", text: `Step ${index + 1}.` }],
            })),
          ],
          ["late", { parent_trajectory_id: "root", parent_reason: "fork" }, []],
        )}
      />,
    );
    const said = () =>
      (document.body.textContent ?? "").match(/Step \d+\./g)?.length;

    expect(said()).toBe(PAGE);
    expect(screen.getByText("Step 1.")).toBeTruthy();
    expect(screen.getByText(`Step ${PAGE}.`)).toBeTruthy();
    expect(screen.queryByText(`Step ${PAGE + 1}.`)).toBeNull();
    expect(screen.queryByText("Fork")).toBeNull();
    fireEvent.click(screen.getByText(`Show ${PAGE} more of ${count} steps`));
    expect(said()).toBe(PAGE * 2);
    expect(screen.getByText("Step 1.")).toBeTruthy();
    expect(screen.getByText(`Step ${PAGE * 2}.`)).toBeTruthy();
    fireEvent.click(screen.getByText(`Show 5 more of ${count} steps`));
    expect(said()).toBe(count);
    expect(screen.getByText(`Step ${count}.`)).toBeTruthy();
    expect(screen.queryByText(/more of/)).toBeNull();
    expect(screen.getByText("Fork")).toBeTruthy();
  });
});
