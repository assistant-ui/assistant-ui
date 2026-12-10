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
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(15_000);
      expect(list).toHaveBeenCalledTimes(1);
      expect([...store.getSnapshot()]).toEqual(["a"]);

      enabled = false;
      await vi.advanceTimersByTimeAsync(3_000);
      expect(store.getSnapshot().size).toBe(0);

      const reads = list.mock.calls.length;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(list.mock.calls.length).toBe(reads);
    } finally {
      unsubscribe();
    }
  });

  it("stops waking a hidden page and reads again when it is shown", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T00:00:00Z"));
    const visibility = {
      hidden: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("document", visibility);
    const { cloud, list } = createCloud(() => [runningThread("a")]);
    const store = cloudRunningThreadsOf(cloud, () => ({
      enabled: true,
      staleAfter: undefined,
    }));
    const unsubscribe = store.subscribe(() => {});
    try {
      await vi.advanceTimersByTimeAsync(60_000);
      expect(list).not.toHaveBeenCalled();

      const handler = visibility.addEventListener.mock.calls.find(
        ([type]) => type === "visibilitychange",
      )?.[1];
      expect(handler).toBeTypeOf("function");

      visibility.hidden = false;
      handler();
      await vi.advanceTimersByTimeAsync(0);
      expect(list).toHaveBeenCalledTimes(1);
      expect([...store.getSnapshot()]).toEqual(["a"]);
    } finally {
      unsubscribe();
    }
    expect(visibility.removeEventListener).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function),
    );
  });
});
