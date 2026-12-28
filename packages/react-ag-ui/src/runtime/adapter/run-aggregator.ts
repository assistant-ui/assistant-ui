"use client";

import type {
  ChatModelRunResult,
  MessageStatus,
  MessageTiming,
} from "@assistant-ui/core";
import type { JoinStrategy } from "@assistant-ui/core/react";
import {
  AG_UI_METADATA_NAMESPACE,
  type AgUiCustomMetadata,
  type AgUiEvent,
  type AgUiInterrupt,
} from "../types";
import type { Logger } from "../logger";
import { handleActivityDelta, handleActivitySnapshot } from "./run-activity";
import {
  createMessageBuffer,
  partKey,
  ROOT_SCOPE,
  scopeOf,
  type MessageBuffer,
  type RunMessageContext,
} from "./run-message-buffer";
import { buffers, ownerOf } from "./run-message-routing";
import { buildMessageSnapshot, renderedScopeOf } from "./run-message-snapshot";
import {
  handleReasoningContent,
  handleReasoningEncryptedValue,
  handleReasoningEnd,
  handleReasoningStart,
  restoreReasoning,
  takeTrailingReasoning,
} from "./run-reasoning";
import { applySubagentEvent } from "./run-subagents";
import {
  appendText,
  applyMessagesSnapshot,
  resolveTextMessageId,
  startTextMessage,
} from "./run-text";
import {
  appendToolArgs,
  finishToolCall,
  startToolCall,
} from "./run-tool-calls";
import { projectAgUiToolApprovals } from "./tool-approval";

export { isPlainObject, tryParseJSON } from "./run-tool-calls";

type Emit = (update: ChatModelRunResult) => void;

export type RetainedMessageState = {
  messageId: string;
  /** A root text frame or a sub-agent run is still open. */
  streaming: boolean;
  openToolCallIds: string[];
  removedToolCallIds?: ReadonlySet<string>;
};

export type RunAggregatorOptions = {
  showThinking: boolean;
  joinStrategy?: JoinStrategy | undefined;
  logger: Logger;
  emit: Emit;
  onRetainedMessage?: (
    update: ChatModelRunResult,
    state: RetainedMessageState,
  ) => void;
  canRetainMessage?: (messageId: string) => boolean;
  resolveMessageId?: (wireId: string) => string;
  onServerMessageId?: (messageId: string) => void;
  /** Returns the id the outgoing message lives under, when it may keep receiving events. */
  onTextMessageStart?: (
    messageId: string,
    openToolCallIds: string[],
  ) => string | void;
};

/**
 * Collects AG-UI events into assistant-ui run snapshots that can be yielded from a ChatModelAdapter.
 *
 * Each incoming event updates the parts of the assistant message it names and
 * emits a fresh snapshot: through `emit` for the message the run streams into,
 * and through `onRetainedMessage` for one it moved on from. `CUSTOM` events
 * become canonical data parts; integration plumbing names such as
 * `on_interrupt`, `PredictState`, `Exit`, `hook_error`, `state_update_error`,
 * `system:*`, and `MultiAgentHandoff` are forwarded the same way, so apps only
 * need data renderers for names they own.
 */
export class RunAggregator {
  private readonly emitUpdate: Emit;
  private readonly joinStrategy: JoinStrategy | undefined;
  private readonly onServerMessageId: ((messageId: string) => void) | undefined;
  private readonly onTextMessageStart: RunAggregatorOptions["onTextMessageStart"];
  private readonly onRetainedMessage: RunAggregatorOptions["onRetainedMessage"];
  private readonly canRetainMessage: RunAggregatorOptions["canRetainMessage"];
  private readonly resolveMessageId: (wireId: string) => string;

  private status: ChatModelRunResult["status"] | undefined;
  private interrupts: AgUiInterrupt[] | undefined;
  private pendingToolCallIds: string[] | undefined;
  private readonly message: RunMessageContext;
  private unannounced: MessageBuffer | undefined;
  private serverMessageIdReported = false;
  private lastTextMessageId: string | undefined;

