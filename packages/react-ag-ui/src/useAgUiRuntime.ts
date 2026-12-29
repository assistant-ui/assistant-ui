"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createThreadSwitchGuard } from "@assistant-ui/core/internal";
import { useLatestRef } from "@assistant-ui/core/react/internal";
import {
  useExternalStoreRuntime,
  useExternalStoreSharedOptions,
  useRuntimeAdapters,
} from "@assistant-ui/core/react";
import {
  useIsomorphicLayoutEffect,
  useReplaySafeEffect,
} from "@assistant-ui/store/internal";
import { createMessageQueue } from "@assistant-ui/core";
import type {
  MessageQueueController,
  ToolExecutionStatus,
} from "@assistant-ui/core";
import type {
  AssistantRuntime,
  AppendMessage,
  ExternalStoreAdapter,
  ThreadMessage,
} from "@assistant-ui/core";
import type { ReadonlyJSONValue } from "assistant-stream/utils";
import { makeLogger } from "./runtime/logger";
import type {
  AgUiInterrupt,
  AgUiResumeEntry,
  UseAgUiRuntimeOptions,
} from "./runtime/types";
import { AgUiThreadController } from "./runtime/AgUiThreadController";
import { agUiExtras } from "./agUiExtras";
import type { QueueItemState } from "@assistant-ui/core/store";

const EMPTY_INTERRUPTS: readonly AgUiInterrupt[] = [];
const EMPTY_QUEUE_ITEMS: readonly QueueItemState[] = Object.freeze([]);
const subscribeNoop = () => () => {};

export type AgUiAssistantRuntime = AssistantRuntime & {
  /**
   * @deprecated Use the `useAgUiInterrupts()` hook instead. This method is kept
   * for backward compatibility and will be removed in a future major release.
   */
  unstable_getPendingInterrupts: () => readonly AgUiInterrupt[];
  /**
   * @deprecated Use the `useAgUiSubmitInterruptResponses()` hook instead. This
   * method is kept for backward compatibility and will be removed in a future
   * major release.
   */
  unstable_submitInterruptResponses: (
    responses: readonly AgUiResumeEntry[],
  ) => Promise<void>;
};

