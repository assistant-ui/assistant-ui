import { isAiPlaygroundEnabled } from "../lib/feature-flags.ts";

export const MISSING_PAGE = "/__docs-build-missing";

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

// Static pages that only send a reader on, with where they send them.
export const REDIRECT_PAGES: Readonly<Record<string, string>> = {
  "/library": "/library/components",
};
