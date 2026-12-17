import { describe, expect, it } from "vitest";
import {
  expectedPageStatus,
  MISSING_PAGE,
  missingSourceFallbacks,
  missingPprHeader,
  uncheckedPageRoutes,
} from "./production-routes.mts";

describe("expectedPageStatus", () => {
  it("expects a flagged page to be missing while its flag is off", () => {
    expect(expectedPageStatus("/learn", { "/learn": false })).toBe(404);
  });

  it("expects a flagged page to render while its flag is on", () => {
    expect(expectedPageStatus("/learn", { "/learn": true })).toBe(200);
  });

  it("expects the missing-page probe to be missing", () => {
    expect(expectedPageStatus(MISSING_PAGE, {})).toBe(404);
  });

  it("expects every other page to render", () => {
    expect(expectedPageStatus("/docs", { "/learn": false })).toBe(200);
  });
});

describe("uncheckedPageRoutes", () => {
  const patterns = [
    "/view/full/[...name]",
    "/blocks/[slug]",
    "/view/[...name]",
    "/docs/[[...slug]]",
    "/blog",
  ];

  it("reports each dynamic route no checked page reaches", () => {
    expect(uncheckedPageRoutes(["/docs", "/blog"], patterns)).toEqual([
      "/view/full/[...name]",
      "/blocks/[slug]",
      "/view/[...name]",
    ]);
  });

  it("counts a page only for the most specific route it reaches", () => {
    expect(
      uncheckedPageRoutes(["/view/full/thread", "/blocks/chat"], patterns),
    ).toEqual(["/view/[...name]", "/docs/[[...slug]]"]);
  });

  it("reports nothing when every dynamic route has a page", () => {
    expect(
      uncheckedPageRoutes(
        ["/view/full/thread", "/view/thread", "/blocks/chat", "/docs/intro"],
        patterns,
      ),
    ).toEqual([]);
  });
});

describe("missingSourceFallbacks", () => {
  it("reports each fallback a page renders for a file it could not read", () => {
    const html = [
      '{"code":"// Error reading file: components/pages/design/specimens","codeVariant":"base"}',
      '<div class="text-sm">Source for &quot;<!-- -->button<!-- -->&quot; not found</div>',
      '<p class="text-sm">The example isn&#x27;t built. Run<!-- --> <code>pnpm build:appos-examples</code></p>',
    ].join("");

    expect(missingSourceFallbacks(html)).toEqual([
      "// Error reading file: components/pages/design/specimens",
      "Source for &quot;<!-- -->button<!-- -->&quot; not found",
      "The example isn&#x27;t built",
    ]);
  });

  it("names every file a page could not read, each once", () => {
    const html = [
      '{"code":"// Error reading file: components/pages/design/specimens"}',
      '{"code":"// Error reading file: components/pages/docs/samples/select"}',
      '{"code":"// Error reading file: components/pages/design/specimens"}',
    ].join("");

    expect(missingSourceFallbacks(html)).toEqual([
      "// Error reading file: components/pages/design/specimens",
      "// Error reading file: components/pages/docs/samples/select",
    ]);
  });

  it("reports nothing for a page that rendered its sources", () => {
    expect(
      missingSourceFallbacks(
        "<pre><code>export function Button() {}</code></pre><p>Page not found</p>",
      ),
    ).toEqual([]);
  });
});

describe("missingPprHeader", () => {
  const sitemap = new Set(["/", "/docs"]);

  it("reports a sitemap page that answered without PPR", () => {
    expect(missingPprHeader("/", sitemap, new Headers())).toBe(true);
  });

  it("accepts a sitemap page whose render PPR handled, cached or not", () => {
    for (const state of ["hit", "miss", "bypass"])
      expect(
        missingPprHeader(
          "/docs",
          sitemap,
          new Headers({ "x-farm-ppr": state }),
        ),
      ).toBe(false);
  });

  it("allows live stats and date-dependent demos to render per request", () => {
    for (const route of ["/packages", "/traction", "/heat-graph"]) {
      const listed = new Set([route]);
      expect(missingPprHeader(route, listed, new Headers())).toBe(false);
    }
  });

  it("leaves a page the sitemap does not list to render per request", () => {
    expect(missingPprHeader("/learn", sitemap, new Headers())).toBe(false);
  });
});
