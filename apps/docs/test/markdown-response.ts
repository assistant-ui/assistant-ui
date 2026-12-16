import { expect } from "vitest";

export function expectMarkdownHeaders(
  response: Response,
  type: "text/markdown" | "text/plain" = "text/markdown",
) {
  expect(Object.fromEntries(response.headers)).toMatchObject({
    "cache-control": "no-cache, must-revalidate",
    "content-type": `${type}; charset=utf-8`,
    etag: expect.stringMatching(/^"sha256-[a-f0-9]{64}"$/),
    "x-robots-tag": "noindex, follow",
  });
}
