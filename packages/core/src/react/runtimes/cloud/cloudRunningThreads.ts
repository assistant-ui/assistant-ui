import {
  type AssistantCloud,
  CloudAPIError,
  DEFAULT_RUN_STALE_AFTER_MS,
  runStaleAfterMs,
} from "assistant-cloud";
import type { RemoteThreadListRunningStore } from "../../../runtimes/remote-thread-list/types";

export type CloudThread = Awaited<ReturnType<AssistantCloud["threads"]["get"]>>;

const EMPTY: ReadonlySet<string> = new Set();
const POLL_PAGE_SIZE = 20;
const POLL_RUNNING_MS = 3_000;
const POLL_IDLE_MS = 15_000;
// How long after a run was seen starting the list is read at the running pace, so a thread left mid-run shows as running at once.
const POKE_WINDOW_MS = 30_000;
// How many off-page threads one tick reads, and how long a read that failed waits before it is tried again: a long off-page list is covered over several ticks instead of every thread being read every 3 s.
const UNLISTED_READS_PER_TICK = 5;
const UNLISTED_RETRY_MS = POLL_IDLE_MS;
// A thread whose off-page read keeps failing stops reading as running instead of spinning forever. Nothing reads it again on its own: it comes back only when the list returns it on the first page, or when something else records it, such as a fetch when the thread is opened.
const UNLISTED_MAX_FAILURES = 5;

export type CloudRunningThreads = RemoteThreadListRunningStore & {
  /** Records the run state of threads a list or fetch returned. */
  record(threads: readonly CloudThread[]): void;
  /** Reads the list soon and at the running pace for a while: a run was seen starting. */
  poke(): void;
  /** A run this session followed ended: the thread stops reading as running at once. */
  settled(threadId: string): void;
};

/**
 * The cloud threads whose run lease is fresh, for a backend that holds the
 * leases (`unstable_serverRuns`). While a thread list is mounted it re-reads
 * the newest threads, every 3 s while one runs and every 15 s otherwise, and
 * not while the page is hidden. A server that reports no `run` on its
 * threads (before v0.2.13) is not polled.
 */
