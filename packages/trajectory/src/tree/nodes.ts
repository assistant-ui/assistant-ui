import type { Element, Root } from "hast";
import type { Data, Node, Parent } from "unist";
import type { Message, MessagePart } from "../convert/message.ts";
import type { SafeCode, SafeHast } from "../safe-hast.ts";

/**
 * The trajectory tree: a run as a transcript draws it, a small unist tree of
 * its own. Five node types hold what the run did and how its parts relate
 * (trajectory, subagent, step, call, result); everything people read inside
 * them (prose, thinking, code, diffs, output) is hast.
 *
 * Code is a hast `code` element with a `language-xx` class and its colors in
 * `data.tokens`: numbers read three at a time as `[gap, length, class]`,
 * where `gap` counts UTF-16 code units of the element's text since the
 * previous token ended, and `class` indexes TOKEN_CLASSES. Text no token
 * covers is plain. A tool that doesn't know `data.tokens` sees plain code.
 */

/** Bumped whenever toTree's output changes: a cache of converted steps keys on it. */
export const TREE_VERSION = 11;

/**
 * The classes code is colored by, at their index in `data.tokens` (0 is
 * plain): each with its colors in github-light and github-dark-dimmed, and
 * Shiki's font style bits there, which tell classes apart. A page recolors a
 * class with `--aui-tok-<name>`.
 */
export const TOKEN_CLASSES: readonly (readonly [
  name: string,
  light: string,
  dark: string,
  fontStyle: number,
])[] = [
  ["plain", "#24292E", "#ADBAC7", 0],
  ["comment", "#6A737D", "#768390", 0],
  ["keyword", "#D73A49", "#F47067", 0],
  ["operator", "#24292E", "#F47067", 0],
  ["string", "#032F62", "#96D0FF", 0],
  ["regexp", "#22863A", "#8DDB8C", 2],
  ["number", "#005CC5", "#F47067", 0],
  ["constant", "#005CC5", "#6CB6FF", 0],
  ["function", "#6F42C1", "#DCBDFB", 0],
  ["type", "#6F42C1", "#F69D50", 0],
  ["variable", "#E36209", "#F69D50", 0],
  ["parameter", "#24292E", "#F69D50", 0],
  ["property", "#005CC5", "#8DDB8C", 0],
  ["tag", "#22863A", "#8DDB8C", 0],
  ["attribute", "#6F42C1", "#6CB6FF", 0],
  ["inserted", "#22863A", "#8DDB8C", 0],
  ["deleted", "#B31D28", "#FF938A", 0],
  ["heading", "#005CC5", "#6CB6FF", 2],
  ["strong", "#24292E", "#ADBAC7", 2],
  ["emphasis", "#24292E", "#ADBAC7", 1],
  ["link", "#24292E", "#ADBAC7", 4],
  ["invalid", "#B31D28", "#FF938A", 1],
];

/** An inline diff longer than this many lines shows only its first DIFF_PREVIEW_LINES until opened. */
export const DIFF_COLLAPSE_AT = 16;
export const DIFF_PREVIEW_LINES = 8;

declare module "hast" {
  interface ElementData {
    /** A code element's colors: `[gap, length, class]` triples over its text (nodes.ts). */
    tokens?: number[];
  }
}

/** A code element: `<code class="language-xx">`, its colors in `data.tokens`. */
export type Code = SafeCode;

/**
 * Prose: markdown as hast, with its text's line count and length, which decide where it folds. `written`: it wasn't read
 * as markdown, so its line breaks are real ones.
 */
export interface Prose extends SafeHast {
  data: Data & { lines: number; chars: number; written?: true };
}

/** Text as written (a system message, a reminder): hast holding one text node. */
export interface Plain extends SafeHast {
  data?: Data;
}

