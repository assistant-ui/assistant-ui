import type {
  ThreadSuggestion,
  RuntimeCapabilities,
  ThreadRuntimeCore,
  SpeechState,
  VoiceSessionState,
  ThreadRuntimeEventCallback,
  ThreadRuntimeEventType,
  StartRunConfig,
  ResumeRunConfig,
} from "../interfaces/thread-runtime-core";
import type { ExportedMessageRepository } from "../utils/message-repository";
import type { ThreadMessageLike } from "../utils/thread-message-like";
import {
  type MessageRuntime,
  MessageRuntimeImpl,
  type MessageRuntimeState,
} from "./message-runtime";
import { NestedSubscriptionSubject } from "../../subscribable/subscribable";
import {
  runCleanups,
  ShallowMemoizeSubject,
  SKIP_UPDATE,
} from "../../subscribable/subscribable";
import type { SubscribableWithState } from "../../subscribable/subscribable";
import {
  type ThreadComposerRuntime,
  ThreadComposerRuntimeImpl,
} from "./composer-runtime";
import type {
  MessageRuntimePath,
  ThreadListItemRuntimePath,
  ThreadRuntimePath,
} from "./paths";
import type { ThreadListItemRuntimeState } from "./bindings";
import type { AppendMessage, ThreadMessage } from "../../types/message";
import type { Unsubscribe } from "../../types/unsubscribe";
import { reportRunFailure } from "../../utils/report-run-failure";
import { getThreadRunState, type ThreadRunState } from "../utils/run-state";
import type { RunConfig } from "../../types/message";
import { EventSubscriptionSubject } from "../../subscribable/subscribable";
import { symbolInnerMessage } from "../utils/external-store-message";
import { toAppendMessage } from "../utils/append-message";
import type { ModelContext } from "../../model-context/types";
import type {
  ChatModelRunOptions,
  ChatModelRunResult,
} from "../utils/chat-model-adapter";
import type { ReadonlyJSONValue } from "assistant-stream/utils";

export type CreateStartRunConfig = {
  parentId: string | null;
  sourceId?: string | null | undefined;
  runConfig?: RunConfig | undefined;
};

export type CreateResumeRunConfig = CreateStartRunConfig & {
  stream?: (
    options: ChatModelRunOptions,
  ) => AsyncGenerator<ChatModelRunResult, void, unknown>;
};

const toResumeRunConfig = (message: CreateResumeRunConfig): ResumeRunConfig => {
  return {
    parentId: message.parentId ?? null,
    sourceId: message.sourceId ?? null,
    runConfig: message.runConfig ?? {},
    ...(message.stream ? { stream: message.stream } : {}),
  };
};

const toStartRunConfig = (message: CreateStartRunConfig): StartRunConfig => {
  return {
    parentId: message.parentId ?? null,
    sourceId: message.sourceId ?? null,
    runConfig: message.runConfig ?? {},
  };
};

export type CreateAppendMessage =
  | string
  | {
      /**
       * An omitted value or `undefined` selects the current tail.
       * `null` selects a root branch.
       */
      parentId?: string | null | undefined;
      sourceId?: string | null | undefined;
      role?: AppendMessage["role"] | undefined;
      content: AppendMessage["content"];
      attachments?: AppendMessage["attachments"] | undefined;
      metadata?: AppendMessage["metadata"] | undefined;
      createdAt?: Date | undefined;
      runConfig?: AppendMessage["runConfig"] | undefined;
      startRun?: boolean | undefined;
    };

export type ThreadRuntimeCoreBinding = SubscribableWithState<
  ThreadRuntimeCore,
  ThreadRuntimePath
> & {
  outerSubscribe(callback: () => void): Unsubscribe;
};

export type ThreadListItemRuntimeBinding = SubscribableWithState<
  ThreadListItemRuntimeState,
  ThreadListItemRuntimePath
>;

export type ThreadRuntimeState = {
  /**
   * The thread ID.
   * @deprecated Read `id` from the corresponding thread list item. For the selected thread, use `runtime.threads.mainItem.getState().id`.
   */
  readonly threadId: string;

  /**
   * The thread metadata.
   *
   * @deprecated Read the corresponding thread list item with `runtime.threads.getItemById(id).getState()` or `runtime.threads.mainItem.getState()` for the selected thread.
   */
  readonly metadata: ThreadListItemRuntimeState;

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
  readonly canResume: boolean;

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
  readonly messages: readonly ThreadMessage[];

  /**
   * The thread state.
   *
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

  /**
   * @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release.
   */
  readonly speech: SpeechState | undefined;

  readonly voice: VoiceSessionState | undefined;
};

/**
 * @deprecated Use `ThreadRuntimeState`. From `@assistant-ui/react` 0.16, `ThreadState` names the thread state read through `useAuiState`.
 */
