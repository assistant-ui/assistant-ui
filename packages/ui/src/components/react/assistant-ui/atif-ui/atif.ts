/**
 * ATIF v2.0, the Agent Trajectory Interchange Format, as drafted in Harbor's
 * RFC 0004 at revision 67d6cacab343b5c376222409a9466fa01ed6cf53
 * (https://github.com/harbor-framework/harbor/pull/4134). The RFC is a draft,
 * so these types follow that revision (December 5, 2026).
 *
 * The RFC tells readers to ignore fields and row types they do not know, so
 * every interface here is open: unknown keys stay on the parsed objects, and
 * namespaced data lives under `extensions`.
 */

import { formatTokenCount } from "../utils/tokens";

type Open<T extends string> = T | (string & {});

export type Timestamp = string;
export type Extensions = Record<string, Record<string, unknown>>;

export interface ErrorInfo {
  code?: string;
  message?: string;
  extensions?: Extensions;
}

export interface Principal {
  identifier?: string;
  extensions?: Extensions;
}

export interface BlobReference {
  digest?: string;
  uri?: string;
  media_type: string;
  size_bytes?: number;
  filename?: string;
}

export interface MediaSource extends BlobReference {
  duration_sec?: number;
}

export interface TruncationInfo {
  original_bytes?: number;
  strategy?: Open<"head" | "tail" | "head_tail">;
  blob?: BlobReference;
}

export interface ReasoningContent {
  text?: string;
  summarized?: boolean;
  signature?: string;
}

export type OutputContentPartType = Open<
  "text" | "reasoning" | "data" | "image" | "audio" | "video" | "document"
>;

export interface OutputContentPart {
  type?: OutputContentPartType;
  text?: string;
  reasoning?: ReasoningContent;
  data?: Record<string, unknown>;
  source?: MediaSource;
  truncated_fields?: Record<string, TruncationInfo>;
  extensions?: Extensions;
}

export interface ContentPart extends OutputContentPart {
  type?: Open<OutputContentPartType | "action">;
  action_id?: string;
}

export interface Citation {
  uri?: string;
  title?: string;
  cited_text?: string;
  extensions?: Extensions;
}

export interface CompactionInfo {
  trigger?: Open<
    "limit" | "manual" | "agent" | "subagent_handoff" | "pruning" | "injection"
  >;
  boundary?: Open<"replace" | "truncate" | "append">;
  event_id_start?: string;
  event_id_end?: string;
  step_id_start?: number;
  step_id_end?: number;
  summary?: string;
  tokens_before?: number;
  tokens_after?: number;
  compaction_trajectory_id?: string;
  extensions?: Extensions;
}

export interface ModelMetadata {
  name?: string;
  provider?: string;
  version?: string;
  reasoning_effort?: string;
  reasoning_budget?: number;
  context_window_tokens?: number;
  supported_modalities?: string[];
  parameters?: Record<string, unknown>;
  identifier?: string;
  extensions?: Extensions;
}

export interface GranularTokenUsage {
  model_name?: string;
  modality?: string;
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  cost_usd?: number;
}

/** Token counts are inclusive: `input_tokens` counts cache reads and writes. */
export interface StepMetrics {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  cost_usd?: number;
  cost_source?: Open<"reported" | "estimated">;
  retry_count?: number;
  time_to_first_token_ms?: number;
  duration_ms?: number;
  response_id?: string;
  prompt_token_ids?: number[];
  completion_token_ids?: number[];
  logprobs?: number[];
  granular?: GranularTokenUsage[];
  extensions?: Extensions;
}

export interface FinalMetrics {
  total_input_tokens?: number;
  total_output_tokens?: number;
  total_cache_read_tokens?: number;
  total_cache_write_tokens?: number;
  total_reasoning_tokens?: number;
  total_cost_usd?: number;
  cost_source?: Open<"reported" | "estimated">;
  total_steps?: number;
  total_llm_calls?: number;
  total_duration_ms?: number;
  granular?: GranularTokenUsage[];
  extensions?: Extensions;
}