/** A run: its own steps, and the subagents its calls started, each after the step that started it. */
export interface TrajectoryNode extends Parent {
  type: "trajectory";
  id: string;
  model?: Model;
  status?: string;
  /** What the whole document cost; the root trajectory only. */
  totals?: Totals;
  children: (StepNode | SubagentNode)[];
}

/** A subagent's run, started by a call (`call`, its id) of the trajectory or subagent that holds it. */
export interface SubagentNode extends Parent {
  type: "subagent";
  id: string;
  call: string;
  model?: Model;
  status?: string;
  children: (StepNode | SubagentNode)[];
}

export interface Model {
  /** As people say it: `Opus 5.5`. */
  name: string;
  claude: boolean;
  effort?: string;
}

export interface Totals {
  durationMs?: number;
  steps?: number;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
}

/** A step of a run: what one source said or did. */
export interface StepNode extends Parent {
  type: "step";
  /** Its step_id, else `#<index>`. */
  id: string;
  source: string;
  stepId?: number;
  /** When it started and ended (ms since the epoch), where the trace says. */
  start?: number;
  end?: number;
  /** The model's tokens for it, where the trace says. */
  tokens?: { input?: number; output?: number };
  /** The skill call that draws this step instead: its instructions. */
  hiddenBy?: string;
  children: (Part | CallNode)[];
}

/** Something a step says, as hast; `data.part` says what it is. `bytes`: how large its whole text was, where some of it is left out here. */
export type Part = { data: { bytes?: number } } & (
  | (Prose & { data: { part: "prompt" | "text" | "thought" } })
  | (Prose & { data: { part: "message"; via: Via } })
  /** `failed`: it says what went wrong. */
  | (Plain & { data: { part: "system"; tag?: string; failed?: true } })
  | (Plain & { data: { part: "reminder" } })
  | (Prose & { data: NoticePart })
);

export interface Via {
  /** Who sent it and where: `Simon · LIFE-12`. */
  label: string;
  /** What carried it: `board`, or anything else for a tray. */
  channel?: string;
}

/** A message with its parts as nodes. A `notice` part names the call it is about: `toolUseId` is that call's `id`. */
export interface MessageTree extends Omit<Message, "children"> {
  children: MessageNode[];
}

export type MessageNode =
  | Part
  | CallNode
  | Extract<MessagePart, { type: "media" | "error" }>
  | { type: "compaction"; summary?: Prose; bytes?: number };

/** A subagent's notification of where it stands, the prose its result. */
export interface Notice {
  at?: number;
  status?: string;
  summary?: string;
  /** Its usage: how long it ran, its tokens and tool uses. */
  ms?: number;
  tokens?: number;
  toolUses?: number;
  /** Its usage as written, when it names none of those. */
  usage?: string;
  result?: Prose;
}

export interface NoticePart extends Data {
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
  /** Its call is in the trace: the calls that hold it, outermost first. */
  linked?: string[];
}

export type ToolKind =
  | "shell"
  | "read"
  | "write"
  | "edit"
  | "glob"
  | "grep"
  | "list"
  | "fetch"
  | "search"
  | "todo"
  | "task"
  | "agents"
  | "mcp"
  | "stdin"
  | "timer"
  | "background"
  | "ask"
  | "skill"
  | "other";

/** running: only a message on its own says it (message.ts); a whole document can't tell it from unknown. */
export type CallStatus = "running" | "done" | "failed" | "unknown";

/** A tool call: its row, and what came back (its result). */
export interface CallNode extends Parent {
  type: "call";
  id: string;
  tool: string;
  kind: ToolKind;
  status: CallStatus;
  start?: number;
  end?: number;
  /** The row dims until hovered. */
  read?: true;
  /** Its error's first line. */
  error?: string;
  /** It is drawn with a generic view: an unknown tool, or an output shown as raw JSON. */
  fallback?: { tool?: true; output?: true };
  label: Label;
  shell?: Shell;
  diff?: Diff;
  todos?: { status: string; text: string }[];
  /** A message it sent another agent. */
  message?: Prose;
  task?: Task;
  /** How large its whole input was, where some of it is left out here. */
  inputBytes?: number;
  /** For a call that started a subagent. `thread`: its own conversation. */
  subagent?: { name?: string; thread?: string };
  /** Folded on from later steps: a subagent's notifications, in the order they came. */
  notices?: Notice[];
  /** Folded on from the step after it: a skill's instructions. */
  instructions?: Prose;
  /** Folded on from its subagent's steps: while it runs, the last thing it said. */
  progress?: Prose;
  children: [ResultNode];
}

