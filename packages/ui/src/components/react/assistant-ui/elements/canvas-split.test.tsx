import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CanvasSplitBody, CanvasSplitLine } from "./canvas-split";

afterEach(() => {
  cleanup();
});

const body = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-slot="canvas-split-body"]')!;

const writingCaret = "[&:not(:has(*)),&>:last-child]:after:animate-pulse";

describe("CanvasSplitBody", () => {
  it("draws the writing caret after the last line instead of in its own row", () => {
    const { container, rerender } = render(
      <CanvasSplitBody writing>
        <CanvasSplitLine heading>Migrating to 0.14</CanvasSplitLine>
        <CanvasSplitLine>Swap the provider.</CanvasSplitLine>
      </CanvasSplitBody>,
    );

    const lines = [...body(container).children];
    expect(lines.map((line) => line.getAttribute("data-slot"))).toEqual([
      "canvas-split-line",
      "canvas-split-line",
    ]);
    expect(body(container).classList.contains(writingCaret)).toBe(true);

    rerender(
      <CanvasSplitBody>
        <CanvasSplitLine heading>Migrating to 0.14</CanvasSplitLine>
        <CanvasSplitLine>Swap the provider.</CanvasSplitLine>
      </CanvasSplitBody>,
    );

    const settledLines = [...body(container).children];
    expect(settledLines).toHaveLength(lines.length);
    settledLines.forEach((line, index) => {
      expect(line).toBe(lines[index]);
    });
    expect(body(container).classList.contains(writingCaret)).toBe(false);
  });

  it("anchors the writing caret to the body when it contains only text", () => {
    const { container } = render(
      <CanvasSplitBody writing>Draft</CanvasSplitBody>,
    );

    expect(body(container).textContent).toBe("Draft");
    expect(body(container).matches(":not(:has(*))")).toBe(true);
    expect(body(container).classList.contains(writingCaret)).toBe(true);
  });

  it("shows the caret alone before the first line arrives", () => {
    const { container } = render(<CanvasSplitBody writing />);

    expect(body(container).matches(":empty")).toBe(true);
    expect(body(container).classList.contains(writingCaret)).toBe(true);
  });
});
