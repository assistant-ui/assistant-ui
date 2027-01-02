// Claude Code's log to one trajectory, a line at a time: the fold that convert (claude-code.ts) runs over a whole
// log, and that a live reader runs as the log grows, so a log read in chunks cut anywhere gives
// the same trajectory as the log read whole.
//
// The winning path (claude-code.ts says which lines it is) is kept as the log grows: every line with a uuid is a node
// under its parent, and the last step line (user, assistant, system) is the tip, whose chain of parents is the path. A
// line whose parent isn't the tip moves the tip onto another branch: the lines that leave the chain stay when they
// still belong to a step on it (another block of a message on it, the result of a call on it, a system line under it)
// and are dropped otherwise (a rewound or retried branch), taking the steps they made. Steps are built from the lines
// as they come, in file order, as a whole-log pass over the lines on the final path would build them.
//
// What a drop can't undo exactly (a dropped line that changed a step that stays, a kept line that changed a dropped
// step, a dropped line coming back) asks for a replay: `replay` is set, the step state starts over, and the reader
// gives the lines again from the first; replayLine rebuilds the steps from the lines on the path as it is now, then
// lines past the replay fold as before. A replay is deterministic in the lines, so it happens at the same line however
// the log was cut.
//
// The document doesn't depend on when it was made: a trajectory still running reads as running (convert marks an
// old one "interrupted" for the pages that read it whole). Every step keeps its own model; the trajectory's model is
// the one most output came from.
import { isObj, num, parseObj, str, toJson, type Json } from "./json.ts";
import { lineCounts } from "./line-counts.ts";
import type {
  Action,
  CanonicalAction,
  ContentPart,
  FinalMetrics,
  OutputContentPart,
  Step,
  StepMetrics,
  TrajectoryWithSteps,
} from "../types.ts";
import { withoutTag } from "../tree/scan.ts";
import { NAMESPACE, finish, type LogFold, type Usage } from "./shared.ts";
import {
  MESSAGE_NAMESPACE,
  channelSteps,
  stepFields,
  type ChannelMemo,
} from "./claude-code-channels.ts";

/** An Anthropic usage as a trajectory counts it: input inclusive of the cache reads and writes. */
export function usageFrom(u: unknown): Usage | undefined {
  if (!isObj(u)) return undefined;
  const input = num(u.input_tokens) ?? 0;
  const cacheRead = num(u.cache_read_input_tokens) ?? 0;
  const cacheWrite = num(u.cache_creation_input_tokens) ?? 0;
  return {
    input: input + cacheRead + cacheWrite,
    output: num(u.output_tokens) ?? 0,
    cacheRead,
    cacheWrite,
  };
}

/** The text of a tool result's content, as Harbor's converter makes it. */
function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content))
    return content
      .map((c) => (isObj(c) && typeof c.text === "string" ? c.text : toJson(c)))
      .join("\n");
  return content === undefined || content === null ? "" : toJson(content);
}

/** A message's content (a string, or blocks) as output parts: text, images and documents; anything else as data. */
function partsOf(content: unknown): OutputContentPart[] {
  if (typeof content === "string")
    return content ? [{ type: "text", text: content }] : [];
  if (!Array.isArray(content)) return [];
  const out: OutputContentPart[] = [];
  for (const c of content) {
    if (!isObj(c)) continue;
    if (c.type === "text" && typeof c.text === "string")
      out.push({ type: "text", text: c.text });
    else if ((c.type === "image" || c.type === "document") && isObj(c.source)) {
      const s = c.source;
      const media =
        str(s.media_type) ??
        (c.type === "image" ? "image/png" : "application/pdf");
      const uri =
        s.type === "base64" && typeof s.data === "string"
          ? `data:${media};base64,${s.data}`
          : str(s.url);
      out.push({
        type: c.type,
        source: { media_type: media, ...(uri && { uri }) },
      });
    } else if (c.type !== "tool_result")
      out.push({ type: "data", data: { ...c } });
  }
  return out;
}

const STOP: Record<string, string> = {
  end_turn: "completed",
  tool_use: "tools",
  max_tokens: "max_tokens",
  stop_sequence: "completed",
  refusal: "refused",
  pause_turn: "tools",
  model_context_window_exceeded: "context_limit",
};

/** The lines an edit adds and deletes, counted as a diff view counts a file's (lineCounts). */
function changed(before = "", after = ""): [added: number, deleted: number] {
  const { add, del } = lineCounts(before, after);
  return [add, del];
}

/** Why a call has no output of its own, by what its result's line says: of several results it doesn't say whose it is. */
function endedOf({ toolDenialKind: kind, permissionDecision: made }: Json) {
  if (isObj(made) && made.decision === "reject") return "denied";
  if (kind === "permission-rule") return "denied";
  return kind === "user-rejected" ? "stopped" : undefined;
}

/** The texts of an object, by their names. */
const textsIn = (value: unknown): Record<string, string> | undefined =>
  isObj(value)
    ? Object.fromEntries(
        Object.entries(value).filter(
          (one): one is [string, string] => typeof one[1] === "string",
        ),
      )
    : undefined;

const LINE_BREAK = /[\n\r\u2028\u2029]/;

/** An MCP tool's name, `mcp__<server>__<tool>`: the server up to the first `__` after it, the tool the rest. */
function mcpTool(
  name: string,
): { server_name: string; tool_name: string } | undefined {
  if (!name.startsWith("mcp__") || LINE_BREAK.test(name)) return undefined;
  const rest = name.slice("mcp__".length);
  const cut = rest.indexOf("__", 1);
  return cut < 0 || cut + 2 >= rest.length
    ? undefined
    : { server_name: rest.slice(0, cut), tool_name: rest.slice(cut + 2) };
}

/** Text without its `<agent-message …>` and `</agent-message>` tags. */
function withoutAgentTags(text: string): string {
  const tag = /<\/?agent-message/g;
  let out = "";
  let last = 0;
  for (let m = tag.exec(text); m; m = tag.exec(text)) {
    const close = text.indexOf(">", tag.lastIndex);
    if (close < 0) break;
    out += text.slice(last, m.index);
    last = tag.lastIndex = close + 1;
  }
  return out + text.slice(last);
}

