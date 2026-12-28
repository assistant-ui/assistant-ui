import {
  A2UI_SURFACE_ACTIVITY_TYPE,
  MCP_APPS_ACTIVITY_TYPE,
  type AgUiEvent,
} from "../types";
import {
  a2uiBucketKey,
  type MessageBuffer,
  type RunMessageContext,
} from "./run-message-buffer";

export function buffers(messages: RunMessageContext): MessageBuffer[] {
  return [messages.current, ...messages.retained.values()];
}

function ownerForToolCall(
  messages: RunMessageContext,
  toolCallId: unknown,
): MessageBuffer | undefined {
  if (typeof toolCallId !== "string") return undefined;
  return buffers(messages).find((buffer) => buffer.toolCalls.has(toolCallId));
}

function ownerForSubagent(
  messages: RunMessageContext,
  subagentRunId: string,
): MessageBuffer {
  return (
    buffers(messages).find((buffer) =>
      buffer.subagentRuns.has(subagentRunId),
    ) ?? messages.current
  );
}

function ownerForActivity(
  messages: RunMessageContext,
  event: {
    messageId?: string;
    subagentRunId?: string;
  },
): MessageBuffer {
  if (event.subagentRunId !== undefined)
    return ownerForSubagent(messages, event.subagentRunId);
  if (event.messageId === undefined) return messages.current;
  const key = `message:${event.messageId}`;
  return (
    buffers(messages).find((buffer) => buffer.activityParts.has(key)) ??
    messages.current
  );
}

export function ownerOf(
  messages: RunMessageContext,
  event: AgUiEvent,
  ownerForMessage: (messageId: string | undefined) => MessageBuffer,
): MessageBuffer {
  switch (event.type) {
    case "TEXT_MESSAGE_START":
    case "TEXT_MESSAGE_CONTENT":
    case "TEXT_MESSAGE_END":
      return event.subagentRunId !== undefined
        ? ownerForSubagent(messages, event.subagentRunId)
        : ownerForMessage(event.messageId);
    case "TOOL_CALL_START":
      return event.subagentRunId !== undefined
        ? ownerForSubagent(messages, event.subagentRunId)
        : ownerForMessage(event.parentMessageId);
    case "TOOL_CALL_ARGS":
    case "TOOL_CALL_END":
    case "TOOL_CALL_RESULT":
      return (
        ownerForToolCall(messages, event.toolCallId) ??
        (event.subagentRunId !== undefined
          ? ownerForSubagent(messages, event.subagentRunId)
          : messages.current)
      );
    case "SUBAGENT_STARTED": {
      const existing = buffers(messages).find((buffer) =>
        buffer.subagentRuns.has(event.subagentRunId),
      );
      if (existing) return existing;
      if (event.parentToolCallId !== undefined) {
        const owner = ownerForToolCall(messages, event.parentToolCallId);
        if (owner) return owner;
      }
      if (event.parentSubagentRunId !== undefined)
        return ownerForSubagent(messages, event.parentSubagentRunId);
      return ownerForMessage(event.parentMessageId);
    }
    case "SUBAGENT_FINISHED":
    case "SUBAGENT_ERROR":
      return ownerForSubagent(messages, event.subagentRunId);
    case "CUSTOM":
      return event.subagentRunId === undefined
        ? messages.current
        : ownerForSubagent(messages, event.subagentRunId);
    case "ACTIVITY_SNAPSHOT":
      if (event.activityType === MCP_APPS_ACTIVITY_TYPE) {
        const owner = ownerForToolCall(messages, event.content.toolCallId);
        if (owner) return owner;
      }
      if (event.activityType === A2UI_SURFACE_ACTIVITY_TYPE) {
        if (event.messageId !== undefined) {
          const key = a2uiBucketKey(event.subagentRunId, event.messageId);
          const owner = buffers(messages).find((buffer) =>
            buffer.a2uiBuckets.has(key),
          );
          if (owner) return owner;
        }
        return event.subagentRunId === undefined
          ? messages.current
          : ownerForSubagent(messages, event.subagentRunId);
      }
      return ownerForActivity(messages, event);
    case "ACTIVITY_DELTA":
      return ownerForActivity(messages, event);
    case "REASONING_START":
    case "REASONING_MESSAGE_START":
    case "REASONING_MESSAGE_CONTENT":
    case "REASONING_MESSAGE_END":
    case "REASONING_END":
    case "REASONING_ENCRYPTED_VALUE": {
      if (event.subagentRunId !== undefined)
        return ownerForSubagent(messages, event.subagentRunId);
      const id =
        event.type === "REASONING_ENCRYPTED_VALUE"
          ? event.entityId
          : event.messageId;
      return (
        buffers(messages).find(
          (buffer) =>
            buffer.reasoningParts.has(id) ||
            buffer.hiddenReasoningIds.has(id) ||
            (event.type === "REASONING_ENCRYPTED_VALUE" &&
              (buffer.toolCalls.has(id) ||
                Array.from(buffer.toolCalls.values()).some(
                  (call) => call.toolMessageId === id,
                ))),
        ) ?? messages.current
      );
    }
    default:
      return messages.current;
  }
}
