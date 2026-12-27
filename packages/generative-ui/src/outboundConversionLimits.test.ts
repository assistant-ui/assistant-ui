import { describe, expect, it } from "vitest";
import { CHILDREN_CAP, NODE_BUDGET } from "./convert/boundSpec";
import { toSlackBlocks } from "./slack/toSlackBlocks";
import { toAdaptiveCard } from "./teams/toAdaptiveCard";

describe.each([
  { name: "toSlackBlocks", convert: toSlackBlocks },
  { name: "toAdaptiveCard", convert: toAdaptiveCard },
])("$name outbound limits", ({ convert }) => {
  it("clamps Map entries and reports multiple invalid places", () => {
    const { warnings } = convert({
      $type: "Map",
      places: [
        { label: "No latitude", lat: 91, lng: 0 },
        { label: "No longitude", lat: 0, lng: 181 },
        ...Array.from({ length: CHILDREN_CAP }, (_, index) => ({
          label: `Place ${index}`,
          lat: 0,
          lng: 0,
        })),
      ],
    });
    expect(warnings).toContainEqual({
      code: "clamped",
      component: "Map",
      detail: `places were clamped to ${CHILDREN_CAP} entries.`,
    });
    expect(warnings).toContainEqual({
      code: "dropped",
      component: "Map",
      detail: "2 malformed entries were dropped.",
    });
  });

  it("bounds a self-referential children array instead of looping forever", () => {
    const arr: unknown[] = [];
    const el = { $type: "Card", children: arr };
    arr.push(el);
    const { warnings } = convert(el);
    expect(warnings).toContainEqual({
      code: "clamped",
      component: "Root",
      detail: "a self-referencing node was dropped.",
    });
  });

  it("bounds a shared-reference fan-out across nested levels with a budget warning instead of doing exponential work", () => {
    let shared: unknown = { $type: "Text", value: "leaf" };
    for (let level = 0; level < 3; level++) {
      shared = {
        $type: "Card",
        children: Array.from({ length: 200 }, () => shared),
      };
    }
    const { warnings } = convert(shared);
    expect(warnings).toContainEqual({
      code: "clamped",
      component: "Root",
      detail: `the tree was truncated after ${NODE_BUDGET} nodes.`,
    });
  });

  it("clamps a shared-reference array past the children cap without treating the reuse as a cycle", () => {
    const card = { $type: "Card", title: "shared" };
    let node: unknown = Array.from({ length: 201 }, () => card);
    for (let level = 0; level < 3; level++) {
      node = { $type: "Col", children: node };
    }
    const { warnings } = convert(node);
    expect(warnings).toContainEqual({
      code: "clamped",
      component: "Root",
      detail: `children were clamped to ${CHILDREN_CAP} entries.`,
    });
    expect(
      warnings.some((warning) => warning.detail.includes("self-referencing")),
    ).toBe(false);
  });

  it("converts a 70-level-deep chain successfully and reports the depth detail", () => {
    let node: unknown = { $type: "Caption", value: "x" };
    for (let i = 0; i < 70; i++) {
      node = { $type: "Card", children: [node] };
    }
    expect(() => convert(node)).not.toThrow();
    const { warnings } = convert(node);
    expect(warnings).toContainEqual({
      code: "clamped",
      component: "Root",
      detail: "nodes deeper than 32 levels were dropped.",
    });
  });

  it("reports the depth detail at the level it actually starts dropping", () => {
    const chain = (levels: number) => {
      let node: unknown = { $type: "Caption", value: "x" };
      for (let i = 0; i < levels; i++) {
        node = { $type: "Card", children: [node] };
      }
      return node;
    };
    const dropped = (node: unknown) =>
      convert(node).warnings.some((warning) =>
        warning.detail.includes("deeper than"),
      );
    expect(dropped(chain(32))).toBe(false);
    expect(dropped(chain(33))).toBe(true);
    expect(dropped([chain(31)])).toBe(false);
    expect(dropped([chain(32)])).toBe(true);
  });
});
