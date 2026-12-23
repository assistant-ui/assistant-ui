import type { ClassifyFn } from "../types";

export const autoLevels = (n: number): ClassifyFn => {
  // A level indexes the color scale, so the count is a positive integer:
  // fractional counts floor, and non-positive or non-finite counts collapse
  // to a single level. The cap keeps `levels - 1` exact for huge counts.
  const levels = Number.isFinite(n)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, Math.floor(n)))
    : 1;
  return (counts: number[]) => {
    let max = 0;
    for (const c of counts) {
      if (Number.isFinite(c) && c > max) max = c;
    }

    return (count: number) => {
      if (!(count > 0)) return 0;
      if (count === Number.POSITIVE_INFINITY) return levels - 1;
      if (max === 0) return 0;
      if (count >= max) return levels - 1;
      const level = Math.ceil((count / max) * (levels - 1));
      return Math.min(level, levels - 1);
    };
  };
};
