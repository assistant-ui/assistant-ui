import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { AtifTrajectoriesDocument, Step, Trajectory } from "./atif";
import { parseAtif } from "./atif";
import { formatDuration } from "../utils/duration";
import { AtifWaterfall, atifSpans } from "./waterfall";

afterEach(cleanup);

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

const at = (seconds: number) =>
  new Date(Date.UTC(2026, 11, 6, 10, 0, seconds)).toISOString();

const rows = (document: AtifTrajectoriesDocument) =>
  atifSpans(document).spans.map(
    ({ name, depth, startMs, durationMs, estimated, leadMs }) =>
      [
        name,
        depth,
        startMs,
        durationMs,
        estimated ?? false,
        leadMs ?? 0,
      ] as const,
  );

describe("atifSpans", () => {
  it("puts turns on top named by their message, each tool call inside led by its model call, and a subagent under the call that spawned it", () => {
    const document = doc(
      [
        "root",
        { agent: { name: "claude-code", model: { name: "opus" } } },
        [
          {
            step_id: 1,
            source: "user",
            start_time: at(0),
            content: [{ text: "Fix it" }],
          },
          {
            step_id: 2,
            source: "agent",
            start_time: at(1),
            metrics: { duration_ms: 2_000 },
            actions: [
              {
                action_id: "task",
                name: "Task",
                arguments: { description: "Look around", prompt: "Find it" },
                start_time: at(3),
                end_time: at(9),
                canonical: { subagent: { trajectory_id: "sub" } },
              },
            ],
          },
          { step_id: 3, source: "user", start_time: at(10) },
          { step_id: 4, source: "agent", start_time: at(11), end_time: at(12) },
        ],
      ],
      [
        "sub",
        {
          title: "Explore",
          start_time: at(4),
          end_time: at(8),
          agent: { name: "claude-code", model: { name: "haiku" } },
        },
        [
          {
            step_id: 1,
            source: "agent",
            start_time: at(4),
            metrics: { duration_ms: 1_000 },
          },
        ],
      ],
    );

    expect(rows(document)).toEqual([
      ["Fix it", 0, 0, 9_000, false, 0],
      ["Look around", 1, 1_000, 8_000, false, 2_000],
      ["Explore", 2, 4_000, 4_000, false, 0],
      ["haiku", 3, 4_000, 1_000, false, 0],
      ["Turn 2", 0, 10_000, 2_000, false, 0],
      ["opus", 1, 11_000, 1_000, false, 0],
    ]);
    expect(atifSpans(document).totalMs).toBe(12_000);
  });

  it("closes a span that only recorded its start at the next event, marked estimated, with no row for a lone turn", () => {
    expect(
      rows(
        doc([
          "root",
          { agent: { name: "antigravity", model: { name: "gemini" } } },
          [
            {
              step_id: 1,
              source: "agent",
              start_time: at(0),
              actions: [
                { action_id: "a", name: "run_command", start_time: at(2) },
              ],
            },
            { step_id: 2, source: "agent", start_time: at(5) },
          ],
        ]),
      ),
    ).toEqual([
      ["run_command", 0, 0, 5_000, true, 2_000],
      ["gemini", 0, 5_000, 0, true, 0],
    ]);
  });

  it("keeps an estimated end inside its turn: a later question doesn't stretch an earlier edit", () => {
    const turnOne: Step[] = [
      {
        step_id: 1,
        source: "user",
        start_time: at(0),
        content: [{ text: "Change the prices" }],
      },
      {
        step_id: 2,
        source: "agent",
        start_time: at(10),
        actions: [{ action_id: "edit", name: "Edit" }],
      },
    ];
    const later = (prompt: number, answer: number): Step[] => [
      {
        step_id: 3,
        source: "user",
        start_time: at(prompt),
        content: [{ text: "Unrelated" }],
      },
      { step_id: 4, source: "agent", start_time: at(answer) },
    ];
    const edit = (steps: Step[]) =>
      rows(
        doc([
          "root",
          { agent: { name: "claude-code", model: { name: "opus" } } },
          steps,
        ]),
      ).find(([name]) => name === "Edit");
    expect(edit([...turnOne, ...later(30, 40)])).toEqual([
      "Edit",
      1,
      10_000,
      0,
      true,
      0,
    ]);
    expect(edit([...turnOne, ...later(50, 59)])).toEqual(
      edit([...turnOne, ...later(30, 40)]),
    );
  });

  it("draws a self-contained fork's own calls only, and reads decimal-string durations", () => {
    const document = doc(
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
    );
    // As a Proto3 encoder writes it: an integer as a decimal string.
    document.trajectories[0]!.steps[1]!.metrics = {
      duration_ms: "1000" as unknown as number,
    };
    const parsed = parseAtif(
      [
        { type: "meta", meta: document.meta },
        ...document.trajectories.flatMap(
          ({ trajectory_id, trajectory, steps }) => [
            { type: "trajectory", trajectory_id, trajectory },
            ...steps.map((step) => ({ type: "step", trajectory_id, step })),
          ],
        ),
      ]
        .map((row) => JSON.stringify(row))
        .join("\n"),
    );
    const spans = rows(parsed);

    expect(spans.filter(([name]) => name === "Fork")).toEqual([
      ["Fork", 0, 5_000, 1_000, false, 0],
    ]);
    // The fork's copy of the user step draws nothing; its own call does.
    expect(spans.filter(([, depth]) => depth === 1)).toEqual([
      ["Forked answer.", 1, 5_000, 1_000, false, 0],
    ]);
    // The root's model call, named by what it said, ends 1s after it starts.
    expect(
      spans.find(([name, depth]) => depth === 0 && name !== "Fork"),
    ).toEqual(["First answer.", 0, 1_000, 1_000, false, 0]);
  });

  it("draws an interrupted subagent as ended, not running or failed", () => {
    const { spans } = atifSpans(
      doc(
        [
          "root",
          {},
          [
            { step_id: 1, source: "user", start_time: at(0) },
            { step_id: 2, source: "agent", start_time: at(1), end_time: at(9) },
          ],
        ],
        [
          "sub",
          {
            title: "Helper",
            parent_trajectory_id: "root",
            parent_reason: "subagent",
            parent_step_id: 2,
            status: "interrupted",
          },
          [{ step_id: 1, source: "agent", start_time: at(2), end_time: at(3) }],
        ],
      ),
    );
    expect(spans.find((span) => span.name === "Helper")?.status).toBe(
      "completed",
    );
  });

  it("has nothing to draw for a trace without timestamps", () => {
    expect(
      atifSpans(doc(["root", {}, [{ step_id: 1, source: "agent" }]])),
    ).toEqual({
      spans: [],
      totalMs: 0,
    });
  });
});

