import type { Unsubscribe } from "../../types/unsubscribe";
import {
  LazyMemoizeSubject,
  NestedSubscriptionSubject,
  SKIP_UPDATE,
  ShallowMemoizeSubject,
} from "../../subscribable/subscribable";
import { shallowEqual } from "../../utils/shallowEqual";
import type {
  ThreadListRuntimeCore,
  ThreadListRuntimeEvent,
} from "../interfaces/thread-list-runtime-core";
import {
  type ThreadListItemRuntime,
  ThreadListItemRuntimeImpl,
  type ThreadListItemRuntimeState,
  type ThreadListItemStateBinding,
} from "./thread-list-item-runtime";
import {
  type ThreadListItemRuntimeBinding,
  type ThreadRuntime,
  type ThreadRuntimeCoreBinding,
  ThreadRuntimeImpl,
} from "./thread-runtime";
import { EMPTY_THREAD_CORE } from "../../runtimes/remote-thread-list/empty-thread-core";

const RESOLVED_PROMISE = Promise.resolve();
const NOOP_UNSUBSCRIBE = () => {};

export type ThreadListState = {
  /** Whether the thread list supports restoring archived threads. */
  readonly canUnarchive: boolean;
  readonly mainThreadId: string;
  readonly newThreadId: string | undefined;
  readonly threadIds: readonly string[];
  readonly archivedThreadIds: readonly string[];
  readonly isLoading: boolean;
  /** The error thrown by the most recent thread list load that failed, cleared when a later load starts. */
  readonly loadError: unknown;
  /** The most recent thread switch that failed: the id it was asked to open and the error it threw. Cleared when a later switch starts or that thread opens. A switch to a controlled `threadId` is retried when the browser comes back online or the tab becomes visible. */
  readonly switchError:
    | { readonly threadId: string; readonly error: unknown }
    | undefined;
  readonly isLoadingMore: boolean;
  readonly hasMore: boolean;
  readonly threadItems: Readonly<
    Record<
      string,
      Omit<
        ThreadListItemRuntimeState,
        "isMain" | "threadId" | "isRunning" | "isMounted"
      >
    >
  >;
};

export type ThreadListRuntime = {
  getState(): ThreadListState;

  subscribe(callback: () => void): Unsubscribe;

  readonly main: ThreadRuntime;
  getById(threadId: string): ThreadRuntime;

  readonly mainItem: ThreadListItemRuntime;
  getItemById(threadId: string): ThreadListItemRuntime;
  getItemByIndex(idx: number): ThreadListItemRuntime;
  getArchivedItemByIndex(idx: number): ThreadListItemRuntime;

  switchToThread(
    threadId: string,
    options?: { unarchive?: boolean },
  ): Promise<void>;
  switchToNewThread(): Promise<void>;

  /**
   * Observes lifecycle events on every thread this list keeps alive, so an
   * event that fires while its thread is not selected stays observable. Thread
   * lists that mount only the main thread never emit; their main thread's
   * runtime is observed directly.
   *
   * @deprecated Experimental since 2026-09-01. Not scheduled for removal; the API may change in any release.
   */
  unstable_subscribeThreadEvents(
    callback: (event: ThreadListRuntimeEvent) => void,
  ): Unsubscribe;

  getLoadThreadsPromise(): Promise<void>;
  reload(): Promise<void>;
  /**
   * Refetches the open thread's remote state, for state that changed out of
   * band and so never reached the stream. When the runtime declares the
   * in-place capability (`unstable_refetchThread`), composer drafts survive,
   * existing messages stay rendered during the refetch, and the promise
   * settles with the refetch, rejecting if it fails; that runtime also owns
   * what happens to a run in progress, since this does not stop one. Runtimes
   * without the capability have their hook remounted instead, which discards
   * unsent composer input and ends any run, and the promise resolves once the
   * new runtime attaches. A thread that has not been sent yet is left alone.
   */
  reloadMainThread(): Promise<void>;
  loadMore(): Promise<void>;
};

const getThreadListState = (
  threadList: ThreadListRuntimeCore,
): ThreadListState => {
  return {
    canUnarchive: threadList.canUnarchive ?? true,
    mainThreadId: threadList.mainThreadId,
    newThreadId: threadList.newThreadId,
    threadIds: threadList.threadIds,
    archivedThreadIds: threadList.archivedThreadIds,
    isLoading: threadList.isLoading,
    loadError: threadList.loadError,
    switchError: threadList.switchError,
    isLoadingMore: threadList.isLoadingMore ?? false,
    hasMore: threadList.hasMore ?? false,
    threadItems: threadList.threadItems,
  };
};

