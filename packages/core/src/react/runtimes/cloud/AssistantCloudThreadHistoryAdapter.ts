import { type RefObject, useEffect, useRef, useState } from "react";
import type {
  GenericThreadHistoryAdapter,
  ThreadHistoryAdapter,
  MessageFormatAdapter,
} from "../../../adapters/thread-history";
import type { ExportedMessageRepositoryItem } from "../../../runtime/utils/message-repository";
import type { ThreadMessage } from "../../../types";
import {
  type AssistantCloud,
  type AssistantCloudEvent,
  type CloudMessagePersistence,
  type CloudRunState,
  type RunMessageTelemetry,
  CloudRunReporter,
} from "assistant-cloud";
import { auiV0DecodeSafely, auiV0Encode } from "./auiV0";
import { useAssistantCloudEngagementEvents } from "./engagementEvents";
import { useCloudRunLeases } from "./runLeases";
import {
  type RunMessageInfo,
  type StepTimestamp,
  extractRunTelemetry,
  extractRunMessageInfo,
  extractTelemetry,
  mergeStepTimestamps,
  withPersistenceFailure,
} from "./runTelemetry";
import { type AssistantClient, useAui } from "@assistant-ui/store";
import {
  type KeyedThreadListItem as CloudThreadListItem,
  tryGetKeyedThreadListItem,
} from "../keyedThreadListItem";
import type { FeedbackAdapter } from "../../../adapters/feedback";
import {
  CloudHistoryScope,
  type CloudScopeContext,
  type CloudScopeSnapshot,
  resolveExistingRemoteId,
} from "./CloudHistoryScope";
import { FormattedCloudHistory } from "./FormattedCloudHistory";
import { createCloudBranchCopy } from "./copyCloudBranch";
import {
  loadedThreadRunOf,
  rowRunStatusOf,
  runHeadRowOf,
  runPhaseOf,
} from "./cloudRunStatus";
import { cloudRunningThreadsOf } from "./cloudRunningThreads";

export const DEFAULT_CLOUD_SCOPE = Symbol("assistant-ui:cloud-default-scope");

// Kept per persistence so they share the id mapping's lifetime: ids whose stored aui/v0 entry is settled, and ids whose run a write has reported.
const runLedgers = new WeakMap<
  CloudMessagePersistence,
  {
    settled: Set<string>;
    reported: Set<string>;
  }
>();

const runLedgerOf = (persistence: CloudMessagePersistence) => {
  let ledger = runLedgers.get(persistence);
  if (!ledger) {
    ledger = {
      settled: new Set<string>(),
      reported: new Set<string>(),
    };
    runLedgers.set(persistence, ledger);
  }
  return ledger;
};

/** `unstable_serverRuns` of a Cloud thread list. */
export type CloudServerRuns =
  | boolean
  | {
      /**
       * The id the backend stores a reply under (its `external_id`), when
       * that is not the message's own id: for AG-UI, the id the run gave
       * the message. The reply then is one row whoever stores it.
       */
      replyId?: (message: ThreadMessage) => string | undefined;
    }
  | undefined;

// A run another session drives is the newest message of its branch, so it sits on the first page.
export const RUN_STATE_PAGE_SIZE = 20;

const storedStatusOf = (content: unknown) =>
  (content as { status?: { type?: unknown } } | null)?.status?.type;

/**
 * How the run tracker stores a thread's running assistant message: as an
 * `aui/v0` row, or through the format a runtime registered with `withFormat`.
 * Keys are the ids the persistence maps, which for a formatted message is the
 * id of its one format-native message.
 */
export type CloudRunWriter = {
  /** The message's persistence key, or undefined when it cannot be stored as one row. */
  keyOf(message: ThreadMessage): string | undefined;
  /** Opens the thread's run lease for a reply that is not stored yet. */
  begin(
    message: ThreadMessage,
    parent: ThreadMessage | undefined,
  ): Promise<unknown>;
  /** Whether the row can be chained under its parent yet; always, when absent. */
  canStore?(parent: ThreadMessage | undefined): boolean;
  /** Stores the message (appending it on first write), with its run phase read from its status. */
  write(
    message: ThreadMessage,
    parent: ThreadMessage | undefined,
  ): Promise<void>;
  hasOpenRun(key: string): boolean;
  rename(from: string, to: string): Promise<void>;
  /** Records how a settled message ends its run, for a runtime whose own settled write cannot say. */
  noteSettled?(message: ThreadMessage): void;
};

