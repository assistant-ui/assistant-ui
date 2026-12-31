/// <reference types="@assistant-ui/core/store" preserve="true" />
"use client";

import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { AppendMessage, ToolExecutionStatus } from "@assistant-ui/core";
import {
  generateId,
  getExternalStoreMessages,
  pickExternalStoreSharedOptions,
} from "@assistant-ui/core";
import type { ThreadMessage } from "@assistant-ui/core";
import {
  collectStagedRunMessages,
  createCloudThreadListAdapterCreateFallback,
  createToolCallCancellationStub,
  getThreadMessageText,
  matchPendingToolApproval,
  type ToolApprovalBinding,
  scanPendingToolCalls,
} from "@assistant-ui/core/internal";
import {
  useCloudThreadListAdapter,
  useExternalStoreRuntime,
  useExternalMessageConverter,
  useRemoteThreadListRuntime,
} from "@assistant-ui/core/react";
import {
  useLatestRef,
  useToolApprovalDecisions,
} from "@assistant-ui/core/react/internal";
import { useAui, useAuiState } from "@assistant-ui/store";
import { useChannel, useStream } from "@langchain/react";
import type {
  LangChainBaseMessage,
  LangChainToolCall,
  UIMessage,
  UseStreamRuntimeOptions,
} from "./types";
import { getMessageModality, groupUIMessagesByParent } from "./converter";
export { groupUIMessagesByParent } from "./converter";
import {
  createLangChainMetadataKey,
  convertLangChainBaseMessage,
  getMessageContent,
  getMessageType,
  type BufferedReplyMetadata,
  type LangChainMessageConverterMetadata,
} from "./convertMessages";
import {
  attachSubagentTranscripts,
  createAttachMemo,
} from "./attachSubagentTranscripts";
import { useSubagentTranscripts } from "./useSubagentTranscripts";
import {
  createUIFoldMemo,
  createUISnapshotMemo,
  foldUIUpdates,
  mergeUIMessages,
  reconcileUISnapshot,
  UI_CUSTOM_CHANNELS,
} from "./uiMessages";
import { langChainExtras } from "./runtimeExtras";
import { resolveForkCheckpoint } from "./resolveForkCheckpoint";
import { useLangChainStreamingTiming } from "./streamingTiming";
import { LANGCHAIN_SDK } from "./sdkIdentity";
import { LangChainThreadController } from "./LangChainThreadController";
import type {
  HeldToolResult,
  LangChainThreadAction,
} from "./langChainThreadState";
import {
  decideHitlToolApproval,
  getHitlToolApprovalGates,
  projectHitlToolApprovals,
} from "./hitlToolApprovals";

export const runConfigToSubmitOptions = (
  runConfig: AppendMessage["runConfig"],
) =>
  runConfig?.custom
    ? { config: { configurable: runConfig.custom } }
    : undefined;

type NormalizedRunConfigOptions = NonNullable<
  ReturnType<typeof runConfigToSubmitOptions>
>;

export const getPendingToolCalls = (
  messages: readonly LangChainBaseMessage[],
): LangChainToolCall[] =>
  scanPendingToolCalls(
    messages,
    (message) => {
      const type = getMessageType(message);
      if (type === "ai") {
        return {
          toolCalls: (message.tool_calls ?? []).filter(
            (toolCall) => typeof toolCall === "object" && toolCall !== null,
          ),
        };
      }
      if (type === "tool" && message.tool_call_id) {
        return { toolCallId: message.tool_call_id };
      }
      return undefined;
    },
    (toolCall) => toolCall.id,
  );

const countToolCalls = (
  messages: readonly LangChainBaseMessage[],
  id: string,
) =>
  messages
    .flatMap((message) => message.tool_calls ?? [])
    .filter((toolCall) => toolCall?.id === id).length;

/**
 * The messages without the results that are still held. The SDK shows what a
 * submit carries at once, and keeps showing it when the submit fails, so a
 * held result there does not mean that the graph has it.
 */
const withoutHeldToolResults = (
  messages: readonly LangChainBaseMessage[],
  heldToolResults: ReadonlyMap<string, HeldToolResult>,
): readonly LangChainBaseMessage[] => {
  if (heldToolResults.size === 0) return messages;
  const heldIds = new Set(
    [...heldToolResults.values()].map(({ message }) => message.id),
  );
  return messages.filter(({ id }) => id === undefined || !heldIds.has(id));
};

/** The pending calls that have a held result of their own. */
const getHeldCalls = (
  messages: readonly LangChainBaseMessage[],
  heldToolResults: ReadonlyMap<string, HeldToolResult>,
): ReadonlyMap<LangChainToolCall, HeldToolResult> => {
  const heldCalls = new Map<LangChainToolCall, HeldToolResult>();
  if (heldToolResults.size === 0) return heldCalls;
  for (const toolCall of getPendingToolCalls(
    withoutHeldToolResults(messages, heldToolResults),
  )) {
    const held = heldToolResults.get(toolCall.id);
    if (held?.occurrence === countToolCalls(messages, toolCall.id))
      heldCalls.set(toolCall, held);
  }
  return heldCalls;
};

