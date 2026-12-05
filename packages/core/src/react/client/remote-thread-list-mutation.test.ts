import { assert, expect, it, vi } from "vitest";
import { OptimisticState } from "../../runtimes/remote-thread-list/optimistic-state";
import {
  appendThreadPage,
  createEmptyRemoteThreadState,
  deleteThreadReducer,
  getThreadData,
} from "../../runtimes/remote-thread-list/remote-thread-state";
import { ThreadMutationQueue } from "../../runtimes/remote-thread-list/thread-mutation-queue";
import { runThreadRemoval } from "./remote-thread-list-mutation";

it("keeps a reselected thread visible and releases its next mutation when switching away fails", async () => {
  const store = new OptimisticState(
    appendThreadPage(createEmptyRemoteThreadState(), {
      threads: [{ remoteId: "a", status: "regular" }],
    }),
  );
  const data = getThreadData(store.value, "a");
  assert(data?.status === "regular");
  const mutations = new ThreadMutationQueue();
  const firstSwitch = Promise.withResolvers<void>();
  const failure = new Error("Switch failed");
  const execute = vi.fn(async () => {});
  const removal = runThreadRemoval({
    data,
    store,
    mutations,
    ensureNotMain: vi
      .fn<() => Promise<void>>()
      .mockRejectedValue(failure)
      .mockReturnValueOnce(firstSwitch.promise),
    isMain: () => true,
    requireCurrentAdapter: () => {},
    execute,
    optimistic: (state, remoteId) =>
      deleteThreadReducer(state, data.id, remoteId),
  });
  const next = mutations
    .reserve(data.id, data)
    .run(async () => store.value.threadIds);

  expect(store.value.threadIds).toEqual(["a"]);
  firstSwitch.resolve();
  await expect(removal).rejects.toBe(failure);
  await expect(next).resolves.toEqual(["a"]);
  expect(execute).not.toHaveBeenCalled();
});