  private streamStartTime: number | undefined;
  private firstTokenTime: number | undefined;
  private totalChunks = 0;

  constructor(options: RunAggregatorOptions) {
    this.emitUpdate = options.emit;
    const current = createMessageBuffer();
    this.message = {
      current,
      buffer: current,
      retained: new Map(),
      pendingSnapshotText: new Map(),
      showThinking: options.showThinking,
      logger: options.logger,
      emit: (removed) => this.emit(removed),
    };
    this.joinStrategy = options.joinStrategy;
    this.onServerMessageId = options.onServerMessageId;
    this.onTextMessageStart = options.onTextMessageStart;
    this.onRetainedMessage = options.onRetainedMessage;
    this.canRetainMessage = options.canRetainMessage;
    this.resolveMessageId = options.resolveMessageId ?? ((id) => id);
  }

  hasToolCall(toolCallId: string): boolean {
    return buffers(this.message).some((buffer) =>
      buffer.toolCalls.has(toolCallId),
    );
  }

  isRetained(messageId: string): boolean {
    return this.message.retained.has(this.resolveMessageId(messageId));
  }

  /**
   * Makes `messageId` the message the run streams into. The previous message
   * keeps its parts under `previousId`, and returns true when it does; call
   * `announceRetained` to publish its state once the caller can apply it.
   */
  rebaseMessage(messageId: string, previousId?: string): boolean {
    const retained = this.openMessage(messageId, previousId);
    this.lastTextMessageId = messageId;
    this.message.current.reportedServerMessageId = messageId;
    startTextMessage(this.message, ROOT_SCOPE, messageId);
    if (retained) this.unannounced = retained;
    return retained !== undefined;
  }

  announceRetained(): void {
    const buffer = this.unannounced;
    this.unannounced = undefined;
    if (buffer && this.message.retained.get(buffer.id!) === buffer)
      this.withBuffer(buffer, () => this.emit());
  }

  handle(event: AgUiEvent): void {
    const owner =
      this.joinStrategy === "concat-content"
        ? this.message.current
        : ownerOf(this.message, event, this.ownerForMessage);
    if (owner === this.message.current) this.apply(event);
    else this.withBuffer(owner, () => this.apply(event));
  }

  private withBuffer(buffer: MessageBuffer, fn: () => void): void {
    const previous = this.message.buffer;
    this.message.buffer = buffer;
    try {
      fn();
    } finally {
      this.message.buffer = previous;
    }
  }

  // Starts a fresh current message (or resumes a retained one) and keeps the
  // outgoing one addressable by id, so events that still name it route back.
  private openMessage(
    messageId: string,
    previousId: string | undefined,
  ): MessageBuffer | undefined {
    messageId = this.resolveMessageId(messageId);
    const outgoing = this.message.current;
    const next =
      this.message.retained.get(messageId) ?? createMessageBuffer(messageId);
    this.message.retained.delete(messageId);
    let retained: MessageBuffer | undefined;
    if (previousId !== undefined && previousId !== messageId) {
      outgoing.id = previousId;
      this.message.retained.set(previousId, outgoing);
      retained = outgoing;
    }
    this.message.current = next;
    this.message.buffer = next;
    return retained;
  }

  private readonly ownerForMessage = (
    messageId: string | undefined,
  ): MessageBuffer => {
    if (!messageId) return this.message.current;
    const wireId = messageId;
    messageId = this.resolveMessageId(messageId);
    if (messageId === this.message.current.id) return this.message.current;
    const retained = this.message.retained.get(messageId);
    if (retained) return retained;
    // A snapshot can deliver a message before the events that finish it, as
    // a reconnect replay does.
    if (this.canRetainMessage?.(messageId)) {
      const buffer = createMessageBuffer(messageId);
      this.message.retained.set(messageId, buffer);
      if (this.message.pendingSnapshotText.has(wireId))
        this.withBuffer(buffer, () =>
          startTextMessage(this.message, ROOT_SCOPE, wireId),
        );
      return buffer;
    }
    return this.message.current;
  };

