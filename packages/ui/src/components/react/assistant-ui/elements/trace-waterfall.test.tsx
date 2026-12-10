import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { paper } from "./surfaces";
import { TraceWaterfall } from "./trace-waterfall";

afterEach(cleanup);

describe("TraceWaterfall", () => {
  it("draws its root as a card: background, border, rounded corners and padding", () => {
    const { container } = render(
      <TraceWaterfall spans={[]} totalMs={0} visibleCount={0} />,
    );
    const root = container.querySelector('[data-slot="trace-waterfall"]')!;

    for (const name of [...paper.split(" "), "rounded-2xl", "p-4"]) {
      expect(root.classList).toContain(name);
    }
  });
});
