// The lines of a Codex rollout's last messages, picked from its end up (read-messages.ts). A rollout is one sequence: what
// the model wrote until its call ended is one message, and a line can take back turns above it. A command can end long
// after the answer that ran it, among the lines of later messages: a page that has such a line without what ran it lets
// the page above read down to it. A thread that was reverted goes on in a rollout of its own, whose first line says where
// in the old one its history ends.
import { agentWords, directCallOf, isForModel, turnError } from "./codex.ts";
import { isObj, num, parseObj, str, toJson, type Json } from "./json.ts";
import type { LogEntry, LogFormat, MessagePage } from "./read-messages.ts";

interface RolloutLine {
  /** A piece of the model's answer, or a message of its own; else it is read with the messages around it. */
  kind?: "answer" | "own";
  id?: string | undefined;
  /** What Codex tells the model beside a message, and nobody else. */
  isAside?: true;
  /** The answer above it is over. */
  ends?: boolean;
  usage?: boolean;
  /** It is the error a turn ended in. */
  fails?: true;
  /** A turn starts here. */
  turn?: boolean;
  /** The turns it takes back. */
  undo?: number;
  /** Where the history above it is. */
  base?: { log: string; at: number };
  /** A script's call, or the output of a call, and when. */
  script?: string | undefined;
  output?: string | undefined;
  time: number;
  /** The script that went on after its call, by its cell; and the one a call waits for. */
  cell?: string | undefined;
  waits?: { cell: string; call: string };
  /** It names the model of the turn's calls below it, or of the one call above it. */
  model?: "turn" | "call";
  /** It tells of something a script ran, and when that began. */
  ran?: { since: number | undefined };
}

/** How far, in characters, a page reads past itself: down for its commands' ends, up for the model of an older Codex. */
const NEAR = 16 << 20;
/** How many messages more than asked a page reads for the answer an error cut off: that is nearly always right above. */
const CUT_OFF = 20;
const CELL = /Script running with cell ID ([^\s"\\]+)/;

function lineOf(text: string): RolloutLine | undefined {
  const o = parseObj(text);
  if (!o) return undefined;
  const p: Json = isObj(o.payload) ? o.payload : {};
  const call = str(p.call_id);
  const id = str(p.id) ?? call;
  const time = Date.parse(str(o.timestamp) ?? "");
  if (o.type === "session_meta") {
    const { thread_id: log, end_byte_offset: at } = isObj(p.history_base)
      ? p.history_base
      : {};
    return str(log) && typeof at === "number"
      ? { time, base: { log, at } }
      : { time };
  }
  if (o.type === "turn_context") return { time, model: "turn" };
  if (o.type === "token_usage_record")
    return str(p.model) ? { time, model: "call" } : { time };
  if (o.type === "compacted") return { time, kind: "own", ends: true };
  if (o.type === "event_msg")
    switch (p.type) {
      case "token_count": {
        const usage = isObj(p.info) && isObj(p.info.last_token_usage);
        return { time, ends: usage, usage };
      }
      case "task_started":
      case "turn_started":
        return { time, ends: true, turn: true };
      case "task_complete":
      case "turn_complete":
      case "turn_aborted":
        return turnError(p)
          ? { time, kind: "own", ends: true, fails: true }
          : { time, ends: true };
      case "thread_rolled_back":
        return { time, ends: true, undo: Number(p.num_turns) || 0 };
      case "error":
        return str(p.message) ? { time, kind: "own", ends: true } : undefined;
      case "item_completed":
        return isObj(p.item) && directCallOf(p.item)
          ? { time, ran: { since: num(p.started_at_ms) } }
          : { time };
      default:
        return undefined;
    }
  if (o.type !== "response_item") return undefined;
  switch (p.type) {
    case "message":
      if (p.role === "assistant") return { time, kind: "answer", id };
      return isForModel(p)
        ? { time, ends: true, isAside: true }
        : { time, kind: "own", id, ends: true };
    case "agent_message":
      return agentWords(p.content)
        ? { time, kind: "own", id, ends: true }
        : undefined;
    case "reasoning":
    case "local_shell_call":
    case "web_search_call":
      return { time, kind: "answer", id };
    case "custom_tool_call":
      return {
        time,
        kind: "answer",
        id,
        ...(p.name === "exec" && { script: call }),
      };
    case "function_call": {
      const cell = /"cell_id"\s*:\s*"?([^\s",}]+)/.exec(String(p.arguments));
      return {
        time,
        kind: "answer",
        id,
        ...(p.name === "wait" &&
          cell &&
          call && { waits: { cell: cell[1]!, call } }),
      };
    }
    case "function_call_output":
    case "custom_tool_call_output":
    case "local_shell_call_output":
      return {
        time,
        ends: true,
        output: call,
        cell: CELL.exec(toJson(p.output ?? "").slice(0, 400))?.[1],
      };
    default:
      return undefined;
  }
}

type Read = LogEntry & { id: string; line: RolloutLine };

