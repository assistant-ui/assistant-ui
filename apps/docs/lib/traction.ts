import { unstable_cache } from "@farm.js/core/cache";
import {
  type GitHubContributor,
  getCoAuthorUser,
  getCommitActivityStats,
  getCommitCoAuthors,
  getCommitsSince,
  getContributors,
  getReleases,
  getStarHistory,
  getUser,
} from "./github";
import {
  FLAGSHIP_PACKAGE,
  NPM_REVALIDATE,
  type NpmDailyDownloads,
  getDownloadsRange,
  getLastWeek,
} from "./npm";

export type PackageInfo = {
  name: string;
  description: string;
  category: PackageCategory;
  deprecated?: boolean;
};

export type PackageCategory =
  | "core"
  | "tooling"
  | "cloud"
  | "frameworks"
  | "protocols"
  | "platforms"
  | "ui"
  | "effects"
  | "mcp"
  | "observability"
  | "deprecated";

export const PACKAGE_CATEGORIES: Record<
  PackageCategory,
  { label: string; description: string }
> = {
  core: {
    label: "Core",
    description: "Runtime primitives every distribution shares.",
  },
  tooling: {
    label: "Tooling & CLI",
    description: "Scaffolding and build tooling.",
  },
  cloud: {
    label: "Cloud & streaming",
    description: "Hosted persistence and stream transports.",
  },
  frameworks: {
    label: "Framework adapters",
    description: "Drop-in bindings for popular AI SDKs.",
  },
  protocols: {
    label: "Protocol adapters",
    description: "Open agent protocols, ready to wire up.",
  },
  platforms: {
    label: "Platform bindings",
    description: "Native, terminal, Vue, Solid, Svelte, and VS Code bindings.",
  },
  ui: {
    label: "UI & rendering",
    description: "Markdown, rich composers, and devtools.",
  },
  effects: {
    label: "Effects & primitives",
    description: "Standalone packages we built along the way.",
  },
  mcp: {
    label: "MCP & agents",
    description: "Tooling for MCP hosts and agent runtimes.",
  },
  observability: {
    label: "Observability",
    description: "Trace, debug, and measure assistants.",
  },
  deprecated: {
    label: "Deprecated",
    description: "No longer maintained. Kept on npm for existing installs.",
  },
};