const isSettledMessage = (message: ThreadMessage) =>
  message.role === "assistant" &&
  (message.status.type === "complete" || message.status.type === "incomplete");

export class AssistantCloudThreadHistoryAdapter implements ThreadHistoryAdapter {
  private readonly historyScope: CloudHistoryScope;
  private readonly formatted = new FormattedCloudHistory();
  private readonly copy: ReturnType<typeof createCloudBranchCopy>;
  private runReporterContext:
    | {
        cloud: AssistantCloud;
        scope: unknown;
        reporter: CloudRunReporter;
      }
    | undefined;
  /** Set once a runtime reads or writes this thread as `aui/v0` rows. */
  public servesThreadMessages = false;
  private readonly getServerRuns: () => CloudServerRuns;

  /** Whether the backend holds this thread's run leases and stores its replies (`unstable_serverRuns`). */
  public get serverRuns(): boolean {
    return !!this.getServerRuns();
  }

  constructor(
    cloudRef: RefObject<AssistantCloud>,
    getAui: () => AssistantClient,
    scopeRef: RefObject<unknown>,
    getStaleAfter: () => number | undefined = () => undefined,
    getServerRuns: () => CloudServerRuns = () => false,
  ) {
    this.getServerRuns = getServerRuns;
    this.historyScope = new CloudHistoryScope(
      cloudRef,
      getAui,
      scopeRef,
      getStaleAfter,
    );
    this.copy = createCloudBranchCopy(this.historyScope);
  }

  /**
   * A run this session follows started or ended. On a start the thread list
   * reads the backend's run state soon. On an end the thread stops reading
   * as running at once, since the backend ends the lease before its stream.
   */
  public noteServerRun(isRunning: boolean): void {
    const running = cloudRunningThreadsOf(this.historyScope.cloud);
    if (isRunning) return running.poke();
    const item = this.historyScope.aui.threadListItem;
    const remoteId = item.source ? item.getState().remoteId : undefined;
    if (remoteId) running.settled(remoteId);
  }

  public getCloud(): AssistantCloud {
    return this.historyScope.cloud;
  }

  public getScope(): unknown {
    return this.historyScope.scope;
  }

  public ownsThread(threadId: string): boolean {
    const live = this.historyScope.aui.threadListItem;
    if (!live.source) return false;
    const { id, remoteId } = live.getState();
    return id === threadId || remoteId === threadId;
  }

  /**
   * A send is the moment the runtime creates the remote thread, so that one
   * event waits for the id; every other event reads the id that already
   * exists, because initializing a thread nobody has written to would create
   * an empty remote thread just to attribute an event. A thread the list does
   * not know resolves to nothing, which declines the event.
   */
  public async resolveEngagementEventIds(
    threadId: string,
    messageId?: string,
    options?: { awaitThread?: boolean },
  ): Promise<
    Pick<AssistantCloudEvent, "thread_id" | "message_id"> | undefined
  > {
    return this.resolveEngagementEventIdsForScope(
      this.historyScope.snapshot(),
      threadId,
      messageId,
      options,
    );
  }

  private async resolveEngagementEventIdsForScope(
    snapshot: CloudScopeSnapshot,
    threadId: string,
    messageId?: string,
    options?: { awaitThread?: boolean },
  ): Promise<
    Pick<AssistantCloudEvent, "thread_id" | "message_id"> | undefined
  > {
    this.historyScope.assertCurrent(snapshot);
    const threadListItem = this.getThreadListItem(threadId);
    if (!threadListItem) return undefined;
    const persistence = this.historyScope.getPersistence(
      threadListItem,
      snapshot,
    );

    let remoteThreadId: string | undefined;
    if (threadListItem.getState().remoteId || options?.awaitThread) {
      remoteThreadId = (await threadListItem.initialize()).remoteId;
    }
    this.historyScope.assertCurrent(snapshot);
    const remoteMessageId = messageId
      ? persistence.getResolvedRemoteId(messageId)
      : undefined;
    return {
      ...(remoteThreadId ? { thread_id: remoteThreadId } : undefined),
      ...(remoteMessageId ? { message_id: remoteMessageId } : undefined),
    };
  }

