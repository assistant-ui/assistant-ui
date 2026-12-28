import { useEffect } from "react";
import type { AssistantClient } from "@assistant-ui/store";
import type { ThreadMessage } from "../../../types";
import { BaseThreadRuntimeCore } from "../../../runtime/base/base-thread-runtime-core";
import {
  getMessageRunState,
  isEmptyReply,
  type ThreadRunState,
} from "../../../runtime/utils/run-state";
import {
  threadRuntimeCoreOf,
  type ThreadRuntime,
} from "../../../runtime/api/thread-runtime";
import type {
  AssistantCloudThreadHistoryAdapter,
  CloudRunWriter,
} from "./AssistantCloudThreadHistoryAdapter";

const CHECKPOINT_INTERVAL_MS = 20_000;
const POLL_MIN_MS = 2_000;
const POLL_MAX_MS = 10_000;
// Past the moment the run would read as stale, so a quiet run turns stale on the next poll.
const POLL_STALE_MARGIN_MS = 500;
// A runtime writes its settled message right after the run ends; the tracker closes the lease itself only when that write never comes.
const SETTLE_GRACE_MS = 3_000;

type TrackedRun = {
  writer: CloudRunWriter;
  messageId: string;
  /** The persistence key of the message: its id, or its format-native message's id. */
  key: string;
  parent: ThreadMessage | undefined;
  stored: Promise<void>;
  /** The content the last checkpoint stored; undefined before the first, so a run joined with content already present is stored too. */
  checkpointed: ThreadMessage["content"] | undefined;
  settleTimer: ReturnType<typeof setTimeout> | undefined;
};

// The adapter hook runs once per mounted thread runtime while its client's `thread` is the main thread, so each tracker follows its own item's thread runtime.
const getOwnThread = (aui: AssistantClient) => {
  try {
    if (!aui.threadListItem.source) return undefined;
    const { id } = aui.threadListItem.getState();
    return aui.threads.__internal_getAssistantRuntime?.()?.threads.getById(id);
  } catch {
    return undefined;
  }
};

const readBranch = (thread: ThreadRuntime): readonly ThreadMessage[] => {
  try {
    return thread.getState().messages;
  } catch {
    return [];
  }
};

// Around the moment the run would cross staleAfter, and at least every POLL_MAX_MS while it is in progress.
const remainingTime = (message: ThreadMessage) => {
  const error = (message.status as { error?: { stale_in_ms?: unknown } }).error;
  return typeof error?.stale_in_ms === "number" ? error.stale_in_ms : 0;
};

type Poll = {
  messageId: string;
  replyKey: string | undefined;
  timer: ReturnType<typeof setTimeout> | undefined;
  updatedAt: number | undefined;
};

const findMessage = (
  thread: ThreadRuntime,
  messageId: string,
): ThreadMessage | undefined =>
  readBranch(thread).find((message) => message.id === messageId);

const isRemoteRun = (message: ThreadMessage) =>
  getMessageRunState(message) === "in-progress";

/**
 * Opens the thread's run lease as soon as a run starts, which the
 * persistence heartbeats, also while the tab is in the background; nothing
 * is stored yet. Checkpoints every 20 s store the reply once it has content
 * and update it after, and the runtime's own settled write lands on the same
 * row and ends the lease. A run that dies before its first write leaves no
 * message. A run superseded by a newer one still stores its reply, which the
 * server keeps as a branch beside the newer run's; a lease the persistence
 * lost (refused or unknown) gets no more writes.
 *
 * A thread whose last message is the user's reads `in-progress` while a
 * fresh thread lease answers it, and `interrupted` once none does
 * (`s.thread.runState`).
 *
 * Runtimes that persist through `withFormat` (the AI SDK) are covered when a
 * thread message maps to exactly one format-native message; their runtime
 * shows the loaded run state and re-reads the thread on refresh.
 */
