/**
 * The trajectory format: what an agent did in a run, as sessions,
 * trajectories and their steps.
 *
 * Readers ignore fields and row types they do not know, so every interface
 * here is open: unknown keys stay on the parsed objects, and namespaced data
 * lives under `extensions`.
 */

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
 * The semantic overlay on an action. The variants typed here are the ones
 * the converters write and the transcript reads; any other stays reachable
 * by key.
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

/** The in-memory form of a `"trajectories"` document. */
export interface TrajectoryDocument {
  meta: DocumentMeta;
  sessions?: SessionRecord[];
  trajectories: TrajectoryWithSteps[];
  extensions?: ExtensionRecord[];
}
