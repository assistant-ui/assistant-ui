// @vitest-environment node
import { describe, expect, it } from "vitest";
import { applyPatch, applyPatchOperation, checkPatchOperation } from "./patch";
import {
  getAtPointer,
  joinPointer,
  parsePointer,
  type WriteBatch,
} from "./pointer";
import type { PatchOperation } from "./types";

describe("JSON Pointer", () => {
  it("unescapes ~1 before ~0", () => {
    expect(parsePointer("/a~1b/c~0d/~01")).toEqual(["a/b", "c~d", "~1"]);
    expect(parsePointer("")).toEqual([]);
    expect(joinPointer(["a/b", "c~d", 0])).toBe("/a~1b/c~0d/0");
  });

  it("rejects pointers without a leading slash", () => {
    expect(() => parsePointer("a/b")).toThrow(/must start/);
  });

  it("reads nested values and returns undefined for missing steps", () => {
    const doc = { a: [{ b: 1 }], "x/y": 2 };
    expect(getAtPointer(doc, "/a/0/b")).toBe(1);
    expect(getAtPointer(doc, "/x~1y")).toBe(2);
    expect(getAtPointer(doc, "/a/1/b")).toBeUndefined();
    expect(getAtPointer(doc, "/a/-")).toBeUndefined();
    expect(getAtPointer(doc, "/toString")).toBeUndefined();
  });
});