export const PACKAGES: PackageInfo[] = [
  {
    name: "@assistant-ui/react",
    description: "TypeScript/React library for AI chat.",
    category: "core",
  },
  {
    name: "@assistant-ui/core",
    description: "Framework-agnostic core runtime.",
    category: "core",
  },
  {
    name: "@assistant-ui/store",
    description: "Tap-based state management.",
    category: "core",
  },
  {
    name: "@assistant-ui/tap",
    description: "Zero-dependency reactive primitives.",
    category: "core",
  },
  {
    name: "assistant-ui",
    description: "CLI for assistant-ui.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/xpm",
    description: "One command for npm, yarn, pnpm, bun, deno, and uv.",
    category: "tooling",
  },
  {
    name: "create-assistant-ui",
    description: "Scaffold an assistant-ui app in one command.",
    category: "tooling",
  },
  {
    name: "setup-agent",
    description: "Live setup shared between the browser and a coding agent.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/trajectory",
    description:
      "Agent trajectories: converters, a transcript tree and its React renderer.",
    category: "ui",
  },
  {
    name: "@assistant-ui/chat-tree",
    description: "Experimental: a conversation streamed and drawn as a tree.",
    category: "ui",
  },
  {
    name: "@assistant-ui/markdown",
    description: "Experimental: streaming markdown as a tree or hast.",
    category: "ui",
  },
  {
    name: "react-unist-statepatch",
    description:
      "Experimental: draws unist trees in React, redrawing only changes.",
    category: "ui",
  },
  {
    name: "unist-util-statepatch",
    description: "Streams unist trees as statepatch operations.",
    category: "tooling",
  },
  {
    name: "cmdfold",
    description: "Lays out long shell one-liners for review.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/x-buildutils",
    description: "Shared build utilities for the monorepo.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/next",
    description: "Next.js plugin for the generative UI compiler.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/vite",
    description: "Vite plugin for the generative UI compiler.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/metro",
    description: "Metro plugin for the generative UI compiler.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/x-generative-compiler",
    description: 'Framework-agnostic "use generative" compiler.',
    category: "tooling",
  },
  {
    name: "assistant-cloud",
    description: "Hosted backend for assistant-ui.",
    category: "cloud",
  },
  {
    name: "@assistant-ui/gorp",
    description:
      "Client/server state replicas with optimistic updates over a tiny wire protocol.",
    category: "cloud",
  },
  {
    name: "assistant-stream",
    description: "Streaming utilities for AI assistants.",
    category: "cloud",
  },
  {
    name: "@assistant-ui/ai-sdk",
    description: "Vercel AI SDK adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/react-ai-sdk",
    description: "Re-export of @assistant-ui/ai-sdk.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/eve",
    description: "Eve runtime adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/flue",
    description: "Flue runtime adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/react-langgraph",
    description: "LangGraph adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/react-langchain",
    description: "LangChain useStream adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/react-google-adk",
    description: "Google ADK adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/react-opencode",
    description: "OpenCode runtime adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/react-pi",
    description: "Pi coding-agent runtime adapter.",
    category: "frameworks",
  },
  {
    name: "@assistant-ui/react-a2a",
    description: "A2A v1.0 agent-to-agent protocol adapter.",
    category: "protocols",
  },
  {
    name: "@assistant-ui/react-ag-ui",
    description: "AG-UI protocol adapter.",
    category: "protocols",
  },
  {
    name: "@assistant-ui/react-data-stream",
    description: "Generic data stream adapter.",
    category: "protocols",
  },
  {
    name: "@assistant-ui/react-native",
    description: "React Native bindings.",
    category: "platforms",
  },
  {
    name: "@assistant-ui/react-ink",
    description: "Terminal UI bindings via Ink.",
    category: "platforms",
  },
  {
    name: "@assistant-ui/vue",
    description: "Vue bindings.",
    category: "platforms",
  },
  {
    name: "@assistant-ui/solid",
    description: "Solid bindings.",
    category: "platforms",
  },
  {
    name: "@assistant-ui/svelte",
    description: "Svelte bindings.",
    category: "platforms",
  },
  {
    name: "@assistant-ui/vscode",
    description: "VS Code extension webview bridge and theme.",
    category: "platforms",
  },
  {
    name: "@assistant-ui/docs-theme",
    description: "Documentation theme for Farming Labs Docs.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-markdown",
    description: "Streaming-aware markdown renderer.",
    category: "ui",
  },
  {
    name: "@assistant-ui/local-pdf-adapter",
    description: "Local PDF attachment adapter for @assistant-ui/react.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-streamdown",
    description: "Streamdown-based markdown rendering.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-syntax-highlighter",
    description: "Syntax highlighting for assistant-ui.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-ink-markdown",
    description: "Markdown for the terminal distribution.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-lexical",
    description: "Lexical composer with @-mention support.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-hook-form",
    description: "React Hook Form integration.",
    category: "ui",
  },
  {
    name: "@assistant-ui/generative-ui",
    description: "Framework-neutral generative UI.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-generative-ui",
    description: "Render model-authored component trees.",
    category: "ui",
  },
  {
    name: "@assistant-ui/react-devtools",
    description: "Inspect runtime state in the browser.",
    category: "ui",
  },
  {
    name: "tw-shimmer",
    description: "Tailwind v4 plugin for shimmer effects.",
    category: "effects",
  },
  {
    name: "heat-graph",
    description: "Headless React components for activity heatmaps.",
    category: "effects",
  },
  {
    name: "safe-content-frame",
    description: "Secure iframe rendering for untrusted content.",
    category: "effects",
  },
  {
    name: "generative-frame",
    description: "Streaming model-written widgets in sandboxed frames.",
    category: "effects",
  },
  {
    name: "@assistant-ui/mcp-docs-server",
    description: "MCP server exposing assistant-ui docs.",
    category: "mcp",
  },
  {
    name: "@assistant-ui/agent-launcher",
    description: "Launch Claude Code with bundled plugins.",
    category: "mcp",
  },
  {
    name: "@assistant-ui/react-mcp",
    description: "MCP server configuration and connection primitives.",
    category: "mcp",
  },
  {
    name: "@assistant-ui/react-o11y",
    description: "Observability primitives for assistants.",
    category: "observability",
  },
  {
    name: "@assistant-ui/variants",
    description: "Inline design comparisons for the real page.",
    category: "tooling",
  },
  {
    name: "@assistant-ui/react-edge",
    description: "Legacy edge runtime, superseded by the AI SDK adapter.",
    category: "deprecated",
    deprecated: true,
  },
  {
    name: "@assistant-ui/styles",
    description: "Prebuilt styles for non-Tailwind users.",
    category: "deprecated",
    deprecated: true,
  },
  {
    name: "@assistant-ui/cloud-ai-sdk",
    description:
      "AI SDK hooks with assistant-cloud persistence; replaced by the cloud option of useChatRuntime.",
    category: "deprecated",
    deprecated: true,
  },
  {
    name: "@assistant-ui/react-trieve",
    description: "Trieve search integration.",
    category: "deprecated",
    deprecated: true,
  },
  {
    name: "@assistant-ui/react-ui",
    description: "Pre-styled React components, superseded by the registry.",
    category: "deprecated",
    deprecated: true,
  },
  {
    name: "@assistant-ui/react-playground",
    description: "Standalone playground runtime.",
    category: "deprecated",
    deprecated: true,
  },
];

