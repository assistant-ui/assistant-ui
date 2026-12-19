/**
 * atast, the ATIF syntax tree: an ATIF document as the transcript draws it, a
 * unist tree like mdast and hast. `fromAtif` (from-atif.ts) makes it from an
 * ATIF document, where the document is (a server, or the browser lazily), and
 * `AtastTranscript` (atast-transcript.tsx) draws it with no parser, highlighter
 * or shell folding of its own. Every decision that needs one is made here:
 * what each row says, how a command folds and which parts of it act, what a
 * diff shows, and the colors of code as token classes.
 *
 * Markdown sits inside a `markdown` node as an mdast `root`; a fenced block is
 * mdast's `code`, which is also atast's `code`. Code carries its text and
 * `data.spans`: numbers read three at a time as `[gap, length, class]`, where
 * `gap` counts UTF-16 code units since the previous span ended, `class` is an
 * index into TOKEN_CLASSES, and `class | MUTED` draws the span muted. Text no
 * span covers is plain.
 *
 * What a later step says about an earlier call (a task's notifications, a
 * skill's instructions, a running task's latest words) is the call's
 * `binding`: a server converts the call's step again when it changes
 * (bindingKeyOf in from-atif.ts says when).
 */

/** Bumped whenever fromAtif's output changes: a cache of converted steps keys on it. */
export const ATAST_VERSION = 1;

/** The token classes code is colored by, at their index in spans (0 is plain). */
export const TOKEN_CLASSES = [
  "plain",
  "comment",
  "keyword",
  "operator",
  "string",
  "regexp",
  "number",
  "constant",
  "function",
  "type",
  "variable",
  "parameter",
  "property",
  "tag",
  "attribute",
  "inserted",
  "deleted",
  "heading",
  "strong",
  "emphasis",
  "link",
  "invalid",
] as const;

export type TokenClass = (typeof TOKEN_CLASSES)[number];

/**
 * Each class's colors in github-light and github-dark-dimmed, the themes the
 * transcript has always drawn code in, and Shiki's font style bits there (1
 * italic, 2 bold, 4 underline), which tell classes apart; the transcript
 * draws colors only, as it always has. A page draws its own by setting
 * `--aui-tok-<class>` to a color.
 */
export const TOKEN_STYLES: readonly (readonly [
  light: string,
  dark: string,
  fontStyle: number,
])[] = [
  ["#24292E", "#ADBAC7", 0],
  ["#6A737D", "#768390", 0],
  ["#D73A49", "#F47067", 0],
  ["#24292E", "#F47067", 0],
  ["#032F62", "#96D0FF", 0],
  ["#22863A", "#8DDB8C", 2],
  ["#005CC5", "#F47067", 0],
  ["#005CC5", "#6CB6FF", 0],
  ["#6F42C1", "#DCBDFB", 0],
  ["#6F42C1", "#F69D50", 0],
  ["#E36209", "#F69D50", 0],
  ["#24292E", "#F69D50", 0],
  ["#005CC5", "#8DDB8C", 0],
  ["#22863A", "#8DDB8C", 0],
  ["#6F42C1", "#6CB6FF", 0],
  ["#22863A", "#8DDB8C", 0],
  ["#B31D28", "#FF938A", 0],
  ["#005CC5", "#6CB6FF", 2],
  ["#24292E", "#ADBAC7", 2],
  ["#24292E", "#ADBAC7", 1],
  ["#24292E", "#ADBAC7", 4],
  ["#B31D28", "#FF938A", 1],
];

/** A diff under a row longer than this many lines shows only its first INLINE_DIFF_PREVIEW_LINES until opened. */
export const INLINE_DIFF_COLLAPSE_AT = 16;
export const INLINE_DIFF_PREVIEW_LINES = 8;

/** A span's class with this bit set draws muted: plumbing, a heredoc's delimiters, the quotes around inline code. */
export const MUTED = 32;

/** The data every node may carry, and where in the ATIF document it came from. */
export interface AtastPosition {
  trajectory?: string;
  step: number;
  action?: string;
}

interface Node<T extends string> {
  type: T;
  position?: AtastPosition;
}

/** An mdast tree's node, as from-atif makes it: no positions, references resolved, raw HTML left out. */
export interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
  [key: string]: unknown;
}

export interface AtastRoot extends Node<"root"> {
  data: { version: number };
  /** The run's own trajectory first, then its subagents', which calls open by id. */
  children: AtastTrajectory[];
}

/** What a later step says of a call. */
export interface AtastBinding {
  /** A task's notifications, in the order they came. */
  notices?: AtastNotice[];
  /** A skill's instructions, from the step after its call. */
  instructions?: AtastMarkdown;
  /** A running task's latest words, from its own steps. */
  progress?: AtastMarkdown;
}