  public readonly feedback: FeedbackAdapter = {
    submit: ({ message, type, comment }) => {
      void (async () => {
        const threadListItem = tryGetKeyedThreadListItem(this.historyScope.aui);
        if (!threadListItem || !threadListItem.getState().remoteId) {
          console.warn(
            `[assistant-ui] Skipping feedback for message ${message.id}: the thread has no remote id.`,
          );
          return;
        }

        const context = this.historyScope.capture(threadListItem);
        const remoteThreadId = await resolveExistingRemoteId(threadListItem);
        this.historyScope.assertCurrent(context);
        if (!remoteThreadId) return;
        const persistence = context.persistence;
        const cloudMessageId = await persistence.getRemoteId(message.id);
        this.historyScope.assertCurrent(context);
        if (!cloudMessageId) {
          console.warn(
            `[assistant-ui] Skipping feedback for message ${message.id}: no cloud message id is mapped.`,
          );
          return;
        }

        await context.cloud.threads.messages.feedback(
          remoteThreadId,
          cloudMessageId,
          { type, ...(comment ? { comment } : undefined) },
        );
      })().catch((error: unknown) => {
        console.error(
          "[assistant-ui] Cloud feedback submission failed:",
          error,
        );
      });
    },
  };

  private getThreadListItem(threadId: string): CloudThreadListItem | undefined {
    const current = this.historyScope.aui.threadListItem;
    if (current.source) {
      const currentState = current.getState();
      if (currentState.id === threadId || currentState.remoteId === threadId) {
        return current;
      }
    }

    const listed = this.historyScope.aui.threads
      .getState()
      .threadItems.find(
        (item) => item.id === threadId || item.remoteId === threadId,
      );
    return listed
      ? this.historyScope.aui.threads.item({ id: listed.id })
      : undefined;
  }

  withFormat<TMessage, TStorageFormat extends Record<string, unknown>>(
    formatAdapter: MessageFormatAdapter<TMessage, TStorageFormat>,
  ): GenericThreadHistoryAdapter<TMessage> {
    return this.formatted.withFormat(
      this.historyScope,
      formatAdapter,
      (...args) => this._reportRunTelemetry(...args),
    );
  }

  /** Re-reads a formatted thread through the runtime that loaded it; false when none listens. */
  public reloadFormatted(isCurrent: () => boolean): Promise<boolean> {
    return this.formatted.reload(isCurrent);
  }

  async append({ parentId, message }: ExportedMessageRepositoryItem) {
    this.servesThreadMessages = true;
    const threadListItem = this.historyScope.aui.threadListItem;
    const context = this.historyScope.capture(threadListItem);
    const { remoteId } = await threadListItem.initialize();
    this.historyScope.assertCurrent(context);
    if (
      this.serverRuns &&
      message.role === "assistant" &&
      !context.persistence.isPersisted(message.id)
    ) {
      // A reply that is still running is the backend's to store.
      if (message.status?.type === "running") return;
      if (await this.storeServerRunReply(context, remoteId, parentId, message))
        return;
    }
    const run = runPhaseOf(message, context.persistence);
    await this._writeMessage(context, remoteId, message, (encoded) =>
      context.persistence.append(
        remoteId,
        message.id,
        parentId,
        "aui/v0",
        encoded,
        run,
      ),
    );
  }

