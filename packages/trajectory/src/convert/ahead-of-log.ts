// What a log doesn't say yet, joined with what it says: an answer that is being written or was just finished, and words
// that were just sent.
import type { Message, MessagePart } from "./message.ts";

const isEnded = ({ status }: { status: string }) =>
  status !== "running" && status !== "unknown";
const wordsOf = (part: MessagePart) =>
  part.type === "text" || part.type === "reasoning" ? part.text : undefined;
/** How much a message says: its parts, the words in them, and its calls: how many there are, have their input, and ended. */
const sizesOf = ({ children }: Message) => {
  const calls = children.filter((part) => part.type === "call");
  return [
    children.length - calls.length,
    children.reduce((sum, part) => sum + (wordsOf(part)?.length ?? 0), 0),
    calls.length,
    calls.filter(({ input }) => Object.keys(input).length > 0).length,
    calls.filter(isEnded).length,
  ];
};
const saysLess = (a: Message, b: Message) => {
  const other = sizesOf(b);
  return sizesOf(a).some((size, i) => size < other[i]!);
};
const hasWordsOf = (a: Message | undefined, b: Message) => {
  const words = a?.children.map(wordsOf);
  return (
    !!words &&
    b.children.every((part) => {
      const one = wordsOf(part);
      return !one || words.includes(one);
    })
  );
};

/**
 * Experimental. Keeps what a log is behind with, for one conversation. Give `put` each message `claudeCodeStream` or
 * `codexStream` returns (undefined too), and a person's words under the id they were sent with, once the agent took them.
 * `join` gives the log's last messages with those: each once, in its place, as whichever says more of it has it; what the
 * log doesn't have stands last, in the order it came. A message is let go once the log says as much, or has an answer
 * that began after it: a log is written in order, so what it lacks by then it will never have (an answer whose
 * connection broke).
 */
export function aheadOfLog(): {
  put(message: Message | undefined): void;
  join(logged: readonly Message[]): Message[];
} {
  /** In the order they began, `n`. */
  let ahead: { message: Message; n: number }[] = [];
  let count = 0;
  /** The stream says that no answer is being written. */
  let isOver = false;
  /** The answer of now: it can change, and be given again, after it was let go. */
  let latest: { message: Message; n: number } | undefined;
  return {
    put(message) {
      isOver = !message;
      if (!message || message === latest?.message) return;
      const known = [...ahead, ...(latest ? [latest] : [])].find(
        (one) => one.message.id === message.id,
      );
      const one = { message, n: known?.n ?? ++count };
      if (message.role === "assistant") latest = one;
      ahead = [...ahead.filter(({ n }) => n !== one.n), one].sort(
        (a, b) => a.n - b.n,
      );
    },
    join(logged) {
      const byId = new Map(logged.map((one) => [one.id, one]));
      const last = logged.findLast(({ role }) => role === "assistant");
      const past =
        ahead.findLast(
          ({ message: { id, role } }) => role === "assistant" && byId.has(id),
        )?.n ?? 0;
      ahead = ahead.filter(({ message, n }) => {
        const said = byId.get(message.id);
        if (said)
          return (
            (message.role === "user" || said === last) &&
            n >= past &&
            saysLess(said, message)
          );
        // an answer of Codex's that began with a call has that call's id in its log
        const isThere =
          isOver && message.role === "assistant" && hasWordsOf(last, message);
        return n > past && !isThere;
      });
      const more = new Map(ahead.map(({ message }) => [message.id, message]));
      return [
        ...logged.map((one) => more.get(one.id) ?? one),
        ...[...more.values()].filter(({ id }) => !byId.has(id)),
      ];
    },
  };
}