export interface AtastTrajectory extends Node<"trajectory"> {
  data: {
    id: string;
    model?: { name: string; claude: boolean; effort?: string };
    status?: string;
    /** The run's totals as they read: "Worked for 3m", "12 steps". */
    totals: string[];
  };
  children: AtastStep[];
}

export interface AtastStep extends Node<"step"> {
  data: {
    /** The step's key: its step_id, else `#<index>`. */
    key: string;
    source: string;
    stepId?: number;
    /** The call that draws this step instead (a skill's instructions). */
    hiddenBy?: string;
  };
  children: AtastStepChild[];
}

export type AtastStepChild =
  | AtastPrompt
  | AtastMessage
  | AtastSystemText
  | AtastReminder
  | AtastTaskNotice
  | AtastText
  | AtastThought
  | AtastCall;

export interface AtastMarkdown extends Node<"markdown"> {
  /** Its text's line count and length, which decide whether it folds at a given number of lines. */
  data: { lines: number; chars: number };
  children: [MdastNode];
}

export interface AtastPrompt extends Node<"prompt"> {
  children: [AtastMarkdown];
}

export interface AtastMessage extends Node<"message"> {
  data: { via: { label: string; channel?: string } };
  children: [AtastMarkdown];
}

export interface AtastSystemText extends Node<"systemText"> {
  value: string;
  /** The raw markup tag it starts with: drawn with the generic view. */
  data: { tag?: string };
}

export interface AtastReminder extends Node<"reminder"> {
  value: string;
}

export interface AtastNotice {
  at?: number;
  status?: string;
  summary?: string;
  /** Its duration_ms, from its usage. */
  ms?: number;
  /** Its usage in a few words. */
  usage?: string;
  result?: AtastMarkdown;
}

export interface AtastTaskNotice extends Node<"taskNotice"> {
  data: AtastNotice & {
    toolUseId?: string;
    failed: boolean;
    /** The call it points back at is in the trace: the calls that hold it, outermost first. */
    linked?: string[];
  };
}

export interface AtastText extends Node<"text"> {
  children: [AtastMarkdown];
}

