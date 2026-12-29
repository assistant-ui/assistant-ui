import { expect, it } from "vitest";
import { inLinearTime } from "./testUtils.ts";

const loops = (count: number) => {
  let sum = 0;
  for (let i = 0; i < count; i++) sum += Math.sqrt(i);
  return sum;
};

it("passes what grows with its input, and fails what grows with its square", () => {
  expect(inLinearTime((n) => loops(n * 100), 40_000)).toBeGreaterThan(0);
  expect(() => inLinearTime((n) => loops(n * n), 8_000)).toThrow("Not linear");
});
