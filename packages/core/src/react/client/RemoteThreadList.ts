import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { resource, withKey, type ResourceElement } from "@assistant-ui/tap";
import type { ClientOutput } from "@assistant-ui/store";
import { useForwardingClient } from "@assistant-ui/store/internal";
import {
  useAssistantClientDestroySignal,
  useIsServerRender,
} from "@assistant-ui/store/internal";
import {
  attachTransformScopes,
  Derived,
  useAssistantContextProvider,
  useAssistantContextValue,
  useAssistantClientRef,
  useClientLookup,
  useClientResource,
  useConfiguredAui,
} from "@assistant-ui/store/client";
import { isDevelopment } from "../../store/internal";
import {
  useThreadListItemSelectionEvents,
  useThreadSelectionEvents,
} from "../../store/clients/thread-selection-events";
import { OptimisticState } from "../../runtimes/remote-thread-list/optimistic-state";
import { ThreadMutationQueue } from "../../runtimes/remote-thread-list/thread-mutation-queue";
import {
  applyInitialThreadPage,
  appendThreadPage,
  createEmptyRemoteThreadState,
  deleteThreadReducer,
  getThreadData,
  mergeFetchedThread,
  reconcileInitializedThread,
  promoteNewThreadReducer,
  updateStatusReducer,
  type RemoteThreadData,
  type RemoteThreadState,
  seedDraftThread,
  seedNewThread,
  statusSnapshot,
} from "../../runtimes/remote-thread-list/remote-thread-state";
import type {
  RemoteThreadInitializeResponse,
  RemoteThreadListAdapter,
  RemoteThreadListResponse,
} from "../../runtimes/remote-thread-list/types";
import { ThreadListAdapterChangedError } from "../../runtimes/remote-thread-list/adapter-changed";
import { ThreadListDestroyedError } from "../../runtimes/remote-thread-list/thread-list-destroyed";
import type { ThreadListItemCoreState } from "../../runtime/interfaces/thread-list-runtime-core";
import type { ThreadMessage } from "../../types/message";
import { handleThreadListAction } from "../../utils/handle-thread-list-action";
import { useAfterStateCommit } from "../../store/runtime-clients/useAfterStateCommit";
import {
  createThreadLifetimes,
  inMemoryThreadListTransformScopes,
  OwnedThread,
  type InMemoryThreadListProps,
} from "./InMemoryThreadList";
import { AdaptedRemoteThread } from "./AdaptedRemoteThread";
import { runThreadRemoval } from "./remote-thread-list-mutation";
import {
  applyTitleStream,
  isTitleSourceMessage,
} from "../../runtimes/remote-thread-list/title";
import {
  clearThreadTitleState,
  finishThreadTitleRename,
  runThreadTitleGeneration,
  startThreadTitleRename,
  type ThreadTitleState,
} from "../../runtimes/remote-thread-list/title-generation";
import { generateId } from "../../utils/id";
import { invokeUserCallback } from "../../utils/invoke-user-callback";
import { isSilentRuntimeAction } from "../../utils/silent-runtime-action";

const RESOLVED_PROMISE = Promise.resolve();

const EMPTY_LIST = createEmptyRemoteThreadState();

// With no `document` (Ink, React Native) a client is taken for a server render
// and seeds its first draft from useId, a counter that starts over in each
// process. That draft id is handed to adapter.initialize, so the seed also
// holds a value drawn once per process, at module load and never in a render.
const processThreadIdSeed = generateId();

const adapterStoreIdentity = (
  adapter: RemoteThreadListAdapter,
): string | RemoteThreadListAdapter => adapter.storeKey ?? adapter;

// Compared with what was recorded at load: a `storeKey` getter or a mutated
// adapter may already report the new key on the previous adapter object.
const hasSameScope = (
  atLoad: {
    scopeIdAtLoad: string | undefined;
    storeIdentityAtLoad: string | RemoteThreadListAdapter;
  },
  next: RemoteThreadListAdapter,
) => {
  const storeIdentity = adapterStoreIdentity(next);
  return (
    atLoad.scopeIdAtLoad === next.__internal_scopeId &&
    (typeof atLoad.storeIdentityAtLoad !== "string" ||
      typeof storeIdentity !== "string" ||
      atLoad.storeIdentityAtLoad === storeIdentity)
  );
};

export type RemoteThreadListProps = {
  /**
   * Swapping this to a different backing store does not reload the list. Call `reload()` after a genuine swap. Adapters with the same `storeKey` share optimistic state and in-flight mutations; without `storeKey`, a new object is a different store. `reload()` after a different store identity resets selection and cached records before loading.
   */
  adapter: RemoteThreadListAdapter;
  /**
   * Factory for the visible thread. Per-thread history reload requires a
   * resource keyed by thread id (`withKey(id, thread(...))`). An unkeyed
   * factory keeps one instance across switches, so a mount-once history
   * loader will not fetch the next thread.
   */
  thread: InMemoryThreadListProps["thread"];
  threadId?: string | undefined;
  onThreadIdChange?: ((threadId: string | undefined) => void) | undefined;
  onSwitchToThread?: ((threadId: string) => void) | undefined;
  onSwitchToNewThread?: (() => void) | undefined;
  /** Called after the backing adapter successfully deletes the thread. */
  onDelete?: ((threadId: string) => void) | undefined;
  /**
   * Keeps every thread the session switched to mounted, so a run continues
   * after the user switches away, per-item `isRunning` reflects background
   * runs, and a freshly initialized thread generates its title automatically.
   * A body unmounts on delete, detach, or a store change (`reload()` after
   * the adapter moves to a different `storeKey`, or to a different object when
   * no `storeKey` is set). A store change releases every body, except on the
   * hosted `__internal_ensureThread` path, where it releases only threads the
   * replacement list no longer contains. Visited threads otherwise stay mounted
   * for the client's lifetime. Each body reads its own thread through the ambient
   * `threadListItem` scope, and `unstable_useAdapters` runs once per mounted
   * body. Off (the default), only the visible thread is mounted and a switch
   * unmounts it. The mode is fixed at mount.
   */
  backgroundThreads?: boolean | undefined;
  /** Internal seed for the first draft thread id. */
  __internal_initialThreadIdSeed?: string | undefined;
  __internal_ensureThread?:
    | ((item: ThreadListItemCoreState) => Promise<void>)
    | undefined;
  __internal_isThreadRuntimeAttached?:
    | ((threadId: string) => boolean)
    | undefined;
  /**
   * Whether the host behind `__internal_ensureThread` has a runtime for a body.
   * A body of a hosted list is mounted only once it does; without a host, a
   * body is its thread's runtime.
   */
  __internal_hasThreadRuntime?: ((threadId: string) => boolean) | undefined;
  __internal_preserveDraftOnAdapterChange?: boolean | undefined;
  __internal_reopenControlledThreadOnAdapterChange?: boolean | undefined;
};

const threadNotFoundError = (threadIdOrRemoteId: string, action: string) =>
  new Error(`Thread "${threadIdOrRemoteId}" was not found while ${action}.`);

const threadStatusError = (
  threadIdOrRemoteId: string,
  status: RemoteThreadData["status"],
  action: string,
) =>
  new Error(
    `Thread "${threadIdOrRemoteId}" has status "${status}", so it cannot ${action}.`,
  );

const toInitializeResult = (
  result: RemoteThreadInitializeResponse,
): { remoteId: string; externalId: string | undefined } => ({
  remoteId: result.remoteId,
  externalId: result.externalId,
});

const useThreadListItemClient = (props: {
  data: RemoteThreadData;
  isMain: boolean;
  isInitialMain: boolean;
  isRunning: boolean;
  isMounted: boolean;
  onSwitchTo: (options?: { unarchive?: boolean }) => void;
  onRename: (title: string) => void;
  onUpdateCustom: (custom: Record<string, unknown> | undefined) => void;
  onArchive: () => void;
  onUnarchive: () => void;
  onDelete: () => void;
  onGenerateTitle: (options?: { automatic?: boolean }) => void;
  onInitialize: () => Promise<{
    remoteId: string;
    externalId: string | undefined;
  }>;
  onUnmount: () => void;
  onDetach: () => void;
}): ClientOutput<"threadListItem"> => {
  const {
    data,
    isMain,
    isInitialMain,
    isRunning,
    isMounted,
    onSwitchTo,
    onRename,
    onUpdateCustom,
    onArchive,
    onUnarchive,
    onDelete,
    onGenerateTitle,
    onInitialize,
    onUnmount,
    onDetach,
  } = props;
  const state = useMemo(
    () => ({
      id: data.id,
      remoteId: data.remoteId,
      externalId: data.externalId,
      title: data.title,
      lastMessageAt: "lastMessageAt" in data ? data.lastMessageAt : undefined,
      status: data.status,
      custom: data.custom,
      isRunning,
      isMounted,
    }),
    [data, isRunning, isMounted],
  );
  useThreadListItemSelectionEvents(data.id, isMain, isInitialMain);

  return {
    getState: () => state,
    switchTo: onSwitchTo,
    rename: onRename,
    updateCustom: onUpdateCustom,
    archive: onArchive,
    unarchive: onUnarchive,
    delete: onDelete,
    generateTitle: onGenerateTitle,
    initialize: onInitialize,
    unmount: onUnmount,
    detach: onDetach,
  };
};

const ThreadListItemClient = resource(useThreadListItemClient);

