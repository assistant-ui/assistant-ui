// What packages/atif's converters share: the ATIF v2.0 draft revision their documents follow, and the steps every
// converter takes to finish a document. ATIF is the Agent Trajectory Interchange Format of the Harbor framework
// (Apache-2.0), drafted as RFC 0004 (https://github.com/harbor-framework/harbor/pull/4134). Its types are atif-ui's
// (packages/atif-ui, copied from assistant-ui), at the revision below: the one copy of them in Alto, so a document a
// converter writes is the document atif-ui draws.
import type {
  AtifTrajectoriesDocument,
  DocumentMeta,
  FinalMetrics,
  Session,
  SessionRecord,
  Step,
  StepMetrics,
  TrajectoryWithSteps,
} from "atif-ui/atif";

/** The draft this package follows: RFC 0004 at this commit of its pull request (Dec 5, 2026), the one atif-ui's types
 * follow. packages/atif-ui/sync.mjs doesn't touch this file: when a sync moves atif-ui to another revision, a person
 * moves this one by hand. */
export const RFC = {
  rfc: "0004",
  url: "https://github.com/harbor-framework/harbor/pull/4134",
  revision: "67d6cacab343b5c376222409a9466fa01ed6cf53",
} as const;

/** The extension namespace this package writes its own fields under (where a step came from in the raw file). */
export const NAMESPACE = "com.assistant-ui.tracelake";

/** What every converter's document says about itself: the draft revision it follows and the converter that wrote it. */
export function documentMeta(converter: string): DocumentMeta {
  return {
    schema_version: "ATIF-v2.0",
    document_type: "trajectories",
    extensions: { [NAMESPACE]: { converter, atif_rfc: { ...RFC } } },
  };
}

/** A trajectory that would read as running, with no step for this long, reads as "interrupted" (interrupted). */
const INTERRUPTED_MS = 6 * 3600_000;

/**
 * Phase 3 of the draft's consolidation for one trajectory whose steps are final: step ids 1..N, start and end time,
 * the rollup of the steps' metrics, and a status from the last step when none was set. It doesn't depend on when it
 * runs: a converter whose readers want an old "running" one to read "interrupted" applies interrupted after.
 */
export function finish(
  t: TrajectoryWithSteps,
  reported?: FinalMetrics,
): TrajectoryWithSteps {
  t.steps.forEach((s, i) => (s.step_id = i + 1));
  const times = t.steps
    .flatMap((s) => [
      s.start_time,
      s.end_time,
      ...(s.actions ?? []).flatMap((a) => [a.start_time, a.end_time]),
    ])
    .filter((x): x is string => !!x);
  const sorted = times
    .map((x) => [Date.parse(x), x] as const)
    .filter(([n]) => Number.isFinite(n))
    .sort((a, b) => a[0] - b[0]);
  const tr = t.trajectory;
  if (sorted.length) {
    tr.start_time = sorted[0]![1];
    tr.end_time = sorted[sorted.length - 1]![1];
  }
  const fm: FinalMetrics = { total_steps: t.steps.length };
  const sum = (key: keyof StepMetrics, into: keyof FinalMetrics) => {
    const values = t.steps
      .map((s) => s.metrics?.[key])
      .filter((v): v is number => typeof v === "number");
    if (values.length)
      (fm as Record<string, number>)[into] = values.reduce((a, b) => a + b, 0);
  };
  sum("input_tokens", "total_input_tokens");
  sum("output_tokens", "total_output_tokens");
  sum("cache_read_tokens", "total_cache_read_tokens");
  sum("cache_write_tokens", "total_cache_write_tokens");
  sum("reasoning_tokens", "total_reasoning_tokens");
  if (sorted.length)
    fm.total_duration_ms = sorted[sorted.length - 1]![0] - sorted[0]![0];
  tr.final_metrics = { ...fm, ...reported };
  if (!tr.status) {
    // From the last user or agent step: a system step after the reply (a note, a local command) leaves it as it was.
    const last = [...t.steps]
      .reverse()
      .find((s) => s.source === "agent" || s.source === "user");
    // An agent step that ended in an error failed, whatever stop reason it was written with.
    const reason =
      last?.source === "agent"
        ? last.error
          ? "errored"
          : last.stop_reason
        : undefined;
    tr.status =
      reason === "completed" ||
      reason === "cancelled" ||
      reason === "context_limit"
        ? reason
        : reason &&
            ["max_tokens", "errored", "timed_out", "refused"].includes(reason)
          ? "failed"
          : "running";
  }
  return t;
}

