// T3 Code's threads to trajectories, a record at a time, whichever provider ran them (Codex, Claude, OpenCode, Copilot,
// Cursor, any ACP agent): T3 Code turns each provider's own events into the same turn items, which this reads.
//
// T3 Code keeps every thread in one SQLite database, <T3 home>/userdata/statev2.sqlite (~/.t3 by default), and writes no
// file per thread. A line here is one JSON record of one thread, of any of these kinds:
//
//   a turn item                      a row's payload_json from orchestration_v2_projection_turn_items. A row is rewritten
//                                    while it streams: an id seen before replaces what it made
//   { event: { type, payload } }     an event of orchestration_events (event_type, payload_json), or the thread stream's
//                                    { kind: "event", sequence, event }. The database's other records are given this way
//                                    too: thread.metadata-updated, run.updated, provider-turn.updated, node.updated,
//                                    runtime-request.updated, message.updated, subagent.updated
//   { projection, … }                a thread's snapshot (the thread stream's, or GET /api/orchestration/threads/<id>):
//                                    replaces everything before it
//   { kind: "text-delta", … }        text added to a message or item (the thread stream's acceptTextDeltas)
//   { items, … }                     a page of older history (…/threads/<id>/history), or a transcript
//
// Turn items alone give every step. A turn's end, its model, its tokens and the answers to questions and permission
// prompts are only in the runs, provider turns, nodes and requests, so a reader gives those as well.
//
// The files (roleOf) are a reader's own, one per thread, ids as encodeURIComponent writes them:
//
//   threads/<thread id>.jsonl                             a thread
//   threads/<thread id>/subagents/<thread id>.jsonl       the thread of a subagent it (or a subagent of it) started
//
// T3 Code records no model calls, only a turn's items in order, so the agent steps are worked out: a step is a run of
// reasoning, text and calls. A new one starts at reasoning or text after a call, at a call that started once every call
// of the step had ended (the model had answered in between), and at a new turn. Tokens are per turn: they are the
// trajectory's totals, not any step's metrics.
import type {
  Action,
  ApprovalInfo,
  CanonicalAction,
  ContentPart,
  FinalMetrics,
  ModelMetadata,
  OutputContentPart,
  Step,
  TrajectoryDocument,
  TrajectoryStatus,
  TrajectoryWithSteps,
} from "../types.ts";
import {
  MESSAGE_NAMESPACE,
  channelSteps,
  type ChannelMemo,
} from "./claude-code-channels.ts";
import { canonicalOf } from "./claude-code-fold.ts";
import { isObj, jsonPart, str, toJson, type Json } from "./json.ts";
import { plural } from "../format.ts";
import {
  NAMESPACE,
  finish,
  foldText,
  interrupted,
  oneLogDocument,
  type FileRole,
  type LogFold,
} from "./shared.ts";

const CONVERTER = "t3code@1";
const AGENT = "t3code";

/** A file's name as a thread id; undefined for a name encodeURIComponent wouldn't write. */
function threadIdOf(name: string): string | undefined {
  try {
    return decodeURIComponent(name) || undefined;
  } catch {
    return undefined;
  }
}

/** A thread's file and the thread it holds. */
function threadOf(path: string): (FileRole & { thread: string }) | undefined {
  const m =
    /^threads\/([^/]+?)(?:\/subagents\/([^/]+))?\.jsonl$/.exec(path) ??
    undefined;
  const session = m && threadIdOf(m[1]!);
  const thread = m?.[2] === undefined ? session : threadIdOf(m[2]);
  return session && thread
    ? { session, thread, role: m![2] ? "part" : "main", log: true }
    : undefined;
}

function roleOf(path: string): FileRole | undefined {
  const role = threadOf(path);
  return role && { session: role.session, role: role.role, log: role.log };
}

const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObj) : []);

/** Whose models a driver's own agent runs; the other drivers run several makers' models. */
const MAKERS: Record<string, string> = {
  codex: "openai",
  claudeAgent: "anthropic",
};

/** The model options that are a reasoning effort, as the providers name it. */
const EFFORTS = new Set([
  "effort",
  "reasoningEffort",
  "reasoning",
  "thinking",
  "variant",
]);

function effortOf(options: unknown): string | undefined {
  const entries: [unknown, unknown][] = Array.isArray(options)
    ? list(options).map((o) => [o.id, o.value])
    : Object.entries(isObj(options) ? options : {});
  return str(entries.find(([id, v]) => EFFORTS.has(String(id)) && str(v))?.[1]);
}

/** T3 Code cuts the middle out of a very long input or output. */
const REMOVED = /\n\[\d+ characters removed\]\n/;
/** T3 Code gives each run's items a range of ordinals of their own: from its own ordinal times this on. */
const RUN_ORDINALS = 1_000_000;
/** How many rows above a stop its request is looked for at most: threads from before those ranges don't say where a run begins. */
const LOOK_BACK = 1_024;
const PREPARATION = /:native-item:workspace-preparation(?:%3A|:)/;
const DIFF = /^(?:diff --git |--- |\+\+\+ |@@ |Index: |\*\*\* Begin Patch)/m;

/** Items the agent made by calling a tool or asking somebody: actions of an agent step. */
const REQUESTS = new Set([
  "approval_request",
  "user_input_request",
  "secret_request",
  "link_request",
  "handoff_request",
  "feedback_request",
]);
const CALLS = new Set([
  "todo_list",
  "command_execution",
  "file_change",
  "file_search",
  "web_search",
  "dynamic_tool",
  "subagent",
  ...REQUESTS,
]);
const WORDS = new Set(["reasoning", "assistant_message", "proposed_plan"]);
/** Items T3 Code shows between the agent's: system steps. */
const NOTES = new Set([
  "notification",
  "run_interrupt_result",
  "system_notice",
  "error",
  "compaction",
  "handoff",
  "thread_created",
]);

const GOING = new Set(["idle", "pending", "running", "waiting"]);
const goingOn = (item: Json) =>
  // A list stays "running" in the record while a step of it is open, also after its turn: writing it was at once.
  item.type !== "todo_list" && goesOn(item);