export type PackageDownloads = {
  weekly: number;
  series: number[];
  monthly: number;
  prevMonthly: number;
};

export type NpmDownloads = {
  flagshipWeekly: number | null;
  totalWeekly: number | null;
  perPackage: Record<string, PackageDownloads>;
};

export type TimelinePoint = {
  date: string;
  value: number;
};

export type Contributor = {
  login: string;
  avatarUrl: string;
  htmlUrl: string;
  contributions: number;
};

export type ActivityPoint = {
  date: string;
  count: number;
};

export async function fetchCommitActivity(
  revalidate?: number,
): Promise<ActivityPoint[]> {
  const stats = await getCommitActivityStats(revalidate);
  if (stats && stats.length > 0) {
    const points: ActivityPoint[] = [];
    for (const week of stats) {
      for (let i = 0; i < 7; i++) {
        const ms = (week.week + i * 86_400) * 1000;
        const d = new Date(ms);
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, "0");
        const day = String(d.getUTCDate()).padStart(2, "0");
        points.push({ date: `${y}-${m}-${day}`, count: week.days[i] ?? 0 });
      }
    }
    return points;
  }

  // The instant is part of the request url and so of its data cache key, so
  // the window starts on a day boundary to keep its pages shared across renders.
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 365);
  since.setUTCHours(0, 0, 0, 0);
  const items = await getCommitsSince(
    since.toISOString(),
    undefined,
    revalidate,
  );

  const counts = new Map<string, number>();
  for (const c of items) {
    const iso = c.commit?.author?.date ?? c.commit?.committer?.date;
    if (!iso) continue;
    const day = iso.slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([date, count]) => ({ date, count }));
}

export async function fetchReleaseActivity(
  revalidate?: number,
): Promise<ActivityPoint[]> {
  const cutoff = Date.now() - 365 * 86_400_000;
  const releases = await getReleases(undefined, revalidate);

  const counts = new Map<string, number>();
  for (const r of releases) {
    const iso = r.published_at ?? r.created_at;
    if (new Date(iso).getTime() < cutoff) continue;
    const day = iso.slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([date, count]) => ({ date, count }));
}

const isBot = (login: string, type?: string) =>
  type === "Bot" || /\[bot\]$/i.test(login);

const toContributor = (c: GitHubContributor): Contributor => ({
  login: c.login,
  avatarUrl: c.avatar_url,
  htmlUrl: c.html_url,
  contributions: c.contributions,
});

export async function fetchContributors(): Promise<Contributor[] | null> {
  try {
    return await getCachedContributors();
  } catch {
    return null;
  }
}

const getCachedContributors = unstable_cache(
  async function getCachedContributors(): Promise<Contributor[]> {
    const raw = await getContributors();
    if (raw === null) throw new Error("Contributors read incomplete");
    return raw.filter((c) => !isBot(c.login, c.type)).map(toContributor);
  },
  ["lib/traction.ts#getCachedContributors"],
  { revalidate: 3600 },
);

/* Claude has no GitHub account, so it never resolves as a "Bot"; it is matched by the co-author email every model variant shares. */
const CLAUDE_CO_AUTHOR_EMAIL = "noreply@anthropic.com";

