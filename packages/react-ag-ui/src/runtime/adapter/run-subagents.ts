import type { AgUiEvent } from "../types";
import type { MessageBuffer } from "./run-message-buffer";

export function applySubagentEvent(
  buffer: MessageBuffer,
  event: Extract<
    AgUiEvent,
    { type: "SUBAGENT_STARTED" | "SUBAGENT_FINISHED" | "SUBAGENT_ERROR" }
  >,
) {
  switch (event.type) {
    case "SUBAGENT_STARTED": {
      // A suspended subagent is re-announced with the same id on resume, so
      // a repeat is a continuation: it may refresh the descriptive fields
      // and reopen the status, but re-parenting an established run would
      // move its already-rendered output to a different tool call.
      const existing = buffer.subagentRuns.get(event.subagentRunId);
      if (existing) {
        existing.name = event.name;
        if (event.description !== undefined)
          existing.description = event.description;
        existing.status = { type: "running" };
        return;
      }
      buffer.nestingMemo = undefined;
      buffer.subagentRuns.set(event.subagentRunId, {
        subagentRunId: event.subagentRunId,
        name: event.name,
        ...(event.description !== undefined
          ? { description: event.description }
          : {}),
        ...(event.parentSubagentRunId !== undefined
          ? { parentSubagentRunId: event.parentSubagentRunId }
          : {}),
        ...(event.parentToolCallId !== undefined
          ? { parentToolCallId: event.parentToolCallId }
          : {}),
        ...(event.parentMessageId !== undefined
          ? { parentMessageId: event.parentMessageId }
          : {}),
        createdAt: new Date(),
        status: { type: "running" },
      });
      return;
    }
    case "SUBAGENT_FINISHED": {
      const run = buffer.subagentRuns.get(event.subagentRunId);
      if (run) {
        run.status =
          event.outcome?.type === "suspended"
            ? { type: "requires-action", reason: "interrupt" }
            : { type: "complete", reason: "unknown" };
        if (event.result !== undefined) run.result = event.result;
        if (event.outcome?.type === "suspended" && event.outcome.interruptIds)
          run.interruptIds = event.outcome.interruptIds;
      }
      return;
    }
    case "SUBAGENT_ERROR": {
      const run = buffer.subagentRuns.get(event.subagentRunId);
      if (run) {
        run.status = {
          type: "incomplete",
          reason: "error",
          ...(event.message !== undefined ? { error: event.message } : {}),
        };
        if (event.code !== undefined) run.errorCode = event.code;
      }
      return;
    }
  }
}
