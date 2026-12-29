/**
 * What `run` gives for `n`, once it has shown that its time grows with `n` and not with its square: four times the size
 * may take up to ten times as long (a square takes sixteen). It compares sizes because a limit in milliseconds
 * measures the machine; the best of a few runs counts, for one that is busy.
 */
export function inLinearTime<T>(run: (n: number) => T, n: number): T {
  let [small, large] = [Infinity, Infinity];
  const timed = (size: number): [T, number] => {
    const start = performance.now();
    const value = run(size);
    return [value, performance.now() - start];
  };
  for (let left = 5; ; left--) {
    small = Math.min(small, timed(n / 4)[1]);
    const [value, time] = timed(n);
    large = Math.min(large, time);
    // Under a millisecond the clock says little.
    if (large < 10 * Math.max(small, 1)) return value;
    if (left === 1)
      throw new Error(
        `Not linear: ${small.toFixed(1)} ms for ${n / 4}, ${large.toFixed(1)} ms for ${n}`,
      );
  }
}
