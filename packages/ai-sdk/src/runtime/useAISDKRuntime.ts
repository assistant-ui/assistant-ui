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
import type {
  UIMessage,
  useChat,
  CreateUIMessage,
  UseChatHelpers,
} from "@ai-sdk/react";
import { isToolUIPart, generateId, getToolName } from "ai";
import {
  useExternalMessageConverter,
  useExternalStoreRuntime,
  useRuntimeAdapters,
  type JoinStrategy,
} from "@assistant-ui/core/react";
import type {
  SuggestionAdapter,
  ToolExecutionStatus,
} from "@assistant-ui/core";
import type {
  ExternalStoreAdapter,
  ExternalStoreSharedOptions,
  ThreadHistoryAdapter,
  AssistantRuntime,
  ThreadMessage,
  MessageFormatAdapter,
  MessageFormatItem,
  MessageFormatRepository,
  AppendMessage,
  RunConfig,
  McpAppMetadata,
  RespondToToolApprovalOptions,
  Unstable_ToolInteractionLog,
} from "@assistant-ui/core";
import {
  getExternalStoreMessages,
  pickExternalStoreSharedOptions,
} from "@assistant-ui/core";
import {
  appendToolInteraction,
  MessageRepository,
} from "@assistant-ui/core/internal";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import type { AssistantError, MessageStatus } from "@assistant-ui/core";
import { sliceMessagesUntil } from "../utils/sliceMessagesUntil";
import { toCreateMessage } from "../converters/toCreateMessage";
import { vercelAttachmentAdapter } from "../adapters/vercelAttachmentAdapter";
import { getVercelAIMessages } from "../utils/getVercelAIMessages";
import {
  AISDKMessageConverter,
  convertAISDKMessage,
  createAISDKMetadataKey,
  type AISDKMessageConverterMetadata,
} from "../converters/convertMessage";
import {
  unwrapModelContentEnvelope,
  wrapModelContentEnvelope,
} from "assistant-stream/internal";
import {
  type AISDKStorageFormat,
  aiSDKV6FormatAdapter,
} from "../adapters/aiSDKFormatAdapter";
import { useExternalHistory } from "./useExternalHistory";
import { toExportedMessageRepository } from "./formattedHistory";
import {
  NO_CANCELLED_MESSAGE_IDS,
  NO_SUPERSEDED_APPROVAL_PROJECTION,
  getChatRuntimeState,
  toApprovalResponses,
  subscribeToChatRuntimeState,
  notifyChatRuntimeState,
  getSupersededApprovalProjection,
} from "./aiSDKOwnerState";
import { useGeneratedSuggestions } from "./useGeneratedSuggestions";
import { useStreamingTiming } from "./useStreamingTiming";
import { useMessageQueue } from "./useMessageQueue";
import { aiSDKExtras } from "../aiSDKExtras";
import {
  getUnknownOutcomeMessageIds,
  isFailedRunStatus,
  isStoppedRunStatus,
  UNKNOWN_OUTCOME_ERROR_TEXT,
} from "../utils/unknownToolOutcome";

export type CustomToCreateMessageFunction = <
  UI_MESSAGE extends UIMessage = UIMessage,
>(
  message: AppendMessage,
) => CreateUIMessage<UI_MESSAGE>;

const toUIMessage = <UI_MESSAGE extends UIMessage>(
  createMessage: CreateUIMessage<UI_MESSAGE>,
  fallbackRole: UI_MESSAGE["role"],
): UI_MESSAGE =>
  ({
    ...createMessage,
    id: createMessage.id ?? generateId(),
    role: createMessage.role ?? fallbackRole,
  }) as UI_MESSAGE;

const toVoiceTranscriptUIMessage = <UI_MESSAGE extends UIMessage>(
  message: ThreadMessage,
): UI_MESSAGE =>
  ({
    id: message.id,
    role: message.role,
    parts: message.content
      .filter((part) => part.type === "text")
      .map((part) => ({ type: "text", text: part.text })),
    metadata: {
      ...(message.metadata.modality && { modality: message.metadata.modality }),
      ...(Object.keys(message.metadata.custom).length > 0 && {
        custom: message.metadata.custom,
      }),
    },
  }) as UI_MESSAGE;

