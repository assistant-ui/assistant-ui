// The last messages of a log, read from its end up, for a reader that never holds the whole file. How an agent's lines
// hang together says which ones a page needs (pickBranch, and Codex's in read-codex.ts); those go through the agent's own
// fold, so a message is the step `convert` makes of them.
import {
  answersOf,
  asUser,
  claudeCodeFold,
  isObj,
  isStepLine,
  messageOf,
  str,
  type Json,
} from "./claude-code-fold.ts";
import { codexFold } from "./codex.ts";
import { toJson } from "./json.ts";
import { messageFrom, outputOf, type Message } from "./message.ts";
import { pickRollout } from "./read-codex.ts";
import { NAMESPACE, foldLines, type LogFold } from "./shared.ts";
import { withoutTag } from "../tree/scan.ts";

/** One complete line of a log, and where it starts and ends in it. */
export interface LogEntry {
  text: string;
  at: number;
  end: number;
}

/** What one line is to a reader that comes from the log's end. */
interface LogLine {
  /** A piece of the answer `message`, a message of its own, outputs of the calls it `answers`, or none of a message. */
  kind: "answer" | "own" | "results" | "beside";
  /** Its own id, which the lines under it name as their parent. */
  id?: string;
  /** The line it hangs under; null: none, a conversation's first. */
  parent?: string | null;
  /** It hangs beside the branch with nothing under it, and still belongs to it. */
  leaf?: true;
  message?: string;
  calls?: readonly string[];
  answers?: readonly string[];
  /** A compaction's boundary, or the summary under it: one message. */
  compacts?: "boundary" | "summary";
  /** The model call it came from, and the one whose start it tells. */
  request?: string | undefined;
  started?: string | undefined;
}

/** How an agent's log is read. */
export interface LogFormat {
  agent: string;
  /**
   * The lines the last `count` messages need, in the order of the conversation; `id`: of a message that starts there;
   * `isBelow`: that message isn't the page's, or no message to show, and the line only says more of those that are.
   */
  pick(
    lines: Iterable<LogEntry>,
    options: { count: number; tip?: string },
  ): {
    lines: (LogEntry & { id: string; isBelow?: true })[];
    above: MessagePage["above"];
  };
  /** `saved`: a tool's output that the agent keeps in a file of its own, by that file's path in the agent's store. */
  fold(saved?: (path: string) => string | undefined): LogFold;
  /** Whether every answer that finished has a stop reason; it is taken to when this is left out. */
  marksEnd?: boolean;
}

export interface MessagePage {
  /** One whose id a page read before has too is the same message, delivered again: show it once. */
  messages: Message[];
  /** For the page above: the lines that end at or before `at`, with `line` as its tip; `log`: of another log, by its id. */
  above: { at: number; line: string; log?: string } | undefined;
}

/** The system lines the fold makes steps of when they say something. */
const NOTES =
  /^(?:local_command|informational|away_summary|model_refusal_fallback)$/;

/** Text that is only what Claude Code tells the model beside a message, and nobody else. */
const isOnlyReminders = (text: string) =>
  text.trim() !== "" && withoutTag(text, "system-reminder").trim() === "";
const isReminder = ({ role, children }: Message) =>
  role === "system" &&
  children.length > 0 &&
  children.every((part) => part.type === "text" && isOnlyReminders(part.text));

const resultsIn = ({ message }: Json): Json[] =>
  isObj(message) && Array.isArray(message.content)
    ? message.content.filter((c) => isObj(c) && c.type === "tool_result")
    : [];

/** A user line of results and words, with its results alone. */
const withoutWords = (entry: LogEntry): LogEntry => {
  const raw = JSON.parse(entry.text) as Json;
  const message = { ...raw.message, content: resultsIn(raw) };
  return { ...entry, text: toJson({ ...raw, message }) };
};