/** A label's facts after its subject: text, a path drawn short, or a change's lines added and deleted. */
export type Meta =
  | string
  | { path: string }
  | { added: number; deleted: number };

export interface Label {
  verb: string;
  subject?: string;
  mono?: true;
  /** The subject is one path, spaces and all. */
  whole?: true;
  meta?: Meta[];
}

/** A line as drawn: where its text starts and how far its wrapped rows hang, in columns, and its indent guides. */
export type Line = [
  start: number,
  hang: number,
  guides: [column: number, wraps?: 1][],
];

/** A shell command, as cmdfold folds it: its pieces, and what each of its statements did. */
export interface Shell {
  /** The command as it ran, for a copy of all of it. */
  command: string;
  description?: string;
  role: "read" | "edit" | "neutral";
  /** A per-command record's statements; the result has a terminal for each. */
  statements?: Statement[];
  /** Lines that dim, with the statement they belong to. */
  quiet: [line: number, statement: number][];
  /** Lines that never ran. */
  skipped: number[];
  pieces: Piece[];
}

export interface Statement {
  line: number;
  start: number;
  endLine: number;
  end: number;
  state: "done" | "failed" | "unknown" | "skipped";
  /** It ran with no exit status recorded. */
  noExit?: true;
}

/**
 * A piece of a folded command: bash, or a heredoc's or inline script's body
 * in its own language. `code` holds its text; a script inline in bash is a
 * code element of its own inside it.
 */
export interface Piece {
  code: Code;
  /** Its first line in the folded command, and how many it has. */
  from: number;
  count: number;
  /** A heredoc's or inline script's block, and how far in it sits. */
  block?: { at: number; body: boolean };
  /** A heredoc overwrite drawn as a diff: each line's kind, ` `, `+` or `-`. */
  kinds?: string;
  lines: Line[];
  /**
   * What draws muted, as `[gap, length]` pairs: what only connects
   * (plumbing, a heredoc's delimiters, the quotes around inline code).
   * `highlight` widens it to whole tokens, each token that is nothing else.
   */
  muted?: number[];
}

/** An edit's or a written file's change, in hunks. */
export interface Diff {
  hunks: Hunk[];
}

export interface Hunk {
  /** Its lines' text, in the file's language. */
  code: Code;
  /** Each line's kind: ` `, `+` or `-`. */
  kinds: string;
  lines: Line[];
  /** Its lines when a long diff's preview cuts it, as those lines alone draw them. */
  preview?: Line[];
}

/** A subagent call's facts, which with its notifications say where it stands. */
export interface Task {
  background: boolean;
  output: boolean;
  title?: string;
  brief?: Prose;
  /** What it came back with, when it ran in the foreground. */
  result?: Prose;
  /** Its output or error, when it failed. */
  failure?: string;
}

/** What came back from a call, as its popover shows it. */
export type ResultNode = Node & {
  type: "result";
  /** How large the whole output was, where some of it is left out here. */
  bytes?: number;
} & (
    | { kind: "terminal"; terminals: Terminal[] }
    | {
        kind: "message";
        to?: string;
        broadcast: boolean;
        summary?: string;
        message?: Prose | Code;
        delivery: { text: string; failed: boolean };
        args: Code;
        output: string;
      }
    | {
        kind: "toolSearch";
        query?: string;
        loaded?: string[];
        said: string;
        error?: string;
      }
    | {
        kind: "skill";
        name: string;
        description?: string;
        args?: string;
        failure?: string;
        output: string;
      }
    | { kind: "task" }
    | {
        kind: "output";
        input?: Input;
        output?: Code;
        /** The output is an agent tool's message, drawn as text. */
        agents?: true;
        error?: string;
      }
  );

