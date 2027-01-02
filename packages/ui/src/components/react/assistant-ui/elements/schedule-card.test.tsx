import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ScheduleCard } from "./schedule-card";

afterEach(cleanup);

describe("ScheduleCard", () => {
  it("moves the switch knob from the reading start", () => {
    render(
      <ScheduleCard
        name="Triage"
        cadence="every day"
        nextRun="tomorrow"
        enabled
        history={[]}
      />,
    );

    const knob = screen.getByRole("switch", { name: "Pause Triage" })
      .firstElementChild as HTMLElement;
    // A start margin follows the closest direction; a translate does not.
    expect(knob.classList).toContain("ms-4");
    expect(knob.className).not.toContain("translate-x");
  });
});