function claudeCodeLine(text: string): LogLine | undefined {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {}
  if (!isObj(raw)) return undefined;
  if (raw.type === "api-request")
    return { kind: "beside", started: str(raw.id) };
  const uuid = str(raw.uuid);
  const id = uuid ? { id: uuid } : undefined;
  const parent = str(raw.parentUuid) ?? str(raw.logicalParentUuid) ?? null;
  const beside: LogLine | undefined = id && { kind: "beside", ...id, parent };
  if (!isStepLine(raw)) return beside;
  const o = asUser(raw);
  const content: unknown = isObj(o.message) ? o.message.content : undefined;
  if (o.type === "assistant")
    return {
      kind: "answer",
      ...id,
      parent,
      message: messageOf(o) ?? uuid ?? "",
      request: str(o.requestRef),
      calls: (Array.isArray(content) ? content : []).flatMap((c) =>
        isObj(c) && c.type === "tool_use" && str(c.id) ? [c.id as string] : [],
      ),
    };
  if (o.type === "system") {
    if (o.subtype === "compact_boundary")
      return id && { kind: "own", ...id, parent, compacts: "boundary" };
    return o.subtype === "api_error" ||
      (str(o.content) && NOTES.test(o.subtype))
      ? { kind: "own", ...id, parent, leaf: true }
      : beside;
  }
  const only = answersOf(o);
  if (only) return { kind: "results", ...id, parent, answers: only };
  const answers = resultsIn(raw).map((c) => c.tool_use_id as string);
  if (!id) return undefined;
  if (o.isCompactSummary === true)
    return { kind: "own", ...id, parent, compacts: "summary" };
  const parts: unknown[] = Array.isArray(content) ? content : [content ?? ""];
  const words = parts.filter((c) => !(isObj(c) && c.type === "tool_result"));
  const isQuiet =
    (o.isMeta === true || o.promptSource === "system") &&
    words.every((c) => isOnlyReminders(String(isObj(c) ? c.text : c)));
  if (words.length && isQuiet)
    return answers.length
      ? { kind: "results", ...id, parent, answers }
      : beside;
  return words.length && content
    ? { kind: "own", ...id, parent, ...(answers.length && { answers }) }
    : beside;
}

/** The logs readMessages reads, by agent name. */
export const logFormats: Record<
  "claude-code" | "codex",
  /** The log's path in the agent's store, and its session. */
  (options: { path: string; session: string }) => LogFormat
> = {
  "claude-code": (options) => ({
    agent: "claude-code",
    pick: pickBranch,
    fold: (saved) =>
      claudeCodeFold({ ...options, ...(saved && { persisted: saved }) }),
  }),
  codex: (options) => ({
    agent: "codex",
    pick: pickRollout,
    fold: () => codexFold(options),
    marksEnd: false,
  }),
};

/** `order`: its place on the branch, which is the file's, but a parent's before the lines under it. */
type Read = LogEntry & { line: LogLine; order?: number };

/** How far, in characters, it looks past a full page, and how much off the branch it keeps: lines of a message stand close. */
const NEAR = 16 << 20;
/** So many lines off the branch are kept however large they are. */
const SIDE = 100;

