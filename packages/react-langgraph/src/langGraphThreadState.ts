import { takeCompleteToolResultBatch } from "@assistant-ui/core/internal";
import type {
  LangChainMessage,
  LangChainMessageChunk,
  LangChainToolCall,
} from "./types";
import { bufferToolResult } from "./bufferToolResults";
import { getToolResultIds, normalizeToolFields } from "./messageHelpers";
import type { AppendMessage, CompleteAttachment } from "@assistant-ui/core";

type ToolMessage = LangChainMessage & { type: "tool" };
type OwnershipMessage =
  | LangChainMessage
  | (LangChainMessageChunk & { tool_calls?: LangChainToolCall[] });
type StagedMessage = {
  message: LangChainMessage & { id: string };
  runConfig: AppendMessage["runConfig"];
};

export type LangGraphThreadState = {
  stagedMessages: ReadonlyMap<string, StagedMessage>;
  unsentTranscriptIds: ReadonlySet<string>;
  // Attachments the composer handed to onNew/onEdit, keyed by the staged human
  // message id. The wire message only carries flattened `content` (so the model
  // input is unchanged), while the converter reattaches them here so
  // MessagePrimitive.Attachments can render them as standalone cards.
  attachmentsByMessageId: ReadonlyMap<string, readonly CompleteAttachment[]>;
  runConfigByMessageId: ReadonlyMap<string, unknown>;
  runConfigByToolCallId: ReadonlyMap<string, unknown>;
  runIdByMessageId: ReadonlyMap<string, string>;
  runIdByToolCallId: ReadonlyMap<string, string>;
  currentRunId: string | null;
  nextRunId: number;
  activeRunIds: ReadonlySet<string>;
  pendingToolCallIdsByRun: ReadonlyMap<string, readonly string[]>;
  // Buffers client tool results until every pending parallel call has a result,
  // so the graph resumes once with the complete batch. See bufferToolResult.
  toolResultBuffer: ReadonlyMap<string, ToolMessage>;
  // Sibling results arriving before a queued batch is sent merge into
  // `messages`; they remain pending because the thread transcript lacks them.
  // `queued` preserves the original batch identity while `messages` accumulates
  // later sibling results.
  pendingResume: ReadonlyMap<
    string,
    { queued: ToolMessage[]; messages: ToolMessage[] }
  >;
  // A queued turn can still be dropped. Its results stay separate so a sibling cannot send them twice.
  queuedTurn: {
    messages: LangChainMessage[];
    results: ReadonlyMap<string, ToolMessage>;
  } | null;
  autoCancelledToolCallTokens: ReadonlyMap<string, readonly LangChainMessage[]>;
  interruptRunConfig: unknown;
  // Top-level and subgraph error events both dispatch onError; subgraph errors
  // additionally dispatch onSubgraphError (see OnErrorEventCallback docs). The
  // balance is positive iff the run saw a top-level error, which drops any
  // sends queued behind it.
  runErrorBalance: number;
  readyBatch: ToolMessage[] | null;
  startedMessages: LangChainMessage[] | null;
};