  /**
   * Stores a settled reply of a run the backend also stores, under the id
   * both know it by, so Cloud keeps one row whoever writes first or last. A
   * row the backend already settled is taken as it is, and so is one it
   * still writes when this session holds no complete reply. Any other row
   * left running is truncated, its last write failed, and is written. False when
   * the reply's parent is not stored, so the caller stores it the usual way.
   */
  private async storeServerRunReply(
    context: CloudScopeContext,
    remoteThreadId: string,
    parentId: string | null,
    message: ThreadMessage,
  ): Promise<boolean> {
    const options = this.getServerRuns();
    const externalId =
      (typeof options === "object" ? options.replyId?.(message) : undefined) ??
      message.id;
    const parentRemoteId = parentId
      ? await context.persistence.getRemoteId(parentId).catch(() => undefined)
      : null;
    this.historyScope.assertCurrent(context);
    if (
      parentRemoteId === undefined ||
      externalId.length === 0 ||
      externalId.length > 255
    )
      return false;
    // A read that fails finds no row, and the reply is stored: the write lands on the backend's row if there is one.
    const { messages, run } = await context.cloud.threads.messages
      .list(remoteThreadId, { limit: RUN_STATE_PAGE_SIZE })
      .catch(() => ({ messages: [], run: null }));
    this.historyScope.assertCurrent(context);
    const stored = messages.find((row) => row.external_id === externalId);
    // The backend still writes the row, and this session saw less of the run than it: a cut connection or a Stop.
    const backendWrites =
      message.status?.type !== "complete" &&
      run?.message_id === stored?.id &&
      context.persistence.runStateOf(run ?? undefined)?.status ===
        "in-progress";
    if (
      stored &&
      (storedStatusOf(stored.content) !== "running" || backendWrites)
    ) {
      context.persistence.record(message.id, stored.id);
      return true;
    }
    await this._writeMessage(
      context,
      remoteThreadId,
      message,
      async (encoded) => {
        const { message_id } = await context.cloud.threads.messages.create(
          remoteThreadId,
          {
            parent_id: parentRemoteId,
            external_id: externalId,
            format: "aui/v0",
            content: encoded,
          },
        );
        context.persistence.record(message.id, message_id);
      },
    );
    return true;
  }

  /**
   * Reads one stored message's run state with a short page instead of the
   * whole thread; undefined when the row is not on that page.
   */
  public async readRunState(
    messageId: string,
    isCurrent: () => boolean,
    canRenew: () => boolean,
  ): Promise<
    { state: CloudRunState | undefined; updatedAt: number } | undefined
  > {
    const threadListItem =
      this.runThreadListItem() ?? this.historyScope.aui.threadListItem;
    const context = this.historyScope.capture(threadListItem);
    const remoteThreadId = await resolveExistingRemoteId(threadListItem);
    this.historyScope.assertCurrent(context);
    if (!remoteThreadId || !isCurrent()) return undefined;
    const remoteId =
      context.persistence.getResolvedRemoteId(messageId) ?? messageId;
    const previous = context.persistence.threadRunOf(remoteThreadId);
    const { messages, run } = await context.cloud.threads.messages.list(
      remoteThreadId,
      { limit: RUN_STATE_PAGE_SIZE },
    );
    // The server measured the run's quiet time when it answered.
    const readAt = Date.now();
    this.historyScope.assertCurrent(context);
    // A late read can renew the shared lease only if no subsequent read replaced it.
    if (
      isCurrent() ||
      (run &&
        canRenew() &&
        previous === context.persistence.threadRunOf(remoteThreadId))
    )
      context.persistence.recordThreadRun(remoteThreadId, run ?? null, readAt);
    const row = messages.find((message) => message.id === remoteId);
    return row
      ? {
          state: context.persistence.runStateOf(row.run),
          updatedAt: row.updated_at.getTime(),
        }
      : undefined;
  }

  /**
   * Where the run answering `head`, the stored last message of the shown
   * branch, stands: null when no run answers it, undefined before the thread
   * loaded or while `head` is not stored.
   */
  public replyRunOf(
    head: ThreadMessage,
    key: string = head.id,
  ): CloudRunState | null | undefined {
    const read = this.replyRunReadOf(key);
    if (!read) return read;
    return read.persistence.runStateOf(read.run, read.sinceReadMs) ?? null;
  }

  /** Whether the run answering `head` is live and has stored no reply yet, as the last read saw it. */
  public replyRunPending(head: ThreadMessage, key: string = head.id): boolean {
    const read = this.replyRunReadOf(key);
    return (
      !!read &&
      read.run.message_id === null &&
      read.persistence.runStateOf(read.run, read.sinceReadMs)?.status ===
        "in-progress"
    );
  }

