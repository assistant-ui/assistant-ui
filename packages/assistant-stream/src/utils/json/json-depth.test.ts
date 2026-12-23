import { describe, expect, it } from "vitest";
import { exceedsJsonDepth, MAX_JSON_DEPTH } from "./json-depth";

const nested = (depth: number) =>
  JSON.parse(`${"[".repeat(depth)}${"]".repeat(depth)}`);

describe("exceedsJsonDepth", () => {
  it("accepts values up to the limit and rejects deeper ones", () => {
    expect(exceedsJsonDepth("text")).toBe(false);
    expect(exceedsJsonDepth(nested(MAX_JSON_DEPTH))).toBe(false);
    expect(exceedsJsonDepth(nested(MAX_JSON_DEPTH + 1))).toBe(true);
    expect(exceedsJsonDepth({ a: [{ b: 1 }] }, 3)).toBe(false);
    expect(exceedsJsonDepth({ a: [{ b: 1 }] }, 2)).toBe(true);
    expect(exceedsJsonDepth({ a: 1 }, 0)).toBe(true);
    expect(exceedsJsonDepth(1, 0)).toBe(false);
  });

  it("finds the deepest branch of a wide value", () => {
    const wide = Array.from({ length: 1000 }, () => ({ a: [1, 2, 3] }));
    expect(exceedsJsonDepth([...wide, nested(5)], 5)).toBe(true);
    expect(exceedsJsonDepth([...wide, nested(5)], 6)).toBe(false);
  });

  it("does not overflow the stack on a value far past the limit", () => {
    expect(exceedsJsonDepth(nested(1_000_000))).toBe(true);
  });
});
