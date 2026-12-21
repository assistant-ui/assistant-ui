import { describe, expect, it } from "vitest";
import { sliceAtCodePoint } from "./sliceAtCodePoint";

describe("sliceAtCodePoint", () => {
  it("returns shorter strings unchanged", () => {
    expect(sliceAtCodePoint("hello😀", 10)).toBe("hello😀");
  });

  it("returns empty string for non-positive caps", () => {
    expect(sliceAtCodePoint("hello", 0)).toBe("");
    expect(sliceAtCodePoint("hello", -1)).toBe("");
  });

  it("backs off one unit when the cap splits a surrogate pair", () => {
    expect(sliceAtCodePoint("a😀b", 2)).toBe("a");
    expect(sliceAtCodePoint("a😀b", 3)).toBe("a😀");
  });

  it("keeps a lone high surrogate when not followed by a low surrogate", () => {
    expect(sliceAtCodePoint("a\uD83Db", 2)).toBe("a\uD83D");
  });
});
