/** A text's lines, as a diff counts them: a last newline ends the last line, it doesn't start another. */
const linesOf = (text: string) =>
  text ? text.replace(/\n$/, "").split("\n") : [];

/**
 * The lines only `after` has and only `before` has, by count: one pass over each, never a diff, so lines that moved
 * count as kept. A diff's own count matches it unless lines moved.
 */
export function lineCounts(
  before: string,
  after: string,
): { add: number; del: number } {
  const left = new Map<string, number>();
  for (const l of linesOf(before)) left.set(l, (left.get(l) ?? 0) + 1);
  let add = 0;
  for (const l of linesOf(after)) {
    const n = left.get(l) ?? 0;
    if (n) left.set(l, n - 1);
    else add++;
  }
  let del = 0;
  for (const n of left.values()) del += n;
  return { add, del };
}
