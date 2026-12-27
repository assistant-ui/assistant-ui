import { clampText } from "./clampText";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import type { AssistantCloud } from "./AssistantCloud";
import { CloudAPIError } from "./AssistantCloudAPI";
import type { CloudRunLease } from "./AssistantCloudThreadMessages";
import type { CloudMessageRunPhase } from "./CloudMessagePersistence";

type OpenRun = {
  threadId: string;
  leaseId: string;
  intervalMs: number;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** Set when the run's final write failed: the lease stays open for a retry but no longer beats, so readers see it go stale. */
  quiet: boolean;
  /** Set when a newer run took the thread's lease: the run no longer beats, and its writes still carry the lease, so the server keeps its reply as a branch. */
  superseded: boolean;
  /** Every write under the lease so far was refused with lease_mismatch, so none has bound it to a message. */
  unbound: boolean;
};

/**
 * A message's run lease as this persistence knows it: held (also once a
 * newer run superseded it), ended by our own final write, or lost (refused).
 * A lost run's message gets no further writes; an ended one only plain
 * writes.
 */
type Run = OpenRun | "ended" | "lost";

const isOpen = (run: Run | undefined): run is OpenRun =>
  typeof run === "object";

/** 409 codes after which the lease is gone for good: nothing more is written for its message. */
const LOST_LEASE_CODES = new Set(["run_ended", "lease_mismatch"]);

const lostLeaseCode = (error: unknown): string | undefined =>
  error instanceof CloudAPIError &&
  error.status === 409 &&
  error.code !== undefined &&
  LOST_LEASE_CODES.has(error.code)
    ? error.code
    : undefined;

// A server before v0.2.12 has no `POST /threads/:id/runs` route. Its 404 is the router's, not the route's "Thread not found".
const isThreadRunMissing = (error: unknown) =>
  error instanceof CloudAPIError &&
  (error.status === 405 ||
    (error.status === 404 && error.code !== "Thread not found"));

export const fitsExternalId = (id: string) => id.length > 0 && id.length <= 255;

export class RunLeaseManager {
  /** Every message this persistence opened a lease for; a repeated append of one writes its row instead of storing another. */
  private runs = new Map<string, Run>();
  private runWrites = new Map<string, Promise<unknown>>();
  private runBegins = new Map<string, Promise<boolean>>();
  private readonly getCloud: () => AssistantCloud;
  private readonly resolveParentId: (
    parentId: string,
  ) => Promise<string | null>;
  private readonly isPersisted: (messageId: string) => boolean;

  constructor(
    getCloud: () => AssistantCloud,
    resolveParentId: (parentId: string) => Promise<string | null>,
    isPersisted: (messageId: string) => boolean,
  ) {
    this.getCloud = getCloud;
    this.resolveParentId = resolveParentId;
    this.isPersisted = isPersisted;
  }

  pendingBegin(messageId: string) {
    return this.runBegins.get(messageId);
  }

  hasRun(messageId: string) {
    return this.runs.has(messageId);
  }

  isLost(messageId: string) {
    return this.runs.get(messageId) === "lost";
  }

  async beginRun(
    threadId: string,
    messageId: string,
    parentId: string | null,
  ): Promise<boolean> {
    const pending = this.runBegins.get(messageId);
    if (pending) return pending;
    if (this.runs.has(messageId) || this.isPersisted(messageId))
      return isOpen(this.runs.get(messageId));
    if (!fitsExternalId(messageId)) {
      console.warn(
        `[assistant-cloud] Message id "${clampText(messageId, 40)}${messageId.length > 40 ? "…" : ""}" cannot be an external id (1 to 255 characters), so its run gets no lease and no checkpoints.`,
      );
      return false;
    }
    return this.openThreadRun(threadId, messageId, parentId, false);
  }

  /**
   * Opens the thread's run lease for `messageId`. Resolves false when a reset
   * overtook the open, or, unless `storing`, when the reply was stored
   * meanwhile; `storing` is the append that stores the reply itself.
   */
  async openThreadRun(
    threadId: string,
    messageId: string,
    parentId: string | null,
    storing: boolean,
  ): Promise<boolean> {
    const runs = this.runs;
    const task = (async () => {
      const resolvedParentId = parentId
        ? await this.resolveParentId(parentId)
        : null;
      const lease = await this.getCloud()
        .threads.runs.open(threadId, { parent_id: resolvedParentId })
        .catch((error: unknown) => {
          throw isThreadRunMissing(error)
            ? new Error(
                "Assistant Cloud has no thread run leases. This client needs Assistant Cloud v0.2.12 or newer.",
                { cause: error },
              )
            : error;
        });
      // A reset while the open was in flight drops the lease with the old mapping.
      if (this.runs !== runs || (!storing && this.isPersisted(messageId)))
        return false;
      this.openRun(threadId, messageId, lease);
      return true;
    })();
    this.runBegins.set(messageId, task);
    try {
      return await task;
    } finally {
      if (this.runBegins.get(messageId) === task)
        this.runBegins.delete(messageId);
    }
  }