  private retainedState(
    buffer: MessageBuffer,
    removedToolCallIds?: ReadonlySet<string>,
  ): RetainedMessageState {
    const openToolCallIds = Array.from(buffer.toolCalls.values())
      .filter(
        (call) =>
          call.result === undefined &&
          !buffer.a2uiToolCallIds.has(call.toolCallId),
      )
      .map((call) => call.toolCallId);
    return {
      messageId: buffer.id!,
      openToolCallIds,
      ...(removedToolCallIds?.size ? { removedToolCallIds } : {}),
      streaming:
        buffer.openTextFrames.size > 0 ||
        Array.from(buffer.subagentRuns.values()).some(
          (run) => run.status.type === "running",
        ),
    };
  }

  private apply(event: AgUiEvent): void {
    switch (event.type) {
      case "RUN_STARTED": {
        this.message.retained.clear();
        this.unannounced = undefined;
        const { hasEmittedOpaqueReasoning } = this.message.current;
        this.message.current = createMessageBuffer();
        // A resumed message must still retract what the previous run published.
        this.message.current.hasEmittedOpaqueReasoning =
          hasEmittedOpaqueReasoning;
        this.message.buffer = this.message.current;
        this.message.pendingSnapshotText.clear();
        this.interrupts = undefined;
        this.serverMessageIdReported = false;
        this.lastTextMessageId = undefined;
        this.streamStartTime = Date.now();
        this.firstTokenTime = undefined;
        this.totalChunks = 0;
        this.status = { type: "running" };
        this.emit();
        break;
      }
      case "MESSAGES_SNAPSHOT":
        applyMessagesSnapshot(
          buffers(this.message),
          this.message.pendingSnapshotText,
          event.messages,
        );
        break;
      case "RUN_FINISHED": {
        if (event.outcome?.type === "cancelled") {
          this.interrupts = undefined;
          this.status = { type: "incomplete", reason: "cancelled" };
          this.closeOpenSubagentRuns(this.status);
          this.emit();
          break;
        }
        if (event.outcome?.type === "interrupt") {
          this.interrupts = event.outcome.interrupts;
          this.status = { type: "requires-action", reason: "interrupt" };
          for (const buffer of this.message.retained.values()) {
            if (
              this.interrupts.some(
                (interrupt) =>
                  interrupt.toolCallId !== undefined &&
                  buffer.toolCalls.has(interrupt.toolCallId),
              )
            )
              this.withBuffer(buffer, () => this.emit());
          }
          this.emit();
          break;
        }

        this.interrupts = undefined;
        // A call nested inside a subagent message is answerable the same way
        // a root call is: getPendingToolCalls and addToolResult walk
        // ToolCallMessagePart.messages, so any unresolved call keeps the run
        // resumable.
        const pendingToolCallIds =
          event.outcome?.type === "success"
            ? event.outcome.pendingToolCallIds
            : undefined;
        const hasUnresolvedToolCalls =
          pendingToolCallIds && pendingToolCallIds.length > 0
            ? pendingToolCallIds.some((id) => {
                const call = this.message.buffer.toolCalls.get(id);
                return call !== undefined && call.result === undefined;
              })
            : Array.from(this.message.buffer.toolCalls.values()).some(
                (tc) => tc.result === undefined,
              );

        this.status = hasUnresolvedToolCalls
          ? { type: "requires-action", reason: "tool-calls" }
          : { type: "complete", reason: "unknown" };
        this.pendingToolCallIds =
          hasUnresolvedToolCalls && pendingToolCallIds?.length
            ? pendingToolCallIds
            : undefined;
        this.closeOpenSubagentRuns(this.status);
        this.emit();
        break;
      }
      case "RUN_ERROR": {
        this.status = {
          type: "incomplete",
          reason: "error",
          ...(event.message !== undefined ? { error: event.message } : {}),
        };
        this.closeOpenSubagentRuns(this.status);
        this.emit();
        break;
      }
      case "RUN_CANCELLED": {
        // A cancel can land after RUN_FINISHED while the response is still
        // closing: the finished answer stays complete, and an interrupt the run
        // already delivered stays answerable.
        if (
          this.status?.type === "complete" ||
          (this.status?.type === "requires-action" &&
            this.status.reason === "interrupt")
        )
          break;
        this.status = { type: "incomplete", reason: "cancelled" };
        this.closeOpenSubagentRuns(this.status);
        this.emit();
        break;
      }

      case "TEXT_MESSAGE_START": {
        const scope = scopeOf(event);
        if (
          scope === ROOT_SCOPE &&
          this.message.buffer === this.message.current
        ) {
          this.beginDistinctTextMessage(event.messageId);
          this.reportServerMessageId(event.messageId);
          if (event.messageId) this.lastTextMessageId = event.messageId;
        }
        if (scope === ROOT_SCOPE && event.messageId)
          this.message.buffer.openTextFrames.add(event.messageId);
        startTextMessage(this.message, scope, event.messageId);
        this.emit();
        break;
      }
      case "TEXT_MESSAGE_CONTENT": {
        const incomingId = event.messageId;
        const scope = scopeOf(event);
        if (
          scope === ROOT_SCOPE &&
          this.message.buffer === this.message.current
        ) {
          this.beginDistinctTextMessage(incomingId, true);
          this.reportServerMessageId(incomingId);
          if (incomingId) this.lastTextMessageId = incomingId;
        }
        if (scope === ROOT_SCOPE && incomingId)
          this.message.buffer.openTextFrames.add(incomingId);
        if (!event.delta) break;
        this.recordFirstToken();
        const id = resolveTextMessageId(this.message, scope, incomingId);
        appendText(this.message.buffer, id, event.delta);
        this.totalChunks++;
        this.emit();
        break;
      }
      case "TEXT_MESSAGE_END": {
        const scope = scopeOf(event);
        if (scope === ROOT_SCOPE && event.messageId) {
          if (this.message.buffer === this.message.current)
            this.reportServerMessageId(event.messageId);
          this.message.buffer.openTextFrames.delete(event.messageId);
        }
        if (
          event.messageId &&
          this.message.buffer.activeTextMessageIdByScope.get(scope) ===
            partKey(scope, event.messageId)
        ) {
          this.message.buffer.activeTextMessageIdByScope.delete(scope);
        }
        this.emit();
        break;
      }

      case "CUSTOM": {
        const scope = scopeOf(event);
        const { buffer } = this.message;
        const renderedScope = renderedScopeOf(buffer, scope);
        // Unreachable subagents share the root transcript until their parent call arrives.
        for (const textScope of buffer.activeTextMessageIdByScope.keys()) {
          if (renderedScopeOf(buffer, textScope) === renderedScope)
            buffer.activeTextMessageIdByScope.delete(textScope);
        }
        buffer.partOrder.push({
          kind: "data",
          name: event.name,
          value: event.value,
          ...(scope !== ROOT_SCOPE ? { subagentRunId: scope } : {}),
        });
        this.emit();
        break;
      }

      case "REASONING_START":
      case "REASONING_MESSAGE_START":
        handleReasoningStart(
          this.message,
          scopeOf(event),
          event.messageId,
          event.type === "REASONING_MESSAGE_START",
          event.timestamp,
        );
        break;
      case "REASONING_ENCRYPTED_VALUE":
        handleReasoningEncryptedValue(this.message, event);
        break;
      case "REASONING_MESSAGE_CONTENT":
        handleReasoningContent(
          this.message,
          scopeOf(event),
          event.delta,
          event.messageId,
          true,
        );
        this.totalChunks++;
        this.recordFirstToken();
        break;
      case "REASONING_MESSAGE_END":
      case "REASONING_END":
        handleReasoningEnd(this.message, scopeOf(event), event.timestamp);
        break;

      case "TOOL_CALL_START": {
        const scope = scopeOf(event);
        if (
          scope === ROOT_SCOPE &&
          this.message.buffer === this.message.current
        ) {
          this.reportServerMessageId(event.parentMessageId);
        }
        startToolCall(
          this.message.buffer,
          scope,
          event.toolCallId,
          event.toolCallName,
          event.parentMessageId,
        );
        this.emit();
        break;
      }
      case "TOOL_CALL_ARGS": {
        if (!event.delta) break;
        appendToolArgs(this.message.buffer, event.toolCallId, event.delta);
        this.emit();
        break;
      }
      case "TOOL_CALL_END": {
        this.emit();
        break;
      }
      case "TOOL_CALL_RESULT": {
        finishToolCall(
          this.message.buffer,
          scopeOf(event),
          event.toolCallId,
          event.content ?? "",
          typeof event.mcpResult?.isError === "boolean"
            ? event.mcpResult.isError
            : event.role === "tool"
              ? false
              : undefined,
          event.messageId,
          event.mcpResult,
          event.metadata,
        );
        this.emit();
        break;
      }
      case "ACTIVITY_SNAPSHOT":
        handleActivitySnapshot(this.message, event);
        break;
      case "SUBAGENT_STARTED":
      case "SUBAGENT_FINISHED":
      case "SUBAGENT_ERROR":
        applySubagentEvent(this.message.buffer, event);
        this.emit();
        break;
      case "ACTIVITY_DELTA": {
        handleActivityDelta(this.message, event);
        break;
      }

      default: {
        this.message.logger.debug?.("[agui] aggregator ignored event", event);
      }
    }
  }

