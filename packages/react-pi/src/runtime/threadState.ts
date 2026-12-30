/**
 * Pure, incremental per-thread reducer.
 *
 * Design:
 * - The canonical transcript is `PiAgentMessage[]`. A `snapshot` event replaces
 *   it wholesale and is **authoritative** — so the reducer never depends on
 *   fragile event ordering; any divergence self-heals on the next snapshot.
 * - Between snapshots, streaming events patch only the changed tail:
 *   `message_start` appends, `message_update` replaces the streaming assistant
 *   message in place (Pi guarantees `start` before partial updates), and
 *   `tool_execution_update` buffers live partial output by `toolCallId`.
 * - Unknown event types are tolerated: they bump `lastSeq` and are otherwise
 *   ignored (the controller layers a full-refresh fallback on top).
 *
 * This module is browser-safe and imports no `@earendil-works/*` packages.
 */

import type {
  PiAgentMessage,
  PiAssistantMessage,
  PiClientEvent,
  PiContextUsage,
  PiHostUiRequest,
  PiRuntimeReadiness,
  PiThreadMetadata,
  PiThreadSnapshot,
} from "../types";

export type PiRunStatus = "idle" | "running" | "failed";

export type PiLoadState = "pending" | "loading" | "loaded";

export interface PiToolExecutionState {
  toolCallId: string;
  toolName?: string;
  args?: unknown;
  /** Latest streaming partial result (same shape as the final tool result:
   * `{ content: [{ type: "text", text }], details? }`). Superseded by the
   * `toolResult` message once it lands in the transcript. */
  partialResult?: unknown;
  status: "running" | "complete" | "error";
}

export interface PiThreadState {
  threadId: string;
  metadata: PiThreadMetadata;
  /** Canonical transcript — source of truth for projection. */
  messages: readonly PiAgentMessage[];
  /** Index into `messages` of the assistant message currently streaming, or
   * `undefined` when not streaming. */
  streamingMessageIndex: number | undefined;
  /** Live streaming tool output, keyed by `toolCallId`. Bounded: only the
   * most recent tool calls are kept. */
  toolExecutions: Readonly<Record<string, PiToolExecutionState>>;
  runStatus: PiRunStatus;
  queue: { steering: readonly string[]; followUp: readonly string[] };
  contextUsage: PiContextUsage | undefined;
  compaction: { active: boolean; reason?: "manual" | "threshold" | "overflow" };
  retry: { active: boolean; attempt: number };
  /** Pending blocking host-UI requests (Pi's approval surface). */
  hostUiRequests: readonly PiHostUiRequest[];
  readiness: PiRuntimeReadiness | undefined;
  lastError: string | undefined;
  loadState: PiLoadState;
  /** Sequence watermark for ordering/dedup. An authoritative snapshot can
   * lower it when the supervisor starts a new sequence. */
  lastSeq: number;
}

const EMPTY_METADATA = (threadId: string): PiThreadMetadata => ({
  id: threadId,
  status: "idle",
});

export const createPiThreadState = (threadId: string): PiThreadState => ({
  threadId,
  metadata: EMPTY_METADATA(threadId),
  messages: [],
  streamingMessageIndex: undefined,
  toolExecutions: {},
  runStatus: "idle",
  queue: { steering: [], followUp: [] },
  contextUsage: undefined,
  compaction: { active: false },
  retry: { active: false, attempt: 0 },
  hostUiRequests: [],
  readiness: undefined,
  lastError: undefined,
  loadState: "pending",
  lastSeq: 0,
});

const isAssistantMessage = (
  message: PiAgentMessage | undefined,
): message is PiAssistantMessage => message?.role === "assistant";

const withMetadataStatus = (
  metadata: PiThreadMetadata,
  status: PiThreadState["metadata"]["status"],
): PiThreadMetadata =>
  metadata.status === status ? metadata : { ...metadata, status };

const withMetadataActivity = (
  metadata: PiThreadMetadata,
  compaction: PiThreadState["compaction"],
  retry: PiThreadState["retry"],
): PiThreadMetadata =>
  metadata.compactionActive === compaction.active &&
  metadata.retryActive === retry.active &&
  metadata.retryAttempt === retry.attempt
    ? metadata
    : {
        ...metadata,
        compactionActive: compaction.active,
        retryActive: retry.active,
        retryAttempt: retry.attempt,
      };