/** A tool call's canonical overlay, for the tools Claude Code ships and any MCP server's (T3 Code records the same names). */
export function canonicalOf(
  name: string,
  input: Json,
  cwd: string | undefined,
): { canonical?: CanonicalAction; executor: Action["executor"] } {
  const s = (k: string) => str(input[k]);
  const mcp = mcpTool(name);
  if (mcp)
    return {
      canonical: { type: "mcp_tool", mcp },
      executor: "external",
    };
  switch (name) {
    case "Bash":
    case "PowerShell": {
      const command = s("command");
      if (!command) break;
      const timeout = num(input.timeout);
      return {
        canonical: {
          type: "shell_command",
          shell_command: {
            command,
            ...(cwd && { cwd }),
            ...(timeout && { timeout_sec: timeout / 1000 }),
          },
        },
        executor: "environment",
      };
    }
    case "Read": {
      const path = s("file_path");
      if (!path) break;
      const start = num(input.offset);
      const limit = num(input.limit);
      return {
        canonical: {
          type: "file_read",
          file_read: {
            path,
            ...(start !== undefined && { line_start: start }),
            ...(start !== undefined &&
              limit !== undefined && { line_end: start + limit }),
          },
        },
        executor: "environment",
      };
    }
    case "Write":
    case "Edit":
    case "MultiEdit":
    case "NotebookEdit": {
      const path = s("file_path") ?? s("notebook_path");
      if (!path) break;
      const edits =
        name === "Write"
          ? [{ old_string: "", new_string: s("content") }]
          : name === "MultiEdit"
            ? Array.isArray(input.edits)
              ? input.edits
              : []
            : [input];
      const [added, deleted] = edits
        .map((e) =>
          changed(str((e as Json)?.old_string), str((e as Json)?.new_string)),
        )
        .reduce((n, [a, d]) => [n[0] + a, n[1] + d], [0, 0]);
      const counted =
        name !== "NotebookEdit" &&
        edits.every((e) => str((e as Json)?.new_string) !== undefined);
      return {
        canonical: {
          type: "file_write",
          file_write: {
            path,
            operation: name === "Write" ? "create" : "edit",
            ...(counted && { lines_added: added, lines_deleted: deleted }),
          },
        },
        executor: "environment",
      };
    }
    case "Grep": {
      const query = s("pattern");
      if (!query) break;
      return {
        canonical: {
          type: "file_search",
          file_search: { query, ...(s("path") && { directory: s("path") }) },
        },
        executor: "environment",
      };
    }
    case "Glob": {
      const directory = s("path") ?? cwd;
      if (!directory) break;
      return {
        canonical: {
          type: "file_list",
          file_list: {
            directory,
            ...(s("pattern") && { glob_pattern: s("pattern") }),
          },
        },
        executor: "environment",
      };
    }
    case "Task":
    case "Agent": {
      const agentName = s("subagent_type");
      const prompt = s("prompt");
      return {
        canonical: {
          type: "subagent",
          subagent: {
            ...(agentName && { agent_name: agentName }),
            ...(prompt && { prompt }),
          },
        },
        executor: "client",
      };
    }
    case "WebFetch":
      if (s("url"))
        return {
          canonical: { type: "web_fetch", web_fetch: { url: s("url")! } },
          executor: "environment",
        };
      break;
    case "WebSearch":
      if (s("query"))
        return {
          canonical: {
            type: "search",
            search: { query: s("query")!, source: "web" },
          },
          executor: "environment",
        };
      break;
    case "Skill":
      if (s("skill"))
        return {
          canonical: {
            type: "skill_activate",
            skill_activate: { skill_name: s("skill")! },
          },
          executor: "client",
        };
      break;
    case "AskUserQuestion": {
      const q =
        Array.isArray(input.questions) && isObj(input.questions[0])
          ? str(input.questions[0].question)
          : s("question");
      if (q)
        return {
          canonical: { type: "elicitation", elicitation: { question: q } },
          executor: "client",
        };
      break;
    }
    case "TaskOutput":
    case "BashOutput": {
      const id = s("task_id") ?? s("bash_id");
      if (id)
        return {
          canonical: { type: "task_status", task_status: { task_id: id } },
          executor: "environment",
        };
      break;
    }
    case "TaskStop":
    case "KillShell": {
      const id = s("task_id") ?? s("shell_id");
      if (id)
        return {
          canonical: { type: "task_stop", task_stop: { task_id: id } },
          executor: "environment",
        };
      break;
    }
  }
  return { executor: "environment" };
}

const STEP_TYPES = new Set(["user", "assistant", "system"]);
/**
 * A prompt that came while the agent was busy is taken in mid-turn: Claude Code writes it as an `attachment` line of
 * type `queued_command` (its prompt a string, or a content list: a pasted image), not a user line. It is a user line
 * for the fold, by where it came from (`origin.kind`):
 *
 *   human (or none)        the person's words: a user step
 *   channel                a channel's notification (claude-code-channels.ts): meta, as Claude Code marks its own
 *   task-notification      a background task's end: a system row, the `<task-notification>` as it came (the transcript reads
 *                          its call's id, status, summary and result from it)
 *   peer                   another agent's message: a system row, `<agent>: <message>`
 *   anything else          a system row with the prompt as it came; never the person's words
 *
 * The prompt and its origin as they came stay in the step's extensions (`queued`).
 */
const queuedPrompt = (o: Json): string | unknown[] | undefined => {
  if (
    o.type !== "attachment" ||
    !isObj(o.attachment) ||
    o.attachment.type !== "queued_command"
  )
    return undefined;
  const prompt = o.attachment.prompt;
  return typeof prompt === "string" || Array.isArray(prompt)
    ? prompt
    : undefined;
};
export const isStepLine = (o: Json) =>
  !isFiller(o) && (STEP_TYPES.has(o.type) || queuedPrompt(o) !== undefined);