export const getThreadListItemState = (
  threadList: ThreadListRuntimeCore,
  threadId: string | undefined,
): ThreadListItemRuntimeState | SKIP_UPDATE => {
  if (threadId === undefined) return SKIP_UPDATE;

  const threadData = threadList.getItemById(threadId);
  if (!threadData) return SKIP_UPDATE;
  return {
    id: threadData.id,
    remoteId: threadData.remoteId,
    externalId: threadData.externalId,
    title: threadData.title,
    status: threadData.status,
    lastMessageAt: threadData.lastMessageAt,
    custom: threadData.custom,
    isMain: threadData.id === threadList.mainThreadId,
    isRunning: threadList.unstable_isThreadRunning?.(threadData.id) ?? false,
    isMounted:
      threadList.__internal_isThreadMounted?.(threadData.id) ??
      threadList.getThreadRuntimeCore(threadData.id) !== undefined,
  };
};

export type ThreadListRuntimeCoreBinding = ThreadListRuntimeCore;

export class ThreadListRuntimeImpl implements ThreadListRuntime {
  private _getState;
  private _stateBinding: LazyMemoizeSubject<ThreadListState, object>;
  private _core: ThreadListRuntimeCoreBinding;
  private _runtimeFactory: new (
    binding: ThreadRuntimeCoreBinding,
    threadListItemBinding: ThreadListItemRuntimeBinding,
  ) => ThreadRuntime;

  constructor(
    _core: ThreadListRuntimeCoreBinding,
    _runtimeFactory: new (
      binding: ThreadRuntimeCoreBinding,
      threadListItemBinding: ThreadListItemRuntimeBinding,
    ) => ThreadRuntime = ThreadRuntimeImpl,
  ) {
    this._core = _core;
    this._runtimeFactory = _runtimeFactory;
    const stateBinding = new LazyMemoizeSubject({
      path: {},
      getState: () => getThreadListState(_core),
      subscribe: (callback) => _core.subscribe(callback),
    });

    this._getState = stateBinding.getState.bind(stateBinding);
    this._stateBinding = stateBinding;

    // A switch can synchronously dispatch a retained tool response. Its item
    // and runtime must change together, regardless of subscription order.
    let lastItem: ThreadListItemRuntimeState | undefined;
    const selection = new ShallowMemoizeSubject({
      path: {},
      getState: () => {
        const item = getThreadListItemState(_core, _core.mainThreadId);
        if (item === SKIP_UPDATE) return SKIP_UPDATE;
        if (!lastItem || !shallowEqual(lastItem, item)) lastItem = item;
        return { item: lastItem, runtime: _core.getMainThreadRuntimeCore() };
      },
      subscribe: (callback) => _core.subscribe(callback),
    });

    this._mainThreadListItemRuntime = new ThreadListItemRuntimeImpl(
      {
        path: {
          ref: `threadItems[main]`,
          threadSelector: { type: "main" },
        },
        getState: () => selection.getState().item,
        subscribe: (callback) => {
          let current = selection.getState().item;
          return selection.subscribe(() => {
            const next = selection.getState().item;
            if (next === current) return;
            current = next;
            callback();
          });
        },
      },
      this._core,
    );

    this.main = new _runtimeFactory(
      new NestedSubscriptionSubject({
        path: {
          ref: "threads.main",
          threadSelector: { type: "main" },
        },
        getState: () => selection.getState().runtime,
        subscribe: (callback) => selection.subscribe(callback),
      }),
      this._mainThreadListItemRuntime,
    );

    this.__internal_bindMethods();
  }

