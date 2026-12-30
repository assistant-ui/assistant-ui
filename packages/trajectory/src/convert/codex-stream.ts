// The answer Codex is writing, from its app-server's notifications, before its rollout has it. The message has the id
// readMessages gives it once the rollout does: that of the answer's first item.
import { timeOf } from "./codex.ts";
import type { Message } from "./message.ts";

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/**
 * The items after which the model is asked again, so that what it says next is another answer: the rollout has an
 * output, or a message of its own, for each (`ends` in read-codex.ts). A hosted web search and anything unknown stay
 * inside the answer, as they do there.
 */
const ENDS = new Set([
  "userMessage",
  "functionCallOutput",
  "commandExecution",
  "fileChange",
  "mcpToolCall",
  "dynamicToolCall",
  "collabAgentToolCall",
  "imageView",
  "contextCompaction",
]);

/** More parts than a reasoning's summary has; an index beyond it is nobody's. */
const MAX_PARTS = 1_000;

interface Piece {
  type: "text" | "reasoning";
  id: string;
  /** A text is one; a reasoning's summary comes in several. */
  texts: string[];
}

const pieceOf = (item: Record<string, unknown>): Piece | undefined => {
  const id = str(item.id);
  if (id === undefined) return undefined;
  if (item.type === "agentMessage")
    return { type: "text", id, texts: [str(item.text) ?? ""] };
  if (item.type !== "reasoning") return undefined;
  const summary = Array.isArray(item.summary) ? item.summary : [];
  return { type: "reasoning", id, texts: summary.map((s) => str(s) ?? "") };
};

/**
 * Follows one thread: give `push` each of its app-server notifications, in order. It returns the answer being written,
 * which stays until the next one begins or the turn ends, so the rollout can take over; undefined when there is none.
 */
export function codexStream(): {
  push(notification: { method: string; params?: unknown }): Message | undefined;
} {
  let pieces: Piece[] = [];
  let at: string | undefined;
  /** What comes next still belongs to the answer. */
  let isOpen = false;

  const put = (piece: Piece) => {
    if (!isOpen) pieces = [];
    isOpen = true;
    const i = pieces.findIndex(({ id }) => id === piece.id);
    if (i < 0) pieces.push(piece);
    else pieces[i] = piece;
  };

  return {
    push({ method, params }) {
      const p = isObj(params) ? params : {};
      const item = isObj(p.item) ? p.item : {};
      const piece = pieceOf(item);
      const growing = pieces.find(({ id }) => id === p.itemId);
      const delta = str(p.delta);
      if (method === "turn/started" || method === "turn/completed") {
        pieces = [];
        isOpen = false;
      } else if (method === "thread/tokenUsage/updated") isOpen = false;
      else if (method === "item/started" && piece) {
        if (!isOpen) at = timeOf(item.startedAtMs) ?? timeOf(p.startedAtMs);
        put(piece);
      } else if (method === "item/started") {
        if (ENDS.has(str(item.type) ?? "")) isOpen = false;
      } else if (method === "item/completed" && piece) {
        const i = pieces.findIndex(({ id }) => id === piece.id);
        if (i >= 0) pieces[i] = piece;
      } else if (growing && delta !== undefined) {
        const part =
          method === "item/agentMessage/delta"
            ? 0
            : method === "item/reasoning/summaryTextDelta"
              ? p.summaryIndex
              : undefined;
        if (
          typeof part === "number" &&
          Number.isInteger(part) &&
          part >= 0 &&
          part < MAX_PARTS
        ) {
          while (growing.texts.length <= part) growing.texts.push("");
          growing.texts[part] += delta;
        }
      }
      if (!pieces.length) return undefined;
      return {
        type: "message",
        id: pieces[0]!.id,
        role: "assistant",
        status: "streaming",
        harness: "codex",
        ...(at && { at }),
        children: pieces.flatMap(({ type, texts }) => {
          const text = texts.filter(Boolean).join("\n");
          return text ? [{ type, text }] : [];
        }),
      };
    },
  };
}