/** The id a prompt taken in mid-turn was sent with: its own line has another. */
export const sentIdOf = (o: Json): string | undefined =>
  queuedPrompt(o) === undefined ? undefined : str(o.attachment.source_uuid);
/** A queued prompt's line as the user line it stands for. */
export function asUser(o: Json): Json {
  const prompt = queuedPrompt(o);
  if (prompt === undefined) return o;
  const origin =
    isObj(o.attachment) && isObj(o.attachment.origin)
      ? o.attachment.origin
      : undefined;
  const kind =
    str(origin?.kind) ??
    (typeof prompt === "string" &&
    prompt.trimStart().startsWith("<task-notification>")
      ? "task-notification"
      : "human");
  const queued = { origin: origin ?? null, prompt };
  if (kind === "human")
    return {
      ...o,
      type: "user",
      message: { role: "user", content: prompt },
      queued,
    };
  const meta = {
    ...o,
    type: "user",
    isMeta: true,
    promptSource: "system",
    queued,
  };
  const text = typeof prompt === "string" ? prompt : "";
  if (kind === "channel")
    return { ...meta, message: { role: "user", content: prompt } };
  if (kind === "task-notification")
    return { ...meta, message: { role: "user", content: text } };
  if (kind === "peer") {
    const from = str(origin?.name) ?? str(origin?.from) ?? "agent";
    const body = str(origin?.body) ?? withoutAgentTags(text).trim();
    return { ...meta, message: { role: "user", content: `${from}: ${body}` } };
  }
  return { ...meta, message: { role: "user", content: prompt } };
}
/** What Claude Code tells the model beside a message, and nobody else. */
const FOR_THE_MODEL = ["system-reminder", "local-command-caveat"];
/** Where a picture that stands in the message above is kept. */
const PICTURE = /^\s*\[Image: source: [^\n]*\]\s*$/;
export const isOnlyReminders = (text: string) =>
  text.trim() !== "" &&
  (PICTURE.test(text) || FOR_THE_MODEL.reduce(withoutTag, text).trim() === "");
/** The text of a message that is one text block and nothing else. */
const onlyBlock = ({ message }: Json): string | undefined =>
  isObj(message) &&
  Array.isArray(message.content) &&
  message.content.length === 1 &&
  isObj(message.content[0])
    ? str(message.content[0].text)
    : undefined;
export const STOPPED = /^\[Request interrupted by user(?: for tool use)?\]$/;
/**
 * The line Claude Code writes when it is stopped. It is a user line: what sets it apart from a person's same words is
 * that those come as a string, or name what sent them.
 */
export const isStop = (o: Json) =>
  o.type === "user" &&
  o.promptSource === undefined &&
  (o.rowSource === undefined || o.rowSource === "harness") &&
  STOPPED.test((onlyBlock(o) ?? "").trim());
/** The answer Claude Code fills in when a person goes on after a cut-off one. No model said it. */
const isFiller = (o: Json) =>
  o.type === "assistant" &&
  isObj(o.message) &&
  o.message.model === "<synthetic>" &&
  onlyBlock(o) === "No response requested.";
const later = (a: string | undefined, b: string | undefined) =>
  !a ? b : !b ? a : Date.parse(b) > Date.parse(a) ? b : a;

/** Moves a step's end_time to `at` when that is later. */
const endAt = (step: Step, at: string | undefined) => {
  const end = later(step.end_time, at);
  if (end) step.end_time = end;
};

/**
 * The session's folder from a log's path: the path before its `/subagents/` (the first one with no line break after it),
 * without `.jsonl`.
 */
function sessionDir(path: string): string {
  let lastBreak = -1;
  for (let i = 0; i < path.length; i++)
    if (LINE_BREAK.test(path[i]!)) lastBreak = i;
  const sub = path.indexOf("/subagents/", lastBreak + 1);
  const dir = sub < 0 ? path : path.slice(0, sub);
  return dir.endsWith(".jsonl") ? dir.slice(0, -".jsonl".length) : dir;
}

/** What a fold reads besides the log's lines. */
export interface ClaudeCodeFoldOptions {
  /** The log's path in the agent's store (claude-code.ts's roleOf), recorded on the trajectory. */
  path: string;
  session: string;
  /** A sub-agent's log: its id, its agent-<id>.meta.json, and the trajectory that started it. */
  sub?: { id: string; meta?: Json; parent: string };
  /** A tool's saved output, tool-results/<name> of the session, when the reader has it; one it gets later goes to toolResult. `call`: the call it is the output of. */
  persisted?: (name: string, call: string) => string | undefined;
}

/** One line of a log as the path sees it: a node of the uuid tree. */
interface Node {
  uuid: string;
  /** The parent it names (its last line's, when written more than once), and whether as a compaction's logical parent. */
  parentUuid?: string;
  logical: boolean;
  /** The step line before it in the file, where it bridges to when its parent can't be followed. */
  before: number;
  /** The number of its last line (a line written again moves it). */
  latest: number;
  /** A step line (user, assistant, system): only these are ever on or dropped. */
  step: boolean;
  /** The line's number in the file (1-based, as claude-code.ts numbers them). */
  n: number;
  type: string;
  /** An assistant line's message id. */
  message?: string;
  /** A user line made only of tool results: the calls they answer. */
  answers?: string[];
  /** A system line's parentUuid. */
  under?: string;
  on: boolean;
  dropped: boolean;
  /** Steps this line made or changed. */
  touched?: Step[];
}

/** A saved output that hadn't arrived when its result was read: where its preview went. */
interface Pending {
  action: Action;
  at: number;
  count: number;
  step: Step;
}

/** The fold of one log. Read `steps` for the trajectory's steps so far, `changed` for those that changed. */
/** Claude Code's fold: a LogFold (shared.ts) with its title and reported cost. */
export type ClaudeCodeFold = LogFold;

