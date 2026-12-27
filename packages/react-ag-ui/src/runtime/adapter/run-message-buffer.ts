import type { MessagePartTiming, MessageStatus } from "@assistant-ui/core";
import type {
  A2uiState,
  A2uiSurfaceState,
} from "@assistant-ui/generative-ui/a2ui";
import type { Logger } from "../logger";
import type { ToolCallState } from "./run-tool-calls";

export const ROOT_SCOPE = "";

type SubagentRunState = {
  subagentRunId: string;
  name: string;
  description?: string;
  parentSubagentRunId?: string;
  parentToolCallId?: string;
  parentMessageId?: string;
  createdAt: Date;
  status: MessageStatus;
  result?: unknown;
  interruptIds?: string[];
  errorCode?: string;
};

export type PartOrderEntry =
  | { kind: "text"; key: string; subagentRunId?: string }
  | { kind: "reasoning"; key: string; subagentRunId?: string }
  | { kind: "tool-call"; toolCallId: string }
  | { kind: "data"; name: string; value: unknown; subagentRunId?: string };

// One assistant message worth of parts. A run that moves on to another
// message keeps the previous buffer, so later events naming it still land.
export type MessageBuffer = {
  id: string | undefined;
  textParts: Map<string, { buffer: string }>;
  openTextFrames: Set<string>;
  activeTextMessageIdByScope: Map<string, string>;
  reasoningParts: Map<string, { buffer: string; timing?: MessagePartTiming }>;
  reasoningSignatures: Map<string, string>;
  reasoningSignatureIds: Map<string, string>;
  hiddenSignatures: Map<string, string>;
  hiddenSignatureAnchors: Map<string, number>;
  hiddenBlockAnchors: Map<string, number>;
  hiddenReasoningIds: Set<string>;
  // Reasoning (by root part key or hidden block id) that opened after a tool
  // result, so its block starts a new step on export.
  stepOpeningReasoning: Set<string>;
  hiddenActiveReasoningId: string | undefined;
  hasEmittedOpaqueReasoning: boolean;
  loggedDroppedOpaqueIds: Set<string>;
  reasoningMessageIds: Map<string, string>;
  activeReasoningKeyByScope: Map<string, string>;
  subagentRuns: Map<string, SubagentRunState>;
  // The nesting graph only moves when a run is announced or a tool call is
  // created or removed, which is rare next to emit(), so it is derived once
  // per change rather than per streamed delta.
  nestingMemo:
    | {
        subagentsByParentToolCallId: Map<string, string[]>;
        reachable: Set<string>;
      }
    | undefined;
  toolCalls: Map<string, ToolCallState>;
  a2uiBuckets: Map<string, A2uiState>;
  a2uiToolCallIds: Set<string>;
  activityParts: Map<
    string,
    { kind: "data"; name: string; value: unknown; subagentRunId?: string }
  >;
  lastResolvedToolCallIdByScope: Map<string, string>;
  partOrder: PartOrderEntry[];
  lastReasoningBeforeToolCall: PartOrderEntry | undefined;
  textPartCounter: number;
  reportedServerMessageId: string | undefined;
};

export const createMessageBuffer = (id?: string): MessageBuffer => ({
  id,
  textParts: new Map(),
  openTextFrames: new Set(),
  activeTextMessageIdByScope: new Map(),
  reasoningParts: new Map(),
  reasoningSignatures: new Map(),
  reasoningSignatureIds: new Map(),
  hiddenSignatures: new Map(),
  hiddenSignatureAnchors: new Map(),
  hiddenBlockAnchors: new Map(),
  hiddenReasoningIds: new Set(),
  stepOpeningReasoning: new Set(),
  hiddenActiveReasoningId: undefined,
  hasEmittedOpaqueReasoning: false,
  loggedDroppedOpaqueIds: new Set(),
  reasoningMessageIds: new Map(),
  activeReasoningKeyByScope: new Map(),
  subagentRuns: new Map(),
  nestingMemo: undefined,
  toolCalls: new Map(),
  a2uiBuckets: new Map(),
  a2uiToolCallIds: new Set(),
  activityParts: new Map(),
  lastResolvedToolCallIdByScope: new Map(),
  partOrder: [],
  lastReasoningBeforeToolCall: undefined,
  textPartCounter: 0,
  reportedServerMessageId: undefined,
});

export type RunMessageContext = {
  current: MessageBuffer;
  readonly retained: Map<string, MessageBuffer>;
  // The buffer the event being handled routes to; equal to `current` except
  // while an event naming a moved-off message is applied.
  buffer: MessageBuffer;
  readonly pendingSnapshotText: Map<string, string>;
  readonly showThinking: boolean;
  readonly logger: Logger;
  readonly emit: (removedToolCallIds?: ReadonlySet<string>) => void;
};

export function scopeOf(event: { subagentRunId?: string }): string {
  return event.subagentRunId ?? ROOT_SCOPE;
}

// Nothing in the AG-UI schema makes a messageId unique across subagent runs,
// so the accumulators key on the scope too. Root keys stay bare, which is
// what the wire-id collision checks against reported message ids compare on.
export function partKey(scope: string, id: string): string {
  return scope === ROOT_SCOPE ? id : `${scope}\u0000${id}`;
}

// Wire IDs are strings. Anonymous activities use a numeric owner index on
// replay and no ID in a live buffer, which already belongs to one message.
export const a2uiBucketKey = (
  subagentRunId: string | undefined,
  messageId: string | number | undefined,
) => JSON.stringify([subagentRunId, messageId]);

export function replaceA2uiBucket(
  buckets: Map<string, A2uiState>,
  key: string,
  state: A2uiState,
) {
  // The most recently updated bucket wins when several contain the same surface.
  buckets.delete(key);
  buckets.set(key, state);
}

export function mergeA2uiBuckets(
  buckets: ReadonlyMap<string, A2uiState>,
): A2uiState {
  const surfaces = new Map<string, A2uiSurfaceState>();
  for (const bucket of buckets.values()) {
    for (const [surfaceId, surface] of bucket) {
      surfaces.set(surfaceId, surface);
    }
  }
  return surfaces;
}
