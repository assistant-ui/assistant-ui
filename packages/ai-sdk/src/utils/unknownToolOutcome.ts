import type { MessageStatus } from "@assistant-ui/core";

/**
 * What the model reads for a backend call that a failed run left open with
 * complete arguments. The backend may have run it, so its outcome is unknown.
 * The text is also the marker: a stored `output-error` part with exactly this
 * text is read back as interrupted, so no other field is needed.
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

/** Whether a run that ended with `status` failed rather than being stopped. */
export const isFailedRunStatus = (status: MessageStatus | undefined) =>
  status?.type === "incomplete" && status.reason !== "cancelled";