export type ThreadState = ThreadRuntimeState;

/**
 * The canonical `isRunning` derivation. A runtime that tracks run state itself
 * reports it directly; the rest fall back to the trailing assistant message.
 */
export const getThreadRuntimeCoreIsRunning = (
  runtime: Pick<ThreadRuntimeCore, "isRunning" | "messages">,
): boolean => {
  if (runtime.isRunning !== undefined) return runtime.isRunning;
  const lastMessage = runtime.messages.at(-1);
  return (
    lastMessage?.role === "assistant" && lastMessage.status.type === "running"
  );
};

export const getThreadState = (
  runtime: ThreadRuntimeCore,
  threadListItemState: ThreadListItemRuntimeState,
): ThreadRuntimeState => {
  const isRunning = getThreadRuntimeCoreIsRunning(runtime);
  return Object.freeze({
    threadId: threadListItemState.id,
    metadata: threadListItemState,
    capabilities: runtime.capabilities,
    isDisabled: runtime.isDisabled,
    isSendDisabled: runtime.isSendDisabled,
    isLoading: runtime.isLoading,
    hasEarlier: runtime.hasEarlier ?? false,
    isLoadingEarlier: runtime.isLoadingEarlier ?? false,
    isRunning,
    canResume: runtime.canResume ?? false,
    runState: getThreadRunState(
      isRunning,
      runtime.messages,
      runtime.__internal_replyRunState,
    ),
    messages: runtime.messages,
    state: runtime.state,
    suggestions: runtime.suggestions,
    extras: runtime.extras,
    speech: runtime.speech,
    voice: runtime.voice,
  });
};

export type ThreadRuntime = {
  /**
   * The selector for the thread runtime.
   */
  readonly path: ThreadRuntimePath;

  /**
   * The thread composer runtime.
   */
  readonly composer: ThreadComposerRuntime;

  /**
   * Gets a snapshot of the thread state.
   */
  getState(): ThreadRuntimeState;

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
   **/
  resumeRun(config: CreateResumeRunConfig): void;

  /**
   * Export the thread state in the external store format.
   * For AI SDK runtimes, this returns the AI SDK message format.
   * For other runtimes, this may return different formats or throw an error.
   * @returns The thread state in the external format (typed as any)
   */
  exportExternalState(): any;

  /**
   * Import thread state from the external store format.
   * For AI SDK runtimes, this accepts AI SDK messages.
   * For other runtimes, this may accept different formats or throw an error.
   * @param state The thread state in the external format (typed as any)
   */
  importExternalState(state: any): void;

  subscribe(callback: () => void): Unsubscribe;
  cancelRun(): void;
  /**
   * Loads the page before the first loaded message; resolves at once when
   * `hasEarlier` is false. Concurrent calls share one load.
   */
  loadEarlier(): Promise<void>;
  /**
   * Notifies the runtime that the adapter discarded its backing session.
   * Clears session-scoped tool-invocation state without run-cancel side
   * effects such as composer draft restoration. Internal API for
   * external-store adapter authors.
   *
   * @deprecated Experimental since 2026-08-14. Not scheduled for removal; the API may change in any release.
   */
  unstable_notifySessionReset(): void;
  getModelContext(): ModelContext;

  export(): ExportedMessageRepository;
  import(repository: ExportedMessageRepository): void;

  /**
   * Reset the thread with optional initial messages.
   *
   * @param initialMessages - Optional array of initial messages to populate the thread
   */
  reset(initialMessages?: readonly ThreadMessageLike[]): void;

  getMessageByIndex(idx: number): MessageRuntime;
  getMessageById(messageId: string): MessageRuntime;

  /**
   * @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release.
   */
  stopSpeaking(): void;

  connectVoice(): void;
  disconnectVoice(): void;
  getVoiceVolume(): number;
  subscribeVoiceVolume(callback: () => void): Unsubscribe;
  muteVoice(): void;
  unmuteVoice(): void;

  /** @deprecated Experimental since 2024-10-12. Not scheduled for removal; the API may change in any release. */
  unstable_on<E extends ThreadRuntimeEventType>(
    event: E,
    callback: ThreadRuntimeEventCallback<E>,
  ): Unsubscribe;
};

/** The core behind a thread runtime, for the internal hooks it exposes. */
export const threadRuntimeCoreOf = (
  runtime: ThreadRuntime | undefined,
): ThreadRuntimeCore | undefined =>
  (
    runtime as ThreadRuntimeImpl | undefined
  )?.__internal_threadBinding?.getState();

export class ThreadRuntimeImpl implements ThreadRuntime {
  public get path() {
    return this._threadBinding.path;
  }

  public get __internal_threadBinding() {
    return this._threadBinding;
  }