  private reportServerMessageId(messageId: string | undefined): void {
    if (!messageId) return;
    if (this.lastTextMessageId === undefined) {
      this.lastTextMessageId = messageId;
    }
    if (this.serverMessageIdReported) return;
    this.serverMessageIdReported = true;
    this.message.buffer.reportedServerMessageId = messageId;
    this.onServerMessageId?.(messageId);
    this.message.buffer.id = this.resolveMessageId(messageId);
  }

  // A subagent only ever reports its own terminal, so a run that ends while
  // one is still streaming would leave that nested message spinning forever.
  // Moved-off messages publish first, so the current emit that follows sees
  // them settled.
  private closeOpenSubagentRuns(status: MessageStatus): void {
    for (const buffer of buffers(this.message)) {
      let closed = false;
      for (const run of buffer.subagentRuns.values()) {
        if (run.status.type !== "running") continue;
        run.status = status;
        closed = true;
      }
      if (closed && buffer !== this.message.current)
        this.withBuffer(buffer, () => this.emit());
    }
  }

  private beginDistinctTextMessage(
    messageId: string | undefined,
    preserveSnapshotText = false,
  ): void {
    if (
      this.joinStrategy === "concat-content" ||
      !messageId ||
      this.lastTextMessageId === undefined ||
      this.lastTextMessageId === messageId ||
      !this.onTextMessageStart
    ) {
      return;
    }
    const carried = takeTrailingReasoning(this.message.buffer);
    if (carried.parts.length > 0 || carried.hiddenSignatures.length > 0) {
      this.emit();
    }
    const openToolCallIds = Array.from(this.message.buffer.toolCalls.values())
      .filter((call) => call.result === undefined)
      .map((call) => call.toolCallId);
    if (!preserveSnapshotText)
      this.message.pendingSnapshotText.delete(messageId);
    const outgoingId =
      this.onTextMessageStart(messageId, openToolCallIds) || undefined;
    this.openMessage(messageId, outgoingId);
    restoreReasoning(this.message.buffer, carried);
  }