const goesOn = (item: Json) =>
  // An idle subagent has given its answer; a parked one waits to be woken.
  item.type === "subagent" && item.status === "idle"
    ? item.result === null || item.result === undefined
    : GOING.has(item.status);

/** What a run's, provider turn's or root node's status says of the turn; undefined for one that hasn't started. */
const TURN: Record<string, TrajectoryStatus> = {
  preparing: "running",
  starting: "running",
  pending: "running",
  running: "running",
  waiting: "running",
  completed: "completed",
  idle: "completed",
  interrupted: "cancelled",
  cancelled: "cancelled",
  failed: "failed",
};
const STOP: Record<string, string> = {
  completed: "completed",
  cancelled: "cancelled",
  failed: "errored",
};

const text = (value: string | undefined): OutputContentPart[] =>
  value ? [{ type: "text", text: value }] : [];

/** A tool's result, as its provider gave it: text, content blocks, an MCP result, or any JSON. */
function partsOf(value: unknown): OutputContentPart[] {
  if (value === undefined || value === null) return [];
  if (typeof value === "string") return text(value);
  if (Array.isArray(value))
    return value.every((b) => isObj(b) && typeof b.type === "string")
      ? value.flatMap(blockOf)
      : [jsonPart(value, 2)];
  if (!isObj(value)) return text(String(value));
  if (value.content !== undefined) {
    const content = partsOf(value.content);
    if (content.length) return content;
  }
  return typeof value.type === "string" ? blockOf(value) : dataOf(value);
}
const dataOf = (value: Json): OutputContentPart[] => [
  { type: "data", data: { ...value } },
];
function blockOf(block: Json): OutputContentPart[] {
  if (block.type === "text" && typeof block.text === "string")
    return text(block.text);
  // ACP wraps each block: { type: "content", content: <block> }.
  if (block.type === "content" && isObj(block.content))
    return blockOf(block.content);
  if (block.type === "image") {
    const source: Json = isObj(block.source) ? block.source : block;
    const media = str(source.media_type) ?? str(source.mimeType) ?? "image/png";
    const data = str(source.data);
    const uri = data
      ? `data:${media};base64,${data}`
      : (str(source.url) ?? str(source.uri));
    if (uri) return [{ type: "image", source: { media_type: media, uri } }];
  }
  return dataOf(block);
}

/** Files on a message: T3 Code keeps them beside its database, under their ids. */
const attachmentsOf = (attachments: unknown): ContentPart[] =>
  list(attachments).map((a) => {
    const name = str(a.name);
    const size = num(a.sizeBytes);
    return {
      type: a.type === "image" ? "image" : "document",
      source: {
        media_type: str(a.mimeType) ?? "application/octet-stream",
        ...(name && { filename: name }),
        ...(size !== undefined && { size_bytes: size }),
      },
      ...(str(a.id) && {
        extensions: { [NAMESPACE]: { attachment: a.id } },
      }),
    };
  });

interface Call {
  name: string;
  args?: Json;
  type?: Action["type"];
  executor?: Action["executor"];
  canonical?: CanonicalAction | undefined;
  output?: OutputContentPart[];
  extra?: Json;
}

function fileChange(item: Json): Call {
  const changes = list(item.changes);
  const only = changes.length === 1 ? changes[0]! : undefined;
  const path = str(item.fileName) ?? str(only?.path) ?? "";
  const said = str(item.operation) ?? str(only?.operation);
  const operation =
    said === "add" ? "create" : said === "update" ? "edit" : said;
  const recorded = str(item.diffStr);
  // Some providers give the tool's words here, not a diff ("The file … has been updated", or why it failed).
  const diff = recorded && DIFF.test(recorded) ? recorded : undefined;
  const [before, after] = [str(item.oldStr), str(item.newStr)];
  const [added, deleted] = [num(item.additions), num(item.deletions)];
  const from = str(only?.oldPath);
  return {
    name:
      operation === "create"
        ? "write"
        : operation === "delete" || operation === "move"
          ? operation
          : "edit",
    args: {
      file_path: path,
      ...(from && { old_path: from }),
      ...(operation === "create" && after !== undefined
        ? { content: after }
        : {
            ...(before !== undefined && { old_string: before }),
            ...(after !== undefined && { new_string: after }),
          }),
      ...(diff && { patch: diff }),
      ...(changes.length > 1 && { changes }),
    },
    canonical:
      operation === "delete"
        ? { type: "file_delete", file_delete: { path } }
        : {
            type: "file_write",
            file_write: {
              path,
              operation: operation === "create" ? "create" : "edit",
              ...(diff && { diff }),
              ...(added !== undefined && { lines_added: added }),
              ...(deleted !== undefined && { lines_deleted: deleted }),
            },
          },
    output: diff ? [] : text(recorded),
  };
}

function webSearch(item: Json): Call {
  const patterns: string[] = Array.isArray(item.patterns)
    ? item.patterns.filter((p: unknown) => typeof p === "string")
    : [];
  const results = list(item.results);
  // T3 Code records a page fetch as a search for its URL.
  const url =
    patterns.length <= 1
      ? [patterns[0], patterns.length ? undefined : str(results[0]?.url)].find(
          (p) => p !== undefined && /^https?:\/\/\S+$/.test(p),
        )
      : undefined;
  const query = patterns.join(", ");
  return {
    name: url ? "web_fetch" : "web_search",
    args: url ? { url } : query ? { query } : {},
    canonical: url
      ? { type: "web_fetch", web_fetch: { url } }
      : query
        ? { type: "search", search: { query, source: "web" } }
        : undefined,
    output: text(
      results
        .map((r) =>
          [r.title, r.url === url ? undefined : r.url, r.snippet]
            .filter((part) => str(part))
            .join("\n"),
        )
        .filter(Boolean)
        .join("\n\n"),
    ),
  };
}

function fileSearch(item: Json): Call {
  const query = str(item.pattern);
  return {
    name: "file_search",
    args: query ? { pattern: query } : {},
    canonical: query
      ? { type: "file_search", file_search: { query } }
      : undefined,
    output: text(
      list(item.results)
        .map((r) => {
          const at = [r.fileName, r.line, r.column]
            .filter((part) => part !== undefined)
            .join(":");
          return str(r.preview) ? `${at}: ${r.preview}` : at;
        })
        .join("\n"),
    ),
  };
}

