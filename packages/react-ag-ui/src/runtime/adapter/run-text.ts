import type { AgUiEvent } from "../types";
import {
  partKey,
  ROOT_SCOPE,
  type MessageBuffer,
  type RunMessageContext,
} from "./run-message-buffer";
import { applySnapshotToolArgs } from "./run-tool-calls";

export function applyMessagesSnapshot(
  buffers: MessageBuffer[],
  pendingSnapshotText: Map<string, string>,
  messages: Extract<AgUiEvent, { type: "MESSAGES_SNAPSHOT" }>["messages"],
) {
  pendingSnapshotText.clear();
  for (const message of messages) {
    if (message?.role !== "assistant") continue;
    if (typeof message.content === "string") {
      const part = buffers
        .map((buffer) => buffer.textParts.get(message.id))
        .find((entry) => entry !== undefined);
      if (part) part.buffer = message.content;
      else pendingSnapshotText.set(message.id, message.content);
    }
    // A call the stream opened without args takes the record's, so the
    // message it stays on matches what a reload would show.
    for (const call of Array.isArray(message.toolCalls)
      ? message.toolCalls
      : []) {
      const args = call?.function?.arguments;
      if (typeof args !== "string" || args.length === 0) continue;
      for (const buffer of buffers) {
        const entry = buffer.toolCalls.get(call.id);
        if (entry === undefined || entry.argsText !== "") continue;
        applySnapshotToolArgs(entry, args);
      }
    }
  }
}

function generateTextKey(buffer: MessageBuffer): string {
  buffer.textPartCounter += 1;
  return `text-${buffer.textPartCounter}`;
}

export function startTextMessage(
  message: RunMessageContext,
  scope: string,
  messageId?: string,
): string {
  const id = messageId ?? generateTextKey(message.buffer);
  const key = ensureTextPart(message.buffer, scope, id);
  if (scope === ROOT_SCOPE && messageId) {
    const snapshotText = message.pendingSnapshotText.get(messageId);
    const part = message.buffer.textParts.get(key);
    if (snapshotText !== undefined && part) {
      part.buffer = snapshotText;
      message.pendingSnapshotText.delete(messageId);
    }
  }
  message.buffer.activeTextMessageIdByScope.set(scope, key);
  return key;
}

export function resolveTextMessageId(
  message: RunMessageContext,
  scope: string,
  messageId?: string,
): string {
  if (messageId) {
    return startTextMessage(message, scope, messageId);
  }

  const active = message.buffer.activeTextMessageIdByScope.get(scope);
  if (active) {
    return active;
  }

  const key = ensureTextPart(
    message.buffer,
    scope,
    generateTextKey(message.buffer),
  );
  message.buffer.activeTextMessageIdByScope.set(scope, key);
  return key;
}

function ensureTextPart(
  buffer: MessageBuffer,
  scope: string,
  id: string,
): string {
  const key = partKey(scope, id);
  if (!buffer.textParts.has(key)) {
    buffer.textParts.set(key, { buffer: "" });
    if (
      !buffer.partOrder.some((part) => part.kind === "text" && part.key === key)
    ) {
      buffer.partOrder.push(
        scope === ROOT_SCOPE
          ? { kind: "text", key }
          : { kind: "text", key, subagentRunId: scope },
      );
    }
  }
  return key;
}

export function appendText(
  buffer: MessageBuffer,
  id: string,
  delta: string,
): void {
  const entry = buffer.textParts.get(id);
  if (!entry) return;
  entry.buffer += delta;
}
