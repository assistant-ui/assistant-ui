// Claude Code's session files to trajectories, and the summary Tracelake lists them by.
//
// Where Claude Code keeps them, relative to ~/.claude/projects (or $CLAUDE_CONFIG_DIR/projects):
//
//   <project>/<session id>.jsonl                          the session's log: one JSON object per line
//   <project>/<session id>/subagents/**/agent-<id>.jsonl  a sub-agent's log, and agent-<id>.meta.json beside it
//                                                         (its type, description, model and the parent's tool call)
//   <project>/<session id>/tool-results/<name>.txt        a tool's output too large for the log, which keeps a
//                                                         ~2 KB preview of it inside <persisted-output>
//   <project>/<session id>/…                              anything else of the session's (custom-title.json, …)
//   bakeoff/…                                             not Claude Code's: a Bakeoff run's record of each command
//                                                         its Bash calls ran (bakeoff.ts), onto those calls
//
// A log is a tree through uuid/parentUuid. What the converter reads of it, by line type:
//
//   assistant   one Anthropic API message, written as several lines, one per content block, each repeating the same
//               message.id and the usage so far: they fold into one agent step, whose metrics are the
//               last line's (snapshot-replaced, never summed). thinking keeps its signature; tool_use opens an action.
//   user        a prompt (a user step; isMeta lines and promptSource "system" ones, which Claude Code writes itself, such
//               as a background task's <task-notification>, a system step), or tool_result
//               blocks: each one's output, error and end time go onto the action it answers, with a persisted
//               output's whole text from tool-results/ when the bundle has it. A sub-agent's result names its agent,
//               which becomes the action's canonical.subagent.trajectory_id.
//   system      compact_boundary: a system step with compaction (tokens before and after; the isCompactSummary user
//               line after it is its summary). api_error: a system step with error. local_command, informational,
//               away_summary, model_refusal_fallback: a system step with the text.
//   api-request its timestamp is when the model call started: the agent step's start_time, so a step spans its model
//               call and duration_ms is that call's wall time.
//   custom-title, ai-title   the trajectory's title (a custom title wins).
//   cost-state  the session's reported cost (final_metrics.total_cost_usd, cost_source "reported").
//
// The winning path: the last line in the file is where the session is now (a rewind appends its new branch), and its
// chain of parents back to the first line is the trajectory. A compaction boundary has no parentUuid but a
// logicalParentUuid, which the chain follows when it is an earlier line (else the line before the boundary). Lines the chain doesn't pass but that belong to a step on it are
// kept: the other blocks of a message on it, and the results of parallel tool calls (each result's parent is its own
// tool call, so the chain passes only one of them). What is left off is a rewound or retried branch.
//
// Mappings ported from Harbor's own Claude Code converter (harbor-framework/harbor, Apache-2.0,
// src/harbor/agents/installed/claude_code.py at 88861296): input tokens as input + cache read + cache creation,
// OpenRouter's plain reasoning inside redacted_thinking, and how a tool result's content becomes text.
//
// The steps are built by claudeCodeFold (claude-code-fold.ts), a line at a time, so a live reader that folds a log as
// it grows gets the document convert gives for the same lines.
import type {
  TrajectoryDocument,
  FinalMetrics,
  TrajectoryWithSteps,
} from "../types.ts";
import { addBakeoffCommands } from "./bakeoff.ts";
import {
  documentMeta,
  foldText,
  interrupted,
  link,
  sessionOf,
  type AgentFiles,
  type Converter,
  type FileRole,
  type FileSummary,
  type Usage,
  stretchTimes,
} from "./shared.ts";
import {
  claudeCodeFold,
  isObj,
  str,
  usageFrom,
  type Json,
} from "./claude-code-fold.ts";

/** The converter's version: a document records which one wrote it. */
const CONVERTER = "claude-code@2";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** How many messages a summary keeps open: lines of one message come close together, but not always next to each other. */
const OPEN = 16;

function roleOf(path: string): FileRole | undefined {
  const parts = path.split("/");
  if (parts.length < 2 || parts.some((p) => !p || p === "." || p === ".."))
    return undefined;
  const [, second, ...rest] = parts;
  if (
    rest.length === 0 &&
    second!.endsWith(".jsonl") &&
    UUID.test(second!.slice(0, -6))
  )
    return {
      session: second!.slice(0, -6).toLowerCase(),
      role: "main",
      log: true,
    };
  if (rest.length === 0 || !UUID.test(second!)) return undefined;
  const log =
    rest[0] === "subagents" &&
    /^agent-[^/]+\.jsonl$/.test(rest[rest.length - 1]!);
  return { session: second!.toLowerCase(), role: "part", log };
}

/**
 * Folds one line of a log into its summary, from the line's own top-level fields (a tool's input can hold a
 * "timestamp" or "type" of its own). A message seen again within the open window replaces its entry rather than adding.
 */
