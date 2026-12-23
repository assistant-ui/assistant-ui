import type { ClassifyFn } from "../types";

export const autoLevels = (n: number): ClassifyFn => {
  // Legend uses the number of levels as an array length.
  const top = n >= 2 && n < 2 ** 32 ? Math.floor(n) - 1 : 0;
  if (top === 0) return () => () => 0;

  return (counts: number[]) => {
    let max = 0;
    for (const c of counts) {
      if (Number.isFinite(c) && c > max) max = c;
    }

    return (count: number) => {
      if (!(count > 0)) return 0;
      if (count === Number.POSITIVE_INFINITY) return top;
      if (max === 0) return 0;
      return Math.ceil(Math.min(count / max, 1) * top);
    };
  };
};
