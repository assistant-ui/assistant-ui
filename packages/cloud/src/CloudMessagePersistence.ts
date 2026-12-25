import type { ReadonlyJSONObject } from "assistant-stream/utils";
import type { AssistantCloud } from "./AssistantCloud";
import {
  listThreadMessagePages,
  runStaleAfterMs,
  type CloudMessage,
  type CloudMessageRun,
  type CloudThreadRun,
} from "./AssistantCloudThreadMessages";
import { CloudAPIError } from "./AssistantCloudAPI";
import type { CloudRunEndReason } from "./AssistantCloudThreadRuns";
import { fitsExternalId, RunLeaseManager } from "./RunLeaseManager";

/** How a write relates to the message's run: `running` opens or renews its lease, a reason ends it. */
export type CloudMessageRunPhase = "running" | CloudRunEndReason;

/** How long a running lease may go without a heartbeat before its message reads as stale. */
export const DEFAULT_RUN_STALE_AFTER_MS = 30_000;

export type CloudMessagePersistenceOptions = {
  /**
   * Milliseconds without a heartbeat after which a running lease reads as
   * stale, which is what a run whose tab went away looks like. Default
   * 30 000. A server that reports its heartbeat interval raises this to two
   * and a half intervals, so one missed beat never reads as stale. The
   * server ends a run only after six hours without a beat: a
   * late run that beats again before then reads as running again, and its
   * writes still land.
   */
  staleAfter?: number | undefined;
};

/** Where a listed message's run stands for a reader: still beating, or quiet for longer than `staleAfter`. */
export type CloudRunState =
  | { status: "in-progress"; staleInMs: number }
  | { status: "stale" };

/** A thread's running lease as the latest message list read it, and when that list was read. */
export type CloudThreadRunRead = {
  run: CloudThreadRun | null;
  /** `Date.now()` when the list was read. */
  readAt: number;
};

type FailedAppend = {
  threadId: string;
  parentId: string | null;
  format: string;
  content: ReadonlyJSONObject;
};

/**
 * Appends, updates and loads cloud messages while mapping local ids to cloud
 * ids and chaining parent_id. A parent that is still being created is awaited,
 * so concurrent appends land under the right parent. A parent whose create
 * failed is created again before its child, and a child whose parent still
 * cannot be created is stored as a root.
 *
 * A run holds the thread's run lease, opened with `beginRun` before its
 * reply is stored: the reply's first write stores the row and binds the
 * lease to it, so a run that never writes leaves no message. A message
 * appended as running opens the lease itself. Heartbeats renew a lease on
 * the server's interval until a write with an end reason ends it; when that
 * write fails and the lease is still held, they stop, and the lease stays
 * open for a retry. Heartbeats
 * keep running while the page is in the background. Deleting a reply ends
 * its lease. The server ends a lease
 * only after six hours without a beat, or when a newer run opens the
 * thread's lease; readers show a run as stale once it has gone `staleAfter`
 * without a beat, and a late run keeps writing its own message until then. A
 * run superseded by a newer one stops beating but still writes its own reply
 * with its lease, and the server keeps that reply as a branch beside the
 * newer run's. A lease that is lost (refused by a write, or unknown to the
 * server) is final: the message gets no further writes from this
 * persistence. While a server rolls to v0.2.12, an older pod refuses writes
 * under a lease opened on v0.2.12 until a v0.2.12 pod has taken one. While
 * every write so far was refused that way, a refused write lands without the
 * lease if the lease is still running.
 */
export class CloudMessagePersistence {
  private idMapping = new Map<string, string | Promise<string>>();
  private failedAppends = new Map<string, FailedAppend>();
  private readonly leases: RunLeaseManager;
  private threadRuns = new Map<string, CloudThreadRunRead>();
  /** Writes waiting on an in-flight create, chained so they apply in append order. */
  private pendingWrites = new Map<string, Promise<void>>();
  /** The deletes each write waiting on an in-flight create saw start; each resolves to whether it deleted the message. */
  private waiters = new Map<string, Set<Promise<boolean>[]>>();
  /** The deletes under way for each message; a rename waits for them, so a delete ends the lease it finds under the id it was given. */
  private deleting = new Map<string, Set<Promise<boolean>>>();
  private getCloud: () => AssistantCloud;
  private staleAfter: number;
  /** The heartbeat interval the server last reported on a thread's run. */
  private heartbeatInterval: number | undefined;

