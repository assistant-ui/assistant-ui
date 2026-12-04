import type { OptimisticState } from "../../runtimes/remote-thread-list/optimistic-state";
import type {
  RemoteThreadData,
  RemoteThreadState,
} from "../../runtimes/remote-thread-list/remote-thread-state";
import type { ThreadMutationQueue } from "../../runtimes/remote-thread-list/thread-mutation-queue";

export const runThreadRemoval = async ({
  data,
  store,
  mutations,
  ensureNotMain,
  isMain,
  requireCurrentAdapter,
  execute,
  optimistic,
}: {
  data: Exclude<RemoteThreadData, { status: "new" }>;
  store: OptimisticState<RemoteThreadState>;
  mutations: ThreadMutationQueue;
  ensureNotMain: (id: string) => Promise<void>;
  isMain: () => boolean;
  requireCurrentAdapter: () => void;
  execute: (remoteId: string) => Promise<void>;
  optimistic: (
    state: RemoteThreadState,
    remoteId: string | undefined,
  ) => RemoteThreadState;
}) => {
  const mutation = mutations.reserve(data.id, data);
  let remoteId: string | undefined;
  let canApplyOptimisticUpdate = false;
  const selectionMoved = (async () => {
    do {
      await ensureNotMain(data.id);
    } while (isMain());
    requireCurrentAdapter();
    canApplyOptimisticUpdate = true;
    store.update(store.baseValue);
  })();

  try {
    return await store.optimisticUpdate(
      {
        execute: async () => {
          await selectionMoved;
          return mutation.run(async () => {
            ({ remoteId } = await data.initializeTask);
            requireCurrentAdapter();
            return execute(remoteId);
          });
        },
        optimistic: (state) =>
          canApplyOptimisticUpdate ? optimistic(state, remoteId) : state,
      },
      mutation.optimisticOrder,
    );
  } finally {
    mutation.cancel();
  }
};