describe("applyPatch", () => {
  it("adds, replaces, and removes without mutating the input", () => {
    const doc = { elements: { a: { type: "Card" } }, keep: { x: 1 } };
    const next = applyPatch(doc, [
      { op: "add", path: "/elements/b", value: { type: "Text" } },
      { op: "replace", path: "/elements/a/type", value: "Panel" },
      { op: "remove", path: "/elements/b" },
    ]);
    expect(next).toEqual({
      elements: { a: { type: "Panel" } },
      keep: { x: 1 },
    });
    expect(doc.elements.a.type).toBe("Card");
    expect(next.keep).toBe(doc.keep);
  });

  it("copies a container once for the operations that share a batch", () => {
    const doc = { state: { a: 0, list: [0] }, keep: { x: 1 } };
    const before = structuredClone(doc);
    const batch: WriteBatch = { copied: new WeakSet() };
    const first = applyPatchOperation(
      doc,
      { op: "add", path: "/state/a", value: 1 },
      {},
      batch,
    );
    expect(first).not.toBe(doc);
    expect(first.state).not.toBe(doc.state);
    // A different batch, like the one `applyPatch` creates, makes its own copies.
    expect(
      applyPatch(first, [{ op: "add", path: "/state/a", value: 2 }]).state,
    ).not.toBe(first.state);
    for (const operation of [
      { op: "replace", path: "/state/a", value: 3 },
      { op: "add", path: "/state/list/-", value: 1 },
      { op: "move", from: "/state/list/0", path: "/state/b" },
      { op: "remove", path: "/state/a" },
    ] as PatchOperation[]) {
      const next = applyPatchOperation(first, operation, {}, batch);
      expect(next).toBe(first);
      expect(next.state).toBe(first.state);
    }
    expect(first).toEqual({ state: { list: [1], b: 0 }, keep: { x: 1 } });
    expect(first.keep).toBe(doc.keep);
    expect(doc).toEqual(before);
  });

  it("leaves the input and the operation values alone across many operations", () => {
    const doc = { a: { list: [1] }, b: { c: 1 } };
    const value = { items: [1], deep: { x: 1 } };
    const before = structuredClone({ doc, value });
    const operations: PatchOperation[] = [
      { op: "add", path: "/a/list/-", value: 2 },
      { op: "add", path: "/a/list/0", value: 0 },
      { op: "add", path: "/v", value },
      { op: "add", path: "/v/items/-", value: 2 },
      { op: "replace", path: "/v/deep/x", value: 2 },
      { op: "move", from: "/v/deep", path: "/b/deep" },
      { op: "remove", path: "/b/c" },
      { op: "copy", from: "/a", path: "/a2" },
      { op: "add", path: "/a2/list/-", value: 3 },
    ];
    expect(applyPatch(doc, operations)).toEqual({
      a: { list: [0, 1, 2] },
      b: { deep: { x: 2 } },
      v: { items: [1, 2] },
      a2: { list: [0, 1, 2, 3] },
    });
    expect({ doc, value }).toEqual(before);
    expect(() =>
      applyPatch(doc, [
        ...operations,
        { op: "move", from: "/a/list/0", path: "/nope/x" },
      ]),
    ).toThrow();
    expect({ doc, value }).toEqual(before);
  });

  it("appends with - and inserts at an index", () => {
    const doc = { list: ["a", "c"] };
    expect(
      applyPatch(doc, [
        { op: "add", path: "/list/-", value: "d" },
        { op: "add", path: "/list/1", value: "b" },
      ]),
    ).toEqual({ list: ["a", "b", "c", "d"] });
  });

  it("moves and copies values", () => {
    const doc = { a: { v: [1] }, b: {} as Record<string, unknown> };
    const moved = applyPatchOperation(doc, {
      op: "move",
      from: "/a/v",
      path: "/b/v",
    });
    expect(moved).toEqual({ a: {}, b: { v: [1] } });
    const copied = applyPatchOperation(doc, {
      op: "copy",
      from: "/a/v",
      path: "/b/w",
    });
    expect(copied.b["w"]).toEqual([1]);
    expect(copied.b["w"]).not.toBe(doc.a.v);
    expect(() =>
      applyPatchOperation(doc, { op: "move", from: "/a", path: "/a/inner" }),
    ).toThrow(/own children/);
  });

  it("refuses a copy that would grow the document past a million characters", () => {
    const doubling = Array.from({ length: 40 }, () => ({
      op: "copy" as const,
      from: "/a",
      path: "/a/-",
    }));
    expect(() => applyPatch({ a: [] }, doubling)).toThrow(/cannot grow/);
    expect(applyPatch({ a: [] }, doubling.slice(0, 3))).toEqual({
      a: [[], [[]], [[], [[]]]],
    });

    const doc = { text: "x".repeat(400_000) };
    const copy = (path: string) =>
      ({ op: "copy", from: "/text", path }) as const;
    expect(applyPatch(doc, [copy("/b")])).toEqual({ ...doc, b: doc.text });
    expect(() => applyPatch(doc, [copy("/b"), copy("/c")])).toThrow(
      /cannot grow/,
    );
    expect(() =>
      applyPatchOperation({ ...doc, b: doc.text }, copy("/c")),
    ).toThrow(/cannot grow/);
  });

  it("tests values deeply", () => {
    const doc = { a: { b: [1, 2] } };
    expect(
      applyPatchOperation(doc, {
        op: "test",
        path: "/a",
        value: { b: [1, 2] },
      }),
    ).toBe(doc);
    expect(() =>
      applyPatchOperation(doc, { op: "test", path: "/a/b/0", value: 2 }),
    ).toThrow(/Test failed/);
  });

  it("fails on missing parents unless createMissing is set", () => {
    expect(() =>
      applyPatchOperation({}, { op: "add", path: "/state/a/b", value: 1 }),
    ).toThrow(/does not exist/);
    expect(
      applyPatchOperation(
        {},
        { op: "add", path: "/state/a/b", value: 1 },
        { createMissing: true },
      ),
    ).toEqual({ state: { a: { b: 1 } } });
    expect(() =>
      applyPatchOperation({ a: 1 }, { op: "remove", path: "/b" }),
    ).toThrow();
    expect(() =>
      applyPatchOperation({ a: [] }, { op: "replace", path: "/a/0", value: 1 }),
    ).toThrow(/out of bounds/);
  });

  it("refuses prototype keys", () => {
    expect(() =>
      applyPatchOperation(
        {},
        { op: "add", path: "/__proto__/x", value: 1 },
        { createMissing: true },
      ),
    ).toThrow(/Forbidden/);
  });

  it("refuses a path deeper than 256 levels", () => {
    const add = (path: string) =>
      applyPatchOperation(
        {},
        { op: "add", path, value: 1 },
        { createMissing: true },
      );
    expect(getAtPointer(add("/a".repeat(256)), "/a".repeat(256))).toBe(1);
    expect(() => add("/a".repeat(257))).toThrow(/exceeds 256 levels/);
    expect(() => add(`/state/${"/".repeat(20_000)}`)).toThrow(
      /exceeds 256 levels/,
    );
  });

  it("checks operation shape", () => {
    expect(checkPatchOperation({ op: "add", path: "/a", value: 1 }).ok).toBe(
      true,
    );
    expect(checkPatchOperation({ op: "add", path: "/a" })).toEqual({
      ok: false,
      error: '"add" needs a "value"',
    });
    expect(checkPatchOperation({ op: "move", path: "/a" }).ok).toBe(false);
    expect(checkPatchOperation({ op: "merge", path: "/a" }).ok).toBe(false);
    expect(checkPatchOperation([]).ok).toBe(false);
  });
});