/** A trajectory still running with nothing new for INTERRUPTED_MS reads "interrupted": the agent was stopped (killed, cut off), not working. */
export function interrupted(t: TrajectoryWithSteps): TrajectoryWithSteps {
  const tr = t.trajectory;
  const end = tr.end_time ? Date.parse(tr.end_time) : NaN;
  if (
    tr.status === "running" &&
    Number.isFinite(end) &&
    Date.now() - end > INTERRUPTED_MS
  )
    tr.status = "interrupted";
  return t;
}

/**
 * The step of a trajectory's parent that started it (the step holding parent_action_id): the one piece of the draft's
 * lineage a reader can't work out from parent_trajectory_id alone (atif-ui's atifLineage derives ancestors, depth and
 * children itself).
 */
export function link(doc: AtifTrajectoriesDocument): AtifTrajectoriesDocument {
  const byId = new Map(doc.trajectories.map((t) => [t.trajectory_id, t]));
  for (const t of doc.trajectories) {
    const parent = t.trajectory.parent_trajectory_id
      ? byId.get(t.trajectory.parent_trajectory_id)
      : undefined;
    const at =
      parent && t.trajectory.parent_action_id
        ? parent.steps.find((s) =>
            s.actions?.some(
              (a) => a.action_id === t.trajectory.parent_action_id,
            ),
          )
        : undefined;
    if (at) t.trajectory.parent_step_id = at.step_id;
  }
  return doc;
}

/** A session's rollup over its trajectories' steps (the draft's Session.final_metrics: native steps only). */
export function sessionOf(
  session_id: string,
  title: string | undefined,
  trajectories: TrajectoryWithSteps[],
  reported?: FinalMetrics,
): SessionRecord {
  const all = trajectories.filter((t) => t.session_id === session_id);
  const fm: FinalMetrics = {};
  for (const key of [
    "total_input_tokens",
    "total_output_tokens",
    "total_cache_read_tokens",
    "total_cache_write_tokens",
    "total_reasoning_tokens",
    "total_steps",
  ] as const) {
    const values = all
      .map((t) => t.trajectory.final_metrics?.[key])
      .filter((v): v is number => typeof v === "number");
    if (values.length) fm[key] = values.reduce((a, b) => a + b, 0);
  }
  // By instant, not by string: trajectories can write their times at different UTC offsets.
  const byTime = (xs: (string | undefined)[]) =>
    xs
      .filter((x): x is string => !!x && Number.isFinite(Date.parse(x)))
      .sort((a, b) => Date.parse(a) - Date.parse(b));
  const starts = byTime(all.map((t) => t.trajectory.start_time));
  const ends = byTime(all.map((t) => t.trajectory.end_time));
  const session: Session = {
    ...(title && { title }),
    ...(starts[0] && { start_time: starts[0] }),
    ...(ends.length && { end_time: ends[ends.length - 1] }),
  };
  if (session.start_time && session.end_time)
    fm.total_duration_ms =
      Date.parse(session.end_time) - Date.parse(session.start_time);
  session.final_metrics = { ...fm, ...reported };
  return { type: "session", session_id, session };
}

/** The usage of a session, as Tracelake's list shows it: what its files' summaries add up to. */
export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/**
 * What a converter knows of one of an agent's files from its lines alone, kept up to date as lines are appended: the
 * index Tracelake lists sessions by. JSON, so it can be stored between appends. A converter's `summarize` folds lines in.
 */
export interface FileSummary {
  title?: string;
  /** Where the title came from, when an agent has titles of more than one kind (Claude Code: custom wins over ai). */
  titleFrom?: string;
  cwd?: string;
  first?: string;
  last?: string;
  usage: Usage;
  /** Output tokens per model. */
  models: Record<string, number>;
  /** Messages whose usage may still change (an agent writes one message over several lines): id, usage, model. */
  open: [string, Usage, string?][];
  lines: number;
}

export const emptySummary = (): FileSummary => ({
  usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  models: {},
  open: [],
  lines: 0,
});

/**
 * A timestamp as one instant spelled one way (ISO 8601 in UTC, with milliseconds), so its text sorts as its time does:
 * agents write offsets and precisions that don't ("18:00:00+01:00" is before "17:01:00Z"). Undefined when not a time.
 */
export function isoTime(at: string | undefined): string | undefined {
  const t = at === undefined ? NaN : Date.parse(at);
  return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
}

/** Widens a summary's first and last to take in a line's timestamp. */
export function stretchTimes(s: FileSummary, at: string | undefined) {
  const iso = isoTime(at);
  if (!iso) return;
  // Kept ones may predate isoTime, so they are read as times too.
  if (!s.first || iso < (isoTime(s.first) ?? s.first)) s.first = iso;
  if (!s.last || iso > (isoTime(s.last) ?? s.last)) s.last = iso;
}

