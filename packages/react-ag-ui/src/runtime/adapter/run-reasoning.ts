import type { MessagePartTiming } from "@assistant-ui/core";
import type { AgUiEvent } from "../types";
import {
  ROOT_SCOPE,
  scopeOf,
  partKey,
  type MessageBuffer,
  type RunMessageContext,
} from "./run-message-buffer";

export function takeTrailingReasoning(buffer: MessageBuffer) {
  const parts: {
    key: string;
    entry: { buffer: string; timing?: MessagePartTiming };
    signature: string | undefined;
    signatureId: string | undefined;
    reasoningId: string | undefined;
  }[] = [];
  let last = buffer.partOrder.at(-1);
  while (
    last?.kind === "reasoning" &&
    last.subagentRunId === undefined &&
    last !== buffer.lastReasoningBeforeToolCall
  ) {
    buffer.partOrder.pop();
    parts.unshift({
      key: last.key,
      entry: buffer.reasoningParts.get(last.key) ?? { buffer: "" },
      signature: buffer.reasoningSignatures.get(last.key),
      signatureId: buffer.reasoningSignatureIds.get(last.key),
      reasoningId: buffer.reasoningMessageIds.get(last.key),
    });
    buffer.reasoningParts.delete(last.key);
    buffer.reasoningSignatures.delete(last.key);
    buffer.reasoningSignatureIds.delete(last.key);
    buffer.reasoningMessageIds.delete(last.key);
    buffer.stepOpeningReasoning.delete(last.key);
    last = buffer.partOrder.at(-1);
  }
  const activeKey = buffer.activeReasoningKeyByScope.get(ROOT_SCOPE);
  const movedActiveKey =
    activeKey !== undefined && parts.some((part) => part.key === activeKey)
      ? activeKey
      : undefined;
  if (movedActiveKey !== undefined) {
    buffer.activeReasoningKeyByScope.delete(ROOT_SCOPE);
  }
  const cut = buffer.partOrder.length;
  const hiddenSignatures = Array.from(buffer.hiddenSignatures).filter(
    ([id]) => buffer.hiddenSignatureAnchors.get(id)! >= cut,
  );
  for (const [id] of hiddenSignatures) {
    buffer.hiddenSignatures.delete(id);
    buffer.hiddenSignatureAnchors.delete(id);
  }
  const hiddenBlockIds = Array.from(buffer.hiddenBlockAnchors)
    .filter(([, anchor]) => anchor >= cut)
    .map(([id]) => id);
  for (const id of hiddenBlockIds) {
    buffer.hiddenReasoningIds.delete(id);
    buffer.hiddenBlockAnchors.delete(id);
    buffer.stepOpeningReasoning.delete(id);
  }
  const hiddenActiveReasoningId =
    buffer.hiddenActiveReasoningId !== undefined &&
    hiddenBlockIds.includes(buffer.hiddenActiveReasoningId)
      ? buffer.hiddenActiveReasoningId
      : undefined;
  if (hiddenActiveReasoningId !== undefined) {
    buffer.hiddenActiveReasoningId = undefined;
  }
  return {
    parts,
    activeKey: movedActiveKey,
    hiddenSignatures,
    hiddenBlockIds,
    hiddenActiveReasoningId,
  };
}

export function restoreReasoning(
  buffer: MessageBuffer,
  carried: ReturnType<typeof takeTrailingReasoning>,
): void {
  for (const part of carried.parts) {
    buffer.partOrder.push({ kind: "reasoning", key: part.key });
    buffer.reasoningParts.set(part.key, part.entry);
    if (part.signature !== undefined)
      buffer.reasoningSignatures.set(part.key, part.signature);
    if (part.signatureId !== undefined)
      buffer.reasoningSignatureIds.set(part.key, part.signatureId);
    if (part.reasoningId !== undefined)
      buffer.reasoningMessageIds.set(part.key, part.reasoningId);
  }
  if (
    carried.activeKey !== undefined &&
    buffer.reasoningParts.has(carried.activeKey)
  ) {
    buffer.activeReasoningKeyByScope.set(ROOT_SCOPE, carried.activeKey);
  }
  for (const [id, encryptedValue] of carried.hiddenSignatures) {
    buffer.hiddenSignatures.set(id, encryptedValue);
    buffer.hiddenSignatureAnchors.set(id, 0);
  }
  for (const id of carried.hiddenBlockIds) {
    buffer.hiddenReasoningIds.add(id);
    buffer.hiddenBlockAnchors.set(id, 0);
  }
  buffer.hiddenActiveReasoningId = carried.hiddenActiveReasoningId;
}

