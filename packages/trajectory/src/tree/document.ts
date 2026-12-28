/**
 * What the tree reads from a document beyond one step: times, the run's
 * totals, where each trajectory sits (its lineage), and an action's outcome
 * and summary.
 */
import type {
  Action,
  FinalMetrics,
  Step,
  Timestamp,
  TrajectoryDocument,
  TrajectoryWithSteps,
} from "../types.ts";

/** Milliseconds since the epoch for an RFC 3339 timestamp, if it parses. */
export function trajectoryTime(
  value: Timestamp | undefined,
): number | undefined {
  if (value === undefined) return undefined;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? undefined : ms;
}

const sum = (values: (number | undefined)[]) =>
  values.some((value) => value !== undefined)
    ? values.reduce<number>((total, value) => total + (value ?? 0), 0)
    : undefined;

const callsLlm = (step: Step) =>
  step.metrics !== undefined ||
  (step.source === "agent" &&
    (step.stop_reason !== undefined ||
      (step.content ?? []).some((part) => part.action_id === undefined)));

/**
 * What a whole document cost, the way the RFC rolls up a session: every
 * native step of every trajectory (rewinds, retries and subagents included,
 * copied steps left out), with a total cost only when every model call
 * reported one. A document carrying a single session with `final_metrics`
 * keeps the producer's numbers.
 */
export function trajectoryTotals(document: TrajectoryDocument): FinalMetrics {
  const [only, ...others] = document.sessions ?? [];
  if (only?.session.final_metrics && others.length === 0) {
    return only.session.final_metrics;
  }

  const steps = document.trajectories.flatMap((entry) =>
    entry.steps.filter((step) => step.original_trajectory_id === undefined),
  );
  const metered = [
    ...steps.filter(callsLlm).map((step) => step.metrics ?? {}),
    ...steps.flatMap((step) =>
      (step.actions ?? []).flatMap((action) =>
        action.metrics ? [action.metrics] : [],
      ),
    ),
  ];
  const starts = document.trajectories.flatMap((entry) => [
    trajectoryTime(entry.trajectory.start_time),
    ...entry.steps.map((step) => trajectoryTime(step.start_time)),
  ]);
  const ends = document.trajectories.flatMap((entry) => [
    trajectoryTime(entry.trajectory.end_time),
    ...entry.steps.map((step) =>
      trajectoryTime(step.end_time ?? step.start_time),
    ),
  ]);
  const known = (values: (number | undefined)[]) =>
    values.filter((value) => value !== undefined);
  const first = Math.min(...known(starts));
  const last = Math.max(...known(ends));

  const totals: FinalMetrics = {
    total_steps: steps.length,
    total_llm_calls: metered.length,
  };
  const fields = {
    total_input_tokens: sum(metered.map((m) => m.input_tokens)),
    total_output_tokens: sum(metered.map((m) => m.output_tokens)),
    total_cache_read_tokens: sum(metered.map((m) => m.cache_read_tokens)),
    total_cache_write_tokens: sum(metered.map((m) => m.cache_write_tokens)),
    total_reasoning_tokens: sum(metered.map((m) => m.reasoning_tokens)),
    total_cost_usd: metered.every((m) => m.cost_usd !== undefined)
      ? sum(metered.map((m) => m.cost_usd))
      : undefined,
    total_duration_ms:
      Number.isFinite(first) && Number.isFinite(last)
        ? last - first
        : undefined,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) totals[key as keyof typeof fields] = value;
  }
  return totals;
}

/** Where each trajectory sits in the tree its lineage pointers describe. */
export interface TrajectoryLineage {
  roots: TrajectoryWithSteps[];
  /** Children spawned by an action, keyed by `trajectoryActionKey`. */
  byAction: Map<string, TrajectoryWithSteps[]>;
  /** Every other child, keyed by its parent's `trajectory_id`. */
  byTrajectory: Map<string, TrajectoryWithSteps[]>;
  /**
   * Each trajectory's steps without those copied from a trajectory the
   * document also holds (a self-contained fork repeats its parent's steps,
   * stamped with `original_trajectory_id`), so nothing is shown twice. Keyed
   * by `trajectory_id`.
   */
  ownSteps: Map<string, Step[]>;
}

export const trajectoryActionKey = (trajectoryId: string, actionId: string) =>
  JSON.stringify([trajectoryId, actionId]);

const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};

