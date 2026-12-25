import { describe, expect, it } from "vitest";
import { repeatedLabel } from "./repeatedLabel";

describe("repeatedLabel", () => {
  it("leaves a label within the cap unchanged", () => {
    const label = "a".repeat(100);
    expect(repeatedLabel(label)).toBe(label);
  });

  it("shortens a long label to the cap and an ellipsis", () => {
    expect(repeatedLabel("a".repeat(101))).toBe(`${"a".repeat(100)}…`);
  });

  it("drops the pair instead of cutting it when the cap splits a surrogate pair", () => {
    const label = `${"a".repeat(99)}😀tail`;
    expect(repeatedLabel(label)).toBe(`${"a".repeat(99)}…`);
  });

  it("keeps a lone surrogate the label already carried at the cut", () => {
    const label = `${"a".repeat(99)}\uD83Dtail`;
    expect(repeatedLabel(label)).toBe(`${"a".repeat(99)}\uD83D…`);
  });
});
