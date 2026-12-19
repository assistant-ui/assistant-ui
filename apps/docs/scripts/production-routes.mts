import { isAiPlaygroundEnabled } from "../lib/feature-flags.ts";
import { matchPageRoute } from "./farm-page-assets.mts";

export const MISSING_PAGE = "/__docs-build-missing";

// Pages the sitemap leaves out: each Library section, an item of each, and a
// page of every other dynamic route it never lists. Next.js rendered them
// while building; Farm renders a page only on request, so the check has to
// ask for one of each, and `uncheckedPageRoutes` fails it when none is asked.
export const UNLISTED_PAGES = [
  "/library/components",
  "/library/components/elements-loading-state",
  "/library/utilities",
  "/library/utilities/use-copy-to-clipboard",
  "/library/blocks",
  "/library/themes",
  "/library/themes/elements",
  "/library/examples",
  "/library/examples/cloud",
  "/library/packages",
  "/library/packages/tw-shimmer",
  "/library/skills",
  "/library/skills/assistant-ui",
  "/view/thread",
  "/view/full/thread",
  "/ui/trajectory-ui",
  "/ui/trajectory-ui/transcript",
  "/blocks/chat-basic",
  "/demos/base/embed",
  "/learn/preview/S0",
  "/xulux-preview/ai-sdk",
] as const;

// Static pages that call notFound() while their flag is off; preview deployments build without the production flags.
const FLAGGED_PAGES: Readonly<Record<string, boolean>> = {
  "/learn": isAiPlaygroundEnabled,
  "/learn/preview/S0": isAiPlaygroundEnabled,
  "/xulux-preview/ai-sdk": isAiPlaygroundEnabled,
};

export function expectedPageStatus(
  route: string,
  flaggedPages: Readonly<Record<string, boolean>> = FLAGGED_PAGES,
): 200 | 404 {
  if (route === MISSING_PAGE) return 404;
  return flaggedPages[route] === false ? 404 : 200;
}

/** Each dynamic page route that none of `routes` reaches. */
export function uncheckedPageRoutes(
  routes: readonly string[],
  patterns: readonly string[],
): string[] {
  const reached = new Set(
    routes.map((route) => matchPageRoute(route, patterns)),
  );
  return patterns.filter(
    (pattern) => pattern.includes("[") && !reached.has(pattern),
  );
}

// What a page renders in place of a file it could not read from disk. The page
// still answers 200, so only its HTML shows that the read failed.
const MISSING_SOURCE_FALLBACKS = [
  /\/\/ Error reading file: [\w./-]+/g,
  /Source for &quot;(?:<!-- -->)?[\w-]+(?:<!-- -->)?&quot; not found/g,
  /The example isn(?:&#x27;|')t built/g,
];

/** Each fallback `html` renders for a file the server could not read, once, e.g. `// Error reading file: components/pages/design/specimens`. */
export function missingSourceFallbacks(html: string): string[] {
  const found = MISSING_SOURCE_FALLBACKS.flatMap((pattern) =>
    Array.from(html.matchAll(pattern), (match) => match[0]),
  );
  return [...new Set(found)];
}

// Farm.js buffers suspended PPR renders before bypassing the cache. Let live
// stats stream, and keep the heat graph's date window out of shared HTML.
const PER_REQUEST_PAGES = new Set(["/packages", "/traction", "/heat-graph"]);

export function missingPprHeader(
  route: string,
  sitemap: ReadonlySet<string>,
  headers: Headers,
): boolean {
  return (
    sitemap.has(route) &&
    !PER_REQUEST_PAGES.has(route) &&
    !headers.has("x-farm-ppr")
  );
}