export function useAgUiRuntime(
  options: UseAgUiRuntimeOptions,
): AgUiAssistantRuntime {
  const logger = useMemo(() => makeLogger(options.logger), [options.logger]);
  const coreRef = useRef<AgUiThreadController | null>(null);
  const [switchGuard] = useState(createThreadSwitchGuard);
  const runtimeAdapters = useRuntimeAdapters();

  const historyAdapter = options.adapters?.history ?? runtimeAdapters?.history;
  const threadListAdapter = options.adapters?.threadList;

  if (!coreRef.current) {
    coreRef.current = new AgUiThreadController({
      agent: options.agent,
      logger,
      showThinking: options.showThinking ?? true,
      joinStrategy: options.joinStrategy,
      joinAdjacentAssistantMessages:
        options.joinAdjacentAssistantMessages ?? false,
      getRunContext: options.getRunContext,
      resumeTranscript: options.resumeTranscript,
      autoCancelPendingToolCalls: options.autoCancelPendingToolCalls,
      ...(options.onError && { onError: options.onError }),
      ...(options.onCancel && { onCancel: options.onCancel }),
      ...(historyAdapter && { history: historyAdapter }),
      isThreadSwitching: switchGuard.isSwitching,
    });
  }

  const core = coreRef.current;
  const snapshot = useSyncExternalStore(
    core.subscribe,
    core.getSnapshot,
    core.getSnapshot,
  );
  useEffect(() => {
    core.updateOptions({
      agent: options.agent,
      logger,
      showThinking: options.showThinking ?? true,
      joinStrategy: options.joinStrategy,
      joinAdjacentAssistantMessages:
        options.joinAdjacentAssistantMessages ?? false,
      getRunContext: options.getRunContext,
      resumeTranscript: options.resumeTranscript,
      autoCancelPendingToolCalls: options.autoCancelPendingToolCalls,
      ...(options.onError && { onError: options.onError }),
      ...(options.onCancel && { onCancel: options.onCancel }),
      ...(historyAdapter && { history: historyAdapter }),
    });
  });

  const [toolStatuses, setToolStatuses] = useState<
    Record<string, ToolExecutionStatus>
  >({});

  const toolStatusesRef = useLatestRef(toolStatuses);
  // The calls Stop interrupted, until each reports its cancellation, the user
  // answers another call or a run starts.
  const stoppedToolCallIdsRef = useRef(new Set<string>());
  useEffect(() => {
    if (snapshot.isRunning) stoppedToolCallIdsRef.current.clear();
  }, [snapshot.isRunning]);
  const hasExecutingTools = Object.values(toolStatuses).some(
    (s) => s?.type === "executing",
  );
  const isRunning = snapshot.isRunning || hasExecutingTools;

  // The driver sends through the agent core rather than the runtime, because
  // the runtime's append routes every tail append back into this queue.
  const queueRef = useRef<MessageQueueController | null>(null);
  // Counts rendered busy edges, whether a run start or an interrupt arriving.
  // A dispatch whose count never moves was never observed as busy, so no
  // falling edge is coming to release the queue.
  const busyEdgesRef = useRef(0);
  const lastQueueEdgeRef = useRef<{
    controller: MessageQueueController;
    busy: boolean;
  } | null>(null);
  if (options.unstable_enableMessageQueue && !queueRef.current) {
    queueRef.current = createMessageQueue({
      run: (message) => {
        const controller = queueRef.current;
        // A send dispatched mid-switch is dropped, and the queue released, or
        // it would wait for an idle edge that never comes.
        if (switchGuard.isSwitching()) {
          controller?.notifyIdle();
          return;
        }
        const edgesAtDispatch = busyEdgesRef.current;
        // The queue drops the item before dispatching and stays busy until an
        // idle edge. An append observed as busy is released by that falling
        // edge, and releasing again here would advance the queue twice; one
        // that never runs (a pre-run rejection, or startRun false) has to be
        // released here or every later send buffers forever. An interrupt is
        // rechecked because a run that resolves without yielding to React
        // reaches here before the effect below has seen either edge.
        const releaseIfNoRun = () => {
          if (
            queueRef.current !== controller ||
            busyEdgesRef.current !== edgesAtDispatch ||
            core.getPendingInterrupts() !== null
          )
            return;
          controller?.notifyIdle();
        };
        void core.append(message).then(releaseIfNoRun, (e: unknown) => {
          releaseIfNoRun();
          logger.error?.("[agui] queued message failed to send", e);
        });
      },
    });
  }
  const queueController = options.unstable_enableMessageQueue
    ? queueRef.current
    : null;
  useIsomorphicLayoutEffect(() => {
    if (options.unstable_enableMessageQueue || !queueRef.current) return;
    const controller = queueRef.current;
    queueRef.current = null;
    controller.clear();
  }, [options.unstable_enableMessageQueue]);

  // Feeds the store memo below: the runtime core skips an adapter whose
  // identity is unchanged, so queue items have to move the store reference or
  // subscribers never see composer.queue change.
  const queueItems = useSyncExternalStore(
    queueController?.subscribe ?? subscribeNoop,
    () => queueController?.adapter.items ?? EMPTY_QUEUE_ITEMS,
    () => EMPTY_QUEUE_ITEMS,
  );
  const steerQueueItems = useSyncExternalStore(
    queueController?.subscribe ?? subscribeNoop,
    () => queueController?.adapter.steerItems ?? EMPTY_QUEUE_ITEMS,
    () => EMPTY_QUEUE_ITEMS,
  );

  // Holds the queue while client-side tools are still executing, and while an
  // interrupt is unanswered: `append` refuses a new run until it is resolved,
  // and the queue drops an item before dispatching it, so draining into that
  // refusal would lose the message instead of keeping it visible.
  const queueBusy = isRunning || core.getPendingInterrupts() !== null;
  useEffect(() => {
    if (options.isSendDisabled === true) {
      queueController?.hold();
    } else {
      queueController?.release();
    }
  }, [options.isSendDisabled, queueController]);

  useEffect(() => {
    if (!queueController) return;
    if (
      lastQueueEdgeRef.current?.controller === queueController &&
      lastQueueEdgeRef.current.busy === queueBusy
    )
      return;
    lastQueueEdgeRef.current = { controller: queueController, busy: queueBusy };
    if (queueBusy) {
      busyEdgesRef.current++;
      queueController.notifyBusy();
    } else {
      queueController.notifyIdle();
    }
  }, [queueBusy, queueController]);

  const threadList = useMemo(() => {
    if (!threadListAdapter) return undefined;

    const { onSwitchToNewThread, onSwitchToThread, ...rest } =
      threadListAdapter;

    const abandonPreviousThread = () => {
      queueRef.current?.notifyCancelled();
      if (core.isRunning()) {
        try {
          core.leave();
        } catch (error) {
          logger.error?.(
            "[agui] cancelling the run on thread switch failed",
            error,
          );
        }
      }
      queueRef.current?.clear();
    };

    return {
      ...rest,
      onSwitchToNewThread: onSwitchToNewThread
        ? async () => {
            const lease = switchGuard.begin();
            try {
              abandonPreviousThread();
              if (!lease.isCurrent()) return;
              // Clear before the thread id flips, or the old messages leak
              // into the new thread as a sibling branch.
              core.applyExternalMessages([]);
              core.resetThreadState();
              await onSwitchToNewThread();
              if (!lease.isCurrent()) return;
              abandonPreviousThread();
              if (!lease.isCurrent()) return;
              core.applyExternalMessages([]);
              core.resetThreadState();
            } finally {
              lease.release();
            }
          }
        : undefined,
      onSwitchToThread: onSwitchToThread
        ? async (threadId: string) => {
            const lease = switchGuard.begin();
            try {
              abandonPreviousThread();
              if (!lease.isCurrent()) return;
              // Clear before the thread id flips, or the old messages leak
              // into the new thread as a sibling branch.
              core.applyExternalMessages([]);
              core.resetThreadState();
              const result = await onSwitchToThread(threadId);
              if (!lease.isCurrent()) return;
              abandonPreviousThread();
              if (!lease.isCurrent()) return;
              core.applyExternalMessages([]);
              core.resetThreadState();
              core.markNextMessagesAsHistory();
              core.applyExternalMessages(result.messages);
              if (result.state !== undefined) {
                core.loadExternalState(result.state);
              }
              if (!lease.isCurrent()) return;
              lease.release();
              if (result.unstable_resume) {
                void core.resumeInFlightRun(result.messages);
              }
            } finally {
              lease.release();
            }
          }
        : undefined,
    };
  }, [threadListAdapter, core, logger, switchGuard]);

  const adapters = options.adapters;
  const adapterAdapters = useMemo(
    () => ({
      attachments: adapters?.attachments ?? runtimeAdapters?.attachments,
      speech: adapters?.speech,
      dictation: adapters?.dictation,
      voice: adapters?.voice,
      feedback: adapters?.feedback,
      threadList,
    }),
    [adapters, runtimeAdapters, threadList],
  );

  const shared = useExternalStoreSharedOptions(options);
  const store = useMemo(
    () => {
      return {
        ...shared,
        isLoading: snapshot.isLoading,
        messageRepository: snapshot.messageRepository,
        state: snapshot.state,
        isRunning: snapshot.isRunning,
        extras: agUiExtras.provide({
          interrupts:
            core.getPendingInterrupts()?.interrupts ?? EMPTY_INTERRUPTS,
          sendA2uiAction: (action) => core.sendA2uiAction(action),
          submitInterruptResponses: (responses) =>
            core.submitInterruptResponses(responses),
          steerAway: (message, responses) => core.steerAway(message, responses),
          state: snapshot.state,
          setState: (next) => core.setState(next),
        }),
        unstable_enableToolInvocations: true,
        unstable_isClientToolCall: (toolCall) =>
          core.isToolCallNamedByInterrupt(toolCall.toolCallId)
            ? false
            : undefined,
        unstable_persistsHistory: true,
        setToolStatuses,
        onNew: (message: AppendMessage) =>
          switchGuard.isSwitching() ? Promise.resolve() : core.append(message),
        onVoiceTranscript: (message) => core.appendVoiceTranscript(message),
        onEdit: (message: AppendMessage) => {
          queueController?.clear();
          return core.edit(message);
        },
        onReload: (parentId: string | null, config: { runConfig?: any }) => {
          queueController?.clear();
          return core.reload(parentId, config);
        },
        onDelete: (messageId: string) => core.deleteMessage(messageId),
        onCancel: async () => {
          for (const toolCallId of Object.keys(toolStatusesRef.current))
            stoppedToolCallIdsRef.current.add(toolCallId);
          queueController?.notifyCancelled();
          core.cancel();
        },
        onAddToolResult: (options) => {
          // Stop reports a running tool as cancelled; sending that would start
          // the run the user just ended. Any other result asks the agent to go
          // on.
          const wasStopped = stoppedToolCallIdsRef.current.delete(
            options.toolCallId,
          );
          if (!wasStopped) stoppedToolCallIdsRef.current.clear();
          core.addToolResult(options, { resume: !wasStopped });
        },
        unstable_onRecordToolInteraction: (options) =>
          core.recordToolInteraction(options),
        onRespondToToolApproval: (options) =>
          core.respondToToolApproval(options).catch((error: unknown) => {
            core.reportError(error);
            throw error;
          }),
        onResume: (config) => core.resume(config),
        setMessages: (messages: readonly ThreadMessage[]) =>
          core.applyExternalMessages(messages),
        onImport: (messages: readonly ThreadMessage[]) =>
          core.applyExternalMessages(messages, { preserveRunning: false }),
        onLoadExternalState: (state: ReadonlyJSONValue) =>
          core.loadExternalState(state),
        adapters: adapterAdapters,
        ...(queueController && { queue: queueController.adapter }),
      } satisfies ExternalStoreAdapter<ThreadMessage>;
    },
    // toolInvocations intentionally excluded: abort/resume use refs internally and work with stale captures
    [
      adapterAdapters,
      core,
      isRunning,
      queueController,
      queueItems,
      steerQueueItems,
      switchGuard,
      shared,
      snapshot,
      toolStatusesRef,
    ],
  );

  const baseRuntime = useExternalStoreRuntime(store);

  const createRuntime = (): AgUiAssistantRuntime => {
    return {
      threads: baseRuntime.threads,
      get thread() {
        return baseRuntime.thread;
      },
      registerModelContextProvider: (provider) =>
        baseRuntime.registerModelContextProvider(provider),
      unstable_getPendingInterrupts: () =>
        core.getPendingInterrupts()?.interrupts ?? [],
      unstable_submitInterruptResponses: (responses) =>
        core.submitInterruptResponses(responses),
    };
  };
  const [pinnedRuntime, setPinnedRuntime] = useState(() => ({
    baseRuntime,
    runtime: createRuntime(),
  }));
  let currentRuntime = pinnedRuntime;
  if (pinnedRuntime.baseRuntime !== baseRuntime) {
    currentRuntime = { baseRuntime, runtime: createRuntime() };
    setPinnedRuntime(currentRuntime);
  }
  const runtime = currentRuntime.runtime;

  useReplaySafeEffect(() => {
    core.attachRuntime(runtime);
    return () => {
      core.detachRuntime();
    };
  }, [core, runtime]);

  useEffect(() => {
    core.__internal_load();
  }, [core]);

  return runtime;
}
