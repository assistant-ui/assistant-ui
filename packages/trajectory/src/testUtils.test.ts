import { afterEach, expect, it, vi } from "vitest";
import { inLinearTime } from "./testUtils.ts";

afterEach(() => vi.restoreAllMocks());

it("passes what grows with its input, and fails what grows with its square", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const taking = (time: (n: number) => number) => (n: number) => {
    now += time(n);
    return n;
  };
  expect(
    inLinearTime(
      taking((n) => n / 10),
      1_000,
    ),
  ).toBe(1_000);
  expect(() =>
    inLinearTime(
      taking((n) => n ** 2 / 1_000),
      1_000,
    ),
  ).toThrow("Not linear: 62.5 ms for 250, 1000.0 ms for 1000");
});

it("lets one slow run of a busy machine pass", () => {
  let [now, runs] = [0, 0];
  vi.spyOn(performance, "now").mockImplementation(() => now);
  inLinearTime((n) => (now += ++runs === 2 ? 60_000 : n / 10), 1_000);
  expect(runs).toBe(4);
});