const createCloudRunningThreads = (
  cloud: AssistantCloud,
  getOptions: () => { enabled: boolean; staleAfter: number | undefined },
): CloudRunningThreads => {
  let running = EMPTY;
  let supported = true;
  let fastUntil = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let polling = false;
  let pollFailing = false;
  let refreshPending = false;
  // When a run this session followed ended: a list read before that must not report its thread as running again.
  const settledAt = new Map<string, number>();
  // Off-page reads that failed, and the tick they failed on, so a thread whose read keeps failing is retried at a slower pace.
  const unlistedFailures = new Map<string, { count: number; at: number }>();
  // Where the last tick stopped reading the off-page threads.
  let unlistedCursor = 0;
  const listeners = new Set<() => void>();

  const pageHidden = () =>
    typeof document !== "undefined" && document.hidden === true;

  const pruneSettledAt = (now: number) => {
    for (const [id, at] of settledAt) {
      if (now - at > POLL_RUNNING_MS) settledAt.delete(id);
    }
  };

  const set = (next: ReadonlySet<string>) => {
    if (next.size === running.size && [...next].every((id) => running.has(id)))
      return;
    const started = running.size === 0;
    running = next;
    // The first running thread moves the next read up to the running pace.
    if (started && !polling) schedule();
    for (const listener of listeners) listener();
  };

  const record = (threads: readonly CloudThread[]) => {
    const now = Date.now();
    pruneSettledAt(now);
    if (!getOptions().enabled) {
      set(EMPTY);
      return;
    }
    const staleAfter = getOptions().staleAfter ?? DEFAULT_RUN_STALE_AFTER_MS;
    const next = new Set(running);
    for (const thread of threads) {
      if (thread.run === undefined) {
        supported = false;
        continue;
      }
      // The list read it, so a failed off-page read of it no longer counts.
      unlistedFailures.delete(thread.id);
      if (
        now - (settledAt.get(thread.id) ?? 0) > POLL_RUNNING_MS &&
        thread.run &&
        thread.run.last_heartbeat_ms_ago <
          runStaleAfterMs(staleAfter, thread.run.heartbeat_interval_ms)
      )
        next.add(thread.id);
      else next.delete(thread.id);
    }
    set(next);
  };

  const poll = async () => {
    if (pageHidden() || !getOptions().enabled) return;
    pruneSettledAt(Date.now());
    const { threads } = await cloud.threads.list({ limit: POLL_PAGE_SIZE });
    record(threads);
    if (pageHidden() || !getOptions().enabled) return;
    // A running thread that fell off the first page is read by itself until its run ends.
    const listed = new Set(threads.map((thread) => thread.id));
    const unlisted = [...running].filter((id) => !listed.has(id));
    if (unlisted.length === 0) return;
    // A read that failed waits before it is tried again, and one tick reads only a slice of the list, so the off-page reads stay bounded however many threads run.
    const due = unlisted.filter(
      (id) =>
        Date.now() - (unlistedFailures.get(id)?.at ?? 0) >= UNLISTED_RETRY_MS,
    );
    if (due.length === 0) return;
    const start = unlistedCursor % due.length;
    const batch = [...due.slice(start), ...due.slice(0, start)].slice(
      0,
      UNLISTED_READS_PER_TICK,
    );
    unlistedCursor = start + batch.length;
    const fetched = await Promise.all(
      batch.map((id) =>
        cloud.threads
          .get(id)
          // Only a thread Cloud no longer has is gone; any other failure leaves its state as it was.
          .catch((error: unknown) => {
            if (error instanceof CloudAPIError && error.status === 404) {
              return undefined;
            }
            console.warn(
              `[assistant-ui] Could not read cloud thread "${id}":`,
              error,
            );
            return null;
          }),
      ),
    );
    const gone = batch.filter((_, index) => fetched[index] === undefined);
    const failed = batch.filter((_, index) => fetched[index] === null);
    for (const [index, id] of batch.entries()) {
      if (fetched[index] !== null) {
        unlistedFailures.delete(id);
        continue;
      }
      unlistedFailures.set(id, {
        count: (unlistedFailures.get(id)?.count ?? 0) + 1,
        at: Date.now(),
      });
    }
    record(fetched.filter((thread) => thread != null));
    if (!getOptions().enabled) return;
    const unconfirmed = failed.filter(
      (id) => (unlistedFailures.get(id)?.count ?? 0) >= UNLISTED_MAX_FAILURES,
    );
    if (gone.length === 0 && unconfirmed.length === 0) return;
    const next = new Set(running);
    for (const id of gone) next.delete(id);
    for (const id of unconfirmed) {
      next.delete(id);
      unlistedFailures.delete(id);
    }
    set(next);
  };

  // A hidden page reads nothing, so it also holds no timer: the visible edge resumes the reads instead of every tick waking the tab to skip the request.
  const onVisibilityChange = () => {
    if (pageHidden()) {
      refreshPending = false;
      schedule();
      return;
    }
    if (polling) {
      refreshPending = true;
      return;
    }
    schedule(0);
  };

  function schedule(delay?: number) {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (!getOptions().enabled) {
      pollFailing = false;
      refreshPending = false;
      set(EMPTY);
      return;
    }
    if (listeners.size === 0 || !supported || pageHidden()) return;
    timer = setTimeout(
      () => {
        timer = undefined;
        if (!getOptions().enabled) {
          pollFailing = false;
          refreshPending = false;
          set(EMPTY);
          return;
        }
        if (polling || !supported || pageHidden()) return;
        polling = true;
        void poll()
          .then(() => {
            pollFailing = false;
          })
          .catch((error: unknown) => {
            if (!pollFailing) {
              pollFailing = true;
              console.warn(
                "[assistant-ui] Cloud running-threads poll failed:",
                error,
              );
            }
          })
          .finally(() => {
            polling = false;
            const immediate = refreshPending;
            refreshPending = false;
            schedule(immediate ? 0 : undefined);
          });
      },
      delay ??
        (running.size > 0 || Date.now() < fastUntil
          ? POLL_RUNNING_MS
          : POLL_IDLE_MS),
    );
  }

  return {
    getSnapshot: () => (getOptions().enabled ? running : EMPTY),
    subscribe: (listener) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        if (typeof document !== "undefined")
          document.addEventListener?.("visibilitychange", onVisibilityChange);
        schedule();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          if (typeof document !== "undefined")
            document.removeEventListener?.(
              "visibilitychange",
              onVisibilityChange,
            );
          refreshPending = false;
          schedule();
        }
      };
    },
    record,
    settled: (threadId) => {
      const now = Date.now();
      pruneSettledAt(now);
      settledAt.set(threadId, now);
      unlistedFailures.delete(threadId);
      if (!running.has(threadId)) return;
      const next = new Set(running);
      next.delete(threadId);
      set(next);
    },
    poke: () => {
      if (!getOptions().enabled) {
        set(EMPTY);
        return;
      }
      fastUntil = Date.now() + POKE_WINDOW_MS;
      if (!polling) schedule(POLL_RUNNING_MS);
    },
  };
};

const stores = new WeakMap<AssistantCloud, CloudRunningThreads>();
const optionGetters = new WeakMap<
  AssistantCloud,
  () => { enabled: boolean; staleAfter: number | undefined }
>();

/** The running-threads store of a cloud; `getOptions` of the latest adapter built on it wins. */
export const cloudRunningThreadsOf = (
  cloud: AssistantCloud,
  getOptions?: () => { enabled: boolean; staleAfter: number | undefined },
): CloudRunningThreads => {
  // An adapter without server runs never turns off the store of one that has them on the same cloud.
  if (getOptions && (getOptions().enabled || !optionGetters.has(cloud)))
    optionGetters.set(cloud, getOptions);
  let store = stores.get(cloud);
  if (!store) {
    store = createCloudRunningThreads(
      cloud,
      () =>
        optionGetters.get(cloud)?.() ?? {
          enabled: false,
          staleAfter: undefined,
        },
    );
    stores.set(cloud, store);
  }
  return store;
};