const answerOf = (value: unknown): string => {
  if (isObj(value) && "answers" in value) return answerOf(value.answers);
  if (Array.isArray(value)) return value.map(answerOf).join(", ");
  return typeof value === "string" ? value : toJson(value);
};

/** A question's or permission prompt's call, with what was answered. */
function request(item: Json, answered: Json | undefined): Call {
  const extra = str(answered?.id) ? { request: answered!.status } : undefined;
  switch (item.type) {
    case "approval_request":
      return {
        name: "request_permissions",
        type: "user_interaction",
        args: {
          ...((str(item.prompt) ?? str(item.reason)) && {
            reason: str(item.prompt) ?? str(item.reason),
          }),
          kind: item.requestKind,
          ...(str(item.appName) && { app: item.appName }),
          ...(item.pushHooks !== undefined && { push_hooks: item.pushHooks }),
          ...(Array.isArray(item.options) && { options: item.options }),
        },
        output: text(
          [str(answered?.decision), str(answered?.feedback)]
            .filter(Boolean)
            .join("\n"),
        ),
        ...(extra && { extra }),
      };
    case "user_input_request": {
      const answers: Json | undefined = [
        answered?.answers,
        isObj(item.questionAnswer) ? item.questionAnswer.answers : undefined,
      ].find(isObj);
      const questions = list(item.questions);
      return {
        name: "request_user_input",
        type: "user_interaction",
        args: { questions },
        output: text(
          Object.entries(answers ?? {})
            .map(([id, answer]) => {
              const asked = questions.find((q) => q.id === id);
              return `${str(asked?.question) ?? id}\n${answerOf(answer)}`;
            })
            .join("\n\n"),
        ),
        extra: {
          ...extra,
          ...(isObj(item.answeredBy) && { answered_by: item.answeredBy }),
        },
      };
    }
    default: {
      // A secret, a link to another machine, a move there, a report to T3: what was asked, and how it ended.
      const state = Object.keys(item).find((k) =>
        /^(secret|link|handoff|feedback)Status$/.test(k),
      );
      const reason = str(item.reason) ?? str(item.continuationPrompt);
      return {
        name: item.type,
        type: "user_interaction",
        args: {
          ...(str(item.label) && { label: item.label }),
          ...(reason && { reason }),
          ...(str(item.url) && { url: item.url }),
        },
        output:
          state && item[state] !== "pending"
            ? text(
                [String(item[state]), str(item.failure)]
                  .filter(Boolean)
                  .join("\n"),
              )
            : [],
      };
    }
  }
}

function callOf(item: Json, answered: Json | undefined): Call {
  switch (item.type) {
    case "todo_list":
      return {
        name: "update_plan",
        args: {
          ...(str(item.explanation) && { explanation: item.explanation }),
          plan: list(item.steps).map((s) => ({
            step: s.text,
            status: s.status === "running" ? "in_progress" : s.status,
          })),
        },
      };
    case "command_execution": {
      const command = str(item.input) ?? "";
      const exit = num(item.exitCode);
      const saved = str(item.savedOutputPath);
      return {
        name: "shell",
        args: {
          command,
          ...(str(item.description) && { description: item.description }),
        },
        canonical: {
          type: "shell_command",
          shell_command: {
            command,
            ...(exit !== undefined && { exit_code: exit }),
          },
        },
        output: text(str(item.output)),
        ...(saved && { extra: { saved_output: saved } }),
      };
    }
    case "file_change":
      return fileChange(item);
    case "file_search":
      return fileSearch(item);
    case "web_search":
      return webSearch(item);
    case "subagent": {
      const [prompt, title] = [str(item.prompt), str(item.title)];
      const child = str(item.childThreadId);
      const progress = str(item.progress);
      return {
        name: "subagent",
        args: {
          ...(title && { description: title }),
          ...(prompt && { prompt }),
        },
        canonical: {
          type: "subagent",
          subagent: {
            ...(child && { trajectory_id: child }),
            ...(title && { agent_name: title }),
            ...(str(item.subagentId) && { agent_identifier: item.subagentId }),
            ...(prompt && { prompt }),
          },
        },
        output: text(str(item.result)),
        extra: {
          driver: item.driver,
          ...(progress && { progress }),
          ...(isObj(item.remoteChild) && { remote: item.remoteChild }),
        },
      };
    }
    case "dynamic_tool": {
      const name = str(item.toolName) ?? str(item.title) ?? "tool";
      const args: Json = isObj(item.input)
        ? { ...item.input }
        : item.input === undefined || item.input === null
          ? {}
          : { input: item.input };
      const { canonical, executor } = canonicalOf(name, args, undefined);
      return {
        name,
        args,
        canonical,
        executor,
        output: partsOf(item.output),
      };
    }
    default:
      return request(item, answered);
  }
}

export interface T3CodeFoldOptions {
  /** The file's path (roleOf's), or whatever says where the records came from: kept in the trajectory's extensions. */
  path: string;
  /** The thread the records are of: the trajectory's id. */
  thread: string;
  /** The session the thread belongs to, for a subagent's thread: the thread at the top. Without it, the thread itself. */
  session?: string;
}

/** An item as the thread shows it, and how often it changed. */
interface Row {
  item: Json;
  version: number;
  /** The thread a fork shows it from. */
  from?: string;
}

/** Everything a step is made of. */
interface Plan {
  key: string;
  rows: Row[];
  turn: string | undefined;
}

/** What a reader of messages asks of the fold beyond its steps. */
interface T3CodeThread extends LogFold {
  /** The calls going on, by their items' ids. */
  readonly running: ReadonlySet<string>;
  /** Where an item stands in its thread. */
  ordinalOf(id: string): number;
  /** Whether an item is one T3 Code put between a turn's own. */
  isNote(id: string): boolean;
  /**
   * Whether a stop's note, from this item on, is left out for want of its request, which can still come: neither a row of
   * an earlier run nor LOOK_BACK rows above it are here yet.
   */
  isUnsureFrom(id: string): boolean;
}

