// The lines of a Codex rollout's last messages, picked from its end up (read-messages.ts). A rollout is one sequence: what
// the model wrote until its call ended is one message, and a line can take back turns above it. A thread that was
// reverted goes on in a rollout of its own, whose first line says where in the old one its history ends.
import type { LogEntry, MessagePage, PickedLine } from "./read-messages.ts";

type Json = Record<string, any>;
const isObj = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

interface RolloutLine {
  /** A piece of the model's answer, or a message of its own; else it is read with the messages around it. */
  kind?: "answer" | "own";
  id?: string | undefined;
  /** The answer above it is over. */
  ends?: boolean;
  /** A turn starts here. */
  turn?: boolean;
  /** The turns it takes back. */
  undo?: number;
  /** It says what model the answers below it are from. */
  context?: boolean;
  call?: string | undefined;
  /** The call it brings the output of. */
  output?: string | undefined;
  /** Where the history above it is. */
  base?: { log: string; at: number };
}

/** How far, in characters, it looks above a page for the model of its first answer. */
const CONTEXT = 4 << 20;

function lineOf(text: string): RolloutLine | undefined {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {}
  if (!isObj(o)) return undefined;
  const p: Json = isObj(o.payload) ? o.payload : {};
  const id = str(p.id) ?? str(p.call_id);
  const call = str(p.call_id);
  if (o.type === "session_meta") {
    const { thread_id: log, end_byte_offset: at } = isObj(p.history_base)
      ? p.history_base
      : {};
    return str(log) && typeof at === "number" ? { base: { log, at } } : {};
  }
  if (o.type === "turn_context") return { context: true };
  if (o.type === "compacted") return { kind: "own", ends: true };
  if (o.type === "event_msg")
    switch (p.type) {
      case "token_count":
        return { ends: isObj(p.info) && isObj(p.info.last_token_usage) };
      case "task_started":
      case "turn_started":
        return { ends: true, turn: true };
      case "task_complete":
      case "turn_complete":
      case "turn_aborted":
        return { ends: true };
      case "thread_rolled_back":
        return { ends: true, undo: Number(p.num_turns) || 0 };
      case "error":
        return str(p.message) ? { kind: "own", ends: true } : undefined;
      case "item_completed":
        return {};
      default:
        return undefined;
    }
  if (o.type !== "response_item") return undefined;
  switch (p.type) {
    case "message":
      return p.role === "assistant"
        ? { kind: "answer", id }
        : { kind: "own", id, ends: true };
    case "reasoning":
      return { kind: "answer", id };
    case "function_call":
    case "custom_tool_call":
    case "local_shell_call":
    case "web_search_call":
      return { kind: "answer", id, call };
    case "function_call_output":
    case "custom_tool_call_output":
    case "local_shell_call_output":
      return { ends: true, output: call };
    default:
      return undefined;
  }
}

export function pickRollout(
  lines: Iterable<LogEntry>,
  { count }: { count: number },
): { lines: PickedLine[]; above: MessagePage["above"] } {
  const picked: (PickedLine & { line: RolloutLine })[] = [];
  /** The topmost message so far: its place in `picked`, and how many there are. */
  let top = -1;
  let messages = 0;
  /** An answer is being read whose pieces may go on above. */
  let open = false;
  let undo = 0;
  let above: MessagePage["above"];
  /** The page is full, and only its first answer's model is still looked for. */
  let far = 0;
  const isModelKnown = () => {
    const answer = picked.findLast(({ line }) => line.kind === "answer");
    return (
      !answer || picked.some(({ line, at }) => line.context && at < answer.at)
    );
  };
  for (const entry of lines) {
    const line = lineOf(entry.text);
    if (!line) continue;
    // A model server can give an id twice (OpenAI's never does): the newest keeps it.
    const isTaken = picked.some(({ id }) => id === line.id);
    const id = isTaken ? `${line.id}@${entry.at}` : line.id;
    const read = { ...entry, id: id ?? `@${entry.at}`, line };
    if (undo) {
      if (line.turn) undo--;
      undo += line.undo ?? 0;
      continue;
    }
    if (line.undo) undo = line.undo;
    if (above) {
      far += entry.text.length;
      if (line.context) picked.push(read);
      if (line.context || far > CONTEXT) break;
      continue;
    }
    if (line.ends) open = false;
    if (line.base) {
      above = { at: line.base.at, line: "", log: line.base.log };
      break;
    }
    if (line.kind && !(open && line.kind === "answer")) {
      if (messages === count) {
        above = { at: picked[top]!.at, line: picked[top]!.id };
        const spare = picked.splice(top + 1);
        if (isModelKnown()) break;
        const context = spare.find((one) => one.line.context);
        if (context) {
          picked.push(context);
          break;
        }
        continue;
      }
      messages++;
    }
    picked.push(read);
    if (line.kind) {
      top = picked.length - 1;
      open = line.kind === "answer";
    }
  }
  return { lines: picked, above };
}
