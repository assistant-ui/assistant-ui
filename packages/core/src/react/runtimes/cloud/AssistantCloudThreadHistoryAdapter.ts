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
import { runPhaseOf, runStatusOf } from "./cloudRunStatus";
import { cloudRunningThreadsOf } from "./cloudRunningThreads";

export const DEFAULT_CLOUD_SCOPE = Symbol("assistant-ui:cloud-default-scope");

// Kept per persistence so they share the id mapping's lifetime: ids whose stored aui/v0 entry is settled, and ids whose run a write has reported.
const runLedgers = new WeakMap<
  CloudMessagePersistence,
  {
    settled: Set<string>;
    reported: Set<string>;
    /** Cloud ids of the rows this session shows: the ones a load returned and the ones it adopted. */
    shown: Set<string>;
  }
>();

const runLedgerOf = (persistence: CloudMessagePersistence) => {
  let ledger = runLedgers.get(persistence);
  if (!ledger) {
    ledger = {
      settled: new Set<string>(),
      reported: new Set<string>(),
      shown: new Set<string>(),
    };
    runLedgers.set(persistence, ledger);
  }
  return ledger;
};

// A run another session drives is the newest message of its branch, so it sits on the first page.
export const RUN_STATE_PAGE_SIZE = 20;

// How long after each miss a settled reply looks again for the row its server stored; after the last one the session stores the reply itself.
const ADOPT_RETRY_DELAYS_MS = [250, 500, 1_000, 2_000];

const storedRoleOf = (content: unknown) =>
  typeof content === "object" && content !== null
    ? (content as { role?: unknown }).role
    : undefined;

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
  private readonly getServerRuns: () => boolean;

  /** Whether the backend holds this thread's run leases and stores its replies (`unstable_serverRuns`). */
  public get serverRuns(): boolean {
    return this.getServerRuns();
  }

  constructor(
    cloudRef: RefObject<AssistantCloud>,
    getAui: () => AssistantClient,
    scopeRef: RefObject<unknown>,
    getStaleAfter: () => number | undefined = () => undefined,
    getServerRuns: () => boolean = () => false,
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
  public reloadFormatted(): Promise<boolean> {
    return this.formatted.reload();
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
      !context.persistence.isPersisted(message.id) &&
      (await this.adoptServerReply(context, remoteId, parentId, message.id))
    )
      return;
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
   * Maps a settled reply to the row the backend stored for it, so the reply
   * is not stored twice: the row the thread's run is bound to, or once that
   * run ended the newest reply under the same parent that this session does
   * not show yet. False when no such row shows up, so the caller stores the
   * reply itself.
   */
  private async adoptServerReply(
    context: CloudScopeContext,
    remoteThreadId: string,
    parentId: string | null,
    messageId: string,
  ): Promise<boolean> {
    const parentRemoteId = parentId
      ? await context.persistence.getRemoteId(parentId).catch(() => undefined)
      : null;
    if (parentRemoteId === undefined) return false;
    const { shown } = runLedgerOf(context.persistence);
    for (const delay of [0, ...ADOPT_RETRY_DELAYS_MS]) {
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      this.historyScope.assertCurrent(context);
      const { messages, run } = await context.cloud.threads.messages.list(
        remoteThreadId,
        { limit: RUN_STATE_PAGE_SIZE },
      );
      this.historyScope.assertCurrent(context);
      const answering = run && run.parent_id === parentRemoteId;
      const rowId = answering
        ? run.message_id
        : messages.find(
            (row) =>
              row.parent_id === parentRemoteId &&
              storedRoleOf(row.content) === "assistant" &&
              !shown.has(row.id),
          )?.id;
      if (!rowId) continue;
      context.persistence.record(messageId, rowId);
      shown.add(rowId);
      return true;
    }
    return false;
  }

  /**
   * Reads one stored message's run state with a short page instead of the
   * whole thread; undefined when the row is not on that page.
   */
  public async readRunState(
    messageId: string,
  ): Promise<
    { state: CloudRunState | undefined; updatedAt: number } | undefined
  > {
    const threadListItem =
      this.runThreadListItem() ?? this.historyScope.aui.threadListItem;
    const context = this.historyScope.capture(threadListItem);
    const remoteThreadId = await resolveExistingRemoteId(threadListItem);
    this.historyScope.assertCurrent(context);
    if (!remoteThreadId) return undefined;
    const remoteId =
      context.persistence.getResolvedRemoteId(messageId) ?? messageId;
    const { messages, run } = await context.cloud.threads.messages.list(
      remoteThreadId,
      { limit: RUN_STATE_PAGE_SIZE },
    );
    // The server measured the run's quiet time when it answered.
    const readAt = Date.now();
    this.historyScope.assertCurrent(context);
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
    const read = persistence.threadRunOf(remoteThreadId);
    if (!read || !persistence.isPersisted(key)) return undefined;
    const headId = persistence.getResolvedRemoteId(key) ?? key;
    if (!read.run || read.run.parent_id !== headId) return null;
    return {
      persistence,
      run: read.run,
      sinceReadMs: Date.now() - read.readAt,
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
    if (!ledger.reported.has(message.id) && context.cloud.telemetry.enabled) {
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

  async load() {
    this.servesThreadMessages = true;
    const threadListItem = this.historyScope.aui.threadListItem;
    const context = this.historyScope.capture(threadListItem);
    const remoteId = await resolveExistingRemoteId(threadListItem);
    this.historyScope.assertCurrent(context);
    if (!remoteId) return { messages: [] };
    const messages = await context.persistence.load(remoteId, "aui/v0");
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
    const serverRun = this.serverRuns
      ? context.persistence.threadRunOf(remoteId)?.run
      : undefined;
    const resumed =
      serverRun &&
      rows.some((row) => row.id === serverRun.parent_id) &&
      context.persistence.runStateOf(serverRun)?.status === "in-progress"
        ? serverRun
        : undefined;

    const loaded: ExportedMessageRepositoryItem[] = [];
    const loadedIds = new Set<string>();
    const { settled, shown } = runLedgerOf(context.persistence);
    shown.clear();
    for (const row of rows) {
      if (resumed && row.id === resumed.message_id) continue;
      const decoded = auiV0DecodeSafely(row);
      if (!decoded) continue;
      const status =
        decoded.message.role === "assistant"
          ? runStatusOf(context.persistence.runStateOf(row.run))
          : undefined;
      const item = status
        ? {
            ...decoded,
            message: { ...decoded.message, status } as ThreadMessage,
          }
        : decoded;
      if (item.parentId && !loadedIds.has(item.parentId)) continue;
      loadedIds.add(item.message.id);
      shown.add(row.id);
      if (isSettledMessage(item.message)) settled.add(item.message.id);
      loaded.push(item);
    }

    if (resumed?.parent_id && loadedIds.has(resumed.parent_id))
      return {
        headId: resumed.parent_id,
        messages: loaded,
        unstable_resume: true,
      };
    return { messages: loaded };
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
  getServerRuns?: () => boolean,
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