  private replyRunReadOf(key: string) {
    const threadListItem = this.runThreadListItem();
    const remoteThreadId = threadListItem?.getState().remoteId;
    if (!threadListItem || !remoteThreadId) return undefined;
    const persistence = this.historyScope.getPersistence(threadListItem);
    const read = loadedThreadRunOf(persistence, remoteThreadId);
    if (!read || !persistence.isPersisted(key)) return undefined;
    const headId = persistence.getResolvedRemoteId(key) ?? key;
    if (!read.run || read.run.parent_id !== headId) return null;
    return {
      persistence,
      run: read.run,
      sinceReadMs: read.sinceReadMs,
    };
  }

  /** The item whose persistence holds the thread's rows: the one a formatted runtime pinned, else the live one. */
  private runThreadListItem(): CloudThreadListItem | undefined {
    const pinned = this.formatted.pinnedItem?.();
    if (pinned) return pinned;
    const live = this.historyScope.aui.threadListItem;
    return live.source ? live : undefined;
  }

  /**
   * The writer the run tracker stores running messages with: the formatted
   * one once a runtime persists through `withFormat`, the `aui/v0` one once a
   * runtime reads or writes `aui/v0` rows, otherwise none.
   */
  public getRunWriter(): CloudRunWriter | undefined {
    return (
      this.formatted.runWriter ??
      (this.servesThreadMessages ? this.threadMessageRunWriter : undefined)
    );
  }

  private threadMessageRunWriter: CloudRunWriter = {
    keyOf: (message) => message.id,
    begin: async (message, parent) => {
      const threadListItem = this.historyScope.aui.threadListItem;
      const context = this.historyScope.capture(threadListItem);
      const { remoteId } = await threadListItem.initialize();
      this.historyScope.assertCurrent(context);
      return context.persistence.beginRun(
        remoteId,
        message.id,
        parent?.id ?? null,
      );
    },
    write: (message, parent) =>
      this.update({ parentId: parent?.id ?? null, message }),
    hasOpenRun: (key) => this.historyScope.getPersistence().hasOpenRun(key),
    rename: (from, to) => this.historyScope.getPersistence().rename(from, to),
  };

  async update(item: ExportedMessageRepositoryItem) {
    const threadListItem = this.historyScope.aui.threadListItem;
    const context = this.historyScope.capture(threadListItem);
    if (!context.persistence.isPersisted(item.message.id)) {
      return this.append(item);
    }
    const { message } = item;
    const remoteId = await resolveExistingRemoteId(threadListItem);
    this.historyScope.assertCurrent(context);
    if (!remoteId) return;
    const run = runPhaseOf(message, context.persistence);
    await this._writeMessage(context, remoteId, message, (encoded) =>
      context.persistence.update(remoteId, message.id, "aui/v0", encoded, run),
    );
  }

  /** @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release. */
  get unstable_copy() {
    const telemetry = this.historyScope.cloud?.telemetry;
    return telemetry?.enabled === false || telemetry?.messages === false
      ? undefined
      : this.copy;
  }

  // A run is reported once, by the write that first stores its message as settled; rewriting that entry later, as a late tool result does, is not a new run. Eligibility is read before the write, so a load that reads the write back cannot take the report, and the report is claimed after it, so overlapping writes of one message report once.
  private async _writeMessage(
    context: CloudScopeContext,
    remoteId: string,
    message: ThreadMessage,
    write: (encoded: ReturnType<typeof auiV0Encode>) => Promise<void>,
  ) {
    const encoded = auiV0Encode(message);
    const ledger = runLedgerOf(context.persistence);
    const firstSettle =
      isSettledMessage(message) && !ledger.settled.has(message.id);
    this.historyScope.assertCurrent(context);
    let writeError: { error: unknown } | undefined;
    try {
      await write(encoded);
    } catch (error) {
      writeError = { error };
    }
    if (!firstSettle) {
      if (writeError) throw writeError.error;
      return;
    }
    if (!writeError) ledger.settled.add(message.id);
    // With `unstable_serverRuns` the backend reports the runs it holds, also a reply this tab stores.
    if (
      !this.serverRuns &&
      !ledger.reported.has(message.id) &&
      context.cloud.telemetry.enabled
    ) {
      const extracted = extractTelemetry("aui/v0", encoded);
      if (extracted) {
        ledger.reported.add(message.id);
        const info = extractRunMessageInfo(message, "aui/v0");
        this._sendReport(
          remoteId,
          extracted,
          undefined,
          undefined,
          writeError
            ? withPersistenceFailure(info, extracted.status, writeError.error)
            : info,
          context,
        );
      }
    }
    if (writeError) throw writeError.error;
  }

