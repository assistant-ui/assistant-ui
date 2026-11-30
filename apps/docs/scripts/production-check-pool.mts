import { availableParallelism } from "node:os";

// A built server renders one page at a time on its main thread, so the check
// scales by starting servers, and keeps one core for its own HTML parsing.
// Seven servers on Vercel's 16 GB builder took 407 s against one server's
// 57 s, so the default stops at three until their memory is measured.
const DEFAULT_MAX_SERVERS = 3;

export function productionServerCount(
  value: string | undefined = process.env.DOCS_BUILD_CPUS,
  cores: number = availableParallelism(),
): number {
  if (value === undefined || value === "")
    return Math.max(1, Math.min(cores - 1, DEFAULT_MAX_SERVERS));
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
