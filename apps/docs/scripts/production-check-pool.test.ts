import { describe, expect, it } from "vitest";
import {
  checkInOrder,
  productionServerCount,
} from "./production-check-pool.mts";

describe("productionServerCount", () => {
  it("leaves one core for the checker and stops at three servers by default", () => {
    expect(productionServerCount(undefined, 3)).toBe(2);
    expect(productionServerCount(undefined, 8)).toBe(3);
  });

  it("starts one server on a single core", () => {
    expect(productionServerCount(undefined, 1)).toBe(1);
  });

  it("uses DOCS_BUILD_CPUS when it is set", () => {
    expect(productionServerCount("2", 8)).toBe(2);
  });

  it.each(["0", "-1", "1.5", "two"])("rejects DOCS_BUILD_CPUS=%s", (value) => {
    expect(() => productionServerCount(value, 8)).toThrow(
      "DOCS_BUILD_CPUS must be a positive integer",
    );
  });
});

describe("checkInOrder", () => {
  it("returns results in item order when later items finish first", async () => {
    const delays = [30, 0, 20, 0, 10];
    const results = await checkInOrder(delays, 3, async (delay) => {
      await new Promise((resolve) => setTimeout(resolve, delay));
      return delay;
    });
    expect(results).toEqual(delays);
  });

  it("keeps at most one check in flight per lane", async () => {
    let inFlight = 0;
    let peak = 0;
    const lanes = new Set<number>();
    await checkInOrder(Array.from({ length: 12 }), 4, async (_, lane) => {
      lanes.add(lane);
      peak = Math.max(peak, ++inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight--;
    });
    expect(peak).toBe(4);
    expect([...lanes].sort()).toEqual([0, 1, 2, 3]);
  });

  it("stops handing out items after a check throws", async () => {
    const started: number[] = [];
    await expect(
      checkInOrder([0, 1, 2, 3, 4, 5], 2, async (item) => {
        started.push(item);
        if (item === 0) throw new Error("server crashed");
        await new Promise((resolve) => setTimeout(resolve, 5));
      }),
    ).rejects.toThrow("server crashed");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(started).toEqual([0, 1]);
  });
});
