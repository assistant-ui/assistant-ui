import type { Unsubscribe } from "../../types/unsubscribe";
import type {
  ThreadRuntimeCore,
  ThreadRuntimeEventType,
} from "./thread-runtime-core";

export type ThreadListItemStatus = "archived" | "regular" | "new" | "deleted";

export type ThreadListItemCoreState = {
  readonly id: string;
  readonly remoteId: string | undefined;
  readonly externalId: string | undefined;

  readonly status: ThreadListItemStatus;
  readonly title?: string | undefined;
  readonly lastMessageAt?: Date | undefined;
  readonly custom?: Record<string, unknown> | undefined;

  readonly runtime?: ThreadRuntimeCore | undefined;
};

export type ThreadListRuntimeEvent = {
  readonly threadId: string;
  readonly type: ThreadRuntimeEventType;
};

export type ThreadListRuntimeCore = {
  /** Whether archived threads can be restored. Omission preserves support for custom cores that predate capability reporting. */
  readonly canUnarchive?: boolean;
  readonly isLoading: boolean;
  readonly loadError?: unknown;
  readonly switchError?:
    | { readonly threadId: string; readonly error: unknown }
    | undefined;
  readonly isLoadingMore?: boolean;
  readonly hasMore?: boolean;
  mainThreadId: string;
  newThreadId: string | undefined;

  threadIds: readonly string[];
  archivedThreadIds: readonly string[];

  readonly threadItems: Readonly<Record<string, ThreadListItemCoreState>>;

  getMainThreadRuntimeCore(): ThreadRuntimeCore;
  /** The thread's runtime, or undefined for an unknown thread or one without a runtime. */
  getThreadRuntimeCore(threadId: string): ThreadRuntimeCore | undefined;
  /**
   * Whether the list keeps the thread mounted, for a core built on a store
   * thread list whose items already say so. Without it, a thread is mounted
   * when `getThreadRuntimeCore` returns a runtime.
   */
  __internal_isThreadMounted?(threadId: string): boolean;

  /**
   * Whether the thread currently has a run in progress, including a run on a
   * thread that is not the main one. Implemented by thread lists that keep
   * runtimes alive for non-main threads, and they notify their subscribers
   * whenever the answer changes. A thread list that mounts only the main thread
   * leaves this undefined: its other threads have no runtime and so cannot be
   * running, and the main thread's run state is read from its runtime directly.
   *
   * @deprecated Experimental since 2026-08-03. Not scheduled for removal; the API may change in any release.
   */
  unstable_isThreadRunning?(threadId: string): boolean;

  /**
   * Lifecycle events from every thread this list keeps alive, including
   * threads that are not the main one. Implemented by thread lists that keep
   * runtimes alive for non-main threads. A thread list that mounts only the
   * main thread leaves this undefined: its other threads have no runtime and so
   * emit nothing, and the main thread's runtime is observed directly.
   *
   * @deprecated Experimental since 2026-09-01. Not scheduled for removal; the API may change in any release.
   */
  unstable_subscribeThreadEvents?(
    callback: (event: ThreadListRuntimeEvent) => void,
  ): Unsubscribe;

  getItemById(threadId: string): ThreadListItemCoreState | undefined;

  switchToThread(
    threadId: string,
    options?: { unarchive?: boolean },
  ): Promise<void>;
  switchToNewThread(): Promise<void>;

  getLoadThreadsPromise(): Promise<void>;
  reload?(): Promise<void>;
  reloadMainThread?(): Promise<void>;
  loadMore?(): Promise<void>;

  /**
   * Stops the thread's runtime and keeps it listed. Optional for a custom
   * thread list that predates it: the runtime calls `detach` when it is
   * absent. The built-in thread lists implement it by calling `detach`, so a
   * subclass that overrides only `detach` keeps working.
   */
  unmount?(threadId: string): Promise<void>;
  /**
   * @deprecated Use `unmount`. A thread list still implements it, as the
   * runtime falls back to it for a thread list without `unmount`.
   */
  detach(threadId: string): Promise<void>;
  rename(threadId: string, newTitle: string): Promise<void>;
  updateCustom?(
    threadId: string,
    custom: Record<string, unknown> | undefined,
  ): Promise<void>;
  archive(threadId: string): Promise<void>;
  unarchive(threadId: string): Promise<void>;
  delete(threadId: string): Promise<void>;

  initialize(
    threadId: string,
  ): Promise<{ remoteId: string; externalId: string | undefined }>;
  generateTitle(
    threadId: string,
    options?: { automatic?: boolean },
  ): Promise<void>;

  subscribe(callback: () => void): Unsubscribe;
};