  constructor(cloud: AssistantCloud, options?: CloudMessagePersistenceOptions);
  constructor(
    getCloud: () => AssistantCloud,
    options?: CloudMessagePersistenceOptions,
  );
  constructor(
    cloud: AssistantCloud | (() => AssistantCloud),
    options: CloudMessagePersistenceOptions = {},
  ) {
    this.getCloud = typeof cloud === "function" ? cloud : () => cloud;
    this.staleAfter = options.staleAfter ?? DEFAULT_RUN_STALE_AFTER_MS;
    this.leases = new RunLeaseManager(
      () => this.getCloud(),
      (parentId) => this.resolveParentId(parentId),
      (messageId) => this.idMapping.has(messageId),
    );
  }

  /**
   * Reads a listed message's run against `staleAfter`; `sinceReadMs` is the
   * time since the list was read. The run's own heartbeat interval wins over
   * the last recorded interval, which stands in only for runs that carry
   * none. Undefined for no run or an ended one.
   */
  runStateOf(
    run: CloudMessageRun | undefined,
    sinceReadMs = 0,
  ): CloudRunState | undefined {
    if (run?.status !== "running") return undefined;
    const quietMs = run.last_heartbeat_ms_ago + sinceReadMs;
    const staleAfter = runStaleAfterMs(
      this.staleAfter,
      run.heartbeat_interval_ms ?? this.heartbeatInterval,
    );
    return quietMs >= staleAfter
      ? { status: "stale" }
      : { status: "in-progress", staleInMs: staleAfter - quietMs };
  }

  /**
   * Opens the thread's run lease for a reply that is not stored yet, so
   * other sessions see the run before it writes anything. The reply's first
   * write with `append` stores its row as the lease holder. Opening ends any
   * other running lease of the thread: the newest run wins.
   *
   * Resolves whether the reply holds an open lease; false, opening nothing,
   * when it is stored without one or its id cannot be an external id.
   * Rejects against a server before v0.2.12, which has no thread run leases.
   */
  beginRun(
    threadId: string,
    messageId: string,
    parentId: string | null,
  ): Promise<boolean> {
    return this.leases.beginRun(threadId, messageId, parentId);
  }

  /** The thread's running lease as the latest `load` or `recordThreadRun` read it; undefined before either. */
  threadRunOf(threadId: string): CloudThreadRunRead | undefined {
    return this.threadRuns.get(threadId);
  }

  /** Records a thread's running lease read by a message list outside `load`. */
  recordThreadRun(
    threadId: string,
    run: CloudThreadRun | null,
    readAt = Date.now(),
  ): void {
    this.threadRuns.set(threadId, { run, readAt });
    if (run?.heartbeat_interval_ms)
      this.heartbeatInterval = run.heartbeat_interval_ms;
  }