/** Claude Code's lines hang under each other: a branch is its tip and the tip's parents. */
const pickBranch: LogFormat["pick"] = (lines, { count, tip }) => {
  // The branch's lines, from its end up; and those passed that aren't on it, or not yet known to be.
  const on: Read[] = [];
  const aside: Read[] = [];
  let asideSize = 0;
  let want: string | null | undefined;
  /** The topmost message so far: its place in `on`, how many there are, and which answers are among them. */
  let top = -1;
  let messages = 0;
  const known = new Set<string>();
  /** Where the full page ends, unless an answer on it goes on above: another message can stand between its pieces. */
  let cut: { length: number; above: MessagePage["above"] } | undefined;
  let isDone = false;
  let below = Infinity;

  /** Takes a line of the branch, and its parent when that was passed already: written after the line that names it. */
  const follow = (read: Read) => {
    const { line } = read;
    const isAnswer = line.kind === "answer";
    if (
      (isAnswer && known.has(line.message!)) ||
      (line.compacts === "boundary" && on[top]?.line.compacts === "summary")
    )
      cut = undefined;
    else if (isAnswer || line.kind === "own") {
      if (!cut && messages >= count) {
        // A parent written late stands below the page's first line, and results of the page above can stand in it.
        const { at: start, end, line: first } = on[top]!;
        const at = Math.max(first.answers ? end : start, read.end);
        cut = { length: top + 1, above: { at, line: first.parent! } };
      }
      if (cut && isAnswer) {
        isDone = true;
        on.length = cut.length;
        return;
      }
      messages++;
    }
    below = Math.min(read.at, below - 0.001);
    on.push({ ...read, order: below });
    if (isAnswer) known.add(line.message!);
    if (isAnswer || line.kind === "own") top = on.length - 1;
    want = line.parent;
    const late = want ? aside.findIndex(({ line: l }) => l.id === want) : -1;
    if (late < 0) return;
    asideSize -= aside[late]!.text.length;
    follow(aside.splice(late, 1)[0]!);
  };

  /** Whether the line that says when the page's first answer started was passed. */
  const isStartKnown = () => {
    const first = on.findLast(({ line }) => line.request)?.line.request;
    return !first || aside.some(({ line }) => line.started === first);
  };
  let far = 0;
  /** Whether the results in the first line of the page below were taken. */
  let isCarried = false;
  /** The calls passed, by how many lines were aside then. */
  const passed = new Map<string, number>();
  let asides = 0;
  for (const entry of lines) {
    const isFull = isDone || want === null;
    if (isFull || cut) far += entry.text.length;
    if (far > NEAR) break;
    const line = claudeCodeLine(entry.text);
    if (!line) continue;
    const isTip =
      line.id &&
      (tip ? line.id === tip || line.message === tip : line.kind !== "beside");
    const isBelow = tip && line.parent === tip && line.answers;
    if (isBelow && line.kind === "own" && !isCarried) {
      isCarried = true;
      aside.push({
        ...withoutWords(entry),
        line: { ...line, kind: "results" },
        order: Infinity,
      });
    } else if (!isFull && (want ? line.id === want : isTip))
      follow({ ...entry, line });
    else if (!isFull || line.started) {
      aside.push({ ...entry, line });
      asideSize += entry.text.length;
      // A result stays until its call is as far behind: the call's answer can still turn out to be the page's.
      asides++;
      for (const call of line.calls ?? []) passed.set(call, asides);
      while (asideSize > NEAR && aside.length > SIDE) {
        const oldest = aside.findIndex(({ line: { answers = [] } }) =>
          answers.every((call) => (passed.get(call) ?? asides) < asides - SIDE),
        );
        if (oldest < 0) break;
        asideSize -= aside.splice(oldest, 1)[0]!.text.length;
      }
    }
    if ((isDone || want === null) && isStartKnown()) break;
  }
  if (top < 0) return { lines: [], above: undefined };
  // What stands above the topmost message is the page above's.
  if (cut) on.length = cut.length;

  const tipped = new Set(
    on.flatMap(({ line }) => (tip && line.message === tip ? [line.id] : [])),
  );
  // A tip that names a message: the line of results and words under it was passed before its id was known. It is still
  // aside, since a result stays until its call is far behind.
  const under = isCarried
    ? undefined
    : aside.find(
        ({ line }) =>
          line.kind === "own" && line.answers && tipped.has(line.parent!),
      );
  if (under)
    aside.push({
      ...withoutWords(under),
      line: { ...under.line, kind: "results" },
      order: Infinity,
    });
  const answers = new Set(on.flatMap(({ line }) => line.message ?? []));
  const ids = new Set(on.map(({ line }) => line.id));
  on.push(...aside.filter(({ line }) => answers.has(line.message!)));
  const calls = new Set(on.flatMap(({ line }) => line.calls ?? []));
  const besides = aside.filter(({ line }) =>
    line.kind === "results"
      ? line.answers!.every((call) => calls.has(call))
      : line.leaf
        ? ids.has(line.parent!)
        : line.started,
  );
  return {
    lines: [...on, ...besides]
      .sort((a, b) => (a.order ?? a.at) - (b.order ?? b.at))
      .map(({ line, order: _, ...entry }) => ({
        ...entry,
        id: line.message ?? line.id ?? `@${entry.at}`,
      })),
    above: cut?.above,
  };
};