  private emit(removedToolCallIds?: ReadonlySet<string>): void {
    // A run that ended incomplete can no longer be resumed, so a gate left over
    // from an earlier interrupt outcome is unanswerable and must not stay
    // projected. The interrupts themselves are kept on the message, since the
    // bespoke hooks read that payload. Bound ids cover every call the run
    // produced, root or nested: the approval seams walk
    // ToolCallMessagePart.messages, so a gate naming a subagent-scoped call is
    // answerable and projects onto the nested part.
    const interrupts =
      this.status?.type === "requires-action" ? this.interrupts : undefined;
    const approvals = projectAgUiToolApprovals(
      interrupts,
      interrupts &&
        new Set(
          buffers(this.message).flatMap((buffer) =>
            Array.from(buffer.toolCalls.keys()),
          ),
        ),
    );
    const { snapshot, includeOpaque, publishableOpaqueReasoning } =
      buildMessageSnapshot(this.message, approvals);
    if (this.message.buffer !== this.message.current) {
      this.onRetainedMessage?.(
        {
          content: snapshot,
          ...(includeOpaque
            ? {
                metadata: {
                  custom: {
                    [AG_UI_METADATA_NAMESPACE]: {
                      opaqueReasoning: publishableOpaqueReasoning,
                    } satisfies AgUiCustomMetadata,
                  },
                },
              }
            : {}),
        },
        this.retainedState(this.message.buffer, removedToolCallIds),
      );
      return;
    }
    const timing = this.getTiming();
    const metadata = {
      ...(timing ? { timing } : {}),
      ...(this.interrupts ||
      (this.status?.type === "requires-action" &&
        this.status.reason === "tool-calls" &&
        this.pendingToolCallIds) ||
      includeOpaque
        ? {
            custom: {
              [AG_UI_METADATA_NAMESPACE]: {
                ...(this.interrupts ? { interrupts: this.interrupts } : {}),
                ...(this.status?.type === "requires-action" &&
                this.status.reason === "tool-calls" &&
                this.pendingToolCallIds
                  ? { pendingToolCallIds: this.pendingToolCallIds }
                  : {}),
                ...(includeOpaque
                  ? { opaqueReasoning: publishableOpaqueReasoning }
                  : {}),
              } satisfies AgUiCustomMetadata,
            },
          }
        : {}),
    };
    const result: ChatModelRunResult = {
      content: snapshot,
      ...(this.status ? { status: this.status } : undefined),
      ...(Object.keys(metadata).length > 0 ? { metadata } : undefined),
    };
    this.emitUpdate(result);
  }