export interface ApprovalInfo {
  decision: Open<"approved" | "rejected" | "timeout">;
  authority: Open<"user" | "agent" | "policy">;
  reason?: string;
  reviewer?: string;
  decision_time?: Timestamp;
  extensions?: Extensions;
}

export interface CanonicalShellCommand {
  task_id?: string;
  cwd?: string;
  command: string;
  exit_code?: number;
  timeout_sec?: number;
}

export interface CanonicalSubagent {
  trajectory_id?: string;
  uri?: string;
  agent_name?: string;
  agent_identifier?: string;
  prompt?: string;
  usage?: FinalMetrics;
}

export interface CanonicalFileRead {
  scope?: string;
  path: string;
  line_start?: number;
  line_end?: number;
  digest?: string;
}

export interface CanonicalFileWrite {
  scope?: string;
  path: string;
  operation?: Open<"create" | "edit" | "append">;
  diff?: string;
  lines_added?: number;
  lines_deleted?: number;
  before_digest?: string;
  after_digest?: string;
}

export interface CanonicalSearch {
  query: string;
  [field: string]: unknown;
}

export interface CanonicalWebFetch {
  url: string;
  [field: string]: unknown;
}

/**
 * The semantic overlay on an action. The RFC's supplemental 0004-A catalogs
 * 27 variants; the ones typed here are the ones this kit reads, and the rest
 * stay reachable by key.
 */
export interface CanonicalAction {
  type?: string;
  reason?: string;
  mcp?: { server_name: string; server_identifier?: string; tool_name: string };
  shell_command?: CanonicalShellCommand;
  subagent?: CanonicalSubagent;
  file_read?: CanonicalFileRead;
  file_write?: CanonicalFileWrite;
  file_delete?: { scope?: string; path: string };
  file_search?: CanonicalSearch;
  search?: CanonicalSearch;
  web_fetch?: CanonicalWebFetch;
  skill_activate?: { skill_name: string; [field: string]: unknown };
  extensions?: Extensions;
  [variant: string]: unknown;
}

export interface Action {
  action_id: string;
  event_ids?: string[];
  type?: Open<"tool" | "system" | "user_interaction" | "policy" | "internal">;
  parent_action_id?: string;
  executor?: Open<"client" | "environment" | "provider" | "external">;
  environment_name?: string;
  task_id?: string;
  task_detached?: boolean;
  errored?: boolean;
  error?: ErrorInfo;
  name?: string;
  uri?: string;
  arguments?: Record<string, unknown>;
  approval?: ApprovalInfo;
  output?: OutputContentPart[];
  canonical?: CanonicalAction;
  model?: ModelMetadata;
  metrics?: StepMetrics;
  start_time?: Timestamp;
  end_time?: Timestamp;
  truncated_fields?: Record<string, TruncationInfo>;
  extensions?: Extensions;
}

export type TrajectoryLineageReason = Open<
  | "subagent"
  | "fork"
  | "rewind"
  | "retry"
  | "candidate"
  | "compaction"
  | "continuation"
  | "other"
>;

export type StopReason = Open<
  | "completed"
  | "tools"
  | "cancelled"
  | "max_tokens"
  | "context_limit"
  | "timed_out"
  | "errored"
  | "refused"
>;

export interface Step {
  step_id?: number;
  event_ids?: string[];
  original_trajectory_id?: string;
  original_trajectory_reason?: TrajectoryLineageReason;
  source: Open<"system" | "user" | "agent">;
  agent_name?: string;
  start_time?: Timestamp;
  end_time?: Timestamp;
  model?: ModelMetadata;
  compaction?: CompactionInfo;
  content?: ContentPart[];
  actions?: Action[];
  citations?: Citation[];
  error?: ErrorInfo;
  stop_reason?: StopReason;
  metrics?: StepMetrics;
  truncated_fields?: Record<string, TruncationInfo>;
  extensions?: Extensions;
}

export interface ToolDefinition {
  name: string;
  title?: string;
  description?: string;
  input_schema?: Record<string, unknown>;
  output_schema?: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  executor?: string;
  mcp_server?: string;
  identifier?: string;
  extensions?: Extensions;
}