/** The lines that tell of a script which isn't among them; `reads`: from the last up. */
function strays(reads: readonly Read[]): Read[] {
  const scripts = new Map<string, { start: number; end?: number }>();
  /** The script of each cell, and the cell each call waits for. */
  const cells = new Map<string, string>();
  const waits = new Map<string, string>();
  return reads.toReversed().filter(({ line }) => {
    const { time, ran, output } = line;
    if (line.script) scripts.set(line.script, { start: time });
    if (line.waits) waits.set(line.waits.call, line.waits.cell);
    if (ran)
      return ![...scripts.values()].some(({ start, end }) =>
        // Without its start, it is of one that still runs.
        ran.since === undefined
          ? end === undefined
          : start <= ran.since && (end ?? Infinity) >= ran.since,
      );
    if (!output) return false;
    const cell = waits.get(output);
    const id = cell === undefined ? output : cells.get(cell);
    const script = scripts.get(id ?? "");
    if (line.cell) cells.set(line.cell, id ?? output);
    else if (script) script.end = time;
    return cell !== undefined && !script;
  });
}

/** Whether an answer among `reads` (from the last up) names no model, nor does its turn's start. */
function lacksModel(reads: readonly Read[]): boolean {
  let isNamed = false;
  let isLacking = false;
  for (const { line } of reads) {
    if (line.model === "turn") isLacking = false;
    if (line.ends) isNamed = false;
    if (line.model === "call") isNamed = true;
    if (line.kind === "answer" && !isNamed) isLacking = true;
  }
  return isLacking;
}

/**
 * Where a rollout's own lines begin, in bytes, from its first lines in the file's order. Codex starts a sub-agent's
 * rollout with a copy of its parent's history, and the first line says at which line that ends; 0 where it says none.
 * It reads no further than that line: find it once for a file, and give it to `logFormats.codex` as `start`.
 */
export function codexStart(linesFromTheStart: Iterable<LogEntry>): number {
  let own: number | undefined;
  let n = 0;
  for (const { text, at } of linesFromTheStart) {
    if (own === undefined) {
      const payload = parseObj(text)?.payload;
      const meta = isObj(payload) ? payload : {};
      own = num(meta.subagent_history_start_ordinal);
      // A rollout that goes on after a revert has its history in another one, and no copy.
      const isCopy = str(meta.forked_from_id) && !isObj(meta.history_base);
      if (!isCopy || !own || own < 0) return 0;
    }
    if (n++ === own) return at;
  }
  return 0;
}

/** `start`: the lines before it aren't the conversation's (`codexStart`). */
export const pickRollout = (
  lines: Iterable<LogEntry>,
  { count, tip }: { count: number; tip?: string },
  start = 0,
): ReturnType<LogFormat["pick"]> => {
  const picked: Read[] = [];
  /** The topmost message so far: its place in `picked`, and how many there are. */
  let top = -1;
  let messages = 0;
  /** An answer is being read whose pieces may go on above. */
  let open = false;
  /** An error ended the turn, and the answer it cut off is still above: it goes on the same page. */
  let isCutOff = false;
  /** Where the page is full, should that answer be too far up. */
  let full: { top: number; id: string } | undefined;
  let undo = 0;
  let above: MessagePage["above"];
  let far = 0;
  /** Where the page ends; the lines before it are read for what they say of it. */
  let last = tip ? undefined : Infinity;
  const taken = new Set<string>();
  for (const entry of lines) {
    if (entry.at < start) break;
    if (above) far += entry.text.length;
    if (far > NEAR) break;
    const line = lineOf(entry.text);
    if (!line) continue;
    if (line.base) {
      above ??= { at: line.base.at, line: "", log: line.base.log };
      break;
    }
    // A model server can give an id twice (OpenAI's never does): the newest keeps it.
    const place = `${line.id ?? ""}@${entry.at}`;
    const isTaken = !line.id || taken.has(line.id) || place === tip;
    const id = isTaken ? place : line.id!;
    if (line.kind && line.id) taken.add(line.id);
    if (undo) {
      if (line.turn) undo--;
      undo += line.undo ?? 0;
      continue;
    }
    if (line.undo) undo = line.undo;
    if (above) {
      if (line.model !== "turn") continue;
      picked.push({ ...entry, id, line });
      break;
    }
    if (line.ends) open = false;
    if (last === undefined && id === tip) last = entry.at;
    if (line.kind && !(open && line.kind === "answer")) {
      if (messages >= count) full ??= { top, id };
      if (full && (!isCutOff || messages >= count + CUT_OFF)) {
        const page = isCutOff ? full : { top, id };
        const first = picked[page.top]!;
        const spare = picked.splice(page.top + 1);
        const ends = strays(picked).map(({ end }) => end);
        const near = ends.filter((end) => end - first.at < NEAR);
        above = { at: Math.max(first.at, ...near), line: page.id };
        // Seed the cumulative counter without replaying the previous answer.
        const previous = spare.find((read) => read.line.usage);
        if (previous) picked.push(previous);
        if (!lacksModel(picked.filter(({ at }) => at <= last!))) break;
        const context = spare.find((read) => read.line.model === "turn");
        if (!context) continue;
        picked.push(context);
        break;
      }
      if (last !== undefined) messages++;
    }
    picked.push({ ...entry, id, line });
    if (line.fails) isCutOff = true;
    else if (line.turn || line.kind === "answer") isCutOff = false;
    if (line.kind) {
      top = picked.length - 1;
      open = line.kind === "answer";
    }
  }
  return {
    lines: picked.reverse().map(({ line, ...read }) => ({
      ...read,
      ...((line.isAside || read.at > (last ?? -1)) && { isBelow: true }),
    })),
    above,
  };
};
