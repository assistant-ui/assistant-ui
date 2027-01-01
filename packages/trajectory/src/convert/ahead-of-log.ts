// What a log doesn't say yet, joined with what it says: an answer that is being written or was just finished, and words
// that were just sent.
import type { Message } from "./message.ts";

const isEnded = ({ status }: { status: string }) =>
  status !== "running" && status !== "unknown";
/** How much a message says: its parts, and how many of its calls ended. */
const sizeOf = ({ children }: Message) => ({
  parts: children.filter(({ type }) => type !== "call").length,
  calls: children.filter(({ type }) => type === "call").length,
  ended: children.filter((part) => part.type === "call" && isEnded(part))
    .length,
});
const saysLess = (a: Message, b: Message) => {
  const [one, other] = [sizeOf(a), sizeOf(b)];
  return (
    one.parts < other.parts ||
    one.calls < other.calls ||
    one.ended < other.ended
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
  /** The answer of now: it can change, and be given again, after it was let go. */
  let latest: { message: Message; n: number } | undefined;
  return {
    put(message) {
      if (!message)
        ahead = ahead.filter((one) => one.message.role !== "assistant");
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
      const past =
        ahead.findLast(
          ({ message: { id, role } }) => role === "assistant" && byId.has(id),
        )?.n ?? 0;
      ahead = ahead.filter(({ message, n }) => {
        const said = byId.get(message.id);
        return said ? n >= past && saysLess(said, message) : n > past;
      });
      const more = new Map(ahead.map(({ message }) => [message.id, message]));
      return [
        ...logged.map((one) => more.get(one.id) ?? one),
        ...[...more.values()].filter(({ id }) => !byId.has(id)),
      ];
    },
  };
}