  private recordFirstToken(): void {
    if (
      this.firstTokenTime === undefined &&
      this.streamStartTime !== undefined
    ) {
      this.firstTokenTime = Date.now() - this.streamStartTime;
    }
  }

  private getTiming(): MessageTiming | undefined {
    if (this.streamStartTime === undefined) return undefined;

    const now = Date.now();
    const totalStreamTime = now - this.streamStartTime;
    const tokenCount =
      this.totalChunks > 0
        ? Math.ceil(
            Array.from(this.message.buffer.textParts.values()).reduce(
              (sum, p) => sum + p.buffer.length,
              0,
            ) / 4,
          )
        : undefined;
    const tokensPerSecond =
      tokenCount && totalStreamTime > 0
        ? (tokenCount / totalStreamTime) * 1000
        : undefined;

    return {
      streamStartTime: this.streamStartTime,
      ...(this.firstTokenTime !== undefined
        ? { firstTokenTime: this.firstTokenTime }
        : {}),
      totalStreamTime,
      ...(tokenCount !== undefined ? { tokenCount } : {}),
      ...(tokensPerSecond !== undefined ? { tokensPerSecond } : {}),
      totalChunks: this.totalChunks,
      toolCallCount: this.message.buffer.toolCalls.size,
    };
  }
}
