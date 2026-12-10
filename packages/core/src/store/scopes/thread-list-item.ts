import type {
  ThreadListItemGenerateTitleOptions,
  ThreadListItemRuntime,
} from "../../runtime/api/thread-list-item-runtime";
import type { ThreadListItemStatus } from "../../runtime/interfaces/thread-list-runtime-core";

export type ThreadListItemState = {
  readonly id: string;
  readonly remoteId: string | undefined;
  readonly externalId: string | undefined;
  readonly title?: string | undefined;
  readonly lastMessageAt?: Date | undefined;
  readonly status: ThreadListItemStatus;
  readonly custom?: Record<string, unknown> | undefined;
  /**
   * Whether this thread has a run in progress, including a run that continues
   * after the user switches to another thread. A thread list that mounts only
   * the open thread has no runtime to run the others, so they read as not
   * running rather than as unknown.
   */
  readonly isRunning: boolean;
  /**
   * Whether the thread list keeps this thread mounted: its messages are in
   * memory and it can run.
   */
  readonly isMounted: boolean;
};

export type ThreadListItemMethods = {
  getState(): ThreadListItemState;
  switchTo(options?: { unarchive?: boolean }): void;
  rename(newTitle: string): void;
  updateCustom(custom: Record<string, unknown> | undefined): void;
  archive(): void;
  unarchive(): void;
  delete(): void;
  generateTitle(options?: ThreadListItemGenerateTitleOptions): void;
  initialize(): Promise<{ remoteId: string; externalId: string | undefined }>;
  /**
   * Stops this thread's runtime and keeps it listed. A `threads.getById(id)`
   * handle made after that resolves to the empty thread until you switch to
   * the thread again; a handle that already resolved keeps the runtime it had.
   * On a thread list that mounts several threads (`useLocalRuntime`,
   * `useRemoteThreadListRuntime`, `RemoteThreadList`, and `AISDKThreads` with
   * `cloud`), unmounting the main thread first switches to a new thread, and
   * the new thread stays mounted. A thread list that keeps only its main
   * thread mounted (`useExternalStoreRuntime`, a single thread such as
   * `AISDKChat`, and `AISDKThreads` without `cloud`) does nothing here.
   */
  unmount(): void;
  /** @deprecated Use `unmount()`. */
  detach(): void;
  __internal_getRuntime?(): ThreadListItemRuntime;
};

export type ThreadListItemMeta = {
  source: "threads";
  query:
    | { type: "main" }
    | { type: "id"; id: string }
    | { type: "index"; index: number; archived?: boolean };
};

export type ThreadListItemEvents = {
  /**
   * @deprecated Use `threads.selectionChanged` instead; its `threadId` is the
   * newly selected thread. Inside a per-item `threadListItem` scope, filter by
   * `threadId === threadListItem.id` to reproduce the per-item delivery. Kept
   * for backward compatibility.
   */
  "threadListItem.switchedTo": { threadId: string };
  /**
   * @deprecated Use `threads.selectionChanged` instead; its
   * `previousThreadId` is the thread that was switched away from. Kept for
   * backward compatibility.
   */
  "threadListItem.switchedAway": { threadId: string };
};

export type ThreadListItemClientSchema = {
  methods: ThreadListItemMethods;
  meta: ThreadListItemMeta;
  events: ThreadListItemEvents;
};
