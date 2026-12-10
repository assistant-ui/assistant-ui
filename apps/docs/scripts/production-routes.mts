import { isAiPlaygroundEnabled } from "../lib/feature-flags.ts";

export const MISSING_PAGE = "/__docs-build-missing";

// Pages the sitemap leaves out, one per route: each Library section, an item
// of each, and the demo frames. Next.js rendered them while building; Farm
// renders a page only on request, so the check has to ask for it.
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
] as const;

// Static pages that call notFound() while their flag is off; preview deployments build without the production flags.
const FLAGGED_PAGES: Readonly<Record<string, boolean>> = {
  "/learn": isAiPlaygroundEnabled,
};

export function expectedPageStatus(
  route: string,
  flaggedPages: Readonly<Record<string, boolean>> = FLAGGED_PAGES,
): 200 | 404 {
  if (route === MISSING_PAGE) return 404;
  return flaggedPages[route] === false ? 404 : 200;
}