export async function fetchBotCoAuthors(): Promise<Contributor[]> {
  try {
    return await getCachedBotCoAuthors();
  } catch {
    return [];
  }
}

const getCachedBotCoAuthors = unstable_cache(
  async function getCachedBotCoAuthors(): Promise<Contributor[]> {
    const coAuthors = await getCommitCoAuthors();
    if (coAuthors === null) throw new Error("Co-author scan incomplete");

    let claudeCount = 0;
    const accounts = new Map<
      string,
      { id: number | null; login: string | null; count: number }
    >();
    for (const author of coAuthors) {
      if (author.email === CLAUDE_CO_AUTHOR_EMAIL) {
        claudeCount += author.count;
        continue;
      }
      if (author.id == null && author.login == null) continue;
      const key =
        author.id != null
          ? `id:${author.id}`
          : `login:${author.login!.toLowerCase()}`;
      const entry = accounts.get(key);
      if (entry) entry.count += author.count;
      else
        accounts.set(key, {
          id: author.id,
          login: author.login,
          count: author.count,
        });
    }

    const resolved = await Promise.all(
      Array.from(accounts.values()).map(async ({ id, login, count }) => {
        const user = await getCoAuthorUser(id ?? login!);
        if (!user || user.type !== "Bot") return null;
        return {
          login: user.login,
          avatarUrl: user.avatarUrl,
          htmlUrl: user.htmlUrl,
          contributions: count,
        } satisfies Contributor;
      }),
    );

    // distinct app accounts can resolve to the same login (e.g. Copilot reviewer + swe-agent), so merge by login.
    const byLogin = new Map<string, Contributor>();
    for (const bot of resolved) {
      if (!bot) continue;
      const entry = byLogin.get(bot.login);
      if (entry) entry.contributions += bot.contributions;
      else byLogin.set(bot.login, { ...bot });
    }
    const result = Array.from(byLogin.values());

    if (claudeCount > 0) {
      const anthropic = await getUser("anthropics");
      result.push({
        login: "Claude",
        avatarUrl: anthropic?.avatarUrl ?? "/icons/anthropic.svg",
        htmlUrl: "https://claude.com",
        contributions: claudeCount,
      });
    }

    return result.sort((a, b) => b.contributions - a.contributions);
  },
  ["lib/traction.ts#getCachedBotCoAuthors"],
  { revalidate: 3600 },
);

const EMPTY_DOWNLOADS: PackageDownloads = {
  weekly: 0,
  series: [],
  monthly: 0,
  prevMonthly: 0,
};

const sum = (arr: number[]) => arr.reduce((acc, n) => acc + n, 0);

async function fetchPackageDownloadRange(
  name: string,
  end: string,
  revalidate?: number,
): Promise<PackageDownloads | null> {
  const downloads = await getDownloadsRange(
    name,
    shiftDays(end, -60),
    end,
    revalidate,
  );
  if (downloads === null) return null;

  const last60 = downloads.map((d) => d.downloads).slice(-60);
  const last30 = last60.slice(-30);
  const prior30 = last60.slice(-60, -30);
  const last7 = last60.slice(-7);

  return {
    weekly: sum(last7),
    series: last30,
    monthly: sum(last30),
    prevMonthly: sum(prior30),
  };
}

export async function fetchNpmDownloads(
  revalidate?: number,
): Promise<NpmDownloads> {
  const end = await getNpmEnd(revalidate);
  const entries = await Promise.all(
    PACKAGES.filter((pkg) => !pkg.deprecated).map(
      async (pkg) =>
        [
          pkg.name,
          end
            ? await fetchPackageDownloadRange(pkg.name, end, revalidate)
            : null,
        ] as const,
    ),
  );
  const perPackage: Record<string, PackageDownloads> = {};
  let flagshipWeekly: number | null = null;
  let totalWeekly: number | null = 0;
  for (const [name, downloads] of entries) {
    perPackage[name] = downloads ?? EMPTY_DOWNLOADS;
    totalWeekly =
      downloads && totalWeekly !== null ? totalWeekly + downloads.weekly : null;
    if (name === FLAGSHIP_PACKAGE && downloads)
      flagshipWeekly = downloads.weekly;
  }
  return { flagshipWeekly, totalWeekly, perPackage };
}