/** The pending calls of each turn, a turn ending at the next human message. */
const getPendingToolCallsByTurn = (
  messages: readonly LangChainBaseMessage[],
): LangChainToolCall[][] => {
  const pending = new Set(getPendingToolCalls(messages));
  const turns: LangChainToolCall[][] = [[]];
  for (const message of messages) {
    if (getMessageType(message) === "human") turns.push([]);
    for (const toolCall of message.tool_calls ?? [])
      if (toolCall?.id && pending.has(toolCall)) turns.at(-1)!.push(toolCall);
  }
  return turns.filter((toolCalls) => toolCalls.length > 0);
};

// The converter shows no part for a call without a name, so nothing answers it.
const isNamelessCall = (toolCall: LangChainToolCall) =>
  typeof toolCall.name !== "string";

const createNamelessCallAnswer = (
  toolCall: LangChainToolCall,
): HeldToolResult["message"] => ({
  id: generateId(),
  type: "tool",
  tool_call_id: toolCall.id,
  content: "The provider sent this tool call without a name.",
  status: "error",
});

const getToolApprovalBatch = (
  interrupts: readonly { id?: string; value?: unknown }[] | undefined,
  messages: readonly LangChainBaseMessage[],
  previous: ToolApprovalBinding | null,
) =>
  matchPendingToolApproval(
    interrupts,
    previous,
    messages,
    (message) => {
      const type = getMessageType(message);
      if (type === "ai" && message.tool_calls?.length)
        return { messageId: message.id, toolCalls: message.tool_calls };
      if (type === "tool" && message.tool_call_id)
        return { toolCallId: message.tool_call_id };
      return undefined;
    },
    getHitlToolApprovalGates,
  );

const toStagedHumanMessage = (
  msg: AppendMessage,
  id = generateId(),
): LangChainBaseMessage & { id: string } => ({
  id,
  _getType: () => "human",
  content: getMessageContent(msg),
});

const toMessageInput = (message: LangChainBaseMessage) => ({
  id: message.id,
  type: getMessageType(message),
  content: message.content,
  ...(message.name !== undefined && { name: message.name }),
  ...(message.additional_kwargs && {
    additional_kwargs: message.additional_kwargs,
  }),
  ...(message.tool_calls !== undefined &&
    message.tool_calls.length > 0 && { tool_calls: message.tool_calls }),
  ...(message.tool_call_id !== undefined && {
    tool_call_id: message.tool_call_id,
    status: message.status,
    artifact: message.artifact,
  }),
});

const truncateLangChainBaseMessages = (
  threadMessages: readonly ThreadMessage[],
  parentId: string | null,
): LangChainBaseMessage[] => {
  if (parentId === null) return [];
  const parentIndex = threadMessages.findIndex((m) => m.id === parentId);
  if (parentIndex === -1) return [];
  const truncated: LangChainBaseMessage[] = [];
  for (let i = 0; i <= parentIndex && i < threadMessages.length; i++) {
    truncated.push(
      ...getExternalStoreMessages<LangChainBaseMessage>(threadMessages[i]!),
    );
  }
  return truncated;
};

type DistributiveOmit<T, K extends keyof any> = T extends unknown
  ? Omit<T, K>
  : never;