/**
 * One thread's records to one trajectory, a line at a time (shared.ts's LogFold). A record replaces the one it names, so
 * the steps are laid out again when they are read, not on every line; a step whose items didn't change is kept.
 */
export const t3codeFold = (options: T3CodeFoldOptions): LogFold =>
  t3codeThread(options);

export function t3codeThread({
  path,
  thread,
  session = thread,
  tip,
}: T3CodeFoldOptions & {
  /** An item its turn goes on after, below the records given. */
  tip?: string | undefined;
}): T3CodeThread {
  let head: Json = {};
  let sequence = -1;
  let partial = false;
  let rows = new Map<string, Row>();
  /** A fork's rows from the thread it left, in the order shown. */
  let inherited: Row[] = [];
  let version = 0;
  const tables = {
    runs: new Map<string, Json>(),
    attempts: new Map<string, Json>(),
    nodes: new Map<string, Json>(),
    providerTurns: new Map<string, Json>(),
    providerSessions: new Map<string, Json>(),
    runtimeRequests: new Map<string, Json>(),
    messages: new Map<string, Json>(),
    subagents: new Map<string, Json>(),
  };
  const EVENTS: Record<string, keyof typeof tables> = {
    "run.created": "runs",
    "run.updated": "runs",
    "run-attempt.created": "attempts",
    "run-attempt.updated": "attempts",
    "node.updated": "nodes",
    "provider-turn.updated": "providerTurns",
    "provider-session.attached": "providerSessions",
    "provider-session.updated": "providerSessions",
    "runtime-request.updated": "runtimeRequests",
    "message.updated": "messages",
    "subagent.updated": "subagents",
  };

  let steps: Step[] = [];
  let made = new Map<string, { step: Step; print: string }>();
  let changed = new Set<Step>();
  let removed = false;
  let dirty = false;
  let running = new Set<string>();
  /** The ordinals of the stops left out because no request for them is known. */
  let unasked: number[] = [];

  /** A record with the bodies T3 Code left out because an earlier record holds them. */
  const restored = (record: Json, before: Json | undefined): Json => {
    const from = { ...before };
    if (record.type === "subagent") {
      const task = tables.subagents.get(record.subagentId);
      from.prompt = str(from.prompt) || task?.prompt;
      from.result ??= task?.result;
    } else if (str(record.messageId))
      from.text = tables.messages.get(record.messageId)?.text ?? from.text;
    const out = { ...record };
    if (
      record.prompt === "" &&
      (record.promptOmitted === true || num(record.promptSequence))
    )
      out.prompt = from.prompt ?? "";
    if (record.resultOmitted === true) out.result ??= from.result ?? null;
    if (
      record.textOmitted === true &&
      (str(from.text)?.length ?? 0) > (str(record.text)?.length ?? 0)
    )
      out.text = from.text;
    return out;
  };
  const put = (table: keyof typeof tables, record: Json) => {
    const id = str(record.id);
    if (!id) return;
    tables[table].set(
      id,
      table === "subagents"
        ? restored(record, tables[table].get(id))
        : { ...record },
    );
  };
  const putItem = (item: Json) => {
    const id = str(item.id);
    if (!id || !str(item.type)) return;
    rows.set(id, {
      item: restored(item, rows.get(id)?.item),
      version: ++version,
    });
  };
  const putRows = (projected: Json[]) => {
    const older: Row[] = [];
    for (const row of projected) {
      if (!isObj(row.item)) continue;
      if (row.visibility === "local" || row.sourceThreadId === thread)
        putItem(row.item);
      else if (row.visibility === "inherited")
        older.push({
          item: restored(row.item, undefined),
          version: ++version,
          from: String(row.sourceThreadId ?? row.item.threadId),
        });
    }
    const ids = new Set(older.map((r) => r.item.id));
    inherited = [...older, ...inherited.filter((r) => !ids.has(r.item.id))];
  };
  const addText = (table: Map<string, { item: Json }>, d: Json, id: string) => {
    const row = table.get(id);
    if (!row) return;
    const key = row.item.type === "proposed_plan" ? "markdown" : "text";
    const had = str(row.item[key]) ?? "";
    // Text that doesn't start where ours ends is of a stream cut in between: the next snapshot has it whole.
    if (row.item.streaming === false || had.length !== d.offset) return;
    row.item = {
      ...row.item,
      [key]: had + String(d.chunk ?? ""),
      updatedAt: d.updatedAt ?? d.occurredAt ?? row.item.updatedAt,
      ...(d.done === true && { streaming: false }),
    };
    (row as Row).version = ++version;
  };

  const snapshot = (o: Json) => {
    const p: Json = isObj(o.projection) ? o.projection : o;
    rows = new Map();
    inherited = [];
    head = isObj(p.thread) ? p.thread : {};
    sequence = num(o.snapshotSequence) ?? -1;
    partial = o.hasMoreHistory === true;
    for (const key of Object.keys(tables) as (keyof typeof tables)[]) {
      tables[key].clear();
      for (const record of list(p[key])) put(key, record);
    }
    for (const item of list(p.turnItems)) putItem(item);
    putRows(list(p.visibleTurnItems));
  };

  const line = (raw: string) => {
    if (!raw.trim()) return;
    let o: Json;
    try {
      const v: unknown = JSON.parse(raw);
      if (!isObj(v)) return;
      o = v;
    } catch {
      return;
    }
    if (Array.isArray(o.ids)) expandIds(o, o.ids);
    const at = num(o.sequence);
    if (isObj(o.event) || o.kind === "text-delta") {
      if (at !== undefined && at <= sequence) return;
      if (at !== undefined) sequence = at;
    }
    if (isObj(o.event)) {
      const { type, payload, threadId } = o.event;
      if (!isObj(payload) || (str(threadId) && threadId !== thread)) return;
      const table = Object.hasOwn(EVENTS, type) ? EVENTS[type] : undefined;
      if (table) put(table, payload);
      else if (type === "turn-item.updated") putItem(payload);
      // Every other thread event carries the whole thread, but for the two that carry a link or a visit.
      else if (String(type).startsWith("thread.") && payload.id === thread)
        head = payload;
      else return;
    } else if (o.kind === "text-delta") {
      const id = String(o.id);
      const mirror = str(o.mirrorItemId);
      if (o.target === "message") {
        const message = { item: tables.messages.get(id) ?? {} };
        addText(new Map([[id, message]]), o, id);
        if (tables.messages.has(id)) tables.messages.set(id, message.item);
      }
      if (o.target === "turn-item") addText(rows, o, id);
      else if (mirror) addText(rows, o, mirror);
    } else if (isObj(o.projection) || Array.isArray(o.turnItems)) snapshot(o);
    else if (Array.isArray(o.items)) {
      if (str(o.title)) head = { ...head, title: o.title };
      if (typeof o.hasMoreHistory === "boolean") partial = o.hasMoreHistory;
      for (const m of list(o.messages))
        if (!tables.messages.has(m.id)) put("messages", m);
      for (const s of list(o.subagents))
        if (!tables.subagents.has(s.id)) put("subagents", s);
      putRows(list(o.items));
    } else if (num(o.ordinal) !== undefined && str(o.type)) putItem(o);
    else return;
    dirty = true;
  };

  const rootOf = (item: Json) => {
    const node = tables.nodes.get(item.nodeId);
    return node && tables.nodes.get(node.rootNodeId);
  };
  /** The turn an item is part of: its run, or for a provider's own subagent, which has none, its root node. */
  const turnOf = (item: Json) =>
    str(item.runId) ?? str(rootOf(item)?.id) ?? str(item.providerTurnId);

  /**
   * The thread's rows as T3 Code shows them: rewound turns, waiting messages and replaced attempts left out. So is its own
   * "Preparing workspace", which it records as a command nobody gave, unless it failed.
   */
  const shown = (): Row[] => {
    const all = [...rows.values()];
    const stopped = new Set(
      all
        .filter(
          ({ item }) =>
            item.type === "run_interrupt_request" &&
            item.status !== "cancelled",
        )
        .map(({ item }) => item.runId),
    );
    const attempts = [...tables.attempts.values()];
    unasked = [];
    const visible = all.filter(({ item }) => {
      const run = tables.runs.get(item.runId);
      if (run?.status === "rolled_back") return false;
      if (PREPARATION.test(item.id) && item.status !== "failed") return false;
      if (
        run &&
        item.type === "user_message" &&
        item.inputIntent === "queued_turn" &&
        (run.status === "queued" ||
          (run.status === "cancelled" && !run.startedAt))
      )
        return false;
      const isReplaced =
        item.type === "run_interrupt_result" &&
        !stopped.has(item.runId) &&
        attempts.some(
          (a) =>
            a.status === "superseded" &&
            a.runId === item.runId &&
            a.rootNodeId === item.nodeId,
        );
      if (isReplaced) unasked.push(num(item.ordinal) ?? 0);
      return !isReplaced;
    });
    const id = (r: Row) => String(r.item.id);
    visible.sort(
      (a, b) =>
        (num(a.item.ordinal) ?? 0) - (num(b.item.ordinal) ?? 0) ||
        (id(a) < id(b) ? -1 : 1),
    );
    return [...inherited, ...visible];
  };

  const plansOf = (all: Row[]): Plan[] => {
    const plans: Plan[] = [];
    /** The agent step going on: whether it has a call, and when its calls had all ended (Infinity while one runs). */
    let open: { plan: Plan; calls: boolean; ended?: number } | undefined;
    for (const row of all) {
      const { item } = row;
      const words = WORDS.has(item.type);
      const call = CALLS.has(item.type);
      if (!words && !call) {
        if (item.type !== "user_message" && !NOTES.has(item.type)) continue;
        open = undefined;
        plans.push({ key: item.id, rows: [row], turn: turnOf(item) });
        continue;
      }
      const turn = turnOf(item);
      const started = Date.parse(str(item.startedAt) ?? "");
      if (
        !open ||
        open.plan.turn !== turn ||
        open.plan.rows[0]!.from !== row.from ||
        (open.calls && words) ||
        started >= (open.ended ?? Infinity)
      ) {
        open = {
          plan: { key: item.id, rows: [], turn },
          calls: false,
        };
        plans.push(open.plan);
      }
      open.plan.rows.push(row);
      if (!call) continue;
      open.calls = true;
      // A request goes with the call it asks about, which starts or goes on after the answer.
      if (REQUESTS.has(item.type)) continue;
      const end = goingOn(item) ? NaN : Date.parse(str(item.completedAt) ?? "");
      open.ended = Math.max(
        open.ended ?? -Infinity,
        Number.isNaN(end) ? Infinity : end,
      );
    }
    return plans;
  };

  /** Each turn's status, as far as the records say. */
  const statusesOf = (all: Row[]) => {
    const statuses = new Map<string, TrajectoryStatus | undefined>();
    for (const { item } of all) {
      const turn = turnOf(item);
      if (turn === undefined) continue;
      const said =
        tables.runs.get(item.runId) ??
        rootOf(item) ??
        tables.providerTurns.get(item.providerTurnId);
      if (said) statuses.set(turn, TURN[said.status]);
      // Without those records, the items that only an ended turn has.
      else if (item.type === "run_interrupt_result")
        statuses.set(turn, "cancelled");
      else if (item.type === "checkpoint" && !statuses.get(turn))
        statuses.set(turn, "completed");
    }
    return statuses;
  };

  const modelOf = (item: Json): ModelMetadata | undefined => {
    const run = tables.runs.get(item.runId);
    const turn = tables.providerTurns.get(item.providerTurnId);
    const chosen = run?.modelSelection ?? head.modelSelection;
    const selection: Json = isObj(chosen) ? chosen : {};
    const name = str(turn?.model) ?? str(selection.model);
    if (!name) return undefined;
    const maker = MAKERS[driverOf(item) ?? ""];
    const effort = effortOf(selection.options);
    return {
      name,
      ...(maker && { provider: maker }),
      ...(effort && { reasoning_effort: effort }),
    };
  };
  const driverOf = (item: Json): string | undefined =>
    [
      item.nativeItemRef,
      tables.providerTurns.get(item.providerTurnId)?.nativeTurnRef,
    ]
      .filter(isObj)
      .map((ref) => str(ref.driver))
      .find(Boolean);

  /** The answered permission prompts, by the call they were about (its node, or its id at the provider). */
  const approvalsOf = (all: Row[]) => {
    const approvals = new Map<string, ApprovalInfo>();
    for (const { item } of all) {
      if (item.type !== "approval_request") continue;
      const r = tables.runtimeRequests.get(item.requestId);
      const info = approvalOf(r);
      if (!info) continue;
      const about = [
        tables.nodes.get(item.nodeId)?.parentNodeId,
        item.nativeItemRef?.nativeId,
      ];
      for (const id of about) if (str(id)) approvals.set(id, info);
    }
    return approvals;
  };

  const aboutCall = (item: Json, approvals: Map<string, ApprovalInfo>) =>
    approvals.get(item.nodeId) ?? approvals.get(item.nativeItemRef?.nativeId);

  const actionOf = (
    item: Json,
    /** Its turn was stopped or failed: nothing goes on. */
    cut: boolean,
    approvals: Map<string, ApprovalInfo>,
  ): Action => {
    const answered = tables.runtimeRequests.get(item.requestId);
    const { name, args, type, executor, canonical, output, extra } = callOf(
      item,
      answered,
    );
    const going = goingOn(item);
    const approval =
      item.type === "approval_request"
        ? approvalOf(answered)
        : aboutCall(item, approvals);
    const action: Action = {
      action_id: item.id,
      type: type ?? "tool",
      executor:
        executor ?? (item.type === "web_search" ? "provider" : "environment"),
      name,
      arguments: args ?? {},
      ...(str(item.parentItemId) && { parent_action_id: item.parentItemId }),
      ...(str(item.startedAt) && { start_time: item.startedAt }),
      ...(canonical && { canonical }),
      ...(approval && { approval }),
    };
    // A running call's output so far would read as its result.
    if (output?.length && (!going || cut)) action.output = output;
    if (
      item.outputOmitted === true ||
      item.outputExpired === true ||
      str(item.savedOutputPath) ||
      output?.some((part) => part.text && REMOVED.test(part.text))
    )
      action.truncated_fields = { output: {} };
    if (!going) {
      const end = str(item.completedAt) ?? str(item.updatedAt);
      if (end) action.end_time = end;
    }
    const exit = num(item.exitCode);
    const declined = str(item.toolNonExecutionKind);
    const failure =
      exit !== undefined && exit !== 0
        ? `exit code ${exit}`
        : item.status === "failed" ||
            item.outputIndicatesFailure === true ||
            // A refused permission prompt was answered; one nobody answered was not.
            ((item.status === "cancelled" || item.status === "interrupted") &&
              !(item.type === "approval_request" && approval)) ||
            (declined !== undefined && !going) ||
            (going && cut)
          ? (declined ??
            (item.type === "command_execution"
              ? undefined
              : output
                  ?.map((part) => part.text ?? "")
                  .join("\n")
                  .slice(0, 2000)) ??
            "")
          : undefined;
    if (failure !== undefined) {
      action.errored = true;
      action.error = {
        message:
          failure ||
          (going
            ? "interrupted"
            : item.status === "completed"
              ? "failed"
              : item.status),
      };
    }
    if (extra && Object.keys(extra).length)
      action.extensions = { [NAMESPACE]: extra };
    return action;
  };

  const noteOf = (item: Json): Partial<Step> => {
    const said = (value: string | undefined) => ({ content: text(value) });
    switch (item.type) {
      case "error": {
        const failure: Json = isObj(item.failure) ? item.failure : {};
        const code = str(failure.code) ?? str(failure.class);
        // T3 Code completes an error only once a retry got through (`makeProviderRetryTurnItem`
        // titles it "Provider recovered"); a retry that ran out is written as failed.
        if (item.status === "completed" && isObj(item.retry))
          return said(
            [
              `Provider recovered (${plural(num(item.retry.attempt) ?? 1, "retry", "retries")})`,
              str(failure.message),
            ]
              .filter(Boolean)
              .join("\n\n"),
          );
        return {
          content: [],
          error: {
            ...(code && { code }),
            message: str(failure.message) ?? "error",
            extensions: {
              [NAMESPACE]: {
                ...failure,
                ...(isObj(item.retry) && { retry: item.retry }),
              },
            },
          },
        };
      }
      case "compaction": {
        if (goingOn(item)) return said("Compacting context");
        if (["failed", "cancelled", "interrupted"].includes(item.status))
          return {
            content: [],
            error: { code: "compaction", message: `compaction ${item.status}` },
          };
        const summary = str(item.summary);
        const [before, after] = [
          num(item.beforeTokenCount),
          num(item.afterTokenCount),
        ];
        return {
          compaction: {
            boundary: "replace",
            ...(summary && { summary }),
            ...(before !== undefined && { tokens_before: before }),
            ...(after !== undefined && { tokens_after: after }),
          },
        };
      }
      case "notification":
        return said(
          [str(item.summary), str(item.detail)].filter(Boolean).join("\n\n"),
        );
      case "handoff": {
        const to = str(item.toModel) ?? str(item.toProviderInstanceId);
        return said(
          [`Handed over${to ? ` to ${to}` : ""}`, str(item.summary)]
            .filter(Boolean)
            .join("\n\n"),
        );
      }
      case "thread_created":
        return said(
          `Started a thread${str(item.title) ? `: ${item.title}` : ""} (${item.targetThreadId}, ${item.targetModel})`,
        );
      default:
        return {
          ...said(str(item.message)),
          ...(item.type === "system_notice" &&
            item.level === "error" && {
              error: { message: str(item.message) ?? "error" },
            }),
        };
    }
  };

  /** harness-launcher ends each message it sends with a line naming it. */
  const RECEIPT = /\n\nharness-launcher message [0-9a-f-]{36}\s*$/;

  const messageOf = (item: Json, memo: ChannelMemo): Partial<Step>[] => {
    const said = str(item.text) ?? "";
    const files = attachmentsOf(item.attachments);
    const channels = channelSteps(said.replace(RECEIPT, ""), memo);
    if (channels && !files.length)
      return channels.map((c) => ({
        source: c.source,
        content: text(c.text),
        extensions: {
          [NAMESPACE]: { channel: c.channel },
          ...(c.via && { [MESSAGE_NAMESPACE]: { via: c.via } }),
        },
      }));
    const sender = str(item.senderThreadId);
    return [
      {
        // A message T3 Code wrote itself, such as the /compact it sends to an idle thread.
        source: item.createdBy === "system" ? "system" : "user",
        content: [...text(said), ...files],
        ...(sender && {
          extensions: { [NAMESPACE]: { sender_thread: sender } },
        }),
      },
    ];
  };

  const layOut = () => {
    if (!dirty) return;
    dirty = false;
    const all = shown();
    const plans = plansOf(all);
    const statuses = statusesOf(all);
    const approvals = approvalsOf(all);
    const last = new Map<string | undefined, Plan>();
    for (const plan of plans)
      if (!isAside(plan.rows[0]!.item) || plan.key === tip)
        last.set(plan.turn, plan);
    const next: Step[] = [];
    running = new Set();
    const kept: typeof made = new Map();
    const memo: ChannelMemo = {};
    /** Puts a step, its object the one made for this key before: what it holds changes, not the object. */
    const push = (key: string, print: string, make: () => Step) => {
      const before = made.get(key);
      let step = before?.step;
      const id = next.length + 1;
      if (!before || before.print !== print) {
        const fresh = make();
        if (step) {
          for (const k of Object.keys(step)) delete (step as Json)[k];
          Object.assign(step, fresh);
        } else step = fresh;
        changed.add(step);
      }
      if (step!.step_id !== id) {
        step!.step_id = id;
        changed.add(step!);
      }
      kept.set(key, { step: step!, print });
      next.push(step!);
    };
    for (const plan of plans) {
      const items = plan.rows.map((r) => r.item);
      const [first] = items as [Json];
      const from = plan.rows[0]!.from;
      const start = str(first.startedAt) ?? str(first.updatedAt);
      const ends = items
        .map((i) => str(i.completedAt) ?? str(i.updatedAt))
        .filter((e) => e !== undefined)
        .sort((a, b) => Date.parse(a) - Date.parse(b));
      const base = (): Pick<
        Step,
        | "step_id"
        | "original_trajectory_id"
        | "original_trajectory_reason"
        | "start_time"
        | "end_time"
      > => ({
        step_id: 0,
        ...(from && {
          original_trajectory_id: from,
          original_trajectory_reason: "fork",
        }),
        ...(start && { start_time: start }),
        ...(ends.length && { end_time: ends.at(-1)! }),
      });
      const withItems = (extensions: Step["extensions"]) => ({
        ...extensions,
        [NAMESPACE]: {
          items: items.map((i) => i.id),
          ...extensions?.[NAMESPACE],
        },
      });
      const versions = plan.rows.map((r) => r.version).join();
      if (isAside(first)) {
        const parts =
          first.type === "user_message"
            ? messageOf(first, memo)
            : [{ source: "system", ...noteOf(first) } as Partial<Step>];
        parts.forEach((part, i) =>
          push(i ? `${plan.key}#${i}` : plan.key, versions, () => ({
            source: "system",
            ...base(),
            ...part,
            extensions: withItems(part.extensions),
          })),
        );
        continue;
      }
      const status =
        plan.turn === undefined ? undefined : statuses.get(plan.turn);
      const over = status !== undefined && status !== "running";
      const calls = items.filter((i) => CALLS.has(i.type));
      const isLast = last.get(plan.turn) === plan;
      const cut = over && status !== "completed";
      const stop =
        (over && isLast ? STOP[status] : undefined) ??
        (calls.length
          ? "tools"
          : !isLast && !items.some(goingOn)
            ? "completed"
            : undefined);
      const model = modelOf(first);
      const driver = driverOf(first);
      const asked = calls.map((i) => [
        tables.runtimeRequests.get(i.requestId),
        aboutCall(i, approvals),
      ]);
      if (!cut) for (const i of calls) if (goingOn(i)) running.add(i.id);
      push(
        plan.key,
        JSON.stringify([versions, cut, stop, model, driver, asked]),
        (): Step => ({
          source: "agent",
          ...base(),
          ...(driver && { agent_name: driver }),
          ...(model && { model }),
          content: items.flatMap((i): ContentPart[] => {
            if (CALLS.has(i.type)) return [{ type: "action", action_id: i.id }];
            if (i.type === "reasoning")
              return str(i.text)
                ? [{ type: "reasoning", reasoning: { text: i.text } }]
                : [];
            return i.type === "proposed_plan"
              ? text(str(i.markdown))
              : [...text(str(i.text)), ...attachmentsOf(i.attachments)];
          }),
          ...(calls.length && {
            actions: calls.map((i) => actionOf(i, cut, approvals)),
          }),
          ...(stop && { stop_reason: stop }),
          extensions: withItems(undefined),
        }),
      );
    }
    for (const key of made.keys())
      if (!kept.has(key)) {
        removed = true;
        changed.delete(made.get(key)!.step);
      }
    made = kept;
    steps = next;
    const newest = plans.findLast((p) => p.turn !== undefined)?.turn;
    ended = newest === undefined ? undefined : statuses.get(newest);
  };
  /** What the newest turn's records say of it. */
  let ended: TrajectoryStatus | undefined;

  /** The tokens T3 Code recorded, a count for each of the provider's turns. */
  const reported = (): FinalMetrics | undefined => {
    const total: Record<string, number> = {};
    for (const turn of tables.providerTurns.values()) {
      const u = turn.turnTokenUsage;
      const attempt = tables.attempts.get(turn.runAttemptId);
      if (
        !isObj(u) ||
        u.localCommand === true ||
        tables.runs.get(attempt?.runId)?.status === "rolled_back"
      )
        continue;
      for (const [key, into] of [
        ["inputTokens", "total_input_tokens"],
        ["outputTokens", "total_output_tokens"],
        ["cachedInputTokens", "total_cache_read_tokens"],
        ["cacheCreationTokens", "total_cache_write_tokens"],
        ["reasoningTokens", "total_reasoning_tokens"],
      ] as const) {
        const value = num(u[key]);
        if (value !== undefined) total[into] = (total[into] ?? 0) + value;
      }
    }
    return Object.keys(total).length ? total : undefined;
  };

  return {
    line,
    replay: undefined,
    replayLine: line,
    toolResult() {},
    get steps() {
      layOut();
      return steps;
    },
    takeChanges() {
      layOut();
      const out = { changed, removed };
      changed = new Set();
      removed = false;
      return out;
    },
    trajectory() {
      layOut();
      const model = steps.findLast(
        (s) => s.source === "agent" && s.model,
      )?.model;
      const cwd =
        [...tables.providerSessions.values()]
          .map((s) => str(s.cwd))
          .findLast(Boolean) ?? str(head.worktreePath);
      const branch = str(head.branch);
      const lineage: Json = isObj(head.lineage) ? head.lineage : {};
      const parent = str(lineage.parentThreadId);
      const failure =
        ended === "failed"
          ? steps.findLast((s) => s.source === "system" && s.error)?.error
          : undefined;
      return finish(
        {
          type: "trajectory",
          session_id: session,
          trajectory_id: thread,
          trajectory: {
            ...(str(head.title) && { title: head.title }),
            ...(parent && {
              parent_trajectory_id: parent,
              parent_reason: str(lineage.relationshipToParent) ?? "other",
            }),
            ...(ended && { status: ended }),
            ...(failure && { error: failure }),
            agent: { name: AGENT, ...(model && { model: { ...model } }) },
            ...(cwd && {
              environments: [
                { cwd, ...(branch && { vcs: { system: "git", branch } }) },
              ],
            }),
            extensions: {
              [NAMESPACE]: { raw: path, ...(partial && { partial }) },
            },
          },
          steps: [...steps],
        },
        reported(),
      );
    },
    get running() {
      layOut();
      return running;
    },
    ordinalOf: (id) => num(rows.get(id)?.item.ordinal) ?? 0,
    isUnsureFrom(id) {
      layOut();
      const from = num(rows.get(id)?.item.ordinal) ?? 0;
      return unasked.some((stop) => {
        if (stop < from) return false;
        const above = [...rows.values()]
          .map(({ item }) => num(item.ordinal) ?? 0)
          .filter((ordinal) => ordinal < stop);
        const run = stop - (stop % RUN_ORDINALS);
        return above.length < LOOK_BACK && above.every((o) => o >= run);
      });
    },
    isNote: (id) => NOTES.has(rows.get(id)?.item.type),
    get title() {
      return str(head.title);
    },
    cost: undefined,
  };
}

