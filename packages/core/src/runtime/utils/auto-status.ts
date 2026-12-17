import type { MessageStatus } from "../../types/message";
import type { ReadonlyJSONValue } from "assistant-stream/utils";
import type { ThreadMessageLike } from "./thread-message-like";
import { hasPendingToolAction } from "../../utils/normalizePartStatus";

type ThreadMessageLikeContentItem = Exclude<
  ThreadMessageLike["content"],
  string
>[number];

const hasRunningNestedReply = (
  part: Extract<ThreadMessageLikeContentItem, { type: "tool-call" }>,
): boolean => {
  const last = part.messages?.at(-1);
  return last?.role === "assistant" && last.status?.type === "running";
};

/** A pending tool call whose nested conversation is still streaming; the outer message stays running until the nested run settles. */
export const isBackgroundToolCall = (
  c: ThreadMessageLikeContentItem,
): boolean =>
  c.type === "tool-call" && c.result === undefined && hasRunningNestedReply(c);

export type ToolCallState = {
  hasInterruptedToolCalls: boolean;
  hasPendingToolCalls: boolean;
  hasBackgroundToolCalls: boolean;
};

// One pass that reads each part's `type` once: parts come in many shapes, so
// that read is megamorphic and runs for every message on every thread update.
export const getToolCallState = (
  content: ThreadMessageLike["content"],
  includeBackground = true,
): ToolCallState => {
  let hasInterruptedToolCalls = false;
  let hasPendingToolCalls = false;
  let hasBackgroundToolCalls = false;
  if (typeof content !== "string") {
    for (const part of content) {
      if (part.type !== "tool-call") continue;
      hasInterruptedToolCalls ||= hasPendingToolAction(part);
      if (part.result === undefined) {
        hasPendingToolCalls = true;
        if (includeBackground) {
          hasBackgroundToolCalls ||= hasRunningNestedReply(part);
        }
      }
    }
  }
  return {
    hasInterruptedToolCalls,
    hasPendingToolCalls,
    hasBackgroundToolCalls,
  };
};

const symbolAutoStatus = Symbol("autoStatus");

const AUTO_STATUS_RUNNING = Object.freeze(
  Object.assign({ type: "running" as const }, { [symbolAutoStatus]: true }),
);
const AUTO_STATUS_COMPLETE = Object.freeze(
  Object.assign(
    {
      type: "complete" as const,
      reason: "unknown" as const,
    },
    { [symbolAutoStatus]: true },
  ),
);
const AUTO_STATUS_CANCELLED = Object.freeze(
  Object.assign(
    {
      type: "incomplete" as const,
      reason: "cancelled" as const,
    },
    { [symbolAutoStatus]: true },
  ),
);

const AUTO_STATUS_PENDING = Object.freeze(
  Object.assign(
    {
      type: "requires-action" as const,
      reason: "tool-calls" as const,
    },
    { [symbolAutoStatus]: true },
  ),
);

const AUTO_STATUS_INTERRUPT = Object.freeze(
  Object.assign(
    {
      type: "requires-action" as const,
      reason: "interrupt" as const,
    },
    { [symbolAutoStatus]: true },
  ),
);

export const isAutoStatus = (status: MessageStatus) =>
  (status as any)[symbolAutoStatus] === true;

export const getAutoStatus = (
  isLast: boolean,
  isRunning: boolean,
  hasInterruptedToolCalls: boolean,
  hasPendingToolCalls: boolean,
  error?: ReadonlyJSONValue,
  isCancelled?: boolean,
  hasBackgroundToolCalls?: boolean,
): MessageStatus => {
  if (isLast && error !== undefined && error !== null) {
    return Object.assign(
      {
        type: "incomplete" as const,
        reason: "error" as const,
        error: error,
      },
      { [symbolAutoStatus]: true },
    );
  }

  return isLast && isRunning
    ? AUTO_STATUS_RUNNING
    : hasInterruptedToolCalls
      ? AUTO_STATUS_INTERRUPT
      : hasBackgroundToolCalls && !isCancelled
        ? AUTO_STATUS_RUNNING
        : hasPendingToolCalls
          ? AUTO_STATUS_PENDING
          : isCancelled
            ? AUTO_STATUS_CANCELLED
            : AUTO_STATUS_COMPLETE;
};

/** Status for a message entering the repository: the nested conversation is not being fed here, so it never keeps the message running. */
export const getRepositoryContentAutoStatus = (
  content: ThreadMessageLike["content"],
): MessageStatus => {
  const { hasInterruptedToolCalls, hasPendingToolCalls } = getToolCallState(
    content,
    false,
  );
  return getAutoStatus(
    false,
    false,
    hasInterruptedToolCalls,
    hasPendingToolCalls,
  );
};

export const getContentAutoStatus = (
  content: ThreadMessageLike["content"],
  isLast: boolean,
  isRunning: boolean,
): MessageStatus => {
  const {
    hasInterruptedToolCalls,
    hasPendingToolCalls,
    hasBackgroundToolCalls,
  } = getToolCallState(content);
  return getAutoStatus(
    isLast,
    isRunning,
    hasInterruptedToolCalls,
    hasPendingToolCalls,
    undefined,
    undefined,
    hasBackgroundToolCalls,
  );
};