const collectItemOrder = (
  listState: RemoteThreadState,
  mainThreadId: string,
): RemoteThreadData[] => {
  const ids = [
    listState.newThreadId,
    ...listState.threadIds,
    ...listState.archivedThreadIds,
    mainThreadId,
  ].filter((id): id is string => id !== undefined);
  const seenIds = new Set<string>();
  const seenRemoteIds = new Set<string>();
  const items: RemoteThreadData[] = [];
  for (const id of ids) {
    const data = getThreadData(listState, id);
    if (!data || seenIds.has(data.id)) continue;
    if (data.remoteId !== undefined && seenRemoteIds.has(data.remoteId)) {
      continue;
    }
    seenIds.add(data.id);
    if (data.remoteId !== undefined) seenRemoteIds.add(data.remoteId);
    items.push(data);
  }
  return items;
};

const getExposedThreadData = (
  state: RemoteThreadState,
  mainThreadId: string,
  threadIdOrRemoteId: string,
): RemoteThreadData | undefined => {
  const data = getThreadData(state, threadIdOrRemoteId);
  if (data === undefined) return undefined;
  const ids = [
    state.newThreadId,
    ...state.threadIds,
    ...state.archivedThreadIds,
    mainThreadId,
  ];
  return ids.some(
    (id) => id !== undefined && getThreadData(state, id)?.id === data.id,
  )
    ? data
    : undefined;
};

const itemMatchesId = (
  item: RemoteThreadData,
  listState: RemoteThreadState,
  id: string,
) => {
  const data = getThreadData(listState, id);
  return (
    item.id === id ||
    item.id === data?.id ||
    (data?.remoteId !== undefined &&
      (item.id === data.remoteId || item.remoteId === data.remoteId))
  );
};

const isSameThread = (
  listState: RemoteThreadState,
  left: string,
  right: string,
) => {
  if (left === right) return true;
  const data = getThreadData(listState, left);
  return data !== undefined && itemMatchesId(data, listState, right);
};

const useRemoteThreadBody = ({
  id,
  remoteId,
  item,
  thread,
  onAutomaticTitle,
}: {
  id: string;
  remoteId: string | undefined;
  item: (isRunning: boolean) => ResourceElement<ClientOutput<"threadListItem">>;
  thread: ResourceElement<ClientOutput<"thread">>;
  onAutomaticTitle: (
    id: string,
    messages: readonly ThreadMessage[],
    initialized: boolean,
    isLoading: boolean,
    runEnded: boolean,
  ) => void;
}): ClientOutput<"thread"> => {
  const parent = useAssistantContextValue();
  const [isRunning, setIsRunning] = useState(false);
  // The item client is mounted inside the body and served to the subtree
  // through a Derived scope, which keeps the graft on the derived-only (no
  // nested client host) path; resolving `parent.threads` here instead would
  // read the threads scope during its own construction.
  const itemHandle = useClientResource(item(isRunning));
  const { client } = useConfiguredAui(parent, {
    threadListItem: Derived({
      source: "threads",
      query: { type: "id", id },
      get: () => itemHandle.methods,
    }),
  });
  return useAssistantContextProvider(client, function useBoundRemoteBody() {
    const body = useClientResource(thread);
    const bodyRunning = body.state.isRunning === true;
    const wasRunning = useRef(false);
    useEffect(() => {
      setIsRunning(bodyRunning);
    }, [bodyRunning]);
    const messages = body.state.messages as readonly ThreadMessage[];
    useEffect(() => {
      onAutomaticTitle(
        id,
        messages,
        remoteId !== undefined,
        body.state.isLoading,
        wasRunning.current && !bodyRunning,
      );
      wasRunning.current = bodyRunning;
    });
    return body.methods;
  });
};

const RemoteThreadBody = resource(useRemoteThreadBody);

const NO_RUNNING_THREADS: ReadonlySet<string> = new Set();
const getNoRunningThreads = () => NO_RUNNING_THREADS;
const subscribeToNothing = () => () => {};

const useRemoteThreadListView = ({
  listState,
  mainThreadId,
  initialMainId,
  startedIds,
  pendingAutomaticTitles,
  backgroundThreads,
  lifetimes,
  ownerDestroySignal,
  threadFactory,
  useAdapters,
  runningThreads,
  onSwitchTo,
  onRename,
  onUpdateCustom,
  onArchive,
  onUnarchive,
  onDelete,
  onGenerateTitle,
  onInitialize,
  onDetach,
  hasThreadRuntime,
  hosted,
}: {
  listState: RemoteThreadState;
  mainThreadId: string;
  initialMainId: string;
  startedIds: readonly string[];
  pendingAutomaticTitles: Map<string, readonly ThreadMessage[]>;
  backgroundThreads: boolean;
  hosted: boolean;
  lifetimes: ReturnType<typeof createThreadLifetimes>;
  ownerDestroySignal: AbortSignal | undefined;
  threadFactory: RemoteThreadListProps["thread"];
  useAdapters: RemoteThreadListAdapter["unstable_useAdapters"];
  runningThreads: RemoteThreadListAdapter["unstable_runningThreads"];
  onSwitchTo: (
    threadId: string,
    options?: { unarchive?: boolean },
  ) => Promise<void>;
  onRename: (threadId: string, title: string) => Promise<void>;
  onUpdateCustom: (
    threadId: string,
    custom: Record<string, unknown> | undefined,
  ) => Promise<void>;
  onArchive: (threadId: string) => Promise<void>;
  onUnarchive: (threadId: string) => Promise<void>;
  onDelete: (threadId: string) => Promise<void>;
  onGenerateTitle: (
    threadId: string,
    messages: readonly ThreadMessage[] | undefined,
    options?: { automatic?: boolean },
    afterRun?: boolean,
  ) => Promise<void>;
  onInitialize: (threadId: string) => Promise<{
    remoteId: string;
    externalId: string | undefined;
  }>;
  onDetach: (threadId: string) => Promise<void>;
  hasThreadRuntime: ((threadId: string) => boolean) | undefined;
}) => {
  // The one rule for an item's isMounted, read by the list item, the body's
  // copy of it, and (through the store) a hosting runtime's item state.
  const isBodyMounted = (bodyId: string) => hasThreadRuntime?.(bodyId) ?? true;
  // Threads the backend runs, mounted here or not. A store may be a class
  // instance, so its methods are called on it rather than through detached
  // references.
  const subscribeRunning = useMemo(
    () =>
      runningThreads
        ? (listener: () => void) => runningThreads.subscribe(listener)
        : subscribeToNothing,
    [runningThreads],
  );
  const readRunning = useMemo(
    () =>
      runningThreads ? () => runningThreads.getSnapshot() : getNoRunningThreads,
    [runningThreads],
  );
  const remoteRunning = useSyncExternalStore(
    subscribeRunning,
    readRunning,
    getNoRunningThreads,
  );
  const runsRemotely = (data: RemoteThreadData) =>
    data.remoteId !== undefined && remoteRunning.has(data.remoteId);
  const bodyIds = useMemo(() => {
    if (!backgroundThreads) return [mainThreadId];
    const seen = new Set<string>();
    const seenRemoteIds = new Set<string>();
    const ids: string[] = [];
    for (const id of startedIds) {
      const data = getThreadData(listState, id);
      if (!data || seen.has(data.id)) continue;
      if (data.remoteId !== undefined && seenRemoteIds.has(data.remoteId)) {
        continue;
      }
      seen.add(data.id);
      if (data.remoteId !== undefined) seenRemoteIds.add(data.remoteId);
      ids.push(data.id);
    }
    return ids;
  }, [backgroundThreads, listState, mainThreadId, startedIds]);

  const onAutomaticTitle = (
    id: string,
    messages: readonly ThreadMessage[],
    initialized: boolean,
    isLoading: boolean,
    runEnded: boolean,
  ) => {
    const previous = pendingAutomaticTitles.get(id);
    if (previous === undefined && !(backgroundThreads && runEnded)) return;
    const sources = messages.filter(isTitleSourceMessage);
    const generate = (
      titleSources: readonly ThreadMessage[],
      afterRun = false,
    ) => {
      void onGenerateTitle(
        id,
        titleSources,
        { automatic: true },
        afterRun,
      ).catch((error: unknown) => {
        if (!isSilentRuntimeAction(error))
          console.error("[assistant-ui] Thread title generation failed", error);
      });
    };
    if (previous !== undefined) {
      if (sources.length > 0) pendingAutomaticTitles.set(id, sources);
      const titleSources = sources.length > 0 ? sources : previous;
      if (initialized && !isLoading && titleSources.length > 0) {
        pendingAutomaticTitles.delete(id);
        generate(titleSources);
      }
    }
    const data = getThreadData(listState, id);
    if (backgroundThreads && runEnded && data && data.status !== "new") {
      generate(sources, true);
    }
  };

  const itemElementFor = (
    data: RemoteThreadData,
    isRunning: boolean,
    isMounted: boolean,
    reportsSelection: boolean,
  ) =>
    ThreadListItemClient({
      data,
      isMain: reportsSelection && itemMatchesId(data, listState, mainThreadId),
      isInitialMain: data.id === initialMainId,
      isRunning,
      isMounted,
      onSwitchTo: (options) =>
        handleThreadListAction("switch", () => onSwitchTo(data.id, options)),
      onRename: (title) =>
        handleThreadListAction("rename", () => onRename(data.id, title)),
      onUpdateCustom: (custom) =>
        handleThreadListAction("update custom metadata", () =>
          onUpdateCustom(data.id, custom),
        ),
      onArchive: () =>
        handleThreadListAction("archive", () => onArchive(data.id)),
      onUnarchive: () =>
        handleThreadListAction("unarchive", () => onUnarchive(data.id)),
      onDelete: () => handleThreadListAction("delete", () => onDelete(data.id)),
      onGenerateTitle: (options) =>
        handleThreadListAction("generate title", () =>
          onGenerateTitle(
            data.id,
            (backgroundThreads
              ? bodyStateOf(data.id)?.messages
              : mainThreadClient.state.messages) as
              | readonly ThreadMessage[]
              | undefined,
            options,
          ),
        ),
      onInitialize: () => onInitialize(data.id),
      onUnmount: () =>
        handleThreadListAction("unmount", () => onDetach(data.id)),
      onDetach: () => handleThreadListAction("detach", () => onDetach(data.id)),
    });

  const bodies = useClientLookup(
    bodyIds.map((id) => {
      const made = threadFactory(id);
      // Background bodies never change occupant, so an unkeyed factory
      // element is keyed by the mapping id here; per-body history loads
      // without requiring the factory to key itself.
      const thread =
        backgroundThreads && made.key === undefined ? withKey(id, made) : made;
      const wrapped =
        useAdapters === undefined
          ? thread
          : AdaptedRemoteThread({
              useAdapters,
              thread,
            });
      const data = getThreadData(listState, id);
      // A hosted thread runtime reads the ambient `threadListItem` scope, which
      // only `RemoteThreadBody` provides, so a hosted visible thread is wrapped
      // in every mode. `backgroundThreads` only decides which bodies stay mounted.
      const element =
        (backgroundThreads || hosted) && data !== undefined
          ? RemoteThreadBody({
              id,
              remoteId: data.remoteId,
              // The list's own item reports selection; a body copy would repeat it.
              item: (isRunning) =>
                itemElementFor(
                  data,
                  isRunning || runsRemotely(data),
                  isBodyMounted(id),
                  false,
                ),
              thread: wrapped,
              onAutomaticTitle,
            })
          : wrapped;
      return withKey(
        backgroundThreads ? id : (made.key ?? "main"),
        OwnedThread({
          destroySignal: lifetimes.signalFor(id, ownerDestroySignal),
          thread: element,
        }),
      );
    }),
  );
  // A reload can remap a local thread id to its remote identity while the
  // body stays keyed by the original mapping id, so lookups fall back to
  // remote-identity matching.
  const bodyIndexOf = (id: string) => {
    const direct = bodyIds.indexOf(id);
    if (direct !== -1) return direct;
    return bodyIds.findIndex((bodyId) => isSameThread(listState, bodyId, id));
  };
  const bodyStateOf = (id: string) => {
    const index = bodyIndexOf(id);
    return index === -1 ? undefined : bodies.state[index];
  };
  const bodyMethodsOf = (id: string) => {
    if (!backgroundThreads && id !== mainThreadId) return undefined;
    const index = bodyIndexOf(id);
    return index === -1 ? undefined : bodies.get({ index });
  };
  const isMounted = (id: string) => {
    const index = bodyIndexOf(id);
    return index !== -1 && isBodyMounted(bodyIds[index]!);
  };
  const mainIndex = bodyIndexOf(mainThreadId);
  const mainThreadClient = {
    state: bodies.state[mainIndex]!,
    // Captured clients must follow the committed main thread across switches.
    methods: useForwardingClient(bodies.get({ index: mainIndex })),
  };
  const itemOrder = useMemo(
    () => collectItemOrder(listState, mainThreadId),
    [listState, mainThreadId],
  );
  const threadListItems = useClientLookup(
    itemOrder.map((data) =>
      withKey(
        data.id,
        itemElementFor(
          data,
          (backgroundThreads
            ? (bodyStateOf(data.id)?.isRunning ?? false)
            : itemMatchesId(data, listState, mainThreadId) &&
              mainThreadClient.state.isRunning) || runsRemotely(data),
          isMounted(data.id),
          true,
        ),
      ),
    ),
  );
  return { mainThreadClient, itemOrder, threadListItems, bodyMethodsOf };
};

