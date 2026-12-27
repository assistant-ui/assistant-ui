import type { ToolCallTiming } from "@assistant-ui/core";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

export function testTaskElapsed(
  useTaskElapsed: (
    timing: ToolCallTiming | undefined,
    running: boolean,
  ) => number | undefined,
) {
  afterEach(cleanup);

  it("returns undefined without timing and the completed duration for settled work", () => {
    const { result, rerender } = renderHook(
      (timing: ToolCallTiming | undefined) => useTaskElapsed(timing, false),
    );
    expect(result.current).toBeUndefined();

    rerender({ startedAt: 1_000, completedAt: 3_400 });
    expect(result.current).toBe(2400);
  });

  it("catches up on mount, ticks, and stops when work ends", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(10_000);
      const { result, rerender } = renderHook(
        (running: boolean) => useTaskElapsed({ startedAt: 5_000 }, running),
        { initialProps: true },
      );
      expect(result.current).toBe(5000);

      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      expect(result.current).toBe(6000);

      rerender(false);
      expect(result.current).toBeUndefined();
      expect(vi.getTimerCount()).toBe(0);

      act(() => {
        vi.advanceTimersByTime(2_000);
      });
      expect(result.current).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
}
