import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatUnknownValue, useTaskElapsed, type TaskTiming } from "./task";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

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
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  const Probe = ({
    timing,
    running,
  }: {
    timing?: TaskTiming;
    running: boolean;
  }) => createElement("output", null, String(useTaskElapsed(timing, running)));

  it("does not read the clock during server render", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const now = vi.spyOn(Date, "now");
    try {
      expect(
        renderToString(
          createElement(Probe, { running: true, timing: { startedAt: 5_000 } }),
        ),
      ).toBe("<output>undefined</output>");
      expect(now).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
      errors.mockRestore();
    }
  });

  it("returns undefined without timing and the completed duration for settled work", async () => {
    await act(async () => {
      root.render(createElement(Probe, { running: false }));
    });
    expect(container.textContent).toBe("undefined");

    await act(async () => {
      root.render(
        createElement(Probe, {
          running: false,
          timing: { startedAt: 1_000, completedAt: 3_400 },
        }),
      );
    });
    expect(container.textContent).toBe("2400");
  });

  it("ticks running work every second and stops when it no longer runs", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(10_000);
      await act(async () => {
        root.render(
          createElement(Probe, { running: true, timing: { startedAt: 5_000 } }),
        );
      });
      expect(container.textContent).toBe("5000");

      await act(async () => {
        vi.advanceTimersByTime(1_000);
      });
      expect(container.textContent).toBe("6000");

      await act(async () => {
        root.render(
          createElement(Probe, {
            running: false,
            timing: { startedAt: 5_000 },
          }),
        );
      });
      expect(container.textContent).toBe("undefined");

      await act(async () => {
        vi.advanceTimersByTime(2_000);
      });
      expect(container.textContent).toBe("undefined");
    } finally {
      vi.useRealTimers();
    }
  });
});
