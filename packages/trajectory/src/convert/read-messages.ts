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
import { messageFrom, type Message } from "./message.ts";
import { pickRollout } from "./read-codex.ts";
import { NAMESPACE, foldLines, type LogFold } from "./shared.ts";

/** One complete line of a log, and where it starts and ends in it. */
export interface LogEntry {
  text: string;
  at: number;
  end: number;
}

/** A line of a page, with the id of the message that starts at it. */
export interface PickedLine extends LogEntry {
  id: string;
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
  /** The model call it came from, and the one whose start it tells. */
  request?: string | undefined;
  started?: string | undefined;
}

/** How an agent's log is read. */
interface LogFormat {
  agent: string;
  /** The lines of the last `count` messages, and what is read with them, in any order. */
  pick(
    lines: Iterable<LogEntry>,
    options: { count: number; tip?: string },
  ): { lines: PickedLine[]; above: MessagePage["above"] };
  fold(): LogFold;
  /** Every answer that finished has a stop reason. */
  marksEnd: boolean;
}

export interface MessagePage {
  messages: Message[];
  /**
   * For the page above: the lines that end at or before `at`, with `line` as its tip. None: the conversation begins here.
   * `log`: they are in another of the agent's logs, the one with this id.
   */
  above: { at: number; line: string; log?: string } | undefined;
}

/** The system lines the fold makes steps of when they say something. */
const NOTES =
  /^(?:local_command|informational|away_summary|model_refusal_fallback)$/;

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
    // A compaction's summary is the line under its boundary: one message.
    if (o.subtype === "compact_boundary")
      return id && { kind: "answer", ...id, parent, message: id.id };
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
    return { kind: "answer", ...id, parent, message: parent ?? id.id };
  return (typeof content === "string" || Array.isArray(content)) &&
    content.length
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
    fold: () => claudeCodeFold(options),
    marksEnd: true,
  }),
  codex: (options) => ({
    agent: "codex",
    pick: pickRollout,
    fold: () => codexFold(options),
    marksEnd: false,
  }),
};

type Read = LogEntry & { line: LogLine };

/** How much, in characters, of the lines off the branch is kept: a message's lines stand close together. */
const ASIDE = 16 << 20;
/** How far, in characters, it looks above a page for when its first answer started. */
const REQUEST = 1 << 20;

/** Claude Code's lines hang under each other: a branch is its tip and the tip's parents. */
const pickBranch: LogFormat["pick"] = (lines, { count, tip }) => {
  // The branch's lines, from its end up; and those passed that aren't on it, or not yet known to be.
  const on: Read[] = [];
  const aside: Read[] = [];
  let asideSize = 0;
  let want: string | null | undefined;
  /** The topmost message so far: its place in `on`, and how many there are. */
  let top = -1;
  let messages = 0;
  let above: MessagePage["above"];
  /** Takes a line of the branch, and its parent when that was passed already: written after the line that names it. */
  const follow = (read: Read) => {
    const { line } = read;
    const isMessage = line.kind === "own" || line.kind === "answer";
    if (
      isMessage &&
      !(line.message && line.message === on[top]?.line.message)
    ) {
      if (messages === count) {
        // A parent written late stands below the page's first line.
        // Results of the page above can stand in that line too, beside its words.
        const { at: start, end, line: first } = on[top]!;
        const at = Math.max(first.answers ? end : start, read.end);
        above = { at, line: first.parent! };
        return;
      }
      messages++;
    }
    on.push(read);
    if (isMessage) top = on.length - 1;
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
  for (const entry of lines) {
    const isFull = above !== undefined || want === null;
    if (isFull) far += entry.text.length;
    const line = claudeCodeLine(entry.text);
    if (!line) continue;
    const isTip =
      line.id &&
      (tip ? line.id === tip || line.message === tip : line.kind !== "beside");
    const isBelow = tip && line.parent === tip && line.answers;
    if (isBelow && line.kind === "own" && !aside.length && !on.length)
      aside.push({
        ...withoutWords(entry),
        line: { ...line, kind: "results" },
      });
    else if (!isFull && (want ? line.id === want : isTip))
      follow({ ...entry, line });
    else if (!isFull || line.started) {
      aside.push({ ...entry, line });
      asideSize += entry.text.length;
      while (asideSize > ASIDE && aside.length > 100)
        asideSize -= aside.shift()!.text.length;
    }
    if ((above || want === null) && (isStartKnown() || far > REQUEST)) break;
  }
  if (top < 0) return { lines: [], above: undefined };
  // What stands above the topmost message is the page above's.
  if (above) on.length = top + 1;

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
    lines: [...on, ...besides].map(({ line, ...entry }) => ({
      ...entry,
      id: line.message ?? line.id ?? `@${entry.at}`,
    })),
    above,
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
  page.sort((a, b) => a.at - b.at);
  const fold = format.fold();
  foldLines(fold, (n) => page[n - 1]!.text)(page.map(({ text }) => text));
  const starts = fold.steps.map(
    ({ extensions }) => (extensions![NAMESPACE]!["lines"] as number[])[0]!,
  );
  const last = fold.steps.findLastIndex(({ source }) => source !== "system");
  return {
    messages: fold.steps.map((step, i) => {
      const name = page[starts[i]! - 1]!.id;
      // A line that holds several messages gives its id to the last.
      let more = 0;
      while (starts[i + more + 1] === starts[i]) more++;
      const id = more ? `${name}#${more}` : name;
      const isLast = options.tip === undefined && i >= last;
      return messageFrom(step, { id, isLast, format });
    }),
    above,
  };
}
