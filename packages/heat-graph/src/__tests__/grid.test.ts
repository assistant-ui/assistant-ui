// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import { computeGrid } from "../utils/grid";
import { dateToKey } from "../utils/date-utils";

describe("computeGrid", () => {
  it("generates cells for date range", () => {
    const result = computeGrid({
      data: [{ date: "2025-01-15", count: 5 }],
      start: "2025-01-13", // Monday
      end: "2025-01-19", // Sunday
      weekStart: "monday",
    });

    expect(result.cells).toHaveLength(7);
    expect(result.totalWeeks).toBe(1);
  });

  it("fills missing dates with count 0", () => {
    const result = computeGrid({
      data: [{ date: "2025-01-15", count: 5 }],
      start: "2025-01-13",
      end: "2025-01-19",
      weekStart: "monday",
    });

    const zeroCells = result.cells.filter((c) => c.count === 0);
    expect(zeroCells).toHaveLength(6);

    const nonZero = result.cells.find((c) => c.count === 5);
    expect(nonZero).toBeDefined();
    expect(nonZero!.date.getDate()).toBe(15);
  });

  it("accepts full ISO timestamps", () => {
    const result = computeGrid({
      data: [{ date: new Date(2025, 0, 15, 12).toISOString(), count: 5 }],
      start: new Date(2025, 0, 13, 12).toISOString(),
      end: new Date(2025, 0, 19, 12).toISOString(),
      weekStart: "monday",
    });

    expect(result.cells).toHaveLength(7);
    expect(result.cells.find((cell) => cell.date.getDate() === 15)?.count).toBe(
      5,
    );
  });

  it("computes correct column and row for monday start", () => {
    const result = computeGrid({
      data: [],
      start: "2025-01-13", // Monday
      end: "2025-01-19", // Sunday
      weekStart: "monday",
    });

    // Monday = row 0, Sunday = row 6
    expect(result.cells[0]!.row).toBe(0);
    expect(result.cells[6]!.row).toBe(6);
    expect(result.cells[0]!.column).toBe(0);
  });

  it("computes correct column and row for sunday start", () => {
    const result = computeGrid({
      data: [],
      start: "2025-01-12", // Sunday
      end: "2025-01-18", // Saturday
      weekStart: "sunday",
    });

    // Sunday = row 0, Saturday = row 6
    expect(result.cells[0]!.row).toBe(0);
    expect(result.cells[6]!.row).toBe(6);
  });

  it("generates month labels", () => {
    const result = computeGrid({
      data: [],
      start: "2025-01-01",
      end: "2025-03-31",
      weekStart: "sunday",
    });

    const months = result.monthLabels.map((l) => l.month);
    expect(months).toContain(0); // Jan
    expect(months).toContain(1); // Feb
    expect(months).toContain(2); // Mar
  });

  it("generates day labels for sunday start", () => {
    const result = computeGrid({
      data: [],
      start: "2025-01-01",
      end: "2025-01-07",
      weekStart: "sunday",
    });

    expect(result.dayLabels[0]!.dayOfWeek).toBe(0); // Sun
    expect(result.dayLabels[1]!.dayOfWeek).toBe(1); // Mon
    expect(result.dayLabels[6]!.dayOfWeek).toBe(6); // Sat
  });

  it("generates day labels for monday start", () => {
    const result = computeGrid({
      data: [],
      start: "2025-01-06",
      end: "2025-01-12",
      weekStart: "monday",
    });

    expect(result.dayLabels[0]!.dayOfWeek).toBe(1); // Mon
    expect(result.dayLabels[6]!.dayOfWeek).toBe(0); // Sun
  });

  it("aggregates duplicate dates", () => {
    const result = computeGrid({
      data: [
        { date: "2025-01-15", count: 3 },
        { date: "2025-01-15", count: 7 },
      ],
      start: "2025-01-13",
      end: "2025-01-19",
      weekStart: "monday",
    });

    const cell = result.cells.find((c) => c.date.getDate() === 15);
    expect(cell!.count).toBe(10);
  });

  it("keeps a valid count when a same-day count is NaN or -Infinity", () => {
    for (const invalid of [
      Number.NaN,
      Number.NEGATIVE_INFINITY,
      undefined as unknown as number,
    ]) {
      for (const data of [
        [
          { date: "2025-01-15", count: 5 },
          { date: "2025-01-15", count: invalid },
        ],
        [
          { date: "2025-01-15", count: invalid },
          { date: "2025-01-15", count: 5 },
        ],
      ]) {
        const result = computeGrid({
          data,
          start: "2025-01-13",
          end: "2025-01-19",
          weekStart: "monday",
        });
        const cell = result.cells.find((c) => c.date.getDate() === 15);
        expect(cell!.count).toBe(5);
        expect(cell!.level).toBeGreaterThan(0);
      }
    }
  });

  it("reports a day with only invalid counts as zero", () => {
    const result = computeGrid({
      data: [
        { date: "2025-01-15", count: Number.NaN },
        { date: "2025-01-16", count: Number.NEGATIVE_INFINITY },
      ],
      start: "2025-01-13",
      end: "2025-01-19",
      weekStart: "monday",
    });

    for (const day of [15, 16]) {
      const cell = result.cells.find((c) => c.date.getDate() === day);
      expect(cell!.count).toBe(0);
      expect(cell!.level).toBe(0);
    }
  });

  it("defaults to 365 days ending today", () => {
    const result = computeGrid({ data: [] });
    const firstDate = result.cells[0]!.date;
    const lastDate = result.cells[result.cells.length - 1]!.date;

    const diffMs = lastDate.getTime() - firstDate.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    // Should be roughly a year (364 days + alignment to week start)
    expect(diffDays).toBeGreaterThanOrEqual(364);
    expect(diffDays).toBeLessThanOrEqual(371);
  });

  it("keeps a range of ten years whole", () => {
    const result = computeGrid({
      data: [{ date: "2015-01-12", count: 5 }],
      start: "2015-01-12", // Monday
      end: "2025-01-18",
      weekStart: "monday",
    });

    expect(result.cells).toHaveLength(3660);
    expect(dateToKey(result.cells[0]!.date)).toBe("2015-01-12");
    expect(result.cells[0]!.count).toBe(5);
  });

  it("holds a longer range to the ten years ending at end", () => {
    const result = computeGrid({
      data: [
        { date: "2015-01-11", count: 3 },
        { date: "2015-01-12", count: 5 },
      ],
      start: "1900-01-01",
      end: "2025-01-18",
      weekStart: "monday",
    });

    expect(result.cells).toHaveLength(3660);
    expect(dateToKey(result.cells[0]!.date)).toBe("2015-01-12");
    expect(result.cells[0]!.count).toBe(5);
    expect(dateToKey(result.cells[result.cells.length - 1]!.date)).toBe(
      "2025-01-18",
    );
    expect(result.totalWeeks).toBe(523);
  });

  it("returns no cells when a date cannot be parsed", () => {
    expect(
      computeGrid({ data: [], start: "invalid", end: "2025-01-18" }).cells,
    ).toHaveLength(0);
    expect(
      computeGrid({ data: [], start: "2025-01-12", end: "invalid" }).cells,
    ).toHaveLength(0);
  });

  it.each(["2025-02-30", "2025-13-01", "2025-00-10", "2025-01-00"])(
    "returns no cells for the nonexistent calendar date %s",
    (date) => {
      expect(
        computeGrid({ data: [], start: date, end: "2025-03-31" }).cells,
      ).toHaveLength(0);
      expect(
        computeGrid({ data: [], start: "2025-01-01", end: date }).cells,
      ).toHaveLength(0);
    },
  );

  it("does not move a count from a nonexistent calendar date onto a real day", () => {
    const result = computeGrid({
      data: [{ date: "2025-02-30", count: 5 }],
      start: "2025-03-01",
      end: "2025-03-03",
    });

    expect(result.cells.every((cell) => cell.count === 0)).toBe(true);
  });

  it("keeps a year below 100 in its own century", () => {
    const result = computeGrid({
      data: [{ date: "0025-01-15", count: 5 }],
      start: "0025-01-13",
      end: "0025-01-19",
      weekStart: "monday",
    });

    const counted = result.cells.find((cell) => cell.count === 5);
    expect(counted && dateToKey(counted.date)).toBe("0025-01-15");
  });
});

describe("computeGrid across a midnight DST transition", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // Zones whose spring-forward lands at 00:00, so local midnight does not exist
  // on that day and a date built from calendar fields resolves to 01:00.
  it.each(["America/Santiago", "Asia/Beirut", "America/Havana"])(
    "keeps the end day in %s",
    (timeZone) => {
      vi.stubEnv("TZ", timeZone);

      const result = computeGrid({
        data: [
          { date: "2025-09-20", count: 50 },
          { date: "2025-09-19", count: 10 },
        ],
        end: "2025-09-20",
      });

      const last = result.cells[result.cells.length - 1];
      expect(dateToKey(last!.date)).toBe("2025-09-20");
      expect(last!.count).toBe(50);
    },
  );

  it("keeps the end day in a zone that transitions away from midnight", () => {
    vi.stubEnv("TZ", "America/New_York");

    const result = computeGrid({
      data: [{ date: "2025-09-20", count: 50 }],
      end: "2025-09-20",
    });

    expect(dateToKey(result.cells[result.cells.length - 1]!.date)).toBe(
      "2025-09-20",
    );
  });
});