export interface AtastThought extends Node<"thought"> {
  value: string;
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

export type CallState = "done" | "failed" | "unknown";

/** A subagent call's facts, which with its notifications say where it stands. */
export interface AtastTask {
  since?: number;
  end?: number;
  background: boolean;
  output: boolean;
  failed: boolean;
  title?: string;
  brief?: AtastMarkdown;
  /** What it came back with, when it ran in the foreground. */
  result?: AtastMarkdown;
  /** Its output or error, when it failed. */
  failure?: string;
}

export interface AtastCall extends Node<"call"> {
  kind: ToolKind;
  name: string;
  data: {
    id: string;
    status: CallState;
    failed: boolean;
    /** The row dims until hovered. */
    read: boolean;
    error?: string;
    /** It is drawn with a generic view: an unknown tool, or an output shown as raw JSON. */
    fallback?: { tool?: true; output?: true };
    /** The subagents' trajectories it started, drawn nested under it. */
    trajectories?: string[];
    task?: AtastTask;
    /** What later steps say of it. */
    binding?: AtastBinding;
  };
  children: [AtastLabel, ...AtastCallBody[], AtastResponse];
}

export type AtastCallBody = AtastShell | AtastDiff | AtastTodos | AtastMarkdown;

/** A label's facts after its subject: text, a path drawn short, or a change's lines added and deleted. */
export type AtastMeta =
  | string
  | { path: string }
  | { added: number; deleted: number };

export interface AtastLabel extends Node<"label"> {
  verb: string;
  data: {
    subject?: string;
    mono?: true;
    /** The subject is one path, spaces and all. */
    whole?: true;
    meta?: AtastMeta[];
  };
}

/** A line of a piece or hunk as drawn: where its text starts and how far its wrapped rows hang, both in columns, and its indent guides. */
export type AtastLine = [
  start: number,
  hang: number,
  guides: [column: number, wraps?: 1][],
];

export interface AtastStatement {
  line: number;
  start: number;
  endLine: number;
  end: number;
  state: "done" | "failed" | "unknown" | "skipped";
  /** It ran with no exit status recorded. */
  noExit?: true;
}

export interface AtastShell extends Node<"shell"> {
  value: string;
  data: {
    description?: string;
    role: "read" | "edit" | "neutral";
    /** A per-command record's statements; their terminals follow the whole one in the response. */
    statements?: AtastStatement[];
    /** Lines that dim, with the statement they belong to. */
    quiet: [line: number, statement: number][];
    /** Lines that never ran. */
    skipped: number[];
  };
  children: AtastPiece[];
}

export interface AtastPiece extends Node<"piece"> {
  lang: string;
  /** The text as drawn: a diff's lines, when it is a heredoc overwrite. */
  value: string;
  data: {
    from: number;
    /** Its lines in the folded command. */
    count: number;
    /** A heredoc's or inline script's block, and how far in it sits. */
    block?: { at: number; body: boolean };
    /** A heredoc overwrite: each line's kind, ` `, `+` or `-`. */
    kinds?: string;
    lines: AtastLine[];
    spans?: number[];
  };
}

export interface AtastHunk extends Node<"hunk"> {
  value: string;
  data: {
    kinds: string;
    lines: AtastLine[];
    /** Its lines when a long diff's preview cuts it, as those lines alone draw them. */
    preview?: AtastLine[];
    spans?: number[];
  };
}

export interface AtastDiff extends Node<"diff"> {
  lang: string;
  children: AtastHunk[];
}

export interface AtastTodos extends Node<"todos"> {
  children: { type: "todo"; status: string; value: string }[];
}

/** A code block: mdast's `code`, its text trimmed as drawn. */
export interface AtastCode extends Node<"code"> {
  lang: string;
  value: string;
  data?: { spans?: number[] };
}

export interface AtastRedirect {
  path: string;
  mode: "write" | "append";
  fd: "stdout" | "stderr";
  bytes?: number;
}

export interface AtastTerminal extends Node<"terminal"> {
  /** The command as it folds; empty once highlighted when it is its call's shell pieces' text (`shell`). */
  value: string;
  data: {
    shell?: true;
    /** A recorded command's text as it ran, for a copy of all of it (the call's own command otherwise). */
    text?: string;
    stdout?: string;
    stderr?: string;
    exit?: number;
    truncated: boolean;
    discarded?: { stdout?: string; stderr?: string; truncated?: true };
    redirects?: AtastRedirect[];
    pipedTo?: string;
    spans?: number[];
  };
}

export type AtastInput =
  | { change: AtastCode }
  | { content: AtastCode }
  | { prompt: AtastMarkdown; description?: string }
  | { fields: [string, string][] }
  | { json: AtastCode };

export type AtastResponseView =
  | { kind: "terminal"; terminals: AtastTerminal[] }
  | {
      kind: "message";
      to?: string;
      broadcast: boolean;
      summary?: string;
      message?: AtastMarkdown | AtastCode;
      delivery: { text: string; failed: boolean };
      args: AtastCode;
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
      kind: "generic";
      input?: AtastInput;
      output: string;
      agents?: true;
      error?: string;
    };

/** What came back, drawn in the popover a click on the call opens. */
export interface AtastResponse extends Node<"response"> {
  data: { view: AtastResponseView };
}

/** The `[gap, length, class]` spans of `spans` as absolute `[start, end, class]` runs. */
export function spanRuns(
  spans: readonly number[] | undefined,
): [number, number, number][] {
  const out: [number, number, number][] = [];
  if (!spans) return out;
  let at = 0;
  for (let i = 0; i + 2 < spans.length; i += 3) {
    const start = at + spans[i]!;
    at = start + spans[i + 1]!;
    out.push([start, at, spans[i + 2]!]);
  }
  return out;
}

/** Where a subagent stands, and for how long. */
export interface AtastTaskState {
  state: "running" | "done" | "failed";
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
const isInterim = (notice: AtastNotice) =>
  /\b(?:is waiting on|is still running)\b/i.test(notice.summary ?? "");

/** Where a subagent stands: running until its output (or, in the background, a notification) says it ended. */
export function atastTaskState(
  task: AtastTask,
  notice: AtastNotice | undefined,
): AtastTaskState {
  const { since } = task;
  const at = since === undefined ? {} : { since };
  const ended = (end: number | undefined) =>
    since !== undefined && end !== undefined && end >= since
      ? { ms: end - since }
      : {};
  if (task.failed) return { state: "failed", ...at, ...ended(task.end) };
  if (!notice || isInterim(notice)) {
    if (notice || task.background || !task.output)
      return { state: "running", ...at };
    return { state: "done", ...at, ...ended(task.end) };
  }
  const status = notice.status?.toLowerCase();
  const time = notice.ms !== undefined ? { ms: notice.ms } : ended(notice.at);
  return status === undefined || DONE_WORDS.has(status)
    ? { state: "done", ...at, ...time }
    : { state: "failed", word: notice.status!, ...at, ...time };
}
