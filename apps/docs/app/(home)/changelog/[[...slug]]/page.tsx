import { unstable_cache } from "@farm.js/core/cache";
import type { Metadata } from "@farm.js/core";
import { Link } from "@farm.js/core/client";
import { notFound } from "@farm.js/core/navigation";
import { ArrowUpRight } from "lucide-react";
import { createOgMetadata } from "@/lib/og";
import { fetchReleases, type ReleaseGroup } from "@/lib/releases";
import { paginateDays, summarizeDays } from "@/lib/changelog-pages";
import { PageFrame } from "@/components/shared/page-frame";
import { typeDeck, typePage } from "@/components/shared/type";
import { cn } from "@/lib/utils";
import { PackageFilter } from "../package-filter";
import { ChangelogList } from "../changelog-list";
import { routeSegments } from "@/lib/route-segments";

export const ppr = true;
export const revalidate = 3600;

const title = "Changelog";
const description = "Release notes for all assistant-ui packages.";

export const metadata: Metadata = {
  title,
  description,
  ...createOgMetadata(title, description),
};

type Params = { slug?: string | string[] };

function changelogHref(pkg: string | undefined, page: number): string {
  const segments = [pkg, page > 1 ? String(page) : undefined].filter(
    (s): s is string => s !== undefined,
  );
  return segments.length > 0
    ? `/changelog/${segments.join("/")}`
    : "/changelog";
}

function parseSlug(slug: string[]): {
  pkg: string | undefined;
  page: number;
} {
  const segments = slug.map(decodeURIComponent);
  const last = segments.at(-1);
  const explicitPage = last !== undefined && /^(?:[2-9]|[1-9]\d+)$/.test(last);
  const pkgSegments = explicitPage ? segments.slice(0, -1) : segments;
  return {
    pkg: pkgSegments.length > 0 ? pkgSegments.join("/") : undefined,
    page: explicitPage ? Number(last) : 1,
  };
}

function filterGroups(
  allGroups: ReleaseGroup[],
  pkg: string | undefined,
): ReleaseGroup[] {
  if (!pkg) return allGroups;
  return allGroups
    .map((group) => ({
      ...group,
      releases: group.releases.filter((r) => r.pkg === pkg),
    }))
    .filter((group) => group.releases.length > 0);
}

export async function generateStaticParams(): Promise<Params[]> {
  const allGroups = await fetchReleases();
  const total = Math.max(1, paginateDays(summarizeDays(allGroups)).length);
  return Array.from({ length: total }, (_, i) => ({
    slug: i === 0 ? [] : [String(i + 1)],
  }));
}

const getReleases = unstable_cache(
  async function getReleases() {
    const groups = await fetchReleases();
    if (groups.length === 0) throw new Error("Unable to load releases");
    return groups;
  },
  ["app/(home)/changelog/[[...slug]]/page.tsx#getReleases"],
  { revalidate: 3600 },
);

export default async function ChangelogPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { pkg, page } = parseSlug(routeSegments((await params).slug));
  const allGroups = await getReleases().catch(() => [] as ReleaseGroup[]);

  const allPackages = Array.from(
    new Set(allGroups.flatMap((g) => g.releases.map((r) => r.pkg))),
  ).sort();
  const pages = paginateDays(summarizeDays(filterGroups(allGroups, pkg)));
  const totalPages = Math.max(1, pages.length);
  if (
    allGroups.length > 0 &&
    ((pkg !== undefined && !allPackages.includes(pkg)) || page > totalPages)
  ) {
    notFound();
  }
  const current = page;
  const visible = pages[current - 1] ?? [];

  return (
    <PageFrame pad="sub">
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between md:gap-6">
        <header className="max-w-2xl">
          <h1 className={typePage}>Release history.</h1>
          <p className={cn(typeDeck, "mt-4 max-w-[52ch]")}>
            Every package release from the assistant-ui monorepo, grouped by
            day.
          </p>
        </header>
        {allPackages.length > 0 && (
          <PackageFilter packages={allPackages} value={pkg} />
        )}
      </div>

      <div className="mt-16 md:mt-20">
        {visible.length > 0 ? (
          <ChangelogList days={visible} />
        ) : (
          <p className="text-muted-foreground text-sm">
            {allGroups.length === 0
              ? "Unable to load releases. Please try again later."
              : "No releases found for this package."}
          </p>
        )}
      </div>

      {totalPages > 1 ? (
        <nav
          aria-label="Pagination"
          className="mt-10 flex items-baseline justify-between text-xs"
        >
          {current > 1 ? (
            <Link
              href={changelogHref(pkg, current - 1)}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              ← newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground/50 tabular-nums">
            page {String(current).padStart(2, "0")} /{" "}
            {String(totalPages).padStart(2, "0")}
          </span>
          {current < totalPages ? (
            <Link
              href={changelogHref(pkg, current + 1)}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              older →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <footer className="mt-16">
        <a
          href="https://github.com/assistant-ui/assistant-ui/releases"
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground hover:text-foreground group inline-flex items-center gap-1.5 text-sm transition-colors"
        >
          The full archive lives on GitHub
          <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </a>
      </footer>
    </PageFrame>
  );
}