/** Whether an item is a step of its own, not the agent's. */
const isAside = (item: Json) =>
  item.type === "user_message" || NOTES.has(item.type);

const DECISIONS: Record<string, ApprovalInfo["decision"]> = {
  accept: "approved",
  acceptForSession: "approved",
  acceptAlways: "approved",
  decline: "rejected",
  cancel: "rejected",
};

function approvalOf(r: Json | undefined): ApprovalInfo | undefined {
  const decision =
    r?.status === "expired" ? "timeout" : DECISIONS[r?.decision ?? ""];
  if (!r || !decision) return undefined;
  return {
    decision,
    authority: "user",
    ...(str(r.feedback) && { reason: r.feedback }),
    ...(str(r.resolvedAt) && { decision_time: r.resolvedAt }),
  };
}

/** Writes a compact response's ids back: each is an index into its `ids` table (T3 Code's acceptCompactIds). */
function expandIds(o: Json, ids: unknown[]) {
  const id = (v: unknown) => (typeof v === "number" ? ids[v] : v);
  const expand = (record: Json) => {
    for (const [key, value] of Object.entries(record)) {
      if (key === "id" || key.endsWith("Id")) record[key] = id(value);
      else if (key.endsWith("Ids") && Array.isArray(value))
        record[key] = value.map(id);
      else if (key === "item" && isObj(value)) expand(value);
    }
  };
  for (const [key, value] of Object.entries(
    isObj(o.projection) ? o.projection : o,
  )) {
    if (key === "ids") continue;
    if (Array.isArray(value)) value.filter(isObj).forEach(expand);
    else if (isObj(value)) expand(value);
  }
}

