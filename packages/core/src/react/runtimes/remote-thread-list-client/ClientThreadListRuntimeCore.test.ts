import { flushTapSync, resource } from "@assistant-ui/tap";
import {
  AuiConfig,
  createAssistantClient,
  type AssistantClientHandle,
} from "@assistant-ui/store/client";
import { describe, expect, it, vi } from "vitest";
import { makeAdapter } from "../../../tests/remote-thread-list-test-helpers";
import type { ThreadListItemRuntimeState } from "../../../runtime/api/bindings";
import { ThreadListRuntimeImpl } from "../../../runtime/api/thread-list-runtime";
import {
  ThreadRuntimeImpl,
  type ThreadRuntime,
} from "../../../runtime/api/thread-runtime";
import type { ThreadListItemCoreState } from "../../../runtime/interfaces/thread-list-runtime-core";
import { RemoteThreadList } from "../../client/RemoteThreadList";
import { EMPTY_THREAD_CORE } from "../../../runtimes/remote-thread-list/empty-thread-core";
import {
  ShallowMemoizeSubject,
  SKIP_UPDATE,
} from "../../../subscribable/subscribable";
import { ClientThreadListRuntimeCore } from "./ClientThreadListRuntimeCore";

const waitFor = (assertion: () => void) =>
  vi.waitFor(assertion, { interval: 10 });

const stubThreadState = { isRunning: false, messages: [] };
const stubComposerState = {};
const stubSuggestionsState = { suggestions: [] };
const stubComposer = { getState: () => stubComposerState };
const stubSuggestions = { getState: () => stubSuggestionsState };

const StubThread = resource(function useStubThread() {
  return {
    getState: () => stubThreadState,
    composer: () => stubComposer,
    suggestions: () => stubSuggestions,
  };
});

const mountFacade = () => {
  const adapter = makeAdapter({
    list: vi.fn(async () => ({
      threads: [
        { status: "regular" as const, remoteId: "t1", title: "One" },
        { status: "regular" as const, remoteId: "t2", title: "Two" },
      ],
    })),
    updateCustom: vi.fn(async () => {}),
  });
  const handle = createAssistantClient(
    AuiConfig({
      threads: RemoteThreadList({
        adapter,
        thread: () => StubThread() as never,
      }),
    }),
  );
  const facade = new ClientThreadListRuntimeCore(
    "test",
    handle,
    () => ({}) as never,
    false,
  );
  handle.subscribe(() => {});
  return { adapter, handle, facade };
};

