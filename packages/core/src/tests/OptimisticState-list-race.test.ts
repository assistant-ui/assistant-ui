import { describe, it, expect } from "vitest";
import { OptimisticState } from "../runtimes/remote-thread-list/optimistic-state";
import {
  type RemoteThreadState,
  type RemoteThreadData,
  createEmptyRemoteThreadState,
  createThreadMappingId,
  updateStatusReducer,
} from "../runtimes/remote-thread-list/remote-thread-state";
import { deferred } from "./remote-thread-list-test-helpers";

const EMPTY_STATE: RemoteThreadState = {
  ...createEmptyRemoteThreadState(),
  isLoading: false,
};

const serverThread = (remoteId: string): RemoteThreadData => ({
  id: remoteId,
  remoteId,
  externalId: undefined,
  status: "regular",
  title: remoteId,
  initializeTask: Promise.resolve({ remoteId, externalId: undefined }),
});

// Replaces the lists wholesale, so only the replay of completed optimistic
// effects can keep a stale response from undoing them.
const applyStaleList = (
  state: RemoteThreadState,
  remoteIds: readonly string[],
): RemoteThreadState => ({
  ...state,
  threadIds: remoteIds,
  archivedThreadIds: [],
  threadIdMap: {
    ...state.threadIdMap,
    ...Object.fromEntries(
      remoteIds.map((id) => [id, createThreadMappingId(id)]),
    ),
  },
  threadData: {
    ...state.threadData,
    ...Object.fromEntries(remoteIds.map((id) => [id, serverThread(id)])),
  },
});

const startList = (state: OptimisticState<RemoteThreadState>) => {
  const response = deferred<readonly string[]>();
  const settled = state.optimisticUpdate({
    execute: () => response.promise,
    loading: (s) => ({ ...s, isLoading: true }),
    then: applyStaleList,
  });
  return async (...remoteIds: string[]) => {
    response.resolve(remoteIds);
    await settled;
  };
};

const startStatusUpdate = (
  state: OptimisticState<RemoteThreadState>,
  threadId: string,
  status: "archived" | "deleted",
) => {
  const response = deferred<void>();
  const settled = state.optimisticUpdate({
    execute: () => response.promise,
    optimistic: (s) => updateStatusReducer(s, threadId, status),
  });
  return async () => {
    response.resolve();
    await settled;
  };
};

const getData = (state: RemoteThreadState, id: string) =>
  state.threadData[createThreadMappingId(id)];

// `value` still has completed effects layered on top right after the last
// transform settles; `baseValue` is what every later update builds on.
const settledStates = (state: OptimisticState<RemoteThreadState>) => [
  state.value,
  state.baseValue,
];

describe("list + delete race condition", () => {
  it("stale list() does not re-add a thread deleted before list started", async () => {
    const state = new OptimisticState(
      applyStaleList(EMPTY_STATE, ["thread-A"]),
    );

    const resolveDelete = startStatusUpdate(state, "thread-A", "deleted");
    const resolveList = startList(state);
    await resolveDelete();
    await resolveList("thread-A");

    for (const settled of settledStates(state)) {
      expect(settled.threadIds).toEqual([]);
      expect(getData(settled, "thread-A")).toBeUndefined();
    }
  });

  it("stale list() does not re-add a thread deleted while list was in flight", async () => {
    const state = new OptimisticState(EMPTY_STATE);

    const resolveList = startList(state);
    const resolveDelete = startStatusUpdate(state, "thread-A", "deleted");
    await resolveDelete();
    await resolveList("thread-A");

    for (const settled of settledStates(state)) {
      expect(settled.threadIds).toEqual([]);
      expect(getData(settled, "thread-A")).toBeUndefined();
    }
  });

  it("stale list() does not revert archive back to regular", async () => {
    const state = new OptimisticState(
      applyStaleList(EMPTY_STATE, ["thread-A"]),
    );

    const resolveList = startList(state);
    const resolveArchive = startStatusUpdate(state, "thread-A", "archived");
    await resolveArchive();
    await resolveList("thread-A");

    for (const settled of settledStates(state)) {
      expect(settled.threadIds).toEqual([]);
      expect(settled.archivedThreadIds).toEqual(["thread-A"]);
      expect(getData(settled, "thread-A")?.status).toBe("archived");
    }
  });

  it("threads NOT modified during list() are loaded normally", async () => {
    const state = new OptimisticState(EMPTY_STATE);

    const resolveList = startList(state);
    const resolveDelete = startStatusUpdate(state, "thread-A", "deleted");
    await resolveDelete();
    await resolveList("thread-A", "thread-B");

    for (const settled of settledStates(state)) {
      expect(settled.threadIds).toEqual(["thread-B"]);
      expect(getData(settled, "thread-B")).toMatchObject({
        remoteId: "thread-B",
        status: "regular",
      });
    }
  });

  it("list resolves before delete — no race, both work correctly", async () => {
    const state = new OptimisticState(EMPTY_STATE);

    const resolveList = startList(state);
    const resolveDelete = startStatusUpdate(state, "thread-A", "deleted");
    await resolveList("thread-A");

    expect(state.baseValue.threadIds).toEqual(["thread-A"]);
    expect(state.value.threadIds).toEqual([]);

    await resolveDelete();

    for (const settled of settledStates(state)) {
      expect(settled.threadIds).toEqual([]);
      expect(getData(settled, "thread-A")).toBeUndefined();
    }
  });
});
