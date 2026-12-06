import { describe, expect, it } from "vitest";
import { markdownFallback } from "./markdown-fallback";

const run = (path: string, accept = "*/*", status = 404, method = "GET") =>
  markdownFallback.runtime.after({
    request: new Request(`https://www.assistant-ui.com${path}`, {
      headers: { accept },
      method,
    }),
    response: new Response("Not found", { status }),
  });

describe("markdown fallback", () => {
  it.each([
    ["/nested/unknown-page", "text/markdown"],
    ["/unknown-page.md", "*/*"],
    ["/nested/unknown-page.mdx", "*/*"],
  ])(
    "answers %s as markdown after routing returns 404",
    async (pathname, accept) => {
      const response = run(`${pathname}?path=incoming-query`, accept);
      expect(response?.status).toBe(404);
      expect(response?.headers.get("content-type")).toContain("text/markdown");
      expect(response?.headers.get("x-robots-tag")).toBe("noindex, follow");
      const text = await response?.text();
      expect(text).toContain(`There is no page at \`${pathname}\`.`);
      expect(text).toContain("[llms.txt](/llms.txt)");
      expect(text).not.toContain("incoming-query");
    },
  );
  it("leaves successful markdown and browser 404s alone", () => {
    expect(run("/known.md", "text/markdown", 200)).toBeUndefined();
    expect(run("/unknown", "text/html")).toBeUndefined();
  });
  it("does not replace API failures", () => {
    expect(run("/api/unknown", "text/markdown")).toBeUndefined();
  });
  it("replaces Farm's generic markdown 404 while preserving app-specific markdown", async () => {
    const request = new Request("https://www.assistant-ui.com/unknown.md");
    const response = new Response("Farm not found", {
      status: 404,
      headers: {
        "content-type": "text/markdown",
        "x-farm-markdown-error": "404",
      },
    });
    const fallback = markdownFallback.runtime.after({ request, response });
    expect(await fallback?.text()).toContain(
      "There is no page at `/unknown.md`.",
    );
    response.headers.delete("x-farm-markdown-error");
    expect(
      markdownFallback.runtime.after({ request, response }),
    ).toBeUndefined();
  });
  it("replaces Farm's markdown copy of a page that rendered its 404", async () => {
    const request = new Request(
      "https://www.assistant-ui.com/blocks/unknown.md",
    );
    const response = new Response("# 404 - Page Not Found", {
      status: 404,
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "x-farm-markdown-route": "/blocks/unknown",
      },
    });
    const fallback = markdownFallback.runtime.after({ request, response });
    expect(await fallback?.text()).toContain(
      "There is no page at `/blocks/unknown.md`.",
    );
  });
  it("returns headers without a body for HEAD", async () => {
    const response = run("/unknown.md", "*/*", 404, "HEAD");
    expect(response?.status).toBe(404);
    expect(await response?.text()).toBe("");
  });
});
