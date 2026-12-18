import "server-only";
import { cachedFetch } from "./cached-fetch";
import { withTimeout } from "./with-timeout";

const NPM_BASE = "https://api.npmjs.org";

export const NPM_REVALIDATE = {
  WARM: 3600,
  COOL: 21_600,
  COLD: 2_592_000,
} as const;

export type NpmDailyDownloads = { day: string; downloads: number };

function npmAttempt(
  url: string,
  revalidate: number,
): Promise<{ ok: boolean; status: number; body: unknown }> {
  return withTimeout(
    (async () => {
      const res = await cachedFetch(url, revalidate);
      return {
        ok: res.ok,
        status: res.status,
        body: res.ok ? await res.json() : null,
      };
    })(),
  );
}

// api.npmjs.org allows about forty requests a minute per IP and refuses the rest
// of the minute, so a refused request is not retried: the data cache keeps the
// last success and the next render asks again. A refusal is expected (one page
// reads some forty packages), so it logs nothing, and neither does a 404, npm's
// answer for a package it has no download records for.
async function npmGetJson(
  path: string,
  revalidate: number,
  notFound?: unknown,
): Promise<unknown> {
  const url = `${NPM_BASE}${path}`;

  let result: Awaited<ReturnType<typeof npmAttempt>>;
  try {
    result = await npmAttempt(url, revalidate);
  } catch (error) {
    console.error(`npm ${path} could not be read.`, error);
    return null;
  }
  if (result.status === 404) return notFound ?? null;
  if (result.status === 429) return null;
  if (!result.ok) {
    console.error(`npm ${path} answered ${result.status}.`);
    return null;
  }
  return result.body;
}

// npm answers 404 for a package it has no download records for, such as one
// that is not published yet, which is a measured zero rather than a failed read.
async function npmFetch(
  path: string,
  revalidate: number,
): Promise<NpmDailyDownloads[] | null> {
  const data = (await npmGetJson(path, revalidate, { downloads: [] })) as {
    downloads?: NpmDailyDownloads[];
  } | null;
  return data?.downloads ?? null;
}

export function getDownloadsRange(
  pkg: string,
  startDate: string,
  endDate: string,
  revalidate: number = NPM_REVALIDATE.WARM,
): Promise<NpmDailyDownloads[] | null> {
  return npmFetch(
    `/downloads/range/${startDate}:${endDate}/${pkg}`,
    revalidate,
  );
}

// The flagship package; its last-week downloads stand in for the headline figure.
export const FLAGSHIP_PACKAGE = "@assistant-ui/react";

// A window date flows into date arithmetic in traction.ts, so one that cannot be
// parsed is dropped here rather than passed on.
const asDay = (value: unknown): string | null =>
  typeof value === "string" && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    ? value
    : null;

export type NpmWeek = {
  downloads: number;
  start: string | null;
  end: string | null;
};

// npm's last-week window trails the current day by a margin that moves with its
// own aggregation, so a caller summing the daily series takes it from here.
export async function getLastWeek(
  pkg: string = FLAGSHIP_PACKAGE,
  revalidate: number = NPM_REVALIDATE.COOL,
): Promise<NpmWeek | null> {
  const data = (await npmGetJson(
    `/downloads/point/last-week/${pkg}`,
    revalidate,
  )) as { downloads?: number; start?: string; end?: string } | null;
  if (typeof data?.downloads !== "number") return null;
  return {
    downloads: data.downloads,
    start: asDay(data.start),
    end: asDay(data.end),
  };
}

export async function getWeeklyDownloads(
  pkg: string = FLAGSHIP_PACKAGE,
  revalidate: number = NPM_REVALIDATE.COOL,
): Promise<number | null> {
  return (await getLastWeek(pkg, revalidate))?.downloads ?? null;
}
