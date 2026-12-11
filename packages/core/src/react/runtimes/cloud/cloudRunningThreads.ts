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
  let refreshPending = false;
  // When a run this session followed ended: a list read before that must not report its thread as running again.
  const settledAt = new Map<string, number>();
  const listeners = new Set<() => void>();

  const pageHidden = () =>
    typeof document !== "undefined" && document.hidden === true;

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
      if (
        Date.now() - (settledAt.get(thread.id) ?? 0) > POLL_RUNNING_MS &&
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
    const { threads } = await cloud.threads.list({ limit: POLL_PAGE_SIZE });
    record(threads);
    if (pageHidden() || !getOptions().enabled) return;
    // A running thread that fell off the first page is read by itself until its run ends.
    const listed = new Set(threads.map((thread) => thread.id));
    const unlisted = [...running].filter((id) => !listed.has(id));
    if (unlisted.length === 0) return;
    const fetched = await Promise.all(
      unlisted.map((id) =>
        cloud.threads
          .get(id)
          // Only a thread Cloud no longer has is gone; any other failure leaves its state as it was.
          .catch((error) =>
            error instanceof CloudAPIError && error.status === 404
              ? undefined
              : null,
          ),
      ),
    );
    const gone = unlisted.filter((_, index) => fetched[index] === undefined);
    record(fetched.filter((thread) => thread != null));
    if (gone.length > 0 && getOptions().enabled) {
      const next = new Set(running);
      for (const id of gone) next.delete(id);
      set(next);
    }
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
      refreshPending = false;
      set(EMPTY);
      return;
    }
    if (listeners.size === 0 || !supported || pageHidden()) return;
    timer = setTimeout(
      () => {
        timer = undefined;
        if (!getOptions().enabled) {
          refreshPending = false;
          set(EMPTY);
          return;
        }
        if (polling || !supported || pageHidden()) return;
        polling = true;
        void poll()
          .catch(() => undefined)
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
      settledAt.set(threadId, Date.now());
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