const applySnapshot = (
  state: PiThreadState,
  snapshot: PiThreadSnapshot,
): PiThreadState => {
  const runStatus: PiRunStatus =
    snapshot.metadata.status === "running"
      ? "running"
      : snapshot.metadata.status === "failed"
        ? "failed"
        : "idle";
  // Older supervisors omit activity flags, so settled status remains their
  // only signal that neither operation is in flight.
  const settled = runStatus !== "running";
  const compactionActive =
    snapshot.metadata.compactionActive ??
    (settled ? false : state.compaction.active);
  const retryActive =
    snapshot.metadata.retryActive ?? (settled ? false : state.retry.active);

  const compaction = compactionActive
    ? { ...state.compaction, active: true }
    : { active: false };
  const retry = retryActive
    ? {
        active: true,
        attempt: snapshot.metadata.retryAttempt ?? state.retry.attempt,
      }
    : { active: false, attempt: 0 };

  return {
    ...state,
    metadata: withMetadataActivity(snapshot.metadata, compaction, retry),
    messages: snapshot.messages,
    // Snapshot is authoritative: drop transient streaming pointers/buffers so
    // any divergence self-heals.
    streamingMessageIndex: undefined,
    toolExecutions: {},
    runStatus,
    compaction,
    retry,
    // A missing `queuedMessages` means an empty queue (snapshots omit the
    // field when there is nothing queued, and cold threads have no queue at
    // all) — keeping the prior queue here would let items drained while the
    // event stream was down survive a reconnect snapshot forever.
    queue: {
      steering: (snapshot.metadata.queuedMessages ?? [])
        .filter((m) => m.mode === "steer")
        .map((m) => m.content),
      followUp: (snapshot.metadata.queuedMessages ?? [])
        .filter((m) => m.mode === "followUp")
        .map((m) => m.content),
    },
    contextUsage: snapshot.metadata.contextUsage ?? state.contextUsage,
    hostUiRequests: snapshot.hostUiRequests ?? [],
    readiness: snapshot.readiness ?? state.readiness,
    lastError: snapshot.lastError,
    loadState: "loaded",
  };
};

const replaceAt = <T>(arr: readonly T[], index: number, value: T): T[] => {
  const next = arr.slice();
  next[index] = value;
  return next;
};

/** Upper bound on buffered tool executions. The stream picks their ids and
 * each tool event copies the whole buffer, so its size must not follow the
 * stream; only the tool calls still in flight need an entry. */
const MAX_TOOL_EXECUTIONS = 128;

/** Leave room for one new entry. A full buffer sheds its older half at once
 * instead of one entry per event, so a stream of new ids rebuilds the record
 * once per `MAX_TOOL_EXECUTIONS / 2` events rather than on every event. */
const trimToolExecutions = (
  toolExecutions: PiThreadState["toolExecutions"],
): PiThreadState["toolExecutions"] => {
  const ids = Object.keys(toolExecutions);
  if (ids.length < MAX_TOOL_EXECUTIONS) return toolExecutions;
  return Object.fromEntries(
    ids.slice(-MAX_TOOL_EXECUTIONS / 2).map((id) => [id, toolExecutions[id]!]),
  );
};

const upsertToolExecution = (
  state: PiThreadState,
  toolCallId: string,
  patch: Partial<PiToolExecutionState>,
): PiThreadState => {
  const toolExecutions = Object.prototype.hasOwnProperty.call(
    state.toolExecutions,
    toolCallId,
  )
    ? state.toolExecutions
    : trimToolExecutions(state.toolExecutions);
  return {
    ...state,
    toolExecutions: {
      ...toolExecutions,
      [toolCallId]: {
        toolCallId,
        status: "running",
        ...toolExecutions[toolCallId],
        ...patch,
      },
    },
  };
};

export const removeHostUiRequest = (
  state: PiThreadState,
  requestId: string,
): PiThreadState => {
  if (!state.hostUiRequests.some((r) => r.id === requestId)) return state;
  return {
    ...state,
    hostUiRequests: state.hostUiRequests.filter((r) => r.id !== requestId),
  };
};

/**
 * Apply a single client event. Pure: returns a new state (or the same reference
 * when nothing changed). Non-snapshot events older than `lastSeq` are ignored;
 * current snapshots apply as authoritative state.
 */
