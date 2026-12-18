import { describe, expect, it } from "vitest";
import {
  stableStringifyToolArgs,
  trackToolArgsKeyOrder,
} from "./stable-stringify-tool-args";

describe("stableStringifyToolArgs", () => {
  it("stringifies without a cache", () => {
    expect(stableStringifyToolArgs(undefined, "key", { a: 1, b: 2 })).toBe(
      JSON.stringify({ a: 1, b: 2 }),
    );
  });

  it("keeps first-seen key order across reordered updates", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "key", { a: 1, b: 2 });
    expect(stableStringifyToolArgs(cache, "key", { b: 3, a: 4 })).toBe(
      JSON.stringify({ a: 4, b: 3 }),
    );
  });

  it("appends new keys after previously seen keys", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "key", { b: 1 });
    expect(stableStringifyToolArgs(cache, "key", { c: 2, a: 3, b: 4 })).toBe(
      JSON.stringify({ b: 4, c: 2, a: 3 }),
    );
  });

  it("drops keys absent from the current value", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "key", { a: 1, b: 2 });
    expect(stableStringifyToolArgs(cache, "key", { b: 3 })).toBe(
      JSON.stringify({ b: 3 }),
    );
    expect(stableStringifyToolArgs(cache, "key", { a: 5, b: 6 })).toBe(
      JSON.stringify({ b: 6, a: 5 }),
    );
  });

  it("stabilizes nested objects and array elements independently", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "key", {
      list: [
        { x: 1, y: 2 },
        { y: 3, x: 4 },
      ],
      nested: { p: 1, q: 2 },
    });
    expect(
      stableStringifyToolArgs(cache, "key", {
        nested: { q: 3, p: 4 },
        list: [
          { y: 5, x: 6 },
          { x: 7, y: 8 },
        ],
      }),
    ).toBe(
      JSON.stringify({
        list: [
          { x: 6, y: 5 },
          { y: 8, x: 7 },
        ],
        nested: { p: 4, q: 3 },
      }),
    );
  });

  it("keeps caches per cacheKey independent", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "one", { a: 1, b: 2 });
    expect(stableStringifyToolArgs(cache, "two", { b: 3, a: 4 })).toBe(
      JSON.stringify({ b: 3, a: 4 }),
    );
  });

  it("keeps dotted keys independent from nested paths", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "key", { a: { b: { p: 1, q: 2 } } });
    expect(
      stableStringifyToolArgs(cache, "key", { "a.b": { q: 3, p: 4 } }),
    ).toBe(JSON.stringify({ "a.b": { q: 3, p: 4 } }));
    expect(
      stableStringifyToolArgs(cache, "key", { a: { b: { q: 9, p: 8 } } }),
    ).toBe(JSON.stringify({ a: { b: { p: 8, q: 9 } } }));
  });

  it("keeps bracket-mimic keys independent from array paths", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "key", { x: [{ m: 1, n: 2 }] });
    expect(
      stableStringifyToolArgs(cache, "key", { "x[0]": { n: 3, m: 4 } }),
    ).toBe(JSON.stringify({ "x[0]": { n: 3, m: 4 } }));
    expect(stableStringifyToolArgs(cache, "key", { x: [{ n: 5, m: 6 }] })).toBe(
      JSON.stringify({ x: [{ m: 6, n: 5 }] }),
    );
  });

  it("keeps the same key independent under different parents", () => {
    const cache = new Map<string, Map<string, string[]>>();
    stableStringifyToolArgs(cache, "key", {
      a: { item: { p: 1, q: 2 } },
      b: [{ item: { q: 3, p: 4 } }],
    });
    expect(
      stableStringifyToolArgs(cache, "key", {
        a: { item: { q: 5, p: 6 } },
        b: [{ item: { p: 7, q: 8 } }],
      }),
    ).toBe(
      JSON.stringify({
        a: { item: { p: 6, q: 5 } },
        b: [{ item: { q: 8, p: 7 } }],
      }),
    );
  });

  it("stays linear on many objects below one long key", () => {
    const cache = new Map<string, Map<string, string[]>>();
    // Past 16,383 characters V8 derives a string's hash from its length only.
    const longKey = "k".repeat(17_000);
    const argsOf = (item: () => { a: number; b: number }) => ({
      [longKey]: Array.from({ length: 4_000 }, item),
    });
    const started = performance.now();
    stableStringifyToolArgs(
      cache,
      "key",
      argsOf(() => ({ a: 1, b: 2 })),
    );
    expect(
      stableStringifyToolArgs(
        cache,
        "key",
        argsOf(() => ({ b: 3, a: 4 })),
      ),
    ).toBe(JSON.stringify(argsOf(() => ({ a: 4, b: 3 }))));
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("trackToolArgsKeyOrder", () => {
  it("seeds the order a later stringify follows", () => {
    const cache = new Map<string, Map<string, string[]>>();
    trackToolArgsKeyOrder(cache, "key", { b: 1, a: 2 });
    expect(stableStringifyToolArgs(cache, "key", { a: 3, b: 4 })).toBe(
      JSON.stringify({ b: 4, a: 3 }),
    );
  });

  it("is a no-op without a cache", () => {
    expect(() =>
      trackToolArgsKeyOrder(undefined, "key", { a: 1 }),
    ).not.toThrow();
  });
});
