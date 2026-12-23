import type { ClassifyFn } from "../types";

export const autoLevels = (n: number): ClassifyFn => {
  // A level indexes the color scale, so the count is a positive integer:
  // a fractional, non-positive, or non-finite count names no scale.
  const levels = Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1;
  return (counts: number[]) => {
    let max = 0;
    for (const c of counts) {
      if (Number.isFinite(c) && c > max) max = c;
    }

    return (count: number) => {
      if (!(count > 0)) return 0;
      if (count === Number.POSITIVE_INFINITY) return levels - 1;
      if (max === 0) return 0;
      const level = Math.ceil((count / max) * (levels - 1));
      return Math.min(level, levels - 1);
    };
  };
};