export type LangGraphThreadAction =
  | { type: "staged.set"; entry: StagedMessage }
  | { type: "staged.remove"; ids: readonly string[] }
  | { type: "staged.restore"; entries: ReadonlyMap<string, StagedMessage> }
  | { type: "transcripts.add"; ids: readonly string[] }
  | { type: "transcripts.remove"; ids: readonly string[] }
  | { type: "transcripts.prune"; ids: ReadonlySet<string | undefined> }
  | {
      type: "attachments.stage";
      id: string;
      attachments: readonly CompleteAttachment[];
    }
  | { type: "operation.restore"; previous: LangGraphThreadState }
  | {
      type: "messages.remember";
      messages: OwnershipMessage[];
      runConfig: unknown;
    }
  | { type: "messages.seed"; history: LangChainMessage[] }
  | { type: "messages.prune"; history: LangChainMessage[] }
  | { type: "messages.reconciled"; messages: LangChainMessage[] }
  | { type: "interrupt.set"; runConfig: unknown }
  | { type: "run.started"; messages: LangChainMessage[] }
  | { type: "run.finished"; runId: string }
  | { type: "run.preEventFailed"; previous: LangGraphThreadState }
  | { type: "run.error"; delta: number }
  | { type: "run.cancelled" }
  | { type: "run.initialLoad" }
  | { type: "run.newTurn" }
  | {
      type: "turn.enqueue";
      messages: LangChainMessage[];
      results: ReadonlyMap<string, ToolMessage>;
    }
  | { type: "results.clear" }
  | { type: "results.buffer"; message: ToolMessage }
  | {
      type: "results.received";
      pendingCalls: { id: string }[];
      message: ToolMessage;
    }
  | {
      type: "results.flush";
      runId: string;
      expected: string[];
      failed: boolean;
    }
  | { type: "resume.enqueue"; groupKey: string; batch: ToolMessage[] }
  | { type: "resume.release"; groupKey: string; batch: ToolMessage[] }
  | { type: "resume.preEventFailed" }
  | { type: "resume.clear" }
  | { type: "cancellations.add"; messages: ToolMessage[] }
  | {
      type: "cancellations.remove";
      toolCallId: string;
      token?: readonly LangChainMessage[];
    };

export const createLangGraphThreadState = (): LangGraphThreadState => ({
  stagedMessages: new Map(),
  unsentTranscriptIds: new Set(),
  attachmentsByMessageId: new Map(),
  runConfigByMessageId: new Map(),
  runConfigByToolCallId: new Map(),
  runIdByMessageId: new Map(),
  runIdByToolCallId: new Map(),
  currentRunId: null,
  nextRunId: 0,
  activeRunIds: new Set(),
  pendingToolCallIdsByRun: new Map(),
  toolResultBuffer: new Map(),
  pendingResume: new Map(),
  queuedTurn: null,
  autoCancelledToolCallTokens: new Map(),
  interruptRunConfig: undefined,
  runErrorBalance: 0,
  readyBatch: null,
  startedMessages: null,
});

/** The tool results the thread has received and not sent yet, by tool call id. */
export const getHeldToolResults = ({
  pendingResume,
  queuedTurn,
  toolResultBuffer,
}: Pick<
  LangGraphThreadState,
  "pendingResume" | "queuedTurn" | "toolResultBuffer"
>): ReadonlyMap<string, ToolMessage> =>
  new Map(
    [
      ...[...pendingResume.values()].flatMap(({ messages }) => messages),
      ...(queuedTurn?.results.values() ?? []),
      ...toolResultBuffer.values(),
    ].map((message) => [message.tool_call_id, message]),
  );

const restoreMissingEntries = <K, V>(
  previous: ReadonlyMap<K, V>,
  current: ReadonlyMap<K, V>,
) => new Map([...previous, ...current]);

