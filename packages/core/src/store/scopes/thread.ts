import type { ReadonlyJSONValue } from "assistant-stream/utils";
import type {
  RuntimeCapabilities,
  SpeechState,
  VoiceSessionState,
  ThreadSuggestion,
} from "../../runtime/interfaces/thread-runtime-core";
import type { ExportedMessageRepository } from "../../runtime/utils/message-repository";
import type { Unsubscribe } from "../../types/unsubscribe";
import type { ThreadMessageLike } from "../../runtime/utils/thread-message-like";
import type {
  CreateAppendMessage,
  CreateStartRunConfig,
  CreateResumeRunConfig,
  ThreadRuntime,
} from "../../runtime/api/thread-runtime";
import type { ModelContext } from "../../model-context/types";
import type { MessageMethods, MessageState } from "./message";
import type { ComposerMethods, ComposerState } from "./composer";
import type { SuggestionsMethods } from "./suggestions";
import type { TaskMethods, TaskState } from "./task";
import type { ThreadRunState } from "../../runtime/utils/run-state";

export type ThreadState = {
  /**
   * Whether the thread is empty. A thread is considered empty when it has no messages and is not loading.
   */
  readonly isEmpty: boolean;
  /**
   * Whether typing into the composer, adding attachments, sending, and editing messages are disabled for the thread.
   */
  readonly isDisabled: boolean;
  /**
   * Whether the runtime's send policy disables composer sends, apart from whether the current draft is ready.
   */
  readonly isSendDisabled: boolean;
  /**
   * Whether the thread is loading its history.
   */
  readonly isLoading: boolean;
  /**
   * Whether messages exist before the first loaded one, for a runtime that pages long threads.
   */
  readonly hasEarlier: boolean;
  /**
   * Whether the page before the first loaded message is being loaded.
   */
  readonly isLoadingEarlier: boolean;
  /**
   * Whether the thread is running. A thread is considered running when there is an active stream connection to the backend.
   */
  readonly isRunning: boolean;
  /** Whether the adapter can resume the current interrupted run from its checkpoint. */
  readonly canResume?: boolean | undefined;
  /**
   * Where the reply to the thread's last message stands: `in-progress` while
   * this tab runs it (`isRunning`) or another tab or session drives it,
   * `interrupted` once a run another tab or session drove stopped before it
   * stored anything. Undefined otherwise. Runs in other tabs and sessions are
   * reported only by runtimes that track them (Assistant Cloud).
   */
  readonly runState?: ThreadRunState | undefined;
  /**
   * The capabilities of the thread, such as whether the thread supports editing, branch switching, etc.
   */
  readonly capabilities: RuntimeCapabilities;
  /**
   * The messages in the currently selected branch of the thread.
   */
  readonly messages: readonly MessageState[];
  /**
   * Child work derived from the thread's tool calls: every tool call that carries a nested conversation, in document order with nested tasks after their parent. The array keeps its identity while no task changed.
   */
  readonly tasks: readonly TaskState[];
  /**
   * The thread state.
   * @deprecated Experimental since 2024-04-21. Not scheduled for removal; the API may change in any release.
   */
  readonly state: ReadonlyJSONValue;
  /**
   * Follow up message suggestions to show the user.
   */
  readonly suggestions: readonly ThreadSuggestion[];
  /**
   * Custom extra information provided by the runtime.
   */
  readonly extras: unknown;
  /** @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release. */
  readonly speech: SpeechState | undefined;
  readonly voice: VoiceSessionState | undefined;
  readonly composer: ComposerState;
};