  /**
   * Persist a message to the cloud.
   *
   * @param threadId - Remote thread ID
   * @param messageId - Local message ID (used for tracking)
   * @param parentId - Local parent message ID (or null for first message)
   * @param format - Message format (e.g., "aui/v0", "ai-sdk/v6")
   * @param content - Message content (format-specific)
   * @param run - `running` stores the message with an open run lease that is
   *   kept alive by heartbeats until a write with an end reason closes it.
   *   Once the lease is lost (it was ended elsewhere or the server refused
   *   it), later writes for the message are dropped. An id that cannot be
   *   an external id (1 to 255 characters) gets no lease.
   */
  async append(
    threadId: string,
    messageId: string,
    parentId: string | null,
    format: string,
    content: ReadonlyJSONObject,
    run?: CloudMessageRunPhase,
  ): Promise<void> {
    const mapping = this.idMapping;
    // A write behind an in-flight store waits on that store below; any other waits for a run that is opening.
    const begin = this.leases.pendingBegin(messageId);
    if (begin && !(this.idMapping.get(messageId) instanceof Promise)) {
      await begin.catch(() => undefined);
      // A reset while the run opened drops the write with the old mapping.
      if (this.idMapping !== mapping) return;
    }
    if (this.leases.isLost(messageId)) return;
    if (!this.idMapping.has(messageId)) {
      // A run's first write stores its reply as the holder of the thread's lease.
      if (this.leases.hasOpenRun(messageId)) {
        await this.storeRun(
          threadId,
          messageId,
          parentId,
          format,
          content,
          run,
        );
        return;
      }
      // A reply appended as running opens the thread's lease, then stores itself as its holder.
      if (
        run === "running" &&
        !this.leases.hasRun(messageId) &&
        fitsExternalId(messageId)
      ) {
        await this.storeRun(
          threadId,
          messageId,
          parentId,
          format,
          content,
          run,
          true,
        );
        return;
      }
    }
    const cloud = this.getCloud();
    const existing = this.idMapping.get(messageId);
    if (existing instanceof Promise) {
      const mapping = this.idMapping;
      const deletes: Promise<boolean>[] = [];
      const waiters = this.waiters.get(messageId) ?? new Set();
      waiters.add(deletes);
      this.waiters.set(messageId, waiters);
      const previous = this.pendingWrites.get(messageId) ?? existing;
      // The in-flight create may hold older content, such as the run tracker's running placeholder: write this content over its row, or create the row with it when that create failed. A reset while waiting, or a delete of the message that started while waiting and succeeded, drops the write; an append made after a delete started is newer than that delete and still lands.
      const write = previous
        .catch(() => undefined)
        .then(async () => {
          for (let i = 0; i < deletes.length; i++) if (await deletes[i]) return;
          if (this.idMapping !== mapping) return;
          if (this.idMapping.has(messageId)) {
            await this.update(threadId, messageId, format, content, run);
          } else {
            await this.append(
              threadId,
              messageId,
              parentId,
              format,
              content,
              run,
            );
          }
        });
      this.pendingWrites.set(messageId, write);
      try {
        await write;
      } finally {
        if (this.pendingWrites.get(messageId) === write)
          this.pendingWrites.delete(messageId);
        waiters.delete(deletes);
        if (waiters.size === 0 && this.waiters.get(messageId) === waiters)
          this.waiters.delete(messageId);
      }
      return;
    }
    if (existing !== undefined && this.leases.hasRun(messageId)) {
      await this.update(threadId, messageId, format, content, run);
      return;
    }

    this.failedAppends.delete(messageId);
    const task = (async () => {
      const resolvedParentId = parentId
        ? await this.resolveParentId(parentId)
        : null;
      const body = {
        parent_id: resolvedParentId,
        ...(fitsExternalId(messageId) ? { external_id: messageId } : undefined),
        format,
        content,
      };
      return (await cloud.threads.messages.create(threadId, body)).message_id;
    })();

    this.idMapping.set(messageId, task);
    try {
      const remoteId = await task;
      if (this.idMapping.get(messageId) === task) {
        this.idMapping.set(messageId, remoteId);
      }
    } catch (err) {
      if (this.idMapping.get(messageId) === task) {
        this.idMapping.delete(messageId);
        this.failedAppends.set(messageId, {
          threadId,
          parentId,
          format,
          content,
        });
      }
      throw err;
    }
  }

  private async resolveParentId(parentId: string): Promise<string | null> {
    await Promise.resolve(this.idMapping.get(parentId)).catch(() => undefined);
    const failedParent = this.failedAppends.get(parentId);
    try {
      if (failedParent && !this.idMapping.has(parentId)) {
        await this.append(
          failedParent.threadId,
          parentId,
          failedParent.parentId,
          failedParent.format,
          failedParent.content,
        );
      }
      return (await this.idMapping.get(parentId)) ?? parentId;
    } catch {
      return null;
    }
  }

  /**
   * Update an already-persisted message in the cloud.
   */
  async update(
    threadId: string,
    messageId: string,
    _format: string,
    content: ReadonlyJSONObject,
    run?: CloudMessageRunPhase,
  ): Promise<void> {
    if (this.leases.isLost(messageId)) return;
    const remoteId = await this.getRemoteId(messageId);
    if (this.leases.isLost(messageId)) return;
    if (!remoteId) {
      console.warn(
        `Skipping update for message ${messageId}: no remote id is mapped.`,
      );
      return;
    }
    if (!this.leases.hasRun(messageId)) {
      await this.getCloud().threads.messages.update(threadId, remoteId, {
        content,
      });
      return;
    }
    await this.leases.updateReply(
      threadId,
      messageId,
      remoteId,
      content,
      run ?? "done",
    );
  }

