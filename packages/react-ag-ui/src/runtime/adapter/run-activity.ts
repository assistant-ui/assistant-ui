import { isMcpAppUri } from "@assistant-ui/core";
import {
  applyA2uiOperations,
  surfaceToPresentToolCall,
  type A2uiSurfaceState,
} from "@assistant-ui/generative-ui/a2ui";
import jsonpatch, { type Operation } from "fast-json-patch";
import {
  A2UI_SURFACE_ACTIVITY_TYPE,
  MCP_APPS_ACTIVITY_TYPE,
  type AgUiEvent,
} from "../types";
import {
  ROOT_SCOPE,
  scopeOf,
  partKey,
  type RunMessageContext,
} from "./run-message-buffer";
import { isPlainObject, type ToolCallState } from "./run-tool-calls";

export function handleActivitySnapshot(
  message: RunMessageContext,
  event: Extract<AgUiEvent, { type: "ACTIVITY_SNAPSHOT" }>,
) {
  if (event.activityType === A2UI_SURFACE_ACTIVITY_TYPE) {
    return handleA2uiActivitySnapshot(message, event);
  }
  if (event.activityType !== MCP_APPS_ACTIVITY_TYPE) {
    return handleDataActivitySnapshot(message, event);
  }
  const activityScope = scopeOf(event);
  const toolCallId = event.content.toolCallId;
  const fallbackId =
    message.buffer.lastResolvedToolCallIdByScope.get(activityScope);
  const entry =
    typeof toolCallId === "string"
      ? message.buffer.toolCalls.get(toolCallId)
      : fallbackId
        ? message.buffer.toolCalls.get(fallbackId)
        : undefined;
  const resourceUri = event.content.resourceUri;
  if (entry && typeof resourceUri === "string" && isMcpAppUri(resourceUri)) {
    entry.mcpAppResourceUri = resourceUri;
    const id = event.content.serverId;
    const hash = event.content.serverHash;
    if (typeof id === "string" && id.length > 0) {
      entry.mcpAppServerId = id;
    } else if (typeof hash === "string" && hash.length > 0) {
      entry.mcpAppServerId = hash;
    }
    const result = event.content.result;
    if (isPlainObject(result)) {
      if (entry.result !== undefined && entry.modelContent === undefined) {
        entry.modelContent = [
          {
            type: "text",
            text:
              typeof entry.result === "string"
                ? entry.result
                : JSON.stringify(entry.result),
          },
        ];
      }
      entry.result = result;
      entry.snapshotResultApplied = true;
      if (typeof result.isError === "boolean") {
        entry.isError = result.isError;
      }
    }
    message.emit();
  }
}

export function handleActivityDelta(
  message: RunMessageContext,
  event: Extract<AgUiEvent, { type: "ACTIVITY_DELTA" }>,
): void {
  const scope = scopeOf(event);
  const existing = message.buffer.activityParts.get(
    partKey(scope, `message:${event.messageId}`),
  );
  if (!existing) {
    message.logger.debug?.("[agui] activity delta has no snapshot", event);
    return;
  }
  if (event.patch.length === 0) return;
  try {
    const result = jsonpatch.applyPatch(
      existing.value,
      event.patch as Operation[],
      /* validateOperation */ true,
      /* mutateDocument */ false,
    );
    if (!isPlainObject(result.newDocument)) {
      message.logger.debug?.(
        "[agui] activity delta produced non-object content",
        event,
      );
      return;
    }
    existing.name = `agui-activity/${event.activityType}`;
    existing.value = result.newDocument;
    message.emit();
  } catch (error) {
    message.logger.error?.("[agui] failed to apply activity delta", error);
  }
}

function handleA2uiActivitySnapshot(
  message: RunMessageContext,
  event: Extract<AgUiEvent, { type: "ACTIVITY_SNAPSHOT" }>,
): void {
  const operations = event.content["a2ui_operations"];
  if (!Array.isArray(operations)) return;

  const messageId = event.messageId ?? "a2ui:anonymous";
  if (event.replace === false && message.buffer.a2uiBuckets.has(messageId))
    return;

  const { state, warnings } = applyA2uiOperations(new Map(), operations);
  for (const warning of warnings) {
    message.logger.debug("[agui] a2ui operation warning", warning);
  }
  message.buffer.a2uiBuckets.delete(messageId);
  message.buffer.a2uiBuckets.set(messageId, state);
  synthesizeA2uiToolCalls(message);
  message.emit();
}

function handleDataActivitySnapshot(
  message: RunMessageContext,
  event: Extract<AgUiEvent, { type: "ACTIVITY_SNAPSHOT" }>,
): void {
  const scope = scopeOf(event);
  const key = partKey(
    scope,
    event.messageId !== undefined
      ? `message:${event.messageId}`
      : `type:${event.activityType}`,
  );
  const existing = message.buffer.activityParts.get(key);
  if (existing) {
    if (event.replace === false) return;
    existing.name = `agui-activity/${event.activityType}`;
    existing.value = event.content;
  } else {
    const part =
      scope === ROOT_SCOPE
        ? {
            kind: "data" as const,
            name: `agui-activity/${event.activityType}`,
            value: event.content,
          }
        : {
            kind: "data" as const,
            name: `agui-activity/${event.activityType}`,
            value: event.content,
            subagentRunId: scope,
          };
    message.buffer.activityParts.set(key, part);
    message.buffer.partOrder.push(part);
    message.buffer.activeTextMessageIdByScope.delete(scope);
  }
  message.emit();
}

function synthesizeA2uiToolCalls(message: RunMessageContext): void {
  const surfaces = new Map<string, A2uiSurfaceState>();

  for (const bucket of message.buffer.a2uiBuckets.values()) {
    for (const [surfaceId, surface] of bucket) {
      surfaces.set(surfaceId, surface);
    }
  }

  const activeToolCallIds = new Set<string>();
  for (const [surfaceId, surface] of surfaces) {
    const { toolCall, warnings } = surfaceToPresentToolCall(surfaceId, surface);
    for (const warning of warnings) {
      message.logger.debug("[agui] a2ui surface conversion warning", warning);
    }
    if (!toolCall) continue;

    const { toolCallId } = toolCall;

    activeToolCallIds.add(toolCallId);

    const entry: ToolCallState = {
      toolCallId: toolCall.toolCallId,
      toolCallName: toolCall.toolName,
      argsText: toolCall.argsText,
      parsedArgs: toolCall.args,
      result: toolCall.result,
      isError: undefined,
      artifact: toolCall.artifact,
      snapshotResultApplied: false,
    };
    if (!message.buffer.toolCalls.has(toolCallId)) {
      message.buffer.partOrder.push({ kind: "tool-call", toolCallId });
    }
    message.buffer.nestingMemo = undefined;
    message.buffer.toolCalls.set(toolCallId, entry);
    message.buffer.a2uiToolCallIds.add(toolCallId);
  }

  for (const toolCallId of message.buffer.a2uiToolCallIds) {
    if (activeToolCallIds.has(toolCallId)) continue;
    message.buffer.nestingMemo = undefined;
    message.buffer.toolCalls.delete(toolCallId);
    const partIndex = message.buffer.partOrder.findIndex(
      (part) => part.kind === "tool-call" && part.toolCallId === toolCallId,
    );
    if (partIndex !== -1) message.buffer.partOrder.splice(partIndex, 1);
    message.buffer.a2uiToolCallIds.delete(toolCallId);
  }
}