export const reducePiThreadState = (
  state: PiThreadState,
  event: PiClientEvent,
): PiThreadState => {
  // Errors bypass the dedup guard alongside snapshots: they can be emitted
  // out-of-band (e.g. a failed `subscribe` is reported at seq 0, below any
  // live seq) and re-applying one is harmless.
  if (
    event.type !== "snapshot" &&
    event.type !== "error" &&
    event.seq <= state.lastSeq
  ) {
    return state;
  }

  const stamped = (next: PiThreadState): PiThreadState =>
    next === state && event.seq <= state.lastSeq
      ? next
      : { ...next, lastSeq: Math.max(state.lastSeq, event.seq) };

  switch (event.type) {
    case "snapshot": {
      const next = applySnapshot(state, event.snapshot);
      const sequenceReset = event.seq < state.lastSeq;
      return {
        ...next,
        lastSeq: sequenceReset
          ? Math.max(event.seq, event.snapshot.seq ?? 0)
          : Math.max(state.lastSeq, event.seq, event.snapshot.seq ?? 0),
      };
    }

    case "agent_start":
      return stamped({
        ...state,
        runStatus: "running",
        lastError: undefined,
        metadata: withMetadataStatus(state.metadata, "running"),
      });

    case "agent_end": {
      const running = event.willRetry === true;
      return stamped({
        ...state,
        runStatus: running ? "running" : "idle",
        streamingMessageIndex: undefined,
        metadata: withMetadataStatus(
          state.metadata,
          running ? "running" : "idle",
        ),
      });
    }

    case "message_start": {
      const messages = [...state.messages, event.message];
      return stamped({
        ...state,
        messages,
        streamingMessageIndex: isAssistantMessage(event.message)
          ? messages.length - 1
          : state.streamingMessageIndex,
      });
    }

    case "message_update": {
      // The event carries the full current assistant message; replace the
      // streaming tail in place. If we somehow have no streaming pointer yet
      // (e.g. update before start), append it.
      if (
        state.streamingMessageIndex !== undefined &&
        state.streamingMessageIndex < state.messages.length
      ) {
        return stamped({
          ...state,
          messages: replaceAt(
            state.messages,
            state.streamingMessageIndex,
            event.message,
          ),
        });
      }
      const messages = [...state.messages, event.message];
      return stamped({
        ...state,
        messages,
        streamingMessageIndex: messages.length - 1,
      });
    }

    case "message_end": {
      if (
        state.streamingMessageIndex !== undefined &&
        state.streamingMessageIndex < state.messages.length
      ) {
        return stamped({
          ...state,
          messages: replaceAt(
            state.messages,
            state.streamingMessageIndex,
            event.message,
          ),
          streamingMessageIndex: undefined,
        });
      }
      return stamped({ ...state, streamingMessageIndex: undefined });
    }

    case "tool_execution_start":
      return stamped(
        upsertToolExecution(state, event.toolCallId, {
          toolName: event.toolName,
          args: event.args,
          status: "running",
        }),
      );

    case "tool_execution_update":
      return stamped(
        upsertToolExecution(state, event.toolCallId, {
          ...(event.toolName !== undefined ? { toolName: event.toolName } : {}),
          partialResult: event.partialResult,
          status: "running",
        }),
      );

    case "tool_execution_end":
      return stamped(
        upsertToolExecution(state, event.toolCallId, {
          partialResult: event.result,
          status: event.isError ? "error" : "complete",
        }),
      );

    case "queue_update":
      return stamped({
        ...state,
        queue: { steering: event.steering, followUp: event.followUp },
      });

    case "compaction_start": {
      const compaction = { active: true, reason: event.reason };
      return stamped({
        ...state,
        compaction,
        metadata: withMetadataActivity(state.metadata, compaction, state.retry),
      });
    }

    case "compaction_end": {
      const compaction = { active: false };
      return stamped({
        ...state,
        compaction,
        metadata: withMetadataActivity(state.metadata, compaction, state.retry),
      });
    }

    case "auto_retry_start": {
      const retry = { active: true, attempt: event.attempt };
      return stamped({
        ...state,
        retry,
        metadata: withMetadataActivity(state.metadata, state.compaction, retry),
      });
    }

    case "auto_retry_end": {
      const retry = { active: false, attempt: 0 };
      return stamped({
        ...state,
        retry,
        metadata: withMetadataActivity(state.metadata, state.compaction, retry),
      });
    }

    case "context_usage":
      return stamped({ ...state, contextUsage: event.contextUsage });

    case "session_info_changed": {
      const metadata = { ...state.metadata };
      if (event.name !== undefined) metadata.title = event.name;
      else delete metadata.title;
      return stamped({ ...state, metadata });
    }

    case "thinking_level_changed":
      return stamped({
        ...state,
        metadata: {
          ...state.metadata,
          config: { ...state.metadata.config, thinkingLevel: event.level },
        },
      });

    case "extension_ui_request": {
      const exists = state.hostUiRequests.some(
        (r) => r.id === event.request.id,
      );
      if (exists) return stamped(state);
      return stamped({
        ...state,
        hostUiRequests: [...state.hostUiRequests, event.request],
      });
    }

    case "extension_ui_resolved":
      return stamped(removeHostUiRequest(state, event.requestId));

    case "error":
      return stamped({
        ...state,
        lastError: event.error,
        runStatus: "failed",
        metadata: withMetadataStatus(state.metadata, "failed"),
      });

    // A retry cancelled during its backoff emits no second `agent_end`, so this
    // is the only event that ends the run.
    case "agent_settled":
      if (state.runStatus !== "running") return stamped(state);
      return stamped({
        ...state,
        runStatus: "idle",
        metadata: withMetadataStatus(state.metadata, "idle"),
      });

    case "entry_appended":
      return stamped(state);

    default:
      // Forward-compatible: unknown event types are tolerated (seq bumped via
      // `stamped`), the controller decides whether to full-refresh.
      return stamped(state);
  }
};
