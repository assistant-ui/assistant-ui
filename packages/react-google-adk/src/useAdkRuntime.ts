import {
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  pickExternalStoreSharedOptions,
  type AttachmentAdapter,
  type DictationAdapter,
  type ExternalStoreSharedOptions,
  type FeedbackAdapter,
  type RealtimeVoiceAdapter,
  type SpeechSynthesisAdapter,
  type AppendMessage,
  type ToolCallMessagePart,
  type ToolExecutionStatus,
  generateId,
  MessageNotSentError,
  isMessageNotSentError,
} from "@assistant-ui/core";
import {
  createAbortableThreadLoad,
  createCloudThreadListAdapterCreateFallback,
  RunLeases,
  type RunLease,
} from "@assistant-ui/core/internal";
import {
  useCloudThreadListAdapter,
  useRemoteThreadListRuntime,
  useExternalMessageConverter,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import { useAui } from "@assistant-ui/store";
import { useReplaySafeEffect } from "@assistant-ui/store/internal";
import type { AssistantCloud } from "assistant-cloud";
import type { RemoteThreadListAdapter } from "@assistant-ui/core";
import type {
  AdkMessage,
  AdkThreadSnapshot,
  AdkSendMessageConfig,
  AdkStreamCallback,
  OnAdkErrorCallback,
  OnAdkCustomEventCallback,
  OnAdkAgentTransferCallback,
} from "./types";
import { useAdkMessagesInternal } from "./useAdkMessages";
import {
  convertAdkMessage,
  createAdkMessageConverter,
} from "./convertAdkMessages";
import {
  getMessageContent,
  getPendingCancellations,
  toAdkUserMessage,
  truncateAdkMessages,
} from "./convertToAdkMessages";
import {
  projectAdkToolApprovals,
  toAdkToolConfirmationReply,
} from "./adkToolApproval";
import {
  getToolResultOwnerKey,
  isInterruptReply,
  type AdkThreadState,
} from "./adkThreadState";
import { adkExtras } from "./adkExtras";
import { ADK_SDK } from "./sdkIdentity";

const overlayBufferedToolResults = (
  messages: AdkMessage[],
  bufferedResults: ReadonlyMap<string, Extract<AdkMessage, { type: "tool" }>>,
): AdkMessage[] => {
  if (bufferedResults.size === 0) return messages;
  const ids = new Set(messages.map((message) => message.id));
  return [
    ...messages,
    ...[...bufferedResults.values()].filter((message) => !ids.has(message.id)),
  ];
};

const getToolCallIds = (messages: readonly AdkMessage[]) =>
  new Set(
    messages.flatMap((message) =>
      message.type === "ai"
        ? (message.tool_calls ?? []).flatMap((call) =>
            call && typeof call.id === "string" ? [call.id] : [],
          )
        : [],
    ),
  );

type ToolMessage = Extract<AdkMessage, { type: "tool" }>;

type SendOptions = {
  rollbackState?: AdkThreadState | undefined;
  onFirstEvent?: (() => void) | undefined;
  chain?: object | undefined;
  /** Buffered results in this send that return to the buffer if it never starts. */
  held?:
    | { results: ToolMessage[]; stoppedIds: ReadonlySet<string> }
    | undefined;
};

export type UseAdkRuntimeOptions = ExternalStoreSharedOptions & {
  stream: AdkStreamCallback;
  /**
   * Called whenever the active thread's canonical (remote) ID changes, so the
   * value can be treated as a managed/controlled variable (e.g. synced to a URL
   * query param). Only the settled remote ID is emitted: while a freshly created
   * thread is still optimistic the value is `undefined`, and the real ID is
   * emitted once the thread is initialized; the transient local ID is never
   * surfaced.
   */
  onThreadIdChange?: ((threadId: string | undefined) => void) | undefined;
  autoCancelPendingToolCalls?: boolean | undefined;
  /** @deprecated Experimental since 2025-01-03. Not scheduled for removal; the API may change in any release. */
  unstable_allowCancellation?: boolean | undefined;
  getCheckpointId?: (
    threadId: string,
    parentMessages: AdkMessage[],
  ) => Promise<string | null>;
  /**
   * Loads a thread's stored state. Called when the thread opens, and again for
   * `threads.reloadMainThread()`, which refetches in place rather than
   * remounting the runtime; the signal aborts a load the runtime no longer
   * needs.
   */
  load?: (
    threadId: string,
    options?: { signal?: AbortSignal | undefined },
  ) => Promise<AdkThreadSnapshot>;
  create?: () => Promise<{ externalId: string }>;
  delete?: (threadId: string) => Promise<void>;
  adapters?:
    | {
        attachments?: AttachmentAdapter;
        speech?: SpeechSynthesisAdapter;
        dictation?: DictationAdapter;
        voice?: RealtimeVoiceAdapter;
        feedback?: FeedbackAdapter;
      }
    | undefined;
  eventHandlers?:
    | {
        onError?: OnAdkErrorCallback;
        onCustomEvent?: OnAdkCustomEventCallback;
        onAgentTransfer?: OnAdkAgentTransferCallback;
      }
    | undefined;
  cloud?: AssistantCloud | undefined;
  /**
   * Stable identity for the account or workspace owning Cloud runtime state.
   * Provide it from the first render and change it when that scope changes.
   */
  scopeId?: string | undefined;
  /**
   * A `RemoteThreadListAdapter` to use instead of the cloud adapter.
   * Use with `createAdkSessionAdapter` for ADK session-backed persistence.
   */
  sessionAdapter?: RemoteThreadListAdapter | undefined;
};

const useAdkRuntimeImpl = (options: UseAdkRuntimeOptions) => {
  const {
    autoCancelPendingToolCalls,
    adapters: { attachments, dictation, feedback, speech, voice } = {},
    unstable_allowCancellation,
    stream,
    load,
    getCheckpointId,
    eventHandlers,
  } = options;
  const aui = useAui();
  const sentTruncationRef = useRef<{
    lease: RunLease;
    snapshot: AdkThreadState;
  } | null>(null);
  const clearSentTruncation = useCallback((rollbackState: AdkThreadState) => {
    if (sentTruncationRef.current?.snapshot === rollbackState)
      sentTruncationRef.current = null;
  }, []);
  const {
    controller,
    messages: publishedMessages,
    stateDelta,
    agentInfo,
    longRunningToolIds,
    artifactDelta,
    toolConfirmations,
    authRequests,
    escalated,
    messageMetadata,
    sendMessageWithExecutor,
    cancel,
    setMessages,
    replaceMessages: replaceAdkMessages,
    applySnapshot: applyAdkSnapshot,
  } = useAdkMessagesInternal({
    stream,
    ...(eventHandlers && { eventHandlers }),
    onDiscardRollback: clearSentTruncation,
  });
  const threadState = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
  const messages = useMemo(
    () =>
      overlayBufferedToolResults(
        publishedMessages,
        threadState.toolResultBuffer,
      ),
    [publishedMessages, threadState.toolResultBuffer],
  );
  const visibleToolConfirmations = useMemo(
    () =>
      toolConfirmations.filter(
        (request) => !threadState.toolResultBuffer.has(request.toolCallId),
      ),
    [toolConfirmations, threadState.toolResultBuffer],
  );
  const visibleAuthRequests = useMemo(
    () =>
      authRequests.filter(
        (request) => !threadState.toolResultBuffer.has(request.toolCallId),
      ),
    [authRequests, threadState.toolResultBuffer],
  );

  const loadRef = useRef(load);
  useInsertionEffect(() => {
    loadRef.current = load;
  }, [load]);
  const [loadController] = useState(createAbortableThreadLoad);
  const initialLoadRef = useRef<{
    promise: Promise<void>;
    active: boolean;
    snapshot: AdkThreadSnapshot | undefined;
  } | null>(null);
  const waitForInitialLoad = () => {
    const load = initialLoadRef.current;
    if (!load) return undefined;
    return load.promise.then(() => ({
      active:
        load.active &&
        (!threadListItem ||
          aui.threads.getState().mainThreadId === threadListItem.getState().id),
      snapshot: load.snapshot,
    }));
  };
  const messagesRef = useRef(messages);
  useInsertionEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const applySnapshot = useCallback(
    (snapshot: AdkThreadSnapshot) => {
      controller.dispatch({
        type: "messages.seed",
        history: snapshot.messages,
      });
      applyAdkSnapshot(snapshot);
    },
    [applyAdkSnapshot, controller],
  );
  const replaceMessages = useCallback(
    (nextMessages: AdkMessage[]) => {
      controller.dispatch({ type: "messages.prune", history: nextMessages });
      replaceAdkMessages(nextMessages);
    },
    [controller, replaceAdkMessages],
  );
  const [isLoadingThread, setIsLoadingThread] = useState(
    () =>
      load !== undefined && aui.threadListItem.getState().externalId != null,
  );

  const [isRunning, setIsRunning] = useState(false);
  const [toolStatuses, setToolStatuses] = useState<
    Record<string, ToolExecutionStatus>
  >({});
  // The calls Stop interrupted, until each reports its cancellation, the user
  // answers another call or a run starts.
  const stoppedToolCallIdsRef = useRef(new Set<string>());
  useEffect(() => {
    if (isRunning) stoppedToolCallIdsRef.current.clear();
  }, [isRunning]);
  const hasExecutingTools = Object.values(toolStatuses).some(
    (s) => s?.type === "executing",
  );
  const effectiveIsRunning = isRunning || hasExecutingTools;
  const isRunningRef = useRef(effectiveIsRunning);
  useInsertionEffect(() => {
    isRunningRef.current = effectiveIsRunning;
  }, [effectiveIsRunning]);
  const [runLeases] = useState(() => new RunLeases());
  const checkpointLookupRef = useRef<{
    lease: RunLease;
    snapshot: ReturnType<typeof controller.getState>;
    ownIds: readonly string[];
  } | null>(null);
  const inheritedSnapshot = () => {
    const snapshot = [
      checkpointLookupRef.current,
      sentTruncationRef.current,
    ].find(
      (pending) =>
        pending?.lease.isCurrent() &&
        pending.snapshot.loadGeneration ===
          controller.getState().loadGeneration,
    )?.snapshot;
    if (!snapshot) return undefined;
    const { toolResultBuffer, stoppedResultIds } = controller.getState();
    if (toolResultBuffer.size === 0) return snapshot;
    const toolCallIds = getToolCallIds(snapshot.messages);
    return {
      ...snapshot,
      toolResultBuffer: new Map([
        ...snapshot.toolResultBuffer,
        ...[...toolResultBuffer].filter(([id]) => toolCallIds.has(id)),
      ]),
      stoppedResultIds: new Set([
        ...snapshot.stoppedResultIds,
        ...stoppedResultIds,
      ]),
    };
  };

  const runExclusive = async (
    run: (isCurrent: () => boolean) => Promise<void>,
  ) => {
    const lease = runLeases.begin();
    const runId = controller.dispatch({ type: "run.active" }).currentRunId!;
    let failed = false;
    try {
      setIsRunning(true);
      await run(lease.isCurrent);
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      const wasActive = controller.getState().activeRunIds.has(runId);
      failed ||= controller.getState().failedRunIds.has(runId);
      controller.dispatch({ type: "run.finished", runId });
      if (lease.isCurrent()) setIsRunning(false);
      if (wasActive && lease.isCurrent()) {
        await sendReadyBatch(
          controller.dispatch({ type: "results.flush", runId, failed }),
        );
      }
    }
  };

  const restoreResults = (
    messages: AdkMessage[],
    stoppedIds: ReadonlySet<string> | undefined,
  ) => {
    const toolCallIds = getToolCallIds(controller.getState().messages);
    const unsent = messages.filter(
      (message): message is ToolMessage =>
        message.type === "tool" && toolCallIds.has(message.tool_call_id),
    );
    if (unsent.length > 0)
      controller.dispatch({
        type: "results.restore",
        messages: unsent,
        stoppedIds,
      });
  };

  const handleSendMessage = (
    msgs: AdkMessage[],
    config: AdkSendMessageConfig,
    { rollbackState, onFirstEvent, chain, held }: SendOptions = {},
  ): Promise<void> => {
    const toolResultBatches = new Map<string, AdkMessage[]>();
    const otherMessages: AdkMessage[] = [];
    for (const message of msgs) {
      if (message.type !== "tool") {
        otherMessages.push(message);
        continue;
      }
      const ownerKey = getToolResultOwnerKey(
        controller.getState(),
        message.tool_call_id,
      );
      const batch = toolResultBatches.get(ownerKey);
      if (batch) batch.push(message);
      else toolResultBatches.set(ownerKey, [message]);
    }
    if (toolResultBatches.size > 1) {
      const batches = [...toolResultBatches.values()];
      batches.at(-1)!.push(...otherMessages);
      const chain = {};
      const started = batches.map(() => false);
      const sends = batches.map((batch, index) =>
        handleSendMessage(batch, config, {
          rollbackState,
          onFirstEvent: () => {
            started[index] = true;
          },
          chain,
        }),
      );
      return (async () => {
        const results = await Promise.allSettled(sends);
        if (results.some((result) => result.status === "rejected")) {
          restoreResults(
            batches.flatMap((batch, index) =>
              results[index]?.status === "rejected" && !started[index]
                ? batch
                : [],
            ),
            held?.stoppedIds,
          );
          if (
            otherMessages.some((message) => message.type === "human") &&
            results.at(-1)?.status === "rejected" &&
            !started.at(-1)
          ) {
            const notSent = new MessageNotSentError();
            const cause = results.find(
              (result) =>
                result.status === "rejected" &&
                !isMessageNotSentError(result.reason),
            );
            if (cause?.status === "rejected") notSent.cause = cause.reason;
            throw notSent;
          }
          const failure = results.find(
            (result) => result.status === "rejected",
          );
          if (failure?.status === "rejected") throw failure.reason;
        }
      })();
    }
    const isToolContinuation =
      msgs.length > 0 && msgs.every((msg) => msg.type === "tool");
    const continuationConfig =
      isToolContinuation && config.runConfig === undefined
        ? {
            ...config,
            runConfig: controller
              .getState()
              .runConfigByToolCallId.get(msgs[0]!.tool_call_id),
          }
        : config;

    let started = false;
    const send = sendMessageWithExecutor(
      msgs,
      continuationConfig,
      (run) => runExclusive(() => run()),
      rollbackState,
      {
        onFirstEvent: () => {
          started = true;
          onFirstEvent?.();
        },
        chain,
      },
    );
    if (!held) return send;
    return send.catch((error: unknown) => {
      if (!started) restoreResults(held.results, held.stoppedIds);
      throw error;
    });
  };

  // A failed send reopens the calls it answered. The tools Stop ended do not
  // run again, so only their results return to the buffer.
  const sendReadyBatch = async ({
    readyBatch,
    stoppedResultIds,
  }: AdkThreadState) => {
    if (!readyBatch) return;
    await handleSendMessage(
      readyBatch,
      {},
      {
        held: {
          results: readyBatch.filter((message) =>
            stoppedResultIds.has(message.tool_call_id),
          ),
          stoppedIds: stoppedResultIds,
        },
      },
    );
  };

  const receiveToolResult = async (message: ToolMessage) => {
    // Stop reports a running tool as cancelled; sending that would start the
    // run the user just ended. Any other result asks the agent to go on.
    const hold = stoppedToolCallIdsRef.current.delete(message.tool_call_id);
    if (!hold) stoppedToolCallIdsRef.current.clear();
    await sendReadyBatch(
      controller.dispatch({ type: "results.received", message, hold }),
    );
  };

  const stopRun = (keepStoppedResults = false) => {
    controller.dispatch({ type: "run.cancelled", keepStoppedResults });
    runLeases.invalidate();
    setIsRunning(false);
    cancel();
  };

  const { approvals: toolApprovals, key: toolApprovalsKey } =
    projectAdkToolApprovals(messages);
  // The messageConverter memo below reads this during render, where the ref
  // must carry the same render's approvals; a commit-scoped write would feed
  // the memo the previous commit's approvals whenever the key changes. No
  // callback reads it — approval replies project from the committed messages.
  const toolApprovalsRef = useRef(toolApprovals);
  toolApprovalsRef.current = toolApprovals;

  const longRunningToolIdsRef = useRef(longRunningToolIds);
  useInsertionEffect(() => {
    longRunningToolIdsRef.current = longRunningToolIds;
  }, [longRunningToolIds]);
  // ADK resolves every call it did not mark long-running itself, and yields
  // that call to the client one or more events before its own response, so
  // only a long-running call is the client's to execute.
  const isClientToolCall = useCallback(
    (toolCall: ToolCallMessagePart) =>
      longRunningToolIdsRef.current.includes(toolCall.toolCallId),
    [],
  );

  const messageConverter = useMemo(() => {
    if (threadState.toolResultBuffer.size === 0)
      return toolApprovalsKey === ""
        ? convertAdkMessage
        : createAdkMessageConverter(toolApprovalsRef.current);
    return createAdkMessageConverter(
      toolApprovalsRef.current,
      new Set(threadState.toolResultBuffer.keys()),
    );
  }, [toolApprovalsKey, threadState.toolResultBuffer]);

  const threadMessages = useExternalMessageConverter({
    callback: messageConverter,
    messages,
    isRunning: effectiveIsRunning,
  });

  const threadMessagesRef = useRef(threadMessages);
  useInsertionEffect(() => {
    threadMessagesRef.current = threadMessages;
  }, [threadMessages]);

  // Staging assigns adkMessagesRef.current directly, so the effect must key on
  // the committed messages alone; a dep-less publication would clobber the
  // optimistic value on any unrelated commit.
  const adkMessagesRef = useRef(messages);
  useInsertionEffect(() => {
    adkMessagesRef.current = messages;
  }, [messages]);

  const stagedMessageCount = useSyncExternalStore(
    controller.subscribe,
    controller.getStagedMessageCount,
    controller.getStagedMessageCount,
  );
  const hasStagedMessages = stagedMessageCount > 0;

  const stageUserMessage = (msg: AppendMessage) => {
    const stagedMessage = toAdkUserMessage(msg);
    controller.dispatch({
      type: "staged.stage",
      entry: { message: stagedMessage, runConfig: msg.runConfig },
    });
    const nextMessages = [...controller.getState().messages, stagedMessage];
    adkMessagesRef.current = nextMessages;
    setMessages(nextMessages);
  };

  // The scoped client, not `aui` itself: useAui returns a render-bound
  // instance, so depending on it would re-run the load on every render.
  const threadListItem =
    aui.threadListItem.source !== null ? aui.threadListItem : undefined;

  const runLoad = useCallback(
    (purpose: "initial" | "reload" = "initial") => {
      if (purpose === "reload") controller.dispatch({ type: "results.clear" });
      const loadFn = loadRef.current;
      if (!loadFn || !threadListItem) return Promise.resolve();

      const externalId = threadListItem.getState().externalId;
      if (externalId == null) return Promise.resolve();

      // The initial load is already fetching what a refetch would ask for, and
      // taking it over strands the thread's history if the refetch then fails.
      // Aborting a load the runtime no longer needs is not a failure.
      // A refetch reports the failure to whoever awaited it; the initial load
      // has no caller to tell.
      return loadController.run({
        purpose,
        load: async (signal) => {
          const messagesAtLoadStart = messagesRef.current;
          if (purpose === "initial") setIsLoadingThread(true);

          const snapshot = await loadFn(externalId, { signal });
          if (signal.aborted) return;
          // A snapshot the session assembled before a run cannot speak for what
          // that run has since produced, and an ADK id cannot correlate a
          // message sent optimistically with the one the session stored for it,
          // so there is nothing here that could merge the two. A refetch that
          // raced a run therefore defers to the run, whether the run started
          // during the load or was already streaming when it began.
          if (
            purpose === "reload" &&
            (isRunningRef.current ||
              messagesRef.current !== messagesAtLoadStart)
          )
            return;
          checkpointLookupRef.current = null;
          applySnapshot(snapshot);
          messagesRef.current = snapshot.messages;
          adkMessagesRef.current = snapshot.messages;
          longRunningToolIdsRef.current = snapshot.longRunningToolIds ?? [];
          if (purpose === "initial" && initialLoadRef.current) {
            initialLoadRef.current.snapshot = snapshot;
          }
        },
        onSettled: () => {
          setIsLoadingThread(false);
        },
        onInitialError: (error) => {
          console.warn("Failed to load ADK session:", error);
        },
      });
    },
    [threadListItem, loadController, applySnapshot, controller],
  );

  useReplaySafeEffect(() => {
    let release!: () => void;
    const barrier = {
      promise: new Promise<void>((resolve) => {
        release = resolve;
      }),
      active: true,
      snapshot: undefined as AdkThreadSnapshot | undefined,
    };
    initialLoadRef.current = barrier;
    const settle = () => {
      if (initialLoadRef.current === barrier) initialLoadRef.current = null;
      release();
    };
    void runLoad().then(settle, settle);
    return () => {
      barrier.active = false;
      controller.dispatch({ type: "run.cancelled" });
      // Whatever is current, not this effect's own controller: a refetch swaps
      // the ref, and one in flight at unmount must be aborted too.
      loadController.abort();
      settle();
      setIsLoadingThread(false);
    };
  }, [threadListItem]);

  const runtime = useExternalStoreRuntime({
    ...pickExternalStoreSharedOptions(options),
    isRunning,
    isLoading: isLoadingThread,
    messages: threadMessages,
    unstable_enableToolInvocations: true,
    unstable_isClientToolCall: isClientToolCall,
    setToolStatuses,
    adapters: { attachments, dictation, feedback, speech, voice },
    extras: adkExtras.provide({
      agentInfo,
      stateDelta,
      artifactDelta,
      longRunningToolIds,
      toolConfirmations: visibleToolConfirmations,
      authRequests: visibleAuthRequests,
      escalated,
      messageMetadata,
      send: (messages, config) => {
        const initialLoad = waitForInitialLoad();
        const send = () =>
          isInterruptReply(messages, config)
            ? receiveToolResult(messages[0])
            : handleSendMessage(messages, config);
        if (!initialLoad) return send();
        return initialLoad.then(({ active }) => (active ? send() : undefined));
      },
    }),
    onNew: async (msg) => {
      const pendingInitialLoad = waitForInitialLoad();
      const initialLoad = pendingInitialLoad
        ? await pendingInitialLoad
        : undefined;
      if (initialLoad && !initialLoad.active) return;
      if (!(msg.startRun ?? msg.role === "user")) {
        stageUserMessage(msg);
        return;
      }

      const cancellations =
        autoCancelPendingToolCalls !== false
          ? getPendingCancellations(
              initialLoad?.snapshot?.messages ?? messagesRef.current,
              initialLoad?.snapshot?.longRunningToolIds ??
                longRunningToolIdsRef.current,
            )
          : [];
      const { stoppedResultIds } = controller.getState();
      const bufferedResults =
        controller.dispatch({ type: "run.newTurn" }).readyBatch ?? [];
      const answeredIds = new Set(
        bufferedResults.map((result) => result.tool_call_id),
      );

      return handleSendMessage(
        [
          ...bufferedResults,
          ...cancellations.filter(
            (cancellation) =>
              cancellation.type !== "tool" ||
              !answeredIds.has(cancellation.tool_call_id),
          ),
          {
            id: generateId(),
            type: "human",
            content: getMessageContent(msg),
          },
        ],
        { runConfig: msg.runConfig },
        { held: { results: bufferedResults, stoppedIds: stoppedResultIds } },
      );
    },
    onEdit: getCheckpointId
      ? async (msg) => {
          const initialLoad = waitForInitialLoad();
          if (initialLoad && !(await initialLoad).active) return;
          const beforeEdit = inheritedSnapshot() ?? controller.getState();
          stopRun();
          const truncated = truncateAdkMessages(
            threadMessagesRef.current,
            msg.parentId,
          );
          replaceMessages(truncated);
          if (!(msg.startRun ?? msg.role === "user")) {
            const stagedMessage = toAdkUserMessage(msg);
            controller.dispatch({
              type: "staged.stage",
              entry: { message: stagedMessage, runConfig: msg.runConfig },
            });
            const nextMessages = [...truncated, stagedMessage];
            adkMessagesRef.current = nextMessages;
            setMessages(nextMessages);
            return;
          }
          const editedMessage = toAdkUserMessage(msg);
          setMessages([...truncated, editedMessage]);
          const externalId = aui.threadListItem.getState().externalId;
          return runExclusive(async (isCurrent) => {
            const lookup = {
              lease: runLeases.current(),
              snapshot: beforeEdit,
              ownIds: [editedMessage.id!],
            };
            checkpointLookupRef.current = lookup;
            let checkpointId: string | null;
            try {
              checkpointId = externalId
                ? await getCheckpointId(externalId, truncated)
                : null;
            } catch (error) {
              if (isCurrent() && checkpointLookupRef.current === lookup)
                controller.dispatch({
                  type: "run.rollback",
                  state: beforeEdit,
                  ownIds: lookup.ownIds,
                });
              throw error;
            } finally {
              if (checkpointLookupRef.current === lookup)
                checkpointLookupRef.current = null;
            }
            if (!isCurrent()) return;
            sentTruncationRef.current = lookup;
            await sendMessageWithExecutor(
              [editedMessage],
              {
                runConfig: msg.runConfig,
                ...(checkpointId && { checkpointId }),
              },
              undefined,
              beforeEdit,
              { replacement: "edit" },
            ).finally(() => {
              if (sentTruncationRef.current === lookup)
                sentTruncationRef.current = null;
            });
          });
        }
      : undefined,
    ...(getCheckpointId || hasStagedMessages
      ? {
          onReload: async (parentId, config) => {
            const initialLoad = waitForInitialLoad();
            if (initialLoad && !(await initialLoad).active) return;
            const beforeReload = controller.getState();
            const inherited = inheritedSnapshot();
            controller.dispatch({ type: "results.clear" });
            const stagedRun = controller.getStagedRun(parentId);
            if (stagedRun) {
              controller.dispatch({
                type: "staged.unstage",
                ids: stagedRun.messages.map((message) => message.id!),
              });
              return handleSendMessage(
                stagedRun.messages,
                {
                  runConfig: config.runConfig ?? stagedRun.runConfig,
                },
                { rollbackState: beforeReload },
              );
            }

            if (!getCheckpointId)
              throw new Error("Runtime does not support reloading messages.");

            stopRun();
            const beforeReloadState = inherited ?? beforeReload;
            const truncated = truncateAdkMessages(
              threadMessagesRef.current,
              parentId,
            );
            replaceMessages(truncated);
            const externalId = aui.threadListItem.getState().externalId;
            return runExclusive(async (isCurrent) => {
              const lookup = {
                lease: runLeases.current(),
                snapshot: beforeReloadState,
                ownIds: [],
              };
              checkpointLookupRef.current = lookup;
              let checkpointId: string | null;
              try {
                checkpointId = externalId
                  ? await getCheckpointId(externalId, truncated)
                  : null;
              } catch (error) {
                if (isCurrent() && checkpointLookupRef.current === lookup)
                  controller.dispatch({
                    type: "run.rollback",
                    state: beforeReloadState,
                  });
                throw error;
              } finally {
                if (checkpointLookupRef.current === lookup)
                  checkpointLookupRef.current = null;
              }
              if (!isCurrent()) return;
              sentTruncationRef.current = lookup;
              await sendMessageWithExecutor(
                [],
                {
                  runConfig: config.runConfig,
                  ...(checkpointId && { checkpointId }),
                },
                undefined,
                beforeReloadState,
                { replacement: "reload" },
              ).finally(() => {
                if (sentTruncationRef.current === lookup)
                  sentTruncationRef.current = null;
              });
            });
          },
        }
      : {}),
    onAddToolResult: async ({
      toolCallId,
      toolName,
      result,
      isError,
      artifact,
    }) => {
      const initialLoad = waitForInitialLoad();
      if (initialLoad && !(await initialLoad).active) return;
      const message: Extract<AdkMessage, { type: "tool" }> = {
        id: generateId(),
        type: "tool",
        name: toolName,
        tool_call_id: toolCallId,
        content: JSON.stringify(result),
        artifact,
        status: isError ? "error" : "success",
      };
      await receiveToolResult(message);
    },
    onRespondToToolApproval: async (options) => {
      const initialLoad = waitForInitialLoad();
      if (initialLoad && !(await initialLoad).active) return;
      await receiveToolResult(
        toAdkToolConfirmationReply(
          options,
          projectAdkToolApprovals(adkMessagesRef.current).approvals,
        ),
      );
    },
    onCancel: unstable_allowCancellation
      ? async () => {
          for (const toolCallId of Object.keys(toolStatuses))
            stoppedToolCallIdsRef.current.add(toolCallId);
          const pendingLookup = checkpointLookupRef.current;
          const lookup = pendingLookup?.lease.isCurrent()
            ? pendingLookup
            : null;
          stopRun(true);
          if (lookup)
            controller.dispatch({
              type: "run.rollback",
              state: lookup.snapshot,
              ownIds: lookup.ownIds,
            });
        }
      : undefined,
    ...(load !== undefined && {
      onRefetchThread: () => runLoad("reload"),
    }),
  });

  return runtime;
};

export const useAdkRuntime = ({
  cloud,
  scopeId,
  sessionAdapter,
  create,
  delete: deleteFn,
  onThreadIdChange,
  ...options
}: UseAdkRuntimeOptions) => {
  const aui = useAui();
  const cloudAdapter = useCloudThreadListAdapter({
    sdk: ADK_SDK,
    cloud,
    scopeId,
    create: createCloudThreadListAdapterCreateFallback(
      create,
      aui.threadListItem,
    ),
    delete: deleteFn,
  });

  const adapter = sessionAdapter ?? cloudAdapter;

  return useRemoteThreadListRuntime({
    runtimeHook: function RuntimeHook() {
      return useAdkRuntimeImpl(options);
    },
    adapter,
    allowNesting: true,
    onThreadIdChange,
  });
};
