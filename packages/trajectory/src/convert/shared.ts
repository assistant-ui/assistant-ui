// What the converters share: the meta their documents carry, and the steps every converter takes to finish a document.
import type {
  TrajectoryDocument,
  DocumentMeta,
  FinalMetrics,
  Session,
  SessionRecord,
  Step,
  TrajectoryWithSteps,
} from "../types.ts";
import { TRAJECTORY_SCHEMA_VERSION } from "../parse.ts";

/** The extension namespace this package writes its own fields under (where a step came from in the raw file). */
export const NAMESPACE = "com.assistant-ui.tracelake";

/** What every converter's document says about itself: its schema version and the converter that wrote it. */
export function documentMeta(converter: string): DocumentMeta {
  return {
    schema_version: TRAJECTORY_SCHEMA_VERSION,
    document_type: "trajectories",
    extensions: { [NAMESPACE]: { converter } },
  };
}

/** A trajectory that would read as running, with no step for this long, reads as "interrupted" (interrupted). */
const INTERRUPTED_MS = 6 * 3600_000;

const SUMMED = [
  ["input_tokens", "total_input_tokens"],
  ["output_tokens", "total_output_tokens"],
  ["cache_read_tokens", "total_cache_read_tokens"],
  ["cache_write_tokens", "total_cache_write_tokens"],
  ["reasoning_tokens", "total_reasoning_tokens"],
] as const;

/**
 * The consolidation of one trajectory whose steps are final: step ids 1..N, start and end time,
 * the rollup of the steps' metrics, and a status from the last step when none was set. It doesn't depend on when it
 * runs: a converter whose readers want an old "running" one to read "interrupted" applies interrupted after.
 */
export function finish(
  t: TrajectoryWithSteps,
  reported?: FinalMetrics,
): TrajectoryWithSteps {
  let start = Infinity;
  let end = -Infinity;
  let startTime: string | undefined;
  let endTime: string | undefined;
  // One instant can be spelled in several ways: the start keeps the first spelling in step order, the end the last.
  const span = (time: string | undefined) => {
    const at = time ? Date.parse(time) : NaN;
    if (!Number.isFinite(at)) return;
    if (at < start) {
      start = at;
      startTime = time;
    }
    if (at >= end) {
      end = at;
      endTime = time;
    }
  };
  const sums: Partial<Record<(typeof SUMMED)[number][0], number>> = {};
  t.steps.forEach((s, i) => {
    s.step_id = i + 1;
    span(s.start_time);
    span(s.end_time);
    for (const a of s.actions ?? []) {
      span(a.start_time);
      span(a.end_time);
    }
    if (!s.metrics) return;
    for (const [key] of SUMMED) {
      const value = s.metrics[key];
      if (typeof value === "number") sums[key] = (sums[key] ?? 0) + value;
    }
  });
  const tr = t.trajectory;
  const fm: FinalMetrics = { total_steps: t.steps.length };
  for (const [key, into] of SUMMED) {
    const total = sums[key];
    if (total !== undefined) fm[into] = total;
  }
  if (startTime !== undefined && endTime !== undefined) {
    tr.start_time = startTime;
    tr.end_time = endTime;
    fm.total_duration_ms = end - start;
  }
  tr.final_metrics = { ...fm, ...reported };
  if (!tr.status) {
    // From the last user or agent step, or a later one that ended the turn: any other system step after the reply (a
    // note, a local command) leaves it as it was.
    const last = t.steps.findLast(
      (s) => s.source === "agent" || s.source === "user" || s.stop_reason,
    );
    // An agent step that ended in an error failed, whatever stop reason it was written with.
    const reason =
      last?.source === "agent" && last.error ? "errored" : last?.stop_reason;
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
 * The step of a trajectory's parent that started it (the step holding parent_action_id): the one piece of the
 * lineage a reader can't work out from parent_trajectory_id alone (a reader derives ancestors, depth and children
 * itself).
 */
export function link(doc: TrajectoryDocument): TrajectoryDocument {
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
    if (at?.step_id !== undefined) t.trajectory.parent_step_id = at.step_id;
  }
  return doc;
}

/** A session's rollup over its trajectories' steps (Session.final_metrics: native steps only). */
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
  /** The agent's name in a trajectory (agent.name) and in Tracelake. */
  agent: string;
  /** The file at this path of the agent's store (relative, "/"-separated), or undefined when it isn't a session's. */
  roleOf(path: string): FileRole | undefined;
  /** Folds one line of a log file into its summary. */
  summarize(summary: FileSummary, line: string): void;
}

/** An agent's converter: its files (AgentFiles), and a session's document. */
export interface Converter extends AgentFiles {
  /** A session's files (path in the store, their bytes as text), in any number: the document of what's there. */
  convert(files: ReadonlyMap<string, string>): TrajectoryDocument;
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
 * One agent log to one trajectory, a line at a time: what a converter runs over a whole log (foldText) and a live
 * reader runs as the log grows, so a log read in batches of complete lines gives the trajectory the log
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

/** Feed complete lines to a fresh fold. Hold an unterminated tail until the next chunk, so replay uses the same one-based line numbers as the log. */
export function foldLines(fold: LogFold, readLine: (number: number) => string) {
  let lineNumber = 0;
  return (lines: Iterable<string>) => {
    for (const line of lines) {
      fold.line(line, ++lineNumber);
      const replay = fold.replay;
      if (replay)
        for (let n = 1; n <= replay.upTo; n++) fold.replayLine(readLine(n), n);
    }
  };
}

export function foldText<F extends LogFold>(fold: F, text: string): F {
  const lines = text.split("\n");
  foldLines(fold, (n) => lines[n - 1]!)(lines);
  return fold;
}

/** A session's document over its trajectories, for an agent whose sessions are one log each (Antigravity, Codex). */
export function oneLogDocument(
  converter: string,
  trajectories: TrajectoryWithSteps[],
  session: string | undefined,
  title?: string,
): TrajectoryDocument {
  const doc: TrajectoryDocument = {
    meta: documentMeta(converter),
    trajectories,
  };
  link(doc);
  if (session) doc.sessions = [sessionOf(session, title, trajectories)];
  return doc;
}
