import type { ThreadMessage } from "../../types/message";
import type { AssistantRuntime } from "../../runtime/api/assistant-runtime";
import type { AssistantStream } from "assistant-stream";
import type { ThreadHistoryAdapter } from "../../adapters/thread-history";
import type { AttachmentAdapter } from "../../adapters/attachment";
import type { FeedbackAdapter } from "../../adapters/feedback";
import type { ModelContextProvider } from "../../model-context/types";

/* oxlint-disable typescript/no-explicit-any -- structural stand-in for ComponentType without depending on react types */
type RemoteThreadListProviderProps = { children?: any };

export type RemoteThreadListProviderComponent =
  | ((props: RemoteThreadListProviderProps) => any)
  | (new (props: RemoteThreadListProviderProps) => any);
/* oxlint-enable typescript/no-explicit-any */

export type RemoteThreadInitializeResponse = {
  remoteId: string;
  externalId?: string | undefined;
};

export type RemoteThreadMetadata = {
  readonly status: "regular" | "archived";
  readonly remoteId: string;
  readonly externalId?: string | undefined;
  readonly title?: string | undefined;
  readonly lastMessageAt?: Date | undefined;
  readonly custom?: Record<string, unknown> | undefined;
};

/**
 * The remote ids of the threads a backend reports as running, whether or
 * not this session has them mounted. `getSnapshot` returns the same set
 * until it changes.
 */
export type RemoteThreadListRunningStore = {
  getSnapshot(): ReadonlySet<string>;
  subscribe(listener: () => void): () => void;
};

export type RemoteThreadListResponse = {
  threads: RemoteThreadMetadata[];
  nextCursor?: string | undefined;
};

export type RemoteThreadListPageOptions = {
  after?: string | undefined;
};

export type RuntimeAdapters = {
  modelContext?: ModelContextProvider | undefined;
  history?: ThreadHistoryAdapter | undefined;
  attachments?: AttachmentAdapter | undefined;
  feedback?: FeedbackAdapter | undefined;
};

export type RemoteThreadListAdapter = {
  list(params?: RemoteThreadListPageOptions): Promise<RemoteThreadListResponse>;

  rename(remoteId: string, newTitle: string): Promise<void>;
  updateCustom?(
    remoteId: string,
    custom: Record<string, unknown> | undefined,
  ): Promise<void>;
  archive(remoteId: string): Promise<void>;
  /**
   * Restores an archived thread. Omit it when the backend cannot unarchive:
   * switching to an archived thread then opens it as archived, and an explicit
   * unarchive rejects.
   */
  unarchive?(remoteId: string): Promise<void>;
  delete(remoteId: string): Promise<void>;
  /**
   * Creates a thread with draft metadata passed in `options.custom`. Draft
   * metadata reaches the backend only through this call, so an adapter that
   * ignores `options.custom` drops it on the next `list()`.
   */
  initialize(
    threadId: string,
    options?: { custom?: Record<string, unknown> | undefined },
  ): Promise<RemoteThreadInitializeResponse>;
  /**
   * Generates a title for the thread and streams it back.
   *
   * Called automatically once the first message settles and, if the thread still has no title, again after its first run ends (completion, error, or cancellation). A backend that titles the thread asynchronously may keep the stream open until its title is ready.
   *
   * The runtime shows the streamed title but does not store it, so the
   * generation persists the title itself, and the returned stream must not
   * complete before that write has landed. Concurrent generations are
   * ordered by stream completion, and a run whose write outlives its stream
   * can overwrite a newer title.
   */
  generateTitle(
    remoteId: string,
    unstable_messages: readonly ThreadMessage[],
  ): Promise<AssistantStream>;
  fetch(threadId: string): Promise<RemoteThreadMetadata>;

  /**
   * Identity of the backing store this adapter talks to. On the
   * `RemoteThreadList` client, two adapter objects with the same `storeKey`
   * share in-flight mutations and optimistic list state. When omitted, the
   * adapter object itself is the identity, so a new object is treated as a
   * different store. The client records the key when it loads the list and
   * compares later adapters against that recorded value.
   *
   * A matching thread id never implies a shared store. Set this when the app
   * recreates the adapter for the same backend, and derive it from every value
   * that scopes the store (account, workspace, endpoint) so a real store change
   * yields a different key. A constant key carries the previous store's
   * optimistic state and queued mutations into the new one. A thread that is
   * still being created for its first message when the adapter is replaced
   * is not created on a replacement that declares a different key.
   *
   * `useRemoteThreadListRuntime` ignores this when it mounts with an adapter
   * that has `unstable_Provider`, because that runtime runs on the deprecated
   * class core.
   */
  storeKey?: string | undefined;

  /**
   * The account or workspace the adapter works on behalf of; the Cloud adapter
   * fills it in from its `scopeId`. A thread that is still being created for
   * its first message when the adapter is replaced is created on the
   * replacement only if both adapters have the same scope.
   *
   * @internal
   */
  __internal_scopeId?: string | undefined;

  /**
   * Optional React component wrapped around each active thread, an older face of `unstable_useAdapters` for injecting per-thread adapters such as history or attachments. A component that only wraps `children` in `RuntimeAdapterProvider` migrates by returning those adapters from `unstable_useAdapters`.
   *
   * `useRemoteThreadListRuntime` renders this component only when the adapter it mounts with has one, and that runtime then runs on the deprecated `RemoteThreadListThreadListRuntimeCore` instead of the `RemoteThreadList` client; it renders each later adapter's provider and synthesizes a `RuntimeAdapterProvider` from `unstable_useAdapters` for a later adapter without one. A hook that mounts with an adapter without this component calls `unstable_useAdapters` for every later adapter and ignores this component. The `RemoteThreadList` store entry ignores it.
   *
   * The Provider must render `children` on its first commit; deferring them
   * behind a loading state, a Suspense boundary, or a `useEffect`-gated render
   * is unsupported and leaves thread context unavailable to downstream
   * consumers. Load data inside an always-mounted child instead.
   *
   * @deprecated Return the adapters from `unstable_useAdapters` instead. `unstable_Provider` will be removed in a future minor release of `@assistant-ui/core`.
   */
  unstable_Provider?: RemoteThreadListProviderComponent | undefined;

  /**
   * Hook the `RemoteThreadList` store entry calls once per mounted thread
   * body (the main-thread slot by default; every started thread with
   * `backgroundThreads`), then provides to the `thread` factory. This is not
   * mounted per listed thread. `useRemoteThreadListRuntime` also calls it
   * except while it renders `unstable_Provider`. Resolve `threadListItem` lazily on
   * each adapter call; do not capture it at hook mount. The hook must keep a
   * stable hook count across adapter swaps; a different count throws.
   * Memoize the returned object.
   *
   * Per-thread history also requires the `thread` factory to be keyed by
   * thread id (`withKey(id, thread(...))`). History loaders such as
   * `useExternalHistory` run once per mount; an unkeyed factory keeps one
   * instance across switches and the next thread's messages never load.
   *
   * @deprecated Experimental since 2026-08-18. Not scheduled for removal; the API may change in any release.
   */
  unstable_useAdapters?: (() => RuntimeAdapters | null | undefined) | undefined;

  /**
   * Threads the backend runs outside this session. The `RemoteThreadList`
   * client subscribes while it is mounted and reports a listed thread as
   * `isRunning` while its remote id is in the set, also when the thread is
   * not mounted.
   *
   * @deprecated Experimental since 2026-12-10. Not scheduled for removal; the API may change in any release.
   */
  unstable_runningThreads?: RemoteThreadListRunningStore | undefined;
};