export type AISDKRuntimeAdapter<UI_MESSAGE extends UIMessage = UIMessage> =
  ExternalStoreSharedOptions & {
    adapters?:
      | (NonNullable<ExternalStoreAdapter["adapters"]> & {
          history?: ThreadHistoryAdapter | undefined;
          suggestion?: SuggestionAdapter | undefined;
        })
      | undefined;
    toCreateMessage?: CustomToCreateMessageFunction;
    /** @deprecated Experimental since 2026-08-28. Not scheduled for removal; the API may change in any release. */
    unstable_messageRepositoryInstance?: MessageRepository | undefined;
    /**
     * The object a host answer belongs to, normally the `Chat` the runtime
     * renders. A host answer never reaches the `useChat` messages, so without
     * an owner it lives only as long as this runtime. With an owner, it
     * survives runtime remounts over the same chat.
     *
     * @deprecated Experimental since 2026-09-29. Not scheduled for removal; the API may change in any release.
     */
    unstable_hostApprovalOwner?: object | undefined;
    /**
     * Whether to automatically cancel pending interactive tool calls when the user sends a new message.
     *
     * When enabled (default), the pending tool calls will be marked as failed with an error message
     * indicating the user cancelled the tool call by sending a new message. A backend call whose
     * arguments were complete when its run failed may have run, so it is answered with an unknown
     * outcome instead and stays interrupted. This applies to every tool not registered on the client
     * as a `frontend` or `human` tool; register a confirmation tool with `type: "human"` to keep it
     * cancelled.
     *
     * @default true
     */
    cancelPendingToolCallsOnSend?: boolean | undefined;
    /**
     * Holds messages sent during a run in `composer.queue` until the run
     * settles. Steered messages dispatch before queued follow-ups.
     * @deprecated Experimental since 2026-10-15. Not scheduled for removal; the API may change in any release.
     */
    unstable_enableMessageQueue?: boolean | undefined;
    /**
     * Called when `runtime.thread.resumeRun(config)` is invoked.
     *
     * When omitted, `resumeRun` throws `"Runtime does not support resuming runs."`.
     * Provide this to bridge resume invocations into a custom replay channel
     * (for example, an SSE reconnect endpoint keyed by turn id).
     */
    onResume?: ExternalStoreAdapter["onResume"];
    canResume?: ExternalStoreAdapter["canResume"];
    /**
     * Called when `runtime.thread.resumeToolCall(options)` is invoked for a tool call the in-process tracker does not own.
     *
     * When omitted, `resumeToolCall` throws `"Tool call ${toolCallId} is not waiting for resume."`.
     * Provide this to bridge resume-tool-call invocations into a custom handler.
     */
    onResumeToolCall?: ExternalStoreAdapter["onResumeToolCall"];
    /**
     * Answers tool approval requests through a host-owned channel instead of the AI SDK's `addToolApprovalResponse`.
     *
     * Called for every approval request in the thread with the complete response, including option and free-form answers. Hand requests the host does not own to `respondViaAISDK`, which is what runs when this option is omitted. The answer applies to the approval when the handler starts and is removed if it throws. It is never written into the `useChat` messages, so `sendAutomaticallyWhen` cannot forward it. With a history adapter, the answer is stored with its message once the handler resolves and returns on reload. With `unstable_hostApprovalOwner`, in-memory answers survive runtime remounts over the same chat; without an owner or history adapter, they last only as long as the runtime. Bring the resumed run back into the chat, for example with `resumeStream`, and have the endpoint refuse a second resume.
     *
     * While a handler is set, an approval's `display`, `allowFreeform`, `dismissible` and `options` reach the renderer, because the handler can receive answers the AI SDK cannot carry. A stream declares them through the `approvalDescriptor` of its `tool-approval-request` chunk, the one approval field the AI SDK keeps opaque; the converter reads the request and answer fields from that descriptor when the approval itself lacks them.
     */
    onRespondToToolApproval?:
      | ((
          response: RespondToToolApprovalOptions,
          context: {
            toolCallId: string;
            toolName: string;
            /** Sends this response through the AI SDK's `addToolApprovalResponse`, which carries only `approved` and `reason`. */
            respondViaAISDK: () => Promise<void>;
          },
        ) => Promise<void> | void)
      | undefined;
    /**
     * How consecutive assistant messages are rendered.
     *
     * `"concat-content"` (the default) merges them into a single thread message.
     * `"none"` keeps each assistant message as its own thread message, which is
     * useful when a backend persists proactive or consecutive assistant messages
     * as separate entries.
     */
    joinStrategy?: JoinStrategy | undefined;
    /**
     * A branch-aware AI SDK message tree seeded once when `useChat` is empty.
     * After that seed, live updates come only from `useChat`. A later empty
     * chat or a new object identity does not reload the tree.
     */
    messageRepository?: MessageFormatRepository<UI_MESSAGE>;
    /**
     * Called after an explicit `switchToBranch` (for example a BranchPicker
     * click). Complements `setMessages` and does not enable switching by itself.
     *
     * @deprecated Experimental since 2026-06-23. Not scheduled for removal; the API may change in any release.
     */
    unstable_onBranchChange?: ExternalStoreAdapter["unstable_onBranchChange"];
  };

const findRawToolMessageIndex = <UI_MESSAGE extends UIMessage>(
  messages: readonly UI_MESSAGE[],
  messageId: string,
  toolCallId: string,
  joinStrategy: JoinStrategy | undefined,
) => {
  const containsToolCall = (message: UI_MESSAGE) =>
    message.parts?.some(
      (part) =>
        typeof part?.type === "string" &&
        isToolUIPart(part) &&
        part.toolCallId === toolCallId,
    ) === true;

  const messageIndex = messages.findIndex(
    (message) => message.id === messageId,
  );
  if (messageIndex === -1) return -1;
  if (containsToolCall(messages[messageIndex]!)) return messageIndex;
  if (joinStrategy === "none" || messages[messageIndex]?.role !== "assistant")
    return -1;

  let start = messageIndex;
  while (start > 0 && messages[start - 1]?.role === "assistant") start--;

  let end = messageIndex;
  while (end + 1 < messages.length && messages[end + 1]?.role === "assistant")
    end++;

  for (let index = start; index <= end; index++) {
    if (containsToolCall(messages[index]!)) return index;
  }
  return -1;
};

const toChatError = (error: Error): AssistantError => {
  const { code, statusCode } = error as {
    code?: unknown;
    statusCode?: unknown;
  };
  return {
    code:
      typeof code === "string"
        ? code
        : error.name !== "Error"
          ? error.name
          : "unknown",
    message: error.message,
    ...(typeof statusCode === "number" && { statusCode }),
  };
};

