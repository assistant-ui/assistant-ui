import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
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

  it("does not read the clock during server render", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const now = vi.spyOn(Date, "now");
    try {
      function Probe() {
        return createElement(
          "output",
          null,
          String(useTaskElapsed({ startedAt: 5_000 }, true)),
        );
      }
      expect(renderToString(createElement(Probe))).toBe(
        "<output>undefined</output>",
      );
      expect(now).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
      errors.mockRestore();
    }
  });
});