/**
 * The last messages of a branch, in the order of the conversation: `count`, or a few more where one line holds several (a
 * channel's events). `tip` is the line or message the branch ends at; none: the log's last.
 */
export function readMessages(
  format: LogFormat,
  lines: Iterable<LogEntry>,
  options: { count: number; tip?: string },
): MessagePage {
  if (!(options.count >= 1))
    throw new Error("readMessages: count must be at least 1");
  const { lines: page, above } = format.pick(lines, options);
  const fold = format.fold();
  foldLines(fold, (n) => page[n - 1]!.text)(page.map(({ text }) => text));
  const starts = fold.steps.map(
    ({ extensions }) => (extensions![NAMESPACE]!["lines"] as number[])[0]!,
  );
  const last = fold.steps.findLastIndex(({ source }) => source !== "system");
  const own = new Set(page.map(({ id }) => id));
  const messages = fold.steps.map((step, i) => {
    const name = page[starts[i]! - 1]!.id;
    // A line that holds several messages gives its id to the last.
    let more = 0;
    while (starts[i + more + 1] === starts[i]) more++;
    // Words a person sent keep the id they were sent under.
    const sent = step.event_ids?.[0];
    const isFree = sent !== undefined && !own.has(sent);
    const id = isFree ? sent : more ? `${name}#${more}` : name;
    const isLast = options.tip === undefined && i >= last;
    return messageFrom(step, {
      id,
      harness: format.agent,
      isLast,
      marksEnd: format.marksEnd,
    });
  });
  // Words that were delivered again are the message that is there already.
  const seen = new Set<string>();
  const isNew = ({ id }: Message) => !seen.has(id) && seen.add(id);
  return {
    messages: messages.filter(
      (one, i) =>
        !page[starts[i]! - 1]!.isBelow && !isReminder(one) && isNew(one),
    ),
    above,
  };
}

/**
 * A call's whole output, as the log holds it: what its `preview` is the start of. `message` is the id of the message the
 * call is in, and `lines` are as for `readMessages`, from the log's end or from any place below that message. Claude Code
 * keeps a large output in a file of its own and only its start in the log: `saved` is asked for that file's text, by its
 * path in the agent's store (the log's path without `.jsonl`, then `tool-results/<name>`, a plain file name), and only
 * for lines that name this call. `bytes` is left out where neither holds the whole; undefined: the lines don't hold the
 * message or the call, or the call has no output yet.
 */
export function readOutput(
  format: LogFormat,
  lines: Iterable<LogEntry>,
  {
    message,
    call,
    saved,
  }: {
    message: string;
    call: string;
    saved?: (path: string) => string | undefined;
  },
): { text: string; bytes?: number } | undefined {
  const { lines: page } = format.pick(lines, { count: 1, tip: message });
  // The file is read only for the lines that name the call: a page has other calls' large outputs too.
  const name = JSON.stringify(call).slice(1, -1);
  let isNamed = false;
  const fold = format.fold(
    saved && ((path) => (isNamed ? saved(path) : undefined)),
  );
  const named = (text: string) => {
    isNamed = text.includes(name);
    return text;
  };
  // A line that the fold reads again is asked about as itself.
  const feed = foldLines(fold, (n) => named(page[n - 1]!.text));
  for (const { text } of page) feed([named(text)]);
  // The lines below the message are read too, and the message above it: their calls aren't this message's.
  const action = fold.steps
    .filter(({ extensions }) => {
      const [first] = extensions![NAMESPACE]!["lines"] as number[];
      return page[first! - 1]!.id === message;
    })
    .flatMap(({ actions = [] }) => actions)
    .find(({ action_id }) => action_id === call);
  const { text, bytes } = action ? outputOf(action) : {};
  return text === undefined
    ? undefined
    : { text, ...(bytes !== undefined && { bytes }) };
}