export const useAISDKRuntime = <UI_MESSAGE extends UIMessage = UIMessage>(
  chatHelpers: ReturnType<typeof useChat<UI_MESSAGE>>,
  adapter: AISDKRuntimeAdapter<UI_MESSAGE> = {},
) => {
  const {
    adapters,
    toCreateMessage: customToCreateMessage,
    cancelPendingToolCallsOnSend = true,
    onResume,
    canResume,
    onResumeToolCall,
    onRespondToToolApproval: customOnRespondToToolApproval,
    joinStrategy,
    messageRepository,
    unstable_onBranchChange,
    unstable_enableMessageQueue,
  } = adapter;
  const suggestionAdapter = adapters?.suggestion;
  const contextAdapters = useRuntimeAdapters();
  const [queueError, setQueueError] = useState<Error>();
  const runtimeError = unstable_enableMessageQueue
    ? (queueError ?? chatHelpers.error)
    : chatHelpers.error;
  const [toolStatuses, setToolStatuses] = useState<
    Record<string, ToolExecutionStatus>
  >({});
  const [cancelledMessages, setCancelledMessages] = useState<{
    chatId: string;
    ids: ReadonlySet<string>;
  } | null>(null);
  // Set by hosts that own the chat across runtime lifetimes, so a host answer
  // outlives a remount over that same chat.
  const approvalOwner = adapter.unstable_hostApprovalOwner;
  const chatRuntimeState = getChatRuntimeState(approvalOwner);
  const ownedApprovals = chatRuntimeState?.approvals;
  const localCancelledToolCallIdsRef = useRef(new Set<string>());
  const cancelledToolCallIds =
    chatRuntimeState?.cancelledToolCallIds ??
    localCancelledToolCallIdsRef.current;
  const ownedCancelledMessageIds = useSyncExternalStore(
    useCallback(
      (listener) =>
        approvalOwner
          ? subscribeToChatRuntimeState(approvalOwner, listener)
          : () => {},
      [approvalOwner],
    ),
    useCallback(
      () => chatRuntimeState?.cancelledMessageIds ?? NO_CANCELLED_MESSAGE_IDS,
      [chatRuntimeState],
    ),
    () => NO_CANCELLED_MESSAGE_IDS,
  );
  const [toolApprovalResponses, setToolApprovalResponses] = useState<
    ReadonlyMap<string, RespondToToolApprovalOptions>
  >(() => toApprovalResponses(ownedApprovals));
  const [toolArtifacts, setToolArtifacts] = useState<
    ReadonlyMap<string, unknown>
  >(() => new Map());
  const [toolInteractions, setToolInteractions] = useState<
    ReadonlyMap<string, Unstable_ToolInteractionLog>
  >(() => new Map());
  // Loaded from a history that tracks runs: an interrupted message, or one another session still writes.
  const [runStatuses, setRunStatuses] = useState<
    ReadonlyMap<string, MessageStatus>
  >(() => new Map());
  const toolApprovalResponsesRef = useRef(
    new Map(toApprovalResponses(ownedApprovals)),
  );
  const ownedApprovalIdsRef = useRef(new Set(ownedApprovals?.keys()));
  const hostApprovalIdsRef = useRef(new Set<string>(ownedApprovals?.keys()));

  // The owner's record is shared, so this runtime re-reads it whenever it is
  // written rather than only at mount: the write may come from a runtime that
  // has since unmounted, or from another runtime mounted over the same owner.
  useEffect(() => {
    if (!approvalOwner || !ownedApprovals) return undefined;
    const sync = () => {
      for (const id of ownedApprovalIdsRef.current)
        toolApprovalResponsesRef.current.delete(id);
      for (const [id, entry] of ownedApprovals)
        toolApprovalResponsesRef.current.set(id, entry.response);
      ownedApprovalIdsRef.current = new Set(ownedApprovals.keys());
      hostApprovalIdsRef.current = new Set(
        toolApprovalResponsesRef.current.keys(),
      );
      setToolApprovalResponses((prev) => {
        const next = new Map(toolApprovalResponsesRef.current);
        const unchanged =
          prev.size === next.size &&
          [...next].every(([id, response]) => prev.get(id) === response);
        return unchanged ? prev : next;
      });
    };
    const unsubscribe = subscribeToChatRuntimeState(approvalOwner, sync);
    // The state was seeded during render, so a write landing between then and
    // this subscription would otherwise never be seen.
    sync();
    return unsubscribe;
  }, [approvalOwner, ownedApprovals]);

  // A runtime kept mounted across a change of owner must not carry the
  // previous chat's answers: a reused approval id would render as already
  // answered and reject a genuine response.
  const lastApprovalOwnerRef = useRef(approvalOwner);
  if (lastApprovalOwnerRef.current !== approvalOwner) {
    lastApprovalOwnerRef.current = approvalOwner;
    hostApprovalIdsRef.current = new Set<string>(ownedApprovals?.keys());
    toolApprovalResponsesRef.current = new Map(
      toApprovalResponses(ownedApprovals),
    );
    ownedApprovalIdsRef.current = new Set(ownedApprovals?.keys());
    setToolApprovalResponses(new Map(toolApprovalResponsesRef.current));
  }
  const toolArgsKeyOrderCacheRef = useRef<Map<string, Map<string, string[]>>>(
    new Map(),
  );
  const [createdAtCaches] = useState(
    () => new Map<string, Map<string, Date>>(),
  );
  let createdAtCache = createdAtCaches.get(chatHelpers.id);
  if (!createdAtCache) {
    createdAtCache = new Map();
    createdAtCaches.set(chatHelpers.id, createdAtCache);
  }
  const toolLastInputCacheRef = useRef<Map<string, ReadonlyJSONObject>>(
    new Map(),
  );
  const toolArgsTextCacheRef = useRef<
    NonNullable<AISDKMessageConverterMetadata["toolArgsTextCache"]>
  >(new WeakMap());
  const mcpAppMetadataCacheRef = useRef<Map<string, McpAppMetadata>>(new Map());
  const toolArtifactsRef = useRef<Map<string, unknown>>(new Map());
  const toolInteractionsRef = useRef<Map<string, Unstable_ToolInteractionLog>>(
    new Map(),
  );
  const lastRunConfigRef = useRef<RunConfig | undefined>(undefined);
  const restoreToolArtifacts = useCallback((next: Map<string, unknown>) => {
    toolArtifactsRef.current = next;
    setToolArtifacts(next);
  }, []);
  const restoreToolInteractions = useCallback(
    (next: Map<string, Unstable_ToolInteractionLog>) => {
      toolInteractionsRef.current = next;
      setToolInteractions(next);
    },
    [],
  );
  const getToolArtifacts = useCallback(() => toolArtifactsRef.current, []);
  const getToolInteractions = useCallback(
    () => toolInteractionsRef.current,
    [],
  );

  const hasExecutingTools = Object.values(toolStatuses).some(
    (s) => s?.type === "executing",
  );
  const providerIsRunning =
    chatHelpers.status === "submitted" || chatHelpers.status === "streaming";
  const isRunning = providerIsRunning || hasExecutingTools;
  const wasProviderRunningRef = useRef(providerIsRunning);

  const messageTiming = useStreamingTiming(chatHelpers.messages, isRunning);

  // Flag the streaming message optimistic: its id can be swapped for a server
  // id mid-run, and the repository then drops the orphaned pre-swap id (#4037).
  const lastMessage = chatHelpers.messages.at(-1);
  const optimisticMessageId =
    isRunning && lastMessage?.role === "assistant" ? lastMessage.id : undefined;

  const cancelledMessageIds = chatRuntimeState
    ? ownedCancelledMessageIds
    : cancelledMessages?.chatId === chatHelpers.id
      ? cancelledMessages.ids
      : NO_CANCELLED_MESSAGE_IDS;
  const supportsRichToolApprovalResponses =
    customOnRespondToToolApproval != null;
  const supersededApprovalProjectionRef = useRef(
    NO_SUPERSEDED_APPROVAL_PROJECTION,
  );
  const supersededApprovalProjection = useMemo(
    () => {
      const projection = getSupersededApprovalProjection(
        chatHelpers.messages,
        hostApprovalIdsRef.current,
        joinStrategy,
        isRunning,
      );
      const previous = supersededApprovalProjectionRef.current;
      if (
        projection.approvalIds.size === previous.approvalIds.size &&
        projection.statusMessageIds.size === previous.statusMessageIds.size &&
        [...projection.approvalIds].every((id) =>
          previous.approvalIds.has(id),
        ) &&
        [...projection.statusMessageIds].every((id) =>
          previous.statusMessageIds.has(id),
        )
      )
        return previous;

      supersededApprovalProjectionRef.current = projection;
      return projection;
    },
    // oxlint-disable-next-line react/exhaustive-deps -- hostApprovalIdsRef changes alongside toolApprovalResponses, which invalidates the projection
    [chatHelpers.messages, joinStrategy, isRunning, toolApprovalResponses],
  );

  const toThreadMessages = useCallback(
    (sourceMessages: UI_MESSAGE[]) => {
      const metadata: AISDKMessageConverterMetadata = {
        createdAtCache,
        supportsRichToolApprovalResponses,
        toolArtifacts: toolArtifactsRef.current,
        toolInteractions: toolInteractionsRef.current,
        toolApprovalResponses: toolApprovalResponsesRef.current,
      };
      return AISDKMessageConverter.toThreadMessages(
        sourceMessages,
        false,
        metadata,
      );
    },
    [createdAtCache, supportsRichToolApprovalResponses],
  );

  const retractCancellation = useCallback(
    (chatId: string, messageId: string) => {
      if (chatRuntimeState !== undefined && approvalOwner !== undefined) {
        if (!chatRuntimeState.cancelledMessageIds.has(messageId)) return;
        const ids = new Set(chatRuntimeState.cancelledMessageIds);
        ids.delete(messageId);
        chatRuntimeState.cancelledMessageIds = ids;
        notifyChatRuntimeState(approvalOwner);
        return;
      }
      setCancelledMessages((prev) => {
        if (prev?.chatId !== chatId || !prev.ids.has(messageId)) return prev;
        const ids = new Set(prev.ids);
        ids.delete(messageId);
        return { chatId, ids };
      });
    },
    [approvalOwner, chatRuntimeState],
  );

  // A provider run that resumes the stopped response retracts its cancellation;
  // a run that starts a new response leaves the stopped one marked.
  const resumedMessageId =
    providerIsRunning && lastMessage?.role === "assistant"
      ? lastMessage.id
      : undefined;

  // A resumed message's stored run status describes the run before the
  // resume, so the unknown-outcome checks below stop reading it.
  const resumedMessagesRef = useRef({
    chatId: chatHelpers.id,
    ids: new Set<string>(),
  });
  if (resumedMessagesRef.current.chatId !== chatHelpers.id) {
    resumedMessagesRef.current = { chatId: chatHelpers.id, ids: new Set() };
  }

  useEffect(() => {
    const wasProviderRunning = wasProviderRunningRef.current;
    wasProviderRunningRef.current = providerIsRunning;
    if (wasProviderRunning || !resumedMessageId) return;
    retractCancellation(chatHelpers.id, resumedMessageId);
    resumedMessagesRef.current.ids.add(resumedMessageId);
  }, [
    providerIsRunning,
    resumedMessageId,
    chatHelpers.id,
    retractCancellation,
  ]);

  // Keyed by the ids, so a streamed chunk that changes no id keeps the set.
  const unknownOutcomeKey = JSON.stringify(
    getUnknownOutcomeMessageIds(chatHelpers.messages, joinStrategy !== "none"),
  );
  const unknownOutcomeMessageIds = useMemo(
    () => new Set(JSON.parse(unknownOutcomeKey) as string[]),
    [unknownOutcomeKey],
  );

  const [getConverterMetadataKey] = useState(createAISDKMetadataKey);
  const messages = useExternalMessageConverter({
    callback: convertAISDKMessage,
    isRunning,
    messages: chatHelpers.messages,
    joinStrategy,
    metadata: useMemo<AISDKMessageConverterMetadata>(
      () => ({
        createdAtCache,
        toolStatuses,
        messageTiming,
        toolArgsKeyOrderCache: toolArgsKeyOrderCacheRef.current,
        toolArgsTextCache: toolArgsTextCacheRef.current,
        toolLastInputCache: toolLastInputCacheRef.current,
        mcpAppMetadataCache: mcpAppMetadataCacheRef.current,
        toolArtifacts,
        toolInteractions,
        supportsRichToolApprovalResponses,
        cancelledToolApprovalIds: supersededApprovalProjection.approvalIds,
        cancelledStatusMessageIds:
          supersededApprovalProjection.statusMessageIds,
        ...(optimisticMessageId && { optimisticMessageId }),
        ...(chatHelpers.error && {
          error: toChatError(chatHelpers.error),
        }),
        ...(cancelledMessageIds.size > 0 && { cancelledMessageIds }),
        ...(toolApprovalResponses.size > 0 && { toolApprovalResponses }),
        ...(runStatuses.size > 0 && { runStatuses }),
        ...(unknownOutcomeMessageIds.size > 0 && {
          unknownOutcomeMessageIds,
        }),
      }),
      [
        createdAtCache,
        toolStatuses,
        messageTiming,
        optimisticMessageId,
        chatHelpers.error,
        cancelledMessageIds,
        toolApprovalResponses,
        supportsRichToolApprovalResponses,
        supersededApprovalProjection,
        toolArtifacts,
        toolInteractions,
        runStatuses,
        unknownOutcomeMessageIds,
      ],
    ),
    getMetadataKey: getConverterMetadataKey,
  });

  const exportedMessageRepository = useMemo(() => {
    if (!messageRepository) return undefined;
    const converted = toExportedMessageRepository(
      toThreadMessages,
      messageRepository,
    );
    return converted.messages.length > 0 ? converted : undefined;
  }, [messageRepository, toThreadMessages]);

  const generatedSuggestions = useGeneratedSuggestions(
    suggestionAdapter,
    messages,
    isRunning,
  );

  const [runtimeRef] = useState(() => ({
    get current(): AssistantRuntime {
      return runtime;
    },
  }));

  const restoreToolApprovalResponses = useCallback(() => {
    for (const [id, entry] of ownedApprovals ?? []) {
      toolApprovalResponsesRef.current.set(id, entry.response);
    }
    hostApprovalIdsRef.current = new Set(
      toolApprovalResponsesRef.current.keys(),
    );
    setToolApprovalResponses(new Map(toolApprovalResponsesRef.current));
  }, [ownedApprovals]);

  const {
    isLoading,
    deleteMessage: deleteHistoryMessage,
    markRunCancelled,
    persistToolInteractions,
    persistToolApprovalResponses,
  } = useExternalHistory(
    runtimeRef,
    adapters?.history ?? contextAdapters?.history,
    toThreadMessages,
    aiSDKV6FormatAdapter as MessageFormatAdapter<
      UI_MESSAGE,
      AISDKStorageFormat
    >,
    (messages) => {
      chatHelpers.setMessages(messages);
    },
    getToolArtifacts,
    restoreToolArtifacts,
    getToolInteractions,
    restoreToolInteractions,
    toolApprovalResponsesRef.current,
    restoreToolApprovalResponses,
    setRunStatuses,
  );

  const {
    id: chatId,
    messages: chatMessages,
    status: chatStatus,
  } = chatHelpers;
  const extras = useMemo(
    () =>
      aiSDKExtras.provide({
        chat: chatHelpers as unknown as UseChatHelpers<UIMessage>,
        error: runtimeError,
      }),
    // oxlint-disable-next-line react/exhaustive-deps -- keyed on the chat's identity and reactive snapshots; useChat re-mints the helpers object every render while its remaining fields are instance-bound methods, and a render-stable extras identity is what lets the external-store core dedupe adapter updates
    [chatId, chatMessages, chatStatus, runtimeError],
  );

  // The calls a run left open with complete arguments, recorded when its
  // error arrives. The host may clear the error, or stage messages after the
  // failed one, before the user sends the next message.
  const failedRunRef = useRef<{
    chatId: string;
    error: unknown;
    toolCallIds: Set<string>;
  }>({ chatId: chatHelpers.id, error: undefined, toolCallIds: new Set() });
  useEffect(() => {
    if (failedRunRef.current.chatId !== chatHelpers.id) {
      failedRunRef.current = {
        chatId: chatHelpers.id,
        error: undefined,
        toolCallIds: new Set(),
      };
    }
    const failedRun = failedRunRef.current;
    const error = chatHelpers.error;
    if (!error || error === failedRun.error) return;
    failedRun.error = error;
    const resumedIds = resumedMessagesRef.current.ids;
    for (const message of chatHelpers.messages) {
      if (message.role !== "assistant") continue;
      // A run the user stopped keeps its calls cancelled.
      if (
        cancelledMessageIds.has(message.id) ||
        (!resumedIds.has(message.id) &&
          isStoppedRunStatus(runStatuses.get(message.id)))
      )
        continue;
      for (const part of message.parts ?? []) {
        if (
          typeof part?.type === "string" &&
          isToolUIPart(part) &&
          part.state === "input-available"
        )
          failedRun.toolCallIds.add(part.toolCallId);
      }
    }
  }, [
    chatHelpers.id,
    chatHelpers.error,
    chatHelpers.messages,
    cancelledMessageIds,
    runStatuses,
  ]);

  const completePendingToolCalls = async () => {
    if (!cancelPendingToolCallsOnSend) return;

    // The runtime auto-aborts in-flight tool invocations when a new run
    // is dispatched (append() / startRun()), so this only has to mark the
    // abandoned tools cancelled in the UI message list. Every non-terminal
    // tool call qualifies wherever it sits: the run that produced it is over,
    // and a staged `startRun: false` message can sit between it and the tail.
    // Uses setMessages to avoid triggering sendAutomaticallyWhen.
    chatHelpers.setMessages((messages) => {
      let hasChanges = false;

      // A run that failed, rather than one the user stopped, can leave a
      // backend call open after its arguments were complete. The backend may
      // have run that call, so it is not cancelled: its outcome is unknown.
      // A tool registered here runs in the browser or waits on the user, and
      // its execute keeps its result once it starts, so it is still cancelled.
      // A provider tool is registered here too, but the provider runs it.
      const failedRunToolCallIds = failedRunRef.current.toolCallIds;
      const resumedIds = resumedMessagesRef.current.ids;
      const failedRunMessageIds = new Set<string>();
      for (const [messageId, status] of runStatuses) {
        if (!resumedIds.has(messageId) && isFailedRunStatus(status))
          failedRunMessageIds.add(messageId);
      }
      const runsOnBackend = (toolName: string) => {
        const tool =
          runtimeRef.current.thread?.getModelContext().tools?.[toolName];
        return !tool || tool.type === "backend" || tool.type === "provider";
      };

      const next = messages.map((message) => {
        if (message.role !== "assistant") return message;
        const stopped =
          cancelledMessageIds.has(message.id) ||
          (!resumedIds.has(message.id) &&
            isStoppedRunStatus(runStatuses.get(message.id)));
        const runFailed = failedRunMessageIds.has(message.id);

        let messageChanged = false;
        const parts = message.parts?.map((part) => {
          if (typeof part?.type !== "string" || !isToolUIPart(part))
            return part;
          if (
            part.state === "output-available" ||
            part.state === "output-error" ||
            part.state === "output-denied"
          )
            return part;

          messageChanged = true;
          const { approval: _approval, ...rest } = part;
          if (
            !stopped &&
            (runFailed || failedRunToolCallIds.has(part.toolCallId)) &&
            part.state === "input-available" &&
            runsOnBackend(getToolName(part))
          ) {
            return {
              ...rest,
              state: "output-error" as const,
              errorText: UNKNOWN_OUTCOME_ERROR_TEXT,
            };
          }
          return {
            ...rest,
            state: "output-error" as const,
            errorText: "User cancelled tool call by sending a new message.",
          };
        });

        if (!messageChanged) return message;
        hasChanges = true;
        return { ...message, parts };
      });

      if (!hasChanges) return messages;
      return next;
    });
  };

  const respondViaAISDK = ({
    approvalId,
    approved,
    reason,
  }: RespondToToolApprovalOptions) =>
    Promise.resolve(
      chatHelpers.addToolApprovalResponse({
        id: approvalId,
        approved,
        ...(reason != null && { reason }),
        options: { metadata: lastRunConfigRef.current },
      }),
    );

  const respondViaHost = async (
    onRespond: NonNullable<AISDKRuntimeAdapter["onRespondToToolApproval"]>,
    response: RespondToToolApprovalOptions,
  ) => {
    const { approvalId } = response;
    const requested = chatHelpers.messages
      .flatMap((message) =>
        message.parts.flatMap((part) =>
          typeof part?.type === "string" && isToolUIPart(part)
            ? [{ messageId: message.id, part }]
            : [],
        ),
      )
      .find(
        ({ part }) =>
          part.state === "approval-requested" &&
          part.approval?.id === approvalId,
      );
    if (!requested || hostApprovalIdsRef.current.has(approvalId))
      throw new Error(
        `Tool approval ${approvalId} is not waiting for a response.`,
      );

    // A host answer stays out of the useChat messages, where sendAutomaticallyWhen would forward it to the chat route.
    // The owner can change while a response is in flight, and the id set is a
    // ref that is reseeded when it does. Both writes are therefore scoped to
    // the record this response started under, so a rollback never reaches a
    // different chat's state.
    const startedWith = ownedApprovals;
    const startedOwner = approvalOwner;
    const startedResponses = toolApprovalResponsesRef.current;
    // Whether this response is currently applied, tracked here rather than
    // read back from the id ref: that ref follows the chat on screen and is
    // reseeded when the owner changes, so it cannot answer for this response.
    let isApplied = false;
    const applyResponse = (applied: boolean) => {
      isApplied = applied;
      // The captured record is always corrected, so a rollback reaches the
      // chat the response belongs to even after the owner moved on.
      if (applied)
        startedWith?.set(approvalId, {
          response,
        });
      else startedWith?.delete(approvalId);

      if (startedOwner) {
        // Every runtime mounted over that owner re-reads the record, including
        // one mounted after this response started.
        notifyChatRuntimeState(startedOwner);
        return;
      }

      if (lastApprovalOwnerRef.current !== startedOwner) return;
      if (applied) hostApprovalIdsRef.current.add(approvalId);
      else hostApprovalIdsRef.current.delete(approvalId);
      if (applied) toolApprovalResponsesRef.current.set(approvalId, response);
      else toolApprovalResponsesRef.current.delete(approvalId);
      setToolApprovalResponses(new Map(toolApprovalResponsesRef.current));
    };

    applyResponse(true);
    try {
      await onRespond(response, {
        toolCallId: requested.part.toolCallId,
        toolName: getToolName(requested.part),
        respondViaAISDK: async () => {
          try {
            await respondViaAISDK(response);
          } finally {
            applyResponse(false);
          }
        },
      });
    } catch (error) {
      if (isApplied) applyResponse(false);
      throw error;
    }
    const remainsApplied =
      startedWith?.has(approvalId) ?? startedResponses.has(approvalId);
    if (isApplied && remainsApplied) {
      await persistToolApprovalResponses(requested.messageId);
    }
  };

  // A thread message can join several AI SDK messages, so a slice through it
  // has to end at the last of them rather than at the id the thread exposes.
  const lastAISDKMessageId = (threadMessageId: string | null) => {
    if (threadMessageId == null) return null;
    const threadMessage = runtimeRef.current.thread
      .getState()
      .messages.find((message) => message.id === threadMessageId);
    return (
      (threadMessage &&
        getVercelAIMessages<UI_MESSAGE>(threadMessage).at(-1)?.id) ??
      threadMessageId
    );
  };

  const cancelRun = async () => {
    markRunCancelled();
    for (const toolCallId of Object.keys(toolStatuses)) {
      cancelledToolCallIds.add(toolCallId);
    }

    const message = chatHelpers.messages.at(-1);
    const cancelledId =
      isRunning && message?.role === "assistant" ? message.id : undefined;
    if (cancelledId) {
      const liveIds = new Set(chatHelpers.messages.map((m) => m.id));
      if (chatRuntimeState !== undefined && approvalOwner !== undefined) {
        chatRuntimeState.cancelledMessageIds = new Set([
          ...[...chatRuntimeState.cancelledMessageIds].filter((id) =>
            liveIds.has(id),
          ),
          cancelledId,
        ]);
        notifyChatRuntimeState(approvalOwner);
      } else {
        setCancelledMessages((prev) => {
          const kept =
            prev?.chatId === chatHelpers.id
              ? [...prev.ids].filter((id) => liveIds.has(id))
              : [];
          return {
            chatId: chatHelpers.id,
            ids: new Set([...kept, cancelledId]),
          };
        });
      }
    }
    try {
      await chatHelpers.stop();
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        if (cancelledId) retractCancellation(chatHelpers.id, cancelledId);
        throw error;
      }
    }
  };

  const sendNew = async (message: AppendMessage) => {
    setQueueError(undefined);
    const createMessage = (
      customToCreateMessage ?? toCreateMessage
    )<UI_MESSAGE>(message);

    if (!(message.startRun ?? message.role === "user")) {
      chatHelpers.setMessages((current) => [
        ...current,
        toUIMessage<UI_MESSAGE>(createMessage, message.role),
      ]);
      return;
    }

    lastRunConfigRef.current = message.runConfig;
    await completePendingToolCalls();
    await chatHelpers.sendMessage(createMessage, {
      metadata: message.runConfig,
    });
  };

  const messageQueue = useMessageQueue({
    onError: (error) => {
      if (error?.name === "AbortError") setQueueError(undefined);
      else setQueueError(error);
    },
    enabled: unstable_enableMessageQueue === true,
    isRunning,
    isSendDisabled: adapter.isSendDisabled === true,
    send: sendNew,
    cancel: cancelRun,
  });

  // Messages of a chat switched to while mounted were stored, not streamed:
  // core treats a loading snapshot and the one after it as history, so their
  // tool calls without a result do not run.
  const [shownChatId, setShownChatId] = useState(chatHelpers.id);
  const isSwitchingChat = shownChatId !== chatHelpers.id;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isSwitchingChat) setShownChatId(chatHelpers.id);
  }, [isSwitchingChat, chatHelpers.id]);

  const hasSeededRepositoryRef = useRef(false);
  const shouldFeedRepository =
    exportedMessageRepository != null &&
    !hasSeededRepositoryRef.current &&
    messages.length === 0;

  const runtime = useExternalStoreRuntime({
    unstable_persistsHistory: true,
    isRunning: providerIsRunning,
    ...(shouldFeedRepository
      ? { messageRepository: exportedMessageRepository }
      : { messages }),
    unstable_enableToolInvocations: true,
    setToolStatuses,
    setMessages: (messages) =>
      chatHelpers.setMessages(
        messages
          .map(getVercelAIMessages<UI_MESSAGE>)
          .filter(Boolean)
          .flat(),
      ),
    onImport: (messages) =>
      chatHelpers.setMessages(
        messages
          .map(getVercelAIMessages<UI_MESSAGE>)
          .filter(Boolean)
          .flat(),
      ),
    onVoiceTranscript: (message: ThreadMessage) =>
      chatHelpers.setMessages((current) => [
        ...current,
        toVoiceTranscriptUIMessage<UI_MESSAGE>(message),
      ]),
    onExportExternalState: (): MessageFormatRepository<UI_MESSAGE> => {
      const exported = runtimeRef.current.thread.export();

      const expandedMessages: MessageFormatItem<UI_MESSAGE>[] = [];
      const lastInnerIdMap = new Map<string, string>();

      for (const item of exported.messages) {
        const innerMessages = getExternalStoreMessages<UI_MESSAGE>(
          item.message,
        );
        let parentId =
          item.parentId != null
            ? (lastInnerIdMap.get(item.parentId) ?? item.parentId)
            : null;
        for (const innerMessage of innerMessages) {
          expandedMessages.push({ parentId, message: innerMessage });
          parentId = aiSDKV6FormatAdapter.getId(innerMessage as UIMessage);
        }
        if (innerMessages.length > 0) {
          lastInnerIdMap.set(
            item.message.id,
            aiSDKV6FormatAdapter.getId(
              innerMessages[innerMessages.length - 1]! as UIMessage,
            ),
          );
        }
      }

      const result: MessageFormatRepository<UI_MESSAGE> = {
        messages: expandedMessages,
      };

      if (exported.headId != null) {
        result.headId = lastInnerIdMap.get(exported.headId) ?? exported.headId;
      }

      return result;
    },
    onLoadExternalState: (repo: MessageFormatRepository<UI_MESSAGE>) => {
      // Convert MessageFormatRepository to ExportedMessageRepository
      const exportedRepo = toExportedMessageRepository(toThreadMessages, repo);

      // Import into the thread's MessageRepository
      runtimeRef.current.thread.import(exportedRepo);
    },
    onCancel: messageQueue.cancel,
    onNew: sendNew,
    ...(messageQueue.adapter && { queue: messageQueue.adapter }),
    onEdit: async (message) => {
      messageQueue.clear();
      const createMessage = (
        customToCreateMessage ?? toCreateMessage
      )<UI_MESSAGE>(message);

      const parentId = lastAISDKMessageId(message.parentId);
      if (!(message.startRun ?? message.role === "user")) {
        chatHelpers.setMessages((current) => [
          ...sliceMessagesUntil(current, parentId),
          toUIMessage<UI_MESSAGE>(createMessage, message.role),
        ]);
        return;
      }

      lastRunConfigRef.current = message.runConfig;
      chatHelpers.setMessages((current) =>
        sliceMessagesUntil(current, parentId),
      );
      await chatHelpers.sendMessage(createMessage, {
        metadata: message.runConfig,
      });
    },
    onDelete: async (messageId) => {
      const threadMessages = runtimeRef.current.thread.getState().messages;
      const messageIndex = threadMessages.findIndex(
        (message) => message.id === messageId,
      );
      if (messageIndex === -1) return;

      await deleteHistoryMessage(messageId);

      let removedToolArtifact = false;
      let removedToolInteractions = false;
      let removedToolApprovalResponse = false;
      let removedHostApprovalId = false;
      const nextToolArtifacts = new Map(toolArtifactsRef.current);
      const nextToolInteractions = new Map(toolInteractionsRef.current);
      for (const part of threadMessages[messageIndex]!.content) {
        if (part.type === "tool-call") {
          removedToolArtifact =
            nextToolArtifacts.delete(part.toolCallId) || removedToolArtifact;
          removedToolInteractions =
            nextToolInteractions.delete(part.toolCallId) ||
            removedToolInteractions;
          if (part.approval) {
            ownedApprovals?.delete(part.approval.id);
            removedToolApprovalResponse =
              toolApprovalResponsesRef.current.delete(part.approval.id) ||
              removedToolApprovalResponse;
            removedHostApprovalId =
              hostApprovalIdsRef.current.delete(part.approval.id) ||
              removedHostApprovalId;
          }
        }
      }
      if (removedToolArtifact) {
        toolArtifactsRef.current = nextToolArtifacts;
        setToolArtifacts(nextToolArtifacts);
      }
      if (removedToolInteractions) {
        toolInteractionsRef.current = nextToolInteractions;
        setToolInteractions(nextToolInteractions);
      }
      if (removedToolApprovalResponse || removedHostApprovalId) {
        if (approvalOwner) notifyChatRuntimeState(approvalOwner);
        setToolApprovalResponses(new Map(toolApprovalResponsesRef.current));
      }

      const deleteIds = new Set(
        getExternalStoreMessages<UI_MESSAGE>(threadMessages[messageIndex]!).map(
          (message) => message.id,
        ),
      );
      chatHelpers.setMessages((current) =>
        current.filter((message) => !deleteIds.has(message.id)),
      );
    },
    onReload: async (parentId: string | null, config) => {
      messageQueue.clear();
      lastRunConfigRef.current = config.runConfig;
      const newMessages = sliceMessagesUntil(
        chatHelpers.messages,
        lastAISDKMessageId(parentId),
      );
      // regenerate drops a trailing assistant message, so the first message of
      // the reloaded response stays for it to drop instead of the parent.
      const reloaded = chatHelpers.messages[newMessages.length];
      if (reloaded?.role === "assistant") newMessages.push(reloaded);
      chatHelpers.setMessages(newMessages);

      await chatHelpers.regenerate({ metadata: config.runConfig });
    },
    onAddToolResult: ({
      messageId,
      toolCallId,
      toolName,
      result,
      isError,
      artifact,
      modelContent,
    }) => {
      const wasCancelled = cancelledToolCallIds.delete(toolCallId);
      if (artifact !== undefined) {
        const next = new Map(toolArtifactsRef.current);
        next.set(toolCallId, artifact);
        toolArtifactsRef.current = next;
        setToolArtifacts(next);
      }

      const targetIndex = findRawToolMessageIndex(
        chatHelpers.messages,
        messageId,
        toolCallId,
        joinStrategy,
      );

      const errorText =
        typeof result === "string" ? result : JSON.stringify(result);
      // A result that readers would take for an envelope gets a real one around
      // it, holding its default projection, so that its own key remains data.
      const envelopeContent =
        modelContent ??
        (unwrapModelContentEnvelope(result).modelContent && [
          { type: "text" as const, text: JSON.stringify(result) },
        ]);
      const output =
        !isError && envelopeContent !== undefined
          ? wrapModelContentEnvelope(result, envelopeContent)
          : result;

      if (
        targetIndex >= 0 &&
        (targetIndex !== chatHelpers.messages.length - 1 || wasCancelled)
      ) {
        const target = chatHelpers.messages[targetIndex]!;
        const targetPart = target.parts.find(
          (part) =>
            typeof part?.type === "string" &&
            isToolUIPart(part) &&
            part.toolCallId === toolCallId,
        ) as { state?: string; preliminary?: boolean } | undefined;
        // An earlier message's or a cancelled call's settled output may already have reached the model, as the error a cancelling send writes does.
        if (
          targetPart?.state === "output-error" ||
          targetPart?.state === "output-denied" ||
          (targetPart?.state === "output-available" && !targetPart.preliminary)
        )
          return Promise.resolve();

        const targetMessageId = target.id;
        chatHelpers.setMessages((current) =>
          current.map((message) => {
            if (message.id !== targetMessageId) return message;

            return {
              ...message,
              parts: message.parts.map((part) => {
                if (
                  typeof part?.type !== "string" ||
                  !isToolUIPart(part) ||
                  part.toolCallId !== toolCallId
                )
                  return part;

                const { preliminary: _preliminary, ...finalPart } =
                  part as typeof part & { preliminary?: boolean };
                return {
                  ...finalPart,
                  state: isError
                    ? ("output-error" as const)
                    : ("output-available" as const),
                  output: isError ? undefined : output,
                  errorText: isError ? errorText : undefined,
                } as typeof part;
              }),
            };
          }),
        );
        return Promise.resolve();
      }

      if (wasCancelled) return Promise.resolve();

      const options = { metadata: lastRunConfigRef.current };
      if (isError) {
        return Promise.resolve(
          chatHelpers.addToolOutput({
            state: "output-error",
            tool: toolName ?? toolCallId,
            toolCallId,
            errorText,
            options,
          }),
        );
      }

      return Promise.resolve(
        chatHelpers.addToolOutput({
          tool: toolName,
          toolCallId,
          output,
          options,
        }),
      );
    },
    onRespondToToolApproval: (response) => {
      if (supersededApprovalProjection.approvalIds.has(response.approvalId))
        return Promise.reject(
          new Error(
            `Tool approval ${response.approvalId} is not waiting for a response.`,
          ),
        );
      return customOnRespondToToolApproval
        ? respondViaHost(customOnRespondToToolApproval, response)
        : respondViaAISDK(response);
    },
    unstable_onRecordToolInteraction: ({
      messageId,
      toolCallId,
      interaction,
    }) => {
      const next = new Map(toolInteractionsRef.current);
      next.set(
        toolCallId,
        appendToolInteraction(next.get(toolCallId), interaction),
      );
      toolInteractionsRef.current = next;
      setToolInteractions(next);
      return persistToolInteractions(messageId);
    },
    ...pickExternalStoreSharedOptions(adapter),
    ...(adapter.unstable_messageRepositoryInstance && {
      unstable_messageRepositoryInstance:
        adapter.unstable_messageRepositoryInstance,
    }),
    ...(suggestionAdapter ? { suggestions: generatedSuggestions } : {}),
    ...(onResume && { onResume }),
    ...(canResume !== undefined && { canResume }),
    ...(onResumeToolCall && { onResumeToolCall }),
    ...(unstable_onBranchChange && { unstable_onBranchChange }),
    adapters: {
      attachments: vercelAttachmentAdapter,
      ...contextAdapters,
      ...adapters,
    },
    extras,
    isLoading: isLoading || shouldFeedRepository || isSwitchingChat,
  });

  const setMessagesRef = useRef(chatHelpers.setMessages);
  useInsertionEffect(() => {
    setMessagesRef.current = chatHelpers.setMessages;
  }, [chatHelpers.setMessages]);

  useEffect(() => {
    if (hasSeededRepositoryRef.current) return;
    if (!exportedMessageRepository) return;
    if (chatHelpers.messages.length > 0) {
      hasSeededRepositoryRef.current = true;
      return;
    }
    const tempRepo = new MessageRepository();
    tempRepo.import(exportedMessageRepository);
    setMessagesRef.current(
      tempRepo.getMessages().flatMap(getExternalStoreMessages<UI_MESSAGE>),
    );
    hasSeededRepositoryRef.current = true;
  }, [exportedMessageRepository, chatHelpers.messages.length]);
  return runtime;
};