  // Writes of a leased message are serialized so a checkpoint can never land after the write that ends it.
  private async serializeRun<T>(
    messageId: string,
    write: () => Promise<T>,
  ): Promise<T> {
    const previous = this.runWrites.get(messageId) ?? Promise.resolve();
    const task = previous.catch(() => undefined).then(write);
    this.runWrites.set(messageId, task);
    try {
      return await task;
    } finally {
      if (this.runWrites.get(messageId) === task)
        this.runWrites.delete(messageId);
    }
  }

  storeReply(
    threadId: string,
    messageId: string,
    parentId: string | null,
    format: string,
    content: ReadonlyJSONObject,
    phase: CloudMessageRunPhase,
    record: (remoteId: string) => void,
  ): Promise<string> {
    return this.serializeRun(messageId, async () => {
      const open = this.runs.get(messageId);
      if (!isOpen(open)) throw new Error("The run lease was lost.");
      const parent_id = parentId ? await this.resolveParentId(parentId) : null;
      const created = await this.leaseWrite(
        threadId,
        messageId,
        open,
        phase,
        (lease_id) =>
          this.getCloud().threads.messages.create(threadId, {
            parent_id,
            external_id: messageId,
            format,
            content,
            lease_id,
          }),
      );
      if (!created) throw new Error("The run lease was lost.");
      record(created.message_id);
      await this.afterLeaseWrite(messageId, open, phase);
      return created.message_id;
    });
  }

  /** A write as the lease holder; undefined once the server refused the lease, which is then lost for good. */
  private async leaseWrite<T>(
    threadId: string,
    messageId: string,
    open: OpenRun,
    phase: CloudMessageRunPhase,
    write: (leaseId: string | undefined) => Promise<T>,
  ): Promise<T | undefined> {
    try {
      return await this.holderWrite(threadId, messageId, open, write);
    } catch (error) {
      // A reset since the write started leaves the id to whichever run holds it now.
      const held = this.runs.get(messageId) === open;
      const code = lostLeaseCode(error);
      if (code) {
        if (held) this.loseRun(messageId, code);
        return undefined;
      }
      if (held && phase !== "running") {
        open.quiet = true;
        clearTimeout(open.timer);
      }
      throw error;
    }
  }

  /**
   * Writes with the lease. A server before v0.2.12 answers lease_mismatch to
   * every write under a lease that no write has bound to a message yet, as a
   * run opened on v0.2.12 meets while the server rolls between the two, even
   * after a newer run replaced the lease. v0.2.12 takes such a write or
   * answers run_ended. So after a lease_mismatch the write lands without the
   * lease if a heartbeat, which both answer alike, shows the lease still
   * running and this run still holds it. A pod before v0.2.12 has no write
   * conditional on an unbound lease, so a newer run that opens between the
   * heartbeat and the write leaves the rows as if the write had landed just
   * before it; the run's next write is refused.
   */
  private async holderWrite<T>(
    threadId: string,
    messageId: string,
    open: OpenRun,
    write: (leaseId: string | undefined) => Promise<T>,
  ): Promise<T> {
    try {
      const written = await write(open.leaseId);
      open.unbound = false;
      return written;
    } catch (error) {
      if (!open.unbound || lostLeaseCode(error) !== "lease_mismatch") {
        open.unbound = false;
        throw error;
      }
      const beat = await this.getCloud()
        .threads.runs.heartbeat(threadId, open.leaseId)
        .catch((failure: unknown) => {
          throw failure instanceof CloudAPIError &&
            (failure.status === 409 || failure.status === 404)
            ? error
            : failure;
        });
      open.intervalMs = beat.heartbeat_interval_ms;
      if (this.runs.get(messageId) !== open) throw error;
      return write(undefined);
    }
  }

  /** After a holder's write: a checkpoint renews the lease, a final write ends it. */
  private async afterLeaseWrite(
    messageId: string,
    open: OpenRun,
    phase: CloudMessageRunPhase,
  ): Promise<void> {
    const held = this.runs.get(messageId) === open;
    if (phase === "running") {
      open.quiet = false;
      if (held) this.scheduleHeartbeat(messageId);
      return;
    }
    if (held) this.closeRun(messageId, "ended");
    // The newer run's open already ended a superseded lease.
    if (open.superseded) return;
    await this.getCloud()
      .threads.runs.end(open.threadId, open.leaseId, { reason: phase })
      .catch((error: unknown) => {
        if (!(error instanceof CloudAPIError) || error.status >= 500)
          throw error;
      });
  }

