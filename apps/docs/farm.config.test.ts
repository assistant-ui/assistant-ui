import { describe, expect, it } from "vitest";
import config from "./farm.config";
import { MARKDOWN_ROUTE_REWRITES } from "./lib/markdown-route-rules";
import { matchRewrite } from "./lib/rewrite-rules";

describe("docs Farm config", () => {
  it("negotiates homepage markdown before page routing", () => {
    expect(
      matchRewrite(
        MARKDOWN_ROUTE_REWRITES,
        new Request("https://www.assistant-ui.com/", {
          headers: { accept: "text/markdown" },
        }),
      ),
    ).toBe("/index.md");
    expect(
      matchRewrite(
        MARKDOWN_ROUTE_REWRITES,
        new Request("https://www.assistant-ui.com/", {
          headers: { accept: "text/html" },
        }),
      ),
    ).toBeUndefined();
  });
  it("varies negotiated responses on Accept", async () => {
    const headers =
      typeof config.headers === "function"
        ? await config.headers()
        : config.headers;
    expect(headers).toContainEqual({
      source: "/:path*",
      headers: [{ key: "Vary", value: "Accept" }],
    });
  });
  it("moves docs pages for browsers and agents together", async () => {
    const redirects =
      (typeof config.redirects === "function"
        ? await config.redirects()
        : config.redirects) ?? [];
    const sources = new Set(redirects.map(({ source }) => source));
    expect(
      redirects
        .map(({ source }) => source)
        .filter(
          (source) =>
            source.startsWith("/docs/") &&
            !/\.mdx?$/.test(source) &&
            !sources.has(`${source}.md`),
        ),
    ).toEqual(["/docs/standalone", "/docs/standalone/:slug"]);
  });
});
