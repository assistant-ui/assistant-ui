import { availableParallelism } from "node:os";

// A built server renders one page at a time on its main thread, so the check
// scales by starting servers, and keeps one core for its own HTML parsing.
export function productionServerCount(
  value: string | undefined = process.env.DOCS_BUILD_CPUS,
  cores: number = availableParallelism(),
): number {
  if (value === undefined || value === "") return Math.max(1, cores - 1);
  if (!/^[1-9]\d*$/.test(value))
    throw new Error(
      `DOCS_BUILD_CPUS must be a positive integer, got "${value}".`,
    );
  return Number(value);
}

export async function checkInOrder<T, R>(
  items: readonly T[],
  lanes: number,
  check: (item: T, lane: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(lanes, items.length) }, async (_, lane) => {
      while (next < items.length) {
        const index = next++;
        try {
          results[index] = await check(items[index]!, lane);
        } catch (error) {
          next = items.length;
          throw error;
        }
      }
    }),
  );
  return results;
}