  /**
   * The first write of a reply whose run holds a thread lease: it stores the
   * row as the lease holder. With `openFirst` it opens that lease first. The
   * store is mapped at once, so writes made meanwhile wait on it.
   */
  private async storeRun(
    threadId: string,
    messageId: string,
    parentId: string | null,
    format: string,
    content: ReadonlyJSONObject,
    phase: CloudMessageRunPhase = "done",
    openFirst = false,
  ): Promise<void> {
    const mapping = this.idMapping;
    let remote: Promise<string | undefined> | undefined;
    const store = () =>
      this.leases.storeReply(
        threadId,
        messageId,
        parentId,
        format,
        content,
        phase,
        (remoteId) => {
          // The row exists from here on, even if ending the run fails.
          if (mapping.get(messageId) === remote)
            mapping.set(messageId, remoteId);
        },
      );
    remote = openFirst
      ? this.leases
          .openThreadRun(threadId, messageId, parentId, true)
          .then((opened) => (opened ? store() : undefined))
      : store();
    this.failedAppends.delete(messageId);
    mapping.set(messageId, remote as Promise<string>);
    try {
      const remoteId = await remote;
      if (mapping.get(messageId) !== remote) return;
      // A reset before the lease opened stores nothing.
      if (remoteId === undefined) mapping.delete(messageId);
      else mapping.set(messageId, remoteId);
    } catch (error) {
      const unstored = mapping.get(messageId) === remote;
      if (unstored) mapping.delete(messageId);
      if (this.leases.isLost(messageId)) return;
      // A reply whose store failed is stored again before a child that names it, as a plain append's is.
      if (unstored && this.idMapping === mapping)
        this.failedAppends.set(messageId, {
          threadId,
          parentId,
          format,
          content,
        });
      throw error;
    }
  }

  /**
   * Moves a stored message's id mapping and run lease to a new local id, for
   * runtimes that swap a placeholder's id once the backend names the message.
   */
  async rename(from: string, to: string): Promise<void> {
    const mapping = this.idMapping;
    const begin = this.leases.pendingBegin(from);
    if (begin) await begin.catch(() => undefined);
    const entry = this.idMapping.get(from);
    if (entry === undefined) {
      for (let deletes; (deletes = this.deleting.get(from));)
        await Promise.all(deletes);
      // A reset meanwhile leaves both ids to whichever runs hold them now.
      if (this.idMapping !== mapping) return;
      // A run that has not stored its reply yet moves only its lease.
      if (!this.leases.hasRun(to) && !this.idMapping.has(to))
        this.leases.rename(from, to);
      return;
    }
    if (this.idMapping.has(to)) return;
    await Promise.resolve(entry).catch(() => undefined);
    for (let deletes; (deletes = this.deleting.get(from));)
      await Promise.all(deletes);
    if (this.idMapping !== mapping) return;
    const remoteId = this.idMapping.get(from);
    if (typeof remoteId !== "string" || this.idMapping.has(to)) return;
    this.idMapping.delete(from);
    this.idMapping.set(to, remoteId);
    this.leases.rename(from, to);
  }

  /** Whether the message's run still writes as the holder of the lease this persistence opened for it, also after a newer run superseded it. */
  hasOpenRun(messageId: string): boolean {
    return this.leases.hasOpenRun(messageId);
  }

  /**
   * Delete mapped messages from the cloud and clear their local ID mappings.
   * A deleted reply's run lease ends, also when the reply is not stored yet.
   */
  async delete(threadId: string, messageIds: string[]): Promise<void> {
    let settle!: (deleted: boolean) => void;
    const deleting = new Promise<boolean>((resolve) => {
      settle = resolve;
    });
    for (const localId of messageIds) {
      const deletes = this.deleting.get(localId) ?? new Set();
      deletes.add(deleting);
      this.deleting.set(localId, deletes);
      for (const deletes of this.waiters.get(localId) ?? [])
        deletes.push(deleting);
    }
    let deleted = false;
    try {
      const mapping = this.idMapping;
      await this.deleteMessages(threadId, messageIds);
      if (this.idMapping === mapping)
        await Promise.all(messageIds.map((id) => this.leases.endDeleted(id)));
      deleted = true;
    } finally {
      for (const localId of messageIds) {
        const deletes = this.deleting.get(localId);
        if (deletes?.delete(deleting) && deletes.size === 0)
          this.deleting.delete(localId);
      }
      settle(deleted);
    }
  }