/**
 * Places every trajectory once: under the action that spawned it
 * (`canonical.subagent.trajectory_id`, or `parent_action_id`), else under its
 * parent trajectory, else as a root. A placement that would loop back to the
 * trajectory itself is dropped, so every trajectory stays reachable and the
 * tree stays finite.
 */
export function trajectoryLineage(
  document: TrajectoryDocument,
): TrajectoryLineage {
  const ids = new Set(document.trajectories.map((t) => t.trajectory_id));
  const actions = new Map<string, string>();
  const spawned = new Map<string, string>();
  for (const entry of document.trajectories) {
    for (const step of entry.steps) {
      for (const action of step.actions ?? []) {
        const key = trajectoryActionKey(entry.trajectory_id, action.action_id);
        actions.set(key, entry.trajectory_id);
        const child = action.canonical?.subagent?.trajectory_id;
        if (child !== undefined && !spawned.has(child)) spawned.set(child, key);
      }
    }
  }

  const placement = new Map<string, { owner: string; action?: string }>();
  for (const entry of document.trajectories) {
    const { parent_trajectory_id: parent, parent_action_id } = entry.trajectory;
    const viaAction =
      spawned.get(entry.trajectory_id) ??
      (parent !== undefined && parent_action_id !== undefined
        ? trajectoryActionKey(parent, parent_action_id)
        : undefined);
    const owner = viaAction === undefined ? undefined : actions.get(viaAction);
    if (owner !== undefined && viaAction !== undefined) {
      placement.set(entry.trajectory_id, { owner, action: viaAction });
    } else if (parent !== undefined && ids.has(parent)) {
      placement.set(entry.trajectory_id, { owner: parent });
    }
  }
  for (const id of ids) {
    const seen = new Set<string>();
    let cursor = placement.get(id)?.owner;
    while (cursor !== undefined && !seen.has(cursor)) {
      if (cursor === id) {
        placement.delete(id);
        break;
      }
      seen.add(cursor);
      cursor = placement.get(cursor)?.owner;
    }
  }

  const lineage: TrajectoryLineage = {
    roots: [],
    byAction: new Map(),
    byTrajectory: new Map(),
    ownSteps: new Map(
      document.trajectories.map((entry) => [
        entry.trajectory_id,
        entry.steps.filter(
          (step) =>
            step.original_trajectory_id === undefined ||
            step.original_trajectory_id === entry.trajectory_id ||
            !ids.has(step.original_trajectory_id),
        ),
      ]),
    ),
  };
  for (const entry of document.trajectories) {
    const place = placement.get(entry.trajectory_id);
    if (place === undefined) lineage.roots.push(entry);
    else if (place.action !== undefined)
      push(lineage.byAction, place.action, entry);
    else push(lineage.byTrajectory, place.owner, entry);
  }
  return lineage;
}

/** An action that errored or whose shell command exited non-zero. */
export const trajectoryActionFailed = (action: Action) =>
  action.errored === true ||
  action.error !== undefined ||
  (action.canonical?.shell_command?.exit_code ?? 0) !== 0;

export const FILE_PATH_ARGUMENTS = ["file_path", "filePath", "path"] as const;

const FIRST_STRING_ARGUMENTS = [
  "command",
  ...FILE_PATH_ARGUMENTS,
  "pattern",
  "query",
  "url",
  "description",
  "prompt",
];

/** One line naming what an action did: its command, path, query or URL. */
export function trajectoryActionSummary(action: Action): string | undefined {
  const canonical = action.canonical;
  const known =
    canonical?.shell_command?.command ??
    canonical?.file_read?.path ??
    canonical?.file_write?.path ??
    canonical?.file_delete?.path ??
    canonical?.file_search?.query ??
    canonical?.search?.query ??
    canonical?.web_fetch?.url ??
    canonical?.subagent?.agent_name ??
    canonical?.subagent?.prompt;
  if (known !== undefined) return known;
  const args = action.arguments ?? {};
  for (const key of FIRST_STRING_ARGUMENTS) {
    const value = args[key];
    if (typeof value === "string") return value;
  }
  return Object.values(args).find((value) => typeof value === "string") as
    | string
    | undefined;
}

/** The working directory a trajectory ran in, when it says. */
export const trajectoryCwd = (entry: TrajectoryWithSteps) =>
  entry.trajectory.environments?.find((env) => env.cwd !== undefined)?.cwd;
