import { describe, expect, it } from "vitest";
import { parsePartialJson } from "./partial-json.ts";

describe("parsePartialJson", () => {
  it.each([
    ['{"city": "Par', { city: "Par" }],
    ['{"city', {}],
    ['{"city":', {}],
    ['{"a": 1, "b"', { a: 1 }],
    ['{"a": [1, 2', { a: [1, 2] }],
    ['{"a": {"b": "c\\', { a: { b: "c\\" } }],
    ['{"a": tr', {}],
    ['{"a": 1.', { a: 1 }],
    ['{"a": 12.34e-', { a: 12.34 }],
    ["", undefined],
    ['{"a": 1}', { a: 1 }],
  ])("%s", (text, value) => {
    expect(parsePartialJson(text)).toEqual(value);
  });
});
