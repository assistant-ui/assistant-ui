import type { MessageStatus } from "@assistant-ui/core";

/**
 * Key in a tool part's `toolMetadata` that marks a call a failed run left open
 * with complete arguments. The tool may have run, so its outcome is unknown.
 * The model never sees `toolMetadata`; it sees the error text below.
 */
const UNKNOWN_OUTCOME_KEY = "assistantUiOutcome";

/** What the model reads for a call whose outcome is unknown. */
export const UNKNOWN_OUTCOME_ERROR_TEXT =
  "The run stopped before this call returned, so it may or may not have run. Check before you repeat it.";

/** The status of a message whose run failed before a call returned. */
export const UNKNOWN_OUTCOME_MESSAGE_STATUS: MessageStatus = {
  type: "incomplete",
  reason: "error",
};

export const withUnknownOutcome = (
  toolMetadata: unknown,
): Record<string, unknown> => ({
  ...(toolMetadata && typeof toolMetadata === "object" ? toolMetadata : {}),
  [UNKNOWN_OUTCOME_KEY]: "unknown",
});

export const hasUnknownOutcome = (part: { toolMetadata?: unknown }) => {
  const { toolMetadata } = part;
  return (
    toolMetadata != null &&
    typeof toolMetadata === "object" &&
    (toolMetadata as Record<string, unknown>)[UNKNOWN_OUTCOME_KEY] === "unknown"
  );
};

/** Whether a run that ended with `status` failed rather than being stopped. */
export const isFailedRunStatus = (status: MessageStatus | undefined) =>
  status?.type === "incomplete" && status.reason !== "cancelled";