describe("AtifWaterfall", () => {
  it("drops the element's card: background, border, rounded corners and padding", () => {
    const { container } = render(<AtifWaterfall document={doc()} />);
    const root = container.querySelector('[data-slot="trace-waterfall"]')!;

    for (const name of [
      "bg-background",
      "dark:bg-popover",
      "border",
      "rounded-2xl",
      "p-4",
    ]) {
      expect(root.classList).not.toContain(name);
    }
  });

  it("describes each row with its details, and says when an end is estimated", () => {
    render(
      <AtifWaterfall
        document={doc([
          "root",
          {},
          [
            {
              step_id: 1,
              source: "agent",
              start_time: at(0),
              metrics: {
                duration_ms: 500,
                input_tokens: 48_200,
                output_tokens: 950,
              },
              actions: [
                {
                  action_id: "a",
                  name: "Bash",
                  start_time: at(1),
                  canonical: {
                    shell_command: { command: "pnpm test", exit_code: 1 },
                  },
                },
              ],
            },
          ],
        ])}
      />,
    );
    const bash = screen.getByText("Bash pnpm test", {
      selector: "span",
    }).parentElement!;

    expect(bash.tabIndex).toBe(0);
    expect(bash.getAttribute("aria-describedby")).toBeTruthy();
    expect(
      document.getElementById(bash.getAttribute("aria-describedby")!)
        ?.textContent,
    ).toContain("pnpm test");
    expect(
      bash.querySelector('[role="img"]')?.getAttribute("aria-label"),
    ).toContain("1000ms of it before its own work, end estimated");
    expect(document.body.textContent).toContain("48.2k in · 950 out");
  });

  it("draws a page of rows at a time on the whole run's time axis", () => {
    const PAGE = 200;
    const count = PAGE + 3;
    const document = doc([
      "root",
      {},
      Array.from({ length: count }, (_, index) => ({
        step_id: index + 1,
        source: "agent",
        start_time: at(index),
        metrics: { duration_ms: 500 },
        content: [{ text: `Said ${index + 1}` }],
      })),
    ]);
    const { container } = render(<AtifWaterfall document={document} />);
    const rows = () => container.querySelectorAll('[role="img"]').length;

    expect(rows()).toBe(PAGE);
    // The rows shown keep their place on the whole run's axis and total.
    expect(
      container
        .querySelectorAll('[role="img"]')
        [PAGE - 1]!.getAttribute("aria-label"),
    ).toContain(`starts at ${(PAGE - 1) * 1000}ms`);
    expect(
      screen.getByText(formatDuration(atifSpans(document).totalMs)),
    ).toBeTruthy();
    fireEvent.click(screen.getByText(`Show 3 more of ${count} rows`));
    expect(rows()).toBe(count);
    expect(screen.queryByText(/more of/)).toBeNull();
  });

  it("starts another run at one page, and keeps the rows shown as the same run grows", () => {
    const run = (id: string, count: number) =>
      doc([
        id,
        {},
        Array.from({ length: count }, (_, index) => ({
          step_id: index + 1,
          source: "agent",
          start_time: at(index),
          metrics: { duration_ms: 500 },
        })),
      ]);
    const { container, rerender } = render(
      <AtifWaterfall document={run("a", 450)} />,
    );
    const rows = () => container.querySelectorAll('[role="img"]').length;

    fireEvent.click(screen.getByText("Show 200 more of 450 rows"));
    expect(rows()).toBe(400);
    rerender(<AtifWaterfall document={run("a", 460)} />);
    expect(rows()).toBe(400);
    rerender(<AtifWaterfall document={run("b", 460)} />);
    expect(rows()).toBe(200);
  });
});
