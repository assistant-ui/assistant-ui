import { describe, expect, it } from "vitest";
import { applyStatepatch } from "./apply.ts";

const tree = () => ({
  type: "root",
  children: [
    { type: "paragraph", children: [{ type: "text", value: "Hello" }] },
    { type: "code", value: "x", data: { tokens: [0, 1, 3] } },
  ],
});

describe("applyStatepatch", () => {
  it("appends text at the string's end", () => {
    const next = applyStatepatch(tree(), [
      {
        op: "add",
        path: ["children", 0, "children", 0, "value", 5],
        value: ", world",
      },
    ]);
    expect(next.children[0]).toEqual({
      type: "paragraph",
      children: [{ type: "text", value: "Hello, world" }],
    });
  });

  it("inserts text at a code point index, not a UTF-16 one", () => {
    const start = { type: "text", value: "😀b" };
    const next = applyStatepatch(start, [
      { op: "add", path: ["value", 1], value: "a" },
    ]);
    expect(next.value).toBe("😀ab");
    expect(() =>
      applyStatepatch(start, [{ op: "add", path: ["value", 3], value: "a" }]),
    ).toThrow(/cannot add/);
  });

  it("finds the end of a text it appended to before without counting again", () => {
    let node = { type: "text", value: "" };
    let length = 0;
    for (const piece of ["a", "😀", "bc", "é"]) {
      node = applyStatepatch(node, [
        { op: "add", path: ["value", length], value: piece },
      ]);
      length += [...piece].length;
    }
    expect(node.value).toBe("a😀bcé");
    node = applyStatepatch(node, [
      { op: "add", path: ["value", 1], value: "-" },
    ]);
    expect(node.value).toBe("a-😀bcé");
  });

  it("inserts into and appends to lists", () => {
    const next = applyStatepatch(tree(), [
      { op: "add", path: ["children", 1, "data", "tokens", 3], value: 2 },
      {
        op: "add",
        path: ["children", 1],
        value: { type: "thematicBreak" },
      },
    ]);
    expect(next.children.map((c) => c.type)).toEqual([
      "paragraph",
      "thematicBreak",
      "code",
    ]);
    expect(next.children[2]).toMatchObject({ data: { tokens: [0, 1, 3, 2] } });
  });

  it("replaces and removes object keys and list items", () => {
    const next = applyStatepatch(tree(), [
      { op: "replace", path: ["children", 1, "lang"], value: "ts" },
      { op: "remove", path: ["children", 1, "data"] },
      { op: "remove", path: ["children", 0] },
    ]);
    expect(next).toEqual({
      type: "root",
      children: [{ type: "code", value: "x", lang: "ts" }],
    });
  });

  it.each(["add", "replace"] as const)(
    "sets an object key with %s, whether the key is new or not",
    (op) => {
      const before = tree();
      const next = applyStatepatch(before, [
        { op, path: ["children", 1, "lang"], value: "ts" },
        { op, path: ["children", 1, "value"], value: "y" },
        { op, path: ["children", 1, "data", "tokens"], value: [] },
      ]);
      expect(next.children[1]).toEqual({
        type: "code",
        value: "y",
        lang: "ts",
        data: { tokens: [] },
      });
      expect(next.children[0]).toBe(before.children[0]);
      expect(before).toEqual(tree());
    },
  );

  it("creates an own field even when its value equals the inherited one", () => {
    const before = Object.create({ label: "same" });
    const after = applyStatepatch(before, [
      { op: "replace", path: ["label"], value: "same" },
    ]);
    expect(Object.hasOwn(before, "label")).toBe(false);
    expect(Object.keys(after)).toEqual(["label"]);
    expect(after.label).toBe("same");
  });

  it("sets a key named __proto__ on the copy instead of its prototype", () => {
    const next: Record<string, unknown> = applyStatepatch({ type: "x" }, [
      { op: "replace", path: ["__proto__"], value: { polluted: true } },
    ]);
    expect(Object.hasOwn(next, "__proto__")).toBe(true);
    expect(Object.getPrototypeOf(next)).toBe(Object.prototype);
    expect(next.polluted).toBeUndefined();
  });

  it("starts over on a mount or a replace at the root", () => {
    expect(
      applyStatepatch(tree(), [{ op: "mount", value: { type: "root" } }]),
    ).toEqual({ type: "root" });
    expect(
      applyStatepatch(tree(), [
        { op: "replace", path: [], value: { type: "other" } },
      ]),
    ).toEqual({ type: "other" });
  });

  it("leaves its input unchanged and shares what the ops did not touch", () => {
    const before = tree();
    const snapshot = structuredClone(before);
    const next = applyStatepatch(before, [
      { op: "add", path: ["children", 1, "value", 1], value: "y" },
      { op: "replace", path: ["children", 1, "lang"], value: "js" },
    ]);
    expect(before).toEqual(snapshot);
    expect(next).not.toBe(before);
    expect(next.children).not.toBe(before.children);
    expect(next.children[0]).toBe(before.children[0]);
    expect(next.children[1]).not.toBe(before.children[1]);
    expect(next.children[1]!.data).toBe(before.children[1]!.data);
  });

  it("returns the same tree for no operations or a replace with the same value", () => {
    const before = tree();
    expect(applyStatepatch(before, [])).toBe(before);
    expect(
      applyStatepatch(before, [
        { op: "replace", path: ["type"], value: "root" },
      ]),
    ).toBe(before);
  });

  it("stores an undefined list value as null, as statewire does", () => {
    const next = applyStatepatch({ list: [1, 2] }, [
      { op: "add", path: ["list", 2], value: undefined },
      { op: "replace", path: ["list", 0], value: undefined },
    ]);
    expect(next).toEqual({ list: [null, 2, null] });
  });

  it.each(["add", "replace", "remove"] as const)(
    "rejects a fractional intermediate index for %s even when the property exists",
    (op) => {
      const list = [[1]];
      list[0.5] = [2];
      expect(() =>
        applyStatepatch(list, [{ op, path: [0.5, 0], value: 3 }]),
      ).toThrow(/cannot/);
      expect(list[0.5]).toEqual([2]);
    },
  );

  it("throws on a fractional or NaN list index instead of truncating it", () => {
    const list = [10, 20, 30];
    for (const index of [0.5, 1.9, Number.NaN]) {
      expect(() =>
        applyStatepatch(list, [{ op: "remove", path: [index] }]),
      ).toThrow(/cannot remove/);
      expect(() =>
        applyStatepatch(list, [{ op: "replace", path: [index], value: 99 }]),
      ).toThrow(/cannot replace/);
    }
    expect(list).toEqual([10, 20, 30]);
  });

  it.each([
    [{ op: "add", path: [], value: 1 }],
    [{ op: "remove", path: [] }],
    [{ op: "add", path: ["children", 5], value: 1 }],
    [{ op: "add", path: ["children", "x"], value: 1 }],
    [{ op: "add", path: ["type"], value: undefined }],
    [{ op: "add", path: ["type", "x"], value: 1 }],
    [{ op: "add", path: ["missing", "x"], value: 1 }],
    [{ op: "add", path: ["type", 0], value: 1 }],
    [{ op: "replace", path: ["children", 2], value: 1 }],
    [{ op: "replace", path: ["missing", "deeper"], value: 1 }],
    [{ op: "replace", path: ["type", "deeper"], value: 1 }],
    [{ op: "remove", path: ["missing"] }],
    [{ op: "remove", path: ["children", "0"] }],
    [{ op: "replace", path: ["type", "x", "y"], value: 1 }],
    [{ op: "replace", path: ["children", "x", "type"], value: 1 }],
    [{ op: "remove", path: ["children", 0, 5] }],
    [{ op: "replace", path: ["children", 0, "x"], value: undefined }],
  ] as const)("throws on a path that doesn't resolve: %j", (op) => {
    expect(() => applyStatepatch(tree(), [op])).toThrow(
      /unist-util-statepatch: cannot/,
    );
  });
});
