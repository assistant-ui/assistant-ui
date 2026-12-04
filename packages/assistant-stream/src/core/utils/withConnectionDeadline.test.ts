import { describe, expect, it, vi } from "vitest";
import { withConnectionDeadline } from "./withConnectionDeadline";

describe("withConnectionDeadline", () => {
  it("observes a late rejection after reporting an expired deadline", async () => {
    const operation = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("late rejection")), 0),
    );
    const timeoutError = new Error("deadline expired");
    await expect(
      withConnectionDeadline(operation, Date.now(), 0, () => timeoutError),
    ).rejects.toBe(timeoutError);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it("waits for the full deadline across the timer delay limit", async () => {
    vi.useFakeTimers();
    try {
      const timeoutMs = 30 * 24 * 60 * 60 * 1000;
      const timeoutError = new Error("deadline expired");
      const rejected = vi.fn();
      const result = withConnectionDeadline(
        new Promise<never>(() => {}),
        Date.now(),
        timeoutMs,
        () => timeoutError,
      ).catch(rejected);

      await vi.advanceTimersByTimeAsync(timeoutMs - 1);
      expect(rejected).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await result;
      expect(rejected).toHaveBeenCalledExactlyOnceWith(timeoutError);
    } finally {
      vi.useRealTimers();
    }
  });
});