describe("ClientThreadListRuntimeCore", () => {
  it("mirrors loaded client state and notifies subscribers when it changes", async () => {
    const { handle, facade } = mountFacade();
    const notified = vi.fn();
    const unsubscribe = facade.subscribe(notified);
    const threads = handle.getClient().threads;

    await threads.getLoadThreadsPromise();
    await waitFor(() => expect(facade.threadIds).toEqual(["t1", "t2"]));
    const assertState = () => {
      const state = threads.getState();
      expect(facade.isLoading).toBe(state.isLoading);
      expect(facade.threadIds).toEqual(state.threadIds);
      expect(facade.mainThreadId).toBe(state.mainThreadId);
      expect(facade.loadError).toBe(state.loadError);
      expect(facade.switchError).toBe(state.switchError);
    };
    assertState();
    notified.mockClear();

    await flushTapSync(() => facade.switchToThread("t2"));
    await waitFor(() => expect(facade.mainThreadId).toBe("t2"));
    assertState();
    expect(notified).toHaveBeenCalled();

    unsubscribe();
    facade.__internal_dispose();
    handle.destroy();
  });

  it("switches to a listed thread and then to a new thread through the client", async () => {
    const { handle, facade } = mountFacade();
    const threads = handle.getClient().threads;
    await threads.getLoadThreadsPromise();

    await flushTapSync(() => facade.switchToThread("t2"));
    await waitFor(() => expect(threads.getState().mainThreadId).toBe("t2"));
    expect(facade.mainThreadId).toBe("t2");

    await flushTapSync(() => facade.switchToNewThread());
    await waitFor(() => expect(threads.getState().mainThreadId).not.toBe("t2"));
    expect(facade.mainThreadId).toBe(threads.getState().mainThreadId);
    expect(threads.getState().newThreadId).toBe(facade.mainThreadId);

    facade.__internal_dispose();
    handle.destroy();
  });

  it("finds no runtime for an unknown thread or a listed thread without one, and the main thread falls back to the placeholder", async () => {
    const { handle, facade } = mountFacade();
    await handle.getClient().threads.getLoadThreadsPromise();
    await waitFor(() => expect(facade.threadIds).toEqual(["t1", "t2"]));

    expect(facade.getThreadRuntimeCore("missing")).toBeUndefined();
    expect(facade.getThreadRuntimeCore("t1")).toBeUndefined();
    expect(facade.getMainThreadRuntimeCore()).toBe(EMPTY_THREAD_CORE);

    facade.__internal_dispose();
    handle.destroy();
  });

  it("routes item operations to the adapter with remote ids", async () => {
    const { adapter, handle, facade } = mountFacade();
    await handle.getClient().threads.getLoadThreadsPromise();

    await facade.rename("t1", "Renamed");
    expect(adapter.rename).toHaveBeenCalledExactlyOnceWith("t1", "Renamed");

    const custom = { color: "blue" };
    await facade.updateCustom("t1", custom);
    expect(adapter.updateCustom).toHaveBeenCalledExactlyOnceWith("t1", custom);

    await facade.archive("t2");
    expect(adapter.archive).toHaveBeenCalledExactlyOnceWith("t2");

    facade.__internal_dispose();
    handle.destroy();
  });

  it("resolves an unlisted item from the thread body's list item, then from the pending thread until the list changes", async () => {
    const listed: ThreadListItemCoreState = {
      id: "listed",
      remoteId: "remote-listed",
      externalId: undefined,
      status: "regular",
    };
    const pending: ThreadListItemCoreState = {
      id: "local",
      remoteId: undefined,
      externalId: undefined,
      status: "new",
    };
    const bodyItem: ThreadListItemRuntimeState = {
      ...pending,
      isMain: false,
      isRunning: false,
      isMounted: true,
    };
    const path = {
      ref: "threads[local]",
      threadSelector: { type: "threadId" as const, threadId: "local" },
    };
    let currentItem: ThreadListItemRuntimeState | undefined = bodyItem;
    const runtime = new ThreadRuntimeImpl(
      {
        path,
        getState: () => EMPTY_THREAD_CORE,
        subscribe: () => () => {},
        outerSubscribe: () => () => {},
      },
      new ShallowMemoizeSubject({
        path,
        getState: () => currentItem ?? SKIP_UPDATE,
        subscribe: () => () => {},
      }),
    );
    let threadItems = [listed];
    let hasBody = false;
    const threads = {
      getState: () => ({ threadItems }),
      __internal_getThreadBody: (id: string) =>
        hasBody && id === "local"
          ? { __internal_getRuntime: () => runtime }
          : undefined,
    };
    const facade = new ClientThreadListRuntimeCore(
      "test",
      {
        getClient: () => ({ threads }),
        subscribe: () => () => {},
        destroy: () => {},
      } as unknown as AssistantClientHandle,
      () => ({}) as never,
      false,
    );

    expect(facade.getItemById("local")).toBeUndefined();
    const ensured = facade.__internal_ensureThread(pending).catch(() => {});
    expect(facade.getItemById("local")).toBe(pending);
    expect(facade.getItemById("remote-listed")).toBe(listed);

    hasBody = true;
    expect(facade.getItemById("local")).toBe(bodyItem);

    currentItem = { ...bodyItem, title: "Updated" };
    expect(facade.getItemById("local")?.title).toBe("Updated");
    currentItem = undefined;
    expect(facade.getItemById("local")?.title).toBe("Updated");

    hasBody = false;
    expect(facade.getItemById("local")).toBe(pending);
    threadItems = [listed];
    expect(facade.getItemById("local")).toBeUndefined();

    facade.__internal_dispose();
    await ensured;
  });

  it("reads a retained list-backed body after its row leaves the list", () => {
    const item: ThreadListItemCoreState = {
      id: "original",
      remoteId: "remote",
      externalId: undefined,
      status: "regular",
    };
    let items = [item];
    let body: ThreadRuntime | undefined;
    const threads = {
      getState: () => ({ mainThreadId: item.id, threadItems: items }),
      __internal_getThreadBody: (id: string) =>
        body && id === item.id
          ? { __internal_getRuntime: () => body }
          : undefined,
    };
    const facade = new ClientThreadListRuntimeCore(
      "test",
      {
        getClient: () => ({ threads }),
        subscribe: () => () => {},
        destroy: () => {},
      } as unknown as AssistantClientHandle,
      () => ({}) as never,
      false,
    );
    try {
      body = new ThreadListRuntimeImpl(facade).getById(item.id);
      items = [];
      expect(facade.getItemById(item.id)).toMatchObject(item);
      body = undefined;
      expect(facade.getItemById(item.id)).toBeUndefined();
    } finally {
      facade.__internal_dispose();
    }
  });
});
