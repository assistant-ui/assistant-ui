// @vitest-environment node
import { describe, expect, it } from "vitest";
import { formatDuration } from "./duration";

describe("formatDuration", () => {
  it("prints under a second in milliseconds", () => {
    expect(formatDuration(0)).toBe("0ms");
    expect(formatDuration(840.7)).toBe("840ms");
  });

  it("prints under a minute in seconds to one decimal", () => {
    expect(formatDuration(1_000)).toBe("1s");
    expect(formatDuration(1_840)).toBe("1.8s");
    expect(formatDuration(48_210)).toBe("48.2s");
    expect(formatDuration(59_960)).toBe("59.9s");
  });

  it("prints minutes with padded seconds, then hours with padded minutes", () => {
    expect(formatDuration(125_000)).toBe("2m 05s");
    expect(formatDuration(3_599_999)).toBe("59m 59s");
    expect(formatDuration(3_840_000)).toBe("1h 04m");
  });

  it("reads a negative or unknown span as zero", () => {
    expect(formatDuration(-5)).toBe("0ms");
    expect(formatDuration(Number.NaN)).toBe("0ms");
  });
});
