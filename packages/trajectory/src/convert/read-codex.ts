// The lines of a Codex rollout's last messages, picked from its end up (read-messages.ts). A rollout is one sequence: what
// the model wrote until its call ended is one message, and a line can take back turns above it. A command can end long
// after the answer that ran it, among the lines of later messages: a page that has such a line without what ran it lets
// the page above read down to it. A thread that was reverted goes on in a rollout of its own, whose first line says where
// in the old one its history ends.
import { isObj, str, type Json } from "./claude-code-fold.ts";
import { directCallOf, isForModel, num } from "./codex.ts";
import { toJson } from "./json.ts";
import type { LogEntry, LogFormat, MessagePage } from "./read-messages.ts";

interface RolloutLine {
  /** A piece of the model's answer, or a message of its own; else it is read with the messages around it. */
  kind?: "answer" | "own";
  id?: string | undefined;
  /** What Codex tells the model beside a message, and nobody else. */
  isAside?: true;
  /** The answer above it is over. */
  ends?: boolean;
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
const CELL = /Script running with cell ID ([^\s"\\]+)/;

function parsed(text: string): Json | undefined {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {}
  return isObj(o) ? o : undefined;
}

function lineOf(o: Json): RolloutLine | undefined {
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
      case "token_count":
        return { time, ends: isObj(p.info) && isObj(p.info.last_token_usage) };
      case "task_started":
      case "turn_started":
        return { time, ends: true, turn: true };
      case "task_complete":
      case "turn_complete":
      case "turn_aborted":
        return { time, ends: true };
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

export const pickRollout: LogFormat["pick"] = (lines, { count, tip }) => {
  const picked: Read[] = [];
  /** The topmost message so far: its place in `picked`, and how many there are. */
  let top = -1;
  let messages = 0;
  /** An answer is being read whose pieces may go on above. */
  let open = false;
  let undo = 0;
  let above: MessagePage["above"];
  let far = 0;
  /** Where the page ends; the lines before it are read for what they say of it. */
  let last = tip ? undefined : Infinity;
  const taken = new Set<string>();
  /** The turns that started later ones: of this thread, or of the one a sub-agent came from. */
  const parents = new Set<string>();
  /** How many lines were picked before one that may be the last of a parent's copied history. */
  let copy: number | undefined;
  const rest = lines[Symbol.iterator]();
  /** Lines read ahead, to be read as any other. */
  let ahead: LogEntry[] = [];
  /** The rollout's first line, once it was read ahead; null: it is out of reach. */
  let first: Json | null | undefined;
  /** Whether the line that everything in `ahead` stands above is in the copy the rollout's first line tells of. */
  const isCopied = () => {
    if (first === undefined) {
      let size = ahead.reduce((sum, { text }) => sum + text.length, 0);
      for (let one = rest.next(); !one.done; one = rest.next()) {
        ahead.push(one.value);
        size += one.value.text.length;
        if (size > NEAR) break;
      }
      first = size > NEAR ? null : (parsed(ahead.at(-1)?.text ?? "") ?? null);
    }
    const meta = first?.type === "session_meta" ? first.payload : undefined;
    // Its own lines begin at this one, counted from the first.
    const start = isObj(meta) ? meta.subagent_history_start_ordinal : 0;
    return (
      isObj(meta) &&
      str(meta.forked_from_id) !== undefined &&
      ahead.length < Number(start)
    );
  };
  for (;;) {
    const entry = ahead.shift() ?? rest.next().value;
    if (!entry) break;
    if (above) far += entry.text.length;
    if (far > NEAR) break;
    const raw = parsed(entry.text);
    if (!raw) continue;
    // A sub-agent's rollout starts with a copy of its parent's history, which ends where the parent's turn was cut off
    // at the call that started the sub-agent: the conversation begins under that copy. A turn can also name an
    // earlier one of its own thread, so the rollout's first line has to say that it is a fork, and where the copy ends.
    const p: Json = isObj(raw.payload) ? raw.payload : {};
    if (copy !== undefined) {
      const isSpawn = p.type === "function_call" && p.name === "spawn_agent";
      if (isSpawn && isCopied()) {
        picked.length = copy;
        break;
      }
      copy = undefined;
    }
    const by = p.turn_attribution;
    if (isObj(by) && str(by.parent_turn_id)) parents.add(by.parent_turn_id);
    if (p.type === "turn_aborted" && parents.has(p.turn_id))
      copy = picked.length;
    const line = lineOf(raw);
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
      if (messages >= count) {
        const first = picked[top]!;
        const spare = picked.splice(top + 1);
        const ends = strays(picked).map(({ end }) => end);
        const near = ends.filter((end) => end - first.at < NEAR);
        above = { at: Math.max(first.at, ...near), line: id };
        if (!lacksModel(picked.filter(({ at }) => at <= last!))) break;
        const context = spare.find((read) => read.line.model === "turn");
        if (!context) continue;
        picked.push(context);
        break;
      }
      if (last !== undefined) messages++;
    }
    picked.push({ ...entry, id, line });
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
