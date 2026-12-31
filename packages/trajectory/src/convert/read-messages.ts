// The last messages of a log, read from its end up, for a reader that never holds the whole file. How an agent's lines
// hang together says which ones a page needs (pickBranch, and Codex's in read-codex.ts); those go through the agent's own
// fold, so a message is the step `convert` makes of them.
import {
  STOPPED,
  answersOf,
  asUser,
  claudeCodeFold,
  isFiller,
  isStepLine,
  isStop,
  messageOf,
  sentIdOf,
} from "./claude-code-fold.ts";
import { codexFold } from "./codex.ts";
import { isObj, parseObj, str, toJson, type Json } from "./json.ts";
import { messageFrom, outputOf, type Message } from "./message.ts";
import { pickRollout } from "./read-codex.ts";
import { NAMESPACE, foldLines, type LogFold } from "./shared.ts";
import { insideTag, withoutTag } from "../tree/scan.ts";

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
  /** The id its words were sent with, where that isn't its own. */
  sent?: string | undefined;
  calls?: readonly string[];
  answers?: readonly string[];
  /** A compaction's boundary, or the summary under it: one message. */
  compacts?: "boundary" | "summary";
  /** It says that the answer above it was stopped. */
  stops?: true;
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
  /** `saved`: a tool's output that the agent keeps in a file of its own, by that file's path in the agent's store and the call it is of. */
  fold(saved?: (path: string, call: string) => string | undefined): LogFold;
  /** A message as a person should see it, without what the agent writes for itself; undefined: nothing of it is for a person. */
  tidy?(message: Message): Message | undefined;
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

/** What Claude Code tells the model beside a message, and nobody else. */
const FOR_THE_MODEL = ["system-reminder", "local-command-caveat"];
/** Where a picture that stands in the message above is kept. */
const PICTURE = /^\s*\[Image: source: [^\n]*\]\s*$/;
const isOnlyReminders = (text: string) =>
  text.trim() !== "" &&
  (PICTURE.test(text) || FOR_THE_MODEL.reduce(withoutTag, text).trim() === "");
const isReminder = ({ role, children }: Message) =>
  role === "system" &&
  children.length > 0 &&
  children.every((part) => part.type === "text" && isOnlyReminders(part.text));

const OUTPUTS = ["local-command-stdout", "local-command-stderr"];

/** Claude Code's own lines that it writes as a person's, or in tags of its own: that a turn was stopped, a command and what it said. */
function tidyClaudeCode(message: Message): Message | undefined {
  const { role, from, children } = message;
  const [part] = children;
  if (
    role === "assistant" ||
    from ||
    children.length !== 1 ||
    part?.type !== "text"
  )
    return message;
  const text = part.text.trim();
  if (STOPPED.test(text)) return { ...message, role: "system" };
  const isOnly = (...tags: string[]) =>
    tags.reduce(withoutTag, text).trim() === "";
  const command = isOnly("command-name", "command-message", "command-args")
    ? insideTag(text, "command-name")
    : undefined;
  if (command) {
    const args = insideTag(text, "command-args")?.trim();
    const typed = args ? `${command} ${args}` : command;
    return { ...message, children: [{ type: "text", text: typed }] };
  }
  const tag = OUTPUTS.find((one) => isOnly(one));
  if (!tag) return message;
  const said = insideTag(text, tag)?.trim();
  return said
    ? { ...message, role: "system", children: [{ type: "text", text: said }] }
    : undefined;
}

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
  const raw = parseObj(text);
  if (!raw) return undefined;
  if (raw.type === "api-request")
    return { kind: "beside", started: str(raw.id) };
  const uuid = str(raw.uuid);
  const id = uuid ? { id: uuid } : undefined;
  const parent = str(raw.parentUuid) ?? str(raw.logicalParentUuid) ?? null;
  const beside: LogLine | undefined = id && { kind: "beside", ...id, parent };
  if (!isStepLine(raw) || isFiller(raw)) return beside;
  if (isStop(raw)) return id && { kind: "own", ...id, parent, stops: true };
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
    ? {
        kind: "own",
        ...id,
        parent,
        sent: sentIdOf(raw),
        ...(answers.length && { answers }),
      }
    : beside;
}

/** The logs readMessages reads, by agent name. */
export const logFormats: Record<
  "claude-code" | "codex",
  /** The log's path in the agent's store, and its session. `start`: where a Codex rollout's own lines begin (`codexStart`). */
  (options: { path: string; session: string; start?: number }) => LogFormat
