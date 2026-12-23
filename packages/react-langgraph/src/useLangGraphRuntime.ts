import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  LangChainMessage,
  LangChainMessageChunk,
  LangChainToolCall,
  UIMessage,
  UseLangGraphRuntimeOptions,
} from "./types";
import {
  decideHitlToolApproval,
  getHitlToolApprovalGates,
  getMessageModality,
  groupUIMessagesByParent,
  projectHitlToolApprovals,
  type HitlToolApprovalDecision,
} from "@assistant-ui/react-langchain/converter";
import {
  pickExternalStoreSharedOptions,
  createMessageQueue,
  type MessageQueueController,
  type AppendMessage,
  type CompleteAttachment,
  type ThreadMessage,
  generateId,
} from "@assistant-ui/core";
import type { ToolExecutionStatus } from "@assistant-ui/core";
import type { QueueItemState } from "@assistant-ui/core/store";
import {
  collectStagedRunMessages,
  createAbortableThreadLoad,
  createCloudThreadListAdapterCreateFallback,
  createToolCallCancellationStub,
  getThreadMessageText,
  matchPendingToolApproval,
  type ToolApprovalBinding,
} from "@assistant-ui/core/internal";
import {
  type DataMessagePartComponent,
  useCloudThreadListAdapter,
  useRemoteThreadListRuntime,
  useExternalMessageConverter,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import { useLatestRef } from "@assistant-ui/core/react/internal";
import { useAui } from "@assistant-ui/store";
import { useReplaySafeEffect } from "@assistant-ui/store/internal";
import {
  convertLangChainMessages,
  createLangGraphMetadataKey,
  getMessageContent,
} from "./convertLangChainMessages";
import {
  type LangGraphInterruptState,
  type LangGraphSendMessageConfig,
  useLangGraphMessagesInternal,
} from "./useLangGraphMessages";
import { getServerMessageId } from "./LangGraphMessageAccumulator";
import { appendLangChainChunk } from "./appendLangChainChunk";
import { useLangGraphStreamingTiming } from "./useLangGraphStreamingTiming";
import { LangGraphThreadController } from "./LangGraphThreadController";
import {
  createSerialRunQueue,
  SerialRunQueueDropError,
  type SerialRunQueue,
} from "./serialRunQueue";
import { langGraphExtras } from "./runtimeExtras";
import {
  filterUIMessagesBySurvivingIds,
  getPendingToolCallGroups,
  getPendingToolCalls,
  getToolResultIds,
  normalizeToolFields,
  hasToolResult,
  truncateLangChainMessages,
} from "./messageHelpers";
import { LANGGRAPH_SDK } from "./sdkIdentity";

const EMPTY_QUEUE_ITEMS: readonly QueueItemState[] = Object.freeze([]);
const subscribeNoop = () => () => {};

const STOPPED = Symbol("stopped");

const NO_DECISIONS: ReadonlyMap<string, HitlToolApprovalDecision> = new Map();

const getToolApprovalBatch = (
  interrupts: readonly LangGraphInterruptState[] | undefined,
  messages: readonly LangChainMessage[],
  previous: ToolApprovalBinding | null,
) =>
  matchPendingToolApproval(
    interrupts,
    previous,
    messages,
    (message) => {
      const type = message.type;
      if (type === "ai" && message.tool_calls?.length)
        return {
          messageId: getServerMessageId(message),
          toolCalls: message.tool_calls,
        };
      if (type === "tool" && message.tool_call_id)
        return { toolCallId: message.tool_call_id };
      return undefined;
    },
    getHitlToolApprovalGates,
  );

const restoreInOrder = <T extends { id?: string | undefined }>(
  current: readonly T[],
  snapshot: readonly T[],
  loadChanged: boolean,
): T[] => {
  const currentByKey = new Map(
    current.map((item) => [item.id ?? item, item] as const),
  );
  const snapshotKeys = new Set(snapshot.map((item) => item.id ?? item));
  if (loadChanged) {
    return [
      ...current,
      ...snapshot.filter((item) => !currentByKey.has(item.id ?? item)),
    ];
  }
  return [
    ...snapshot.map((item) => currentByKey.get(item.id ?? item) ?? item),
    ...current.filter((item) => !snapshotKeys.has(item.id ?? item)),
  ];
};

const toLangGraphUserMessage = (
  msg: AppendMessage,
  id = generateId(),
): LangChainMessage & { type: "human"; id: string } => ({
  id,
  type: "human",
  content: getMessageContent(msg),
});

const toLangGraphTranscriptMessage = (message: ThreadMessage) => {
  const fields = {
    id: message.id,
    content: getThreadMessageText(message),
    ...(message.metadata.modality && {
      additional_kwargs: { modality: message.metadata.modality },
    }),
  };
  return message.role === "assistant"
    ? { ...fields, type: "ai" as const }
    : { ...fields, type: "human" as const };
};

const isSpokenMessage = (message: LangChainMessage) =>
  (message.type === "human" || message.type === "ai") &&
  getMessageModality(message.additional_kwargs) !== undefined;

/** An id LangGraph routes a resume by: both servers key a resume map by xxh3-128 hex digests and treat any other object as a plain value. */
const isInterruptId = (key: string) => /^[0-9a-f]{32}$/.test(key);

/** Already keyed by interrupt id, the form LangGraph routes to that interrupt alone. */
const isResumeMap = (resume: unknown) => {
  if (typeof resume !== "object" || resume === null || Array.isArray(resume))
    return false;
  const keys = Object.keys(resume);
  return keys.length > 0 && keys.every(isInterruptId);
};

const useLangGraphRuntimeImpl = (
  options: UseLangGraphRuntimeOptions,
  loadRef: { current: UseLangGraphRuntimeOptions["load"] },
) => {
  const {
    autoCancelPendingToolCalls,
    adapters: { attachments, dictation, feedback, speech, voice } = {},
    unstable_allowCancellation,
    unstable_enableMessageQueue,
    stream,
    load,
    getCheckpointId,
    eventHandlers,
    uiStateKey,
    uiComponents,
  } = options;
  const aui = useAui();
  const pendingStateRef = useRef<Record<string, unknown> | undefined>(
    undefined,
  );
  const effectiveStateRef = useRef<Record<string, unknown> | undefined>(
    undefined,
  );
  const [optimisticState, setOptimisticState] = useState<
    Record<string, unknown> | undefined
  >();

  // Ref-based reconcile so inline `uiComponents` objects don't re-register
  // every render via `useEffect` dependency identity.
  const uiFallback = uiComponents?.fallback;
  const uiRenderers = uiComponents?.renderers;
  const registeredRenderersRef = useRef<Map<string, DataMessagePartComponent>>(
    new Map(),
  );
  const rendererCleanupsRef = useRef<Map<string, () => void>>(new Map());
  const fallbackRef = useRef<DataMessagePartComponent | undefined>(undefined);
  const fallbackCleanupRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    const registered = registeredRenderersRef.current;
    const cleanups = rendererCleanupsRef.current;

    for (const [name, prev] of registered) {
      if (uiRenderers?.[name] !== prev) {
        cleanups.get(name)?.();
        cleanups.delete(name);
        registered.delete(name);
      }
    }
    if (uiRenderers) {
      for (const [name, component] of Object.entries(uiRenderers)) {
        if (component && registered.get(name) !== component) {
          cleanups.set(name, aui.dataRenderers.setDataUI(name, component));
          registered.set(name, component);
        }
      }
    }

    if (uiFallback !== fallbackRef.current) {
      fallbackCleanupRef.current?.();
      fallbackCleanupRef.current = uiFallback
        ? aui.dataRenderers.setFallbackDataUI(uiFallback)
        : undefined;
      fallbackRef.current = uiFallback;
    }
  });

  useEffect(() => {
    const cleanups = rendererCleanupsRef.current;
    const registered = registeredRenderersRef.current;
    return () => {
      for (const cleanup of cleanups.values()) cleanup();
      cleanups.clear();
      registered.clear();
      fallbackCleanupRef.current?.();
      fallbackCleanupRef.current = undefined;
      fallbackRef.current = undefined;
    };
  }, []);
  const [threadController] = useState(() => new LangGraphThreadController());
  const stageAttachments = (
    id: string,
    attachments: readonly CompleteAttachment[] | undefined,
  ) => {
    if (attachments?.length)
      threadController.dispatch({ type: "attachments.stage", id, attachments });
  };
  const queuedReplyIds = useSyncExternalStore(
    threadController.subscribe,
    threadController.getQueuedReplyIds,
    threadController.getQueuedReplyIds,
  );
  const attachmentsByMessageId = useSyncExternalStore(
    threadController.subscribeState,
    () => threadController.getState().attachmentsByMessageId,
    () => threadController.getState().attachmentsByMessageId,
  );
  const hasStagedMessages = useSyncExternalStore(
    threadController.subscribeState,
    () => threadController.getState().stagedMessages.size > 0,
    () => threadController.getState().stagedMessages.size > 0,
  );
  const wrappedEventHandlers = useMemo(
    () =>
      ({
        ...eventHandlers,
        onError: (error: unknown) => {
          threadController.dispatch({ type: "run.error", delta: 1 });
          return eventHandlers?.onError?.(error);
        },
        onSubgraphError: (namespace: string, error: unknown) => {
          threadController.dispatch({ type: "run.error", delta: -1 });
          return eventHandlers?.onSubgraphError?.(namespace, error);
        },
        onValues: (values: unknown) => {
          setOptimisticState(undefined);
          return eventHandlers?.onValues?.(values);
        },
      }) satisfies UseLangGraphRuntimeOptions["eventHandlers"],
    [eventHandlers, threadController],
  );

  const rememberMessageOwnership = useCallback(
    (
      newMessages: (
        | LangChainMessage
        | (LangChainMessageChunk & { tool_calls?: LangChainToolCall[] })
      )[],
      runConfig: unknown,
    ) => {
      threadController.dispatch({
        type: "messages.remember",
        messages: newMessages,
        runConfig,
      });
    },
    [threadController],
  );

  const seedMessageOwnership = useCallback(
    (history: LangChainMessage[]) => {
      threadController.dispatch({ type: "messages.seed", history });
    },
    [threadController],
  );

  const pruneMessageCaches = useCallback(
    (history: LangChainMessage[]) => {
      threadController.dispatch({ type: "messages.prune", history });
    },
    [threadController],
  );

  const toolApprovalBindingRef = useRef<ToolApprovalBinding | null>(null);

  const rememberInterruptOwnership = useCallback(
    (
      nextInterrupts: readonly LangGraphInterruptState[] | undefined,
      runConfig: unknown,
      currentMessages: readonly LangChainMessage[],
    ) => {
      threadController.dispatch({
        type: "interrupt.set",
        runConfig: nextInterrupts === undefined ? undefined : runConfig,
      });
      toolApprovalBindingRef.current = getToolApprovalBatch(
        nextInterrupts,
        currentMessages,
        toolApprovalBindingRef.current,
      ).binding;
    },
    [threadController],
  );

  const getToolRunConfig = useCallback(
    (toolCallId: string, history: LangChainMessage[]) => {
      const { runConfigByToolCallId, runConfigByMessageId } =
        threadController.getState();
      if (runConfigByToolCallId.has(toolCallId))
        return runConfigByToolCallId.get(toolCallId);
      for (const message of history) {
        if (message.type !== "ai") continue;
        if (message.tool_calls?.some((toolCall) => toolCall?.id === toolCallId))
          return runConfigByMessageId.get(message.id ?? "");
      }
      return undefined;
    },
    [threadController],
  );

  const {
    interrupts,
    interruptsRef,
    values,
    setInterrupts,
    messages,
    messageMetadata,
    uiMessages,
    sendMessage,
    cancel,
    setMessages,
    setValues,
    setUIMessages,
    reconcileMessages,
    reconcileUIMessages,
    reconcileInterrupts,
  } = useLangGraphMessagesInternal({
    appendMessage: appendLangChainChunk,
    stream,
    eventHandlers: wrappedEventHandlers,
    onMessages: rememberMessageOwnership,
    onInterrupt: rememberInterruptOwnership,
    ...(uiStateKey !== undefined && { uiStateKey }),
  });
  const interrupt = interrupts?.[0];

  const [isRunning, setIsRunning] = useState(false);
  // The held set covers the calls left pending by the run that raised the
  // interrupt. The interrupt is reported once its own task stops, and parallel
  // tasks of that run may still add calls, so the set tracks the messages
  // until the run ends. After that it stays fixed: a resumed run keeps the
  // interrupt until its first update, and its own calls are not held by it.
  const heldToolCallIdsRef = useRef<{
    interrupt: LangGraphInterruptState;
    ids: ReadonlySet<string>;
    isFinal: boolean;
  } | null>(null);
  const heldToolCallIds =
    interrupt === undefined
      ? null
      : heldToolCallIdsRef.current?.interrupt === interrupt &&
          heldToolCallIdsRef.current.isFinal
        ? heldToolCallIdsRef.current
        : {
            interrupt,
            ids: new Set(
              getPendingToolCalls(messages).map((toolCall) => toolCall.id),
            ),
            isFinal: !isRunning,
          };
  useInsertionEffect(() => {
    heldToolCallIdsRef.current = heldToolCallIds;
  }, [heldToolCallIds]);

  const isRunningRef = useLatestRef(isRunning);
  const [isLoadingThread, setIsLoadingThread] = useState(
    () =>
      load !== undefined &&
      aui.threadListItem.source !== null &&
      aui.threadListItem.getState().externalId != null,
  );
  const [toolStatuses, setToolStatuses] = useState<
    Record<string, ToolExecutionStatus>
  >({});
  const toolArgsKeyOrderCacheRef = useRef<Map<string, Map<string, string[]>>>(
    new Map(),
  );
  const [getConverterMetadataKey] = useState(createLangGraphMetadataKey);
  const queueRef = useRef<MessageQueueController | null>(null);
  // The purpose rides along because only a refetch may be superseded by a
  // send: aborting an initial load would strand its history and loading flag.
  const [loadController] = useState(createAbortableThreadLoad);
  const hasExecutingTools = Object.values(toolStatuses).some(
    (s) => s?.type === "executing",
  );
  const effectiveIsRunning = isRunning || hasExecutingTools;

  const messageTiming = useLangGraphStreamingTiming(
    messages,
    effectiveIsRunning,
  );

  const uiMessagesByParent = useMemo(
    () => groupUIMessagesByParent<UIMessage>(uiMessages),
    [uiMessages],
  );

  const toolApprovalBatch = useMemo(
    () =>
      getToolApprovalBatch(
        interrupts,
        messages,
        toolApprovalBindingRef.current,
      ),
    [interrupts, messages],
  );
  useInsertionEffect(() => {
    toolApprovalBindingRef.current = toolApprovalBatch.binding;
  }, [toolApprovalBatch.binding]);

  const [heldToolApprovals, setHeldToolApprovals] = useState<{
    binding: ToolApprovalBinding | null;
    decisions: ReadonlyMap<string, HitlToolApprovalDecision>;
  } | null>(null);
  const heldToolApprovalsRef = useRef(heldToolApprovals);
  const toolApprovals = useMemo(
    () =>
      projectHitlToolApprovals(
        toolApprovalBatch.gates,
        heldToolApprovals !== null &&
          heldToolApprovals.binding === toolApprovalBatch.binding
          ? heldToolApprovals.decisions
          : NO_DECISIONS,
      ),
    [toolApprovalBatch.gates, toolApprovalBatch.binding, heldToolApprovals],
  );

  const converterMetadata = useMemo(
    () =>
      ({
        toolArgsKeyOrderCache: toolArgsKeyOrderCacheRef.current,
        uiMessagesByParent,
        messageTiming,
        attachmentsByMessageId,
        streamingMessage: isRunning ? messages.at(-1) : undefined,
        bufferedReplyIds: queuedReplyIds,
        toolApprovals,
        toolApprovalMessage: toolApprovalBatch.message,
      }) as unknown as useExternalMessageConverter.Metadata,
    [
      uiMessagesByParent,
      messageTiming,
      attachmentsByMessageId,
      isRunning,
      messages,
      queuedReplyIds,
      toolApprovals,
      toolApprovalBatch.message,
    ],
  );

  const sendMessageRef = useLatestRef(sendMessage);

  // Runs on a thread never overlap: a send arriving while a run is still
  // draining (e.g. a frontend tool result resuming the graph) waits for it to
  // settle. isRunning flips atomically with the final reconcile via onComplete.
  const runQueueRef = useRef<SerialRunQueue<{
    messages: LangChainMessage[];
    config: LangGraphSendMessageConfig;
    lookupCheckpoint?: (() => Promise<string | null>) | undefined;
    onLookupEnd?: ((sent: boolean) => void) | undefined;
    onPreEventFailure?: (() => void) | undefined;
    onFirstEvent?: (() => void) | undefined;
  }> | null>(null);
  const checkpointLookupRef = useRef<AbortController | null>(null);
  const truncationRef = useRef(0);
  const loadGenerationRef = useRef(0);
  runQueueRef.current ??= createSerialRunQueue({
    run: (
      {
        messages,
        config,
        lookupCheckpoint,
        onLookupEnd,
        onPreEventFailure,
        onFirstEvent,
      },
      onComplete,
    ) => {
      const started = threadController.dispatch({
        type: "run.started",
        messages,
      });
      const runId = started.currentRunId!;
      messages = started.startedMessages!;
      const unsentTranscriptIds =
        threadController.getState().unsentTranscriptIds;
      const carriedTranscriptIds = messages.flatMap((message) =>
        message.id !== undefined && unsentTranscriptIds.has(message.id)
          ? [message.id]
          : [],
      );
      threadController.dispatch({
        type: "transcripts.remove",
        ids: carriedTranscriptIds,
      });
      const restoreTranscripts = () => {
        threadController.dispatch({
          type: "transcripts.add",
          ids: carriedTranscriptIds,
        });
      };
      const send = (resolved: LangGraphSendMessageConfig) =>
        sendMessageRef.current(
          messages,
          resolved,
          (finalMessages) => {
            const wasActive = threadController
              .getState()
              .activeRunIds.has(runId);
            threadController.dispatch({ type: "run.finished", runId });
            if (wasActive) {
              flushBufferedToolResultsRef.current(
                runId,
                finalMessages,
                threadController.getState().runErrorBalance > 0,
              );
            }
            if (threadController.getState().runErrorBalance > 0) {
              threadController.dispatch({ type: "resume.clear" });
              runQueueRef.current!.drop();
            }
            onComplete();
          },
          onPreEventFailure,
          onFirstEvent,
        );
      let task: Promise<void>;
      if (lookupCheckpoint) {
        const lookup = new AbortController();
        checkpointLookupRef.current = lookup;
        const checkpoint = new Promise<string | null>((resolve, reject) => {
          lookup.signal.addEventListener("abort", () => resolve(null), {
            once: true,
          });
          lookupCheckpoint().then(resolve, reject);
        });
        task = checkpoint
          .catch((error: unknown) => {
            onPreEventFailure?.();
            throw error;
          })
          .then((checkpointId) => {
            if (checkpointLookupRef.current === lookup)
              checkpointLookupRef.current = null;
            if (lookup.signal.aborted) {
              threadController.dispatch({ type: "run.finished", runId });
              restoreTranscripts();
              if (
                lookup.signal.reason === STOPPED &&
                threadController.getState().currentRunId === runId
              )
                onLookupEnd?.(false);
              return;
            }
            onLookupEnd?.(true);
            return send(checkpointId ? { ...config, checkpointId } : config);
          });
      } else {
        task = send(config);
      }
      return task.catch((error: unknown) => {
        threadController.dispatch({ type: "run.finished", runId });
        restoreTranscripts();
        throw error;
      });
    },
    onRunningChange: setIsRunning,
  });
  const runQueue = runQueueRef.current;

  const cancelActiveRun = useCallback(
    (reason?: typeof STOPPED) => {
      threadController.dispatch({ type: "run.cancelled" });
      runQueue.drop();
      queueRef.current?.clear();
      checkpointLookupRef.current?.abort(reason);
      cancel();
    },
    [runQueue, cancel, threadController],
  );
  const cancelActiveRunRef = useLatestRef(cancelActiveRun);

  const langGraphMessagesRef = useRef(messages);
  useInsertionEffect(() => {
    langGraphMessagesRef.current = messages;
    threadController.dispatch({ type: "messages.reconciled", messages });
  }, [messages, threadController]);

  const handleSendMessage = (
    outgoing: LangChainMessage[],
    config: LangGraphSendMessageConfig,
    lookupCheckpoint?: () => Promise<string | null>,
    onLookupEnd?: (sent: boolean) => void,
    onPreEventFailure?: () => void,
    onFirstEvent?: () => void,
  ) => {
    // Only a refetch: its landing snapshot would erase the message just sent.
    loadController.abort("reload");
    seedMessageOwnership(langGraphMessagesRef.current);
    const state = pendingStateRef.current;
    pendingStateRef.current = undefined;
    const runConfig =
      config.command != null &&
      config.runConfig === undefined &&
      interruptsRef.current?.[0] !== undefined
        ? threadController.getState().interruptRunConfig
        : config.runConfig;
    // A bare resume answers every interrupt pending when it arrives; bind it
    // to the interrupt on the page now, before it waits in the queue.
    const shown =
      interruptsRef.current?.length === 1
        ? interruptsRef.current[0]
        : undefined;
    const command =
      config.command?.resume != null &&
      shown?.id !== undefined &&
      isInterruptId(shown.id) &&
      !isResumeMap(config.command.resume)
        ? { ...config.command, resume: { [shown.id]: config.command.resume } }
        : config.command;
    const resolvedConfig =
      runConfig === config.runConfig && command === config.command
        ? config
        : { ...config, runConfig, ...(command && { command }) };
    return runQueue.enqueue({
      messages: outgoing,
      config: state ? { ...resolvedConfig, state } : resolvedConfig,
      lookupCheckpoint,
      onLookupEnd,
      onFirstEvent,
      onPreEventFailure:
        onPreEventFailure &&
        (() => {
          if (pendingStateRef.current === undefined && state !== undefined)
            pendingStateRef.current = state;
          onPreEventFailure();
        }),
    });
  };

  const resolveRunGroupKey = useCallback(
    (
      message: Extract<LangChainMessage, { type: "ai" }>,
      toolCall: { id: string },
    ) => {
      const { runIdByToolCallId, runIdByMessageId } =
        threadController.getState();
      const toolRunId = runIdByToolCallId.get(toolCall.id);
      if (toolRunId) return `run:${toolRunId}`;
      if (message.id) {
        const runId = runIdByMessageId.get(message.id);
        if (runId) return `run:${runId}`;
      }
      for (const toolCall of message.tool_calls ?? []) {
        if (typeof toolCall !== "object" || toolCall === null) continue;
        if (!toolCall.id) continue;
        const runId = runIdByToolCallId.get(toolCall.id);
        if (runId) return `run:${runId}`;
      }
      return "run:unknown";
    },
    [threadController],
  );

  const releaseToolResultBatch = async (
    groupKey: string,
    batch: Extract<LangChainMessage, { type: "tool" }>[],
  ) => {
    if (threadController.getState().pendingResume.has(groupKey)) {
      threadController.dispatch({ type: "resume.enqueue", groupKey, batch });
      return;
    }
    const runConfig = batch
      .map((message) => getToolRunConfig(message.tool_call_id, messages))
      .find((config) => config !== undefined);
    threadController.dispatch({ type: "resume.enqueue", groupKey, batch });
    try {
      await handleSendMessage(batch, { runConfig });
    } catch (error) {
      if (!(error instanceof SerialRunQueueDropError)) throw error;
    } finally {
      threadController.dispatch({ type: "resume.release", groupKey, batch });
    }
  };

  const flushBufferedToolResults = (
    runId: string,
    finalMessages: LangChainMessage[],
    failed: boolean,
  ) => {
    const expected = getPendingToolCallGroups(finalMessages, resolveRunGroupKey)
      .filter((group) => group.key === `run:${runId}`)
      .flatMap((group) => group.toolCalls.map((toolCall) => toolCall.id));
    const batch = threadController.dispatch({
      type: "results.flush",
      runId,
      expected,
      failed,
    }).readyBatch;
    if (!batch) return;
    void releaseToolResultBatch(`run:${runId}`, batch).catch(
      (error: unknown) => {
        console.error("useLangGraphRuntime: tool result resume failed", error);
      },
    );
  };
  const flushBufferedToolResultsRef = useLatestRef(flushBufferedToolResults);

  const state = useMemo(
    () =>
      optimisticState ? { ...(values ?? {}), ...optimisticState } : values,
    [optimisticState, values],
  );
  useInsertionEffect(() => {
    effectiveStateRef.current = state;
  }, [state]);

  const setState = (
    next:
      | Record<string, unknown>
      | ((
          prev: Record<string, unknown> | undefined,
        ) => Record<string, unknown>),
  ) => {
    const resolved =
      typeof next === "function" ? next(effectiveStateRef.current) : next;
    effectiveStateRef.current = resolved;
    pendingStateRef.current = resolved;
    setOptimisticState(resolved);
  };

  const appendVoiceTranscript = (message: ThreadMessage) => {
    const transcript = toLangGraphTranscriptMessage(message);
    threadController.dispatch({
      type: "transcripts.add",
      ids: [transcript.id],
    });
    const nextMessages = [...langGraphMessagesRef.current, transcript];
    langGraphMessagesRef.current = nextMessages;
    setMessages(nextMessages);
  };

  const getUnsentTranscripts = () => {
    const unsent = threadController.getState().unsentTranscriptIds;
    if (unsent.size === 0) return [];
    return langGraphMessagesRef.current.filter(
      (message) => message.id !== undefined && unsent.has(message.id),
    );
  };

  // A transcript reaches the graph in the same input as the message after it, so
  // no checkpoint ends at one; a fork starts before the trailing transcripts.
  const splitTranscriptTail = (history: readonly LangChainMessage[]) => {
    const unsent = threadController.getState().unsentTranscriptIds;
    let start = history.length;
    while (start > 0) {
      const message = history[start - 1]!;
      const isUnsent = message.id !== undefined && unsent.has(message.id);
      if (!isUnsent && !isSpokenMessage(message)) break;
      start--;
    }
    const kept = new Set(history.map((message) => message.id));
    threadController.dispatch({ type: "transcripts.prune", ids: kept });
    return { base: history.slice(0, start), transcripts: history.slice(start) };
  };

  const runUserMessage = async (msg: AppendMessage) => {
    // A new turn abandons any half-collected parallel tool batch and any
    // queued resume; the cancellations below answer the dangling tool calls.
    const previous = threadController.getState();
    threadController.dispatch({ type: "run.newTurn" });
    runQueue.drop();
    const cancellations =
      autoCancelPendingToolCalls !== false
        ? getPendingToolCalls(messages)
            .filter((t) => t.id)
            .map(
              (t) =>
                createToolCallCancellationStub(t) satisfies LangChainMessage & {
                  type: "tool";
                },
            )
        : [];
    threadController.dispatch({
      type: "cancellations.add",
      messages: cancellations,
    });

    const humanMessage = toLangGraphUserMessage(msg);
    stageAttachments(humanMessage.id, msg.attachments);
    return handleSendMessage(
      [...cancellations, ...getUnsentTranscripts(), humanMessage],
      { runConfig: msg.runConfig },
      undefined,
      undefined,
      () => threadController.dispatch({ type: "run.preEventFailed", previous }),
    ).catch((error: unknown) => {
      for (const { tool_call_id: toolCallId } of cancellations) {
        threadController.dispatch({
          type: "cancellations.remove",
          toolCallId,
          token: cancellations,
        });
      }
      throw error;
    });
  };

  const getStagedRun = (parentId: string | null) => {
    const { stagedMessages, unsentTranscriptIds } = threadController.getState();
    return collectStagedRunMessages(
      langGraphMessagesRef.current,
      parentId,
      (id) => stagedMessages.get(id),
      (id, message) => (unsentTranscriptIds.has(id) ? message : undefined),
    );
  };

  const captureOperationSnapshot = () => ({
    loadGeneration: loadGenerationRef.current,
    messages: langGraphMessagesRef.current,
    uiMessages: uiMessagesRef.current,
    interrupts: interruptsRef.current,
    toolApprovalBinding: toolApprovalBindingRef.current,
    threadState: threadController.getState(),
    pendingState: pendingStateRef.current,
  });

  const pendingOperationRef = useRef<{
    snapshot: ReturnType<typeof captureOperationSnapshot>;
  } | null>(null);
  const beginOperation = () => {
    const pending = pendingOperationRef.current;
    const operation = {
      snapshot:
        pending?.snapshot.loadGeneration === loadGenerationRef.current
          ? pending.snapshot
          : captureOperationSnapshot(),
    };
    pendingOperationRef.current = operation;
    const clear = () => {
      if (pendingOperationRef.current === operation)
        pendingOperationRef.current = null;
    };
    return { snapshot: operation.snapshot, clear };
  };

  const restoreOperationSnapshot = (
    snapshot: ReturnType<typeof captureOperationSnapshot>,
    operation: number,
    omittedMessageIds: ReadonlySet<string> = new Set(),
  ) => {
    if (truncationRef.current !== operation) return;

    let restoredMessages: LangChainMessage[] = [];
    setMessages((current) => {
      restoredMessages = restoreInOrder(
        current.filter(
          (message) => !message.id || !omittedMessageIds.has(message.id),
        ),
        snapshot.messages,
        snapshot.loadGeneration !== loadGenerationRef.current,
      );
      return restoredMessages;
    });
    langGraphMessagesRef.current = restoredMessages;
    setUIMessages((current) =>
      restoreInOrder(
        current.filter((message) => !omittedMessageIds.has(message.id)),
        snapshot.uiMessages,
        snapshot.loadGeneration !== loadGenerationRef.current,
      ),
    );
    threadController.dispatch({
      type: "operation.restore",
      previous: snapshot.threadState,
    });
    threadController.dispatch({
      type: "run.preEventFailed",
      previous: snapshot.threadState,
    });
    if (pendingStateRef.current === undefined)
      pendingStateRef.current = snapshot.pendingState;
    toolApprovalBindingRef.current ??= snapshot.toolApprovalBinding;
    setInterrupts((current) => current ?? snapshot.interrupts);
    pruneMessageCaches(restoredMessages);
  };

  const stageUserMessage = (msg: AppendMessage) => {
    const stagedMessage = toLangGraphUserMessage(msg);
    stageAttachments(stagedMessage.id, msg.attachments);
    threadController.dispatch({
      type: "staged.set",
      entry: { message: stagedMessage, runConfig: msg.runConfig },
    });
    const nextMessages = [...langGraphMessagesRef.current, stagedMessage];
    langGraphMessagesRef.current = nextMessages;
    setMessages(nextMessages);
  };

  // The controller is created once; route through a ref so its driver runs the
  // latest runUserMessage (which closes over the current `messages`).
  const runUserMessageRef = useLatestRef(runUserMessage);

  if (unstable_enableMessageQueue && !queueRef.current) {
    queueRef.current = createMessageQueue({
      run: (message) => {
        void runUserMessageRef.current(message).catch(() => {});
      },
    });
  } else if (!unstable_enableMessageQueue && queueRef.current) {
    queueRef.current = null;
  }
  const queueController = unstable_enableMessageQueue ? queueRef.current : null;

  // Re-render when queued items change so the store re-syncs composer.queue.
  // The snapshot value itself is unused; the subscription is the point.
  useSyncExternalStore(
    queueController?.subscribe ?? subscribeNoop,
    () => queueController?.adapter.items ?? EMPTY_QUEUE_ITEMS,
    () => EMPTY_QUEUE_ITEMS,
  );
  useSyncExternalStore(
    queueController?.subscribe ?? subscribeNoop,
    () => queueController?.adapter.steerItems ?? EMPTY_QUEUE_ITEMS,
    () => EMPTY_QUEUE_ITEMS,
  );

  // Gate on effectiveIsRunning, not isRunning, so a queued message does not
  // start while a client tool from the just-finished run is still executing.
  const wasRunningRef = useRef(effectiveIsRunning);
  useEffect(() => {
    if (!wasRunningRef.current && effectiveIsRunning) {
      queueController?.notifyBusy();
    }
    if (wasRunningRef.current && !effectiveIsRunning) {
      queueController?.notifyIdle();
    }
    wasRunningRef.current = effectiveIsRunning;
  }, [effectiveIsRunning, queueController]);

  const threadMessages = useExternalMessageConverter({
    callback: convertLangChainMessages,
    messages,
    isRunning: effectiveIsRunning,
    metadata: converterMetadata,
    getMetadataKey: getConverterMetadataKey,
  });

  const threadMessagesRef = useLatestRef(threadMessages);

  const uiMessagesRef = useLatestRef(uiMessages);

  const threadListItem =
    aui.threadListItem.source !== null ? aui.threadListItem : undefined;

  const runLoad = useCallback(
    (purpose: "initial" | "reload" = "initial") => {
      const load = loadRef.current;
      if (!load || !threadListItem) return Promise.resolve();

      const externalId = threadListItem.getState().externalId;
      if (externalId == null) return Promise.resolve();

      // The initial load is already fetching what a refetch would ask for,
      // and taking it over strands its history if the refetch then fails.
      // Settle with the load deferred to, so awaiting a refetch still means
      // the thread is fresh.
      // The load rejects so a refetch deferring to it learns of the failure;
      // only the initial load's caller swallows it.
      return loadController.run({
        purpose,
        load: async (signal) => {
          const messagesAtLoadStart = langGraphMessagesRef.current;
          const uiMessagesAtLoadStart = uiMessagesRef.current;
          const interruptsAtLoadStart = interruptsRef.current;

          if (purpose === "initial") {
            threadController.dispatch({ type: "run.initialLoad" });
            pendingStateRef.current = undefined;
            effectiveStateRef.current = undefined;
            setOptimisticState(undefined);
            setValues(undefined);
            setIsLoadingThread(true);
          }
          // A refetch touches nothing else: the load boundary already decides
          // what a run started since keeps, so it needs no reset and no cancel.
          const {
            messages: loadedMessages,
            interrupts,
            uiMessages,
          } = await load(externalId, {
            signal,
          });
          if (signal.aborted) return;
          loadGenerationRef.current++;
          // Only an initial load is the whole thread; a refetch can race
          // output the server has not stored yet.
          const opts = { snapshotIsComplete: purpose === "initial" };
          const messages = loadedMessages.map((message) =>
            message.type === "ai" ? normalizeToolFields(message) : message,
          );
          reconcileMessages(messages, messagesAtLoadStart, opts);
          seedMessageOwnership(messages);
          reconcileUIMessages(uiMessages ?? [], uiMessagesAtLoadStart, opts);
          reconcileInterrupts(interrupts, interruptsAtLoadStart);
        },
        onSettled: () => {
          setIsLoadingThread(false);
        },
        onInitialError: (error) => {
          console.warn("useLangGraphRuntime: load handler rejected", error);
        },
      });
    },
    [
      threadListItem,
      loadRef,
      loadController,
      uiMessagesRef,
      interruptsRef,
      setValues,
      reconcileMessages,
      seedMessageOwnership,
      threadController,
      reconcileUIMessages,
      reconcileInterrupts,
    ],
  );

  useReplaySafeEffect(() => {
    runLoad();
    return () => {
      // Whatever is current, not this effect's own controller: a refetch swaps
      // the ref, and one in flight at unmount must be aborted too.
      loadController.abort();
      setIsLoadingThread(false);
    };
  }, [threadListItem]);

  useReplaySafeEffect(() => () => cancelActiveRunRef.current(), []);

  const runtime = useExternalStoreRuntime({
    ...pickExternalStoreSharedOptions(options),
    isRunning,
    isLoading: isLoadingThread,
    messages: threadMessages,
    unstable_enableToolInvocations: true,
    unstable_isClientToolCall: (toolCall) => {
      const held = heldToolCallIdsRef.current;
      if (
        isRunningRef.current ||
        held === null ||
        held.interrupt !== interruptsRef.current?.[0]
      )
        return undefined;
      return held.ids.has(toolCall.toolCallId) ? false : undefined;
    },
    setToolStatuses,
    adapters: {
      attachments,
      dictation,
      feedback,
      speech,
      voice,
    },
    extras: langGraphExtras.provide({
      interrupt,
      state,
      setState,
      messageMetadata,
      uiMessages,
      send: handleSendMessage,
    }),
    onNew: async (msg) => {
      if (!(msg.startRun ?? msg.role === "user")) {
        stageUserMessage(msg);
        return;
      }
      await runUserMessage(msg);
    },
    onVoiceTranscript: appendVoiceTranscript,
    ...(queueController && { queue: queueController.adapter }),
    onAddToolResult: async ({
      toolCallId,
      toolName,
      result,
      isError,
      artifact,
    }) => {
      const issuedInMessages = messages.some(
        (message) =>
          message.type === "ai" &&
          (message.tool_calls?.some((call) => call?.id === toolCallId) ||
            (Array.isArray(message.content) &&
              message.content.some(
                (part) =>
                  part?.type === "computer_call" && part.call_id === toolCallId,
              ))),
      );
      const issuedInPendingRun = [
        ...threadController.getState().pendingToolCallIdsByRun.values(),
      ].some((ids) => ids.includes(toolCallId));
      if (!issuedInMessages && !issuedInPendingRun) return;
      // A result for a call that already has a tool message (e.g. one
      // auto-cancelled when a new turn started, or a duplicate) must not resume
      // the graph with a second tool message. A call awaiting human input has
      // no tool message yet and stays on the normal pending path.
      if (hasToolResult(messages, toolCallId)) {
        threadController.dispatch({ type: "cancellations.remove", toolCallId });
        return;
      }
      if (
        threadController.getState().autoCancelledToolCallTokens.has(toolCallId)
      )
        return;
      const producingRunId = threadController
        .getState()
        .runIdByToolCallId.get(toolCallId);
      if (
        producingRunId &&
        threadController.getState().activeRunIds.has(producingRunId)
      ) {
        threadController.dispatch({
          type: "results.buffer",
          message: {
            type: "tool",
            name: toolName,
            tool_call_id: toolCallId,
            content: JSON.stringify(result),
            artifact,
            status: isError ? "error" : "success",
          },
        });
        return;
      }
      const pendingGroup = getPendingToolCallGroups(
        messages,
        resolveRunGroupKey,
      ).find((group) =>
        group.toolCalls.some((toolCall) => toolCall.id === toolCallId),
      );
      const savedGroup = producingRunId
        ? threadController
            .getState()
            .pendingToolCallIdsByRun.get(producingRunId)
        : undefined;
      let savedCalls: string[] | undefined;
      if (savedGroup?.includes(toolCallId)) {
        const toolResultIds = getToolResultIds(messages);
        savedCalls = savedGroup.filter((id) => !toolResultIds.has(id));
      }
      const groupKey =
        savedCalls !== undefined
          ? `run:${producingRunId}`
          : (pendingGroup?.key ?? `late:${toolCallId}`);
      const pendingCalls =
        savedCalls?.map((id) => ({ id })) ?? pendingGroup?.toolCalls ?? [];
      const queuedResume = threadController
        .getState()
        .pendingResume.get(groupKey)?.messages;
      const queuedIds = new Set(queuedResume?.map((m) => m.tool_call_id));
      const batch = threadController.dispatch({
        type: "results.received",
        pendingCalls: pendingCalls.filter((t) => !queuedIds.has(t.id)),
        message: {
          type: "tool",
          name: toolName,
          tool_call_id: toolCallId,
          content: JSON.stringify(result),
          artifact,
          status: isError ? "error" : "success",
        },
      }).readyBatch;
      if (!batch) return;
      await releaseToolResultBatch(groupKey, batch);
    },
    onRespondToToolApproval: async (options) => {
      const pending = interruptsRef.current;
      const current = pending?.length === 1 ? pending[0] : undefined;
      if (current === undefined) return;
      const { gates, binding } = getToolApprovalBatch(
        pending,
        langGraphMessagesRef.current,
        toolApprovalBindingRef.current,
      );
      toolApprovalBindingRef.current = binding;
      const held = heldToolApprovalsRef.current;
      const { decisions, response } = decideHitlToolApproval(
        gates,
        held !== null && held.binding === binding
          ? held.decisions
          : NO_DECISIONS,
        options,
      );
      const next = { binding, decisions };
      heldToolApprovalsRef.current = next;
      setHeldToolApprovals(next);
      if (!response) return;
      try {
        // An unkeyed resume goes to every interrupt waiting when it arrives,
        // even one raised after this answer; the id addresses the reviewed one.
        await handleSendMessage([], {
          command: {
            resume:
              current.id !== undefined && isInterruptId(current.id)
                ? { [current.id]: response }
                : response,
          },
        });
      } finally {
        if (heldToolApprovalsRef.current === next) {
          heldToolApprovalsRef.current = null;
          setHeldToolApprovals(null);
        }
      }
    },
    onEdit: getCheckpointId
      ? async (msg) => {
          const truncation = ++truncationRef.current;
          const { snapshot, clear } = beginOperation();
          threadController.dispatch({ type: "results.clear" });
          cancelActiveRun();
          const truncated = truncateLangChainMessages(
            threadMessagesRef.current,
            msg.parentId,
          );
          const keptUIMessages = filterUIMessagesBySurvivingIds(
            uiMessagesRef.current,
            truncated,
          );
          setMessages(truncated);
          setUIMessages(keptUIMessages);
          threadController.dispatch({
            type: "interrupt.set",
            runConfig: undefined,
          });
          toolApprovalBindingRef.current = null;
          setInterrupts(undefined);
          if (!(msg.startRun ?? msg.role === "user")) {
            pruneMessageCaches(truncated);
            const stagedMessage = toLangGraphUserMessage(msg);
            stageAttachments(stagedMessage.id, msg.attachments);
            threadController.dispatch({
              type: "staged.set",
              entry: { message: stagedMessage, runConfig: msg.runConfig },
            });
            const nextMessages = [...truncated, stagedMessage];
            langGraphMessagesRef.current = nextMessages;
            setMessages(nextMessages);
            clear();
            return;
          }
          const externalId = aui.threadListItem.getState().externalId;
          const { base, transcripts } = splitTranscriptTail(truncated);
          const editMessage = toLangGraphUserMessage(msg);
          stageAttachments(editMessage.id, msg.attachments);
          const shownMessages = [...truncated, editMessage];
          langGraphMessagesRef.current = shownMessages;
          setMessages(shownMessages);
          if (!externalId) pruneMessageCaches(shownMessages);
          const restore = () =>
            restoreOperationSnapshot(
              snapshot,
              truncation,
              new Set([editMessage.id]),
            );
          return handleSendMessage(
            [...transcripts, editMessage],
            { runConfig: msg.runConfig },
            externalId ? () => getCheckpointId(externalId, base) : undefined,
            externalId
              ? (sent) => {
                  if (sent) {
                    pruneMessageCaches(shownMessages);
                    return;
                  }
                  restore();
                }
              : undefined,
            restore,
            clear,
          ).finally(clear);
        }
      : undefined,
    ...(getCheckpointId || hasStagedMessages
      ? {
          onReload: async (parentId, config) => {
            const truncation = ++truncationRef.current;
            const stagedRun = getStagedRun(parentId);
            const snapshot = stagedRun ? captureOperationSnapshot() : null;
            queueRef.current?.clear();
            if (stagedRun && snapshot) {
              threadController.dispatch({
                type: "staged.remove",
                ids: stagedRun.messages.flatMap((message) =>
                  message.id ? [message.id] : [],
                ),
              });
              return handleSendMessage(
                stagedRun.messages,
                { runConfig: config.runConfig ?? stagedRun.runConfig },
                undefined,
                undefined,
                () => {
                  if (truncationRef.current !== truncation) return;
                  threadController.dispatch({
                    type: "staged.restore",
                    entries: snapshot.threadState.stagedMessages,
                  });
                  threadController.dispatch({
                    type: "run.preEventFailed",
                    previous: snapshot.threadState,
                  });
                },
              );
            }

            if (!getCheckpointId)
              throw new Error("Runtime does not support reloading messages.");

            const operation = beginOperation();
            threadController.dispatch({ type: "results.clear" });
            cancelActiveRun();
            const truncated = truncateLangChainMessages(
              threadMessagesRef.current,
              parentId,
            );
            const keptUIMessages = filterUIMessagesBySurvivingIds(
              uiMessagesRef.current,
              truncated,
            );
            setMessages(truncated);
            setUIMessages(keptUIMessages);
            threadController.dispatch({
              type: "interrupt.set",
              runConfig: undefined,
            });
            toolApprovalBindingRef.current = null;
            setInterrupts(undefined);
            const externalId = aui.threadListItem.getState().externalId;
            const { base, transcripts } = splitTranscriptTail(truncated);
            if (!externalId) {
              pruneMessageCaches(truncated);
              return handleSendMessage(
                transcripts,
                { runConfig: config.runConfig },
                undefined,
                undefined,
                () => restoreOperationSnapshot(operation.snapshot, truncation),
                operation.clear,
              ).finally(operation.clear);
            }
            // A regenerate that Stop abandons during the lookup sent nothing,
            // so the server thread still holds the previous answer.
            return handleSendMessage(
              transcripts,
              { runConfig: config.runConfig },
              () => getCheckpointId(externalId, base),
              (sent) => {
                if (sent) {
                  pruneMessageCaches(truncated);
                  return;
                }
                restoreOperationSnapshot(operation.snapshot, truncation);
              },
              () => restoreOperationSnapshot(operation.snapshot, truncation),
              operation.clear,
            ).finally(operation.clear);
          },
        }
      : {}),
    onCancel: unstable_allowCancellation
      ? async () => cancelActiveRun(STOPPED)
      : undefined,
    ...(load !== undefined && {
      onRefetchThread: () => runLoad("reload"),
    }),
  });

  return runtime;
};

export const useLangGraphRuntime = ({
  cloud,
  scopeId,
  unstable_threadListAdapter,
  create,
  delete: deleteFn,
  onThreadIdChange,
  threadId,
  initialThreadId,
  ...options
}: UseLangGraphRuntimeOptions) => {
  const aui = useAui();
  const loadRef = useLatestRef(options.load);
  const cloudAdapter = useCloudThreadListAdapter({
    sdk: LANGGRAPH_SDK,
    cloud,
    scopeId,
    create: createCloudThreadListAdapterCreateFallback(
      create,
      aui.threadListItem,
    ),
    delete: deleteFn,
  });

  const adapter = unstable_threadListAdapter ?? cloudAdapter;

  return useRemoteThreadListRuntime({
    runtimeHook: function RuntimeHook() {
      return useLangGraphRuntimeImpl(options, loadRef);
    },
    adapter,
    allowNesting: true,
    onThreadIdChange,
    threadId,
    initialThreadId,
  });
};