export function claudeCodeFold(options: ClaudeCodeFoldOptions): ClaudeCodeFold {
  const { path, session, sub } = options;
  const dir = sessionDir(path);

  // The path: every line with a uuid, the chain from the root to the tip, and the step lines that are on.
  const nodes: Node[] = [];
  const byUuid = new Map<string, number>();
  const chain: number[] = [];
  const chainPos = new Map<number, number>();
  /** How many chain lines each message has. */
  const onChain = new Map<string, number>();
  /** The message each call is in (from any line). */
  const callMessage = new Map<string, string>();
  /** Step lines that are on, in file order. */
  const onList: number[] = [];
  let lastStep = -1;
  /** What a dropped line would need back: its message, the messages of the calls it answers, its system parent. */
  const droppedMessages = new Set<string>();
  const droppedUnder = new Set<string>();
  /** Lines whose direct parent isn't written yet, by that parent's uuid. */
  const waiting = new Map<string, number[]>();
  /** Lines that name a compaction's logical parent, by its uuid. */
  const logicalKids = new Map<string, number[]>();
  /** Where the chain must be walked again from, at the next step line: a line on it whose parent changed. */
  let dirtyCut = Infinity;
  const dirty = (line: number) => {
    dirtyCut = Math.min(dirtyCut, chainPos.get(line) ?? Infinity);
  };
  /**
   * The node a walk goes to from `x`, as claude-code.ts's whole-log rule reads it: the parent it names, unless the log
   * doesn't hold it, or it is a logical parent written after it or one the walk already passed: then the step line
   * before it that the walk hasn't passed (the bridge).
   */
  const parentOf = (x: number, walked: Set<number>): number => {
    const node = nodes[x]!;
    if (!node.parentUuid) return -1;
    const held = byUuid.get(node.parentUuid);
    if (
      held !== undefined &&
      !(node.logical && (nodes[held]!.latest > node.latest || walked.has(held)))
    )
      return held;
    let b = node.before;
    while (b !== -1 && walked.has(b)) b = nodes[b]!.before;
    return b;
  };

  // The steps and what builds them.
  let steps: Step[] = [];
  let byResponse = new Map<string, Step>();
  let actions = new Map<string, Action>();
  let ownerOf = new Map<Action, Step>();
  /** Each subagent started so far, by its agent id: the description it was started with, for a SendMessage to it. */
  let agentNames = new Map<string, string>();
  let creator = new Map<Step, number>();
  let touchers = new Map<Step, number[]>();
  let pending = new Map<string, Pending[]>();
  let requests = new Map<string, string>();
  let seen = new Set<string>();
  let version: string | undefined;
  let cwd: string | undefined;
  let branch: string | undefined;
  /** The lines that set version, cwd and branch. */
  let setters: number[] = [];
  let custom: string | undefined;
  let ai: string | undefined;
  let cost: number | undefined;
  let changedSteps = new Set<Step>();
  let removed = false;
  let replay: { upTo: number } | undefined;
  let replaying = false;

  const resetSteps = () => {
    steps = [];
    byResponse = new Map();
    actions = new Map();
    ownerOf = new Map();
    agentNames = new Map();
    creator = new Map();
    touchers = new Map();
    pending = new Map();
    requests = new Map();
    seen = new Set();
    version = cwd = branch = undefined;
    setters = [];
    custom = ai = cost = undefined;
    removed = true;
    for (const node of nodes) delete node.touched;
  };

  const touch = (s: Step, line: number) => {
    changedSteps.add(s);
    const node = nodes[line];
    if (!node) return;
    if (!node.touched?.includes(s)) (node.touched ??= []).push(s);
    const t = touchers.get(s);
    if (!t) touchers.set(s, [line]);
    else if (t[t.length - 1] !== line) t.push(line);
  };
  const lines = (s: Step, n: number) => {
    const x = ((s.extensions ??= {})[NAMESPACE] ??= {}) as {
      lines?: [number, number];
    };
    x.lines = x.lines
      ? [Math.min(x.lines[0], n), Math.max(x.lines[1], n)]
      : [n, n];
  };
  /** The steps the model was to answer: a prompt, a task's end, a channel's message, but no note or reminder. */
  const asks = new WeakSet<Step>();
  /** What channel blocks taught about later ones (claude-code-channels.ts): the board owner's name. */
  const channelMemo: ChannelMemo = {};
  const push = (s: Step, n: number, line: number) => {
    lines(s, n);
    s.step_id = steps.length + 1;
    steps.push(s);
    creator.set(s, line);
    touch(s, line);
    return s;
  };

  /** Whether a step line off the chain still belongs to a step on it. */
  const side = (node: Node): boolean => {
    if (node.type === "assistant")
      return !!node.message && (onChain.get(node.message) ?? 0) > 0;
    if (node.type === "user")
      return (
        !!node.answers &&
        node.answers.every(
          (c) => (onChain.get(callMessage.get(c) ?? "") ?? 0) > 0,
        )
      );
    if (node.type === "system")
      return (
        node.under !== undefined && chainPos.has(byUuid.get(node.under) ?? -1)
      );
    return false;
  };

  const needReplay = (n: number) => {
    if (!replay) replay = { upTo: n };
  };

  /**
   * Moves the tip to `line` (read at line number n): its chain becomes the path; lines that leave it stay if they're
   * side lines, else drop. The chain from position `cut` on is walked again (a line on it got its parent late).
   */
  const setTip = (line: number, n: number, cut = Infinity) => {
    const path: number[] = [];
    const walked = new Set<number>();
    let x = line;
    // A parent named before it was written can close a loop: the walk ends where it comes back.
    while (
      x !== -1 &&
      !((chainPos.get(x) ?? Infinity) < cut) &&
      !walked.has(x)
    ) {
      path.push(x);
      walked.add(x);
      x = parentOf(x, walked);
    }
    if (x !== -1 && walked.has(x)) x = -1;
    const fork = x === -1 ? -1 : chainPos.get(x)!;
    const left = chain.splice(fork + 1);
    for (const l of left) {
      chainPos.delete(l);
      const m = nodes[l]!.message;
      if (m) onChain.set(m, onChain.get(m)! - 1);
    }
    for (let i = path.length - 1; i >= 0; i--) {
      const l = path[i]!;
      const node = nodes[l]!;
      chainPos.set(l, chain.length);
      chain.push(l);
      if (node.message)
        onChain.set(node.message, (onChain.get(node.message) ?? 0) + 1);
      // A dropped line, or one whose dropped lines would be on again: what was dropped comes back only by a replay.
      if (
        node.dropped ||
        (node.message && droppedMessages.has(node.message)) ||
        droppedUnder.has(node.uuid)
      )
        needReplay(n);
    }
    if (!left.length) return;
    const anchor = fork === -1 ? -1 : chain[fork]!;
    const drop: number[] = [];
    let k = onList.length;
    while (k > 0 && onList[k - 1]! > anchor) {
      const l = onList[--k]!;
      const node = nodes[l]!;
      if (chainPos.has(l) || side(node)) continue;
      drop.push(l);
    }
    if (!drop.length) return;
    const dropping = new Set(drop);
    for (const l of drop) {
      const node = nodes[l]!;
      node.on = false;
      node.dropped = true;
      if (node.message) droppedMessages.add(node.message);
      for (const c of node.answers ?? []) {
        const m = callMessage.get(c);
        if (m) droppedMessages.add(m);
      }
      if (node.under) droppedUnder.add(node.under);
      seen.delete(node.uuid);
      if (setters.includes(l)) needReplay(n);
    }
    onList.splice(0, onList.length, ...onList.filter((l) => !dropping.has(l)));
    // A step goes with its lines only when every line that made or changed it goes.
    const gone = new Set<Step>();
    for (const l of drop) {
      for (const s of nodes[l]!.touched ?? []) {
        if (
          !dropping.has(creator.get(s)!) ||
          touchers.get(s)!.some((t) => !dropping.has(t))
        )
          needReplay(n);
        else gone.add(s);
      }
    }
    if (replay || !gone.size) return;
    steps = steps.filter((s) => !gone.has(s));
    steps.forEach((s, i) => {
      if (s.step_id !== i + 1) {
        s.step_id = i + 1;
        changedSteps.add(s);
      }
    });
    for (const s of gone) {
      changedSteps.delete(s);
      creator.delete(s);
      touchers.delete(s);
      for (const a of s.actions ?? []) {
        actions.delete(a.action_id);
        ownerOf.delete(a);
      }
    }
    for (const [id, s] of byResponse) if (gone.has(s)) byResponse.delete(id);
    for (const [name, list] of pending) {
      const kept = list.filter((p) => !gone.has(p.step));
      if (kept.length) pending.set(name, kept);
      else pending.delete(name);
    }
    removed = true;
  };

  /** The path's part of a line: its node, and the tip. Returns the node's index when the line is a step line to build. */
  const place = (o: Json, n: number): number | undefined => {
    const uuid = str(o.uuid);
    const isStep = isStepLine(o);
    if (!uuid) {
      // A step line without a uuid is on only as a side line, judged now.
      if (!isStep) return undefined;
      const answers = answersOf(o);
      const message = messageOf(o);
      const probe: Node = {
        uuid: "",
        logical: false,
        before: -1,
        latest: n,
        step: true,
        n,
        type: o.type,
        ...(message && { message }),
        ...(answers && { answers }),
        ...(str(o.parentUuid) &&
          o.type === "system" && { under: o.parentUuid }),
        on: false,
        dropped: false,
      };
      return side(probe) ? -1 : undefined;
    }
    const direct = str(o.parentUuid);
    const parentUuid = direct ?? str(o.logicalParentUuid);
    const logical = !direct && !!parentUuid;
    const known = byUuid.get(uuid);
    if (known !== undefined) {
      // A line written again (Claude Code writes the last lines before a compaction again under its summary) is one
      // event, built where it was first written, under the parent it names last. The path takes it in with the next
      // step line: walked again from it, and from the lines that name it as a logical parent.
      const node = nodes[known]!;
      if (parentUuid === undefined) delete node.parentUuid;
      else node.parentUuid = parentUuid;
      node.logical = logical;
      node.latest = n;
      dirty(known);
      for (const kid of logicalKids.get(uuid) ?? []) dirty(kid);
      return undefined;
    }
    const index = nodes.length;
    const message = messageOf(o);
    const answers = isStep ? answersOf(o) : undefined;
    nodes.push({
      uuid,
      ...(parentUuid && { parentUuid }),
      logical,
      before: lastStep,
      latest: n,
      step: isStep,
      n,
      type: o.type,
      ...(message && { message }),
      ...(answers && { answers }),
      ...(o.type === "system" && direct && { under: direct }),
      on: false,
      dropped: false,
    });
    byUuid.set(uuid, index);
    if (logical)
      logicalKids.set(parentUuid!, [
        ...(logicalKids.get(parentUuid!) ?? []),
        index,
      ]);
    // Lines that named this one as their parent before it was written follow it from now on.
    for (const w of waiting.get(uuid) ?? []) dirty(w);
    waiting.delete(uuid);
    if (direct && !byUuid.has(direct))
      waiting.set(direct, [...(waiting.get(direct) ?? []), index]);
    if (message && isObj(o.message) && Array.isArray(o.message.content))
      for (const c of o.message.content)
        if (isObj(c) && c.type === "tool_use" && str(c.id))
          callMessage.set(c.id, message);
    if (!isStep) return undefined;
    lastStep = index;
    nodes[index]!.on = true;
    onList.push(index);
    setTip(index, n, dirtyCut);
    dirtyCut = Infinity;
    return index;
  };

  /** Builds a line's part of the steps (the line is on). `line` is its node, -1 for one without a uuid. */
  const build = (raw: Json, n: number, line: number) => {
    const o = asUser(raw);
    const type = o.type;
    if (typeof o.uuid === "string") {
      if (seen.has(o.uuid)) return;
      seen.add(o.uuid);
    }
    if (version === undefined && str(o.version))
      ((version = o.version), setters.push(line));
    if (cwd === undefined && str(o.cwd)) ((cwd = o.cwd), setters.push(line));
    if (branch === undefined && str(o.gitBranch))
      ((branch = o.gitBranch), setters.push(line));
    const at = str(o.timestamp);

    if (isStop(raw)) {
      // It decides only what was unfinished: the last answer, or what was asked since.
      const above = steps.findLastIndex((s) => s.source === "agent");
      const last = steps[above];
      const isOver =
        !!last?.error || (!!last?.stop_reason && last.stop_reason !== "tools");
      if (last && !isOver) {
        last.stop_reason = "cancelled";
        touch(last, line);
      }
      const isLate = isOver && !steps.slice(above + 1).some((s) => asks.has(s));
      push(
        {
          step_id: 0,
          source: "system",
          ...(at && { start_time: at, end_time: at }),
          content: [{ type: "text", text: onlyBlock(raw)! }],
          ...(!isLate && { stop_reason: "cancelled" }),
        },
        n,
        line,
      );
      return;
    }

    if (type === "assistant" && isObj(o.message)) {
      const m = o.message;
      const id = str(m.id) ?? `line-${n}`;
      let step = byResponse.get(id);
      if (!step) {
        const started =
          (str(o.requestRef) ? requests.get(o.requestRef) : undefined) ?? at;
        step = {
          step_id: 0,
          source: "agent",
          ...(started && { start_time: started }),
          content: [],
        };
        if (str(m.model) && m.model !== "<synthetic>")
          step.model = { name: m.model, provider: "anthropic" };
        push(step, n, line);
        byResponse.set(id, step);
      }
      touch(step, line);
      lines(step, n);
      // The effort the model call ran at (Claude Code writes it on a message's lines, not on every one).
      if (step.model && str(o.effort)) step.model.reasoning_effort = o.effort;
      endAt(step, at);
      for (const c of Array.isArray(m.content) ? m.content : []) {
        if (!isObj(c)) continue;
        if (c.type === "text" && typeof c.text === "string")
          step.content!.push({ type: "text", text: c.text });
        else if (c.type === "thinking")
          step.content!.push({
            type: "reasoning",
            reasoning: {
              ...(typeof c.thinking === "string" && { text: c.thinking }),
              ...(str(c.signature) && { signature: c.signature }),
            },
          });
        else if (c.type === "redacted_thinking") {
          const data = str(c.data) ?? "";
          let plain: string | undefined;
          if (data.startsWith("openrouter.reasoning:")) {
            try {
              const bytes = Uint8Array.from(
                atob(data.slice("openrouter.reasoning:".length)),
                (ch) => ch.charCodeAt(0),
              );
              plain = str(
                (JSON.parse(new TextDecoder().decode(bytes)) as Json).text,
              );
            } catch {
              plain = undefined;
            }
          }
          step.content!.push({
            type: "reasoning",
            reasoning: plain ? { text: plain } : { signature: data },
          });
        } else if (
          (c.type === "tool_use" || c.type === "server_tool_use") &&
          str(c.id)
        ) {
          const input = isObj(c.input) ? c.input : {};
          const name = str(c.name) ?? "tool";
          const { canonical, executor } =
            c.type === "server_tool_use"
              ? { canonical: undefined, executor: "provider" as const }
              : canonicalOf(name, input, cwd);
          const action: Action = {
            action_id: c.id,
            type: "tool",
            ...(executor && { executor }),
            name,
            arguments: { ...input },
            ...(at && { start_time: at }),
            ...(canonical && { canonical }),
          };
          if (
            (name === "Bash" || name === "PowerShell") &&
            input.run_in_background === true
          )
            action.task_detached = true;
          // A message to a subagent names it as it was started, which a reader showing only recent steps can't look up.
          const to =
            name === "SendMessage"
              ? (str(input.to) ?? str(input.recipient))
              : undefined;
          const toName = to === undefined ? undefined : agentNames.get(to);
          if (toName)
            action.extensions = { [MESSAGE_NAMESPACE]: { to_name: toName } };
          actions.set(c.id, action);
          ownerOf.set(action, step);
          (step.actions ??= []).push(action);
          step.content!.push({ type: "action", action_id: c.id });
        } else if (c.type === "web_search_tool_result" && str(c.tool_use_id)) {
          const action = actions.get(c.tool_use_id);
          if (action) {
            action.output = [{ type: "data", data: { content: c.content } }];
            const owner = ownerOf.get(action);
            if (owner) touch(owner, line);
          }
        } else step.content!.push({ type: "data", data: { ...c } });
      }
      const usage = usageFrom(m.usage);
      if (usage) {
        const metrics: StepMetrics = {
          input_tokens: usage.input,
          output_tokens: usage.output,
          cache_read_tokens: usage.cacheRead,
          cache_write_tokens: usage.cacheWrite,
          response_id: id,
        };
        const thinking = isObj(m.usage.output_tokens_details)
          ? num(m.usage.output_tokens_details.thinking_tokens)
          : undefined;
        if (thinking !== undefined) metrics.reasoning_tokens = thinking;
        step.metrics = metrics;
      }
      if (step.start_time && step.end_time && step.metrics)
        step.metrics.duration_ms = Math.max(
          0,
          Date.parse(step.end_time) - Date.parse(step.start_time),
        );
      const stop = str(m.stop_reason);
      if (stop) step.stop_reason = STOP[stop] ?? stop;
      if (o.isApiErrorMessage === true)
        step.error = { code: "api_error", message: textOf(m.content) };
      return;
    }

    if (type === "user" && isObj(o.message)) {
      const content = o.message.content;
      const blocks = Array.isArray(content) ? content : [];
      const results = blocks.filter(
        (c: unknown) => isObj(c) && c.type === "tool_result",
      );
      for (const c of results) {
        const action = actions.get(c.tool_use_id);
        if (!action) continue;
        const owner = ownerOf.get(action);
        let parts = partsOf(c.content);
        const preview = textOf(c.content);
        let wait: string | undefined;
        if (preview.includes("<persisted-output>")) {
          const saved =
            (isObj(o.toolUseResult)
              ? str(o.toolUseResult.persistedOutputPath)
              : undefined) ?? /saved to: (.+)/.exec(preview)?.[1]?.trim();
          const last = saved?.split(/[/\\]/).pop();
          // A file of the session's own folder, by its name alone.
          const name = last === "." || last === ".." ? undefined : last;
          const full = name
            ? options.persisted?.(
                `${dir}/tool-results/${name}`,
                String(c.tool_use_id),
              )
            : undefined;
          if (full !== undefined) {
            parts = [{ type: "text", text: full }];
            ((action.extensions ??= {})[NAMESPACE] ??= {}).persisted_output =
              `tool-results/${name}`;
          } else if (name) wait = `${dir}/tool-results/${name}`;
        }
        const at0 = action.output?.length ?? 0;
        action.output = [...(action.output ?? []), ...parts];
        if (wait && owner) {
          const list = pending.get(wait) ?? [];
          list.push({ action, at: at0, count: parts.length, step: owner });
          pending.set(wait, list);
        }
        if (c.is_error === true) {
          action.errored = true;
          action.error = { message: preview.slice(0, 2000) };
        }
        if (at) action.end_time = at;
        const ended = results.length === 1 ? endedOf(o) : undefined;
        const answers = isObj(o.toolUseResult)
          ? textsIn(o.toolUseResult.answers)
          : undefined;
        if (ended || answers)
          Object.assign(((action.extensions ??= {})[NAMESPACE] ??= {}), {
            ...(ended && { ended }),
            ...(answers && { answers }),
          });
        const agentId = isObj(o.toolUseResult)
          ? str(o.toolUseResult.agentId)
          : undefined;
        if (agentId && action.canonical?.subagent)
          action.canonical.subagent.trajectory_id = agentId;
        const started =
          agentId &&
          (str(action.arguments?.description) ??
            action.canonical?.subagent?.agent_name);
        if (agentId && started) agentNames.set(agentId, started);
        if (owner) {
          endAt(owner, at);
          lines(owner, n);
          touch(owner, line);
        }
      }
      const rest =
        typeof content === "string"
          ? partsOf(content)
          : partsOf(
              blocks.filter(
                (c: unknown) => !(isObj(c) && c.type === "tool_result"),
              ),
            );
      if (!rest.length) return;
      const text = rest
        .filter((p) => p.type === "text")
        .map((p) => p.text)
        .join("\n");
      const prev = steps[steps.length - 1];
      if (o.isCompactSummary === true) {
        if (prev?.compaction && !prev.compaction.summary) {
          prev.compaction.summary = text;
          lines(prev, n);
          touch(prev, line);
        } else
          push(
            {
              step_id: 0,
              source: "system",
              ...(at && { start_time: at, end_time: at }),
              compaction: { boundary: "replace", summary: text },
            },
            n,
            line,
          );
        return;
      }
      // A channel's notifications (claude-code-channels.ts): a person's message as theirs, any other as a system row.
      const origin = o.queued?.origin ?? o.origin;
      const isChannel = isObj(origin) && origin.kind === "channel";
      const channels = channelSteps(text, channelMemo, isChannel);
      if (channels) {
        for (const c of channels)
          asks.add(
            push(
              {
                step_id: 0,
                ...(at && { start_time: at, end_time: at }),
                ...stepFields(c),
              },
              n,
              line,
            ),
          );
        return;
      }
      const sentId = o.isMeta === true ? undefined : sentIdOf(raw);
      const step = push(
        {
          step_id: 0,
          ...(sentId && { event_ids: [sentId] }),
          source:
            o.isMeta === true || o.promptSource === "system"
              ? "system"
              : "user",
          ...(at && { start_time: at, end_time: at }),
          content: rest as ContentPart[],
          ...(o.queued !== undefined && {
            extensions: { [NAMESPACE]: { queued: o.queued } },
          }),
        },
        n,
        line,
      );
      if (step.source === "user" || !isOnlyReminders(text)) asks.add(step);
      return;
    }

    if (type === "system") {
      const subtype = str(o.subtype);
      const text = str(o.content);
      if (subtype === "compact_boundary") {
        const meta = isObj(o.compactMetadata) ? o.compactMetadata : {};
        const trigger = str(meta.trigger);
        push(
          {
            step_id: 0,
            source: "system",
            ...(at && { start_time: at, end_time: at }),
            compaction: {
              trigger: trigger === "auto" ? "limit" : (trigger ?? "limit"),
              boundary: "replace",
              ...(num(meta.preTokens) !== undefined && {
                tokens_before: meta.preTokens,
              }),
              ...(num(meta.postTokens) !== undefined && {
                tokens_after: meta.postTokens,
              }),
            },
          },
          n,
          line,
        );
      } else if (subtype === "api_error") {
        push(
          {
            step_id: 0,
            source: "system",
            ...(at && { start_time: at, end_time: at }),
            error: { code: "api_error", ...(text && { message: text }) },
          },
          n,
          line,
        );
      } else if (
        text &&
        (subtype === "local_command" ||
          subtype === "informational" ||
          subtype === "away_summary" ||
          subtype === "model_refusal_fallback")
      ) {
        push(
          {
            step_id: 0,
            source: "system",
            ...(at && { start_time: at, end_time: at }),
            content: [{ type: "text", text }],
          },
          n,
          line,
        );
      }
    }
  };

  /** The lines that aren't steps but say something of the trajectory: when a model call started, titles, cost. */
  const note = (o: Json) => {
    if (o.type === "api-request") {
      if (str(o.id) && str(o.timestamp)) requests.set(o.id, o.timestamp);
    } else if (o.type === "custom-title") custom = str(o.customTitle) ?? custom;
    else if (o.type === "ai-title") ai = str(o.aiTitle) ?? ai;
    else if (o.type === "cost-state") cost = num(o.totalCostUSD) ?? cost;
  };

  const fold: ClaudeCodeFold = {
    line(text, n) {
      if (replay) throw new Error("claudeCodeFold: replay the lines first");
      const o = parseObj(text);
      if (!o) return;
      note(o);
      const line = place(o, n);
      if (line === undefined || replay) return;
      build(o, n, line);
    },
    get replay() {
      return replay && !replaying ? { upTo: replay.upTo } : undefined;
    },
    replayLine(text, n) {
      if (!replay) throw new Error("claudeCodeFold: no replay asked for");
      if (!replaying) {
        replaying = true;
        // On again, from the path as it is now: the lines on the chain and the side lines, as a whole-log pass has it.
        onList.length = 0;
        nodes.forEach((node, i) => {
          if (!node.step) return;
          node.on = chainPos.has(i) || side(node);
          node.dropped = !node.on;
          if (node.on) onList.push(i);
        });
        droppedMessages.clear();
        droppedUnder.clear();
        for (const node of nodes)
          if (node.dropped) {
            if (node.message) droppedMessages.add(node.message);
            for (const c of node.answers ?? []) {
              const m = callMessage.get(c);
              if (m) droppedMessages.add(m);
            }
            if (node.under) droppedUnder.add(node.under);
          }
        resetSteps();
      }
      const o = parseObj(text);
      if (o) {
        note(o);
        const uuid = str(o.uuid);
        const index = uuid ? byUuid.get(uuid) : undefined;
        if (isStepLine(o)) {
          if (index !== undefined && nodes[index]!.n === n && nodes[index]!.on)
            build(o, n, index);
          else if (index === undefined && !uuid) {
            const answers = answersOf(o);
            const message = messageOf(o);
            const probe: Node = {
              uuid: "",
              logical: false,
              before: -1,
              latest: n,
              step: true,
              n,
              type: o.type,
              ...(message && { message }),
              ...(answers && { answers }),
              on: false,
              dropped: false,
            };
            if (side(probe)) build(o, n, -1);
          }
        }
      }
      if (n >= replay.upTo) {
        replay = undefined;
        replaying = false;
      }
    },
    toolResult(name, text) {
      const list = pending.get(name);
      if (!list) return;
      pending.delete(name);
      for (const p of list) {
        p.action.output!.splice(p.at, p.count, { type: "text", text });
        ((p.action.extensions ??= {})[NAMESPACE] ??= {}).persisted_output =
          `tool-results/${name.split("/").pop()}`;
        // Its keys in the order a whole read writes them, where the output was there from the start.
        const keyed = p.action as unknown as Record<string, unknown>;
        for (const k of ["output", "errored", "error", "end_time"]) {
          if (!(k in keyed)) continue;
          const v = keyed[k];
          delete keyed[k];
          keyed[k] = v;
        }
        changedSteps.add(p.step);
      }
    },
    get steps() {
      return steps;
    },
    takeChanges() {
      const out = { changed: changedSteps, removed };
      changedSteps = new Set();
      removed = false;
      return out;
    },
    trajectory() {
      const models: Record<string, number> = {};
      for (const s of steps)
        if (s.model?.name)
          models[s.model.name] =
            (models[s.model.name] ?? 0) + (s.metrics?.output_tokens ?? 0);
      const top =
        Object.entries(models).sort((a, b) => b[1] - a[1])[0]?.[0] ??
        (sub?.meta && str(sub.meta.model));
      const efforts: Record<string, number> = {};
      for (const s of steps)
        if (s.model && s.model.name === top && s.model.reasoning_effort)
          efforts[s.model.reasoning_effort] =
            (efforts[s.model.reasoning_effort] ?? 0) + 1;
      const effort = Object.entries(efforts).sort(
        (a, b) => b[1] - a[1],
      )[0]?.[0];
      const title = custom ?? ai;
      const t: TrajectoryWithSteps = {
        type: "trajectory",
        session_id: session,
        trajectory_id: sub ? sub.id : session,
        trajectory: {
          ...(sub && {
            parent_trajectory_id: sub.parent,
            parent_reason: "subagent",
            ...(sub.meta &&
              str(sub.meta.toolUseId) && {
                parent_action_id: sub.meta.toolUseId,
              }),
          }),
          ...((title ?? (sub?.meta && str(sub.meta.description))) && {
            title: title ?? sub!.meta!.description,
          }),
          agent: {
            name: "claude-code",
            ...(version && { version }),
            ...(sub?.meta &&
              str(sub.meta.agentType) && { role: sub.meta.agentType }),
            ...(top && {
              model: {
                name: top,
                provider: "anthropic",
                ...(effort && { reasoning_effort: effort }),
              },
            }),
          },
          ...(cwd && {
            environments: [
              { cwd, ...(branch && { vcs: { system: "git", branch } }) },
            ],
          }),
          extensions: { [NAMESPACE]: { raw: path } },
        },
        steps: [...steps],
      };
      const reported: FinalMetrics | undefined =
        cost !== undefined && !sub
          ? { total_cost_usd: cost, cost_source: "reported" }
          : undefined;
      return finish(t, reported);
    },
    get title() {
      return custom ?? ai;
    },
    get cost() {
      return cost;
    },
  };
  return fold;
}

export function messageOf(o: Json): string | undefined {
  return o.type === "assistant" && isObj(o.message)
    ? str(o.message.id)
    : undefined;
}

export function answersOf(o: Json): string[] | undefined {
  if (
    o.type !== "user" ||
    !isObj(o.message) ||
    !Array.isArray(o.message.content) ||
    !o.message.content.length
  )
    return undefined;
  const calls: string[] = [];
  for (const c of o.message.content) {
    if (!isObj(c) || c.type !== "tool_result" || !str(c.tool_use_id))
      return undefined;
    calls.push(c.tool_use_id);
  }
  return calls;
}