export type RemoteThreadListOptions = {
  runtimeHook: () => AssistantRuntime;

  /**
   * The adapter reference should remain stable across renders. Replacing it with a different backing store reloads the list and drops cached threads that are not in the replacement page. On the RemoteThreadList client, adapters with the same `storeKey` keep in-flight mutations; without `storeKey`, a new object is a different store and in-flight mutations are cancelled.
   */
  adapter: RemoteThreadListAdapter;

  /**
   * When provided, the runtime starts on this thread instead of creating a
   * new empty thread. Useful for URL-based routing (e.g. `/chat/[threadId]`)
   * where the initial thread is known at mount time.
   *
   * @deprecated Use `threadId` instead, which also reacts to subsequent changes.
   */
  initialThreadId?: string | undefined;

  /**
   * The current thread ID to display. When this value changes, the runtime
   * automatically switches to the specified thread. Set to `undefined` to
   * switch to a new thread.
   */
  threadId?: string | undefined;

  /**
   * Called whenever the runtime changes the active thread's canonical (remote)
   * ID, so the value can be treated as a managed/controlled variable (e.g.
   * synced to a URL query param). Changes initiated by the controlled
   * `threadId` option are not echoed back. Together these options form the
   * controlled pattern: `threadId` in, `onThreadIdChange` out.
   *
   * Only the settled remote ID is emitted: while a freshly created thread is
   * still optimistic (no remote ID yet) the value is `undefined`, and the real
   * ID is emitted once the thread is initialized. The transient local ID is
   * never surfaced.
   */
  onThreadIdChange?: ((threadId: string | undefined) => void) | undefined;

  /**
   * When true, if this runtime is used inside another RemoteThreadListRuntime,
   * it becomes a no-op and simply calls the runtimeHook directly.
   * This allows wrapping runtimes that internally use RemoteThreadListRuntime.
   */
  allowNesting?: boolean | undefined;

  /**
   * When true (the default), every thread the user visits stays mounted for
   * the client's lifetime: runs continue in the background, per-item
   * `isRunning` stays live, and each visited body keeps its own runtime and
   * connections. When false, only the active thread is mounted; switching
   * away unmounts the previous body and releases its runtime, and switching
   * back mounts a fresh one. Use false when each mounted thread opens
   * connections that count against the browser's per-origin limit (e.g. one
   * or more SSE streams per thread). Fixed at mount.
   */
  backgroundThreads?: boolean | undefined;
};