  async delete(items: ExportedMessageRepositoryItem[]) {
    const threadListItem = this.historyScope.aui.threadListItem;
    if (!threadListItem.getState().remoteId) return;
    const context = this.historyScope.capture(threadListItem);
    const remoteId = await resolveExistingRemoteId(threadListItem);
    this.historyScope.assertCurrent(context);
    if (!remoteId) return;
    await context.persistence.delete(
      remoteId,
      items.map((item) => item.message.id),
    );
  }

  async load(isCurrent?: () => boolean) {
    this.servesThreadMessages = true;
    const threadListItem = this.historyScope.aui.threadListItem;
    const context = this.historyScope.capture(threadListItem);
    const remoteId = await resolveExistingRemoteId(threadListItem);
    this.historyScope.assertCurrent(context);
    if (!remoteId) return { messages: [] };
    const messages = await context.persistence.load(
      remoteId,
      "aui/v0",
      isCurrent,
    );
    if (isCurrent && !isCurrent()) return { messages: [] };
    this.historyScope.assertCurrent(context);
    // The cloud lists rows newest first, so walking them oldest first puts a
    // parent ahead of its children and a row orphaned by an unreadable parent
    // can be dropped in the same pass; MessageRepository.import throws on a
    // message whose parent is missing.
    const rows = messages
      .filter(
        (m): m is typeof m & { format: "aui/v0" } => m.format === "aui/v0",
      )
      .reverse();

    // A run the backend drives is followed from its stream: its stored partial reply is left out, and the runtime resumes from the message the run answers.
    const threadRun = loadedThreadRunOf(context.persistence, remoteId);
    const serverRun = this.serverRuns ? threadRun?.run : undefined;
    const resumed =
      serverRun &&
      rows.some((row) => row.id === serverRun.parent_id) &&
      context.persistence.runStateOf(serverRun, threadRun!.sinceReadMs)
        ?.status === "in-progress"
        ? serverRun
        : undefined;

    const loaded: ExportedMessageRepositoryItem[] = [];
    const loadedIds = new Set<string>();
    const { settled } = runLedgerOf(context.persistence);
    for (const row of rows) {
      if (resumed && row.id === resumed.message_id) continue;
      const decoded = auiV0DecodeSafely(row);
      if (!decoded) continue;
      const status =
        decoded.message.role === "assistant"
          ? rowRunStatusOf(context.persistence, row, threadRun)
          : undefined;
      const item = status
        ? {
            ...decoded,
            message: { ...decoded.message, status } as ThreadMessage,
          }
        : decoded;
      if (item.parentId && !loadedIds.has(item.parentId)) continue;
      loadedIds.add(item.message.id);
      if (isSettledMessage(item.message)) settled.add(item.message.id);
      loaded.push(item);
    }

    if (resumed?.parent_id && loadedIds.has(resumed.parent_id))
      return {
        headId: resumed.parent_id,
        messages: loaded,
        unstable_resume: true,
      };
    const headId = runHeadRowOf(context.persistence, remoteId, (id) =>
      loadedIds.has(id),
    );
    return headId ? { headId, messages: loaded } : { messages: loaded };
  }

