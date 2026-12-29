import { expect } from "vitest";

/** Quicker than this, a machine's hiccup weighs more than the input. */
const TOO_QUICK_MS = 5;
const ROUNDS = 5;

/**
 * What `run` gives for `size`, once it is seen to take linear time: four times
 * the input takes about four times as long, where it would take sixteen times
 * as long if it grew with the square. The best of a few rounds is compared, so
 * a busy machine or coverage slows both sides and fails nothing.
 */
export function linear<T>(size: number, run: (size: number) => T): T {
  const best = { quarter: Infinity, whole: Infinity };
  const time = (n: number, side: keyof typeof best) => {
    const start = performance.now();
    try {
      run(n);
    } catch {
      // What it throws for the whole size is for the caller, below.
    }
    best[side] = Math.min(best[side], performance.now() - start);
  };
  const isLinear = () =>
    best.whole < TOO_QUICK_MS || best.whole < best.quarter * 8;
  for (let round = 0; round < ROUNDS; round++) {
    time(size / 4, "quarter");
    time(size, "whole");
    if (isLinear()) break;
  }
  expect(isLinear(), `${best.quarter} ms, then ${best.whole} ms`).toBe(true);
  return run(size);
}
