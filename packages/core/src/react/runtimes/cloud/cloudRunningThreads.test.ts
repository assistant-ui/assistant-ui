import { type AssistantCloud, CloudAPIError } from "assistant-cloud";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CloudThread, cloudRunningThreadsOf } from "./cloudRunningThreads";

const runningThread = (id: string) =>
  ({
    id,
    run: {
      status: "running" as const,
      message_id: null,
      parent_id: null,
      last_heartbeat_ms_ago: 0,
    },
  }) as unknown as CloudThread;

const createCloud = (threads: () => unknown[]) => {
  const list = vi.fn(async () => ({ threads: threads() }));
  const get = vi.fn(async () => undefined);
  return {
    cloud: { threads: { list, get } } as unknown as AssistantCloud,
    list,
    get,
  };
};

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

const createVisibility = (hidden: boolean) => {
  const listeners = new Set<() => void>();
  return {
    document: {
      get hidden() {
        return hidden;
      },
      addEventListener: vi.fn((type: string, fn: () => void) => {
        if (type === "visibilitychange") listeners.add(fn);
      }),
      removeEventListener: vi.fn((type: string, fn: () => void) => {
        if (type === "visibilitychange") listeners.delete(fn);
      }),
    },
    setHidden(next: boolean) {
      hidden = next;
      for (const listener of listeners) listener();
    },
  };
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("cloudRunningThreads", () => {
  it("drops the running threads once the option is switched off", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    let enabled = true;
    const { cloud, list } = createCloud(() => [runningThread("a")]);
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled,
      staleAfter: undefined,
    }));
    const changed = vi.fn();
    const unsubscribe = store.subscribe(changed);
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect(list).toHaveBeenCalledTimes(1);
      expect([...store.getSnapshot()]).toEqual(["a"]);

      enabled = false;
      expect(store.getSnapshot().size).toBe(0);
      await vi.advanceTimersByTimeAsync(3_000);
      expect(store.getSnapshot().size).toBe(0);
      expect(changed).toHaveBeenCalledTimes(2);

      const reads = list.mock.calls.length;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(list.mock.calls.length).toBe(reads);
    } finally {
      unsubscribe();
    }
  });

  it("ignores an in-flight list response that resolves after the option turns off", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    let enabled = true;
    const pending = deferred<{ threads: unknown[] }>();
    const list = vi.fn(() => pending.promise);
    const get = vi.fn(async () => undefined);
    const cloud = { threads: { list, get } } as unknown as AssistantCloud;
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect(list).toHaveBeenCalledTimes(1);

      enabled = false;
      pending.resolve({ threads: [runningThread("a")] });
      await Promise.resolve();
      await Promise.resolve();

      expect(store.getSnapshot().size).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(list).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });

  it("clears pending timers while hidden and reads again when shown", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const visibility = createVisibility(true);
    vi.stubGlobal("document", visibility.document);
    const { cloud, list } = createCloud(() => [runningThread("a")]);
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(list).not.toHaveBeenCalled();

      visibility.setHidden(false);
      await vi.advanceTimersByTimeAsync(0);
      expect(list).toHaveBeenCalledTimes(1);
      expect([...store.getSnapshot()]).toEqual(["a"]);
      expect(vi.getTimerCount()).toBe(1);

      visibility.setHidden(true);
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(list).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
    expect(visibility.document.removeEventListener).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function),
    );
  });

  it("skips off-page thread reads if the page hides while list is in flight", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const visibility = createVisibility(false);
    vi.stubGlobal("document", visibility.document);
    const pendingList = deferred<{ threads: unknown[] }>();
    const list = vi
      .fn<() => Promise<{ threads: unknown[] }>>()
      .mockResolvedValueOnce({ threads: [runningThread("a")] })
      .mockImplementationOnce(() => pendingList.promise);
    const get = vi.fn(async () => runningThread("a"));
    const cloud = { threads: { list, get } } as unknown as AssistantCloud;
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect([...store.getSnapshot()]).toEqual(["a"]);

      await vi.advanceTimersByTimeAsync(3_000);
      expect(list).toHaveBeenCalledTimes(2);

      visibility.setHidden(true);
      pendingList.resolve({ threads: [] });
      await Promise.resolve();
      await Promise.resolve();

      expect(get).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      unsubscribe();
    }
  });

  it("reads a bounded number of off-page threads per tick", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const ids = Array.from({ length: 12 }, (_, index) => `t${index}`);
    let listed = ids.map(runningThread);
    const list = vi.fn(async () => ({ threads: listed }));
    const get = vi.fn(async (id: string) => runningThread(id));
    const cloud = { threads: { list, get } } as unknown as AssistantCloud;
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect([...store.getSnapshot()]).toEqual(ids);

      // Every running thread falls off the first page at once.
      listed = [];
      await vi.advanceTimersByTimeAsync(3_000);
      expect(get.mock.calls.map(([id]) => id)).toEqual(ids.slice(0, 5));

      await vi.advanceTimersByTimeAsync(3_000);
      expect(get.mock.calls.map(([id]) => id)).toEqual(ids.slice(0, 10));

      await vi.advanceTimersByTimeAsync(3_000);
      expect(new Set(get.mock.calls.map(([id]) => id))).toEqual(new Set(ids));
      expect([...store.getSnapshot()]).toEqual(ids);
    } finally {
      unsubscribe();
    }
  });

  it("retries a failed off-page read at the idle pace, then stops reading the thread", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    let listed = [runningThread("a")];
    const list = vi.fn(async () => ({ threads: listed }));
    const get = vi.fn(async () => {
      throw new Error("boom");
    });
    const cloud = { threads: { list, get } } as unknown as AssistantCloud;
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect([...store.getSnapshot()]).toEqual(["a"]);

      listed = [];
      await vi.advanceTimersByTimeAsync(3_000);
      expect(get).toHaveBeenCalledTimes(1);

      // The next read waits instead of firing on the running tick.
      await vi.advanceTimersByTimeAsync(3_000);
      expect(get).toHaveBeenCalledTimes(1);

      // A thread whose read keeps failing stops reading as running.
      await vi.advanceTimersByTimeAsync(120_000);
      expect(get).toHaveBeenCalledTimes(5);
      expect(store.getSnapshot().size).toBe(0);
    } finally {
      unsubscribe();
    }
  });

  it("refreshes immediately after an in-flight poll when the page becomes visible", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const visibility = createVisibility(false);
    vi.stubGlobal("document", visibility.document);
    const firstList = deferred<{ threads: unknown[] }>();
    const list = vi
      .fn<() => Promise<{ threads: unknown[] }>>()
      .mockImplementationOnce(() => firstList.promise)
      .mockResolvedValueOnce({ threads: [runningThread("b")] });
    const get = vi.fn(async () => undefined);
    const cloud = { threads: { list, get } } as unknown as AssistantCloud;
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect(list).toHaveBeenCalledTimes(1);

      visibility.setHidden(true);
      visibility.setHidden(false);
      firstList.resolve({ threads: [] });
      await vi.advanceTimersByTimeAsync(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect([...store.getSnapshot()]).toEqual(["b"]);
    } finally {
      unsubscribe();
    }
  });

  it("suppresses a recently settled thread for the running poll window, then accepts it again", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const { cloud } = createCloud(() => []);
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));

    store.settled("a");
    store.record([runningThread("a")]);
    expect(store.getSnapshot().size).toBe(0);

    await vi.advanceTimersByTimeAsync(3_000);
    store.record([runningThread("a")]);
    expect(store.getSnapshot().size).toBe(0);

    await vi.advanceTimersByTimeAsync(1);
    store.record([runningThread("a")]);
    expect([...store.getSnapshot()]).toEqual(["a"]);

    store.settled("a");
    expect(store.getSnapshot().size).toBe(0);
    store.record([runningThread("a")]);
    expect(store.getSnapshot().size).toBe(0);

    await vi.advanceTimersByTimeAsync(3_001);
    store.record([runningThread("a")]);
    expect([...store.getSnapshot()]).toEqual(["a"]);
  });

  it("logs a warning once per thread-list poll failure streak and warns again after recovery", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const firstError = new Error("list failed 1");
    const secondError = new Error("list failed 2");
    const thirdError = new Error("list failed 3");
    const list = vi
      .fn<() => Promise<{ threads: unknown[] }>>()
      .mockRejectedValueOnce(firstError)
      .mockRejectedValueOnce(secondError)
      .mockResolvedValueOnce({ threads: [runningThread("a")] })
      .mockRejectedValueOnce(thirdError);
    const get = vi.fn(async () => undefined);
    const cloud = { threads: { list, get } } as unknown as AssistantCloud;
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        "[assistant-ui] Cloud running-threads poll failed:",
        firstError,
      );
      expect(store.getSnapshot().size).toBe(0);

      // Consecutive failures within the same streak do not repeat the warning.
      await vi.advanceTimersByTimeAsync(15_000);
      expect(warn).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(15_000);
      expect([...store.getSnapshot()]).toEqual(["a"]);
      expect(warn).toHaveBeenCalledTimes(1);

      // A new failure after recovery starts a new streak and warns once again.
      await vi.advanceTimersByTimeAsync(3_000);
      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn).toHaveBeenNthCalledWith(
        2,
        "[assistant-ui] Cloud running-threads poll failed:",
        thirdError,
      );
    } finally {
      unsubscribe();
    }
  });

  it("logs a warning for non-404 off-page thread read failures, but not for 404", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let listed = [runningThread("missing"), runningThread("broken")];
    const list = vi.fn(async () => ({ threads: listed }));
    const getError = new Error("server error");
    const get = vi.fn(async (id: string) => {
      if (id === "missing") throw new CloudAPIError("not found", 404);
      throw getError;
    });
    const cloud = { threads: { list, get } } as unknown as AssistantCloud;
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect([...store.getSnapshot()]).toEqual(["missing", "broken"]);

      listed = [];
      await vi.advanceTimersByTimeAsync(3_000);
      expect([...store.getSnapshot()]).toEqual(["broken"]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        '[assistant-ui] Could not read cloud thread "broken":',
        getError,
      );
    } finally {
      unsubscribe();
    }
  });
});
