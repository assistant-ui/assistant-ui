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

const read = (headers: HeadersInit) =>
  cachedFetch("https://api.github.com/repos/x/y", 3600, headers);

it("sends every header upstream but keys the cache on a digest of them", async () => {
  const upstream = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", upstream);

  await read({
    Authorization: "Bearer secret-token",
    "X-API-Key": "secret-key",
    Accept: "application/vnd.github+json",
  });

  expect(upstream).toHaveBeenCalledWith("https://api.github.com/repos/x/y", {
    headers: {
      authorization: "Bearer secret-token",
      "x-api-key": "secret-key",
      accept: "application/vnd.github+json",
    },
  });
  expect(keys).toEqual([
    [
      "docs-upstream",
      3600,
      "https://api.github.com/repos/x/y",
      expect.stringMatching(/^[0-9a-f]{64}$/),
    ],
  ]);
  expect(JSON.stringify(keys)).not.toMatch(/secret|github\+json/);
});

it("gives the same headers in any order one key, and other headers another", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 200 })),
  );

  await read({ Accept: "a", "User-Agent": "docs" });
  await read({ "User-Agent": "docs", Accept: "a" });
  await read({ Accept: "b", "User-Agent": "docs" });

  const [first, second, third] = keys.map((key) => key[3]);
  expect(second).toBe(first);
  expect(third).not.toBe(first);
});
