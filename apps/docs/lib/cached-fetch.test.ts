import { afterEach, expect, it, vi } from "vitest";

const keys = vi.hoisted(() => [] as unknown[][]);

vi.mock("@farm.js/core/cache", () => ({
  unstable_cache:
    <A extends unknown[], R>(
      fn: (...args: A) => Promise<R>,
      keyParts: unknown[],
    ) =>
    (...args: A) => {
      keys.push([...keyParts, ...args]);
      return fn(...args);
    },
}));

import { cachedFetch } from "./cached-fetch";

afterEach(() => {
  keys.length = 0;
  vi.unstubAllGlobals();
});

it("sends credentials upstream but keeps them out of the cache key", async () => {
  const upstream = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", upstream);

  await cachedFetch("https://api.github.com/repos/x/y", 3600, {
    Authorization: "Bearer secret-token",
    Cookie: "session=secret-cookie",
    Accept: "application/vnd.github+json",
  });

  expect(upstream).toHaveBeenCalledWith("https://api.github.com/repos/x/y", {
    headers: {
      authorization: "Bearer secret-token",
      cookie: "session=secret-cookie",
      accept: "application/vnd.github+json",
    },
  });
  expect(keys).toEqual([
    [
      "docs-upstream",
      3600,
      "https://api.github.com/repos/x/y",
      { accept: "application/vnd.github+json" },
    ],
  ]);
  expect(JSON.stringify(keys)).not.toMatch(/secret/);
});