export const TIMELINE_PACKAGES = [
  "@assistant-ui/react",
  "@assistant-ui/react-ai-sdk",
  "@assistant-ui/react-markdown",
  "@assistant-ui/react-langgraph",
  "assistant-stream",
] as const;

export type TimelineSeries = {
  series: {
    key: string;
    pkg: string;
    label: string;
    chartIndex: number;
  }[];
  data: { date: string; [key: string]: number | string }[];
  projectedMonth?: string;
};

export async function fetchTimelineSeries(
  packages: readonly string[],
  revalidate?: number,
): Promise<TimelineSeries> {
  const npmEnd = await getNpmEnd(revalidate);
  const series = packages.map((pkg, idx) => ({
    key: `s${idx}`,
    pkg,
    label: pkg.replace(/^@assistant-ui\//, "").replace(/^assistant-/, ""),
    chartIndex: (idx % 5) + 1,
  }));
  if (!npmEnd) return { series, data: [] };

  const fetched = await Promise.all(
    series.map(async (item) => ({
      ...item,
      points: (await fetchDownloadsTimelineForEnd(item.pkg, npmEnd, revalidate))
        .points,
    })),
  );

  const monthsSet = new Set<string>();
  for (const { points } of fetched) {
    for (const p of points) monthsSet.add(p.date);
  }
  const months = Array.from(monthsSet).sort();

  const cutoff = inflightMonth(npmEnd);
  const data = months.map((date) => {
    const isProjected = date === cutoff;
    const row: { date: string; [key: string]: number | string } = { date };
    for (const { key, points } of fetched) {
      const point = points.find((p) => p.date === date);
      if (!isProjected && point) row[key] = point.value;
    }
    return row;
  });

  const projectedIndex = data.findIndex((r) => r.date === cutoff);
  if (projectedIndex >= 1) {
    for (let idx = projectedIndex - 1; idx <= projectedIndex; idx++) {
      const row = data[idx]!;
      const rowDate = row.date as string;
      for (const { key, points } of fetched) {
        const point = points.find((p) => p.date === rowDate);
        if (point) row[`${key}_proj`] = point.value;
      }
    }
  }

  return {
    series,
    data,
    ...(cutoff && projectedIndex >= 0 ? { projectedMonth: cutoff } : {}),
  };
}

const TIMELINE_MONTHS_BACK = 12;
type MonthBucket = {
  month: string;
  sum: number;
  dailies: NpmDailyDownloads[];
};

function monthKeysBack(day: string, count: number): string[] {
  const [year, month] = day.split("-").map(Number);
  return Array.from({ length: count + 1 }, (_, i) =>
    new Date(Date.UTC(year!, month! - 1 - (count - i), 1))
      .toISOString()
      .slice(0, 7),
  );
}

function monthOf(day: string): string {
  return day.slice(0, 7);
}

function monthEnd(month: string): string {
  const [year, monthOfYear] = month.split("-").map(Number);
  return new Date(Date.UTC(year!, monthOfYear!, 0)).toISOString().slice(0, 10);
}

function inflightMonth(npmEnd: string): string | undefined {
  const month = monthOf(npmEnd);
  return monthEnd(month) === npmEnd ? undefined : month;
}

function shiftDays(day: string, by: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}

// A range answers every day it is asked for and reports the days npm has not
// aggregated yet as 0, so there is no end to read to without npm's window.
async function getNpmEnd(revalidate?: number): Promise<string | null> {
  return (await getLastWeek(FLAGSHIP_PACKAGE, revalidate))?.end ?? null;
}

// Returns nothing unless every window was read, so a render cached as complete
// never draws a year that is missing its in-flight month.
export async function fetchDownloadsTimeline(
  name: string,
  revalidate?: number,
): Promise<TimelinePoint[]> {
  const npmEnd = await getNpmEnd(revalidate);
  if (!npmEnd) return [];

  const { points, complete } = await fetchDownloadsTimelineForEnd(
    name,
    npmEnd,
    revalidate,
  );
  return complete ? points : [];
}

async function fetchDownloadsTimelineForEnd(
  name: string,
  npmEnd: string,
  revalidate?: number,
): Promise<{ points: TimelinePoint[]; complete: boolean }> {
  const cutoff = inflightMonth(npmEnd);
  const months = monthKeysBack(npmEnd, TIMELINE_MONTHS_BACK);
  const start = `${months[0]}-01`;

  // Everything up to the last month npm has finished backfilling is final, so it
  // is read as one window on a long revalidation and only the unsettled tail is
  // read every render. Asking per month instead would multiply a deploy's
  // requests by thirteen, and the burst is what npm refuses; asking for the
  // whole year at once cost the entire series whenever the one request was.
  const settled = months.filter((month) => monthEnd(month) <= npmEnd).at(-1);

  const dailies: NpmDailyDownloads[] = [];
  if (settled) {
    const settledDailies = await getDownloadsRange(
      name,
      start,
      monthEnd(settled),
      revalidate ?? NPM_REVALIDATE.COLD,
    );
    if (!settledDailies?.length) return { points: [], complete: false };
    dailies.push(...settledDailies);
  }
  let complete = true;
  const tail = settled ? shiftDays(monthEnd(settled), 1) : start;
  if (tail <= npmEnd) {
    const tailDailies = await getDownloadsRange(
      name,
      tail,
      npmEnd,
      revalidate ?? NPM_REVALIDATE.WARM,
    );
    if (tailDailies?.length) dailies.push(...tailDailies);
    else complete = false;
  }
  if (!dailies.length) return { points: [], complete: false };

  const byMonth = new Map<string, MonthBucket>();
  for (const point of dailies) {
    const month = monthOf(point.day);
    const bucket = byMonth.get(month) ?? { month, sum: 0, dailies: [] };
    bucket.sum += point.downloads;
    bucket.dailies.push(point);
    byMonth.set(month, bucket);
  }
  const buckets = Array.from(byMonth.values()).sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  const fullMonths = buckets.filter((bucket) => bucket.month !== cutoff);
  const lastFullMonth = fullMonths.at(-1);
  const priorFullMonth = fullMonths.at(-2);

  return {
    points: buckets.map((bucket) => ({
      date: bucket.month,
      value:
        bucket.month === cutoff
          ? projectInflightMonth(
              bucket,
              lastFullMonth?.sum,
              priorFullMonth?.sum,
            )
          : bucket.sum,
    })),
    complete,
  };
}

function projectInflightMonth(
  bucket: MonthBucket,
  lastFullMonthSum: number | undefined,
  priorFullMonthSum: number | undefined,
): number {
  const observedDays = bucket.dailies.length;
  const totalDays = new Date(
    Number(bucket.month.slice(0, 4)),
    Number(bucket.month.slice(5, 7)),
    0,
  ).getDate();

  const linear = (bucket.sum / observedDays) * totalDays;

  if (!lastFullMonthSum || !priorFullMonthSum || priorFullMonthSum === 0) {
    return Math.round(linear);
  }

  // cap growth so an outlier month doesn't produce a runaway projection.
  const growth = Math.max(
    -0.3,
    Math.min(1.0, lastFullMonthSum / priorFullMonthSum - 1),
  );
  const trend = lastFullMonthSum * (1 + growth);
  // early in the month trust the trend (little data); late, trust observed.
  const elapsedFraction = observedDays / totalDays;
  const blended = elapsedFraction * linear + (1 - elapsedFraction) * trend;

  return Math.round(blended);
}

export async function fetchStarHistory(): Promise<TimelinePoint[]> {
  try {
    return await getCachedStarHistory();
  } catch {
    return [];
  }
}

const getCachedStarHistory = unstable_cache(
  async function getCachedStarHistory(): Promise<TimelinePoint[]> {
    const weeks = await getStarHistory();
    if (!weeks || weeks.length < 2) throw new Error("Star history incomplete");

    const ordered = [...weeks].sort((a, b) => a.week - b.week);
    const now = Date.now();
    let cumulative = 0;

    return ordered.map((week) => {
      cumulative += week.total;
      // Each point closes its own bucket, and the bucket in progress closes now.
      const end = (week.week + 7 * 86_400) * 1000;
      return {
        date: new Date(Math.min(end, now)).toISOString(),
        value: cumulative,
      };
    });
  },
  ["lib/traction.ts#getCachedStarHistory"],
  { revalidate: 3600 },
);

export function daysSince(isoDate: string): number {
  const start = new Date(isoDate).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((now - start) / 86_400_000));
}