export function handleReasoningStart(
  message: RunMessageContext,
  scope: string,
  messageId: string,
  isMessageId = false,
  timestamp?: number,
): void {
  const followsToolResult = () => {
    const last = message.buffer.partOrder.findLast((part) =>
      part.kind === "tool-call"
        ? message.buffer.toolCalls.get(part.toolCallId)?.subagentRunId ===
          undefined
        : (part.kind === "text" || part.kind === "reasoning") &&
          part.subagentRunId === undefined,
    );
    if (last?.kind !== "tool-call") return false;
    return message.buffer.toolCalls.get(last.toolCallId)?.result !== undefined;
  };
  if (!message.showThinking) {
    if (scope !== ROOT_SCOPE) return;
    const anchor = message.buffer.partOrder.length;
    if (
      !message.buffer.hiddenReasoningIds.has(messageId) &&
      followsToolResult()
    )
      message.buffer.stepOpeningReasoning.add(messageId);
    message.buffer.hiddenReasoningIds.add(messageId);
    message.buffer.hiddenBlockAnchors.set(messageId, anchor);
    message.buffer.hiddenActiveReasoningId = messageId;
    return;
  }
  // A reasoning block acts as a boundary: anonymous text arriving after it
  // should be a new part, not appended to any pre-reasoning text — scoped.
  message.buffer.activeTextMessageIdByScope.delete(scope);
  const key = partKey(scope, messageId);
  if (isMessageId) {
    message.buffer.reasoningMessageIds.set(key, messageId);
  }
  if (!message.buffer.reasoningParts.has(key)) {
    if (scope === ROOT_SCOPE && followsToolResult())
      message.buffer.stepOpeningReasoning.add(key);
    message.buffer.reasoningParts.set(key, { buffer: "" });
    message.buffer.partOrder.push(
      scope === ROOT_SCOPE
        ? { kind: "reasoning", key }
        : { kind: "reasoning", key, subagentRunId: scope },
    );
  }
  const entry = message.buffer.reasoningParts.get(key);
  if (entry?.timing) {
    entry.timing = { startedAt: entry.timing.startedAt };
  } else if (
    entry &&
    typeof timestamp === "number" &&
    Number.isFinite(timestamp)
  ) {
    entry.timing = { startedAt: timestamp };
  }
  message.buffer.activeReasoningKeyByScope.set(scope, key);
  message.emit();
}

export function handleReasoningContent(
  message: RunMessageContext,
  scope: string,
  delta: string,
  messageId: string,
  isMessageId = false,
): void {
  if (!delta) return;
  if (!message.showThinking) {
    // Content without a preceding START still names the block (the visible
    // path opens it lazily); register it so a signature can claim it.
    if (scope !== ROOT_SCOPE) return;
    if (message.buffer.hiddenActiveReasoningId === undefined) {
      handleReasoningStart(message, scope, messageId, isMessageId);
    }
    return;
  }
  if (!message.buffer.activeReasoningKeyByScope.has(scope)) {
    // Content arrived without a preceding START — create the slot lazily.
    handleReasoningStart(message, scope, messageId, isMessageId);
  }
  const key = message.buffer.activeReasoningKeyByScope.get(scope);
  if (!key) return;
  const entry = message.buffer.reasoningParts.get(key);
  if (entry) entry.buffer += delta;
  message.emit();
}

export function handleReasoningEnd(
  message: RunMessageContext,
  scope: string,
  timestamp?: number,
): void {
  if (!message.showThinking) {
    if (scope === ROOT_SCOPE)
      message.buffer.hiddenActiveReasoningId = undefined;
    return;
  }
  const key = message.buffer.activeReasoningKeyByScope.get(scope);
  const entry = key ? message.buffer.reasoningParts.get(key) : undefined;
  if (
    entry?.timing &&
    typeof timestamp === "number" &&
    Number.isFinite(timestamp)
  ) {
    entry.timing = { ...entry.timing, completedAt: timestamp };
  }
  message.buffer.activeReasoningKeyByScope.delete(scope);
  message.emit();
}

export function handleReasoningEncryptedValue(
  message: RunMessageContext,
  event: Extract<AgUiEvent, { type: "REASONING_ENCRYPTED_VALUE" }>,
) {
  if (event.subtype === "tool-call") {
    const call = message.buffer.toolCalls.get(event.entityId);
    if (call) {
      call.encryptedValue = event.encryptedValue;
      message.emit();
    }
    return;
  }
  const resultOf = Array.from(message.buffer.toolCalls.values()).find(
    (call) => call.toolMessageId === event.entityId,
  );
  if (event.subtype === "message" && resultOf) {
    resultOf.resultEncryptedValue = event.encryptedValue;
    message.emit();
    return;
  }
  if (event.subtype === "message") {
    const scope = scopeOf(event);
    const entityKey = partKey(scope, event.entityId);
    const key =
      message.showThinking && message.buffer.reasoningParts.has(entityKey)
        ? entityKey
        : undefined;
    if (key !== undefined) {
      message.buffer.reasoningSignatures.set(key, event.encryptedValue);
      message.buffer.reasoningSignatureIds.set(key, event.entityId);
      message.emit();
    } else if (
      !message.showThinking &&
      scope === ROOT_SCOPE &&
      event.entityId.trim().length > 0 &&
      event.encryptedValue.trim().length > 0 &&
      message.buffer.hiddenReasoningIds.has(event.entityId)
    ) {
      message.buffer.hiddenSignatures.set(event.entityId, event.encryptedValue);
      message.buffer.hiddenSignatureAnchors.set(
        event.entityId,
        message.buffer.hiddenBlockAnchors.get(event.entityId) ??
          message.buffer.partOrder.length,
      );
      message.emit();
    }
  }
}
