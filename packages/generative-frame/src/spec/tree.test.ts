// @vitest-environment node
import { describe, expect, it } from "vitest";
import { exceedsRenderBudget, repeatItems } from "./tree";
import type { Spec } from "./types";

describe("exceedsRenderBudget", () => {
  it("counts child entries that are not element ids", () => {
    const spec = {
      root: "list",
      elements: {
        list: {
          type: "Stack",
          repeat: { path: "/items" },
          children: [1, 2],
        },
      },
    } as unknown as Spec;
    expect(exceedsRenderBudget(spec, { items: Array(2000).fill(0) })).toBe(
      false,
    );
    expect(exceedsRenderBudget(spec, { items: Array(3000).fill(0) })).toBe(
      true,
    );
  });

  it("stops once the walk as a whole is over the budget", () => {
    // Each level holds the same group of 4900 elements, under the budget alone.
    const levels = Array.from({ length: 60 }, (_, level) => [
      `level${level}`,
      { type: "Stack", children: ["group", `level${level + 1}`] },
    ]);
    const spec = {
      root: "level0",
      elements: {
        ...Object.fromEntries(levels),
        level60: { type: "Stack", children: ["group"] },
        group: { type: "Stack", children: Array(69).fill("row") },
        row: { type: "Stack", children: Array(70).fill("leaf") },
        leaf: { type: "Stack", repeat: { path: "/items" }, children: [] },
      },
    } as unknown as Spec;
    let reads = 0;
    const state = {
      get items() {
        reads++;
        return [];
      },
    };
    expect(exceedsRenderBudget(spec, state)).toBe(true);
    expect(reads).toBeLessThanOrEqual(5000);
  });

  it("accepts a shared subtree that fits the budget in total", () => {
    const spec = {
      root: "page",
      elements: {
        page: { type: "Stack", children: ["group", "group", "leaf"] },
        group: { type: "Stack", children: Array(2498).fill("leaf") },
        leaf: { type: "Text" },
      },
    } as unknown as Spec;
    // page 1 + two groups of 1 + 2498 + one leaf = 5000
    expect(exceedsRenderBudget(spec, {})).toBe(false);
    spec.elements.page!.children = ["group", "group", "leaf", "leaf"];
    expect(exceedsRenderBudget(spec, {})).toBe(true);
  });

  it("counts the items of a repeat whose children are not a list", () => {
    const spec = {
      root: "list",
      elements: {
        list: { type: "Stack", children: Array(10).fill("rows") },
        rows: { type: "Stack", repeat: { path: "/items" }, children: {} },
      },
    } as unknown as Spec;
    expect(exceedsRenderBudget(spec, { items: Array(400).fill(0) })).toBe(
      false,
    );
    expect(exceedsRenderBudget(spec, { items: Array(600).fill(0) })).toBe(true);
  });
});

describe("repeatItems", () => {
  it("keys items by a primitive key field, else by index", () => {
    const items = [{ id: "a" }, { id: 2 }, { id: true }, { id: null }, {}];
    expect(
      repeatItems({ path: "/items", key: "id" }, { items })?.map((i) => i.key),
    ).toEqual(["a", "2", "true", "3", "4"]);
  });

  it("never turns an array or object into a key", () => {
    let nested: unknown = [];
    for (let i = 0; i < 10_000; i++) nested = [nested];
    const items = [{ id: nested }, { id: { a: 1 } }];
    expect(
      repeatItems({ path: "/items", key: "id" }, { items })?.map((i) => i.key),
    ).toEqual(["0", "1"]);
    expect(
      repeatItems(
        { path: "/items", key: ["id"] as unknown as string },
        { items: [{ id: "a" }] },
      )?.map((i) => i.key),
    ).toEqual(["0"]);
  });
});
