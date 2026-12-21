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
import { useLatestRef } from "@assistant-ui/core/react/internal";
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
import type { LangChainThreadAction } from "./langChainThreadState";
import {
  decideHitlToolApproval,
  getHitlToolApprovalGates,
  projectHitlToolApprovals,
  type HitlToolApprovalDecision,
} from "./hitlToolApprovals";

const NO_DECISIONS: ReadonlyMap<string, HitlToolApprovalDecision> = new Map();

type HeldToolApprovals = {
  readonly binding: ToolApprovalBinding | null;
  readonly decisions: ReadonlyMap<string, HitlToolApprovalDecision>;
};

// A second pending interrupt would be stranded by the run that resumes the
// first, so approvals are offered only while one interrupt is pending.
const getSinglePendingInterrupt = (stream: {
  readonly interrupts: readonly { id?: string; value?: unknown }[];
}) => (stream.interrupts.length === 1 ? stream.interrupts[0] : undefined);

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

const getToolApprovalBatch = (
  interrupt: { id?: string; value?: unknown } | undefined,
  messages: readonly LangChainBaseMessage[],
  previous: ToolApprovalBinding | null,
) => {
  if (!interrupt) return { binding: null, message: undefined, gates: [] };
  return matchPendingToolApproval(
    interrupt.id || interrupt,
    previous,
    messages,
    getPendingToolCalls(messages),
    (message) =>
      getMessageType(message) === "ai" ? message.tool_calls : undefined,
    (calls) => getHitlToolApprovalGates(interrupt.value, calls),
  );
};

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
  // Object.assign preserves the discriminated transport union; object spread
  // collapses its arms and no longer satisfies UseStreamOptions.
  const stream = useStream(
    Object.assign({}, options, { threadId: externalId }),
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

  const [toolStatuses, setToolStatuses] = useState<
    Record<string, ToolExecutionStatus>
  >({});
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
  const toolApprovalInterrupt = getSinglePendingInterrupt(stream);
  const toolApprovalBatch = useMemo(
    () =>
      getToolApprovalBatch(
        toolApprovalInterrupt,
        stream.messages as readonly LangChainBaseMessage[],
        toolApprovalBindingRef.current,
      ),
    [toolApprovalInterrupt, stream.messages],
  );
  useInsertionEffect(() => {
    toolApprovalBindingRef.current = toolApprovalBatch.binding;
  }, [toolApprovalBatch.binding]);

  const [heldToolApprovals, setHeldToolApprovals] =
    useState<HeldToolApprovals | null>(null);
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

  const toolApprovalMessage = useMemo(() => {
    if (!toolApprovalBatch.message || !visibleStagedMessages)
      return toolApprovalBatch.message;
    return getToolApprovalBatch(
      toolApprovalInterrupt,
      visibleStagedMessages,
      toolApprovalBatch.binding,
    ).message;
  }, [toolApprovalBatch, toolApprovalInterrupt, visibleStagedMessages]);

  const [getConverterMetadataKey] = useState(createLangChainMetadataKey);
  const converterMetadata = useMemo<LangChainMessageConverterMetadata>(
    () => ({
      uiMessagesByParent: threadUiMessagesByParent,
      messageTiming,
      streamingMessage: stream.isLoading ? visibleMessages.at(-1) : undefined,
      toolApprovals,
      toolApprovalMessage,
    }),
    [
      threadUiMessagesByParent,
      messageTiming,
      stream.isLoading,
      visibleMessages,
      toolApprovals,
      toolApprovalMessage,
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
    }
    activeThreadIdRef.current = externalId;
  }, [externalId]);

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
      const cancellations =
        autoCancelPendingToolCalls !== false
          ? getPendingToolCalls(
              streamRef.current.messages as readonly LangChainBaseMessage[],
            )
              // LangChain rejects a tool message without a tool_call_id.
              .filter((toolCall) => toolCall.id)
              .map(createToolCallCancellationStub)
          : [];
      // A null threadId is not a no-op for the SDK: it rebinds the controller
      // away from its self-created thread and forces a fresh one, so the
      // submit waits for initialization to produce an identity; core no
      // longer holds appends on that barrier.
      try {
        const { externalId } = await aui.threadListItem.initialize();
        const transcripts = getUnsentTranscripts();
        await submitCarryingTranscripts(transcripts, () =>
          streamRef.current.submit(
            {
              [messagesKey]: [
                ...cancellations,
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
            },
          ),
        );
      } catch (error) {
        removeStagedMessage(stagedMessageId);
        throw error;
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
      if (
        !(streamRef.current.messages as LangChainBaseMessage[]).some(
          (message) =>
            message.tool_calls?.some((call) => call?.id === toolCallId),
        )
      )
        return;
      const runConfig = runConfigByMessageIdRef.current.has(messageId)
        ? runConfigByMessageIdRef.current.get(messageId)
        : activeRunConfigRef.current;
      await stream.submit(
        {
          [messagesKey]: [
            {
              type: "tool",
              name: toolName,
              tool_call_id: toolCallId,
              content: JSON.stringify(result),
              ...(artifact !== undefined && { artifact }),
              status: isError ? "error" : "success",
            },
          ],
        },
        runConfig === undefined ? undefined : { config: runConfig },
      );
    },
    onRespondToToolApproval: async (options) => {
      const current = streamRef.current;
      const interrupt = getSinglePendingInterrupt(current);
      const { gates, binding } = getToolApprovalBatch(
        interrupt,
        current.messages as readonly LangChainBaseMessage[],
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
        await current.respond(
          response,
          withActiveRunConfig(
            interrupt?.id === undefined
              ? undefined
              : { interruptId: interrupt.id },
          ),
        );
      } finally {
        if (heldToolApprovalsRef.current === next) {
          heldToolApprovalsRef.current = null;
          setHeldToolApprovals(null);
        }
      }
    },
    onReload: async (parentId, config) => {
      const forkGeneration = supersedeFork();
      try {
        await streamRef.current.stop();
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
          await submitCarryingTranscripts(stagedRun.messages, () =>
            stream.submit(
              {
                [messagesKey]: stagedRun.messages.map(toMessageInput),
              },
              runConfigToSubmitOptions(runConfig),
            ),
          );
          return;
        }

        const threadId = externalId;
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
          s.submit(
            input.length > 0
              ? { [messagesKey]: input.map(toMessageInput) }
              : null,
            {
              forkFrom: checkpoint.checkpointId,
              ...runConfigToSubmitOptions(config.runConfig),
            },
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
        await streamRef.current.stop();
        if (threadController.getState().forkGeneration !== forkGeneration)
          return;
        if (!(message.startRun ?? message.role === "user")) {
          const truncated = truncateLangChainBaseMessages(
            threadMessagesRef.current,
            message.parentId,
          );
          const stagedMessage = toStagedHumanMessage(message);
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

        const threadId = externalId;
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
            },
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
            threadController.dispatch({ type: "cancelFork" });
            activeRunConfigRef.current = undefined;
            await stream.stop();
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
 * import { AssistantRuntimeProvider, Thread } from "@assistant-ui/react";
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
  });
};
