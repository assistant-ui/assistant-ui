import type { MessageStatus } from "@assistant-ui/core";

// The prefix survives AI SDK validation and storage without adding tool metadata to non-MCP calls.
const UNKNOWN_OUTCOME_PREFIX = "[assistant-ui:unknown-outcome] ";

export const UNKNOWN_OUTCOME_ERROR_TEXT =
  UNKNOWN_OUTCOME_PREFIX +
  "The run stopped before this call returned, so it may or may not have run. Check before you repeat it.";

export const UNKNOWN_OUTCOME_MESSAGE_STATUS: MessageStatus = {
  type: "incomplete",
  reason: "other",
};

export const hasUnknownOutcome = (part: {
  state: string;
  errorText?: unknown;
}) =>
  part.state === "output-error" &&
  typeof part.errorText === "string" &&
  part.errorText.startsWith(UNKNOWN_OUTCOME_PREFIX);
