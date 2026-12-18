import { fromThreadMessageLike } from "../../runtime/utils/thread-message-like";
import { hasFinalResult } from "../../runtime/utils/tool-call-result";
import { appendToolInteraction } from "../../runtime/utils/tool-interactions";
import { generateId } from "../../utils/id";
import { isJSONValueEqual } from "../../utils/json/is-json-equal";
import type {
  ChatModelAdapter,
  ChatModelRunResult,
} from "../../runtime/utils/chat-model-adapter";
import { shouldContinue } from "./should-continue";
import { isEquivalentCompleteArgsText } from "../tool-invocations/ToolInvocationTracker";
import { getAutoStatus } from "../../runtime/utils/auto-status";
import {
  type ExportedMessageRepository,
  type ExportedMessageRepositoryItem,
  assertImportable,
  replaceMessageRepository,
  withoutOrphanedMessages,
} from "../../runtime/utils/message-repository";
import type { LocalRuntimeOptionsBase } from "./local-runtime-options";
import { consumeSuggestionResult } from "../../adapters/suggestion";
import type {
  AddToolResultOptions,
  ResumeToolCallOptions,
  RespondToToolApprovalOptions,
  ThreadSuggestion,
  ThreadRuntimeCore,
  Unstable_RecordToolInteractionOptions,
  StartRunConfig,
  ResumeRunConfig,
} from "../../runtime/interfaces/thread-runtime-core";
import { BaseThreadRuntimeCore } from "../../runtime/base/base-thread-runtime-core";
import type {
  AppendMessage,
  ThreadAssistantMessage,
  ThreadAssistantMessagePart,
  ToolCallMessagePart,
} from "../../types/message";
import type { RunConfig, ThreadMessage } from "../../types/message";
import { MessageNotSentError, toAssistantError } from "../../types/error";
import type { ModelContextProvider } from "../../model-context/types";
import {
  createMessageQueue,
  type MessageQueueController,
} from "../../runtime/queue/message-queue";
import type { QueuePlacement } from "../../runtime/queue/external-thread-queue-adapter";
import {
  EMPTY_QUEUE_ITEMS,
  type QueueItemState,
} from "../../runtime/queue/queue-item";
import {
  captureThreadRuntimeGeneration,
  invalidateThreadRuntime,
  supersedeThreadRuntime,
} from "../../runtime/utils/thread-runtime-lifecycle";

class AbortError extends Error {
  override name = "AbortError";
  detach: boolean;

  constructor(detach: boolean, message?: string) {
    super(message);
    this.detach = detach;
  }
}

// `shouldContinue` resumes only on `tool-calls` and `resumeToolCall` throws, so
// an imported `interrupt` with no interrupt payload would be stranded here.
// Provenance cannot gate it: a repository that went through JSON has no marker.
// The replacement stays content-derived, so a message with nothing resultless
// left to act on lands on `complete` rather than an unactionable pause.
const withLocalPauseReason = (message: ThreadMessage): ThreadMessage => {
  if (
    message.role !== "assistant" ||
    message.status.type !== "requires-action" ||
    message.status.reason !== "interrupt" ||
    message.content.some(
      (c) =>
        c.type === "tool-call" && c.result === undefined && c.interrupt != null,
    )
  )
    return message;
  return {
    ...message,
    status: getAutoStatus(
      false,
      false,
      false,
      message.content.some(
        (c) => c.type === "tool-call" && c.result === undefined,
      ),
    ),
  };
};

// A continuation that yields a tool call the message already holds unsettled,
// such as an approved one the server then ran, settles that call in place: the
// call keeps its own fields and takes the yielded result. A yielded call whose
// id matches a settled call is a new call and is appended.
const withContinuation = (
  initial: readonly ThreadAssistantMessagePart[],
  incoming: readonly ThreadAssistantMessagePart[],
): ThreadAssistantMessagePart[] => {
  const open = new Map<string, ToolCallMessagePart>();
  for (const part of initial) {
    if (part.type === "tool-call" && !hasFinalResult(part))
      open.set(part.toolCallId, part);
  }
  if (open.size === 0) return [...initial, ...incoming];

  const settled = new Map<ThreadAssistantMessagePart, ToolCallMessagePart>();
  const appended = incoming.filter((part) => {
    if (part.type !== "tool-call") return true;
    const target = open.get(part.toolCallId);
    if (!target) return true;
    if (part.result !== undefined) {
      const { isPreliminary: _, modelContent: _modelContent, ...call } = target;
      settled.set(target, {
        ...call,
        result: part.result,
        isError: part.isError,
        ...(part.isPreliminary === true && { isPreliminary: true }),
        ...(part.artifact !== undefined && { artifact: part.artifact }),
        ...(part.modelContent !== undefined && {
          modelContent: part.modelContent,
        }),
      });
    }
    return false;
  });
  return [...initial.map((part) => settled.get(part) ?? part), ...appended];
};

// A run resumes by restarting from its message, which drops every turn after
// it, so a message that a later turn follows can never resume: its open
// approvals are cancelled and its run settles as cancelled.
const withCancelledPause = (
  message: ThreadAssistantMessage,
): ThreadAssistantMessage => {
  let cancelled = false;
  const content = message.content.map((part): ThreadAssistantMessagePart => {
    if (
      part.type !== "tool-call" ||
      part.approval === undefined ||
      part.approval.approved !== undefined ||
      part.approval.resolution !== undefined
    )
      return part;
    cancelled = true;
    return { ...part, approval: { ...part.approval, resolution: "cancelled" } };
  });
  const open =
    message.status.type === "running" ||
    message.status.type === "requires-action";
  if (!cancelled && !open) return message;
  return {
    ...message,
    content,
    status: open ? { type: "incomplete", reason: "cancelled" } : message.status,
  };
};

const withLocalPauseReasons = (
  data: ExportedMessageRepository,
): ExportedMessageRepository => {
  const followed = new Set(data.messages.map((item) => item.parentId));
  return {
    ...data,
    messages: data.messages.map((item) => ({
      ...item,
      message:
        item.message.role === "assistant" && followed.has(item.message.id)
          ? withCancelledPause(item.message)
          : withLocalPauseReason(item.message),
    })),
  };
};

const withoutToolInteractions = (message: ThreadMessage): ThreadMessage => {
  if (message.role !== "assistant") return message;
  let hasInteractions = false;
  const content = message.content.map((part): ThreadAssistantMessagePart => {
    if (part.type !== "tool-call") return part;
    const nestedMessages = part.messages?.map(withoutToolInteractions);
    const hasNestedInteractions = nestedMessages?.some(
      (nestedMessage, index) => nestedMessage !== part.messages?.[index],
    );
    if (
      part.unstable_interactions === undefined &&
      hasNestedInteractions !== true
    ) {
      return part;
    }
    hasInteractions = true;
    const { unstable_interactions: _, ...withoutInteractions } = part;
    return hasNestedInteractions
      ? { ...withoutInteractions, messages: nestedMessages! }
      : withoutInteractions;
  });
  return hasInteractions ? { ...message, content } : message;
};

