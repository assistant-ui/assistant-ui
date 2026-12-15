import type {
  CloudMessagePersistence,
  CloudMessageRun,
  CloudMessageRunPhase,
  CloudRunState,
  CloudThreadRun,
} from "assistant-cloud";
import type { ThreadMessage } from "../../../types";

/** The `error.code` of a message whose run went `staleAfter` without a heartbeat before it finished. */
const RUN_STALE_ERROR_CODE = "run_stale";
const RUN_STALE_STATUS = {
  type: "incomplete",
  reason: "error",
  error: {
    code: RUN_STALE_ERROR_CODE,
    message: "This response was interrupted before it finished.",
  },
} as const;
/** The `error.code` of a message whose run another tab or session is still writing. */
const RUN_IN_PROGRESS_ERROR_CODE = "run_in_progress";
const runInProgressStatus = (staleInMs: number) => ({
  type: "incomplete" as const,
  reason: "error" as const,
  error: {
    code: RUN_IN_PROGRESS_ERROR_CODE,
    message: "Running in another tab…",
    stale_in_ms: staleInMs,
  },
});

/** The status a listed message shows for its run: none once the run ended. */
export const runStatusOf = (state: CloudRunState | undefined) =>
  state === undefined
    ? undefined
    : state.status === "stale"
      ? RUN_STALE_STATUS
      : runInProgressStatus(state.staleInMs);

export type LoadedThreadRun = {
  readonly run: CloudThreadRun | null;
  readonly sinceReadMs: number;
};

export const loadedThreadRunOf = (
  persistence: CloudMessagePersistence,
  threadId: string,
): LoadedThreadRun | undefined => {
  const read = persistence.threadRunOf(threadId);
  if (!read) return undefined;
  return {
    run: read.run,
    sinceReadMs: Math.max(0, Date.now() - read.readAt),
  };
};

// When a row carries the active thread run, evaluate the first-page run snapshot
// against its own `sinceReadMs` instead of adding page-1 elapsed time to a row
// that may have been listed on a later page.
export const rowRunStatusOf = (
  persistence: CloudMessagePersistence,
  row: { readonly id: string; readonly run?: CloudMessageRun | undefined },
  threadRun: LoadedThreadRun | undefined,
) =>
  runStatusOf(
    row.run?.status === "running" &&
      threadRun?.run &&
      row.id === threadRun.run.message_id
      ? persistence.runStateOf(threadRun.run, threadRun.sinceReadMs)
      : persistence.runStateOf(row.run),
  );

/**
 * The row a loaded thread opens on while a run is in progress in it: the
 * run's reply once stored, else the message it answers. So the newest run
 * stays current, also over a reply stored after it opened, such as a
 * superseded run's. Undefined when no fresh run is listed or that row did
 * not load; the newest row is then the head.
 */
export const runHeadRowOf = (
  persistence: CloudMessagePersistence,
  threadId: string,
  loaded: (rowId: string) => boolean,
): string | undefined => {
  const read = loadedThreadRunOf(persistence, threadId);
  if (!read?.run) return undefined;
  const state = persistence.runStateOf(read.run, read.sinceReadMs);
  if (state?.status !== "in-progress") return undefined;
  const row = read.run.message_id ?? read.run.parent_id;
  return row !== null && loaded(row) ? row : undefined;
};

export const endPhaseOf = (message: ThreadMessage): CloudMessageRunPhase => {
  const { status } = message;
  if (status?.type !== "incomplete") return "done";
  return status.reason === "cancelled"
    ? "cancelled"
    : status.reason === "error"
      ? "error"
      : "done";
};

export const runPhaseOf = (
  message: ThreadMessage,
  persistence: CloudMessagePersistence,
  key: string = message.id,
): CloudMessageRunPhase | undefined => {
  if (message.role !== "assistant") return undefined;
  if (message.status.type === "running") return "running";
  if (!persistence.hasOpenRun(key)) return undefined;
  return endPhaseOf(message);
};