/** A thread's document from its trajectory and its subagents' (their own threads), as the folds made them. */
export function t3codeSessionDocument(
  trajectories: TrajectoryWithSteps[],
  session: string | undefined,
  title?: string,
): TrajectoryDocument {
  const started = new Map<string, { by: string; action: Action }>();
  for (const t of trajectories)
    for (const s of t.steps)
      for (const action of s.actions ?? []) {
        const child = action.canonical?.subagent?.trajectory_id;
        if (child && s.original_trajectory_id === undefined)
          started.set(child, { by: t.trajectory_id, action });
      }
  for (const t of trajectories) {
    const start = started.get(t.trajectory_id);
    if (!start || start.by === t.trajectory_id) continue;
    t.trajectory.parent_trajectory_id = start.by;
    t.trajectory.parent_action_id = start.action.action_id;
    t.trajectory.parent_reason = "subagent";
  }
  return oneLogDocument(CONVERTER, trajectories, session, title);
}

/** A thread's document from its files and its subagents' (roleOf's paths → text). */
function convert(files: ReadonlyMap<string, string>): TrajectoryDocument {
  const folds = [...files].flatMap(([path, text]) => {
    const role = threadOf(path);
    if (!role) return [];
    const { thread, session } = role;
    const fold = foldText(t3codeFold({ path, thread, session }), text);
    return [{ role, fold }];
  });
  folds.sort(
    (a, b) => Number(b.role.role === "main") - Number(a.role.role === "main"),
  );
  return t3codeSessionDocument(
    folds.map(({ fold }) => interrupted(fold.trajectory())),
    folds[0]?.role.session,
    folds[0]?.role.role === "main" ? folds[0].fold.title : undefined,
  );
}

/** T3 Code's threads and converter. Not in convert.ts's `converters`: its store is one database, not a session's files. */
export const t3code = { agent: AGENT, roleOf, convert };