  protected __internal_bindMethods() {
    this.switchToThread = this.switchToThread.bind(this);
    this.switchToNewThread = this.switchToNewThread.bind(this);
    this.unstable_subscribeThreadEvents =
      this.unstable_subscribeThreadEvents.bind(this);
    this.getLoadThreadsPromise = this.getLoadThreadsPromise.bind(this);
    this.reload = this.reload.bind(this);
    this.reloadMainThread = this.reloadMainThread.bind(this);
    this.loadMore = this.loadMore.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);
    this.getById = this.getById.bind(this);
    this.getItemById = this.getItemById.bind(this);
    this.getItemByIndex = this.getItemByIndex.bind(this);
    this.getArchivedItemByIndex = this.getArchivedItemByIndex.bind(this);
  }

  public switchToThread(
    threadId: string,
    options?: { unarchive?: boolean },
  ): Promise<void> {
    return this._core.switchToThread(threadId, options);
  }

  public switchToNewThread(): Promise<void> {
    return this._core.switchToNewThread();
  }

  /** @deprecated Experimental since 2026-09-01. Not scheduled for removal; the API may change in any release. */
  public unstable_subscribeThreadEvents(
    callback: (event: ThreadListRuntimeEvent) => void,
  ): Unsubscribe {
    return (
      this._core.unstable_subscribeThreadEvents?.(callback) ?? NOOP_UNSUBSCRIBE
    );
  }

  public getLoadThreadsPromise(): Promise<void> {
    return this._core.getLoadThreadsPromise();
  }

  public reload(): Promise<void> {
    return this._core.reload?.() ?? RESOLVED_PROMISE;
  }

  public reloadMainThread(): Promise<void> {
    return this._core.reloadMainThread?.() ?? RESOLVED_PROMISE;
  }

  public loadMore(): Promise<void> {
    return this._core.loadMore?.() ?? RESOLVED_PROMISE;
  }

  public getState(): ThreadListState {
    return this._getState();
  }

  public subscribe(callback: () => void): Unsubscribe {
    return this._stateBinding.subscribe(callback);
  }

  private _mainThreadListItemRuntime;

  public readonly main: ThreadRuntime;

  public get mainItem() {
    return this._mainThreadListItemRuntime;
  }

  private _createItemStateBinding(
    threadId: string,
  ): ThreadListItemStateBinding {
    if (!this._core.getItemById(threadId))
      throw new Error(`Thread "${threadId}" not found.`);
    return new ShallowMemoizeSubject({
      path: {
        ref: `threadItems[threadId=${threadId}]`,
        threadSelector: { type: "threadId", threadId },
      },
      getState: () => {
        return getThreadListItemState(this._core, threadId);
      },
      subscribe: (callback) => this._core.subscribe(callback),
    });
  }

  public getById(threadId: string) {
    let resolved = false;
    return new this._runtimeFactory(
      new NestedSubscriptionSubject({
        path: {
          ref: `threads[threadId=${JSON.stringify(threadId)}]`,
          threadSelector: { type: "threadId", threadId },
        },
        // A thread without a runtime resolves to the empty thread, and once resolved, a handle keeps the runtime it had instead, as when its thread is detached or leaves the list.
        // An unknown thread throws before this runs, from the item binding below.
        getState: () => {
          const runtime = this._core.getThreadRuntimeCore(threadId);
          if (runtime === undefined && resolved) return SKIP_UPDATE;
          resolved = true;
          return runtime ?? EMPTY_THREAD_CORE;
        },
        subscribe: (callback) => this._core.subscribe(callback),
      }),
      this._createItemStateBinding(threadId),
    );
  }

  public getItemByIndex(idx: number) {
    return new ThreadListItemRuntimeImpl(
      new ShallowMemoizeSubject({
        path: {
          ref: `threadItems[${idx}]`,
          threadSelector: { type: "index", index: idx },
        },
        getState: () => {
          return getThreadListItemState(this._core, this._core.threadIds[idx]);
        },
        subscribe: (callback) => this._core.subscribe(callback),
      }),
      this._core,
    );
  }

  public getArchivedItemByIndex(idx: number) {
    return new ThreadListItemRuntimeImpl(
      new ShallowMemoizeSubject({
        path: {
          ref: `archivedThreadItems[${idx}]`,
          threadSelector: { type: "archiveIndex", index: idx },
        },
        getState: () => {
          return getThreadListItemState(
            this._core,
            this._core.archivedThreadIds[idx],
          );
        },
        subscribe: (callback) => this._core.subscribe(callback),
      }),
      this._core,
    );
  }

  public getItemById(threadId: string) {
    return new ThreadListItemRuntimeImpl(
      this._createItemStateBinding(threadId),
      this._core,
    );
  }
}