function summarize(s: FileSummary, line: string): void {
  if (!line.trim()) return;
  s.lines++;
  let o: Json;
  try {
    const v: unknown = JSON.parse(line);
    if (!isObj(v)) return;
    o = v;
  } catch {
    return;
  }
  stretchTimes(s, str(o.timestamp));
  const cwd = str(o.cwd);
  if (!s.cwd && cwd) s.cwd = cwd;
  if (o.type === "custom-title" && str(o.customTitle))
    Object.assign(s, { title: o.customTitle, titleFrom: "custom" });
  if (o.type === "ai-title" && str(o.aiTitle) && s.titleFrom !== "custom")
    Object.assign(s, { title: o.aiTitle, titleFrom: "ai" });
  if (o.type !== "assistant" || !isObj(o.message)) return;
  const id = str(o.message.id);
  const usage = usageFrom(o.message.usage);
  if (!id || !usage) return;
  const model = str(o.message.model);
  const i = s.open.findIndex(([k]) => k === id);
  const entry: [string, Usage, string?] =
    model && model !== "<synthetic>" ? [id, usage, model] : [id, usage];
  if (i >= 0) s.open[i] = entry;
  else s.open.push(entry);
  while (s.open.length > OPEN) close(s, s.open.shift()!);
}

/** Counts a message whose lines are all in. */
function close(s: FileSummary, [, u, model]: [string, Usage, string?]) {
  s.usage.input += u.input;
  s.usage.output += u.output;
  s.usage.cacheRead += u.cacheRead;
  s.usage.cacheWrite += u.cacheWrite;
  if (model) s.models[model] = (s.models[model] ?? 0) + u.output;
}

/** The id in a sub-agent's log's name, agent-<id>.jsonl: from the first `agent-` in the path's last part. */
function subagentId(path: string): string | undefined {
  const name = path.slice(path.lastIndexOf("/") + 1);
  if (!name.endsWith(".jsonl")) return undefined;
  const start = name.indexOf("agent-");
  const end = name.length - ".jsonl".length;
  return start < 0 || start + "agent-".length >= end
    ? undefined
    : name.slice(start + "agent-".length, end);
}

/** A sub-agent's log: its id (agent-<id>.jsonl) and its agent-<id>.meta.json, when `meta` holds it. */
export function subagentOf(
  path: string,
  metaText: string | undefined,
): { id: string; meta?: Json } {
  const id = subagentId(path);
  if (id === undefined)
    throw new Error("Not a sub-agent's log: its name isn't agent-<id>.jsonl");
  if (metaText === undefined) return { id };
  try {
    const m: unknown = JSON.parse(metaText);
    return isObj(m) ? { id, meta: m } : { id };
  } catch {
    return { id };
  }
}

/**
 * A session's document from its trajectories (the session's own first, then sub-agents'), as the folds made them: a
 * sub-agent a sub-agent started (a workflow's) hangs under the trajectory whose action started it, each sub-agent
 * names its parent's step, and the session rolls them up.
 */
export function sessionDocument(
  trajectories: TrajectoryWithSteps[],
  session: string | undefined,
  title: string | undefined,
  cost: number | undefined,
): TrajectoryDocument {
  const owner = new Map<string, string>();
  for (const t of trajectories)
    for (const s of t.steps)
      for (const a of s.actions ?? []) owner.set(a.action_id, t.trajectory_id);
  for (const t of trajectories) {
    const by = t.trajectory.parent_action_id
      ? owner.get(t.trajectory.parent_action_id)
      : undefined;
    if (by && by !== t.trajectory_id) t.trajectory.parent_trajectory_id = by;
  }
  const doc: TrajectoryDocument = {
    meta: documentMeta(CONVERTER),
    trajectories,
  };
  link(doc);
  const reported: FinalMetrics | undefined =
    cost !== undefined
      ? { total_cost_usd: cost, cost_source: "reported" }
      : undefined;
  if (session)
    doc.sessions = [sessionOf(session, title, trajectories, reported)];
  return doc;
}

/**
 * A session's document from whichever of its files `files` holds (path in the store → text): its own log's trajectory
 * and one per sub-agent log given. A sub-agent whose log isn't given still shows as its parent's action, naming it. A
 * trajectory that reads as running with nothing new for hours reads "interrupted".
 */
function convert(files: ReadonlyMap<string, string>): TrajectoryDocument {
  const trajectories: TrajectoryWithSteps[] = [];
  let title: string | undefined;
  let cost: number | undefined;
  let session: string | undefined;
  const persisted = (name: string) => files.get(name);
  const main = [...files.keys()].find((p) => roleOf(p)?.role === "main");
  if (main) {
    session = roleOf(main)!.session;
    const fold = foldText(
      claudeCodeFold({ path: main, session, persisted }),
      files.get(main)!,
    );
    trajectories.push(fold.trajectory());
    title = fold.title;
    cost = fold.cost;
  }
  for (const [path, text] of files) {
    const role = roleOf(path);
    if (!role?.log || role.role !== "part") continue;
    session ??= role.session;
    const sub = subagentOf(
      path,
      files.get(path.replace(/\.jsonl$/, ".meta.json")),
    );
    trajectories.push(
      foldText(
        claudeCodeFold({
          path,
          session: role.session,
          sub: { ...sub, parent: role.session },
          persisted,
        }),
        text,
      ).trajectory(),
    );
  }
  const doc = sessionDocument(trajectories, session, title, cost);
  for (const t of doc.trajectories) interrupted(t);
  // A Bakeoff run's record of each command its Bash calls ran (bakeoff.ts), when its files hold one.
  addBakeoffCommands(doc, files);
  return doc;
}

export const claudeCodeFiles: AgentFiles = {
  agent: "claude-code",
  roleOf,
  summarize,
};
export const claudeCode: Converter = { ...claudeCodeFiles, convert };