  private readonly _threadBinding: ThreadRuntimeCoreBinding & {
    getStateState(): ThreadRuntimeState;
    readonly threadListItem: ThreadListItemRuntimeBinding;
  };
  private readonly _stateBinding: ShallowMemoizeSubject<
    ThreadRuntimeState,
    ThreadRuntimePath
  >;

  constructor(
    threadBinding: ThreadRuntimeCoreBinding,
    threadListItemBinding: ThreadListItemRuntimeBinding,
  ) {
    const stateBinding = new ShallowMemoizeSubject({
      path: threadBinding.path,
      isStale: (state) =>
        state.threadId !== threadListItemBinding.getState().id,
      getState: () =>
        getThreadState(
          threadBinding.getState(),
          threadListItemBinding.getState(),
        ),
      subscribe: (callback) => {
        const sub1 = threadBinding.subscribe(callback);
        const sub2 = threadListItemBinding.subscribe(callback);
        return () => runCleanups([sub1, sub2]);
      },
    });

    this._stateBinding = stateBinding;
    this._threadBinding = {
      path: threadBinding.path,
      getState: () => threadBinding.getState(),
      getStateState: () => stateBinding.getState(),
      threadListItem: threadListItemBinding,
      outerSubscribe: (callback) => threadBinding.outerSubscribe(callback),
      subscribe: (callback) => threadBinding.subscribe(callback),
    };

    this.composer = new ThreadComposerRuntimeImpl(
      new NestedSubscriptionSubject({
        path: {
          ...this.path,
          ref: `${this.path.ref}.composer`,
          composerSource: "thread",
        },
        getState: () => this._threadBinding.getState().composer,
        subscribe: (callback) => this._threadBinding.subscribe(callback),
      }),
    );

    this.__internal_bindMethods();
  }

  protected __internal_bindMethods() {
    this.append = this.append.bind(this);
    this.deleteMessage = this.deleteMessage.bind(this);
    this.resumeRun = this.resumeRun.bind(this);
    this.loadEarlier = this.loadEarlier.bind(this);
    this.importExternalState = this.importExternalState.bind(this);
    this.exportExternalState = this.exportExternalState.bind(this);
    this.startRun = this.startRun.bind(this);
    this.cancelRun = this.cancelRun.bind(this);
    this.unstable_notifySessionReset =
      this.unstable_notifySessionReset.bind(this);
    this.stopSpeaking = this.stopSpeaking.bind(this);
    this.connectVoice = this.connectVoice.bind(this);
    this.disconnectVoice = this.disconnectVoice.bind(this);
    this.muteVoice = this.muteVoice.bind(this);
    this.unmuteVoice = this.unmuteVoice.bind(this);
    this.getVoiceVolume = this.getVoiceVolume.bind(this);
    this.subscribeVoiceVolume = this.subscribeVoiceVolume.bind(this);
    this.export = this.export.bind(this);
    this.import = this.import.bind(this);
    this.reset = this.reset.bind(this);
    this.getMessageByIndex = this.getMessageByIndex.bind(this);
    this.getMessageById = this.getMessageById.bind(this);
    this.subscribe = this.subscribe.bind(this);
    this.unstable_on = this.unstable_on.bind(this);
    this.getModelContext = this.getModelContext.bind(this);
    this.getState = this.getState.bind(this);
  }

  public readonly composer;

  public getState() {
    return this._threadBinding.getStateState();
  }

  public append(message: CreateAppendMessage) {
    reportRunFailure(
      "Message append",
      this._threadBinding
        .getState()
        .append(
          toAppendMessage(this._threadBinding.getState().messages, message),
        ),
    );
  }

  public deleteMessage(messageId: string) {
    return this._threadBinding.getState().deleteMessage(messageId);
  }

  public subscribe(callback: () => void) {
    return this._stateBinding.subscribe(callback);
  }

  public getModelContext() {
    return this._threadBinding.getState().getModelContext();
  }

  public startRun(config: CreateStartRunConfig) {
    return this._threadBinding.getState().startRun(toStartRunConfig(config));
  }

  public resumeRun(config: CreateResumeRunConfig) {
    return this._threadBinding.getState().resumeRun(toResumeRunConfig(config));
  }

  public exportExternalState() {
    return this._threadBinding.getState().exportExternalState();
  }

  public importExternalState(state: any) {
    this._threadBinding.getState().importExternalState(state);
  }

  public cancelRun() {
    this._threadBinding.getState().cancelRun();
  }

  public loadEarlier() {
    return this._threadBinding.getState().loadEarlier?.() ?? Promise.resolve();
  }

  /** @deprecated Experimental since 2026-08-14. Not scheduled for removal; the API may change in any release. */
  public unstable_notifySessionReset() {
    this._threadBinding.getState().unstable_notifySessionReset();
  }

