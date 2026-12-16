import type { FarmPlugin } from "@farm.js/core/plugin";
import { missingMarkdownResponse } from "./missing-markdown";

export const markdownFallback = {
  name: "docs:markdown-fallback",
  runtime: {
    cache: "public",
    after({ request, response }: { request: Request; response: Response }) {
      const { pathname } = new URL(request.url);
      if (
        response.status !== 404 ||
        !["GET", "HEAD"].includes(request.method) ||
        /^\/(?:api|_farm|_next)(?:\/|$)/.test(pathname) ||
        // Farm's own markdown is replaced: its 404 for an unmatched route, and
        // its markdown copy of a page, which is the HTML 404 when a dynamic
        // route calls notFound().
        (response.headers.get("content-type")?.includes("text/markdown") &&
          response.headers.get("x-farm-markdown-error") !== "404" &&
          !response.headers.has("x-farm-markdown-route")) ||
        !(
          /\.mdx?$/.test(pathname) ||
          request.headers.get("accept")?.includes("text/markdown")
        )
      )
        return;
      const missing = missingMarkdownResponse(pathname, []);
      return request.method === "HEAD"
        ? new Response(null, {
            status: missing.status,
            headers: missing.headers,
          })
        : missing;
    },
  },
} satisfies FarmPlugin;