  private async deleteMessages(
    threadId: string,
    messageIds: string[],
  ): Promise<void> {
    const cloud = this.getCloud();
    const mapping = this.idMapping;
    const resolved: {
      localId: string;
      entry: string | Promise<string>;
      remoteId: string;
    }[] = [];
    for (const localId of messageIds) {
      const entry = mapping.get(localId);
      if (!entry) continue;
      try {
        resolved.push({ localId, entry, remoteId: await entry });
      } catch {
        continue;
      }
    }
    for (const localId of messageIds) this.failedAppends.delete(localId);
    if (resolved.length === 0) return;

    try {
      await cloud.threads.messages.delete(
        threadId,
        resolved.map(({ remoteId }) => remoteId),
      );
    } catch (error) {
      if (!(error instanceof CloudAPIError && error.status === 404))
        throw error;
    }

    for (const { localId, entry, remoteId } of resolved) {
      const current = mapping.get(localId);
      if (current === entry || current === remoteId) mapping.delete(localId);
    }
  }

  /**
   * Check if a message has been persisted (or is currently being persisted).
   */
  isPersisted(messageId: string): boolean {
    return this.idMapping.has(messageId);
  }

  /**
   * Get the remote ID for a local message ID (resolved).
   * Returns undefined if not persisted.
   */
  async getRemoteId(messageId: string): Promise<string | undefined> {
    const entry = this.idMapping.get(messageId);
    if (!entry) return undefined;
    return entry;
  }

  getResolvedRemoteId(messageId: string): string | undefined {
    const entry = this.idMapping.get(messageId);
    return typeof entry === "string" ? entry : undefined;
  }

  record(localId: string, remoteId: string): void {
    this.idMapping.set(localId, remoteId);
  }

  /**
   * Load messages from the cloud and populate the ID mapping.
   *
   * The list endpoint caps a response at 200 rows, so pages are followed by
   * message ID cursor and concatenated in server order. A server that sends
   * `has_more` is followed while it is true, using `next_cursor` as the next
   * cursor; an older one ends at a short page.
   *
   * The ID mapping is populated so that `isPersisted()` returns true for
   * loaded messages, preventing re-persistence of already-stored messages.
   *
   * A loaded ID that an append already maps keeps the remote ID from that append, and falls back to the loaded ID if the append fails.
   *
   * @param threadId - Remote thread ID
   * @param format - Optional format filter
   * @returns Array of cloud messages
   */
  async load(threadId: string, format?: string, isCurrent?: () => boolean) {
    const idMapping = this.idMapping;
    const cloud = this.getCloud();
    const messages: CloudMessage[] = [];
    const pages = listThreadMessagePages(
      cloud.threads.messages,
      threadId,
      format,
    );
    let firstPage = true;
    for await (const page of pages) {
      if (isCurrent && !isCurrent()) return [];
      if (firstPage && this.idMapping === idMapping)
        this.recordThreadRun(threadId, page.run ?? null, page.readAt);
      firstPage = false;
      messages.push(...page.messages);
    }

    if (isCurrent && !isCurrent()) return [];
    if (this.idMapping === idMapping) {
      for (const m of messages) {
        const entry = idMapping.get(m.id);
        if (entry === undefined) {
          idMapping.set(m.id, m.id);
        } else if (entry instanceof Promise) {
          void entry.catch(() => {
            const current = idMapping.get(m.id);
            if (current === undefined || current === entry) {
              idMapping.set(m.id, m.id);
            }
          });
        }
      }
    }
    return messages;
  }

  /**
   * Reset the ID mapping (call when switching threads).
   *
   * Pending `load()` and `append()` calls are not cancelled and still settle
   * normally, but their results no longer populate the ID mapping.
   */
  reset() {
    this.idMapping = new Map();
    this.failedAppends = new Map();
    this.threadRuns = new Map();
    this.heartbeatInterval = undefined;
    this.pendingWrites = new Map();
    this.waiters = new Map();
    this.deleting = new Map();
    this.leases.reset();
  }
}