export const reduceLangGraphThreadState = (
  state: LangGraphThreadState,
  action: LangGraphThreadAction,
): LangGraphThreadState => {
  switch (action.type) {
    case "staged.set":
      return {
        ...state,
        stagedMessages: new Map(state.stagedMessages).set(
          action.entry.message.id,
          action.entry,
        ),
      };
    case "staged.remove": {
      if (!action.ids.some((id) => state.stagedMessages.has(id))) return state;
      const stagedMessages = new Map(state.stagedMessages);
      for (const id of action.ids) stagedMessages.delete(id);
      return { ...state, stagedMessages };
    }
    case "staged.restore": {
      const stagedMessages = new Map(state.stagedMessages);
      let changed = false;
      for (const [id, entry] of action.entries) {
        if (!stagedMessages.has(id)) {
          stagedMessages.set(id, entry);
          changed = true;
        }
      }
      return changed ? { ...state, stagedMessages } : state;
    }
    case "transcripts.add": {
      if (action.ids.every((id) => state.unsentTranscriptIds.has(id)))
        return state;
      return {
        ...state,
        unsentTranscriptIds: new Set([
          ...state.unsentTranscriptIds,
          ...action.ids,
        ]),
      };
    }
    case "transcripts.remove": {
      if (!action.ids.some((id) => state.unsentTranscriptIds.has(id)))
        return state;
      const unsentTranscriptIds = new Set(state.unsentTranscriptIds);
      for (const id of action.ids) unsentTranscriptIds.delete(id);
      return { ...state, unsentTranscriptIds };
    }
    case "transcripts.prune": {
      const unsentTranscriptIds = new Set(
        [...state.unsentTranscriptIds].filter((id) => action.ids.has(id)),
      );
      return unsentTranscriptIds.size === state.unsentTranscriptIds.size
        ? state
        : { ...state, unsentTranscriptIds };
    }
    case "attachments.stage":
      return {
        ...state,
        attachmentsByMessageId: new Map(state.attachmentsByMessageId).set(
          action.id,
          action.attachments,
        ),
      };
    case "operation.restore": {
      const previous = action.previous;
      return {
        ...state,
        stagedMessages: restoreMissingEntries(
          previous.stagedMessages,
          state.stagedMessages,
        ),
        unsentTranscriptIds: new Set([
          ...state.unsentTranscriptIds,
          ...previous.unsentTranscriptIds,
        ]),
        attachmentsByMessageId: restoreMissingEntries(
          previous.attachmentsByMessageId,
          state.attachmentsByMessageId,
        ),
      };
    }
    case "messages.remember": {
      let runConfigByMessageId: Map<string, unknown> | undefined;
      let runConfigByToolCallId: Map<string, unknown> | undefined;
      let runIdByMessageId: Map<string, string> | undefined;
      let runIdByToolCallId: Map<string, string> | undefined;
      for (const message of action.messages) {
        if (message.type !== "ai" && message.type !== "AIMessageChunk")
          continue;
        let owner = action.runConfig;
        const isNewMessage = Boolean(
          message.id &&
          !(runConfigByMessageId ?? state.runConfigByMessageId).has(message.id),
        );
        if (message.id) {
          if (isNewMessage) {
            runConfigByMessageId ??= new Map(state.runConfigByMessageId);
            runConfigByMessageId.set(message.id, action.runConfig);
          }
          owner = (runConfigByMessageId ?? state.runConfigByMessageId).get(
            message.id,
          );
          if (state.currentRunId && isNewMessage) {
            runIdByMessageId ??= new Map(state.runIdByMessageId);
            runIdByMessageId.set(message.id, state.currentRunId);
          }
        }
        const { tool_calls = [], tool_call_chunks = [] } =
          normalizeToolFields(message);
        const toolCalls =
          message.type === "ai"
            ? tool_calls
            : [...tool_calls, ...tool_call_chunks];
        for (const toolCall of toolCalls) {
          if (typeof toolCall !== "object" || toolCall === null || !toolCall.id)
            continue;
          const isNewTool = !(
            runConfigByToolCallId ?? state.runConfigByToolCallId
          ).has(toolCall.id);
          if (isNewTool) {
            runConfigByToolCallId ??= new Map(state.runConfigByToolCallId);
            runConfigByToolCallId.set(toolCall.id, owner);
          }
          if (state.currentRunId && isNewTool) {
            runIdByToolCallId ??= new Map(state.runIdByToolCallId);
            runIdByToolCallId.set(toolCall.id, state.currentRunId);
          }
        }
      }
      if (
        !runConfigByMessageId &&
        !runConfigByToolCallId &&
        !runIdByMessageId &&
        !runIdByToolCallId
      )
        return state;
      return {
        ...state,
        runConfigByMessageId:
          runConfigByMessageId ?? state.runConfigByMessageId,
        runConfigByToolCallId:
          runConfigByToolCallId ?? state.runConfigByToolCallId,
        runIdByMessageId: runIdByMessageId ?? state.runIdByMessageId,
        runIdByToolCallId: runIdByToolCallId ?? state.runIdByToolCallId,
      };
    }
    case "messages.seed": {
      const runConfigByMessageId = new Map(state.runConfigByMessageId);
      const runConfigByToolCallId = new Map(state.runConfigByToolCallId);
      for (const message of action.history) {
        if (message.type !== "ai") continue;
        let owner: unknown = undefined;
        if (message.id) {
          if (!runConfigByMessageId.has(message.id))
            runConfigByMessageId.set(message.id, undefined);
          owner = runConfigByMessageId.get(message.id);
        }
        for (const toolCall of normalizeToolFields(message).tool_calls ?? []) {
          if (typeof toolCall !== "object" || toolCall === null || !toolCall.id)
            continue;
          if (!runConfigByToolCallId.has(toolCall.id))
            runConfigByToolCallId.set(toolCall.id, owner);
        }
      }
      return { ...state, runConfigByMessageId, runConfigByToolCallId };
    }
    case "messages.prune": {
      const messageIds = new Set<string>();
      const toolCallIds = new Set<string>();
      for (const message of action.history) {
        if (message.type !== "ai") continue;
        if (message.id) messageIds.add(message.id);
        for (const toolCall of normalizeToolFields(message).tool_calls ?? []) {
          if (typeof toolCall === "object" && toolCall !== null && toolCall.id)
            toolCallIds.add(toolCall.id);
        }
      }
      const survivingMessageIds = new Set(
        action.history.flatMap((message) => (message.id ? [message.id] : [])),
      );
      const attachmentsByMessageId = [
        ...state.attachmentsByMessageId.keys(),
      ].every((id) => survivingMessageIds.has(id))
        ? state.attachmentsByMessageId
        : new Map(
            [...state.attachmentsByMessageId].filter(([id]) =>
              survivingMessageIds.has(id),
            ),
          );
      return {
        ...state,
        attachmentsByMessageId,
        runConfigByMessageId: new Map(
          [...state.runConfigByMessageId].filter(([id]) => messageIds.has(id)),
        ),
        runConfigByToolCallId: new Map(
          [...state.runConfigByToolCallId].filter(([id]) =>
            toolCallIds.has(id),
          ),
        ),
        runIdByMessageId: new Map(
          [...state.runIdByMessageId].filter(([id]) => messageIds.has(id)),
        ),
        runIdByToolCallId: new Map(
          [...state.runIdByToolCallId].filter(([id]) => toolCallIds.has(id)),
        ),
      };
    }
    case "messages.reconciled": {
      if (state.autoCancelledToolCallTokens.size === 0) return state;
      let autoCancelledToolCallTokens:
        | Map<string, readonly LangChainMessage[]>
        | undefined;
      const toolResultIds = getToolResultIds(action.messages);
      for (const id of state.autoCancelledToolCallTokens.keys()) {
        if (toolResultIds.has(id)) {
          autoCancelledToolCallTokens ??= new Map(
            state.autoCancelledToolCallTokens,
          );
          autoCancelledToolCallTokens.delete(id);
        }
      }
      return autoCancelledToolCallTokens
        ? { ...state, autoCancelledToolCallTokens }
        : state;
    }
    case "interrupt.set":
      return { ...state, interruptRunConfig: action.runConfig };
    case "run.started": {
      const runId = String(state.nextRunId + 1);
      let pendingResume = state.pendingResume;
      let pendingToolCallIdsByRun = state.pendingToolCallIdsByRun;
      let startedMessages: LangChainMessage[] = action.messages;
      for (const [groupKey, entry] of state.pendingResume) {
        if (entry.queued === action.messages) {
          startedMessages = entry.messages;
          const nextPendingResume = new Map(state.pendingResume);
          nextPendingResume.delete(groupKey);
          pendingResume = nextPendingResume;
          if (groupKey.startsWith("run:")) {
            const nextPendingToolCallIdsByRun = new Map(
              state.pendingToolCallIdsByRun,
            );
            nextPendingToolCallIdsByRun.delete(groupKey.slice(4));
            pendingToolCallIdsByRun = nextPendingToolCallIdsByRun;
          }
          break;
        }
      }
      return {
        ...state,
        nextRunId: state.nextRunId + 1,
        currentRunId: runId,
        activeRunIds: new Set([...state.activeRunIds, runId]),
        pendingResume,
        queuedTurn:
          state.queuedTurn?.messages === action.messages
            ? null
            : state.queuedTurn,
        pendingToolCallIdsByRun,
        runErrorBalance: 0,
        startedMessages,
      };
    }
    case "run.finished": {
      const activeRunIds = new Set(state.activeRunIds);
      activeRunIds.delete(action.runId);
      return { ...state, activeRunIds, startedMessages: null };
    }
    case "run.preEventFailed": {
      const previous = action.previous;
      return {
        ...state,
        runConfigByMessageId: restoreMissingEntries(
          previous.runConfigByMessageId,
          state.runConfigByMessageId,
        ),
        runConfigByToolCallId: restoreMissingEntries(
          previous.runConfigByToolCallId,
          state.runConfigByToolCallId,
        ),
        runIdByMessageId: restoreMissingEntries(
          previous.runIdByMessageId,
          state.runIdByMessageId,
        ),
        runIdByToolCallId: restoreMissingEntries(
          previous.runIdByToolCallId,
          state.runIdByToolCallId,
        ),
        pendingToolCallIdsByRun: restoreMissingEntries(
          previous.pendingToolCallIdsByRun,
          state.pendingToolCallIdsByRun,
        ),
        toolResultBuffer: restoreMissingEntries(
          previous.toolResultBuffer,
          state.toolResultBuffer,
        ),
        autoCancelledToolCallTokens: restoreMissingEntries(
          previous.autoCancelledToolCallTokens,
          state.autoCancelledToolCallTokens,
        ),
        interruptRunConfig:
          state.interruptRunConfig === undefined
            ? previous.interruptRunConfig
            : state.interruptRunConfig,
      };
    }
    case "run.error":
      return {
        ...state,
        runErrorBalance: state.runErrorBalance + action.delta,
      };
    case "run.cancelled": {
      const toolResultBuffer = new Map([
        ...(state.queuedTurn?.results ?? []),
        ...state.toolResultBuffer,
      ]);
      const pendingToolCallIdsByRun = new Map(state.pendingToolCallIdsByRun);
      for (const toolCallId of toolResultBuffer.keys()) {
        const runId = state.runIdByToolCallId.get(toolCallId);
        if (runId && state.activeRunIds.has(runId))
          toolResultBuffer.delete(toolCallId);
      }
      for (const runId of state.activeRunIds)
        pendingToolCallIdsByRun.delete(runId);
      return {
        ...state,
        pendingResume: new Map(),
        queuedTurn: null,
        autoCancelledToolCallTokens: new Map(),
        toolResultBuffer,
        pendingToolCallIdsByRun,
        activeRunIds: new Set(),
        startedMessages: null,
        readyBatch: null,
      };
    }
    case "run.initialLoad":
      return {
        ...state,
        toolResultBuffer: new Map(),
        autoCancelledToolCallTokens: new Map(),
        pendingToolCallIdsByRun: new Map(),
        activeRunIds: new Set(),
        runConfigByMessageId: new Map(),
        runConfigByToolCallId: new Map(),
        runIdByMessageId: new Map(),
        runIdByToolCallId: new Map(),
        interruptRunConfig: undefined,
        startedMessages: null,
        readyBatch: null,
      };
    case "run.newTurn":
      return {
        ...state,
        toolResultBuffer: new Map(),
        pendingToolCallIdsByRun: new Map(),
        pendingResume: new Map(),
        queuedTurn: null,
        interruptRunConfig: undefined,
        readyBatch: null,
      };
    case "turn.enqueue":
      return {
        ...state,
        queuedTurn: { messages: action.messages, results: action.results },
      };
    case "results.clear":
      return {
        ...state,
        queuedTurn: null,
        toolResultBuffer: new Map(),
        pendingToolCallIdsByRun: new Map(),
        readyBatch: null,
      };
    case "results.buffer":
      return {
        ...state,
        toolResultBuffer: new Map(state.toolResultBuffer).set(
          action.message.tool_call_id,
          action.message,
        ),
        readyBatch: null,
      };
    case "results.received": {
      const toolResultBuffer = new Map(state.toolResultBuffer);
      const readyBatch = bufferToolResult(
        toolResultBuffer,
        action.pendingCalls,
        action.message,
      );
      return { ...state, toolResultBuffer, readyBatch };
    }
    case "results.flush": {
      if (action.expected.length === 0) return { ...state, readyBatch: null };
      const pendingToolCallIdsByRun = new Map(
        state.pendingToolCallIdsByRun,
      ).set(action.runId, action.expected);
      if (action.failed)
        return { ...state, pendingToolCallIdsByRun, readyBatch: null };
      const toolResultBuffer = new Map(state.toolResultBuffer);
      const readyBatch = takeCompleteToolResultBatch(
        toolResultBuffer,
        action.expected,
      );
      return {
        ...state,
        pendingToolCallIdsByRun,
        toolResultBuffer: readyBatch
          ? toolResultBuffer
          : state.toolResultBuffer,
        readyBatch,
      };
    }
    case "resume.enqueue": {
      const pendingResume = new Map(state.pendingResume);
      const queued = pendingResume.get(action.groupKey);
      if (queued) {
        const merged = [...queued.messages];
        for (const message of action.batch) {
          const index = merged.findIndex(
            (m) => m.tool_call_id === message.tool_call_id,
          );
          if (index >= 0) merged[index] = message;
          else merged.push(message);
        }
        pendingResume.set(action.groupKey, { ...queued, messages: merged });
      } else
        pendingResume.set(action.groupKey, {
          queued: action.batch,
          messages: action.batch,
        });
      return { ...state, pendingResume, readyBatch: null };
    }
    case "resume.release": {
      if (state.pendingResume.get(action.groupKey)?.queued !== action.batch)
        return state;
      const pendingResume = new Map(state.pendingResume);
      pendingResume.delete(action.groupKey);
      return { ...state, pendingResume };
    }
    case "resume.preEventFailed": {
      // The graph has none of the results the run left with, so they are held
      // again, except where a newer one came in.
      const toolResultBuffer = new Map(state.toolResultBuffer);
      for (const message of state.startedMessages ?? [])
        if (
          message.type === "tool" &&
          !toolResultBuffer.has(message.tool_call_id)
        )
          toolResultBuffer.set(message.tool_call_id, message);
      return { ...state, toolResultBuffer };
    }
    case "resume.clear":
      return {
        ...state,
        pendingResume: new Map(),
        queuedTurn: null,
        toolResultBuffer: getHeldToolResults(state),
      };
    case "cancellations.add": {
      const autoCancelledToolCallTokens = new Map(
        state.autoCancelledToolCallTokens,
      );
      for (const message of action.messages)
        autoCancelledToolCallTokens.set(message.tool_call_id, action.messages);
      return { ...state, autoCancelledToolCallTokens };
    }
    case "cancellations.remove": {
      if (
        action.token &&
        state.autoCancelledToolCallTokens.get(action.toolCallId) !==
          action.token
      )
        return state;
      const autoCancelledToolCallTokens = new Map(
        state.autoCancelledToolCallTokens,
      );
      autoCancelledToolCallTokens.delete(action.toolCallId);
      return { ...state, autoCancelledToolCallTokens };
    }
  }
};
