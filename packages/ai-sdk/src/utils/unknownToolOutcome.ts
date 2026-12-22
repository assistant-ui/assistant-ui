import type { MessageStatus } from "@assistant-ui/core";

/**
 * What the model reads for a backend call that a failed run left open with
 * complete arguments. The backend may have run it, so its outcome is unknown.
 * The text is also the marker: a stored `output-error` part with exactly this
 * text is read back as interrupted, so no other field is needed.
 *
 * Frozen: stored threads match this exact string. Rewording it turns their
 * interrupted calls into failed ones; keep the old text matched if it changes.
 */
export const UNKNOWN_OUTCOME_ERROR_TEXT =
  "The run stopped before this call returned, so it may or may not have run. Check before you repeat it.";

/**
 * The status of a message holding such a call. `incomplete` keeps the call
 * interrupted; `other`, not `error`, keeps the message's error box closed once
 * the run's own error has been cleared.
 */
export const UNKNOWN_OUTCOME_MESSAGE_STATUS: MessageStatus = {
  type: "incomplete",
  reason: "other",
};

export const hasUnknownOutcome = (part: {
  state?: unknown;
  errorText?: unknown;
}) =>
  part.state === "output-error" &&
  part.errorText === UNKNOWN_OUTCOME_ERROR_TEXT;

/**
 * Ids of the messages that hold such a call, and, when consecutive assistant
 * messages join, of the assistant messages right after each of them. A joined
 * thread message takes the status of the last one, so a message the host
 * stages after the failed one carries the status too.
 */
export const getUnknownOutcomeMessageIds = (
  messages: readonly {
    id: string;
    role: string;
    parts?: readonly unknown[] | undefined;
  }[],
  joinsAssistantMessages: boolean,
): string[] => {
  const ids: string[] = [];
  let inGroup = false;
  for (const message of messages) {
    if (message.role !== "assistant") {
      inGroup = false;
      continue;
    }
    if (!joinsAssistantMessages) inGroup = false;
    if (
      !inGroup &&
      message.parts?.some(
        (part) =>
          part != null &&
          typeof part === "object" &&
          hasUnknownOutcome(part as { state?: unknown; errorText?: unknown }),
      )
    )
      inGroup = true;
    if (inGroup) ids.push(message.id);
  }
  return ids;
};

/** Whether a run that ended with `status` was stopped by the user. */
export const isStoppedRunStatus = (status: MessageStatus | undefined) =>
  status?.type === "incomplete" && status.reason === "cancelled";

/** Whether a run that ended with `status` failed rather than being stopped. */
export const isFailedRunStatus = (status: MessageStatus | undefined) =>
  status?.type === "incomplete" && status.reason !== "cancelled";
