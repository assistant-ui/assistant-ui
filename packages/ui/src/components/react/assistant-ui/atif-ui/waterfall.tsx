"use client";

import { useMemo, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { ghostButton } from "../elements/surfaces";
import { TraceWaterfall, type TraceSpan } from "../elements/trace-waterfall";
import {
  ATIF_REASON_LABEL,
  atifActionFailed,
  atifActionKey,
  atifActionLabel,
  atifActionTitle,
  atifCwd,
  atifLineage,
  atifStepFailed,
  atifTime,
  atifTrajectoryName,
  atifTokenSides,
  formatCostUsd,
  type AtifTrajectoriesDocument,
  type Step,
  type TrajectoryWithSteps,
} from "./atif";
import { formatDuration } from "../utils/duration";
import { formatTokenCount } from "../utils/tokens";

type Detail = NonNullable<TraceSpan["detail"]>;

interface Draft extends Omit<TraceSpan, "startMs" | "durationMs" | "detail"> {
  start: number;
  end: number;
  detail: Detail;
}

const SUMMARY_CHARS = 120;

const clip = (text: string) =>
  text.length > SUMMARY_CHARS ? `${text.slice(0, SUMMARY_CHARS)}…` : text;

const facts = (entries: [label: string, value: string | undefined][]) =>
  entries.flatMap(([label, value]) =>
    value === undefined ? [] : [{ label, value }],
  );

const usage = (steps: readonly Step[]) => {
  // An action can carry its own metrics (a tool that called a model), and
  // they count toward the run as atifTotals counts them.
  const metrics = steps.flatMap((step) => [
    ...(step.metrics ? [step.metrics] : []),
    ...(step.actions ?? []).flatMap((action) =>
      action.metrics ? [action.metrics] : [],
    ),
  ]);
  if (metrics.length === 0) return [];
  const side = (values: (number | undefined)[]) => {
    const known = values.filter((value) => value !== undefined);
    return known.length === 0 ? undefined : known.reduce((n, v) => n + v, 0);
  };
  const input = side(metrics.map((m) => m.input_tokens));
  const output = side(metrics.map((m) => m.output_tokens));
  const cost = metrics.every((m) => m.cost_usd !== undefined)
    ? metrics.reduce((n, m) => n + (m.cost_usd ?? 0), 0)
    : undefined;
  return facts([
    ["Tokens", atifTokenSides(input, output)],
    ["Cost", cost === undefined ? undefined : formatCostUsd(cost)],
  ]);
};

/**
 * The event start times in a trajectory, sorted, so a span that only
 * recorded its start can close where the next event begins.
 */
function boundaries(steps: readonly Step[], last: number | undefined) {
  const times = steps.flatMap((step) => [
    atifTime(step.start_time),
    ...(step.actions ?? []).map((action) => atifTime(action.start_time)),
  ]);
  const sorted = [...new Set(times.filter((time) => time !== undefined))].sort(
    (a, b) => a - b,
  );
  return (after: number) =>
    sorted.find((time) => time > after) ??
    (last !== undefined && last > after ? last : undefined);
}

/**
 * Spans for `TraceWaterfall`, one row per thing the agent did: each tool call,
 * named by what it did (the agent's own description of it, else its tool and
 * subject), with the model call that decided on it drawn lighter at its
 * start; a model call that called no tool, named by what the agent said; and
 * a subagent's trajectory under the tool call that spawned it. Each turn of
 * the root trajectory (a user message and what followed it) heads its rows,
 * named by that message, unless the trace has only one. Other branches
 * (retries, rewinds, forks) sit under the turn they left from.
 *
 * A span takes its end from the trace when it was recorded: an action's
 * `end_time`, a model call's `metrics.duration_ms`, or the `end_time` of an
 * agent step that ran no tools. A span with only a start closes where the
 * next event in its turn (a subagent's: its trajectory) starts and is marked
 * `estimated`; with none, it ends where it starts. Steps and
 * actions without timestamps are left out.
 */
export function atifSpans(document: AtifTrajectoriesDocument): {
  spans: TraceSpan[];
  totalMs: number;
} {
  const lineage = atifLineage(document);
  const own = (entry: TrajectoryWithSteps) =>
    lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
  const drafts: Draft[] = [];
  // The ends of rows left out, which still bound the time axis.
  const bounds: number[] = [];

  const calls = (
    entry: TrajectoryWithSteps,
    steps: readonly Step[],
    depth: number,
    // Where an end without a record may be estimated from: by default the
    // whole trajectory; a turn's rows, only that turn.
    within: { steps: readonly Step[]; last: number | undefined } = {
      steps: own(entry),
      last: atifTime(entry.trajectory.end_time),
    },
  ) => {
    const next = boundaries(within.steps, within.last);
    const running = entry.trajectory.status === "running";
    const cwd = atifCwd(entry);
    for (const step of steps) {
      const start = atifTime(step.start_time);
      const actions = step.actions ?? [];
      let modelEnd: number | undefined;
      let model:
        | { start: number; facts: [string, string | undefined][] }
        | undefined;
      if (step.source === "agent" && start !== undefined) {
        const recorded =
          step.metrics?.duration_ms !== undefined
            ? start + step.metrics.duration_ms
            : actions.length === 0
              ? atifTime(step.end_time)
              : undefined;
        const end = recorded ?? next(start) ?? start;
        modelEnd = end;
        const metrics = step.metrics;
        const modelFacts: [string, string | undefined][] = [
          [
            "Model call",
            step.model?.name ?? entry.trajectory.agent?.model?.name,
          ],
          [
            "Tokens",
            atifTokenSides(metrics?.input_tokens, metrics?.output_tokens),
          ],
          [
            "Cached",
            metrics?.cache_read_tokens === undefined
              ? undefined
              : formatTokenCount(metrics.cache_read_tokens),
          ],
          [
            "Reasoning",
            metrics?.reasoning_tokens === undefined
              ? undefined
              : formatTokenCount(metrics.reasoning_tokens),
          ],
          [
            "Cost",
            metrics?.cost_usd === undefined
              ? undefined
              : formatCostUsd(metrics.cost_usd),
          ],
          [
            "First token",
            metrics?.time_to_first_token_ms === undefined
              ? undefined
              : formatDuration(metrics.time_to_first_token_ms),
          ],
          [
            "Model time",
            `${recorded === undefined ? "~" : ""}${formatDuration(end - start)}`,
          ],
          ["Stopped", step.error?.message ?? step.stop_reason],
        ];
        if (actions.length > 0) {
          // The call that decided on the first tool call leads its row.
          model = { start, facts: modelFacts };
        } else {
          const said = step.content
            ?.map((part) => part.text)
            .find((text) => text !== undefined && text.trim() !== "");
          drafts.push({
            id: `${entry.trajectory_id}/step-${step.step_id}`,
            name:
              said === undefined
                ? (step.model?.name ??
                  entry.trajectory.agent?.model?.name ??
                  "model call")
                : clip(said.trim().split("\n", 1)[0]!),
            depth,
            start,
            end,
            status: atifStepFailed(step)
              ? "failed"
              : running && step === own(entry).at(-1) && recorded === undefined
                ? "running"
                : "completed",
            ...(recorded === undefined ? { estimated: true } : {}),
            detail: facts([
              ["Said", said === undefined ? undefined : clip(said)],
              ...modelFacts,
            ]),
          });
        }
      }

      for (const action of actions) {
        const recordedStart = atifTime(action.start_time);
        const actionStart = recordedStart ?? modelEnd ?? start;
        const recordedEnd = atifTime(action.end_time);
        if (actionStart !== undefined) {
          const end = recordedEnd ?? next(actionStart) ?? actionStart;
          const lead = model && model.start <= actionStart ? model : undefined;
          model = undefined;
          const spanStart = lead?.start ?? actionStart;
          const exit = action.canonical?.shell_command?.exit_code;
          const failed = atifActionFailed(action);
          const label = atifActionLabel(action, cwd);
          drafts.push({
            id: `${entry.trajectory_id}/${action.action_id}`,
            name: clip(atifActionTitle(label)),
            depth,
            start: spanStart,
            end,
            ...(lead ? { leadMs: actionStart - spanStart } : {}),
            status: failed
              ? "failed"
              : recordedEnd === undefined && running
                ? "running"
                : "completed",
            ...(recordedEnd === undefined || recordedStart === undefined
              ? { estimated: true }
              : {}),
            detail: facts([
              ["Tool", label.name],
              [
                label.description === undefined ? "Call" : "Why",
                label.description === undefined
                  ? label.subject === undefined
                    ? undefined
                    : clip(label.subject)
                  : clip(label.description),
              ],
              [
                "Call",
                label.description === undefined || label.subject === undefined
                  ? undefined
                  : clip(label.subject),
              ],
              ["Change", label.change],
              ["Exit", exit === undefined ? undefined : `${exit}`],
              ["Error", action.error?.message],
              [
                "Tool time",
                `${recordedEnd === undefined ? "~" : ""}${formatDuration(end - actionStart)}`,
              ],
              ...(lead?.facts ?? []),
            ]),
          });
        }
        for (const child of lineage.byAction.get(
          atifActionKey(entry.trajectory_id, action.action_id),
        ) ?? []) {
          branch(child, depth + 1);
        }
      }
    }
  };

  const enclose = (draft: Draft, from: number) => {
    const inside = drafts.slice(from);
    if (inside.length === 0) return;
    draft.start = Math.min(draft.start, ...inside.map((span) => span.start));
    draft.end = Math.max(draft.end, ...inside.map((span) => span.end));
    if (inside.some((span) => span.estimated && span.end === draft.end)) {
      draft.estimated = true;
    }
  };

  const branch = (entry: TrajectoryWithSteps, depth: number) => {
    const { trajectory } = entry;
    const steps = own(entry);
    const start =
      atifTime(trajectory.start_time) ??
      steps
        .map((step) => atifTime(step.start_time))
        .find((t) => t !== undefined);
    const end = atifTime(trajectory.end_time);
    const reason = trajectory.parent_reason;
    const draft: Draft = {
      id: entry.trajectory_id,
      name:
        trajectory.title === undefined &&
        reason !== undefined &&
        reason !== "subagent"
          ? (ATIF_REASON_LABEL[reason] ?? atifTrajectoryName(entry))
          : atifTrajectoryName(entry),
      depth,
      start: start ?? Number.POSITIVE_INFINITY,
      end: end ?? start ?? Number.NEGATIVE_INFINITY,
      status:
        trajectory.status === "running"
          ? "running"
          : trajectory.status === undefined ||
              trajectory.status === "completed" ||
              trajectory.status === "interrupted"
            ? "completed"
            : "failed",
      detail: [],
    };
    const index = drafts.push(draft) - 1;
    calls(entry, steps, depth + 1);
    for (const child of lineage.byTrajectory.get(entry.trajectory_id) ?? []) {
      branch(child, depth + 1);
    }
    if (end === undefined) enclose(draft, index + 1);
    if (!Number.isFinite(draft.start)) {
      drafts.splice(index, 1);
      return;
    }
    draft.detail = facts([
      [
        ATIF_REASON_LABEL[reason ?? ""] ?? "Trajectory",
        atifTrajectoryName(entry),
      ],
      ["Agent", trajectory.agent?.name],
      ["Model", trajectory.agent?.model?.name],
      ["Status", trajectory.status],
      ["Steps", `${steps.length}`],
      [
        "Duration",
        `${draft.estimated ? "~" : ""}${formatDuration(draft.end - draft.start)}`,
      ],
      ...usage(steps).map(({ label, value }): [string, string] => [
        label,
        value,
      ]),
    ]);
  };

  const turns = (entry: TrajectoryWithSteps) => {
    const groups: Step[][] = [];
    for (const step of own(entry)) {
      if (step.source === "user" || groups.length === 0) groups.push([step]);
      else groups.at(-1)!.push(step);
    }
    const children = lineage.byTrajectory.get(entry.trajectory_id) ?? [];
    const placed = new Set<TrajectoryWithSteps>();

    for (const [index, steps] of groups.entries()) {
      const prompt = steps[0]?.source === "user" ? steps[0] : undefined;
      const start = atifTime(steps[0]?.start_time);
      const draft: Draft = {
        id: `${entry.trajectory_id}/turn-${index + 1}`,
        name: `Turn ${index + 1}`,
        depth: 0,
        start: start ?? Number.POSITIVE_INFINITY,
        end:
          atifTime(steps.at(-1)?.end_time) ?? start ?? Number.NEGATIVE_INFINITY,
        status: steps.some(atifStepFailed) ? "failed" : "completed",
        detail: [],
      };
      const at = drafts.push(draft) - 1;
      // An end estimated in this turn never reaches into the next one: past
      // the turn's last event, only its recorded end (or the trajectory's,
      // for the last turn) bounds it.
      calls(entry, steps, 1, {
        steps,
        last:
          atifTime(steps.at(-1)?.end_time) ??
          (index === groups.length - 1
            ? atifTime(entry.trajectory.end_time)
            : undefined),
      });
      const stepIds = new Set(steps.map((step) => step.step_id));
      for (const child of children) {
        if (stepIds.has(child.trajectory.parent_step_id)) {
          placed.add(child);
          branch(child, 1);
        }
      }
      enclose(draft, at + 1);
      if (!Number.isFinite(draft.start)) {
        drafts.splice(at, 1);
        continue;
      }
      if (
        entry.trajectory.status === "running" &&
        index === groups.length - 1 &&
        draft.status !== "failed"
      ) {
        draft.status = "running";
      }
      const text = prompt?.content
        ?.map((part) => part.text)
        .filter((part) => part !== undefined)
        .join(" ");
      draft.detail = facts([
        ["Prompt", text ? clip(text) : undefined],
        [
          "Model calls",
          `${steps.filter((step) => step.source === "agent").length}`,
        ],
        [
          "Tool calls",
          `${steps.reduce((n, step) => n + (step.actions ?? []).length, 0)}`,
        ],
        ...usage(steps).map(({ label, value }): [string, string] => [
          label,
          value,
        ]),
        [
          "Duration",
          `${draft.estimated ? "~" : ""}${formatDuration(draft.end - draft.start)}`,
        ],
      ]);
      if (text) draft.name = clip(text.trim().split("\n", 1)[0]!);
      if (groups.length === 1 && lineage.roots.length === 1) {
        // One turn: its row would only repeat the total, so its rows lead.
        // The time axis still starts where it does.
        bounds.push(draft.start, draft.end);
        drafts.splice(at, 1);
        for (const inner of drafts.slice(at)) inner.depth -= 1;
      }
    }
    for (const child of children) {
      if (!placed.has(child)) branch(child, 0);
    }
  };

  for (const root of lineage.roots) turns(root);

  if (drafts.length === 0) return { spans: [], totalMs: 0 };
  const origin = Math.min(...drafts.map((span) => span.start), ...bounds);
  const finish = Math.max(...drafts.map((span) => span.end), ...bounds);
  return {
    spans: drafts.map(({ start, end, ...span }) => ({
      ...span,
      startMs: start - origin,
      durationMs: Math.max(0, end - start),
    })),
    totalMs: finish - origin,
  };
}

const ROW_PAGE = 200;

/**
 * A trace on one time axis: `TraceWaterfall` over `atifSpans`, a row for
 * each thing the agent did, the first 200 at first and more on
 * request. Hovering or focusing a row shows its details: the call, its model
 * call's tokens and times.
 */
export function AtifWaterfall({
  document,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  document: AtifTrajectoriesDocument;
}) {
  const { spans, totalMs } = useMemo(() => atifSpans(document), [document]);
  // A document for another run starts over at one page; the same run's next
  // document (as a running trace grows) keeps the rows already shown.
  const run = document.trajectories[0]?.trajectory_id;
  const [paged, setPaged] = useState({ run, shown: ROW_PAGE });
  const shown = paged.run === run ? paged.shown : ROW_PAGE;
  const more = spans.length - shown;
  return (
    <div
      data-slot="atif-waterfall"
      className={cn("flex w-full min-w-0 flex-col gap-1", className)}
      {...props}
    >
      <TraceWaterfall
        spans={spans}
        totalMs={totalMs}
        visibleCount={shown}
        // Flat: a trace sits in its page, without the element's own card.
        className="max-w-none rounded-none border-0 bg-transparent p-0 dark:bg-transparent"
      />
      {more > 0 ? (
        <button
          type="button"
          onClick={() => setPaged({ run, shown: shown + ROW_PAGE })}
          className={cn(ghostButton, "h-7 self-start px-2 text-xs")}
        >
          {`Show ${Math.min(more, ROW_PAGE)} more of ${spans.length} rows`}
        </button>
      ) : null}
    </div>
  );
}
