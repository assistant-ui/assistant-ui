import type { ClassifyFn } from "../types";

export const autoLevels = (n: number): ClassifyFn => {
  return (counts: number[]) => {
    let max = 0;
    for (const c of counts) {
      if (Number.isFinite(c) && c > max) max = c;
    }

    return (count: number) => {
      if (!(count > 0)) return 0;
      if (count === Number.POSITIVE_INFINITY) return n - 1;
      if (max === 0) return 0;
      const level = Math.ceil((count / max) * (n - 1));
      return Math.min(level, n - 1);
    };
  };
};