  public stopSpeaking() {
    return this._threadBinding.getState().stopSpeaking();
  }

  public connectVoice() {
    this._threadBinding.getState().connectVoice();
  }

  public disconnectVoice() {
    this._threadBinding.getState().disconnectVoice();
  }

  public getVoiceVolume() {
    return this._threadBinding.getState().getVoiceVolume();
  }

  public subscribeVoiceVolume(callback: () => void) {
    return this._threadBinding.getState().subscribeVoiceVolume(callback);
  }

  public muteVoice() {
    this._threadBinding.getState().muteVoice();
  }

  public unmuteVoice() {
    this._threadBinding.getState().unmuteVoice();
  }

  public export() {
    return this._threadBinding.getState().export();
  }

  public import(data: ExportedMessageRepository) {
    this._threadBinding.getState().import(data);
  }

  public reset(initialMessages?: readonly ThreadMessageLike[]) {
    this._threadBinding.getState().reset(initialMessages);
  }

  public getMessageByIndex(idx: number) {
    if (idx < 0) throw new Error("Message index must be >= 0");

    return this._getMessageRuntime(
      {
        ...this.path,
        ref: `${this.path.ref}.messages[${idx}]`,
        messageSelector: { type: "index", index: idx },
      },
      () => {
        const messages = this._threadBinding.getState().messages;
        const message = messages[idx];
        if (!message) return undefined;
        return {
          message,
          parentId: messages[idx - 1]?.id ?? null,
          index: idx,
        };
      },
    );
  }

  public getMessageById(messageId: string) {
    return this._getMessageRuntime(
      {
        ...this.path,
        ref: `${this.path.ref}.messages[messageId=${JSON.stringify(messageId)}]`,
        messageSelector: { type: "messageId", messageId: messageId },
      },
      () => this._threadBinding.getState().getMessageById(messageId),
    );
  }

  private _getMessageRuntime(
    path: MessageRuntimePath,
    callback: () =>
      | { parentId: string | null; message: ThreadMessage; index: number }
      | undefined,
  ) {
    let thread: ThreadRuntimeCore | undefined;
    let messages: readonly ThreadMessage[] | undefined;
    let source: ThreadMessage | undefined;
    let state: MessageRuntimeState | undefined;
    return new MessageRuntimeImpl(
      new ShallowMemoizeSubject({
        path,
        isStale: () => {
          const current = this._threadBinding.getState();
          return thread !== current || messages !== current.messages;
        },
        getState: () => {
          const { message, parentId, index } = callback() ?? {};

          thread = this._threadBinding.getState();
          messages = thread.messages;

          if (!message || parentId === undefined || index === undefined)
            return SKIP_UPDATE;

          const branches = thread.getBranches(message.id);
          const isLast = messages.at(-1)?.id === message.id;
          const branchNumber = branches.indexOf(message.id) + 1;
          const speech =
            thread.speech?.messageId === message.id ? thread.speech : undefined;

          // Every thread update reaches every mounted message, so an unchanged
          // message keeps its state object instead of being spread again.
          if (
            state !== undefined &&
            source === message &&
            state.index === index &&
            state.isLast === isLast &&
            state.parentId === parentId &&
            state.branchNumber === branchNumber &&
            state.branchCount === branches.length &&
            state.speech === speech
          )
            return state;

          source = message;
          state = {
            ...message,
            ...{ [symbolInnerMessage]: (message as any)[symbolInnerMessage] },

            index,
            isLast,
            parentId,

            branchNumber,
            branchCount: branches.length,

            speech,
          } satisfies MessageRuntimeState;
          return state;
        },
        subscribe: (callback) => this._threadBinding.subscribe(callback),
      }),
      this._threadBinding,
    );
  }

  private _eventSubscriptionSubjects = new Map<
    string,
    EventSubscriptionSubject<ThreadRuntimeEventType>
  >();

  /** @deprecated Experimental since 2024-10-12. Not scheduled for removal; the API may change in any release. */
  public unstable_on<E extends ThreadRuntimeEventType>(
    event: E,
    callback: ThreadRuntimeEventCallback<E>,
  ): Unsubscribe {
    let subject = this._eventSubscriptionSubjects.get(event);
    if (!subject) {
      subject = new EventSubscriptionSubject<ThreadRuntimeEventType>({
        event,
        binding: this._threadBinding,
        // The main thread binding starts on a placeholder core whose model
        // context is empty and swaps to the real one once it attaches, so a
        // subscriber that read the context before that would keep the
        // placeholder's forever.
        notifyOnRebind: event === "modelContextUpdate",
      });
      this._eventSubscriptionSubjects.set(event, subject);
    }
    return subject.subscribe(callback as (payload?: unknown) => void);
  }
}
