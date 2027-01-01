import { expect, it } from "vitest";
import { pieces } from "./model.ts";

it("cuts a text into pieces, and refuses a size that never reaches its end", () => {
  expect(pieces("abcde", 2)).toEqual(["ab", "cd", "e"]);
  for (const size of [0, -1, 0.5, Number.NaN])
    expect(() => pieces("abcde", size)).toThrow(RangeError);
});
