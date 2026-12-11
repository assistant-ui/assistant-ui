import type { AssistantCloud } from "assistant-cloud";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cloudRunningThreadsOf } from "./cloudRunningThreads";

const runningThread = (id: string) => ({
  id,
  run: {
    status: "running" as const,
    message_id: null,
    parent_id: null,
    last_heartbeat_ms_ago: 0,
  },
});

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
});