export const useCloudRunLeases = (
  adapter: AssistantCloudThreadHistoryAdapter,
  aui: AssistantClient,
) => {
  useEffect(() => {
    // One handle for the tracker's life: it keeps its thread's runtime while that runtime stops, until this effect cleans up.
    const thread = getOwnThread(aui);
    if (!thread) return;
    let tracked: TrackedRun | undefined;
    let poll: Poll | undefined;
    let latestPoll: Poll | undefined;
    let disposed = false;
    let sawServerRun = false;

    const read = async (owner?: Poll) => {
      const canRead = () =>
        !disposed && (!owner || owner === poll) && !thread.getState().isRunning;
      if (!canRead()) return;
      if (await adapter.reloadFormatted(canRead)) {
        if (poll && canRead()) poll.updatedAt = undefined;
        return;
      }
      if (!canRead()) return;
      const repository = await adapter.load(canRead);
      if (!canRead()) return;
      if (poll) poll.updatedAt = undefined;
      thread.import(repository);
    };

    // One read at a time, so an older read never lands after a newer one.
    let reading = Promise.resolve();
    const refresh = (owner?: Poll) => {
      reading = reading.catch(() => undefined).then(() => read(owner));
      return reading;
    };

    const stopPolling = () => {
      if (poll) clearTimeout(poll.timer);
      poll = undefined;
    };

    const watch = (
      message: ThreadMessage,
      staleInMs: number,
      replyKey?: string,
    ) => {
      const same = poll?.messageId === message.id && poll.replyKey === replyKey;
      if (same && poll?.timer !== undefined) return;
      const updatedAt = same ? poll?.updatedAt : undefined;
      stopPolling();
      const delay = Math.min(
        POLL_MAX_MS,
        Math.max(POLL_MIN_MS, staleInMs + POLL_STALE_MARGIN_MS),
      );
      const current: Poll = {
        messageId: message.id,
        replyKey,
        updatedAt,
        timer: setTimeout(tick, delay),
      };
      latestPoll = poll = current;

      async function tick() {
        if (current !== poll) return;
        const result = await adapter
          .readRunState(
            message.id,
            () => current === poll,
            () => !disposed && current === latestPoll,
          )
          .catch(() => null);
        if (current !== poll) {
          if (!disposed && !poll && replyKey !== undefined) check();
          return;
        }
        if (result !== null || replyKey !== undefined) {
          const pending =
            replyKey !== undefined
              ? adapter.replyRunPending(message, replyKey)
              : result?.state?.status === "in-progress" &&
                (current.updatedAt === undefined ||
                  current.updatedAt === result.updatedAt);
          current.updatedAt = result?.updatedAt;
          if (!pending) await refresh(current).catch(() => undefined);
        }
        if (current !== poll) return;
        current.timer = undefined;
        check();
      }
    };

    let replyTimer: ReturnType<typeof setTimeout> | undefined;

    // The run answering the last message, when no reply on the branch shows it.
    const updateReplyState = (
      writer: CloudRunWriter,
      head: ThreadMessage | undefined,
      remoteRun: ThreadMessage | undefined,
    ) => {
      if (replyTimer !== undefined) {
        clearTimeout(replyTimer);
        replyTimer = undefined;
      }
      let state: ThreadRunState | undefined;
      if (remoteRun) watch(remoteRun, remainingTime(remoteRun));
      else if (
        poll &&
        (poll.replyKey === undefined ||
          poll.messageId !== head?.id ||
          poll.timer === undefined)
      )
        stopPolling();
      const { isRunning, isLoading } = thread.getState();
      if (head?.role === "user" && !isRunning && !isLoading) {
        const key = writer.keyOf(head);
        const run = adapter.replyRunOf(head, key);
        if (run?.status === "in-progress") {
          state = "in-progress";
          if (!remoteRun) watch(head, run.staleInMs, key ?? head.id);
          // Turns interrupted the moment the run would cross staleAfter, even between polls.
          replyTimer = setTimeout(check, run.staleInMs + POLL_STALE_MARGIN_MS);
        } else if (run !== undefined) {
          state = "interrupted";
        }
      }
      threadRuntimeCoreOf(thread)?.__internal_setReplyRunState?.(state);
    };

    const write = (run: TrackedRun, message: ThreadMessage) =>
      run.stored
        .then(() => run.writer.write(message, run.parent))
        .catch((error: unknown) => {
          console.warn("[assistant-ui] Cloud run checkpoint failed:", error);
        });

    const settle = (run: TrackedRun) => {
      if (run.settleTimer !== undefined) return;
      const settled = findMessage(thread, run.messageId);
      if (settled && settled.status?.type !== "running")
        run.writer.noteSettled?.(settled);
      run.settleTimer = setTimeout(() => {
        if (!run.writer.hasOpenRun(run.key)) return;
        const message = findMessage(thread, run.messageId);
        if (message && message.status?.type !== "running") {
          void write(run, message);
        }
      }, SETTLE_GRACE_MS);
    };

    let scanned: readonly ThreadMessage[] = [];
    let remoteIndex = 0;
    const findRemoteRun = (branch: readonly ThreadMessage[]) => {
      if (!(threadRuntimeCoreOf(thread) instanceof BaseThreadRuntimeCore))
        return branch.find(isRemoteRun);
      if (branch === scanned) return branch[remoteIndex];

      const previous = scanned;
      scanned = branch;
      let index = 0;
      while (index < branch.length && branch[index] === previous[index]) {
        if (index === remoteIndex) return branch[index];
        index++;
      }
      while (index < branch.length && !isRemoteRun(branch[index]!)) index++;
      remoteIndex = index;
      return branch[index];
    };

    const check = () => {
      const writer = adapter.getRunWriter();
      if (!writer) return;
      const branch = readBranch(thread);
      const head = branch.at(-1);
      const remoteRun = findRemoteRun(branch);
      updateReplyState(writer, head, remoteRun);
      // The backend holds the lease and stores the reply.
      if (adapter.serverRuns) {
        const { isRunning } = thread.getState();
        if (isRunning !== sawServerRun) adapter.noteServerRun(isRunning);
        sawServerRun = isRunning;
        return;
      }
      const parent = branch.at(-2);
      if (tracked && tracked.messageId !== head?.id) {
        const from = tracked.messageId;
        // AG-UI replaces its placeholder with the backend's message once the reply starts, and may hang it under another parent when the agent's history skipped an empty message; the stored row keeps its place.
        if (
          head?.role === "assistant" &&
          head.status?.type === "running" &&
          tracked.settleTimer === undefined &&
          !branch.some((message) => message.id === from)
        ) {
          const toKey = tracked.writer.keyOf(head);
          if (toKey !== undefined) {
            const fromKey = tracked.key;
            const { writer } = tracked;
            tracked.messageId = head.id;
            tracked.key = toKey;
            if (toKey !== fromKey)
              tracked.stored = tracked.stored.then(() =>
                writer.rename(fromKey, toKey),
              );
            return;
          }
        }
        settle(tracked);
      }
      if (!head || head.role !== "assistant") return;
      if (head.status.type !== "running") {
        if (tracked?.messageId === head.id) settle(tracked);
        return;
      }
      if (tracked?.messageId === head.id) return;
      const key = writer.keyOf(head);
      // A formatted row is chained under its parent's row, so the store waits for the runtime to store the prompt.
      if (key === undefined || writer.canStore?.(parent) === false) return;
      const run: TrackedRun = {
        writer,
        messageId: head.id,
        key,
        parent,
        checkpointed: undefined,
        settleTimer: undefined,
        stored: writer.begin(head, parent).then(
          () => undefined,
          (error: unknown) => {
            console.warn("[assistant-ui] Could not open the run lease:", error);
          },
        ),
      };
      tracked = run;
    };

    const checkpoint = setInterval(() => {
      const run = tracked;
      if (!run || !run.writer.hasOpenRun(run.key)) return;
      const message = findMessage(thread, run.messageId);
      if (!message || message.status?.type !== "running") return;
      if (message.content === run.checkpointed) return;
      if (isEmptyReply(message)) return;
      run.checkpointed = message.content;
      void write(run, message);
    }, CHECKPOINT_INTERVAL_MS);

    const core = threadRuntimeCoreOf(thread);
    const unregisterRefresh = core?.__internal_registerRunRefresh?.(() =>
      refresh(),
    );
    const unsubscribe = thread.subscribe(check);
    check();
    return () => {
      disposed = true;
      unsubscribe();
      stopPolling();
      unregisterRefresh?.();
      core?.__internal_setReplyRunState?.(undefined);
      if (replyTimer !== undefined) clearTimeout(replyTimer);
      clearInterval(checkpoint);
      if (tracked?.settleTimer !== undefined) clearTimeout(tracked.settleTimer);
    };
  }, [adapter, aui]);
};
