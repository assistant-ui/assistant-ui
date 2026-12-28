import { createElement, useLayoutEffect } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { testTaskElapsed } from "../../../../__tests__/task-elapsed";
import {
  formatElapsed,
  taskLabel,
  taskMeta,
  taskStateOf,
  useTaskElapsed,
} from "./task";

describe("taskStateOf", () => {
  it.each([
    [{ type: "running" }, undefined, "working"],
    [{ type: "requires-action", reason: "tool-calls" }, undefined, "waiting"],
    [{ type: "incomplete", reason: "cancelled" }, undefined, "cancelled"],
    [
      { type: "incomplete", reason: "error", error: "boom" },
      undefined,
      "failed",
    ],
    [{ type: "complete", reason: "stop" }, true, "failed"],
    [{ type: "complete", reason: "stop" }, undefined, "done"],
  ] as const)("maps %o and isError %s to %s", (status, isError, state) => {
    expect(taskStateOf(status, isError)).toBe(state);
  });
});

describe("taskLabel", () => {
  it.each([
    ["description", "task"],
    ["task", "title"],
    ["title", "name"],
    ["name", "prompt"],
    ["prompt", "query"],
    ["query", "instructions"],
    ["instructions", undefined],
  ] as const)("prefers %s when it is the first populated key", (key, next) => {
    expect(
      taskLabel("delegate", {
        instructions: "last",
        ...(next && { [next]: "later" }),
        [key]: "first",
      }),
    ).toBe("first");
  });

  it("skips blank values before using the next label key", () => {
    expect(
      taskLabel("task", {
        description: "  ",
        task: "\n",
        title: "  Read the docs  ",
      }),
    ).toBe("Read the docs");
  });

  it("falls back to the tool name for missing and non-object arguments", () => {
    expect(taskLabel("delegate", {})).toBe("delegate");
    expect(taskLabel("delegate", "Read the docs")).toBe("delegate");
  });
});

describe("taskMeta", () => {
  it.each([
    ["subagent_type", "researcher"],
    ["subagentType", "reviewer"],
    ["agent", "planner"],
    ["model", "gpt-5"],
  ])("reads %s", (key, value) => {
    expect(taskMeta({ [key]: value })).toBe(value);
  });
});

describe("formatElapsed", () => {
  it.each([
    [999, "<1s"],
    [3400, "3.4s"],
    [45000, "45s"],
    [125000, "2m 5s"],
  ])("formats %i milliseconds as %s", (ms, expected) => {
    expect(formatElapsed(ms)).toBe(expected);
  });
});

describe("useTaskElapsed", () => {
  testTaskElapsed(useTaskElapsed);

  it("does not read the clock during server render", () => {
    const Baseline = () => {
      useLayoutEffect(() => {});
      return createElement("output", null, "undefined");
    };
    const expected = renderToString(createElement(Baseline));
    const now = vi.spyOn(Date, "now");
    try {
      function Probe() {
        return createElement(
          "output",
          null,
          String(useTaskElapsed({ startedAt: 5_000 }, true)),
        );
      }
      expect(renderToString(createElement(Probe))).toBe(expected);
      expect(now).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
    }
  });
});