const useRemoteThreadList = (
  props: RemoteThreadListProps,
): ClientOutput<"threads"> => {
  const {
    adapter,
    thread: threadFactory,
    threadId,
    onThreadIdChange,
    onSwitchToThread,
    onSwitchToNewThread,
    onDelete,
    __internal_ensureThread: ensureThread,
    __internal_isThreadRuntimeAttached: isThreadAttached,
    __internal_hasThreadRuntime: hasThreadRuntime,
    __internal_preserveDraftOnAdapterChange: preserveDraftOnAdapterChange,
    __internal_reopenControlledThreadOnAdapterChange:
      reopenControlledThreadOnAdapterChange,
  } = props;
  const ownerDestroySignal = useAssistantClientDestroySignal();
  const clientRef = useAssistantClientRef();
  const [lifetimes] = useState(createThreadLifetimes);
  useEffect(() => {
    lifetimes.bindOwner(ownerDestroySignal);
  }, [lifetimes, ownerDestroySignal]);
  const serverThreadIdSeed = useId();
  const isServerRender = useIsServerRender();

  const [{ store, initialMainId, session }] = useState(() => {
    const seeded = seedNewThread(
      EMPTY_LIST,
      props.__internal_initialThreadIdSeed ??
        (isServerRender
          ? `${processThreadIdSeed}${serverThreadIdSeed}`
          : undefined),
    );
    return {
      store: new OptimisticState(seeded.state),
      initialMainId: seeded.id,
      session: {
        adapter,
        adapterAtLoad: adapter,
        storeIdentityAtLoad: adapterStoreIdentity(adapter),
        scopeIdAtLoad: adapter.__internal_scopeId,
        adapterGeneration: 0,
        titleStates: new Map<string, ThreadTitleState>(),
        mutations: new ThreadMutationQueue(),
        pendingAutomaticTitles: new Map<string, readonly ThreadMessage[]>(),
        loadGeneration: 0,
        switchGeneration: 0,
        startedIds: new Set([seeded.id]),
        pendingEnsures: new Map<
          string,
          { wasStarted: boolean; count: number }
        >(),
        loadPromise: undefined as Promise<void> | undefined,
        loadMorePromise: undefined as Promise<void> | undefined,
        lastNotifiedRemoteId: undefined as string | undefined,
        lastControlledThreadId: undefined as string | undefined,
        controlledSwitchGeneration: undefined as number | undefined,
        controlledSwitchAdapter: undefined as
          | RemoteThreadListAdapter
          | undefined,
        controlledReloadPending: false,
        replaceListPending: false,
        switchTask: undefined as Promise<void> | undefined,
        pendingSwitchGeneration: undefined as number | undefined,
        settleSwitch: undefined as (() => void) | undefined,
        newThreadIntent: undefined as
          | { id: string; generation: number; unsubscribe: () => void }
          | undefined,
        supersedeAttachmentWait: undefined as (() => void) | undefined,
        mainThreadId: seeded.id,
        isFirstThreadIdEffect: true,
        onThreadIdChange,
        onSwitchToThread,
        onSwitchToNewThread,
      },
    };
  });

  const listState = useSyncExternalStore(
    (onStoreChange) => store.subscribe(onStoreChange),
    () => store.value,
    () => store.value,
  );
  const getListState = useCallback(() => store.value, [store]);
  const afterStateCommit = useAfterStateCommit(listState, getListState);

  const [mainThreadId, setMainThreadId] = useState(initialMainId);
  const [startedIds, setStartedIds] = useState<readonly string[]>([
    initialMainId,
  ]);
  const [backgroundThreads] = useState(props.backgroundThreads === true);
  const [settledLoads, setSettledLoads] = useState(0);
  const assignMainThreadId = useCallback(
    (id: string) => {
      session.mainThreadId = id;
      session.startedIds.add(id);
      const pendingEnsure = session.pendingEnsures.get(id);
      if (pendingEnsure) pendingEnsure.wasStarted = true;
      setMainThreadId(id);
      setStartedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    },
    [session],
  );
  useThreadSelectionEvents(mainThreadId);
  const previousMainThreadId = useRef(mainThreadId);
  useEffect(() => {
    const previous = previousMainThreadId.current;
    previousMainThreadId.current = mainThreadId;
    // A hosted runtime lives in a manager keyed by thread id and stops only
    // when the thread's lifetime aborts; without background threads the
    // visited thread's body unmounts on a switch, so release it to stop its
    // runtime instead of leaving it running.
    if (
      backgroundThreads ||
      ensureThread === undefined ||
      previous === mainThreadId
    )
      return;
    lifetimes.release(previous);
  }, [backgroundThreads, ensureThread, lifetimes, mainThreadId]);
  useEffect(() => {
    // Publishing after commit keeps imperative actions on the adapter the committed tree renders with; an abandoned render must not reach them.
    session.adapter = adapter;
    session.mainThreadId = mainThreadId;
    session.onThreadIdChange = onThreadIdChange;
    session.onSwitchToThread = onSwitchToThread;
    session.onSwitchToNewThread = onSwitchToNewThread;
  }, [
    adapter,
    mainThreadId,
    onSwitchToNewThread,
    onSwitchToThread,
    onThreadIdChange,
    session,
  ]);

  const notifyRemoteId = useCallback(
    (remoteId: string | undefined, emit: boolean) => {
      if (
        remoteId !== undefined &&
        session.newThreadIntent?.generation === session.switchGeneration &&
        session.newThreadIntent.id === session.mainThreadId
      )
        return;
      const main = getThreadData(store.value, session.mainThreadId);
      if (remoteId === undefined && main && main.status !== "new") return;
      if (session.lastNotifiedRemoteId === remoteId) return;
      session.lastNotifiedRemoteId = remoteId;
      if (emit) {
        invokeUserCallback(
          "assistant-ui",
          "onThreadIdChange",
          session.onThreadIdChange,
          remoteId,
        );
      }
    },
    [session, store],
  );

  useEffect(
    () =>
      store.subscribe(() => {
        const main = getThreadData(store.value, session.mainThreadId);
        if (main) notifyRemoteId(main.remoteId, true);
      }),
    [notifyRemoteId, session, store],
  );

  const getLoadThreadsPromise = useCallback(() => {
    if (session.loadPromise) return session.loadPromise;
    const replaceList = session.replaceListPending;
    const generation = session.loadGeneration;
    const adapter = session.adapter;
    const storeIdentity = adapterStoreIdentity(adapter);
    const statusAtRequest = statusSnapshot(store.baseValue);
    const applyPage = (
      state: RemoteThreadState,
      page: RemoteThreadListResponse,
    ) => {
      if (!replaceList)
        return applyInitialThreadPage(state, page, statusAtRequest);
      const listed = new Map(page.threads.map((item) => [item.remoteId, item]));
      let next = state;
      for (const [id, status] of statusAtRequest) {
        if (status === "new") continue;
        const item = getThreadData(next, id);
        if (!item || item.status === "new") continue;
        const metadata =
          item.remoteId === undefined ? undefined : listed.get(item.remoteId);
        if (!metadata) {
          next = deleteThreadReducer(next, id, item.remoteId);
        } else {
          next = {
            ...next,
            threadData: {
              ...next.threadData,
              [item.id]: {
                ...item,
                initializeTask: Promise.resolve({
                  remoteId: metadata.remoteId,
                  externalId: metadata.externalId,
                }),
              },
            },
          };
        }
      }
      next = applyInitialThreadPage(next, page, statusAtRequest);
      if (!getThreadData(next, session.mainThreadId)) {
        let id = next.newThreadId;
        if (id === undefined) {
          const seeded = seedNewThread(next);
          id = seeded.id;
          next = seeded.state;
        }
        assignMainThreadId(id);
        notifyRemoteId(
          undefined,
          session.lastControlledThreadId === undefined &&
            session.controlledSwitchGeneration !== session.switchGeneration,
        );
      }
      for (const id of session.startedIds) {
        if (getThreadData(next, id)) continue;
        session.startedIds.delete(id);
        lifetimes.release(id);
      }
      setStartedIds([...session.startedIds]);
      return next;
    };
    session.loadPromise = store
      .optimisticUpdate({
        execute: () => adapter.list(),
        loading: (state) => {
          if (generation !== session.loadGeneration) return state;
          return { ...state, isLoading: true, loadError: undefined };
        },
        then: (state, page) => {
          if (generation !== session.loadGeneration) return state;
          session.adapterAtLoad = adapter;
          session.storeIdentityAtLoad = storeIdentity;
          session.scopeIdAtLoad = adapter.__internal_scopeId;
          session.replaceListPending = false;
          return applyPage(state, page);
        },
      })
      .catch((error: unknown) => {
        if (generation !== session.loadGeneration) return;
        console.error("[assistant-ui] thread list load failed:", error);
        session.loadPromise = undefined;
        session.replaceListPending = false;
        store.update({
          ...(replaceList
            ? applyPage(store.baseValue, { threads: [] })
            : store.baseValue),
          isLoading: false,
          loadError: error,
        });
      })
      .then(() => setSettledLoads((count) => count + 1));
    return session.loadPromise;
  }, [assignMainThreadId, lifetimes, notifyRemoteId, session, store]);

  const prepareReload = useCallback(() => {
    const storeIdentity = adapterStoreIdentity(adapter);
    const adapterChanged =
      !Object.is(storeIdentity, session.storeIdentityAtLoad) ||
      adapter.__internal_scopeId !== session.scopeIdAtLoad;
    session.loadGeneration++;
    session.loadPromise = undefined;
    session.loadMorePromise = undefined;
    if (adapterChanged) {
      const draftId = preserveDraftOnAdapterChange
        ? store.baseValue.newThreadId
        : undefined;
      const draft =
        draftId === undefined
          ? undefined
          : getThreadData(store.baseValue, draftId);
      // A draft, typed or with its first message waiting for its thread to
      // be created, belongs to one account or workspace and is not handed to
      // another.
      const abandonedDraft =
        draft?.status === "new" && !hasSameScope(session, adapter)
          ? draft
          : undefined;
      const preservedDraft =
        draft?.status === "new" && !abandonedDraft ? draft : undefined;
      session.adapterGeneration++;
      session.mutations = new ThreadMutationQueue();
      session.titleStates.clear();
      session.pendingAutomaticTitles.clear();
      const preserveControlled =
        session.lastControlledThreadId !== undefined &&
        (reopenControlledThreadOnAdapterChange ||
          session.controlledSwitchAdapter === adapter) &&
        session.controlledSwitchGeneration === session.switchGeneration;
      session.supersedeAttachmentWait?.();
      session.switchGeneration++;
      session.settleSwitch?.();
      session.controlledReloadPending = preserveControlled;
      if (preserveControlled) {
        session.controlledSwitchGeneration = session.switchGeneration;
      }
      session.switchTask = undefined;
      session.pendingSwitchGeneration = undefined;
      session.pendingEnsures.clear();
      session.adapterAtLoad = adapter;
      session.storeIdentityAtLoad = storeIdentity;
      session.scopeIdAtLoad = adapter.__internal_scopeId;
      return { preserveControlled, preservedDraft, abandonedDraft };
    }
    store.update({
      ...store.baseValue,
      cursor: undefined,
    });
    return undefined;
  }, [
    adapter,
    preserveDraftOnAdapterChange,
    reopenControlledThreadOnAdapterChange,
    session,
    store,
  ]);

  const reloadHostedList = useCallback(() => {
    const change = prepareReload();
    if (change) {
      const { abandonedDraft } = change;
      let state = store.baseValue;
      if (abandonedDraft) {
        const seeded = seedNewThread(
          deleteThreadReducer(state, abandonedDraft.id, undefined),
        );
        state = seeded.state;
        lifetimes.release(abandonedDraft.id);
        session.startedIds.delete(abandonedDraft.id);
        setStartedIds([...session.startedIds]);
        if (session.mainThreadId === abandonedDraft.id)
          assignMainThreadId(seeded.id);
      }
      store.reset({
        ...state,
        cursor: undefined,
        isLoading: true,
        loadError: undefined,
      });
      session.replaceListPending = true;
    }
    return getLoadThreadsPromise();
  }, [
    assignMainThreadId,
    getLoadThreadsPromise,
    lifetimes,
    prepareReload,
    session,
    store,
  ]);

  const reload = useCallback(() => {
    if (ensureThread) return reloadHostedList();
    const change = prepareReload();
    if (change) {
      const { preserveControlled, preservedDraft } = change;
      if (preservedDraft) {
        for (const id of session.startedIds) {
          if (id !== preservedDraft.id) lifetimes.release(id);
        }
      } else {
        lifetimes.releaseAll();
      }
      const seeded = preservedDraft
        ? {
            id: preservedDraft.id,
            state: seedDraftThread(EMPTY_LIST, preservedDraft),
          }
        : seedNewThread(EMPTY_LIST);
      store.reset({ ...seeded.state, isLoading: true });
      session.startedIds = new Set([seeded.id]);
      assignMainThreadId(seeded.id);
      setStartedIds([seeded.id]);
      notifyRemoteId(undefined, !preserveControlled);
    }
    return getLoadThreadsPromise();
  }, [
    assignMainThreadId,
    ensureThread,
    getLoadThreadsPromise,
    lifetimes,
    notifyRemoteId,
    prepareReload,
    reloadHostedList,
    session,
    store,
  ]);

  useEffect(() => {
    void getLoadThreadsPromise();
  }, [getLoadThreadsPromise]);

  useEffect(() => {
    if (ensureThread && adapter !== session.adapterAtLoad)
      // oxlint-disable-next-line react/set-state-in-effect -- a draft sent under the replaced adapter's scope has to leave the page in the same pass that resets the list for the replacement
      void reloadHostedList();
  }, [adapter, ensureThread, reloadHostedList, session]);

  const providerOnly =
    adapter.unstable_useAdapters === undefined &&
    adapter.unstable_Provider !== undefined;
  const warnedProviderOnly = useRef(false);
  useEffect(() => {
    if (!providerOnly) {
      warnedProviderOnly.current = false;
      return;
    }
    if (!isDevelopment || warnedProviderOnly.current) return;
    warnedProviderOnly.current = true;
    console.warn(
      ensureThread
        ? "[assistant-ui] useRemoteThreadListRuntime mounted with an adapter without unstable_Provider, so it ignores RemoteThreadListAdapter.unstable_Provider on this adapter. Expose unstable_useAdapters so per-thread history loads."
        : "[assistant-ui] RemoteThreadList ignores RemoteThreadListAdapter.unstable_Provider. Expose unstable_useAdapters so per-thread history loads on this entry. useRemoteThreadListRuntime renders unstable_Provider only when the adapter it mounts with has one.",
    );
  }, [providerOnly, ensureThread]);

  const loadMore = useCallback(() => {
    if (session.loadMorePromise) return session.loadMorePromise;
    const snapshot = store.value;
    if (snapshot.cursor === undefined || snapshot.isLoading) {
      return RESOLVED_PROMISE;
    }
    const generation = session.loadGeneration;
    const cursor = snapshot.cursor;
    const currentAdapter = session.adapter;
    const task = store
      .optimisticUpdate({
        execute: () => currentAdapter.list({ after: cursor }),
        loading: (state) => {
          if (generation !== session.loadGeneration) return state;
          return { ...state, isLoadingMore: true };
        },
        then: (state, page) => {
          if (generation !== session.loadGeneration) return state;
          return appendThreadPage(state, page);
        },
      })
      .catch((error: unknown) => {
        if (generation !== session.loadGeneration) return;
        console.error("[assistant-ui] thread list loadMore failed:", error);
      })
      .then(() => {
        if (session.loadMorePromise === task) {
          session.loadMorePromise = undefined;
        }
        setSettledLoads((count) => count + 1);
      });
    session.loadMorePromise = task;
    return task;
  }, [session, store]);

  const startSwitch = useCallback(
    (run: (generation: number) => Promise<void>, threadId?: string) => {
      if (ownerDestroySignal?.aborted) {
        return Promise.reject(new ThreadListDestroyedError());
      }
      if (
        session.supersedeAttachmentWait &&
        session.switchTask &&
        threadId !== undefined &&
        isSameThread(store.value, threadId, session.mainThreadId)
      ) {
        return session.switchTask;
      }
      session.supersedeAttachmentWait?.();
      session.supersedeAttachmentWait = undefined;
      session.newThreadIntent?.unsubscribe();
      session.newThreadIntent = undefined;
      const generation = ++session.switchGeneration;
      session.settleSwitch?.();
      session.controlledReloadPending = false;
      if (store.baseValue.switchError !== undefined) {
        store.update({ ...store.baseValue, switchError: undefined });
      }
      let resolveTask!: () => void;
      let rejectTask!: (error: unknown) => void;
      const task = new Promise<void>((resolve, reject) => {
        resolveTask = resolve;
        rejectTask = reject;
      });
      session.switchTask = task;
      session.pendingSwitchGeneration = generation;
      let unsubscribe: (() => void) | undefined;
      const settle = () => {
        unsubscribe?.();
        if (session.newThreadIntent?.generation === generation) {
          session.newThreadIntent.unsubscribe();
          session.newThreadIntent = undefined;
        }
        ownerDestroySignal?.removeEventListener("abort", onDestroy);
        if (session.pendingSwitchGeneration === generation) {
          session.pendingSwitchGeneration = undefined;
          session.settleSwitch = undefined;
        }
        resolveTask();
      };
      const onDestroy = () => {
        if (generation !== session.switchGeneration) {
          settle();
          return;
        }
        unsubscribe?.();
        session.switchGeneration++;
        session.pendingSwitchGeneration = undefined;
        session.settleSwitch = undefined;
        session.supersedeAttachmentWait?.();
        session.supersedeAttachmentWait = undefined;
        rejectTask(new ThreadListDestroyedError());
      };
      ownerDestroySignal?.addEventListener("abort", onDestroy, { once: true });
      if (ensureThread) session.settleSwitch = settle;
      void run(generation).then(
        () => {
          if (
            !ensureThread ||
            generation !== session.switchGeneration ||
            ownerDestroySignal?.aborted
          ) {
            settle();
            return;
          }
          const complete = () => {
            if (
              clientRef.current!.threads.getState().mainThreadId ===
              session.mainThreadId
            ) {
              settle();
            }
          };
          unsubscribe = clientRef.current!.subscribe(complete);
          complete();
        },
        (error: unknown) => {
          if (session.newThreadIntent?.generation === generation) {
            session.newThreadIntent.unsubscribe();
            session.newThreadIntent = undefined;
          }
          ownerDestroySignal?.removeEventListener("abort", onDestroy);
          if (session.pendingSwitchGeneration === generation) {
            session.pendingSwitchGeneration = undefined;
            session.settleSwitch = undefined;
          }
          if (
            threadId !== undefined &&
            generation === session.switchGeneration &&
            !isSilentRuntimeAction(error) &&
            !isSameThread(store.value, threadId, session.mainThreadId)
          ) {
            store.update({
              ...store.baseValue,
              switchError: { threadId, error },
            });
          }
          rejectTask(error);
        },
      );
      return task;
    },
    [clientRef, ensureThread, ownerDestroySignal, session, store],
  );

  const selectThread = useCallback(
    async (
      threadIdOrRemoteId: string,
      options: { unarchive?: boolean } | undefined,
      emitThreadIdChange: boolean,
      generation: number,
      newThread = false,
    ) => {
      let data = getThreadData(store.value, threadIdOrRemoteId);
      if (!data) {
        const currentAdapter = session.adapter;
        // Merging as an optimistic transform replays operations that
        // completed while fetch() was in flight over the fetched snapshot.
        await store.optimisticUpdate({
          execute: () => currentAdapter.fetch(threadIdOrRemoteId),
          then: (state, remoteMetadata) =>
            generation === session.switchGeneration
              ? mergeFetchedThread(state, remoteMetadata)
              : state,
        });
        if (generation !== session.switchGeneration) return;
        data = getThreadData(store.value, threadIdOrRemoteId);
      }
      if (!data) {
        throw threadNotFoundError(threadIdOrRemoteId, "switching to it");
      }
      if (isSameThread(store.value, data.id, session.mainThreadId)) {
        if (newThread) await ensureThread?.(data);
        return;
      }

      const targetId = data.id;
      const pendingEnsure = ensureThread
        ? (session.pendingEnsures.get(targetId) ?? {
            wasStarted: session.startedIds.has(targetId),
            count: 0,
          })
        : undefined;
      if (pendingEnsure) {
        session.pendingEnsures.set(targetId, pendingEnsure);
        pendingEnsure.count++;
        session.startedIds.add(targetId);
        setStartedIds((prev) =>
          prev.includes(targetId) ? prev : [...prev, targetId],
        );
      }
      try {
        if (
          ensureThread &&
          (isThreadAttached?.(targetId) !== true ||
            !clientRef.current!.threads.__internal_getThreadBody?.(targetId))
        ) {
          await ensureThread(data);
          if (generation !== session.switchGeneration) return;
        }
        let current = getThreadData(store.value, targetId);
        if (current?.id !== targetId) return;

        if (
          current.status === "archived" &&
          options?.unarchive !== false &&
          session.adapter.unarchive
        ) {
          const { remoteId } = await current.initializeTask;
          if (generation !== session.switchGeneration) return;
          current = getThreadData(store.value, targetId);
          if (current?.id !== targetId) return;
          if (current.status === "archived") {
            const mutation = session.mutations.reserve(targetId);
            const currentAdapter = session.adapter;
            const adapterGeneration = session.adapterGeneration;
            await store.optimisticUpdate(
              {
                execute: () =>
                  mutation.run(async () => {
                    requireAdapterGeneration(adapterGeneration);
                    if (!currentAdapter.unarchive) {
                      throw new Error(
                        "Remote thread list adapter does not support unarchiving",
                      );
                    }
                    return currentAdapter.unarchive(remoteId);
                  }),
                optimistic: (state) =>
                  updateStatusReducer(state, targetId, "regular"),
              },
              mutation.optimisticOrder,
            );
            if (generation !== session.switchGeneration) return;
            current = getThreadData(store.value, targetId);
            if (current?.id !== targetId) return;
          }
        }
        if (generation !== session.switchGeneration) return;
        if (newThread && current.status !== "new") return;
        assignMainThreadId(current.id);
        while (ensureThread && isThreadAttached?.(current.id) === false) {
          let supersede!: () => void;
          const superseded = new Promise<void>((resolve) => {
            supersede = resolve;
          });
          session.supersedeAttachmentWait = supersede;
          try {
            await Promise.race([ensureThread(current), superseded]);
          } finally {
            if (session.supersedeAttachmentWait === supersede) {
              session.supersedeAttachmentWait = undefined;
            }
          }
          if (generation !== session.switchGeneration) return;
        }
        notifyRemoteId(current.remoteId, emitThreadIdChange);
        if (newThread) session.onSwitchToNewThread?.();
        else session.onSwitchToThread?.(current.id);
      } finally {
        if (pendingEnsure) {
          pendingEnsure.count--;
          if (
            session.pendingEnsures.get(targetId) === pendingEnsure &&
            pendingEnsure.count === 0
          ) {
            session.pendingEnsures.delete(targetId);
            if (
              !pendingEnsure.wasStarted &&
              !isSameThread(store.value, targetId, session.mainThreadId)
            ) {
              session.startedIds.delete(targetId);
              setStartedIds((prev) => prev.filter((id) => id !== targetId));
              lifetimes.release(targetId);
            }
          }
        }
      }
    },
    [
      assignMainThreadId,
      clientRef,
      ensureThread,
      isThreadAttached,
      lifetimes,
      notifyRemoteId,
      session,
      store,
    ],
  );

  const switchToThread = useCallback(
    (
      threadIdOrRemoteId: string,
      options?: { unarchive?: boolean },
      emitThreadIdChange = true,
    ) => {
      if (
        emitThreadIdChange &&
        session.controlledSwitchGeneration === session.switchGeneration &&
        session.pendingSwitchGeneration === session.switchGeneration &&
        session.supersedeAttachmentWait === undefined &&
        isSameThread(store.value, threadIdOrRemoteId, session.mainThreadId)
      ) {
        return RESOLVED_PROMISE;
      }
      return startSwitch(
        (generation) =>
          selectThread(
            threadIdOrRemoteId,
            options,
            emitThreadIdChange,
            generation,
          ),
        threadIdOrRemoteId,
      );
    },
    [selectThread, session, startSwitch, store],
  );

  const switchToNewThread = useCallback(
    (emitThreadIdChange = true, keepIntent = false) => {
      const run = async (generation: number) => {
        if (
          keepIntent &&
          store.baseValue.newThreadId === session.mainThreadId
        ) {
          session.newThreadIntent = {
            id: session.mainThreadId,
            generation,
            unsubscribe: () => {},
          };
        }
        while (generation === session.switchGeneration) {
          while (
            store.baseValue.newThreadId !== undefined &&
            store.value.newThreadId === undefined
          ) {
            await store.waitForUpdate();
            if (generation !== session.switchGeneration) return;
          }
          let id = store.value.newThreadId;
          if (id === undefined) {
            const seeded = seedNewThread(store.baseValue);
            store.update(seeded.state);
            id = seeded.id;
          }
          const draftId = getThreadData(store.value, id)?.id ?? id;
          if (isSameThread(store.value, draftId, session.mainThreadId)) {
            if (keepIntent) {
              const unsubscribe = store.subscribe(() => {
                if (generation !== session.switchGeneration) {
                  unsubscribe();
                  return;
                }
                if (getThreadData(store.value, draftId)?.status === "new")
                  return;
                unsubscribe();
                queueMicrotask(() => {
                  if (generation !== session.switchGeneration) return;
                  handleThreadListAction("create", () => {
                    const task = startSwitch(run);
                    session.controlledSwitchGeneration =
                      session.switchGeneration;
                    session.controlledSwitchAdapter = session.adapter;
                    return task;
                  });
                });
              });
              session.newThreadIntent = {
                id: draftId,
                generation,
                unsubscribe,
              };
            }
            return selectThread(
              draftId,
              undefined,
              emitThreadIdChange,
              generation,
              true,
            );
          }
          await selectThread(
            draftId,
            undefined,
            emitThreadIdChange,
            generation,
            true,
          );
          if (generation !== session.switchGeneration) return;
          if (getThreadData(store.value, draftId)?.status === "new") return;
        }
      };
      return startSwitch(run);
    },
    [selectThread, session, startSwitch, store],
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const retryAfterError = () => {
      if (store.value.loadError !== undefined) void getLoadThreadsPromise();
      const switchError = store.value.switchError;
      if (switchError !== undefined && switchError.threadId === threadId) {
        handleThreadListAction("switch", () => {
          const task = switchToThread(threadId, undefined, false);
          session.controlledSwitchGeneration = session.switchGeneration;
          session.controlledSwitchAdapter = session.adapter;
          return task;
        });
      }
    };
    const retryAfterVisible = () => {
      if (document.visibilityState === "visible") retryAfterError();
    };

    window.addEventListener("online", retryAfterError);
    document.addEventListener("visibilitychange", retryAfterVisible);
    return () => {
      window.removeEventListener("online", retryAfterError);
      document.removeEventListener("visibilitychange", retryAfterVisible);
    };
  }, [getLoadThreadsPromise, session, store, switchToThread, threadId]);

  // A switch can land on the thread before the caller resumes, so callers
  // that act on the thread afterwards repeat this until it is still not main
  // in their own continuation.
  const ensureNotMain = useCallback(
    async (threadId: string) => {
      if (threadId === store.value.newThreadId) {
        throw new Error("Cannot ensure new thread is not main");
      }
      let lastAwaitedTask: Promise<void> | undefined;
      while (isSameThread(store.value, threadId, session.mainThreadId)) {
        // Rechecked each pass: the draft can become the new thread again
        // mid-loop when its failed first save rolls it back, and switching to
        // a new thread then re-adopts it, so no switch can move main off it.
        if (threadId === store.value.newThreadId) {
          throw new Error("Cannot ensure new thread is not main");
        }
        let switchTask = session.switchTask;
        const startedFallback = !switchTask || switchTask === lastAwaitedTask;
        if (startedFallback) {
          switchTask = switchToNewThread();
        }
        lastAwaitedTask = switchTask;
        try {
          await switchTask;
        } catch (error) {
          if (startedFallback && session.switchTask === switchTask) {
            throw error;
          }
        }
      }
    },
    [session, store, switchToNewThread],
  );

  // Replaying an operation keyed by a listed duplicate can land on the thread
  // initialize() collapses it into, which may be the main thread.
  const leaveRemovedMainThread = useCallback(
    async (settledThreadId: string) => {
      const data = getThreadData(store.value, session.mainThreadId);
      if (
        data !== undefined &&
        (data.status !== "archived" ||
          !isSameThread(store.value, settledThreadId, session.mainThreadId))
      )
        return;
      // A removed main thread cannot render, so it moves to the draft now
      // instead of waiting on a switch that may still be loading another thread.
      const initializing =
        store.baseValue.newThreadId !== undefined &&
        store.value.newThreadId === undefined;
      if (data === undefined && !initializing) {
        const draftId = store.value.newThreadId;
        let id: string;
        if (draftId !== undefined) {
          id = getThreadData(store.value, draftId)?.id ?? draftId;
        } else {
          const seeded = seedNewThread(store.baseValue);
          store.update(seeded.state);
          id = seeded.id;
        }
        assignMainThreadId(id);
        notifyRemoteId(undefined, true);
        session.onSwitchToNewThread?.();
        return;
      }
      await ensureNotMain(session.mainThreadId);
    },
    [assignMainThreadId, ensureNotMain, notifyRemoteId, session, store],
  );

  const requireAdapterGeneration = useCallback(
    (generation: number) => {
      if (generation !== session.adapterGeneration) {
        throw new ThreadListAdapterChangedError();
      }
    },
    [session],
  );

  const initialize = useCallback(
    async function initializeThread(
      threadId: string,
    ): Promise<ReturnType<typeof toInitializeResult>> {
      const currentAdapter = session.adapter;
      const adapterGeneration = session.adapterGeneration;
      // A replacement adapter keeps the thread being initialized as its own
      // draft, which another caller may already be initializing there, so
      // every caller continues on the replacement. A slot still holding the
      // awaited task belongs to the replaced adapter.
      const carriedToReplacement = (task: Promise<unknown>) => {
        if (adapterGeneration === session.adapterGeneration) return false;
        const current = getThreadData(store.value, threadId);
        return (
          current !== undefined &&
          (current.status === "new" || current.initializeTask !== task)
        );
      };
      if (store.value.newThreadId !== threadId) {
        const data = getThreadData(store.value, threadId);
        if (!data) throw threadNotFoundError(threadId, "initializing it");
        if (data.status === "new") {
          throw threadStatusError(threadId, data.status, "be initialized here");
        }
        let result: ReturnType<typeof toInitializeResult>;
        try {
          result = toInitializeResult(await data.initializeTask);
        } catch (error) {
          if (carriedToReplacement(data.initializeTask)) {
            return initializeThread(threadId);
          }
          throw error;
        }
        if (carriedToReplacement(data.initializeTask)) {
          return initializeThread(threadId);
        }
        requireAdapterGeneration(adapterGeneration);
        return result;
      }
      requireAdapterGeneration(adapterGeneration);
      const custom = getThreadData(store.value, threadId)?.custom;
      const initializeTask =
        custom === undefined
          ? currentAdapter.initialize(threadId)
          : currentAdapter.initialize(threadId, { custom });
      if (backgroundThreads) session.pendingAutomaticTitles.set(threadId, []);
      let removedMappingId: string | undefined;
      let replacementMainThreadId: string | undefined;
      const initialization = store.optimisticUpdate({
        execute: () => initializeTask,
        optimistic: (state) =>
          promoteNewThreadReducer(state, threadId, initializeTask),
        then: (state, { remoteId, externalId }) => {
          if (adapterGeneration !== session.adapterGeneration) return state;
          // Background mode still owns the initializing body. Single-body mode
          // has already replaced it, so retain the currently mounted body.
          const retainedThreadId = backgroundThreads
            ? threadId
            : session.mainThreadId;
          const reconciliation = reconcileInitializedThread(
            state,
            threadId,
            remoteId,
            externalId,
            retainedThreadId,
          );
          removedMappingId = reconciliation.removedMappingId;
          if (removedMappingId !== undefined) {
            const orders = session.mutations.merge(
              reconciliation.survivorMappingId,
              removedMappingId,
            );
            if (orders) store.reorder(orders);
          }
          if (removedMappingId === session.mainThreadId) {
            replacementMainThreadId = reconciliation.survivorMappingId;
          }
          return reconciliation.state;
        },
      });
      let result: Awaited<typeof initialization>;
      try {
        result = await initialization;
      } catch (error) {
        session.pendingAutomaticTitles.delete(threadId);
        if (carriedToReplacement(initializeTask)) {
          return initializeThread(threadId);
        }
        throw error;
      }
      if (carriedToReplacement(initializeTask)) {
        return initializeThread(threadId);
      }
      requireAdapterGeneration(adapterGeneration);
      if (removedMappingId !== undefined) {
        session.startedIds.delete(removedMappingId);
        setStartedIds((prev) =>
          prev.filter((startedId) => startedId !== removedMappingId),
        );
      }
      if (
        replacementMainThreadId !== undefined &&
        session.mainThreadId === removedMappingId
      ) {
        assignMainThreadId(replacementMainThreadId);
      }
      if (threadId === session.mainThreadId) {
        notifyRemoteId(result.remoteId, true);
      }
      leaveRemovedMainThread(threadId).catch(() => {});
      return toInitializeResult(result);
    },
    [
      assignMainThreadId,
      backgroundThreads,
      leaveRemovedMainThread,
      notifyRemoteId,
      requireAdapterGeneration,
      session,
      store,
    ],
  );

  const rename = useCallback(
    async (threadIdOrRemoteId: string, newTitle: string) => {
      const currentAdapter = session.adapter;
      const adapterGeneration = session.adapterGeneration;
      const data = getExposedThreadData(
        store.value,
        session.mainThreadId,
        threadIdOrRemoteId,
      );
      if (!data) throw threadNotFoundError(threadIdOrRemoteId, "renaming it");
      if (data.status === "new") {
        throw threadStatusError(threadIdOrRemoteId, data.status, "be renamed");
      }
      const claim = startThreadTitleRename(
        session.titleStates,
        data.id,
        newTitle,
      );
      const mutation = session.mutations.reserve(data.id, data);
      return store
        .optimisticUpdate(
          {
            execute: () =>
              mutation.run(async () => {
                const { remoteId } = await data.initializeTask;
                requireAdapterGeneration(adapterGeneration);
                return currentAdapter.rename(remoteId, newTitle);
              }),
            optimistic: (state) => {
              const current = getThreadData(state, threadIdOrRemoteId);
              if (!current) return state;
              return {
                ...state,
                threadData: {
                  ...state.threadData,
                  [current.id]: {
                    ...current,
                    title: newTitle,
                  },
                },
              };
            },
          },
          mutation.optimisticOrder,
        )
        .then(
          (result) => {
            finishThreadTitleRename(session.titleStates, data.id, claim, true);
            return result;
          },
          (error: unknown) => {
            finishThreadTitleRename(session.titleStates, data.id, claim, false);
            throw error;
          },
        );
    },
    [requireAdapterGeneration, session, store],
  );

  const updateCustom = useCallback(
    async (
      threadIdOrRemoteId: string,
      custom: Record<string, unknown> | undefined,
    ) => {
      const currentAdapter = session.adapter;
      const adapterGeneration = session.adapterGeneration;
      const data = getExposedThreadData(
        store.value,
        session.mainThreadId,
        threadIdOrRemoteId,
      );
      if (!data) {
        throw threadNotFoundError(
          threadIdOrRemoteId,
          "updating its custom metadata",
        );
      }
      const applyCustom = (state: RemoteThreadState): RemoteThreadState => {
        const current = getThreadData(state, threadIdOrRemoteId);
        if (!current) return state;
        return {
          ...state,
          threadData: {
            ...state.threadData,
            [current.id]: { ...current, custom },
          },
        };
      };
      if (data.status === "new") {
        store.update(applyCustom(store.baseValue));
        return;
      }
      if (!currentAdapter.updateCustom) {
        throw new Error(
          "Remote thread list adapter does not support updating custom metadata",
        );
      }
      const mutation = session.mutations.reserve(data.id, data);
      return store.optimisticUpdate(
        {
          execute: () =>
            mutation.run(async () => {
              const { remoteId } = await data.initializeTask;
              requireAdapterGeneration(adapterGeneration);
              if (!currentAdapter.updateCustom) {
                throw new Error(
                  "Remote thread list adapter does not support updating custom metadata",
                );
              }
              return currentAdapter.updateCustom(remoteId, custom);
            }),
          optimistic: applyCustom,
        },
        mutation.optimisticOrder,
      );
    },
    [requireAdapterGeneration, session, store],
  );

  const archive = useCallback(
    async (threadIdOrRemoteId: string) => {
      const currentAdapter = session.adapter;
      const adapterGeneration = session.adapterGeneration;
      const data = getExposedThreadData(
        store.value,
        session.mainThreadId,
        threadIdOrRemoteId,
      );
      if (!data) throw threadNotFoundError(threadIdOrRemoteId, "archiving it");
      if (data.status !== "regular") {
        throw threadStatusError(threadIdOrRemoteId, data.status, "be archived");
      }
      await runThreadRemoval({
        data,
        store,
        mutations: session.mutations,
        ensureNotMain,
        isMain: () => isSameThread(store.value, data.id, session.mainThreadId),
        requireCurrentAdapter: () =>
          requireAdapterGeneration(adapterGeneration),
        execute: (remoteId) => currentAdapter.archive(remoteId),
        optimistic: (state) => updateStatusReducer(state, data.id, "archived"),
      });
      await leaveRemovedMainThread(data.id);
    },
    [
      ensureNotMain,
      leaveRemovedMainThread,
      requireAdapterGeneration,
      session,
      store,
    ],
  );

  const unarchive = useCallback(
    async (threadIdOrRemoteId: string) => {
      const currentAdapter = session.adapter;
      const adapterGeneration = session.adapterGeneration;
      const data = getExposedThreadData(
        store.value,
        session.mainThreadId,
        threadIdOrRemoteId,
      );
      if (!data)
        throw threadNotFoundError(threadIdOrRemoteId, "unarchiving it");
      if (data.status !== "archived") {
        throw threadStatusError(
          threadIdOrRemoteId,
          data.status,
          "be unarchived",
        );
      }
      if (!currentAdapter.unarchive) {
        throw new Error(
          "Remote thread list adapter does not support unarchiving",
        );
      }
      const mutation = session.mutations.reserve(data.id, data);
      return store.optimisticUpdate(
        {
          execute: () =>
            mutation.run(async () => {
              try {
                const { remoteId } = await data.initializeTask;
                requireAdapterGeneration(adapterGeneration);
                if (!currentAdapter.unarchive) {
                  throw new Error(
                    "Remote thread list adapter does not support unarchiving",
                  );
                }
                return await currentAdapter.unarchive(remoteId);
              } catch (error) {
                if (adapterGeneration === session.adapterGeneration) {
                  await ensureNotMain(data.id);
                }
                throw error;
              }
            }),
          optimistic: (state) => updateStatusReducer(state, data.id, "regular"),
        },
        mutation.optimisticOrder,
      );
    },
    [ensureNotMain, requireAdapterGeneration, session, store],
  );

  const deleteThread = useCallback(
    async (threadIdOrRemoteId: string) => {
      const currentAdapter = session.adapter;
      const adapterGeneration = session.adapterGeneration;
      const data = getExposedThreadData(
        store.value,
        session.mainThreadId,
        threadIdOrRemoteId,
      );
      if (!data) throw threadNotFoundError(threadIdOrRemoteId, "deleting it");
      if (data.status !== "regular" && data.status !== "archived") {
        throw threadStatusError(threadIdOrRemoteId, data.status, "be deleted");
      }
      const result = await runThreadRemoval({
        data,
        store,
        mutations: session.mutations,
        ensureNotMain,
        isMain: () => isSameThread(store.value, data.id, session.mainThreadId),
        requireCurrentAdapter: () =>
          requireAdapterGeneration(adapterGeneration),
        execute: (remoteId) => currentAdapter.delete(remoteId),
        optimistic: (state, remoteId) =>
          deleteThreadReducer(state, data.id, remoteId),
      });
      await leaveRemovedMainThread(data.id);
      // An adapter swap resets the optimistic layer, and a listed thread's slot
      // id is its remote id, so a replacement adapter can re-list this slot
      // while the deletion is in flight.
      if (getThreadData(store.value, data.id) !== undefined) return result;
      lifetimes.release(data.id);
      clearThreadTitleState(session.titleStates, data.id);
      session.pendingAutomaticTitles.delete(data.id);
      onDelete?.(data.id);
      return result;
    },
    [
      ensureNotMain,
      leaveRemovedMainThread,
      lifetimes,
      onDelete,
      requireAdapterGeneration,
      session,
      store,
    ],
  );

  const generateTitle = useCallback(
    async (
      threadIdOrRemoteId: string,
      messages: readonly ThreadMessage[] | undefined,
      options?: { automatic?: boolean },
      afterRun = false,
    ) => {
      const currentAdapter = session.adapter;
      const adapterGeneration = session.adapterGeneration;
      const data = getThreadData(store.value, threadIdOrRemoteId);
      if (!data) {
        throw threadNotFoundError(threadIdOrRemoteId, "generating its title");
      }
      if (data.status === "new") {
        throw threadStatusError(
          threadIdOrRemoteId,
          data.status,
          "generate a title",
        );
      }
      const threadLifetime = lifetimes.signalFor(data.id, ownerDestroySignal);
      const { remoteId } = await data.initializeTask;
      requireAdapterGeneration(adapterGeneration);
      if (
        !backgroundThreads &&
        !isSameThread(store.value, data.id, session.mainThreadId)
      ) {
        return;
      }
      if (!messages) return;
      const isRemoved = () =>
        threadLifetime.aborted ||
        getThreadData(store.baseValue, data.id) === undefined;
      await runThreadTitleGeneration({
        states: session.titleStates,
        threadId: data.id,
        automatic: options?.automatic === true,
        reconcileExplicitClaimsOnRetraction: true,
        messages,
        generate: async (onTitle) => {
          if (isRemoved()) return;
          const stream = await currentAdapter.generateTitle(remoteId, messages);
          requireAdapterGeneration(adapterGeneration);
          await applyTitleStream(stream, onTitle);
        },
        rename: async (title) => {
          const mutation = session.mutations.reserve(data.id, data);
          await mutation.run(async () => {
            requireAdapterGeneration(adapterGeneration);
            if (isRemoved()) return;
            await currentAdapter.rename(remoteId, title);
          });
        },
        readTitle: async () => {
          requireAdapterGeneration(adapterGeneration);
          if (isRemoved()) return undefined;
          const { title } = await currentAdapter.fetch(remoteId);
          requireAdapterGeneration(adapterGeneration);
          return title;
        },
        applyTitle: async (title) => {
          if (isRemoved()) return;
          await store.optimisticUpdate({
            execute: async () => {},
            optimistic: (state) => {
              if (adapterGeneration !== session.adapterGeneration) return state;
              const current = getThreadData(state, data.id);
              if (!current) return state;
              return {
                ...state,
                threadData: {
                  ...state.threadData,
                  [current.id]: {
                    ...current,
                    title,
                  },
                },
              };
            },
          });
        },
        afterRun: afterRun
          ? () => {
              requireAdapterGeneration(adapterGeneration);
              if (ownerDestroySignal?.aborted)
                throw new ThreadListDestroyedError();
              return getThreadData(store.value, data.id)?.title;
            }
          : undefined,
      });
    },
    [
      backgroundThreads,
      lifetimes,
      ownerDestroySignal,
      requireAdapterGeneration,
      session,
      store,
    ],
  );

  const detach = useCallback(
    async (threadId: string) => {
      do {
        try {
          await ensureNotMain(threadId);
        } catch (error) {
          if (threadId !== store.value.newThreadId) throw error;
        }
        // The new thread stays mounted, including a thread whose failed first
        // save made it the new thread again while main moved off it.
        if (threadId === store.value.newThreadId) return;
      } while (isSameThread(store.value, threadId, session.mainThreadId));
      lifetimes.release(threadId);
      session.startedIds.delete(threadId);
      setStartedIds((prev) => prev.filter((id) => id !== threadId));
    },
    [ensureNotMain, lifetimes, session, store],
  );

  const { mainThreadClient, itemOrder, threadListItems, bodyMethodsOf } =
    useRemoteThreadListView({
      listState,
      mainThreadId,
      initialMainId,
      startedIds,
      pendingAutomaticTitles: session.pendingAutomaticTitles,
      backgroundThreads,
      hosted: ensureThread !== undefined,
      lifetimes,
      ownerDestroySignal,
      threadFactory,
      useAdapters: ensureThread ? undefined : adapter.unstable_useAdapters,
      runningThreads: adapter.unstable_runningThreads,
      onSwitchTo: (id, options) => switchToThread(id, options),
      onRename: rename,
      // Like reload, a write resolves once getState() reports it, so its caller can read it back.
      onUpdateCustom: (id, custom) =>
        afterStateCommit(updateCustom(id, custom)),
      onArchive: archive,
      onUnarchive: unarchive,
      onDelete: deleteThread,
      onGenerateTitle: generateTitle,
      onInitialize: (id) =>
        afterStateCommit(initialize(id)).then(toInitializeResult),
      onDetach: detach,
      hasThreadRuntime,
    });

  useEffect(() => {
    const clearIntent = () => {
      session.newThreadIntent?.unsubscribe();
      session.newThreadIntent = undefined;
    };
    ownerDestroySignal?.addEventListener("abort", clearIntent, { once: true });
    return () => {
      ownerDestroySignal?.removeEventListener("abort", clearIntent);
      clearIntent();
    };
  }, [ownerDestroySignal, session]);

  const mainRemoteId = getThreadData(listState, mainThreadId)?.remoteId;
  useEffect(() => {
    notifyRemoteId(mainRemoteId, true);
  }, [mainRemoteId, notifyRemoteId, onThreadIdChange]);

  useEffect(() => {
    if (session.isFirstThreadIdEffect) {
      session.isFirstThreadIdEffect = false;
      session.lastControlledThreadId = threadId;
      if (threadId === undefined) return;
      handleThreadListAction("switch", () => {
        const task = switchToThread(threadId, undefined, false);
        session.controlledSwitchGeneration = session.switchGeneration;
        session.controlledSwitchAdapter = session.adapter;
        return task;
      });
      return;
    }
    if (Object.is(session.lastControlledThreadId, threadId)) return;
    session.lastControlledThreadId = threadId;
    if (threadId === undefined) {
      handleThreadListAction("create", () => {
        const task = switchToNewThread(false, true);
        session.controlledSwitchGeneration = session.switchGeneration;
        session.controlledSwitchAdapter = session.adapter;
        return task;
      });
      return;
    }
    handleThreadListAction("switch", () => {
      const task = switchToThread(threadId, undefined, false);
      session.controlledSwitchGeneration = session.switchGeneration;
      session.controlledSwitchAdapter = session.adapter;
      return task;
    });
  }, [session, switchToNewThread, switchToThread, threadId]);

  // A controlled switch can fail before the list knows its thread; apply it
  // again once a load lands, unless another switch has started since.
  useEffect(() => {
    const controlledId = session.lastControlledThreadId;
    if (listState.isLoading || listState.isLoadingMore) return;
    if (controlledId === undefined) return;
    if (session.controlledSwitchGeneration !== session.switchGeneration) return;
    if (
      !reopenControlledThreadOnAdapterChange &&
      session.controlledReloadPending &&
      listState.loadError !== undefined
    )
      return;
    if (
      !session.controlledReloadPending &&
      getThreadData(listState, controlledId) === undefined
    )
      return;
    const retryAfterFailure =
      reopenControlledThreadOnAdapterChange && session.controlledReloadPending;
    session.controlledReloadPending = false;
    if (isSameThread(listState, controlledId, session.mainThreadId)) return;
    handleThreadListAction("switch", () => {
      const task = switchToThread(controlledId, undefined, false);
      const switchGeneration = session.switchGeneration;
      const switchAdapter = session.adapter;
      session.controlledSwitchGeneration = switchGeneration;
      session.controlledSwitchAdapter = switchAdapter;
      if (retryAfterFailure) {
        void task.catch(() => {
          if (
            session.switchGeneration === switchGeneration &&
            session.controlledSwitchGeneration === switchGeneration &&
            session.lastControlledThreadId === controlledId &&
            session.adapter === switchAdapter
          ) {
            session.controlledReloadPending = true;
          }
        });
      }
      return task;
    });
    // oxlint-disable-next-line react/exhaustive-deps -- runs when a load settles
  }, [settledLoads]);

  const state = useMemo(
    () => ({
      mainThreadId,
      newThreadId: listState.newThreadId ?? null,
      isLoading: listState.isLoading,
      canUnarchive: !!adapter.unarchive,
      loadError: listState.loadError,
      switchError: listState.switchError,
      isLoadingMore: listState.isLoadingMore,
      hasMore: listState.cursor !== undefined,
      threadIds: listState.threadIds,
      archivedThreadIds: listState.archivedThreadIds,
      threadItems: threadListItems.state,
      main: mainThreadClient.state,
    }),
    [
      listState.archivedThreadIds,
      adapter.unarchive,
      listState.cursor,
      listState.isLoading,
      listState.loadError,
      listState.switchError,
      listState.isLoadingMore,
      listState.newThreadId,
      listState.threadIds,
      mainThreadClient.state,
      mainThreadId,
      threadListItems.state,
    ],
  );

  const reloadMainThread = () => {
    if (getThreadData(store.value, mainThreadId)?.status === "new") {
      return RESOLVED_PROMISE;
    }
    return (
      mainThreadClient.methods.unstable_refetchThread?.() ?? RESOLVED_PROMISE
    );
  };

  return {
    getState: () => state,
    switchToThread: (id, options) => {
      handleThreadListAction("switch", () => switchToThread(id, options));
    },
    switchToNewThread: () => {
      handleThreadListAction("create", () => switchToNewThread());
    },
    getLoadThreadsPromise: () => afterStateCommit(getLoadThreadsPromise()),
    reload: () => afterStateCommit(reload()),
    reloadMainThread,
    loadMore: () => afterStateCommit(loadMore()),
    item: (selector) => {
      if (selector === "main") {
        const index = itemOrder.findIndex((item) =>
          itemMatchesId(item, listState, mainThreadId),
        );
        return threadListItems.get({ index });
      }
      if ("id" in selector) {
        const index = itemOrder.findIndex((item) =>
          itemMatchesId(item, listState, selector.id),
        );
        return threadListItems.get({ index });
      }
      const ids = selector.archived
        ? listState.archivedThreadIds
        : listState.threadIds;
      const id = ids[selector.index];
      if (id === undefined) {
        return threadListItems.get({ index: -1 });
      }
      const index = itemOrder.findIndex((item) =>
        itemMatchesId(item, listState, id),
      );
      return threadListItems.get({ index });
    },
    thread: () => mainThreadClient.methods,
    __internal_getRawActions: () => ({
      switchToThread,
      switchToNewThread,
      rename,
      archive,
      unarchive,
      delete: deleteThread,
      detach,
      generateTitle,
      initialize,
      reload,
      reloadMainThread,
      getLoadThreadsPromise,
      loadMore,
    }),
    __internal_getThreadBody: bodyMethodsOf,
  };
};

/**
 * `AuiConfig` `threads` entry backed by a `RemoteThreadListAdapter`. Thread
 * bodies are born from the `thread` factory inside the client tree, so any
 * `AssistantClient` host can run a remote or cloud list. Per-thread history
 * and attachments come from `unstable_useAdapters`. `useRemoteThreadListRuntime`
 * uses the same hook except while it renders `unstable_Provider`, which it does only when the adapter it mounts with has one. Key the factory
 * with `withKey` so history reloads when the visible thread changes.
 * With `backgroundThreads`, every visited thread stays mounted: runs continue
 * across switches, per-item `isRunning` is live, and freshly initialized
 * threads title themselves.
 */
export const RemoteThreadList = resource(useRemoteThreadList);

attachTransformScopes(useRemoteThreadList, inMemoryThreadListTransformScopes);
