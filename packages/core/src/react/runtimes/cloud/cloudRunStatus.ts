import type {
  CloudMessagePersistence,
  CloudMessageRunPhase,
  CloudRunState,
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

export const loadedThreadRunOf = (
  persistence: CloudMessagePersistence,
  threadId: string,
) => {
  const read = persistence.threadRunOf(threadId);
  return {
    run: read?.run,
    sinceReadMs: read ? Math.max(0, Date.now() - read.readAt) : 0,
  };
};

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
  const { run, sinceReadMs } = loadedThreadRunOf(persistence, threadId);
  if (!run) return undefined;
  const state = persistence.runStateOf(run, sinceReadMs);
  if (state?.status !== "in-progress") return undefined;
  const row = run.message_id ?? run.parent_id;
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