const useStreamThreadRuntime = (
  options: DistributiveOmit<
    UseStreamRuntimeOptions,
    "cloud" | "scopeId" | "unstable_threadListAdapter" | "create" | "delete"
  >,
) => {
  const { adapters, autoCancelPendingToolCalls, unstable_allowCancellation } =
    options;
  const aui = useAui();
  const messagesKey = options.messagesKey ?? "messages";
  const uiStateKey = options.uiStateKey ?? "ui";

  const externalId = useAuiState((s) => s.threadListItem.externalId) as
    | string
    | null;
  // Set while a submit carries held results; called once the server has its run.
  const onResultsAcceptedRef = useRef<(() => void) | undefined>(undefined);
  const onCreated: typeof options.onCreated = (info) => {
    onResultsAcceptedRef.current?.();
    options.onCreated?.(info);
  };
  // Object.assign preserves the discriminated transport union; object spread
  // collapses its arms and no longer satisfies UseStreamOptions.
  const stream = useStream(
    Object.assign({}, options, { threadId: externalId, onCreated }),
  );
  const [threadController] = useState(() => new LangChainThreadController());
  const getVisibleStagedMessages = () =>
    threadController.getState().visibleStagedMessages;
  const visibleStagedMessages = useSyncExternalStore(
    threadController.subscribe,
    getVisibleStagedMessages,
    getVisibleStagedMessages,
  );
  const forkPending = useSyncExternalStore(
    threadController.subscribe,
    () => threadController.getState().forkPending,
    () => threadController.getState().forkPending,
  );

  const getHeldToolResults = () => threadController.getState().heldToolResults;
  const heldToolResults = useSyncExternalStore(
    threadController.subscribe,
    getHeldToolResults,
    getHeldToolResults,
  );

  const [toolStatuses, setToolStatuses] = useState<
    Record<string, ToolExecutionStatus>
  >({});
  // The calls Stop interrupted, until each reports its cancellation, the user
  // answers another call or a run starts.
  const stoppedToolCallIdsRef = useRef(new Set<string>());
  const hasExecutingTools = Object.values(toolStatuses).some(
    (s) => s?.type === "executing",
  );
  const effectiveIsRunning = stream.isLoading || hasExecutingTools;

  const [uiSnapshotMemo] = useState(createUISnapshotMemo);
  const uiStateValue = reconcileUISnapshot(
    stream.values[uiStateKey],
    uiSnapshotMemo,
  );

  const customEvents = useChannel(stream, UI_CUSTOM_CHANNELS, undefined, {
    subgraphs: true,
  });
  const [uiFoldMemo] = useState(createUIFoldMemo);
  const liveUiMessages = useMemo(
    () => foldUIUpdates(customEvents, uiFoldMemo),
    [customEvents, uiFoldMemo],
  );

  const mergedUiMessages = useMemo(
    () => mergeUIMessages(liveUiMessages, uiStateValue),
    [liveUiMessages, uiStateValue],
  );

  const uiMessagesByParent = useMemo(
    () => groupUIMessagesByParent<UIMessage>(mergedUiMessages),
    [mergedUiMessages],
  );

  const visibleMessages =
    visibleStagedMessages ?? (stream.messages as LangChainBaseMessage[]);

  const messageTiming = useLangChainStreamingTiming(
    visibleMessages,
    effectiveIsRunning,
  );

  const { transcripts: subagentTranscripts, ui: subagentUiMessages } =
    useSubagentTranscripts(stream, uiMessagesByParent);
  const threadUiMessagesByParent = useMemo(
    () =>
      subagentUiMessages.length === 0
        ? uiMessagesByParent
        : groupUIMessagesByParent<UIMessage>(
            mergeUIMessages(
              [...liveUiMessages, ...subagentUiMessages],
              uiStateValue,
            ),
          ),
    [uiMessagesByParent, liveUiMessages, subagentUiMessages, uiStateValue],
  );

  const toolApprovalBindingRef = useRef<ToolApprovalBinding | null>(null);
  const toolApprovalBatch = useMemo(
    () =>
      getToolApprovalBatch(
        stream.interrupts,
        stream.messages as readonly LangChainBaseMessage[],
        toolApprovalBindingRef.current,
      ),
    [stream.interrupts, stream.messages],
  );
  const { toolApprovals, respondToToolApproval } = useToolApprovalDecisions(
    toolApprovalBatch,
    toolApprovalBindingRef,
    projectHitlToolApprovals,
    decideHitlToolApproval,
  );

  const toolApprovalMessage = useMemo(() => {
    if (!toolApprovalBatch.message || !visibleStagedMessages)
      return toolApprovalBatch.message;
    const visible = getToolApprovalBatch(
      stream.interrupts,
      visibleStagedMessages,
      toolApprovalBatch.binding,
    );
    return visible.binding === toolApprovalBatch.binding
      ? visible.message
      : undefined;
  }, [toolApprovalBatch, stream.interrupts, visibleStagedMessages]);

  const [getConverterMetadataKey] = useState(createLangChainMetadataKey);
  const bufferedCalls = useMemo(
    () =>
      new Set(
        [
          ...getHeldCalls(
            stream.messages as readonly LangChainBaseMessage[],
            heldToolResults,
          ),
        ].flatMap(([toolCall, { status }]) =>
          status === "sending" ? [] : [toolCall],
        ),
      ),
    [stream.messages, heldToolResults],
  );
  const converterMetadata = useMemo<
    LangChainMessageConverterMetadata & BufferedReplyMetadata
  >(
    () => ({
      uiMessagesByParent: threadUiMessagesByParent,
      messageTiming,
      streamingMessage: stream.isLoading ? visibleMessages.at(-1) : undefined,
      toolApprovals,
      toolApprovalMessage,
      bufferedCalls,
    }),
    [
      threadUiMessagesByParent,
      messageTiming,
      stream.isLoading,
      visibleMessages,
      toolApprovals,
      toolApprovalMessage,
      bufferedCalls,
    ],
  );

  const threadMessages = useExternalMessageConverter({
    callback: convertLangChainBaseMessage,
    messages: visibleMessages,
    isRunning: effectiveIsRunning,
    metadata: converterMetadata,
    getMetadataKey: getConverterMetadataKey,
  });
  const [memo] = useState(createAttachMemo);
  const messagesWithTranscripts = useMemo(
    () => attachSubagentTranscripts(threadMessages, subagentTranscripts, memo),
    [threadMessages, subagentTranscripts, memo],
  );

  const streamRef = useLatestRef(stream);

  const dropHeldToolResults = useCallback(() => {
    threadController.dispatch({
      type: "dropToolResults",
      toolCallIds: threadController.getState().heldToolResults.keys(),
    });
  }, [threadController]);

  // Set when a run is stopped or a resume fails: the held results then wait
  // for the next message or result instead of starting a run by themselves.
  const autoResumeBlockedRef = useRef(false);
  const stopStream = () => {
    autoResumeBlockedRef.current = true;
    return streamRef.current.stop();
  };

  // The call occurrence each started run answered, by id. The run can fail
  // before the stream shows its answers, and the calls then only look open.
  const deliveredOccurrencesRef = useRef(new Map<string, number>());

  // Results stay held until the server has the run that carries them. `submit`
  // resolves for a run that could not start and reports it to `onError`.
  const submitToolResults = useCallback(
    async (
      results: readonly HeldToolResult[],
      submit: (onError: () => void) => Promise<void>,
      leavesTurn = false,
    ) => {
      const getHeld = ({ message }: HeldToolResult) => {
        const held = threadController
          .getState()
          .heldToolResults.get(message.tool_call_id);
        return held?.message.id === message.id ? held : undefined;
      };
      const drop = (accepted: readonly HeldToolResult[]) =>
        threadController.dispatch({
          type: "dropToolResults",
          toolCallIds: accepted.map(({ message }) => message.tool_call_id),
        });
      const sending = results.map((result): HeldToolResult => ({
        ...result,
        status: "sending",
      }));
      // Stop or a newer submit replaces the entries and settles them itself.
      const getUnsettled = () =>
        results.filter((result, index) => getHeld(result) === sending[index]);
      const onError = () => {
        const unsent = getUnsettled();
        if (unsent.length === 0) return;
        autoResumeBlockedRef.current = true;
        threadController.dispatch({ type: "holdToolResults", results: unsent });
      };
      threadController.dispatch({ type: "holdToolResults", results: sending });
      const onAccepted = () => {
        const accepted = results.filter((result) => getHeld(result));
        if (leavesTurn) deliveredOccurrencesRef.current.clear();
        else
          for (const { message, occurrence } of accepted)
            deliveredOccurrencesRef.current.set(
              message.tool_call_id,
              occurrence,
            );
        drop(accepted);
      };
      onResultsAcceptedRef.current = onAccepted;
      try {
        await submit(onError);
      } catch (error) {
        onError();
        throw error;
      } finally {
        if (onResultsAcceptedRef.current === onAccepted)
          onResultsAcceptedRef.current = undefined;
      }
      // A transport may start a run without naming it.
      drop(getUnsettled());
    },
    [threadController],
  );

  // A reload or an edit leaves the calls of the held results behind once its
  // run starts. Until then the calls stay open, and so do their results.
  const submitReplacingToolResults = (
    submit: (callbacks: { onError: () => void } | undefined) => Promise<void>,
  ) => {
    const results = [...threadController.getState().heldToolResults.values()];
    return submitToolResults(
      results,
      (onError) => submit(results.length > 0 ? { onError } : undefined),
      true,
    );
  };

  // The message whose submit answers the pending calls, until its run starts.
  const sendingMessageIdRef = useRef<string | undefined>(undefined);

  // A model rejects a history in which a call of the turn has no result, so
  // the graph resumes once every pending call of the turn has one.
  const releaseToolResults = useCallback(async () => {
    const { heldToolResults, forkPending } = threadController.getState();
    const current = streamRef.current;
    if (
      heldToolResults.size === 0 ||
      current.isLoading ||
      forkPending ||
      sendingMessageIdRef.current !== undefined
    )
      return;
    const messages = current.messages as readonly LangChainBaseMessage[];
    const heldCalls = getHeldCalls(messages, heldToolResults);
    const heldIds = new Set([...heldCalls.keys()].map(({ id }) => id));
    threadController.dispatch({
      type: "dropToolResults",
      toolCallIds: [...heldToolResults.keys()].filter((id) => !heldIds.has(id)),
    });
    const turn = getPendingToolCallsByTurn(
      withoutHeldToolResults(messages, heldToolResults),
    ).find(
      (toolCalls) =>
        toolCalls.some(
          (toolCall) => heldCalls.get(toolCall)?.status === "held",
        ) &&
        toolCalls.every(
          (toolCall) => heldCalls.has(toolCall) || isNamelessCall(toolCall),
        ),
    );
    if (!turn) return;
    const batch = turn.map(
      (toolCall): HeldToolResult =>
        heldCalls.get(toolCall) ?? {
          message: createNamelessCallAnswer(toolCall),
          config: undefined,
          occurrence: countToolCalls(messages, toolCall.id),
          status: "stopped",
        },
    );
    const config = batch.find((result) => result.config)?.config;
    await submitToolResults(batch, (onError) =>
      current.submit(
        { [messagesKey]: batch.map(({ message }) => message) },
        { ...(config && { config }), onError },
      ),
    );
  }, [threadController, streamRef, messagesKey, submitToolResults]);

  useEffect(() => {
    if (!stream.isLoading) return;
    autoResumeBlockedRef.current = false;
    sendingMessageIdRef.current = undefined;
    stoppedToolCallIdsRef.current.clear();
  }, [stream.isLoading]);

  useEffect(() => {
    if (stream.isLoading || stream.error || autoResumeBlockedRef.current)
      return;
    void releaseToolResults().catch((error: unknown) => {
      console.error("useStreamRuntime: tool result resume failed", error);
    });
  }, [stream.isLoading, stream.error, stream.messages, releaseToolResults]);

  const activeRunConfigRef = useRef<
    NormalizedRunConfigOptions["config"] | undefined
  >(undefined);
  const runConfigByMessageIdRef = useRef(
    new Map<string, NormalizedRunConfigOptions["config"] | undefined>(),
  );
  const activeThreadIdRef = useRef(externalId);
  const setActiveRunConfig = useCallback(
    (runConfig: AppendMessage["runConfig"]) => {
      activeRunConfigRef.current = runConfigToSubmitOptions(runConfig)?.config;
    },
    [],
  );
  const withActiveRunConfig = useCallback(
    (submitOptions?: Record<string, unknown>) => {
      if (submitOptions && "config" in submitOptions) return submitOptions;
      if (activeRunConfigRef.current === undefined) return submitOptions;
      return { ...submitOptions, config: activeRunConfigRef.current };
    },
    [],
  );

  useEffect(() => {
    if (
      activeThreadIdRef.current !== null &&
      activeThreadIdRef.current !== externalId
    ) {
      activeRunConfigRef.current = undefined;
      runConfigByMessageIdRef.current.clear();
      deliveredOccurrencesRef.current.clear();
      dropHeldToolResults();
    }
    activeThreadIdRef.current = externalId;
  }, [externalId, dropHeldToolResults]);

  useEffect(() => {
    const messages = stream.messages as readonly LangChainBaseMessage[];
    const owned = runConfigByMessageIdRef.current;
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages.at(i);
      if (
        !message?.id ||
        getMessageType(message) !== "ai" ||
        !message.tool_calls?.length
      ) {
        continue;
      }
      if (owned.has(message.id)) return;
      break;
    }
    for (const message of messages) {
      if (
        !message.id ||
        getMessageType(message) !== "ai" ||
        !message.tool_calls?.length ||
        owned.has(message.id)
      ) {
        continue;
      }
      owned.set(message.id, activeRunConfigRef.current);
    }
  }, [stream.messages]);

  const visibleMessagesRef = useRef(visibleMessages);
  useInsertionEffect(() => {
    visibleMessagesRef.current = visibleMessages;
  }, [visibleMessages]);

  const dispatchStaging = useCallback(
    (action: LangChainThreadAction, fallback = visibleMessagesRef.current) => {
      threadController.dispatch(action);
      visibleMessagesRef.current =
        threadController.getState().visibleStagedMessages ?? fallback;
    },
    [threadController],
  );

  const threadMessagesRef = useLatestRef(messagesWithTranscripts);

  useEffect(() => {
    const state = threadController.getState();
    if (state.stagedEntries.size === 0) return;
    const messages = stream.messages as LangChainBaseMessage[];
    dispatchStaging(
      {
        type: "reconcile",
        messages,
        visibleMessages: visibleMessagesRef.current,
      },
      state.stagedBaseMessages ?? messages,
    );
  }, [stream.messages, threadController, dispatchStaging]);

  const getStagedRun = (parentId: string | null) => {
    const { stagedEntries } = threadController.getState();
    return collectStagedRunMessages(
      visibleMessagesRef.current,
      parentId,
      (id) => {
        const entry = stagedEntries.get(id);
        return entry?.transcriptStatus === "sent" ? undefined : entry;
      },
    );
  };

  const appendVoiceTranscript = (message: ThreadMessage) => {
    const transcript = {
      id: message.id,
      _getType: () => (message.role === "assistant" ? "ai" : "human"),
      content: getThreadMessageText(message),
      ...(message.metadata.modality && {
        additional_kwargs: { modality: message.metadata.modality },
      }),
    };
    dispatchStaging({
      type: "stage",
      entry: {
        message: transcript,
        runConfig: undefined,
        reconcileOnEcho: false,
        baseMessageCount: streamRef.current.messages.length,
        transcriptStatus: "unsent",
      },
      visibleMessages: visibleMessagesRef.current,
    });
  };

  const getUnsentTranscripts = () => {
    const stagedEntries = threadController.getState().stagedEntries;
    return visibleMessagesRef.current.filter(
      (message) =>
        message.id !== undefined &&
        stagedEntries.get(message.id)?.transcriptStatus === "unsent",
    );
  };

  const setTranscriptStatus = (
    messages: readonly LangChainBaseMessage[],
    status: "unsent" | "sent",
  ) => {
    dispatchStaging({ type: "markTranscript", messages, status });
  };

  // Reserving before the submit keeps an overlapping submit from carrying the
  // same transcript; a failed submit hands it back to the next run.
  const submitCarryingTranscripts = async (
    transcripts: readonly LangChainBaseMessage[],
    submit: () => Promise<void>,
  ) => {
    setTranscriptStatus(transcripts, "sent");
    try {
      await submit();
    } catch (error) {
      setTranscriptStatus(transcripts, "unsent");
      throw error;
    }
  };

  const dropTranscripts = (messages: readonly LangChainBaseMessage[]) => {
    for (const message of messages) {
      if (
        message.id &&
        threadController.getState().stagedEntries.get(message.id)
          ?.transcriptStatus
      )
        removeStagedMessage(message.id);
    }
  };

  const isTranscriptMessage = (message: LangChainBaseMessage) => {
    const staged = message.id
      ? threadController.getState().stagedEntries.get(message.id)
      : undefined;
    if (staged?.transcriptStatus === "unsent") return true;
    const type = getMessageType(message);
    return (
      (type === "human" || type === "ai") &&
      getMessageModality(message.additional_kwargs) !== undefined
    );
  };

  // A transcript reaches the graph in the same input as the message after it, so
  // no checkpoint ends at one; a fork starts before the trailing transcripts.
  const planForkTranscripts = (parentId: string | null) => {
    const visible = visibleMessagesRef.current;
    const parentIndex =
      parentId == null ? -1 : visible.findIndex((m) => m.id === parentId);
    if (parentId != null && parentIndex === -1)
      return { forkParentId: parentId, transcripts: [], truncated: [] };

    let start = parentIndex + 1;
    while (start > 0 && isTranscriptMessage(visible[start - 1]!)) start--;
    return {
      forkParentId: start > 0 ? (visible[start - 1]!.id ?? null) : null,
      transcripts: visible.slice(start, parentIndex + 1),
      truncated: visible.slice(parentIndex + 1),
    };
  };

  const stageUserMessage = (msg: AppendMessage, reconcileOnEcho = false) => {
    const stagedMessage = toStagedHumanMessage(msg);
    dispatchStaging({
      type: "stage",
      entry: {
        message: stagedMessage,
        runConfig: msg.runConfig,
        reconcileOnEcho,
        baseMessageCount: streamRef.current.messages.length,
      },
      visibleMessages: visibleMessagesRef.current,
    });
    return stagedMessage;
  };

  const removeStagedMessage = (id: string) => {
    if (!threadController.getState().stagedEntries.has(id)) return;
    const visible = visibleMessagesRef.current;
    const nextMessages = visible.filter((message) => message.id !== id);
    dispatchStaging(
      { type: "remove", id, visibleMessages: visible },
      nextMessages,
    );
  };

  const supersedeFork = () => {
    // The submit that this ends must not settle the results it carries.
    threadController.dispatch({ type: "stopToolResults" });
    threadController.dispatch({ type: "supersedeFork" });
    return threadController.getState().forkGeneration;
  };

  const rethrowIfCurrentFork = (forkGeneration: number) => (error: unknown) => {
    if (threadController.getState().forkGeneration === forkGeneration)
      throw error;
    return null;
  };

  const extras = useMemo(
    () =>
      langChainExtras.provide({
        interrupt: stream.interrupt,
        interrupts: stream.interrupts,
        toolCalls: stream.toolCalls,
        subagents: stream.subagents,
        subgraphs: stream.subgraphs,
        stream,
        error: stream.error,
        submit: (values, submitOptions) => {
          const isResume = values == null || submitOptions?.command != null;
          return stream.submit(
            values,
            isResume ? withActiveRunConfig(submitOptions) : submitOptions,
          );
        },
        respond: (response, respondOptions) =>
          stream.respond(response, withActiveRunConfig(respondOptions)),
        respondAll: (responsesById, respondOptions) =>
          stream.respondAll(responsesById, withActiveRunConfig(respondOptions)),
        values: stream.values,
        messagesKey,
      }),
    [stream, messagesKey, withActiveRunConfig],
  );

  const runtime = useExternalStoreRuntime({
    ...pickExternalStoreSharedOptions(options),
    isRunning: stream.isLoading || forkPending,
    isLoading: stream.isThreadLoading,
    messages: messagesWithTranscripts,
    adapters,
    extras,
    unstable_enableToolInvocations: true,
    // A call the graph paused on an interrupt waits for the interrupt to be
    // answered; its frontend `execute` must not answer it instead. `false` on
    // a settled snapshot holds the call, and it is asked again once the
    // interrupt clears.
    unstable_isClientToolCall: () => {
      const current = streamRef.current;
      return !current.isLoading &&
        !threadController.getState().forkPending &&
        current.interrupts.length > 0
        ? false
        : undefined;
    },
    setToolStatuses,
    onNew: async (msg) => {
      if (!(msg.startRun ?? msg.role === "user")) {
        stageUserMessage(msg);
        return;
      }

      const stagedMessage = stageUserMessage(msg, true);
      if (threadController.getState().forkPending)
        threadController.dispatch({ type: "cancelFork" });
      const stagedMessageId = stagedMessage.id;
      setActiveRunConfig(msg.runConfig);
      const content = getMessageContent(msg);
      const messages = streamRef.current
        .messages as readonly LangChainBaseMessage[];
      const { heldToolResults } = threadController.getState();
      const pendingToolCalls = getPendingToolCalls(
        withoutHeldToolResults(messages, heldToolResults),
      )
        // LangChain rejects a tool message without a tool_call_id.
        .filter((toolCall) => toolCall.id);
      sendingMessageIdRef.current = stagedMessageId;
      // A null threadId is not a no-op for the SDK: it rebinds the controller
      // away from its self-created thread and forces a fresh one, so the
      // submit waits for initialization to produce an identity; core no
      // longer holds appends on that barrier.
      try {
        const { externalId } = await aui.threadListItem.initialize();
        // Read after the wait, as a tool can finish while the thread
        // initializes. The other held results answer no call here any more.
        const heldCalls = getHeldCalls(
          messages,
          threadController.getState().heldToolResults,
        );
        dropHeldToolResults();
        const batch = pendingToolCalls.flatMap((toolCall): HeldToolResult[] => {
          const held = heldCalls.get(toolCall);
          if (held) return [held];
          const occurrence = countToolCalls(messages, toolCall.id);
          return autoCancelPendingToolCalls !== false &&
            deliveredOccurrencesRef.current.get(toolCall.id) !== occurrence
            ? [
                {
                  message: {
                    id: generateId(),
                    ...createToolCallCancellationStub(toolCall),
                  },
                  config: undefined,
                  occurrence,
                  status: "stopped",
                },
              ]
            : [];
        });
        const transcripts = getUnsentTranscripts();
        await submitCarryingTranscripts(transcripts, () =>
          submitToolResults(batch, (onError) => {
            const current = streamRef.current;
            // The run in progress holds the results from here.
            if (current.isLoading) sendingMessageIdRef.current = undefined;
            return current.submit(
              {
                [messagesKey]: [
                  ...batch.map(({ message }) => message),
                  ...transcripts.map(toMessageInput),
                  {
                    id: stagedMessageId,
                    type: "human",
                    content,
                  },
                ],
              },
              {
                ...runConfigToSubmitOptions(msg.runConfig),
                ...(externalId != null ? { threadId: externalId } : {}),
                ...(batch.length > 0 && { onError }),
              },
            );
          }),
        );
      } catch (error) {
        removeStagedMessage(stagedMessageId);
        throw error;
      } finally {
        if (sendingMessageIdRef.current === stagedMessageId)
          sendingMessageIdRef.current = undefined;
      }
    },
    onVoiceTranscript: appendVoiceTranscript,
    onAddToolResult: async ({
      messageId,
      toolCallId,
      toolName,
      result,
      isError,
      artifact,
    }) => {
      const wasStopped = stoppedToolCallIdsRef.current.delete(toolCallId);
      if (!wasStopped) stoppedToolCallIdsRef.current.clear();
      const messages = streamRef.current
        .messages as readonly LangChainBaseMessage[];
      const pendingToolCalls = getPendingToolCalls(
        withoutHeldToolResults(
          messages,
          threadController.getState().heldToolResults,
        ),
      );
      if (!pendingToolCalls.some(({ id }) => id === toolCallId)) return;
      // A provider may reuse an id, and a component may still answer an earlier
      // call that had it. That answer must not go to the pending call.
      const madeCall = (message: LangChainBaseMessage) =>
        message.tool_calls?.some((toolCall) => toolCall?.id === toolCallId) ===
        true;
      const answered = threadMessagesRef.current.find(
        ({ id }) => id === messageId,
      );
      const callers = answered
        ? getExternalStoreMessages<LangChainBaseMessage>(answered).filter(
            madeCall,
          )
        : [];
      const pendingCallerId = messages.findLast(madeCall)?.id;
      if (
        callers.length > 0 &&
        !callers.some(({ id }) => id === pendingCallerId)
      )
        return;
      const runConfig = runConfigByMessageIdRef.current.has(messageId)
        ? runConfigByMessageIdRef.current.get(messageId)
        : activeRunConfigRef.current;
      threadController.dispatch({
        type: "holdToolResults",
        results: [
          {
            message: {
              id: generateId(),
              type: "tool",
              name: toolName,
              tool_call_id: toolCallId,
              content: JSON.stringify(result),
              ...(artifact !== undefined && { artifact }),
              status: isError ? "error" : "success",
            },
            config: runConfig,
            occurrence: countToolCalls(messages, toolCallId),
            status: wasStopped ? "stopped" : "held",
          },
        ],
      });
      // Stop reports a running tool as cancelled; sending that would start the
      // run the user just ended. Any other result asks the graph to go on,
      // unless its last run failed: then it waits for the next message too.
      if (!wasStopped && !streamRef.current.error) await releaseToolResults();
    },
    onRespondToToolApproval: async (options) => {
      const current = streamRef.current;
      const interrupt = current.interrupts[0];
      return respondToToolApproval(
        getToolApprovalBatch(
          current.interrupts,
          current.messages as readonly LangChainBaseMessage[],
          toolApprovalBindingRef.current,
        ),
        options,
        (response) =>
          current.respond(
            response,
            withActiveRunConfig(
              interrupt?.id === undefined
                ? undefined
                : { interruptId: interrupt.id },
            ),
          ),
      );
    },
    onReload: async (parentId, config) => {
      const forkGeneration = supersedeFork();
      try {
        await stopStream();
        if (threadController.getState().forkGeneration !== forkGeneration)
          return;
        const stagedRun = getStagedRun(parentId);
        if (stagedRun) {
          if (
            config.sourceId &&
            threadController.getState().stagedEntries.get(config.sourceId)
              ?.transcriptStatus
          )
            removeStagedMessage(config.sourceId);
          dispatchStaging({
            type: "promote",
            messages: stagedRun.messages,
            visibleMessages: visibleMessagesRef.current,
          });
          const runConfig = config.runConfig ?? stagedRun.runConfig;
          setActiveRunConfig(runConfig);
          const submitOptions = runConfigToSubmitOptions(runConfig);
          await submitCarryingTranscripts(stagedRun.messages, () =>
            submitReplacingToolResults((callbacks) =>
              stream.submit(
                {
                  [messagesKey]: stagedRun.messages.map(toMessageInput),
                },
                callbacks ? { ...submitOptions, ...callbacks } : submitOptions,
              ),
            ),
          );
          return;
        }

        const threadId = externalId ?? streamRef.current.threadId;
        if (!threadId || parentId == null) return;
        const s = streamRef.current;
        const fork = planForkTranscripts(parentId);
        const checkpoint = await resolveForkCheckpoint(
          s.client,
          threadId,
          s.messages as readonly LangChainBaseMessage[],
          fork.forkParentId,
          config.sourceId,
          messagesKey,
          fork.transcripts.length === 0,
        ).catch(rethrowIfCurrentFork(forkGeneration));
        if (threadController.getState().forkGeneration !== forkGeneration)
          return;
        if (!checkpoint) return;
        dropTranscripts(fork.truncated);
        setActiveRunConfig(config.runConfig);
        const input = [...checkpoint.carried, ...fork.transcripts];
        await submitCarryingTranscripts(fork.transcripts, () =>
          submitReplacingToolResults((callbacks) =>
            s.submit(
              input.length > 0
                ? { [messagesKey]: input.map(toMessageInput) }
                : null,
              {
                forkFrom: checkpoint.checkpointId,
                ...runConfigToSubmitOptions(config.runConfig),
                ...callbacks,
              },
            ),
          ),
        );
      } finally {
        threadController.dispatch({
          type: "finishFork",
          generation: forkGeneration,
        });
      }
    },
    onEdit: async (message) => {
      const forkGeneration = supersedeFork();
      try {
        await stopStream();
        if (threadController.getState().forkGeneration !== forkGeneration)
          return;
        if (!(message.startRun ?? message.role === "user")) {
          const truncated = truncateLangChainBaseMessages(
            threadMessagesRef.current,
            message.parentId,
          );
          const stagedMessage = toStagedHumanMessage(message);
          dropHeldToolResults();
          dispatchStaging({
            type: "stageEdit",
            entry: {
              message: stagedMessage,
              runConfig: message.runConfig,
              reconcileOnEcho: false,
              baseMessageCount: 0,
            },
            baseMessages: truncated,
          });
          return;
        }

        const threadId = externalId ?? streamRef.current.threadId;
        if (!threadId) return;
        const s = streamRef.current;
        const fork = planForkTranscripts(message.parentId);
        const checkpoint = await resolveForkCheckpoint(
          s.client,
          threadId,
          s.messages as readonly LangChainBaseMessage[],
          fork.forkParentId,
          message.sourceId,
          messagesKey,
          fork.transcripts.length === 0,
        ).catch(rethrowIfCurrentFork(forkGeneration));
        if (threadController.getState().forkGeneration !== forkGeneration)
          return;
        if (!checkpoint) return;
        dropTranscripts(fork.truncated);
        const content = getMessageContent(message);
        setActiveRunConfig(message.runConfig);
        await submitCarryingTranscripts(fork.transcripts, () =>
          submitReplacingToolResults((callbacks) =>
            s.submit(
              {
                [messagesKey]: [
                  ...checkpoint.carried.map(toMessageInput),
                  ...fork.transcripts.map(toMessageInput),
                  { type: "human", content },
                ],
              },
              {
                forkFrom: checkpoint.checkpointId,
                ...runConfigToSubmitOptions(message.runConfig),
                ...callbacks,
              },
            ),
          ),
        );
      } finally {
        threadController.dispatch({
          type: "finishFork",
          generation: forkGeneration,
        });
      }
    },
    onCancel:
      unstable_allowCancellation !== false
        ? async () => {
            for (const toolCallId of Object.keys(toolStatuses))
              stoppedToolCallIdsRef.current.add(toolCallId);
            threadController.dispatch({ type: "stopToolResults" });
            threadController.dispatch({ type: "cancelFork" });
            activeRunConfigRef.current = undefined;
            await stopStream();
          }
        : undefined,
  });

  return runtime;
};

