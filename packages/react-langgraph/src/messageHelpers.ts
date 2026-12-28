import { getUIMessageParentId } from "@assistant-ui/react-langchain/converter";
import {
  getExternalStoreMessages,
  type ThreadMessage,
} from "@assistant-ui/core";
import { scanPendingToolCalls } from "@assistant-ui/core/internal";
import type { LangChainMessage, LangChainToolCall, UIMessage } from "./types";

export const normalizeToolFields = <
  T extends { tool_calls?: unknown; tool_call_chunks?: unknown },
>(
  message: T,
): T => {
  const invalidCalls =
    message.tool_calls !== undefined && !Array.isArray(message.tool_calls);
  const invalidChunks =
    message.tool_call_chunks !== undefined &&
    !Array.isArray(message.tool_call_chunks);
  if (!invalidCalls && !invalidChunks) return message;
  const normalized = { ...message };
  if (invalidCalls) delete normalized.tool_calls;
  if (invalidChunks) delete normalized.tool_call_chunks;
  return normalized;
};

export type PendingToolCallGroup = {
  key: string;
  toolCalls: LangChainToolCall[];
};

const hasToolCallId = (toolCall: LangChainToolCall) =>
  typeof toolCall === "object" && toolCall !== null && Boolean(toolCall.id);

export const pendingToolCallGroupKey = (
  message: Extract<LangChainMessage, { type: "ai" }>,
): string | undefined => {
  if (message.id !== undefined) return `message:${message.id}`;
  const firstToolCallId =
    normalizeToolFields(message).tool_calls?.find(hasToolCallId)?.id;
  if (firstToolCallId !== undefined) return `tool:${firstToolCallId}`;
  return undefined;
};

export const getPendingToolCallGroups = (
  messages: LangChainMessage[],
  resolveGroupKey: (
    message: Extract<LangChainMessage, { type: "ai" }>,
    toolCall: LangChainToolCall,
  ) => string | undefined = pendingToolCallGroupKey,
): PendingToolCallGroup[] => {
  const pendingToolCalls = scanPendingToolCalls(
    messages,
    (message) => {
      if (message.type === "ai") {
        return {
          toolCalls: (normalizeToolFields(message).tool_calls ?? []).flatMap(
            (toolCall) => {
              if (!hasToolCallId(toolCall)) return [];
              const groupKey =
                resolveGroupKey(message, toolCall) ??
                pendingToolCallGroupKey(message);
              return groupKey ? [{ toolCall, groupKey }] : [];
            },
          ),
        };
      }
      if (message.type === "tool") {
        return { toolCallId: message.tool_call_id };
      }
      return undefined;
    },
    ({ toolCall }) => toolCall.id,
  );

  const groups = new Map<string, LangChainToolCall[]>();
  for (const { toolCall, groupKey } of pendingToolCalls.values()) {
    const group = groups.get(groupKey);
    if (group) group.push(toolCall);
    else groups.set(groupKey, [toolCall]);
  }
  return [...groups].map(([key, toolCalls]) => ({ key, toolCalls }));
};

export const getPendingToolCalls = (messages: LangChainMessage[]) =>
  getPendingToolCallGroups(messages).flatMap((group) => group.toolCalls);

export const hasToolResult = (
  messages: LangChainMessage[],
  toolCallId: string,
): boolean =>
  messages.some((m) => m.type === "tool" && m.tool_call_id === toolCallId);

/**
 * Every tool call id that a tool message in the thread answers. Checking
 * several ids belongs here: `hasToolResult` walks the whole thread per id.
 */
export const getToolResultIds = (
  messages: readonly LangChainMessage[],
): Set<string> => {
  const toolResultIds = new Set<string>();
  for (const m of messages) {
    if (m.type === "tool") toolResultIds.add(m.tool_call_id);
  }
  return toolResultIds;
};

export const truncateLangChainMessages = (
  threadMessages: readonly ThreadMessage[],
  parentId: string | null,
): LangChainMessage[] => {
  if (parentId === null) return [];
  const parentIndex = threadMessages.findIndex((m) => m.id === parentId);
  if (parentIndex === -1) return [];
  const truncated: LangChainMessage[] = [];
  for (let i = 0; i <= parentIndex && i < threadMessages.length; i++) {
    truncated.push(
      ...getExternalStoreMessages<LangChainMessage>(threadMessages[i]!),
    );
  }
  return truncated;
};

export const filterUIMessagesBySurvivingIds = (
  uiMessages: readonly UIMessage[],
  survivingMessages: readonly LangChainMessage[],
): UIMessage[] => {
  const survivingIds = new Set<string>();
  for (const m of survivingMessages) {
    if (m.id) survivingIds.add(m.id);
  }
  return uiMessages.filter((ui) => {
    const parentId = getUIMessageParentId(ui);
    // orphans (no parent id) represent global UI, cleared only via delete_ui_message
    if (!parentId) return true;
    return survivingIds.has(parentId);
  });
};