export interface AgentMetadata {
  name: string;
  version?: string;
  role?: string;
  identifier?: string;
  model?: ModelMetadata;
  system_instructions?: string;
  skills?: { name: string; description?: string; [field: string]: unknown }[];
  mcp_servers?: { name: string; [field: string]: unknown }[];
  subagents?: {
    name: string;
    description?: string;
    [field: string]: unknown;
  }[];
  tools?: ToolDefinition[];
  truncated_fields?: Record<string, TruncationInfo>;
  extensions?: Extensions;
}

export interface EnvironmentDefinition {
  name?: string;
  os?: string;
  os_version?: string;
  arch?: string;
  cwd?: string;
  shell?: string;
  identifier?: string;
  sandbox?: Record<string, unknown>;
  vcs?: {
    system?: string;
    repo_uri?: string;
    root_dir?: string;
    branch?: string;
    commit?: string;
    dirty?: boolean;
    [field: string]: unknown;
  };
  extensions?: Extensions;
}

export type TrajectoryStatus = Open<
  | "running"
  /** A converter's: it would read as running, but nothing new came for hours (the agent was stopped). */
  | "interrupted"
  | "completed"
  | "failed"
  | "cancelled"
  | "max_steps"
  | "context_limit"
>;

export interface Trajectory {
  parent_trajectory_id?: string;
  parent_reason?: TrajectoryLineageReason;
  parent_event_id?: string;
  parent_action_id?: string;
  parent_step_id?: number;
  parent_steps_excluded?: boolean;
  ancestor_trajectory_ids?: string[];
  child_trajectory_ids?: string[];
  trajectory_depth?: number;
  version?: string;
  title?: string;
  principal?: Principal;
  status?: TrajectoryStatus;
  error?: ErrorInfo;
  start_time?: Timestamp;
  end_time?: Timestamp;
  agent?: AgentMetadata;
  environments?: EnvironmentDefinition[];
  step_count?: number;
  first_step_id?: number;
  final_metrics?: FinalMetrics;
  tags?: string[];
  notes?: string;
  truncated_fields?: Record<string, TruncationInfo>;
  extensions?: Extensions;
}

export interface Session {
  title?: string;
  principal?: Principal;
  start_time?: Timestamp;
  end_time?: Timestamp;
  final_metrics?: FinalMetrics;
  tags?: string[];
  extensions?: Extensions;
}

export interface DocumentMeta {
  schema_version: string;
  document_type: Open<"events" | "trajectories">;
  create_time?: Timestamp;
  manifest?: Record<string, unknown>;
  extensions?: Extensions;
}

export interface SessionRecord {
  type: "session";
  session_id: string;
  session: Session;
}

export interface ExtensionRecord {
  type: "extension";
  session_id?: string;
  trajectory_id?: string;
  extension: { namespace: string; data: Record<string, unknown> };
}

export interface TrajectoryWithSteps {
  type: "trajectory";
  session_id?: string;
  trajectory_id: string;
  trajectory: Trajectory;
  steps: Step[];
}

/** The RFC's in-memory form of a `"trajectories"` document. */
export interface AtifTrajectoriesDocument {
  meta: DocumentMeta;
  sessions?: SessionRecord[];
  trajectories: TrajectoryWithSteps[];
  extensions?: ExtensionRecord[];
}

/**
 * Integer fields a Proto3 JSON encoder may write as decimal strings, which
 * the RFC asks readers to accept.
 */
const INTEGER_FIELDS = new Set([
  "step_id",
  "first_step_id",
  "parent_step_id",
  "step_count",
  "trajectory_depth",
  "step_id_start",
  "step_id_end",
  "tokens_before",
  "tokens_after",
  "input_tokens",
  "output_tokens",
  "cache_read_tokens",
  "cache_write_tokens",
  "reasoning_tokens",
  "total_input_tokens",
  "total_output_tokens",
  "total_cache_read_tokens",
  "total_cache_write_tokens",
  "total_reasoning_tokens",
  "total_steps",
  "total_llm_calls",
  "duration_ms",
  "time_to_first_token_ms",
  "total_duration_ms",
  "context_window_tokens",
  "reasoning_budget",
  "exit_code",
  "line_start",
  "line_end",
  "lines_added",
  "lines_deleted",
  "retry_count",
  "size_bytes",
  "original_bytes",
  "seq",
]);