/**
 * Creates an assistant-ui runtime backed by LangChain's `useStream` hook.
 * Accepts the same options as `useStream` from `@langchain/react`, plus
 * `cloud`, `scopeId`, and `adapters`.
 *
 * @example
 * ```tsx
 * import { useStreamRuntime } from "@assistant-ui/react-langchain";
 * import { AssistantRuntimeProvider } from "@assistant-ui/react";
 * import { Thread } from "@/components/assistant-ui/elements/thread.aui";
 *
 * function App() {
 *   const runtime = useStreamRuntime({
 *     assistantId: "agent",
 *     apiUrl: "http://localhost:2024",
 *   });
 *
 *   return (
 *     <AssistantRuntimeProvider runtime={runtime}>
 *       <Thread />
 *     </AssistantRuntimeProvider>
 *   );
 * }
 * ```
 */
export const useStreamRuntime = (rawOptions: UseStreamRuntimeOptions) => {
  const {
    cloud,
    scopeId,
    unstable_threadListAdapter,
    create,
    delete: deleteFn,
    onThreadIdChange,
    backgroundThreads,
    ...options
  } = rawOptions;

  const aui = useAui();
  const cloudAdapter = useCloudThreadListAdapter({
    sdk: LANGCHAIN_SDK,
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
      return useStreamThreadRuntime(options);
    },
    adapter,
    allowNesting: true,
    onThreadIdChange,
    backgroundThreads,
  });
};
