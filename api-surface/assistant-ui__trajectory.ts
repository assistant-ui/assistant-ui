import { Data, Element, Root, Text } from "hast";

import { ComponentProps, ReactNode } from "react";

import { Data as Data$1, Node, Parent } from "unist";

interface Action {
  action_id: string;
  event_ids?: string[];
  type?: Open<"internal" | "policy" | "system" | "tool" | "user_interaction">;
  parent_action_id?: string;
  executor?: Open<"client" | "environment" | "external" | "provider">;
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

interface AgentFiles {
  agent: string;
  roleOf(path: string): FileRole | undefined;
  summarize(summary: FileSummary, line: string): void;
}

interface AgentMetadata {
  name: string;
  version?: string;
  role?: string;
  identifier?: string;
  model?: ModelMetadata;
  system_instructions?: string;
  skills?: {
    name: string;
    description?: string;
    [field: string]: unknown;
  }[];
  mcp_servers?: {
    name: string;
    [field: string]: unknown;
  }[];
  subagents?: {
    name: string;
    description?: string;
    [field: string]: unknown;
  }[];
  tools?: ToolDefinition[];
  truncated_fields?: Record<string, TruncationInfo>;
  extensions?: Extensions;
}

interface AntigravityFoldOptions {
  path: string;
  session: string;
  persisted?: (name: string) => string | undefined;
}

interface ApprovalInfo {
  decision: Open<"approved" | "rejected" | "timeout">;
  authority: Open<"agent" | "policy" | "user">;
  reason?: string;
  reviewer?: string;
  decision_time?: Timestamp;
  extensions?: Extensions;
}

declare const BAKEOFF_NAMESPACE = "com.assistant-ui.bakeoff";

interface BakeoffCommand {
  text: string;
  exit_code?: number;
  stdout?: string;
  stderr?: string;
  output?: string;
  discarded?: {
    stdout?: string;
    stderr?: string;
    truncated?: true;
  };
  redirects?: {
    path: string;
    mode: "append" | "write";
    fd: "stderr" | "stdout";
    bytes?: number;
    before?: string;
  }[];
  truncated?: true;
  start_time: string;
  end_time?: string;
}

declare const Base: {
  new (): HTMLElement;
  prototype: HTMLElement;
};

interface BlobReference {
  digest?: string;
  uri?: string;
  media_type: string;
  size_bytes?: number;
  filename?: string;
}

interface CallNode extends Parent {
  type: "call";
  id: string;
  tool: string;
  kind: ToolKind;
  status: CallStatus;
  start?: number;
  end?: number;
  read?: true;
  error?: string;
  fallback?: {
    tool?: true;
    output?: true;
  };
  label: Label;
  shell?: Shell;
  diff?: Diff;
  todos?: {
    status: string;
    text: string;
  }[];
  message?: Prose;
  task?: Task;
  inputBytes?: number;
  subagent?: {
    name?: string;
    thread?: string;
  };
  notices?: Notice[];
  instructions?: Prose;
  progress?: Prose;
  children: [
    ResultNode
  ];
}

type CallStatus = "done" | "failed" | "running" | "unknown";

interface CanonicalAction {
  type?: string;
  reason?: string;
  mcp?: {
    server_name: string;
    server_identifier?: string;
    tool_name: string;
  };
  shell_command?: CanonicalShellCommand;
  subagent?: CanonicalSubagent;
  file_read?: CanonicalFileRead;
  file_write?: CanonicalFileWrite;
  file_delete?: {
    scope?: string;
    path: string;
  };
  file_search?: CanonicalSearch;
  search?: CanonicalSearch;
  web_fetch?: CanonicalWebFetch;
  skill_activate?: {
    skill_name: string;
    [field: string]: unknown;
  };
  extensions?: Extensions;
  [variant: string]: unknown;
}

interface CanonicalFileRead {
  scope?: string;
  path: string;
  line_start?: number;
  line_end?: number;
  digest?: string;
}

interface CanonicalFileWrite {
  scope?: string;
  path: string;
  operation?: Open<"append" | "create" | "edit">;
  diff?: string;
  lines_added?: number;
  lines_deleted?: number;
  before_digest?: string;
  after_digest?: string;
}

interface CanonicalSearch {
  query: string;
  [field: string]: unknown;
}

interface CanonicalShellCommand {
  task_id?: string;
  cwd?: string;
  command: string;
  exit_code?: number;
  timeout_sec?: number;
}

interface CanonicalSubagent {
  trajectory_id?: string;
  uri?: string;
  agent_name?: string;
  agent_identifier?: string;
  prompt?: string;
  usage?: FinalMetrics;
}

interface CanonicalWebFetch {
  url: string;
  [field: string]: unknown;
}

interface Citation {
  uri?: string;
  title?: string;
  cited_text?: string;
  extensions?: Extensions;
}

type ClaudeCodeFold = LogFold;

interface ClaudeCodeFoldOptions {
  path: string;
  session: string;
  sub?: {
    id: string;
    meta?: Json$1;
    parent: string;
  };
  persisted?: (name: string, call: string) => string | undefined;
}

type Code = SafeCode;

interface CodexFoldOptions {
  path: string;
  session: string;
}

interface Command {
  line: number;
  endLine: number;
  role: Role;
  structure: number[];
  quiet: number[];
}

interface CompactionInfo {
  trigger?: Open<"agent" | "injection" | "limit" | "manual" | "pruning" | "subagent_handoff">;
  boundary?: Open<"append" | "replace" | "truncate">;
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

interface ContentPart extends OutputContentPart {
  type?: Open<OutputContentPartType | "action">;
  action_id?: string;
}

interface Converter extends AgentFiles {
  convert(files: ReadonlyMap<string, string>): TrajectoryDocument;
}

declare const DIFF_COLLAPSE_AT = 16;

declare const DIFF_PREVIEW_LINES = 8;

interface Diff {
  hunks: Hunk[];
}

interface DiffOptions {
  key?: (node: Json) => unknown;
}

interface DocumentMeta {
  schema_version: string;
  document_type: Open<"events" | "trajectories">;
  create_time?: Timestamp;
  manifest?: Record<string, unknown>;
  extensions?: Extensions;
}

interface EnvironmentDefinition {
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

interface ErrorInfo {
  code?: string;
  message?: string;
  extensions?: Extensions;
}

interface ExtensionRecord {
  type: "extension";
  session_id?: string;
  trajectory_id?: string;
  extension: {
    namespace: string;
    data: Record<string, unknown>;
  };
}

type Extensions = Record<string, Record<string, unknown>>;

interface FileRole {
  session: string;
  role: "main" | "part";
  log: boolean;
}

interface FileSummary {
  title?: string;
  titleFrom?: string;
  cwd?: string;
  first?: string;
  last?: string;
  usage: Usage;
  models: Record<string, number>;
  open: [
    string,
    Usage,
    string?
  ][];
  lines: number;
}

interface FinalMetrics {
  total_input_tokens?: number;
  total_output_tokens?: number;
  total_cache_read_tokens?: number;
  total_cache_write_tokens?: number;
  total_reasoning_tokens?: number;
  total_cost_usd?: number;
  cost_source?: Open<"estimated" | "reported">;
  total_steps?: number;
  total_llm_calls?: number;
  total_duration_ms?: number;
  granular?: GranularTokenUsage[];
  extensions?: Extensions;
}

interface FollowOptions<N, R> {
  source: StepSource;
  step: (step: Step, index: number) => N;
  root: (children: N[]) => R;
  key?: DiffOptions["key"];
}

interface GranularTokenUsage {
  model_name?: string;
  modality?: string;
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  cost_usd?: number;
}

interface Hunk {
  code: Code;
  kinds: string;
  lines: Line[];
  preview?: Line[];
}

type Input = {
  change: Code;
} | {
  content: Code;
} | {
  prompt: Prose;
  description?: string;
} | {
  fields: [
    string,
    string
  ][];
} | {
  json: Code;
};

type Json = Record<string, unknown>;

type Json$1 = Record<string, any>;

interface Label {
  verb: string;
  subject?: string;
  mono?: true;
  whole?: true;
  meta?: Meta[];
}

type Line = [
  start: number,
  hang: number,
  guides: [
    column: number,
    wraps?: 1
  ][]
];

interface LogEntry {
  text: string;
  at: number;
  end: number;
}

interface LogFold {
  line(text: string, n: number): void;
  readonly replay: {
    upTo: number;
  } | undefined;
  replayLine(text: string, n: number): void;
  toolResult(name: string, text: string): void;
  readonly steps: readonly Step[];
  takeChanges(): {
    changed: Set<Step>;
    removed: boolean;
  };
  trajectory(): TrajectoryWithSteps;
  readonly title: string | undefined;
  readonly cost: number | undefined;
}

interface LogFormat {
  agent: string;
  pick(lines: Iterable<LogEntry>, options: {
    count: number;
    tip?: string;
  }): {
    lines: (LogEntry & {
      id: string;
      isBelow?: true;
    })[];
    above: MessagePage["above"];
  };
  fold(saved?: (path: string, call: string) => string | undefined): LogFold;
  tidy?(message: Message): Message | undefined;
  marksEnd?: boolean;
}

interface MediaSource extends BlobReference {
  duration_sec?: number;
}

interface Message {
  type: "message";
  id: string;
  role: "assistant" | "system" | "user";
  status: "done" | "failed" | "interrupted" | "streaming";
  harness: string;
  model?: string;
  from?: {
    name?: string;
    channel?: string;
    event?: string;
    signed?: true;
  };
  at?: string;
  tokens?: {
    input?: number;
    output?: number;
  };
  children: MessagePart[];
  more?: number;
}

interface MessageCall {
  type: "call";
  id: string;
  name: string;
  status: "done" | "failed" | "running" | "unknown";
  input: Record<string, unknown>;
  inputBytes?: number;
  preview?: string;
  bytes?: number;
  error?: string;
  ended?: "denied" | "stopped";
  answers?: Record<string, string>;
  subagent?: {
    name?: string;
    thread?: string;
  };
}

type MessageNode = Part$1 | CallNode | Extract<MessagePart, {
  type: "error" | "media";
}> | {
  type: "compaction";
  summary?: Prose;
  bytes?: number;
};

interface MessagePage {
  messages: Message[];
  above: {
    at: number;
    line: string;
    log?: string;
  } | undefined;
}

type MessagePart = {
  type: "reasoning" | "text";
  text: string;
  bytes?: number;
} | MessageCall | {
  type: "media";
  mediaType: string;
} | {
  type: "compaction";
  summary?: string;
  bytes?: number;
} | {
  type: "error";
  message: string;
  bytes?: number;
};

interface MessageTree extends Omit<Message, "children"> {
  children: MessageNode[];
}

interface MessageTreeOptions {
  maxBytes: number;
  cwd?: string;
  plain?: boolean;
}

type Meta = string | {
  path: string;
} | {
  added: number;
  deleted: number;
};

interface Model {
  name: string;
  claude: boolean;
  effort?: string;
}

interface ModelMetadata {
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

type MountOp = {
  op: "mount";
  value: unknown;
};

declare const NAMESPACE = "com.assistant-ui.tracelake";

type NoProperties = Record<string, never>;

interface Notice {
  at?: number;
  status?: string;
  summary?: string;
  ms?: number;
  tokens?: number;
  toolUses?: number;
  usage?: string;
  result?: Prose;
}

interface NoticePart extends Data$1 {
  part: "notice";
  lines: number;
  chars: number;
  toolUseId?: string;
  status?: string;
  summary?: string;
  failed: boolean;
  ms?: number;
  tokens?: number;
  toolUses?: number;
  usage?: string;
  linked?: string[];
}

type Open<T extends string> = T | (string & {});

interface OutputContentPart {
  type?: OutputContentPartType;
  text?: string;
  reasoning?: ReasoningContent;
  data?: Record<string, unknown>;
  source?: MediaSource;
  truncated_fields?: Record<string, TruncationInfo>;
  extensions?: Extensions;
}

type OutputContentPartType = Open<"audio" | "data" | "document" | "image" | "reasoning" | "text" | "video">;

declare const PLAIN_TAGS: readonly [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "br",
  "blockquote",
  "ul",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "pre",
  "em",
  "strong",
  "del",
  "sup",
  "sub"
];

type Part = {
  kind: "plumbing";
  start: number;
  end: number;
} | {
  kind: "code";
  start: number;
  end: number;
  language: string;
};

type Part$1 = {
  data: {
    bytes?: number;
  };
} & ((Prose & {
  data: {
    part: "prompt" | "text" | "thought";
  };
}) | (Prose & {
  data: {
    part: "message";
    via: Via;
  };
}) | (Plain & {
  data: {
    part: "system";
    tag?: string;
  };
}) | (Plain & {
  data: {
    part: "reminder";
  };
}) | (Prose & {
  data: NoticePart;
}));

interface Piece {
  text: string;
  language: string;
  shift: number;
  body?: true;
  target?: string;
  openLine?: number;
  quoted?: boolean;
  stripTabs?: boolean;
  before?: string;
  opens?: {
    at: number;
    length: number;
  }[];
  closes?: true;
  from: number;
  parts?: Part[];
  under?: number;
  quote?: number;
}

interface Piece$1 {
  code: Code;
  from: number;
  count: number;
  block?: {
    at: number;
    body: boolean;
  };
  kinds?: string;
  lines: Line[];
  muted?: number[];
}

interface Plain extends SafeHast {
  data?: Data$1;
}

type PlainTag = (typeof PLAIN_TAGS)[number];

interface Principal {
  identifier?: string;
  extensions?: Extensions;
}

interface Prose extends SafeHast {
  data: Data$1 & {
    lines: number;
    chars: number;
    written?: true;
  };
}

interface ReasoningContent {
  text?: string;
  summarized?: boolean;
  signature?: string;
}

interface RecordedCommand {
  text: string;
  exit_code?: number | undefined;
  redirects?: readonly {
    fd: "stderr" | "stdout";
  }[] | undefined;
}

interface RecordedStatement {
  line: number;
  ran: "skipped" | {
    redirects?: readonly {
      path: string;
      mode: "append" | "write";
      fd: "stderr" | "stdout";
      before?: string;
    }[] | undefined;
  };
}

interface Redirect {
  path: string;
  mode: "append" | "write";
  fd: "stderr" | "stdout";
  bytes?: number;
}

type ResultNode = Node & {
  type: "result";
  bytes?: number;
} & ({
  kind: "terminal";
  terminals: Terminal[];
} | {
  kind: "message";
  to?: string;
  broadcast: boolean;
  summary?: string;
  message?: Prose | Code;
  delivery: {
    text: string;
    failed: boolean;
  };
  args: Code;
  output: string;
} | {
  kind: "toolSearch";
  query?: string;
  loaded?: string[];
  said: string;
  error?: string;
} | {
  kind: "skill";
  name: string;
  description?: string;
  args?: string;
  failure?: string;
  output: string;
} | {
  kind: "task";
} | {
  kind: "output";
  input?: Input;
  output?: Code;
  agents?: true;
  error?: string;
});

type Role = "edit" | "neutral" | "read";

interface SafeCode extends SafeElementOf<"code", {
  className?: [
    `language-${string}`
  ];
}> {
  data?: Data & {
    tokens?: number[];
  };
}

type SafeElement = SafeElementOf<PlainTag, NoProperties> | SafeElementOf<"ol", {
  start?: number;
}> | SafeElementOf<"td" | "th", {
  align?: "center" | "left" | "right";
}> | SafeElementOf<"a", {
  href: string;
}> | SafeCode;

interface SafeElementOf<Tag extends string, Properties extends Element["properties"]> extends Element {
  tagName: Tag;
  properties: Properties;
  children: SafeNode[];
}

interface SafeHast extends Root {
  children: SafeNode[];
}

declare class SafeHastElement extends Base {
  #private;
  get tree(): SafeHast | undefined;
  set tree(tree: SafeHast | undefined);
  connectedCallback(): void;
}

type SafeNode = Text | SafeElement;

interface Session {
  title?: string;
  principal?: Principal;
  start_time?: Timestamp;
  end_time?: Timestamp;
  final_metrics?: FinalMetrics;
  tags?: string[];
  extensions?: Extensions;
}

interface SessionRecord {
  type: "session";
  session_id: string;
  session: Session;
}

interface Shell {
  command: string;
  description?: string;
  role: "edit" | "neutral" | "read";
  statements?: Statement$1[];
  quiet: [
    line: number,
    statement: number
  ][];
  skipped: number[];
  pieces: Piece$1[];
}

interface Statement<C extends RecordedCommand = RecordedCommand> {
  line: number;
  start: number;
  endLine: number;
  end: number;
  role: Role;
  pipedTo?: string | undefined;
  ran: C | "skipped";
}

interface Statement$1 {
  line: number;
  start: number;
  endLine: number;
  end: number;
  state: "done" | "failed" | "skipped" | "unknown";
  noExit?: true;
}

type StatepatchOp = MountOp | {
  op: "add";
  path: StatepatchPath;
  value: unknown;
} | {
  op: "replace";
  path: StatepatchPath;
  value: unknown;
} | {
  op: "remove";
  path: StatepatchPath;
};

type StatepatchPath = readonly (string | number)[];

interface Step {
  step_id?: number;
  event_ids?: string[];
  original_trajectory_id?: string;
  original_trajectory_reason?: TrajectoryLineageReason;
  source: Open<"agent" | "system" | "user">;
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

interface StepMetrics {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  cost_usd?: number;
  cost_source?: Open<"estimated" | "reported">;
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

interface StepNode extends Parent {
  type: "step";
  id: string;
  source: string;
  stepId?: number;
  start?: number;
  end?: number;
  tokens?: {
    input?: number;
    output?: number;
  };
  hiddenBy?: string;
  children: (Part$1 | CallNode)[];
}

type StepSource = Pick<LogFold, "steps" | "takeChanges">;

type StopReason = Open<"cancelled" | "completed" | "context_limit" | "errored" | "max_tokens" | "refused" | "timed_out" | "tools">;

interface SubagentNode extends Parent {
  type: "subagent";
  id: string;
  call: string;
  model?: Model;
  status?: string;
  children: (StepNode | SubagentNode)[];
}

interface T3CodeFoldOptions {
  path: string;
  thread: string;
  session?: string;
}

declare const TOKEN_CLASSES: readonly (readonly [
  name: string,
  light: string,
  dark: string,
  fontStyle: number
])[];

declare const TRAJECTORY_SCHEMA_VERSION = "trajectory-v1";

declare const TREE_VERSION = 7;

interface Task {
  background: boolean;
  output: boolean;
  title?: string;
  brief?: Prose;
  result?: Prose;
  failure?: string;
}

interface TaskNotice {
  at?: number;
  toolUseId?: string | undefined;
  status?: string | undefined;
  summary?: string | undefined;
  result?: string | undefined;
  usage?: string | undefined;
}

interface TaskState {
  state: "background" | "done" | "failed" | "running";
  word?: string;
  ms?: number;
  since?: number;
}

interface Terminal {
  command?: Code;
  text?: string;
  stdout?: Code;
  stderr?: Code;
  exit?: number;
  truncated?: true;
  discarded?: {
    stdout?: string;
    stderr?: string;
    truncated?: true;
  };
  redirects?: Redirect[];
  pipedTo?: string;
}

type Timestamp = string;

interface ToTreeOptions {
  step?: (step: Step, index: number, entry: TrajectoryWithSteps, context: TreeContext) => StepNode;
}

interface ToolDefinition {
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

type ToolKind = "agents" | "ask" | "background" | "edit" | "fetch" | "glob" | "grep" | "list" | "mcp" | "other" | "read" | "search" | "shell" | "skill" | "stdin" | "task" | "timer" | "todo" | "write";

interface Totals {
  durationMs?: number;
  steps?: number;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
}

interface TracehubMessage {
  role: "agent" | "system" | "user";
  at: string;
  text: string;
  withheld?: true;
  translation?: {
    from: string;
    text: string;
  };
}

interface TracehubSession {
  id: string;
  agent: string;
  title?: string;
  model?: string;
  committedAt: string;
  turns: TracehubTurn[];
}

interface TracehubTurn {
  at: string;
  messages: TracehubMessage[];
  changes: {
    path: string;
    added: number;
    removed: number;
  }[];
  runs: {
    label: string;
    agent?: string;
    turns: TracehubTurn[];
  }[];
}

interface Trajectory {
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

interface TrajectoryDocument {
  meta: DocumentMeta;
  sessions?: SessionRecord[];
  trajectories: TrajectoryWithSteps[];
  extensions?: ExtensionRecord[];
}

interface TrajectoryFallback {
  kind: "output" | "system" | "tool";
  name: string;
  action_id?: string;
  step_id?: number;
}

interface TrajectoryFollower<R> {
  readonly tree: R | undefined;
  update(): StatepatchOp[];
}

interface TrajectoryLineage {
  roots: TrajectoryWithSteps[];
  byAction: Map<string, TrajectoryWithSteps[]>;
  byTrajectory: Map<string, TrajectoryWithSteps[]>;
  ownSteps: Map<string, Step[]>;
}

type TrajectoryLineageReason = Open<"candidate" | "compaction" | "continuation" | "fork" | "other" | "retry" | "rewind" | "subagent">;

declare const TrajectoryMessage: import("react").MemoExoticComponent<(_param0: {
  message: MessageTree;
  className?: string;
}) => import("react").JSX.Element>;

declare function TrajectoryMessages(_param1: TrajectoryMessagesProps): import("react").JSX.Element;

interface TrajectoryMessagesProps {
  messages: readonly MessageTree[];
  scroller?: HTMLElement | null;
  onFallback?: (fallback: TrajectoryFallback) => void;
  children: ReactNode;
}

interface TrajectoryNode extends Parent {
  type: "trajectory";
  id: string;
  model?: Model;
  status?: string;
  totals?: Totals;
  children: (StepNode | SubagentNode)[];
}

type TrajectoryStatus = Open<"cancelled" | "completed" | "context_limit" | "failed" | "interrupted" | "max_steps" | "running">;

declare function TrajectoryTranscript(props: TranscriptProps): import("react").JSX.Element;

declare function TrajectoryTreeTranscript(_param2: TrajectoryTreeTranscriptProps): import("react").JSX.Element;

type TrajectoryTreeTranscriptProps = Omit<ComponentProps<"div">, "children"> & {
  onFallback?: (fallback: TrajectoryFallback) => void;
  tree: TrajectoryNode | undefined;
};

interface TrajectoryWithSteps {
  type: "trajectory";
  session_id?: string;
  trajectory_id: string;
  trajectory: Trajectory;
  steps: Step[];
}

type TranscriptProps = Omit<ComponentProps<"div">, "children"> & {
  onFallback?: (fallback: TrajectoryFallback) => void;
} & ({
  tree: TrajectoryNode | undefined;
  document?: never;
} | {
  document: TrajectoryDocument;
  tree?: never;
});

interface TreeContext {
  read?: (text: string) => Prose;
  lineage: TrajectoryLineage;
  agents: Map<string, string>;
  calls: Map<string, string[]>;
  skills: Map<string, {
    description?: string;
    instructions?: string;
  }>;
  hidden: Map<Step, string>;
  notices: Map<string, TaskNotice[]>;
  started: Map<string, number>;
}

interface TruncationInfo {
  original_bytes?: number;
  strategy?: Open<"head" | "head_tail" | "tail">;
  blob?: BlobReference;
}

interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

interface Via {
  label: string;
  channel?: string;
}

declare const agentFiles: Record<string, AgentFiles>;

declare function aheadOfLog(): {
  put(message: Message | undefined): void;
  join(logged: readonly Message[]): Message[];
};

declare const antigravity: Converter;

declare function antigravityFold(_param3: AntigravityFoldOptions): LogFold;

declare const antigravitySessionDocument: (trajectories: TrajectoryWithSteps[], session: string | undefined) => TrajectoryDocument;

declare function attachBefore(pieces: Piece[], statements: readonly RecordedStatement[] | undefined): Piece[];

declare function callOf(action: Action, entry: TrajectoryWithSteps, context: TreeContext): CallNode;

declare const claudeCode: Converter;

declare function claudeCodeFold(options: ClaudeCodeFoldOptions): ClaudeCodeFold;

declare function claudeCodeStream(): {
  push(message: {
    type: string;
  }): Message | undefined;
};

declare const codex: {
  agent: string;
  roleOf: typeof roleOf$1;
  convert: typeof convert$1;
};

declare function codexFold(_param4: CodexFoldOptions): LogFold;

declare const codexSessionDocument: (trajectories: TrajectoryWithSteps[], session: string | undefined) => TrajectoryDocument;

declare function codexStart(linesFromTheStart: Iterable<LogEntry>): number;

declare function codexStream(): {
  push(notification: {
    method: string;
    params?: unknown;
  }): Message | undefined;
};

declare function convert(files: ReadonlyMap<string, string>): TrajectoryDocument;

declare function convert$1(files: ReadonlyMap<string, string>): TrajectoryDocument;

declare namespace entry_convert_exports {
  export { AgentFiles, AntigravityFoldOptions, BAKEOFF_NAMESPACE, BakeoffCommand, ClaudeCodeFold, ClaudeCodeFoldOptions, CodexFoldOptions, Converter, FileRole, FileSummary, LogEntry, LogFold, Message, MessageCall, MessagePage, MessagePart, NAMESPACE, T3CodeFoldOptions, TracehubMessage, TracehubSession, TracehubTurn, Usage, agentFiles, aheadOfLog, antigravity, antigravityFold, antigravitySessionDocument, claudeCode, claudeCodeFold, sessionDocument as claudeCodeSessionDocument, claudeCodeStream, subagentOf as claudeCodeSubagentOf, codex, codexFold, codexSessionDocument, codexStart, codexStream, converters, documentMeta, emptySummary, finish, foldLines, foldText, fromOpenCode, fromTracehub, interrupted, isoTime, link, logFormats, modelsOf, oneLogDocument, readMedia, readMessages, readOutput, readT3CodeMessages, sessionOf, stretchTimes, t3code, t3codeFold, t3codeSessionDocument, traceFiles, usageOf };
}

declare const converters: Record<string, Converter>;

declare function createTranscriptSource(fold: Pick<LogFold, "steps" | "takeChanges" | "trajectory">): FollowOptions<StepNode, TrajectoryNode>;

declare function defineSafeHast(): void;

declare function documentMeta(converter: string): DocumentMeta;

declare const emptySummary: () => FileSummary;

declare function finish(t: TrajectoryWithSteps, reported?: FinalMetrics): TrajectoryWithSteps;

declare function foldKeyOf(action: Action, entry: TrajectoryWithSteps, context: TreeContext): string;

declare function foldLines(fold: LogFold, readLine: (number: number) => string): (lines: Iterable<string>) => void;

declare function foldText<F extends LogFold>(fold: F, text: string): F;

declare function followTrajectory<N, R>(_param5: FollowOptions<N, R>): TrajectoryFollower<R>;

declare function fromOpenCode(session: unknown): TrajectoryDocument;

declare function fromTracehub(session: TracehubSession): TrajectoryDocument;

declare global {
  interface HTMLElementTagNameMap {
    "safe-hast": SafeHastElement;
  }
}

declare module "hast" {
  interface ElementData {
    tokens?: number[];
  }
}

declare function headerOf(entry: TrajectoryWithSteps, call?: string): TrajectoryNode | SubagentNode;

declare function highlight<T>(tree: T, except?: Code): Promise<T>;

declare namespace entry_root_exports {
  export { Action, AgentMetadata, ApprovalInfo, BlobReference, CanonicalAction, CanonicalFileRead, CanonicalFileWrite, CanonicalSearch, CanonicalShellCommand, CanonicalSubagent, CanonicalWebFetch, Citation, CompactionInfo, ContentPart, DocumentMeta, EnvironmentDefinition, ErrorInfo, ExtensionRecord, Extensions, FinalMetrics, GranularTokenUsage, MediaSource, ModelMetadata, OutputContentPart, OutputContentPartType, Principal, ReasoningContent, Session, SessionRecord, Step, StepMetrics, StopReason, TRAJECTORY_SCHEMA_VERSION, Timestamp, ToolDefinition, Trajectory, TrajectoryDocument, TrajectoryLineageReason, TrajectoryStatus, TrajectoryWithSteps, TruncationInfo, parseTrajectory, readAtif };
}

declare function interrupted(t: TrajectoryWithSteps): TrajectoryWithSteps;

declare function isoTime(at: string | undefined): string | undefined;

declare function link(doc: TrajectoryDocument): TrajectoryDocument;

declare const logFormats: Record<"claude-code" | "codex", (options: {
  path: string;
  session: string;
  start?: number;
}) => LogFormat>;

declare function messageTree(message: Message, options: MessageTreeOptions): Promise<MessageTree>;

declare function modelsOf(s: FileSummary): Record<string, number>;

declare function oneLogDocument(converter: string, trajectories: TrajectoryWithSteps[], session: string | undefined, title?: string): TrajectoryDocument;

declare const parseTrajectory: (text: string) => TrajectoryDocument;

declare function piecesOf(command: string, parts?: readonly Part[]): Piece[];

declare function plainMessageTree(message: Message, _param6: Pick<MessageTreeOptions, "maxBytes">): MessageTree;

declare function preloadTrajectoryTranscript(): Promise<void>;

declare namespace entry_react_exports {
  export { TrajectoryFallback, TrajectoryTranscript, TrajectoryTreeTranscript, TrajectoryTreeTranscriptProps, preloadTrajectoryTranscript };
}

declare function readAtif(text: string): TrajectoryDocument;

declare function readMedia(format: LogFormat, lines: Iterable<LogEntry>, _param7: {
  message: string;
  index: number;
}): {
  mediaType: string;
  uri: string;
} | undefined;

declare function readMessages(format: LogFormat, lines: Iterable<LogEntry>, options: {
  count: number;
  tip?: string;
}): MessagePage;

declare function readOutput(format: LogFormat, lines: Iterable<LogEntry>, _param8: {
  message: string;
  call: string;
  saved?: (path: string) => string | undefined;
}): {
  text: string;
  bytes?: number;
} | undefined;

declare function readT3CodeMessages(_param9: T3CodeFoldOptions & {
  records: Iterable<string>;
  rows: Iterable<string>;
}, _param10: {
  count: number;
  tip?: string;
}): MessagePage;

declare function roleOf(path: string): FileRole | undefined;

declare function roleOf$1(path: string): FileRole | undefined;

declare namespace entry_safe_hast_element_exports {
  export { SafeCode, SafeElement, SafeHast, SafeHastElement, SafeNode, defineSafeHast };
}

declare function sessionDocument(trajectories: TrajectoryWithSteps[], session: string | undefined, title: string | undefined, cost: number | undefined): TrajectoryDocument;

declare function sessionOf(session_id: string, title: string | undefined, trajectories: TrajectoryWithSteps[], reported?: FinalMetrics): SessionRecord;

declare const statementState: (statement: Statement) => "done" | "failed" | "skipped" | "unknown";

declare function statementsOf<C extends RecordedCommand>(lines: string[], pieces: Piece[], recorded: C[], commands?: readonly Command[]): Statement<C>[];

declare namespace entry_stream_statewire_exports {
  export { writeStatepatch };
}

declare function stepToTree(step: Step, index: number, entry: TrajectoryWithSteps, context: TreeContext, original?: Step): StepNode;

declare namespace entry_stream_exports {
  export { FollowOptions, StatepatchOp, StepSource, TrajectoryFollower, followTrajectory };
}

declare function stretchTimes(s: FileSummary, at: string | undefined): void;

declare function subagentOf(path: string, metaText: string | undefined): {
  id: string;
  meta?: Json$1;
};

declare const t3code: {
  agent: string;
  roleOf: typeof roleOf;
  convert: typeof convert;
};

declare const t3codeFold: (options: T3CodeFoldOptions) => LogFold;

declare function t3codeSessionDocument(trajectories: TrajectoryWithSteps[], session: string | undefined, title?: string): TrajectoryDocument;

declare function taskState(call: Pick<CallNode, "end" | "notices" | "start" | "status"> & {
  task: Task;
}): TaskState;

declare function textOf(node: Element | Root): string;

declare function toHast(tree: TrajectoryNode): Root;

declare function toTree(document: TrajectoryDocument, options?: ToTreeOptions): TrajectoryNode | undefined;

declare function tokenRuns(tokens: readonly number[] | undefined, stride?: number): [
  number,
  number,
  number
][];

declare function totalsLine(t: Totals | undefined): string[];

declare function totalsOf(document: TrajectoryDocument): Totals;

declare function traceFiles(chunks: readonly {
  path: string;
  text: string;
}[]): Map<string, string>;

declare function treeContext(document: TrajectoryDocument): TreeContext;

declare namespace entry_react_tree_exports {
  export { MessageNode, MessageTree, TrajectoryFallback, TrajectoryMessage, TrajectoryMessages, TrajectoryMessagesProps, TrajectoryTreeTranscript, TrajectoryTreeTranscriptProps };
}

declare namespace entry_tree_exports {
  export { CallNode, CallStatus, Code, Piece as CommandPiece, Statement as CommandStatement, DIFF_COLLAPSE_AT, DIFF_PREVIEW_LINES, Diff, Hunk, Input, Label, Line, MessageNode, MessageTree, MessageTreeOptions, Meta, Model, Notice, NoticePart, Part$1 as Part, Piece$1 as Piece, Plain, Prose, RecordedCommand, RecordedStatement, Redirect, ResultNode, Role, Shell, Statement$1 as Statement, StepNode, SubagentNode, TOKEN_CLASSES, TREE_VERSION, Task, TaskState, Terminal, ToTreeOptions, ToolKind, Totals, TrajectoryNode, TreeContext, Via, attachBefore, callOf, createTranscriptSource, foldKeyOf, headerOf, highlight, messageTree, piecesOf, plainMessageTree, statementState, statementsOf, stepToTree, taskState, textOf, toHast, toTree, tokenRuns, totalsLine, totalsOf, treeContext, writtenText };
}

declare function usageOf(s: FileSummary): Usage;

declare function writeStatepatch(parent: object, key: string | number, ops: readonly StatepatchOp[]): void;

declare const writtenText: (piece: Piece) => string;

export { entry_convert_exports as entry_convert, entry_react_exports as entry_react, entry_react_tree_exports as entry_react_tree, entry_root_exports as entry_root, entry_safe_hast_element_exports as entry_safe_hast_element, entry_stream_exports as entry_stream, entry_stream_statewire_exports as entry_stream_statewire, entry_tree_exports as entry_tree };