  private _reportRunTelemetry<T>(
    format: string,
    runMessages: T[],
    options?: {
      durationMs?: number;
      stepTimestamps?: StepTimestamp[];
      userMessageId?: string;
      persistenceError?: unknown;
    },
    threadListItem?: CloudThreadListItem,
    observedInfo?: RunMessageInfo,
  ) {
    const item = threadListItem ?? this.historyScope.aui.threadListItem;
    const context = this.historyScope.capture(item);
    if (!item.getState().remoteId) return;

    const extracted =
      extractRunTelemetry(format, runMessages) ??
      (observedInfo?.status !== undefined
        ? { status: "incomplete" as const }
        : undefined);
    if (!extracted) return;

    const messageInfo =
      options && "persistenceError" in options
        ? withPersistenceFailure(
            observedInfo,
            extracted.status,
            options.persistenceError,
          )
        : observedInfo;

    void resolveExistingRemoteId(item)
      .then(async (remoteId) => {
        if (!remoteId) return;
        this.historyScope.assertCurrent(context);
        const userMessageId =
          options?.userMessageId !== undefined
            ? await context.persistence
                .getRemoteId(options.userMessageId)
                .catch(() => undefined)
            : undefined;
        this.historyScope.assertCurrent(context);
        this._sendReport(
          remoteId,
          extracted,
          options?.durationMs,
          options?.stepTimestamps,
          messageInfo,
          context,
          userMessageId,
        );
      })
      .catch(() => {});
  }

  private _sendReport(
    remoteId: string,
    data: RunMessageTelemetry,
    durationMs?: number,
    stepTimestamps?: StepTimestamp[],
    messageInfo?: RunMessageInfo,
    context = this.historyScope.capture(),
    userMessageId?: string,
  ) {
    if (!this.historyScope.isCurrent(context)) return;
    const current = this.runReporterContext;
    const reporter =
      current &&
      current.cloud === context.cloud &&
      Object.is(current.scope, context.scope)
        ? current.reporter
        : new CloudRunReporter(context.cloud);
    this.runReporterContext = {
      cloud: context.cloud,
      scope: context.scope,
      reporter,
    };
    const mergedSteps = mergeStepTimestamps(data.steps, stepTimestamps);
    const messageId = messageInfo?.localMessageId
      ? context.persistence.getResolvedRemoteId(messageInfo.localMessageId)
      : undefined;
    void reporter.report({
      threadId: remoteId,
      status: messageInfo?.status ?? data.status,
      outcome: messageInfo?.outcomeType,
      error: messageInfo?.error,
      errorCode: messageInfo?.errorCode,
      messageId,
      userMessageId,
      traceId: messageInfo?.traceId,
      modelId: data.modelId,
      provider: messageInfo?.provider,
      usage: data.usage,
      steps: mergedSteps,
      totalSteps: data.totalSteps,
      toolCalls: data.toolCalls,
      durationMs,
      firstTokenMs: messageInfo?.firstTokenMs,
      outputText: data.outputText,
      metadata: data.metadata,
    });
  }
}

export function useScopedAssistantCloudThreadHistoryAdapter(
  cloudRef: RefObject<AssistantCloud>,
  scopeRef: RefObject<unknown>,
  getStaleAfter?: () => number | undefined,
  getServerRuns?: () => CloudServerRuns,
): ThreadHistoryAdapter & { readonly feedback: FeedbackAdapter } {
  const aui = useAui();
  // Not useEffectEvent: history adapter methods run during render (SSR load).
  const auiRef = useRef(aui);
  useEffect(() => {
    auiRef.current = aui;
  });
  const [adapter] = useState(
    () =>
      new AssistantCloudThreadHistoryAdapter(
        cloudRef,
        () => auiRef.current,
        scopeRef,
        getStaleAfter,
        getServerRuns,
      ),
  );
  useAssistantCloudEngagementEvents(adapter, aui);
  useCloudRunLeases(adapter, aui);
  return adapter;
}

export function useAssistantCloudThreadHistoryAdapter(
  cloudRef: RefObject<AssistantCloud>,
): ThreadHistoryAdapter & { readonly feedback: FeedbackAdapter } {
  const scopeRef = useRef<unknown>(DEFAULT_CLOUD_SCOPE);
  return useScopedAssistantCloudThreadHistoryAdapter(cloudRef, scopeRef);
}
