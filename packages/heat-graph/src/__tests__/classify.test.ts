// @vitest-environment node

import { describe, expect, it } from "vitest";
import { autoLevels } from "../utils/classify";

describe("autoLevels", () => {
  it("returns 0 for all zeros", () => {
    const classify = autoLevels(5)([0, 0, 0]);
    expect(classify(0)).toBe(0);
  });

  it("returns 0 for count 0 even with non-zero data", () => {
    const classify = autoLevels(5)([0, 10, 20]);
    expect(classify(0)).toBe(0);
  });

  it("returns n-1 for max count", () => {
    const classify = autoLevels(5)([0, 5, 10]);
    expect(classify(10)).toBe(4);
  });

  it("distributes levels across range", () => {
    const classify = autoLevels(5)([0, 25, 50, 75, 100]);
    expect(classify(0)).toBe(0);
    expect(classify(25)).toBe(1);
    expect(classify(50)).toBe(2);
    expect(classify(75)).toBe(3);
    expect(classify(100)).toBe(4);
  });

  it("handles single non-zero value", () => {
    const classify = autoLevels(5)([0, 7]);
    expect(classify(7)).toBe(4);
    expect(classify(0)).toBe(0);
  });

  it("handles empty counts array", () => {
    const classify = autoLevels(5)([]);
    expect(classify(0)).toBe(0);
    expect(classify(5)).toBe(0);
  });

  it("keeps non-finite counts from producing NaN levels", () => {
    const classify = autoLevels(5)([
      0,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      10,
    ]);
    expect(classify(Number.NaN)).toBe(0);
    expect(classify(Number.POSITIVE_INFINITY)).toBe(4);
    expect(classify(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(classify(10)).toBe(4);
    expect(classify(5)).toBe(2);
  });

  it("keeps an infinite count at the top level without a positive finite maximum", () => {
    const classify = autoLevels(5)([0, Number.POSITIVE_INFINITY]);
    expect(classify(Number.POSITIVE_INFINITY)).toBe(4);
    expect(classify(0)).toBe(0);
  });

  it("keeps levels integral when the level count is not a positive integer", () => {
    for (const n of [0, -3, Number.NaN, Number.POSITIVE_INFINITY]) {
      const classify = autoLevels(n)([0, 10]);
      expect(classify(10)).toBe(0);
      expect(classify(Number.POSITIVE_INFINITY)).toBe(0);
    }
    const classify = autoLevels(2.5)([0, 10]);
    expect(classify(10)).toBe(1);
    expect(classify(5)).toBe(1);
    expect(classify(0)).toBe(0);
  });

  it("falls back to one level when the legend length is not representable", () => {
    for (const levels of [2 ** 32, Number.MAX_VALUE]) {
      const classify = autoLevels(levels)([0, 10]);
      expect(classify(10)).toBe(0);
      expect(classify(Number.POSITIVE_INFINITY)).toBe(0);
    }
  });

  it("caps counts that overflow the calibrated range at the top level", () => {
    expect(autoLevels(1)([Number.MIN_VALUE])(1)).toBe(0);
    expect(autoLevels(5)([Number.MIN_VALUE])(1)).toBe(4);
  });

  it("works with 2 levels", () => {
    const classify = autoLevels(2)([0, 10]);
    expect(classify(0)).toBe(0);
    expect(classify(5)).toBe(1);
    expect(classify(10)).toBe(1);
  });
});