export type Input =
  | { change: Code }
  | { content: Code }
  | { prompt: Prose; description?: string }
  | { fields: [string, string][] }
  | { json: Code };

/** A shell command's run, or one of its statements'. */
export interface Terminal {
  /** The command as it folds, in bash; none when it is its call's pieces' text. */
  command?: Code;
  /** A recorded statement's text as it ran, for a copy of all of it. */
  text?: string;
  stdout?: Code;
  stderr?: Code;
  exit?: number;
  truncated?: true;
  discarded?: { stdout?: string; stderr?: string; truncated?: true };
  redirects?: Redirect[];
  pipedTo?: string;
}

export interface Redirect {
  path: string;
  mode: "write" | "append";
  fd: "stdout" | "stderr";
  bytes?: number;
}

/** Where a subagent stands, and for how long. */
export interface TaskState {
  /** background: it was launched in the background and no notification of it is known, so nothing says whether it still runs. */
  state: "running" | "background" | "done" | "failed";
  /** A failure's own word (`killed`), when a notification gives one. */
  word?: string;
  /** How long it ran, once it ended, where the trace says. */
  ms?: number;
  /** When it started (ms since the epoch), where the trace says. */
  since?: number;
}

const DONE_WORDS = new Set(["completed", "done", "success"]);

/**
 * A notification from a subagent that stopped without finishing: it waits on
 * background work of its own (Claude Code says so in the summary, the status
 * still "completed"), and notifies again when it ends.
 */
const isInterim = (notice: Notice) =>
  /\b(?:is waiting on|is still running)\b/i.test(notice.summary ?? "");

/** Where a subagent call stands: running until its output says it ended; in the background, once it is launched, until a notification does. */
export function taskState(
  call: Pick<CallNode, "start" | "end" | "status" | "notices"> & { task: Task },
): TaskState {
  const { start: since, end, task } = call;
  const notice = call.notices?.at(-1);
  const at = since === undefined ? {} : { since };
  const ended = (end: number | undefined) =>
    since !== undefined && end !== undefined && end >= since
      ? { ms: end - since }
      : {};
  if (call.status === "failed")
    return { state: "failed", ...at, ...ended(end) };
  if (!notice || isInterim(notice)) {
    if (!notice && task.background && call.status === "done")
      return { state: "background", ...at };
    if (notice || task.background || !task.output)
      return { state: "running", ...at };
    return { state: "done", ...at, ...ended(end) };
  }
  const status = notice.status?.toLowerCase();
  const time = notice.ms !== undefined ? { ms: notice.ms } : ended(notice.at);
  return status === undefined || DONE_WORDS.has(status)
    ? { state: "done", ...at, ...time }
    : { state: "failed", word: notice.status!, ...at, ...time };
}

/** The `[gap, length, …]` runs of `tokens` (read `stride` at a time) as absolute `[start, end, class]`. */
export function tokenRuns(
  tokens: readonly number[] | undefined,
  stride = 3,
): [number, number, number][] {
  const out: [number, number, number][] = [];
  if (!tokens) return out;
  let at = 0;
  for (let i = 0; i + stride - 1 < tokens.length; i += stride) {
    const start = at + tokens[i]!;
    at = start + tokens[i + 1]!;
    out.push([start, at, stride === 3 ? tokens[i + 2]! : 0]);
  }
  return out;
}

/** An element's text: its text nodes' values, in order. */
export function textOf(node: Element | Root): string {
  let out = "";
  for (const child of node.children) {
    if (child.type === "text") out += child.value;
    else if (child.type === "element") out += textOf(child);
  }
  return out;
}
