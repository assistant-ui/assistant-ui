import { describe, expect, it } from "vitest";
import { formatWhen, formatWhenLabel, truncate } from "./common";

describe("formatWhen", () => {
  const now = new Date("2026-06-17T15:00:00");

  it("shows time only for today", () => {
    const label = formatWhen("2026-06-17T10:36:04.000Z", now);
    expect(label).toMatch(/36/);
    expect(label).not.toMatch(/Jun/i);
  });

  it("shows yesterday prefix for previous day", () => {
    expect(formatWhen("2026-06-16T10:36:04.000Z", now)).toMatch(/^Yesterday /);
  });
});

describe("formatWhenLabel", () => {
  it("returns a full datetime string", () => {
    const label = formatWhenLabel("2026-06-17T10:36:04.000Z");
    expect(label).toContain("2026");
    expect(label).toMatch(/36/);
  });
});

describe("truncate", () => {
  it("keeps values within the limit unchanged", () => {
    expect(truncate("hello", 5)).toBe("hello");
  });

  it("cuts longer values and adds an ellipsis", () => {
    expect(truncate("hello world", 5)).toBe("hello...");
  });

  it("does not split a surrogate pair at the limit", () => {
    const value = `ab${"\u{1F600}"}cd`;
    expect(truncate(value, 3)).toBe("ab...");
  });
});