/** A summary's usage with its open messages counted in. */
export function usageOf(s: FileSummary): Usage {
  const u = { ...s.usage };
  for (const [, o] of s.open) {
    u.input += o.input;
    u.output += o.output;
    u.cacheRead += o.cacheRead;
    u.cacheWrite += o.cacheWrite;
  }
  return u;
}

/** A summary's output tokens per model, its open messages counted in. */
export function modelsOf(s: FileSummary): Record<string, number> {
  const out = { ...s.models };
  for (const [, u, model] of s.open)
    if (model) out[model] = (out[model] ?? 0) + u.output;
  return out;
}

/** One of an agent's files, by its path in the agent's store, as its converter groups it. */
export interface FileRole {
  /** The session the file belongs to. */
  session: string;
  /** main: the session's own log; part: anything else of it (a sub-agent's log, a tool's saved output, metadata). */
  role: "main" | "part";
  /** Whether summarize reads it (a log of the session's messages). */
  log: boolean;
}

/**
 * What a converter knows of an agent's files without converting any: how they group into sessions, and the summary of
 * a log. Apart from Converter so a program that only sorts and indexes files (Tracelake's CLI) carries no converter.
 */
export interface AgentFiles {
  /** The agent's name in ATIF (agent.name) and in Tracelake. */
  agent: string;
  /** The file at this path of the agent's store (relative, "/"-separated), or undefined when it isn't a session's. */
  roleOf(path: string): FileRole | undefined;
  /** Folds one line of a log file into its summary. */
  summarize(summary: FileSummary, line: string): void;
}

/** An agent's converter: its files (AgentFiles), and a session's ATIF document. */
export interface Converter extends AgentFiles {
  /** A session's files (path in the store, their bytes as text), in any number: the document of what's there. */
  convert(files: ReadonlyMap<string, string>): AtifTrajectoriesDocument;
}

/**
 * An agent's session files from a Bakeoff run's trace (its `get`'s `trace`: each file's pieces in order, the file
 * whole once they are put together; a file that started over keeps only its new pieces), by their paths in the
 * agent's store: what a converter reads. Bakeoff's page and the examples gallery's scripts both read a run this way.
 */
export function traceFiles(
  chunks: readonly { path: string; text: string }[],
): Map<string, string> {
  const files = new Map<string, string>();
  for (const c of chunks) files.set(c.path, (files.get(c.path) ?? "") + c.text);
  return files;
}

/**
 * One agent log to one ATIF trajectory, a line at a time: what a converter runs over a whole log (foldText) and a live
 * reader (packages/atif-tail) runs as the log grows, so a log read in chunks cut anywhere gives the trajectory the log
 * read whole gives. Claude Code's (claude-code-fold.ts), Antigravity's (antigravity.ts) and Codex's (codex.ts).
 */
export interface LogFold {
  /** Folds the line numbered n (1-based); a line that isn't JSON (a partial last line) is left out. */
  line(text: string, n: number): void;
  /** Set when the reader must give the lines again from the first, up to `upTo`, to replayLine (Claude Code's rewinds; the others never ask). */
  readonly replay: { upTo: number } | undefined;
  /** One line again during a replay. Lines past upTo go to line() as usual. */
  replayLine(text: string, n: number): void;
  /** A file of the session's beside the log (a tool's whole output, by its path in the agent's store) that arrived after the line that names it. */
  toolResult(name: string, text: string): void;
  /** The steps, in order; a step keeps its object while it changes. */
  readonly steps: readonly Step[];
  /** Steps made or changed since the last takeChanges, and whether any step went away. */
  takeChanges(): { changed: Set<Step>; removed: boolean };
  /** The trajectory: a new header over the steps (the same objects). */
  trajectory(): TrajectoryWithSteps;
  /** The session's title and reported cost, when the log says them. */
  readonly title: string | undefined;
  readonly cost: number | undefined;
}

/** Folds a whole log's text: each line in turn, replaying when the fold asks. */
export function foldText<F extends LogFold>(fold: F, text: string): F {
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    fold.line(lines[i]!, i + 1);
    const replay = fold.replay;
    if (replay)
      for (let j = 0; j < replay.upTo; j++) fold.replayLine(lines[j]!, j + 1);
  }
  return fold;
}

/** A session's document over its trajectories, for an agent whose sessions are one log each (Antigravity, Codex). */
export function oneLogDocument(
  converter: string,
  trajectories: TrajectoryWithSteps[],
  session: string | undefined,
  title?: string,
): AtifTrajectoriesDocument {
  const doc: AtifTrajectoriesDocument = {
    meta: documentMeta(converter),
    trajectories,
  };
  link(doc);
  if (session) doc.sessions = [sessionOf(session, title, trajectories)];
  return doc;
}