> = {
  "claude-code": (options) => ({
    agent: "claude-code",
    pick: pickBranch,
    tidy: tidyClaudeCode,
    fold: (saved) =>
      claudeCodeFold({ ...options, ...(saved && { persisted: saved }) }),
  }),
  codex: (options) => ({
    agent: "codex",
    pick: (lines, page) => pickRollout(lines, page, options.start),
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
  /** The topmost stop's answer is still above: it goes on the same page. */
  let isStopped = false;
  /** Where the lines above the topmost message end: one of them can be written late. */
  let reach = 0;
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
      if (!cut && messages >= count && (!isStopped || line.stops)) {
        // A parent written late stands below the page's first line, and results of the page above can stand in it.
        const { at: start, end, line: first } = on[top]!;
        const at = Math.max(first.answers ? end : start, reach, read.end);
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
    const isMessage = isAnswer || line.kind === "own";
    if (isMessage) top = on.length - 1;
    reach = isMessage ? 0 : Math.max(reach, read.end);
    if (isAnswer || line.stops) isStopped = !isAnswer;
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
      (tip
        ? [line.id, line.message, line.sent].includes(tip)
        : line.kind !== "beside");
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

/** The steps of a page, as the agent's fold makes them, each with the page's line it begins at. */
function readPage(
  format: LogFormat,
  lines: Iterable<LogEntry>,
  options: { count: number; tip?: string },
  saved?: Parameters<LogFormat["fold"]>[0],
) {
  const { lines: page, above } = format.pick(lines, options);
  const fold = format.fold(saved);
  foldLines(fold, (n) => page[n - 1]!.text)(page.map(({ text }) => text));
  const steps = fold.steps.map((step) => {
    const [first] = step.extensions![NAMESPACE]!["lines"] as number[];
    return { step, line: page[first! - 1]! };
  });
  return { page, steps, above };
}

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
  const { page, steps, above } = readPage(format, lines, options);
  const last = steps.findLastIndex(({ step }) => step.source !== "system");
  const own = new Set(page.map(({ id }) => id));
  const messages = steps.map(({ step, line }, i) => {
    const name = line.id;
    // A line that holds several messages gives its id to the last.
    let more = 0;
    while (steps[i + more + 1]?.line === line) more++;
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
  const shown = messages.filter(
    (one, i) => !steps[i]!.line.isBelow && !isReminder(one) && isNew(one),
  );
  return {
    messages: format.tidy
      ? shown.flatMap((one) => format.tidy!(one) ?? [])
      : shown,
    above,
  };
}

/**
 * Experimental. A picture or file that stands in a message, whole, as a `data:` address (or the one the log names):
 * `index` counts the message's `media` parts from 0. `message` and `lines` are as for `readOutput`; undefined: it isn't
 * there.
 */
export function readMedia(
  format: LogFormat,
  lines: Iterable<LogEntry>,
  { message, index }: { message: string; index: number },
): { mediaType: string; uri: string } | undefined {
  const source = readPage(format, lines, { count: 1, tip: message })
    .steps.filter(
      ({ step, line }) =>
        step.event_ids?.[0] === message || line.id === message,
    )
    .flatMap(({ step: { content = [] } }) => content)
    .flatMap(({ source }) => source ?? [])[index];
  return source?.uri
    ? { mediaType: source.media_type, uri: source.uri }
    : undefined;
}

/**
 * A call's whole output, as the log holds it: what its `preview` is the start of. `message` is the id of the message the
 * call is in, and `lines` are as for `readMessages`, from the log's end or from any place below that message. Claude Code
 * keeps a large output in a file of its own and only its start in the log: `saved` is asked for that file's text, by its
 * path in the agent's store, and only for this call's. The path is the session's folder (its main log's path without
 * `.jsonl`; a sub-agent's log has its session's), then `tool-results/` and the file's name. `bytes` is left out where
 * neither holds the whole; undefined: the lines don't hold the message or the call, or the call has no output yet.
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
  const { steps } = readPage(
    format,
    lines,
    { count: 1, tip: message },
    // A page has other calls' large outputs too: only this call's file is read.
    saved && ((path, of) => (of === call ? saved(path) : undefined)),
  );
  // The lines below the message are read too, and the message above it: their calls aren't this message's.
  const action = steps
    .filter(({ line }) => line.id === message)
    .flatMap(({ step: { actions = [] } }) => actions)
    .find(({ action_id }) => action_id === call);
  const { text, bytes } = action ? outputOf(action) : {};
  return text === undefined
    ? undefined
    : { text, ...(bytes !== undefined && { bytes }) };
}