  updateReply(
    threadId: string,
    messageId: string,
    remoteId: string,
    content: ReadonlyJSONObject,
    phase: CloudMessageRunPhase,
  ): Promise<void> {
    return this.serializeRun(messageId, async () => {
      const open = this.runs.get(messageId);
      if (open === "lost") return;
      const cloud = this.getCloud();
      if (!isOpen(open)) {
        // Our own end closed the lease under an earlier write: a checkpoint is dropped, a final answer lands as a plain write.
        if (phase === "running") return;
        await cloud.threads.messages.update(threadId, remoteId, { content });
        return;
      }
      const written = await this.leaseWrite(
        open.threadId,
        messageId,
        open,
        phase,
        (lease_id) =>
          cloud.threads.messages
            .update(open.threadId, remoteId, { content, lease_id })
            .then(() => true),
      );
      if (written) await this.afterLeaseWrite(messageId, open, phase);
    });
  }

  /** Ends the lease of a reply that is being deleted, also one that is still opening or has stored nothing. */
  async endDeleted(messageId: string): Promise<void> {
    const runs = this.runs;
    await this.runBegins.get(messageId)?.catch(() => undefined);
    // A reset meanwhile leaves the id to whichever run holds it now.
    if (this.runs !== runs || !isOpen(runs.get(messageId))) return;
    await this.serializeRun(messageId, async () => {
      const open = runs.get(messageId);
      // A lease that cannot be ended stops beating all the same, and the server ends it once it has gone quiet.
      if (this.runs === runs && isOpen(open))
        await this.afterLeaseWrite(messageId, open, "cancelled").catch(
          () => undefined,
        );
    });
  }

  rename(from: string, to: string) {
    const run = this.runs.get(from);
    if (run === undefined) return;
    this.runs.delete(from);
    this.runs.set(to, run);
    if (isOpen(run)) this.scheduleHeartbeat(to);
  }

  hasOpenRun(messageId: string): boolean {
    return isOpen(this.runs.get(messageId));
  }

  private openRun(threadId: string, messageId: string, lease: CloudRunLease) {
    const previous = this.runs.get(messageId);
    if (isOpen(previous) && previous.timer !== undefined)
      clearTimeout(previous.timer);
    this.runs.set(messageId, {
      threadId,
      leaseId: lease.lease_id,
      intervalMs: lease.heartbeat_interval_ms,
      timer: undefined,
      quiet: false,
      superseded: false,
      unbound: true,
    });
    this.scheduleHeartbeat(messageId);
  }

  private scheduleHeartbeat(messageId: string) {
    const open = this.runs.get(messageId);
    if (!isOpen(open) || open.quiet || open.superseded) return;
    if (open.timer !== undefined) clearTimeout(open.timer);
    open.timer = setTimeout(() => {
      open.timer = undefined;
      void this.heartbeat(messageId, open);
    }, open.intervalMs);
  }

  private async heartbeat(messageId: string, open: OpenRun) {
    if (this.runs.get(messageId) !== open) return;
    try {
      const response = await this.getCloud().threads.runs.heartbeat(
        open.threadId,
        open.leaseId,
      );
      open.intervalMs = response.heartbeat_interval_ms;
    } catch (error) {
      if (this.runs.get(messageId) !== open) return;
      // A newer run superseded the lease: the run stops beating and still stores its reply.
      if (lostLeaseCode(error) === "run_ended") {
        open.superseded = true;
        if (open.timer !== undefined) clearTimeout(open.timer);
        open.timer = undefined;
        return;
      }
      // Any other refusal, or a lease the server does not know, is final; a network error is retried on the next beat.
      if (
        error instanceof CloudAPIError &&
        (error.status === 409 || error.status === 404)
      ) {
        this.loseRun(messageId, error.code ?? String(error.status));
        return;
      }
    }
    if (this.runs.get(messageId) === open) this.scheduleHeartbeat(messageId);
  }

  /** The lease is gone for good: stop heartbeating and drop every later write for the message. */
  private loseRun(messageId: string, reason: string) {
    if (this.runs.get(messageId) === "lost") return;
    this.closeRun(messageId, "lost");
    console.warn(
      `[assistant-cloud] Lost the run lease of message ${messageId} (${reason}); later writes for it are dropped.`,
    );
  }

  private closeRun(messageId: string, as: "ended" | "lost") {
    const open = this.runs.get(messageId);
    if (isOpen(open) && open.timer !== undefined) clearTimeout(open.timer);
    this.runs.set(messageId, as);
  }

  reset() {
    this.runBegins = new Map();
    for (const run of this.runs.values())
      if (isOpen(run) && run.timer !== undefined) clearTimeout(run.timer);
    this.runs = new Map();
  }
}