export class LocalThreadRuntimeCore
  extends BaseThreadRuntimeCore
  implements ThreadRuntimeCore
{
  public readonly capabilities = {
    switchToBranch: true,
    switchBranchDuringRun: true,
    edit: true,
    delete: false,
    reload: true,
    refetchThread: false,
    cancel: true,
    unstable_copy: true,
    speech: false,
    dictation: false,
    voice: false,
    attachments: false,
    feedback: false,
    queue: false,
    answerToolCall: true,
  };

  private abortController: AbortController | null = null;

  private _queue: MessageQueueController | null = null;
  // Identifies the dispatch in flight, not merely that one is: consecutive
  // queue runs overlap, and the previous dispatch settles after the next one
  // has already started.
  private _queueRunInFlight: object | null = null;
  private _activeRun: { resumedFromPause: boolean; isRunning: boolean } | null =
    null;
  // The queue hears busy and idle only when _isQueueBusy() changes;
  // _queueBusy is what this controller was last told.
  private _queueBusy = false;
  // a Stop paused the queue while busy and its settle has not been spent
  private _queueCancelReserved = false;
  // A metadata change such as feedback, and a tool result on a running message, replace a message without superseding the run that is streaming it; any other replacement ends that run, whose later chunks would overwrite it.
  private _messageReplacements = new WeakMap<
    ThreadAssistantMessage,
    { message: ThreadAssistantMessage; toolCallId?: string }
  >();

  private _historyWrites = new Map<string, Promise<void>>();
  private _unwrittenSeedMessages = new Set<string>();
  private _runStarted = false;
  private async _writeHistory(
    operation: "append" | "update" | "delete",
    messageIds: readonly string[],
    write: () => Promise<void>,
  ): Promise<void> {
    const generation = this._loadGeneration;
    try {
      await write();
    } catch (error) {
      console.error("[assistant-ui] local thread history write failed:", error);
      if (generation === this._loadGeneration) {
        this._notifyEventSubscribers("historyWriteError", {
          operation,
          messageIds,
          message: error instanceof Error ? error.message : String(error),
          error,
        });
      }
      throw error;
    }
  }
  // A message whose delete the history has been sent. While that delete is in
  // flight it holds the writes it suppressed, so a rejected delete can still
  // issue them; once it lands, later writes for the id are dropped.
  private _deletedMessages = new Map<
    string,
    {
      deletion?: Promise<void>;
      suppressed: (() => Promise<void>)[] | null;
    }
  >();

  // Writes for one message id must land in issue order; an earlier paused
  // snapshot arriving after the terminal write would resurrect the pause.
  private _chainHistoryWrite(
    id: string,
    write: () => Promise<void>,
  ): Promise<void> {
    const generation = this._loadGeneration;
    const writeCurrent = () =>
      generation === this._loadGeneration ? write() : Promise.resolve();
    const tombstone = this._deletedMessages.get(id);
    if (tombstone) {
      tombstone.suppressed?.push(writeCurrent);
      return Promise.resolve();
    }

    // A seeded message waits for the first send unless a run already
    // initialized the thread, so a settled seeded approval is never lost.
    const seedWrite = this._unwrittenSeedMessages.has(id);
    if (seedWrite && !this._runStarted) return Promise.resolve();
    const history = this._options.adapters.history;
    if (history && this._unwrittenSeedMessages.size > 0) {
      const seed = this.repository
        .export()
        .messages.filter((item) =>
          this._unwrittenSeedMessages.has(item.message.id),
        );
      this._unwrittenSeedMessages.clear();
      let ownWrite: Promise<void> | undefined;
      for (const item of seed) {
        const write = this._chainHistoryWrite(item.message.id, () =>
          this._writeHistory("append", [item.message.id], () =>
            history.append(item),
          ),
        );
        if (item.message.id === id) ownWrite = write;
        else void write.catch(() => {});
      }
      if (seedWrite) return ownWrite ?? Promise.resolve();
    }

    // The first write for an id is issued synchronously, so it reaches the adapter before a turn appended under that message in the same tick.
    const pending = this._historyWrites.get(id);
    let next: Promise<void>;
    if (pending) next = pending.then(writeCurrent, writeCurrent);
    else {
      try {
        next = Promise.resolve(writeCurrent());
      } catch (error) {
        next = Promise.reject(error);
      }
    }
    const stored = next.then(
      () => {},
      () => {},
    );
    this._historyWrites.set(id, stored);
    void stored.then(() => {
      if (this._historyWrites.get(id) === stored) {
        this._historyWrites.delete(id);
      }
    });
    return next;
  }

  // A result or decision recorded after a run wrote its message rewrites the stored entry from the repository's current state, so a rewrite queued after a subscriber's change still carries it; a message the history never received is appended, and a running message is written by its own run once it settles.
  private _persistMessageUpdate(messageId: string) {
    const history = this._options.adapters.history;
    if (!history) return;
    let entry: { parentId: string | null; message: ThreadMessage };
    try {
      entry = this.repository.getMessage(messageId);
    } catch {
      return;
    }
    const { parentId, message } = entry;
    if (message.role !== "assistant" || message.status.type === "running")
      return;
    if (
      this._unwrittenMessages.has(message.id) &&
      !history.update &&
      message.status.type === "requires-action"
    )
      return;
    this._persistSettled(parentId, message)?.catch(() => {});
  }

  // A message whose roundtrip is in flight belongs to that run, even after it
  // yields a pause, so the run settles it when the roundtrip ends. `import`
  // replaces every message both refer to, so it clears them.
  private _roundtripsInFlight = new Map<
    string,
    { controller: AbortController; resumedFromPause: boolean }
  >();
  private _followedDuringRun = new Set<string>();

  // Messages a run created that the history has not received; a message loaded from history is never in this set, so its writes are updates.
  private _unwrittenMessages = new Set<string>();

  private _persistSettled(
    parentId: string | null,
    message: ThreadAssistantMessage,
  ) {
    const history = this._options.adapters.history;
    if (!history) return;
    const operation =
      this._unwrittenMessages.delete(message.id) ||
      this._unwrittenSeedMessages.has(message.id)
        ? "append"
        : "update";
    const write = operation === "append" ? history.append : history.update;
    if (!write) return;
    const item = { parentId, message, runConfig: this._lastRunConfig };
    return this._chainHistoryWrite(message.id, () =>
      this._writeHistory(operation, [message.id], () =>
        write.call(history, item),
      ),
    );
  }

  private _cancelPause(messageId: string | null) {
    if (messageId === null) return;
    let entry: { parentId: string | null; message: ThreadMessage };
    try {
      entry = this.repository.getMessage(messageId);
    } catch {
      return;
    }
    if (entry.message.role !== "assistant") return;
    if (this._roundtripsInFlight.has(messageId)) {
      this._followedDuringRun.add(messageId);
      const snapshot = withCancelledPause(entry.message);
      const history = this._options.adapters.history;
      // A followed run skips its final write, so a resumed pause a history without `update` already holds is appended again here with what the run added.
      if (
        history &&
        !history.update &&
        this._roundtripsInFlight.get(messageId)?.resumedFromPause &&
        !this._unwrittenMessages.has(messageId)
      ) {
        const item = {
          parentId: entry.parentId,
          message: snapshot,
          runConfig: this._lastRunConfig,
        };
        return this._chainHistoryWrite(messageId, () =>
          this._writeHistory("append", [messageId], () => history.append(item)),
        );
      }
      return this._persistSettled(entry.parentId, snapshot);
    }
    const message = withCancelledPause(entry.message);
    if (message === entry.message) return;
    this.repository.addOrUpdateMessage(entry.parentId, message);
    return this._persistSettled(entry.parentId, message);
  }

  // A message that a later turn follows never resumes, since a roundtrip
  // restarts from it and would drop that turn. A follow-up recorded while its
  // run was open ended the pause too, even once that turn is deleted. The
  // resume starts from the stored entry, which a subscriber may have replaced
  // while it was notified.
  private _resumeIfReady(messageId: string) {
    const stored = this.getMessageById(messageId);
    if (
      stored?.message.role !== "assistant" ||
      this.repository.hasChildren(messageId) ||
      this._followedDuringRun.has(messageId) ||
      !shouldContinue(stored.message, this._options.unstable_humanToolNames)
    )
      return false;
    this._runLoop(stored.parentId, stored.message, this._lastRunConfig).catch(
      () => {},
    );
    return true;
  }

  public readonly isDisabled = false;
  public readonly isSendDisabled = false;

  // Idle defers to the trailing message, which carries a voice reply in progress.
  public get isRunning(): boolean | undefined {
    return this._activeRun?.isRunning || this._roundtripsInFlight.size > 0
      ? true
      : undefined;
  }

  private _isLoading = false;
  public get isLoading() {
    return this._isLoading;
  }

  private _suggestions: readonly ThreadSuggestion[] = [];
  private _suggestionsController: AbortController | null = null;
  public get suggestions(): readonly ThreadSuggestion[] {
    return this._suggestions;
  }

  public get adapters() {
    return this._options.adapters;
  }

  constructor(
    contextProvider: ModelContextProvider,
    options: LocalRuntimeOptionsBase,
    initialMessages?: ExportedMessageRepository,
  ) {
    super(contextProvider);
    this.__internal_setOptions(options);
    // A seed is starting state, not activity; import() would fire initialize,
    // which makes a remote thread list create the thread.
    if (initialMessages) {
      this.repository.import(withLocalPauseReasons(initialMessages));
      for (const { message } of initialMessages.messages) {
        this._unwrittenSeedMessages.add(message.id);
      }
    }
  }

  private _options!: LocalRuntimeOptionsBase;
  private _historyScopeInitialized = false;
  private _historyScopeId: string | undefined;

  private _lastRunConfig: RunConfig = {};

  private _getThreadId?: () => string | undefined;

  public __internal_setGetThreadId(getThreadId: () => string | undefined) {
    this._getThreadId = getThreadId;
  }

  private _getInitializePromise?: () => Promise<unknown> | undefined;
  private _pendingInitialization: Promise<unknown> | undefined;

  public __internal_setGetInitializePromise(
    getPromise: () => Promise<unknown> | undefined,
  ) {
    this._getInitializePromise = getPromise;
  }

  public get extras() {
    return undefined;
  }

  public __internal_setOptions(options: LocalRuntimeOptionsBase) {
    if (this._options === options) return;

    const previousHistory = this._options?.adapters.history;
    const previousSuggestion = this._options?.adapters.suggestion;
    const currentHistory = options.adapters.history;
    const historyScopeChanged =
      currentHistory !== undefined &&
      this._historyScopeInitialized &&
      this._historyScopeId !== currentHistory.scopeId;
    if (currentHistory) {
      this._historyScopeInitialized = true;
      this._historyScopeId = currentHistory.scopeId;
    }
    const resetHistoryScope = this._loadRequested && historyScopeChanged;

    if (resetHistoryScope) {
      this._loadGeneration++;
      this._historyWrites.clear();
      this._deletedMessages.clear();
      this._roundtripsInFlight.clear();
      this._followedDuringRun.clear();
      this._unwrittenMessages.clear();
      this._unwrittenSeedMessages.clear();
      this._queue?.clear();
      this.cancelRun();
      supersedeThreadRuntime(this);
      this._queue = null;
      this._queueRunInFlight = null;
      this._activeRun = null;
      this._appendsBeforeRun = 0;
      // The draft was written under the previous scope, so sending it after
      // the switch would append one account's content through another's
      // adapter. Reset also invalidates a send still uploading attachments.
      void this.composer.reset().catch((error) => {
        console.error(
          "[assistant-ui] Composer reset threw after the history scope changed",
          error,
        );
      });
      this._suggestions = [];
      this._lastRunConfig = {};
      this._replaceRepository(() => this.repository.clear());
      this._loadPromise = undefined;
      this._isLoading = false;
    }

    this._options = options;
    if (!options.adapters.voice && this.voice) {
      try {
        this.disconnectVoice();
      } catch (error) {
        console.error(
          "[assistant-ui] Voice cleanup threw after the adapter changed",
          error,
        );
      }
    }

    let hasUpdates = resetHistoryScope;

    const suggestion = options.adapters.suggestion;
    if (!suggestion) {
      this._suggestionsController?.abort();
      this._suggestionsController = null;
      if (this._suggestions.length > 0) {
        this._suggestions = [];
        hasUpdates = true;
      }
    } else if (
      !previousSuggestion ||
      previousSuggestion.key !== suggestion.key
    ) {
      this._suggestionsController?.abort();
      this._suggestionsController = null;
      if (this._suggestions.length > 0) {
        this._suggestions = [];
        hasUpdates = true;
      }
      this._generateSuggestions();
    }

    const canSpeak = options.adapters?.speech !== undefined;
    if (this.capabilities.speech !== canSpeak) {
      this.capabilities.speech = canSpeak;
      hasUpdates = true;
    }

    const canDictate = options.adapters?.dictation !== undefined;
    if (this.capabilities.dictation !== canDictate) {
      this.capabilities.dictation = canDictate;
      hasUpdates = true;
    }

    const canVoice = options.adapters?.voice !== undefined;
    if (this.capabilities.voice !== canVoice) {
      this.capabilities.voice = canVoice;
      hasUpdates = true;
    }

    const canAttach = options.adapters?.attachments !== undefined;
    if (this.capabilities.attachments !== canAttach) {
      this.capabilities.attachments = canAttach;
      hasUpdates = true;
    }

    const canFeedback = options.adapters?.feedback !== undefined;
    if (this.capabilities.feedback !== canFeedback) {
      this.capabilities.feedback = canFeedback;
      hasUpdates = true;
    }

    const canDelete = options.adapters?.history?.delete !== undefined;
    if (this.capabilities.delete !== canDelete) {
      this.capabilities.delete = canDelete;
      hasUpdates = true;
    }

    const canQueue = options.unstable_enableMessageQueue === true;
    if (canQueue && !this._queue) {
      this._queue = createMessageQueue({
        run: (message) => {
          // release the queue when the dispatch settles, even if it rejects
          // before reaching startRun's finally, so a failure can't deadlock it
          const dispatch = {};
          this._queueRunInFlight = dispatch;
          // the tail may have moved since the message was enqueued
          void this._runAppend({
            ...message,
            parentId: this._resolveAppendParent(
              this.messages.at(-1)?.id ?? null,
            ),
          })
            .finally(() => {
              if (this._queueRunInFlight === dispatch)
                this._queueRunInFlight = null;
            })
            .catch(() => {});
        },
      });
      if (this.voice) this._queue.hold();
      this._queueBusy = false;
      this._queueCancelReserved = false;
      this._syncQueue();
      this._queue.subscribe(() => this._notifySubscribers());
    } else if (!canQueue && this._queue) {
      this._queue = null;
    }
    if (this.capabilities.queue !== canQueue) {
      this.capabilities.queue = canQueue;
      hasUpdates = true;
    }

    if (hasUpdates) this._notifySubscribers();

    if (
      this._loadRequested &&
      !this._loadPromise &&
      currentHistory &&
      (historyScopeChanged || (!previousHistory && this.messages.length === 0))
    ) {
      void this.__internal_load().catch((error: unknown) => {
        console.error(
          "[assistant-ui] local thread history load failed:",
          error,
        );
      });
    }
  }

  private _loadPromise: Promise<void> | undefined;
  private _loadGeneration = 0;
  private _loadImports = 0;
  private _appendsAwaitingInit = new Set<{
    message: ThreadMessage;
    retired: boolean;
  }>();
  private _loadRequested = false;
  public __internal_load() {
    this._loadRequested = true;
    if (this._loadPromise) return this._loadPromise;
    if (!this.adapters.history) return Promise.resolve();

    this._isLoading = true;

    const history = this.adapters.history;
    const scopeId = history.scopeId;
    const generation = this._loadGeneration;
    let loadFailed = false;

    const loadCurrentHistory = async () => {
      let repo: Awaited<ReturnType<typeof history.load>>;
      try {
        repo = await history.load();
      } catch (error) {
        if (generation !== this._loadGeneration) return;
        const currentHistory = this.adapters.history;
        if (currentHistory && currentHistory.scopeId !== scopeId) return;
        loadFailed = true;
        throw error;
      }

      if (generation !== this._loadGeneration) return;
      const currentHistory = this.adapters.history;
      if (currentHistory && currentHistory.scopeId !== scopeId) return;
      if (!repo) return;
      const { repository, droppedIds } = withoutOrphanedMessages(repo);
      if (droppedIds.length > 0) {
        console.warn(
          "[assistant-ui] Skipped history messages with missing parents:",
          droppedIds,
        );
      }
      if (
        repo.headId != null &&
        !repo.messages.some((item) => item.message.id === repo.headId)
      ) {
        console.warn(
          "[assistant-ui] History head is not among the loaded messages:",
          repo.headId,
        );
      }
      if (
        repository.messages.length > 0 ||
        this._unwrittenSeedMessages.size === 0
      ) {
        this._replaceRepository(() =>
          replaceMessageRepository(
            this.repository,
            withLocalPauseReasons(repository),
          ),
        );
        this._unwrittenSeedMessages.clear();
        this._loadImports++;
      }
      if (repository.messages.length > 0) {
        this.ensureInitialized();
      }
      this._notifySubscribers();

      if (generation !== this._loadGeneration) return;
      const resumeHistory = this.adapters.history;
      if (!resumeHistory || resumeHistory.scopeId !== scopeId) return;
      const resume = resumeHistory.resume?.bind(resumeHistory);
      if (repo.unstable_resume && resume) {
        this.startRun(
          {
            parentId: this.repository.headId,
            sourceId: this.repository.headId,
            runConfig: this._lastRunConfig,
          },
          resume,
        ).catch(() => {});
      }
    };

    const loadPromise = loadCurrentHistory().finally(() => {
      if (
        generation !== this._loadGeneration ||
        this._loadPromise !== loadPromise
      )
        return;
      this._isLoading = false;
      if (loadFailed && !this.adapters.history) {
        this._loadPromise = undefined;
      }
      this._notifySubscribers();
    });
    this._loadPromise = loadPromise;

    // Notified after the promise is stored so a subscriber that appends
    // re-entrantly finds the barrier it has to wait on.
    this._notifySubscribers();

    return loadPromise;
  }

  // The import that ends a load replaces the repository contents and resets
  // the head, so a message added while it is in flight would be left on a
  // discarded branch. Awaiting the load promise keeps the wait bounded by the
  // adapter call, unlike polling `isLoading` for a notification that a
  // superseded runtime never sends.
  private _getHistoryLoadBarrier(
    generation: AbortSignal,
  ): Promise<void> | undefined {
    if (!this._isLoading || !this._loadPromise) return undefined;
    const loadPromise = this._loadPromise;
    return new Promise<void>((resolve) => {
      const finish = () => {
        generation.removeEventListener("abort", finish);
        resolve();
      };
      if (generation.aborted) {
        finish();
        return;
      }
      generation.addEventListener("abort", finish, { once: true });
      void loadPromise.then(finish, finish);
    });
  }

  public async append(message: AppendMessage): Promise<void> {
    message = {
      ...message,
      parentId: this._resolveAppendParent(message.parentId),
    };
    if (this.voice) return this._appendToVoiceSession(message);
    if (this._isVoiceMessage(message.sourceId))
      throw new Error("Voice transcript messages cannot be edited");
    const isTail = message.parentId === (this.messages.at(-1)?.id ?? null);
    const willRun = message.startRun ?? message.role === "user";
    if (this._queue && willRun && isTail) {
      if (message.steer ?? this._queueRunInFlight !== null)
        this._queue.adapter.steer(message);
      else this._queue.adapter.enqueue(message);
      return;
    }
    if (
      this._queue &&
      !isTail &&
      (this._options.unstable_queueClearOnRewind ?? true)
    )
      this._queue.clear();
    return this._runAppend(message);
  }

  protected override _commitVoiceMessage(
    message: ThreadMessage,
  ): void | Promise<void> {
    const generation = captureThreadRuntimeGeneration(this);
    const commit = (notify: boolean) => {
      if (generation.aborted) {
        this._dropVoiceMessage(message.id, notify);
        return;
      }
      const parentId = this.repository.headId;
      this.repository.addOrUpdateMessage(parentId, message);
      const settledWrite = this._cancelPause(parentId);
      this.repository.resetHead(message.id);
      const history = this._options.adapters.history;
      const historyWrite = history
        ? this._chainHistoryWrite(message.id, () =>
            this._writeHistory("append", [message.id], () =>
              history.append({ parentId, message }),
            ),
          )
        : undefined;
      void historyWrite?.catch(() => {});
      // The write lands whether or not the session still carries the message,
      // so the notification cannot ride on removing it: hanging up mid load
      // clears the side list before the barrier resolves.
      this._dropVoiceMessage(message.id, false);
      if (notify) this._notifySubscribers();
      return settledWrite
        ? Promise.all([settledWrite, historyWrite]).then(() => {})
        : historyWrite;
    };
    const barrier = this._getVoiceCommitBarrier();
    return barrier ? barrier.then(() => commit(true)) : commit(false);
  }

  protected override _onVoiceConnected(): void {
    this._queue?.hold();
  }

  protected override _onVoiceDisconnected(): void {
    this._queue?.release();
  }

  public getQueueItems(): readonly QueueItemState[] {
    // Reads can arrive during base-thread construction, before the queue field
    // is assigned, so guard against the unset field.
    return this._queue?.adapter.items ?? EMPTY_QUEUE_ITEMS;
  }

  public getSteerQueueItems(): readonly QueueItemState[] {
    return this._queue?.adapter.steerItems ?? EMPTY_QUEUE_ITEMS;
  }

  public moveQueueItem(queueItemId: string, placement: QueuePlacement): void {
    this._queue?.adapter.move(queueItemId, placement);
  }

  public removeQueueItem(queueItemId: string): void {
    this._queue?.adapter.remove(queueItemId);
  }

  private _rollbackAppend(message: ThreadMessage) {
    try {
      if (this.repository.getMessage(message.id).message !== message) return;
      this.repository.deleteMessage(message.id);
    } catch {
      return;
    }
    this._notifySubscribers();
  }

  private _pendingAppends = 0;

  protected override _isRunActive(): boolean {
    return this._pendingAppends > 0 || super._isRunActive();
  }

  // appends that have not reached their run yet
  private _appendsBeforeRun = 0;

  private _isQueueBusy(): boolean {
    return this._appendsBeforeRun > 0 || this._activeRun !== null;
  }

  private _syncQueue() {
    const queue = this._queue;
    if (!queue) return;
    const busy = this._isQueueBusy();
    if (busy && !this._queueBusy) {
      this._queueBusy = true;
      queue.notifyBusy();
    } else if (!busy && this._queueBusy) {
      // deferred so the next send starts after this run's teardown, and a
      // run started in the same tick keeps the queue busy
      queueMicrotask(() => {
        if (this._queue !== queue || !this._queueBusy) return;
        if (this._isQueueBusy()) return;
        this._queueBusy = false;
        this._queueCancelReserved = false;
        queue.notifyIdle();
      });
    }
  }

  private async _runAppend(rawMessage: AppendMessage): Promise<void> {
    const scopeGeneration = this._loadGeneration;
    this._pendingAppends += 1;
    this._appendsBeforeRun += 1;
    let beforeRun = true;
    const reachRun = () => {
      if (!beforeRun) return;
      beforeRun = false;
      if (scopeGeneration === this._loadGeneration) this._appendsBeforeRun -= 1;
    };
    this._syncQueue();
    try {
      await this._runAppendInner(rawMessage, reachRun);
    } finally {
      this._pendingAppends -= 1;
      reachRun();
      this._syncQueue();
    }
  }

  private async _runAppendInner(
    rawMessage: AppendMessage,
    reachRun: () => void,
  ): Promise<void> {
    // Stamped here rather than in `append` so a queued message is gated after
    // the flush re-pointed its parentId at the current tail.
    const generation = captureThreadRuntimeGeneration(this);

    const loadBarrier = this._getHistoryLoadBarrier(generation);
    if (loadBarrier) {
      const wasAtTail =
        rawMessage.parentId === (this.messages.at(-1)?.id ?? null);
      await loadBarrier;
      if (generation.aborted) return;
      // A message aimed at the tail follows the tail the load established; one
      // aimed at a specific parent keeps it, the way an edit does.
      if (wasAtTail) {
        rawMessage = {
          ...rawMessage,
          parentId: this._resolveAppendParent(this.messages.at(-1)?.id ?? null),
        };
      }
    }

    const message = this.enrichAppendMetadata(rawMessage);
    this.ensureInitialized();

    const newMessage = fromThreadMessageLike(message, generateId(), {
      type: "complete",
      reason: "unknown",
    });
    this.repository.addOrUpdateMessage(message.parentId, newMessage);
    const pending = { message: newMessage, retired: false };
    this._appendsAwaitingInit.add(pending);
    this._notifySubscribers();
    // reset(), import() and a history load retire the append unless they put
    // its message back where it was. An in-place edit such as deleting the
    // parent keeps the message on screen under its new parent, so the append
    // follows it there.
    const liveParentId = () =>
      pending.retired ? undefined : this._parentIdOf(newMessage);

    // Initialization only gates the history write and the run; the message
    // is already on screen. A failed barrier rolls the optimistic message
    // back and rejects as an unsent message so the composer restores the
    // draft; a thread invalidated mid-wait rolls back silently.
    try {
      try {
        const initPromise = this._getInitializePromise?.();
        if (initPromise) {
          await initPromise;
        }
      } finally {
        this._appendsAwaitingInit.delete(pending);
      }
    } catch (error) {
      const parentId = liveParentId();
      if (parentId === undefined) return;
      this._rollbackAppend(newMessage);
      if (generation.aborted) return;
      if (parentId !== null) this._resumeIfReady(parentId);
      const notSent = new MessageNotSentError();
      notSent.cause = error;
      throw notSent;
    }
    if (generation.aborted) {
      this._rollbackAppend(newMessage);
      return;
    }
    const parentId = liveParentId();
    if (parentId === undefined) return;
    const settledWrite = this._cancelPause(parentId);
    const history = this._options.adapters.history;
    const messageWrite = history
      ? this._chainHistoryWrite(newMessage.id, () =>
          this._writeHistory("append", [newMessage.id], () =>
            history.append({
              parentId,
              message: newMessage,
              ...(message.runConfig !== undefined && {
                runConfig: message.runConfig,
              }),
            }),
          ),
        )
      : undefined;
    const historyWrite = settledWrite
      ? Promise.all([settledWrite, messageWrite]).then(() => {})
      : messageWrite;
    void historyWrite?.catch(() => {});

    const startRun = message.startRun ?? message.role === "user";
    if (startRun) {
      // startRun reaches _runLoop synchronously, which marks the run active
      // before the queue can see this append leave
      reachRun();
      const [runResult, historyResult] = await Promise.allSettled([
        this.startRun({
          parentId: newMessage.id,
          sourceId: message.sourceId,
          runConfig: message.runConfig ?? {},
        }),
        historyWrite,
      ]);
      if (runResult.status === "rejected") throw runResult.reason;
      if (historyResult.status === "rejected") throw historyResult.reason;
    } else {
      this.repository.switchToBranch(newMessage.id);
      this._notifySubscribers();
      await historyWrite;
    }
  }

  public async deleteMessage(messageId: string): Promise<void> {
    const generation = this._loadGeneration;
    const adapter = this._options.adapters.history;
    if (!adapter?.delete)
      throw new Error("Runtime does not support deleting messages.");

    const messages = this.repository.getMessages();
    const messageIndex = messages.findIndex((m) => m.id === messageId);
    if (messageIndex === -1) throw new Error("Message not found.");

    if (this._unwrittenSeedMessages.delete(messageId)) {
      this._deletedMessages.set(messageId, { suppressed: null });
      this.repository.deleteMessage(messageId);
      this._notifySubscribers();
      return;
    }

    const inFlight = this._deletedMessages.get(messageId);
    if (inFlight?.suppressed && inFlight.deletion) return inFlight.deletion;
    const deleteAdapter = adapter.delete.bind(adapter);
    const deleteHistory = (items: ExportedMessageRepositoryItem[]) =>
      this._writeHistory(
        "delete",
        items.map((item) => item.message.id),
        () => deleteAdapter(items),
      );

    const message = messages[messageIndex]!;
    const parentId = messages[messageIndex - 1]?.id ?? null;
    const items = [{ parentId, message }];

    const pending = this._historyWrites.get(messageId);
    const tombstone: {
      deletion?: Promise<void>;
      suppressed: (() => Promise<void>)[] | null;
    } = { suppressed: [] };
    this._deletedMessages.set(messageId, tombstone);
    tombstone.deletion = (async () => {
      try {
        await deleteHistory(items);
      } catch (error) {
        const suppressed = tombstone.suppressed ?? [];
        tombstone.suppressed = null;
        if (this._deletedMessages.get(messageId) === tombstone) {
          this._deletedMessages.delete(messageId);
          for (const write of suppressed) {
            void this._chainHistoryWrite(messageId, write).catch(() => {});
          }
        }
        throw error;
      }
      tombstone.suppressed = null;
      if (generation !== this._loadGeneration) return;
      void pending
        ?.then(() =>
          this._deletedMessages.get(messageId) === tombstone
            ? deleteHistory(items)
            : undefined,
        )
        .catch(() => {});

      this.repository.deleteMessage(messageId);
      this._notifySubscribers();
    })();
    return tombstone.deletion;
  }

  public resumeRun({ stream, ...startConfig }: ResumeRunConfig): Promise<void> {
    if (!stream)
      throw new Error("You must pass a stream parameter to resume runs.");
    return this.startRun(startConfig, stream);
  }

  public exportExternalState(): any {
    throw new Error("Runtime does not support exporting external states.");
  }

  public override import(data: ExportedMessageRepository) {
    const imported = withLocalPauseReasons(data);
    assertImportable(imported);
    this._roundtripsInFlight.clear();
    this._followedDuringRun.clear();
    this._unwrittenMessages.clear();
    this._unwrittenSeedMessages.clear();
    this._deletedMessages.clear();
    this._replaceRepository(() => super.import(imported));
  }

  private _parentIdOf(message: ThreadMessage): string | null | undefined {
    try {
      const entry = this.repository.getMessage(message.id);
      return entry.message === message ? entry.parentId : undefined;
    } catch {
      return undefined;
    }
  }

  // A replacement owns where each pending append's message sits: one it does
  // not put back where it was is retired, whatever in-place edits follow.
  private _replaceRepository(replace: () => void) {
    const parents = new Map(
      [...this._appendsAwaitingInit].map((pending) => [
        pending,
        this._parentIdOf(pending.message),
      ]),
    );
    replace();
    for (const [pending, parentId] of parents) {
      if (this._parentIdOf(pending.message) !== parentId)
        pending.retired = true;
    }
  }

  public importExternalState(): void {
    throw new Error("Runtime does not support importing external states.");
  }

  /** @deprecated Experimental since 2026-08-14. Not scheduled for removal; the API may change in any release. */
  public unstable_notifySessionReset(): void {
    throw new Error("Runtime does not support resetting sessions.");
  }

  public async startRun(
    { parentId, sourceId, runConfig }: StartRunConfig,
    runCallback?: ChatModelAdapter["run"],
  ): Promise<void> {
    if (this.voice)
      throw new Error("Cannot start a run while a voice session is connected");
    if (this._isVoiceMessage(sourceId))
      throw new Error("Voice transcript messages cannot be reloaded");

    const settledWrite = this._cancelPause(parentId);

    // add assistant message
    const id = generateId();
    const message: ThreadAssistantMessage = {
      id,
      role: "assistant",
      status: { type: "running" },
      content: [],
      metadata: {
        unstable_state: this.state,
        unstable_annotations: [],
        unstable_data: [],
        steps: [],
        custom: {},
      },
      createdAt: new Date(),
    };
    this._unwrittenMessages.add(id);

    const run = this._runLoop(parentId, message, runConfig, runCallback);
    if (!settledWrite) return run;
    const [runResult, settledResult] = await Promise.allSettled([
      run,
      settledWrite,
    ]);
    if (runResult.status === "rejected") throw runResult.reason;
    if (settledResult.status === "rejected") throw settledResult.reason;
  }

  private async _runLoop(
    parentId: string | null,
    message: ThreadAssistantMessage,
    runConfig: RunConfig | undefined,
    runCallback?: ChatModelAdapter["run"],
  ): Promise<void> {
    const scopeGeneration = this._loadGeneration;
    const generation = captureThreadRuntimeGeneration(this);
    // A seeded thread initializes on its first run. Runs that start before the
    // thread list settles wait for it, and run without a remote id if it fails.
    if (this.ensureInitialized()) {
      const pending = this._getInitializePromise?.();
      if (pending) {
        this._pendingInitialization = pending;
        const settle = () => {
          if (this._pendingInitialization === pending)
            this._pendingInitialization = undefined;
        };
        pending.then(settle, settle);
      }
    }
    const initialization = this._pendingInitialization;
    if (initialization) {
      const resumed = this.getMessageById(message.id) !== undefined;
      await initialization.catch(() => {});
      if (
        generation.aborted ||
        scopeGeneration !== this._loadGeneration ||
        (resumed && !this.getMessageById(message.id))
      )
        return;
    }
    // A history load can replace the seeded messages a run continues, so the
    // run waits for it the way a send does and drops out if it imported.
    const loadBarrier = this._getHistoryLoadBarrier(generation);
    if (loadBarrier) {
      const imports = this._loadImports;
      await loadBarrier;
      if (
        generation.aborted ||
        scopeGeneration !== this._loadGeneration ||
        this._loadImports !== imports
      )
        return;
    }
    if (this.voice)
      throw new Error("Cannot start a run while a voice session is connected");
    this._runStarted = true;
    this._notifyEventSubscribers("runStart", {});

    const run = {
      resumedFromPause: message.status.type === "requires-action",
      isRunning: true,
    };
    this._activeRun = run;

    let active = false;
    try {
      // A run start re-arms a queue a Stop paused. The Stop's reserved
      // settle would otherwise be absorbed by notifyBusy and leave the queue
      // busy, so it is spent here and the queue stays busy for this run.
      if (this._queueCancelReserved && this._queue) {
        this._queueCancelReserved = false;
        this._queue.notifyBusy();
        this._queue.notifyIdle();
      }
      this._syncQueue();
      this._suggestions = [];
      this._suggestionsController?.abort();
      this._suggestionsController = null;
      this._notifySubscribers();

      do {
        message = await this.performRoundtrip(
          parentId,
          message,
          runConfig,
          run,
          runCallback,
        );
        runCallback = undefined;
        if (this._activeRun !== run) break;
        let replacement = this._messageReplacements.get(message);
        while (replacement) {
          message = replacement.message;
          replacement = this._messageReplacements.get(message);
        }
        if (this.getMessageById(message.id)?.message !== message) break;
      } while (
        shouldContinue(message, this._options.unstable_humanToolNames) &&
        !this.repository.hasChildren(message.id)
      );
    } finally {
      const previousIsRunning = this.isRunning;
      run.isRunning = false;
      if (scopeGeneration === this._loadGeneration)
        this._notifyEventSubscribers("runEnd", {});
      active =
        scopeGeneration === this._loadGeneration && this._activeRun === run;
      if (active) this._activeRun = null;
      if (scopeGeneration === this._loadGeneration) this._syncQueue();
      if (previousIsRunning !== this.isRunning) this._notifySubscribers();
    }

    if (
      active &&
      !generation.aborted &&
      message.status?.type !== "requires-action"
    ) {
      this._generateSuggestions();
    }
  }

  private _generateSuggestions() {
    const adapter = this.adapters.suggestion;
    const last = this.messages.at(-1);
    if (
      !adapter ||
      this._activeRun ||
      last?.role !== "assistant" ||
      (last.status.type !== "complete" && last.status.type !== "incomplete")
    )
      return;

    this._suggestionsController?.abort();
    const controller = new AbortController();
    this._suggestionsController = controller;
    const { signal } = controller;
    void (async () => {
      try {
        const promiseOrGenerator = adapter.generate({
          messages: this.messages,
          signal,
        });
        await consumeSuggestionResult(promiseOrGenerator, {
          signal,
          onUpdate: (suggestions) => {
            if (this._suggestionsController !== controller) return;
            this._suggestions = suggestions;
            this._notifySubscribers();
          },
        });
      } catch {}
    })();
  }

  private async performRoundtrip(
    parentId: string | null,
    message: ThreadAssistantMessage,
    runConfig: RunConfig | undefined,
    run: { resumedFromPause: boolean; isRunning: boolean },
    runCallback?: ChatModelAdapter["run"],
  ) {
    const scopeGeneration = this._loadGeneration;
    const messages = parentId ? this.repository.getMessages(parentId) : [];
    // A message here that is running or whose roundtrip is still in flight
    // belongs to the run this roundtrip aborts.
    const modelMessages = messages.map((m) =>
      withoutToolInteractions(
        m.role === "assistant" &&
          (m.status.type === "running" || this._roundtripsInFlight.has(m.id))
          ? withCancelledPause(m)
          : m,
      ),
    );

    // abort existing run
    this.abortController?.abort();
    const abortController = new AbortController();
    this.abortController = abortController;

    const initialContent = message.content;
    const initialAnnotations = message.metadata?.unstable_annotations;
    const initialData = message.metadata?.unstable_data;
    const initialSteps = message.metadata?.steps;
    const initialCustom = message.metadata?.custom;
    const externalToolCallIds = new Set<string>();
    let hasStoredMessage = true;
    try {
      this.repository.getMessage(message.id);
    } catch {
      hasStoredMessage = false;
    }
    const syncOwnedMessage = () => {
      if (scopeGeneration !== this._loadGeneration) return false;
      if (!hasStoredMessage) return this._activeRun === run;
      try {
        let ownedMessage = message;
        let replacement = this._messageReplacements.get(ownedMessage);
        while (replacement) {
          if (replacement.toolCallId !== undefined) {
            externalToolCallIds.add(replacement.toolCallId);
          }
          ownedMessage = replacement.message;
          replacement = this._messageReplacements.get(ownedMessage);
        }
        if (this.repository.getMessage(message.id).message !== ownedMessage)
          return false;
        message = ownedMessage;
        return true;
      } catch {
        return false;
      }
    };
    const withExternalResults = (parts: ThreadAssistantMessage["content"]) => {
      const interactions = new Map<
        string,
        ToolCallMessagePart["unstable_interactions"]
      >();
      for (const part of message.content) {
        if (
          part.type === "tool-call" &&
          part.unstable_interactions !== undefined
        ) {
          interactions.set(part.toolCallId, part.unstable_interactions);
        }
      }
      const withInteractions = parts.map((part) => {
        if (
          part.type !== "tool-call" ||
          part.unstable_interactions !== undefined
        ) {
          return part;
        }
        const unstable_interactions = interactions.get(part.toolCallId);
        return unstable_interactions === undefined
          ? part
          : { ...part, unstable_interactions };
      });

      if (externalToolCallIds.size === 0) return withInteractions;
      const previousToolCalls = new Map<string, ToolCallMessagePart[]>();
      for (const part of message.content) {
        if (
          part.type !== "tool-call" ||
          !externalToolCallIds.has(part.toolCallId)
        )
          continue;
        const occurrences = previousToolCalls.get(part.toolCallId) ?? [];
        occurrences.push(part);
        previousToolCalls.set(part.toolCallId, occurrences);
      }
      const incomingOccurrences = new Map<string, number>();
      return withInteractions.map((part) => {
        if (part.type !== "tool-call") return part;
        const occurrence = incomingOccurrences.get(part.toolCallId) ?? 0;
        incomingOccurrences.set(part.toolCallId, occurrence + 1);
        if (hasFinalResult(part)) return part;
        const completed = previousToolCalls.get(part.toolCallId)?.[occurrence];
        if (!completed || !hasFinalResult(completed)) return part;
        // A stored result is the answer to one particular call: the name and
        // arguments it had when the answer was given. If either has changed
        // since, the call stays open. Equal JSON written differently is kept.
        if (
          completed.toolName !== part.toolName ||
          !isJSONValueEqual(completed.args, part.args) ||
          (completed.argsText !== part.argsText &&
            !isEquivalentCompleteArgsText(completed.argsText, part.argsText))
        )
          return part;
        const {
          isPreliminary: _,
          artifact: _artifact,
          modelContent: _modelContent,
          ...settledPart
        } = part;
        return {
          ...settledPart,
          result: completed.result,
          isError: completed.isError,
          ...(completed.artifact !== undefined && {
            artifact: completed.artifact,
          }),
          ...(completed.modelContent !== undefined && {
            modelContent: completed.modelContent,
          }),
        };
      });
    };
    const updateMessage = (m: Partial<ChatModelRunResult>) => {
      if (!syncOwnedMessage()) return;
      const newSteps = m.metadata?.steps;
      const steps = newSteps
        ? [...(initialSteps ?? []), ...newSteps]
        : undefined;

      const newAnnotations = m.metadata?.unstable_annotations;
      const newData = m.metadata?.unstable_data;
      const annotations = newAnnotations
        ? [...(initialAnnotations ?? []), ...newAnnotations]
        : undefined;
      const data = newData ? [...(initialData ?? []), ...newData] : undefined;

      const content = m.content
        ? withExternalResults(withContinuation(initialContent, m.content))
        : undefined;

      message = {
        ...message,
        ...(content ? { content } : undefined),
        status: m.status ?? message.status,
        ...(m.metadata
          ? {
              metadata: {
                ...message.metadata,
                ...(m.metadata.unstable_state !== undefined
                  ? { unstable_state: m.metadata.unstable_state }
                  : undefined),
                ...(annotations
                  ? { unstable_annotations: annotations }
                  : undefined),
                ...(data ? { unstable_data: data } : undefined),
                ...(steps ? { steps } : undefined),
                ...(m.metadata?.timing
                  ? { timing: m.metadata.timing }
                  : undefined),
                ...(m.metadata?.custom
                  ? {
                      custom: {
                        ...(initialCustom ?? {}),
                        ...m.metadata.custom,
                      },
                    }
                  : undefined),
              },
            }
          : undefined),
      };
      this.repository.addOrUpdateMessage(parentId, message);
      hasStoredMessage = true;
      this._notifySubscribers();
    };

    const maxSteps = this._options.maxSteps ?? 2;

    this._roundtripsInFlight.set(message.id, {
      controller: abortController,
      resumedFromPause: run.resumedFromPause,
    });
    try {
      const steps = message.metadata?.steps?.length ?? 0;
      if (steps >= maxSteps) {
        updateMessage({
          status: {
            type: "incomplete",
            reason: "tool-calls",
          },
        });
        return message;
      }

      const isNewMessage = !hasStoredMessage;
      updateMessage({
        status: {
          type: "running",
        },
      });

      // Switch to the new message branch right after adding it for the first time
      if (isNewMessage) {
        this.repository.switchToBranch(message.id);
        this._notifySubscribers();
      }

      this._lastRunConfig = runConfig ?? {};
      // unstable_composerMetadata is composer-only (stamped onto the outgoing
      // message); never expose it to the chat-model adapter's run context.
      const { unstable_composerMetadata: _, ...context } =
        this.getModelContext();

      runCallback =
        runCallback ??
        this.adapters.chatModel.run.bind(this.adapters.chatModel);

      const abortSignal = abortController.signal;
      const shouldCancelMessage = () =>
        abortSignal.aborted &&
        (message.status.type === "running" ||
          (message.status.type === "requires-action" &&
            (this._activeRun !== run ||
              shouldContinue(message, this._options.unstable_humanToolNames))));
      const threadId = this._getThreadId?.();
      const promiseOrGenerator = runCallback({
        messages: modelMessages,
        runConfig: this._lastRunConfig,
        abortSignal,
        context,
        unstable_assistantMessageId: message.id,
        unstable_threadId: threadId,
        unstable_parentId: parentId,
        unstable_getMessage() {
          syncOwnedMessage();
          return withoutToolInteractions(message);
        },
      });

      // handle async iterator for streaming results
      if (Symbol.asyncIterator in promiseOrGenerator) {
        for await (const r of promiseOrGenerator) {
          if (abortSignal.aborted) {
            if (shouldCancelMessage()) {
              updateMessage({
                status: { type: "incomplete", reason: "cancelled" },
              });
            }
            break;
          }

          updateMessage(r);
        }
      } else {
        const result = await promiseOrGenerator;
        if (
          !abortSignal.aborted ||
          (abortSignal.reason instanceof AbortError &&
            abortSignal.reason.detach)
        ) {
          updateMessage(result);
        }
      }

      if (shouldCancelMessage()) {
        updateMessage({
          status: { type: "incomplete", reason: "cancelled" },
        });
      } else if (message.status.type === "running") {
        updateMessage({
          status: { type: "complete", reason: "unknown" },
        });
      }
    } catch (e) {
      if (e instanceof AbortError) {
        updateMessage({
          status: { type: "incomplete", reason: "cancelled" },
        });
      } else if (e instanceof Error && e.name === "AbortError") {
        updateMessage({
          status: { type: "incomplete", reason: "cancelled" },
        });
      } else {
        updateMessage({
          status: {
            type: "incomplete",
            reason: "error",
            error: toAssistantError(e),
          },
        });

        throw e;
      }
    } finally {
      const previousIsRunning = this.isRunning;
      if (this.abortController === abortController) {
        this.abortController = null;
      }
      // A roundtrip replaced by a resume of the same message leaves it, and any
      // follow-up recorded meanwhile, to the roundtrip that replaced it.
      const holdsMessage =
        this._roundtripsInFlight.get(message.id)?.controller ===
        abortController;
      if (holdsMessage) this._roundtripsInFlight.delete(message.id);

      const history = this._options.adapters.history;
      const ownsCurrentMessage = syncOwnedMessage();
      let settled = false;
      let written: Promise<void> | undefined;
      const followedDuringRun =
        holdsMessage && this._followedDuringRun.delete(message.id);
      if (followedDuringRun) {
        const stored = this.getMessageById(message.id);
        if (stored?.message.role === "assistant") {
          const cancelled = withCancelledPause(stored.message);
          if (cancelled !== stored.message) {
            this.repository.addOrUpdateMessage(stored.parentId, cancelled);
            settled = true;
            if (ownsCurrentMessage) message = cancelled;
            else written = this._persistSettled(stored.parentId, cancelled);
          }
        }
      }
      if (holdsMessage && !ownsCurrentMessage && !written) {
        const stored = this.getMessageById(message.id);
        if (
          stored?.message.role === "assistant" &&
          (stored.message.status.type === "complete" ||
            stored.message.status.type === "incomplete") &&
          this._unwrittenMessages.has(message.id)
        ) {
          written = this._persistSettled(stored.parentId, stored.message);
        }
      }
      const isTerminal =
        message.status.type === "complete" ||
        message.status.type === "incomplete";
      const isPausing =
        message.status.type === "requires-action" &&
        !shouldContinue(message, this._options.unstable_humanToolNames);

      // Pauses are written only for adapters that can rewrite the entry later;
      // an append-only adapter would strand a half-finished run in history.
      if (
        ownsCurrentMessage &&
        (isTerminal || (isPausing && history?.update))
      ) {
        if (
          isTerminal &&
          run.resumedFromPause &&
          !followedDuringRun &&
          !this._unwrittenMessages.has(message.id) &&
          history &&
          !history.update
        ) {
          const item = { parentId, message, runConfig: this._lastRunConfig };
          written = this._chainHistoryWrite(message.id, () =>
            this._writeHistory("append", [message.id], () =>
              history.append(item),
            ),
          );
        } else {
          written = this._persistSettled(parentId, message);
        }
      }
      run.isRunning =
        shouldContinue(message, this._options.unstable_humanToolNames) &&
        !this.repository.hasChildren(message.id);
      // Notified after the write is queued, so a change a subscriber makes in
      // response is written after it.
      if (settled || previousIsRunning !== this.isRunning)
        this._notifySubscribers();
      if (written) await written;
    }
    return message;
  }

  public detach() {
    invalidateThreadRuntime(this);
    // drop the queue so pending items cannot dispatch on a detached thread
    this._queue = null;
    const error = new AbortError(true);
    this.abortController?.abort(error);
    this.abortController = null;
    this._suggestionsController?.abort();
    this._suggestionsController = null;
  }

  public cancelRun() {
    if (this._queue) {
      if (this._options.unstable_queueClearOnCancel ?? true) {
        this._queue.clear();
      } else {
        this._queue.notifyCancelled();
        if (this._queueBusy) this._queueCancelReserved = true;
      }
    }
    const error = new AbortError(false);
    this.abortController?.abort(error);
    this.abortController = null;
    this._suggestionsController?.abort();
    this._suggestionsController = null;
  }

  protected override _onMessageMetadataChanged(
    previousMessage: ThreadAssistantMessage,
    message: ThreadAssistantMessage,
  ): void {
    this._messageReplacements.set(previousMessage, { message });
    this._persistMessageUpdate(message.id);
  }

  public addToolResult({
    messageId,
    toolCallId,
    result,
    isError,
    artifact,
    modelContent,
  }: AddToolResultOptions) {
    if (this.voice)
      throw new Error(
        "Cannot add a tool result while a voice session is connected",
      );
    const messageData = this.repository.getMessage(messageId);
    const { parentId } = messageData;
    let { message } = messageData;

    if (message.role !== "assistant")
      throw new Error("Tried to add tool result to non-assistant message");

    // A later roundtrip can reuse a settled call's id, so the result goes to
    // the open call with that id, or to the last one when all are settled.
    let targetIndex = -1;
    let added = false;
    for (const [index, c] of message.content.entries()) {
      if (c.type !== "tool-call" || c.toolCallId !== toolCallId) continue;
      targetIndex = index;
      if (!hasFinalResult(c)) {
        added = true;
        break;
      }
    }
    const found = targetIndex !== -1;
    const newContent = message.content.map((c, index) => {
      if (index !== targetIndex || c.type !== "tool-call") return c;
      const { isPreliminary: _isPreliminary, ...part } = c;
      // artifact and modelContent are optional; only override when supplied so
      // a later result that omits them does not clobber a stored value.
      return {
        ...part,
        result,
        isError,
        ...(artifact !== undefined && { artifact }),
        ...(modelContent !== undefined && { modelContent }),
      };
    });

    if (!found)
      throw new Error("Tried to add tool result to non-existing tool call");

    const previousMessage = message;
    message = {
      ...message,
      content: newContent,
    };
    if (previousMessage.status.type === "running") {
      this._messageReplacements.set(previousMessage, {
        message,
        toolCallId,
      });
    }
    this.repository.addOrUpdateMessage(parentId, message);
    this._notifySubscribers();
    if (!added) return;

    // a result may arrive mid-run or on a non-head message; the resume
    // intentionally aborts any in-flight run, unlike respondToToolApproval
    if (!this._resumeIfReady(messageId)) this._persistMessageUpdate(messageId);
  }

  public resumeToolCall(_options: ResumeToolCallOptions) {
    throw new Error(
      "Local runtime does not support resuming tool calls. For human-in-the-loop tools, list the tool in unstable_humanToolNames and complete the call with addToolResult.",
    );
  }

  /** @deprecated Experimental since 2026-09-23. Not scheduled for removal; the API may change in any release. */
  public async unstable_recordToolInteraction({
    messageId,
    toolCallId,
    interaction,
  }: Unstable_RecordToolInteractionOptions): Promise<void> {
    let messageData: { parentId: string | null; message: ThreadMessage };
    try {
      messageData = this.repository.getMessage(messageId);
    } catch {
      throw new Error(
        "Tried to record a tool interaction on a non-existing message",
      );
    }
    const { parentId, message: previousMessage } = messageData;
    if (previousMessage.role !== "assistant") {
      throw new Error(
        "Tried to record a tool interaction on a non-assistant message",
      );
    }
    const toolCallIndex = previousMessage.content.findIndex(
      (part) => part.type === "tool-call" && part.toolCallId === toolCallId,
    );
    if (toolCallIndex === -1) {
      throw new Error(
        "Tried to record a tool interaction on a non-existing tool call",
      );
    }
    const target = previousMessage.content[toolCallIndex]!;
    if (target.type !== "tool-call") {
      throw new Error(
        "Tried to record a tool interaction on a non-existing tool call",
      );
    }
    const message: ThreadAssistantMessage = {
      ...previousMessage,
      content: previousMessage.content.map((part, index) =>
        index === toolCallIndex
          ? {
              ...part,
              unstable_interactions: appendToolInteraction(
                target.unstable_interactions,
                interaction,
              ),
            }
          : part,
      ),
    };
    if (previousMessage.status.type === "running") {
      this._messageReplacements.set(previousMessage, { message });
    }
    this.repository.addOrUpdateMessage(parentId, message);
    this._notifySubscribers();
    this._persistMessageUpdate(message.id);
  }

  public respondToToolApproval({
    approvalId,
    approved,
    optionId,
    text,
    answers,
    reason,
  }: RespondToToolApprovalOptions): Promise<void> {
    if (this.voice)
      throw new Error(
        "Cannot respond to a tool approval while a voice session is connected",
      );
    let message = this.repository
      .getMessages()
      .findLast(
        (m): m is ThreadAssistantMessage =>
          m.role === "assistant" &&
          m.content.some(
            (c) => c.type === "tool-call" && c.approval?.id === approvalId,
          ),
      );

    if (!message)
      throw new Error("Tried to respond to a non-existing tool approval");

    if (this.abortController !== null)
      throw new Error(
        "Tried to respond to a tool approval while a run is in progress",
      );

    if (message.status?.type !== "requires-action")
      throw new Error(
        "Tried to respond to a tool approval on a message whose status is not requires-action",
      );

    if (this.repository.hasChildren(message.id))
      throw new Error(
        "Tried to respond to a tool approval on a message that later messages follow",
      );
    if (this._followedDuringRun.has(message.id))
      throw new Error(
        "Tried to respond to a tool approval that was cancelled or expired",
      );

    const target = message.content.find(
      (c) => c.type === "tool-call" && c.approval?.id === approvalId,
    );
    if (target?.type !== "tool-call" || !target.approval)
      throw new Error("Tried to respond to a non-existing tool approval");
    if (target.approval.resolution !== undefined)
      throw new Error(
        "Tried to respond to a tool approval that was cancelled or expired",
      );
    if (target.approval.approved !== undefined)
      throw new Error("Tried to respond to an already decided tool approval");

    const targetApproval = target.approval;
    const newContent = message.content.map((c) => {
      if (c !== target) return c;
      const approval = {
        ...targetApproval,
        approved,
        ...(optionId != null && { optionId }),
        ...(text != null && { text }),
        ...(answers != null && { answers }),
        ...(reason != null && { reason }),
      };
      if (approved) return { ...c, approval };
      return {
        ...c,
        approval,
        result: { error: reason || "Tool approval denied" },
        isError: true,
      };
    });

    message = { ...message, content: newContent };
    const { parentId } = this.repository.getMessage(message.id);
    this.repository.addOrUpdateMessage(parentId, message);
    this._notifySubscribers();
    this._notifyToolApprovalAnswered(
      message.id,
      target.toolCallId,
      target.toolName,
      approved,
    );

    const stored = this.getMessageById(message.id);
    if (
      this.repository.headId === message.id &&
      stored?.message.role === "assistant" &&
      shouldContinue(stored.message, this._options.unstable_humanToolNames)
    ) {
      this._runLoop(stored.parentId, stored.message, this._lastRunConfig).catch(
        () => {},
      );
    } else {
      this._persistMessageUpdate(message.id);
    }

    return Promise.resolve();
  }
}