/**
 * Fields whose value is the producer's own JSON (tool arguments, extension
 * payloads, schemas), where a key that happens to share a schema field's name
 * is not that field and keeps its value as written.
 */
const FREE_FORM_FIELDS = new Set([
  "arguments",
  "extensions",
  "data",
  "parameters",
  "input_schema",
  "output_schema",
  "annotations",
  "sandbox",
  "manifest",
]);

function reviveIntegers(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) reviveIntegers(item);
    return;
  }
  if (!isObject(value)) return;
  for (const [key, field] of Object.entries(value)) {
    if (FREE_FORM_FIELDS.has(key)) continue;
    if (
      typeof field === "string" &&
      INTEGER_FIELDS.has(key) &&
      /^-?\d+$/.test(field)
    ) {
      value[key] = Number(field);
    } else {
      reviveIntegers(field);
    }
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads a `"trajectories"` document (`.atif.jsonl`) into its in-memory form.
 *
 * Follows the RFC's reader rules: line 1 must be the `meta` row, any
 * `ATIF-v2.x` version is accepted, unknown row types are skipped, steps may
 * arrive interleaved, and an unparseable last line (a write cut short) is
 * dropped. An `"events"` stream has to be consolidated first.
 */
export function parseAtif(text: string): AtifTrajectoriesDocument {
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  const rows: unknown[] = [];
  for (const [index, line] of lines.entries()) {
    try {
      rows.push(JSON.parse(line));
    } catch (error) {
      if (index === lines.length - 1 && index > 0) break;
      throw new Error(`ATIF line ${index + 1} is not JSON`, { cause: error });
    }
  }

  reviveIntegers(rows);
  const [first, ...body] = rows;
  const meta =
    isObject(first) && first["type"] === "meta" ? first["meta"] : undefined;
  if (!isObject(meta) || typeof meta["schema_version"] !== "string") {
    throw new Error("ATIF document has no meta row on line 1");
  }
  if (!meta["schema_version"].startsWith("ATIF-v2.")) {
    throw new Error(`Unsupported ATIF version ${meta["schema_version"]}`);
  }
  if (meta["document_type"] !== "trajectories") {
    throw new Error(
      `Expected an ATIF "trajectories" document, got "${String(meta["document_type"])}"`,
    );
  }

  const document: AtifTrajectoriesDocument = {
    meta: meta as unknown as DocumentMeta,
    trajectories: [],
  };
  const byId = new Map<string, TrajectoryWithSteps>();
  const trajectoryFor = (id: string, sessionId: unknown) => {
    let entry = byId.get(id);
    if (!entry) {
      entry = {
        type: "trajectory",
        trajectory_id: id,
        trajectory: {},
        steps: [],
      };
      if (typeof sessionId === "string") entry.session_id = sessionId;
      byId.set(id, entry);
      document.trajectories.push(entry);
    }
    return entry;
  };

  for (const row of body) {
    if (!isObject(row)) continue;
    const trajectoryId = row["trajectory_id"];
    switch (row["type"]) {
      case "session":
        if (typeof row["session_id"] === "string" && isObject(row["session"])) {
          (document.sessions ??= []).push(row as unknown as SessionRecord);
        }
        break;
      case "trajectory":
        if (typeof trajectoryId === "string" && isObject(row["trajectory"])) {
          trajectoryFor(trajectoryId, row["session_id"]).trajectory = row[
            "trajectory"
          ] as Trajectory;
        }
        break;
      case "step":
        if (typeof trajectoryId === "string" && isObject(row["step"])) {
          trajectoryFor(trajectoryId, row["session_id"]).steps.push(
            row["step"] as unknown as Step,
          );
        }
        break;
      case "extension":
        if (isObject(row["extension"])) {
          (document.extensions ??= []).push(row as unknown as ExtensionRecord);
        }
        break;
    }
  }

  for (const entry of document.trajectories) {
    entry.steps.sort((a, b) => (a.step_id ?? 0) - (b.step_id ?? 0));
  }
  return document;
}

/** Milliseconds since the epoch for an RFC 3339 timestamp, if it parses. */
export function atifTime(value: Timestamp | undefined): number | undefined {
  if (value === undefined) return undefined;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? undefined : ms;
}

/** Milliseconds from `start` to `end`, when both are known. */
export function atifDuration(
  start: Timestamp | undefined,
  end: Timestamp | undefined,
): number | undefined {
  const from = atifTime(start);
  const to = atifTime(end);
  return from === undefined || to === undefined ? undefined : to - from;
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
export function atifTotals(document: AtifTrajectoriesDocument): FinalMetrics {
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
    atifTime(entry.trajectory.start_time),
    ...entry.steps.map((step) => atifTime(step.start_time)),
  ]);
  const ends = document.trajectories.flatMap((entry) => [
    atifTime(entry.trajectory.end_time),
    ...entry.steps.map((step) => atifTime(step.end_time ?? step.start_time)),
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

/** Every model a document names, in the order it first names them. */
export function atifModels(document: AtifTrajectoriesDocument): string[] {
  const names = document.trajectories.flatMap((entry) => [
    entry.trajectory.agent?.model?.name,
    ...entry.steps.map((step) => step.model?.name),
    ...entry.steps.flatMap((step) =>
      (step.actions ?? []).map((action) => action.model?.name),
    ),
  ]);
  return [...new Set(names.filter((name) => name !== undefined))];
}

/** Where each trajectory sits in the tree its lineage pointers describe. */
export interface AtifLineage {
  roots: TrajectoryWithSteps[];
  /** Children spawned by an action, keyed by `atifActionKey`. */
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

export const atifActionKey = (trajectoryId: string, actionId: string) =>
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
export function atifLineage(document: AtifTrajectoriesDocument): AtifLineage {
  const ids = new Set(document.trajectories.map((t) => t.trajectory_id));
  const actions = new Map<string, string>();
  const spawned = new Map<string, string>();
  for (const entry of document.trajectories) {
    for (const step of entry.steps) {
      for (const action of step.actions ?? []) {
        const key = atifActionKey(entry.trajectory_id, action.action_id);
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
        ? atifActionKey(parent, parent_action_id)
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

  const lineage: AtifLineage = {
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

/** A step that ended in an error, a refusal, a timeout or the token limit. */
export const atifStepFailed = (step: Step) =>
  step.error !== undefined ||
  ["errored", "refused", "timed_out", "max_tokens"].includes(
    step.stop_reason ?? "",
  );

/** An action that errored or whose shell command exited non-zero. */
export const atifActionFailed = (action: Action) =>
  action.errored === true ||
  action.error !== undefined ||
  (action.canonical?.shell_command?.exit_code ?? 0) !== 0;

/** How each lineage reason reads as a label. */
export const ATIF_REASON_LABEL: Record<string, string> = {
  subagent: "Subagent",
  fork: "Fork",
  rewind: "Rewind",
  retry: "Retry",
  candidate: "Candidate",
  compaction: "Compaction",
  continuation: "Continuation",
};

/** The name a trajectory goes by: its title, its agent's role, or its agent. */
export const atifTrajectoryName = (entry: TrajectoryWithSteps) =>
  entry.trajectory.title ??
  entry.trajectory.agent?.role ??
  entry.trajectory.agent?.name ??
  entry.trajectory_id;

const FIRST_STRING_ARGUMENTS = [
  "command",
  "file_path",
  "path",
  "pattern",
  "query",
  "url",
  "description",
  "prompt",
];

/** One line naming what an action did: its command, path, query or URL. */
export function atifActionSummary(action: Action): string | undefined {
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

/** What an action did, as a reader names it: see `atifActionLabel`. */
export interface AtifActionLabel {
  /** The tool's name. */
  name: string;
  /** The agent's own words for the call, when it gave them. */
  description?: string;
  /** Its command, path, query or URL; a path relative to the working directory. */
  subject?: string;
  /** For a file write: the lines it added and deleted, as `+12 −3`. */
  change?: string;
}

/**
 * Names an action for a reader. Agents often say why they call a tool (Claude
 * Code's `description` argument), and that is the clearest name a row can
 * have; the subject is what it ran or touched, with a path under `cwd`
 * written from there.
 */
export function atifActionLabel(action: Action, cwd?: string): AtifActionLabel {
  const summary = atifActionSummary(action);
  const subject =
    summary !== undefined && cwd && summary.startsWith(`${cwd}/`)
      ? summary.slice(cwd.length + 1)
      : summary;
  const description = action.arguments?.["description"];
  const write = action.canonical?.file_write;
  const change = [
    write?.lines_added ? `+${write.lines_added}` : undefined,
    write?.lines_deleted ? `−${write.lines_deleted}` : undefined,
  ].filter((side) => side !== undefined);
  return {
    name: action.name ?? action.type ?? "action",
    ...(typeof description === "string" && description.trim() !== ""
      ? { description: description.trim() }
      : {}),
    ...(subject !== undefined && subject !== "" && subject !== description
      ? { subject }
      : {}),
    ...(change.length > 0 ? { change: change.join(" ") } : {}),
  };
}

/** An action's label on one line: its description, else its tool and subject. */
export const atifActionTitle = ({
  name,
  description,
  subject,
  change,
}: AtifActionLabel) =>
  [
    description ?? [name, subject?.split("\n", 1)[0]].filter(Boolean).join(" "),
    change,
  ]
    .filter(Boolean)
    .join(" ");

/** The working directory a trajectory ran in, when it says. */
export const atifCwd = (entry: TrajectoryWithSteps) =>
  entry.trajectory.environments?.find((env) => env.cwd !== undefined)?.cwd;

/** A cost in US dollars as the elements print it: `$1.50`, or `<$0.01`. */
/** Tokens in and out as the blocks print them, leaving out a side the trace does not report. */
export function atifTokenSides(
  input: number | undefined,
  output: number | undefined,
): string | undefined {
  const sides = [
    input === undefined ? undefined : `${formatTokenCount(input)} in`,
    output === undefined ? undefined : `${formatTokenCount(output)} out`,
  ].filter((side) => side !== undefined);
  return sides.length === 0 ? undefined : sides.join(" · ");
}

export const formatCostUsd = (usd: number) =>
  usd > 0 && usd < 0.01 ? "<$0.01" : `$${usd.toFixed(2)}`;

/**
 * The namespace of the per-command record a Bakeoff run puts on a shell
 * call: `extensions["com.assistant-ui.bakeoff"].commands`, one entry per
 * simple command bash ran, in the order they started.
 */
export const BAKEOFF_NAMESPACE = "com.assistant-ui.bakeoff";

/**
 * A message's extension: on a user step, where it came from when it wasn't
 * typed to the agent directly (`via`); on a SendMessage call, the name of the
 * agent it went to (`to_name`).
 */
export const MESSAGE_NAMESPACE = "com.assistant-ui.message";

export interface MessageVia {
  /** Who sent it and where, as people read it: `Simon · LIFE-12`. */
  label: string;
  /** What carried it: `board` draws a board, anything else a tray. */
  channel?: string;
}

export interface BakeoffCommand {
  text: string;
  exit_code?: number;
  /** What it wrote to stdout and to stderr, where the record tells them apart. */
  stdout?: string;
  stderr?: string;
  /** Both together, in the order written: all an older record has. */
  output?: string;
  /** What it sent to /dev/null (`2>/dev/null`), by the stream it went to. */
  discarded?: { stdout?: string; stderr?: string; truncated?: true };
  /**
   * Where else it wrote through a redirection (`> out.txt`, `>> .gitignore`,
   * `2> errors.txt`): the file, whether it was written over or appended to,
   * which stream it was, and how many bytes the command added to it.
   */
  redirects?: {
    path: string;
    mode: "write" | "append";
    fd: "stdout" | "stderr";
    bytes?: number;
    before?: string;
  }[];
  truncated?: true;
  start_time?: string;
  end_time?: string;
}