export type ThreadMethods = {
  /**
   * Get the current state of the thread.
   */
  getState(): ThreadState;
  /**
   * The thread composer runtime.
   */
  composer(): ComposerMethods;
  /**
   * The suggestions shown for this thread.
   */
  suggestions(): SuggestionsMethods;
  /**
   * Access a task by index or toolCallId; an id resolves the first task with that toolCallId in document order.
   */
  task(selector: { index: number } | { id: string }): TaskMethods;
  /**
   * Append a new message to the thread.
   *
   * @example ```ts
   * // append a new user message with the text "Hello, world!"
   * threadRuntime.append("Hello, world!");
   * ```
   *
   * @example ```ts
   * // append a new assistant message with the text "Hello, world!"
   * threadRuntime.append({
   *   role: "assistant",
   *   content: [{ type: "text", text: "Hello, world!" }],
   * });
   * ```
   */
  append(message: CreateAppendMessage): void;
  deleteMessage(messageId: string): void | Promise<void>;
  /**
   * Start a new run with the given configuration.
   * @param config The configuration for starting the run
   */
  startRun(config: CreateStartRunConfig): void;
  /**
   * Resume a run with the given configuration.
   * @param config The configuration for resuming the run
   */
  resumeRun(config: CreateResumeRunConfig): void;
  cancelRun(): void;
  /**
   * Load the page before the first loaded message. Resolves at once when
   * `hasEarlier` is false; concurrent calls share one load, and a failed load
   * is logged rather than rejected.
   */
  loadEarlier(): Promise<void>;
  /**
   * Re-fetch this thread's state from its backing store, in place: the tap
   * thread's refetch hook, which `threads.reloadMainThread()` prefers and
   * whose rejection it propagates. `capabilities.refetchThread` is the
   * portable feature-detection signal; a legacy-bridged thread reports it
   * there while routing the refetch through its runtime, not this method.
   * The method-shorthand optionality is load-bearing: an explicit
   * `| undefined` stops `ThreadMethods` satisfying `ClientMethods` and
   * collapses the client schema, which only a workspace-level app typecheck
   * surfaces.
   *
   * @deprecated Experimental since 2026-08-02. Not scheduled for removal; the API may change in any release.
   */
  unstable_refetchThread?(): Promise<void>;
  getModelContext(): ModelContext;
  export(): ExportedMessageRepository;
  import(repository: ExportedMessageRepository): void;
  /**
   * Reset the thread with optional initial messages.
   * @param initialMessages - Optional array of initial messages to populate the thread
   */
  reset(initialMessages?: readonly ThreadMessageLike[]): void;
  importExternalState(state: unknown): void;
  message(selector: { id: string } | { index: number }): MessageMethods;
  /** @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release. */
  stopSpeaking(): void;
  connectVoice(): void;
  disconnectVoice(): void;
  getVoiceVolume(): number;
  subscribeVoiceVolume(callback: () => void): Unsubscribe;
  muteVoice(): void;
  unmuteVoice(): void;
  __internal_getRuntime?(): ThreadRuntime;
};

export type ThreadMeta = {
  source: "threads";
  query: { type: "main" };
};

export type ThreadEvents = {
  "thread.historyWriteError": {
    threadId: string;
    operation: "append" | "update" | "delete";
    messageIds: readonly string[];
    message: string;
  };
  "thread.toolApprovalAnswered": {
    threadId: string;
    messageId: string;
    toolCallId: string;
    toolName: string;
    approved: boolean;
  };
  /**
   * A run started on this thread. Also observable as `isRunning` flipping to
   * `true` in thread state.
   */
  "thread.runStart": { threadId: string };
  /**
   * A run on this thread ended, whether it completed, errored, or was
   * cancelled. Also observable as `isRunning` flipping to `false` in thread
   * state.
   */
  "thread.runEnd": { threadId: string };
  /** The user stopped the run in progress on this thread. */
  "thread.cancelRun": { threadId: string };
  /** The user started a voice session on this thread. */
  "thread.voiceStarted": { threadId: string };
  /**
   * The thread transitioned from new to initialized. Fires before the first
   * message is added, so read thread state via `useAuiState` rather than
   * inside this event handler.
   */
  "thread.initialize": { threadId: string };
  /**
   * Truly transient. Model context lives in a provider, not in thread state,
   * so this event has no state-derivable equivalent.
   */
  "thread.modelContextUpdate": { threadId: string };
};

export type ThreadClientSchema = {
  methods: ThreadMethods;
  meta: ThreadMeta;
  events: ThreadEvents;
};
