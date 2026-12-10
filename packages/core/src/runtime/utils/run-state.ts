import type { ThreadMessage } from "../../types/message";

/**
 * Where the reply to a thread's last message stands: `in-progress` while
 * this tab runs it or another tab or session drives it, `interrupted` once a
 * run another tab or session drove stopped before it stored anything.
 */
export type ThreadRunState = "in-progress" | "interrupted";

/**
 * Where a stored reply's run stands when another tab or session drove it:
 * `in-progress` while that run still heartbeats, `stale` once it stopped
 * before writing anything. Undefined for every other message, including one
 * whose run stopped after it wrote content: that one reads as a plain error.
 */
export type MessageRunState = "stale" | "in-progress";

const RUN_STATES: Readonly<Record<string, MessageRunState>> = {
  run_stale: "stale",
  run_in_progress: "in-progress",
};

/** Whether a reply has nothing to show: no parts, or only blank text and reasoning. */
export const isEmptyReply = (message: Pick<ThreadMessage, "content">) =>
  message.content.every(
    (part) =>
      (part.type === "text" || part.type === "reasoning") &&
      part.text.trim() === "",
  );

export const getMessageRunState = (
  message: Pick<ThreadMessage, "role" | "status" | "content">,
): MessageRunState | undefined => {
  if (message.role !== "assistant") return undefined;
  const status = message.status;
  if (status?.type !== "incomplete" || status.reason !== "error") return;
  const error = status.error;
  if (typeof error !== "object" || error === null || Array.isArray(error))
    return;
  const code = (error as { code?: unknown }).code;
  const state = typeof code === "string" ? RUN_STATES[code] : undefined;
  return state === "stale" && !isEmptyReply(message) ? undefined : state;
};

/**
 * `replyState` is what a history adapter that tracks runs reports for a last
 * message that is the user's, before the run answering it stored a reply.
 */
export const getThreadRunState = (
  isRunning: boolean,
  messages: readonly Pick<ThreadMessage, "role" | "status" | "content">[],
  replyState: ThreadRunState | undefined,
): ThreadRunState | undefined => {
  if (isRunning) return "in-progress";
  const last = messages.at(-1);
  if (last?.role === "user") return replyState;
  const state = last && getMessageRunState(last);
  return state === "stale" ? "interrupted" : state;
};
