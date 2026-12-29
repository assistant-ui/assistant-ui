import { describe, expect, it } from "vitest";
import { testTaskElapsed } from "../../../../__tests__/task-elapsed";
import { formatUnknownValue, useTaskElapsed } from "./task";

describe("formatUnknownValue", () => {
  it("formats strings, indented objects, errors, and circular values", () => {
    const circular: { self?: unknown } = {};
    circular.self = circular;

    expect(formatUnknownValue("text")).toBe("text");
    expect(formatUnknownValue({ value: "text" }, 2)).toBe(
      '{\n  "value": "text"\n}',
    );
    expect(formatUnknownValue(new Error("boom"))).toBe("Error: boom");
    expect(formatUnknownValue(circular)).toBe("[object Object]");
  });
});

describe("useTaskElapsed", () => {
  testTaskElapsed(useTaskElapsed);
});
