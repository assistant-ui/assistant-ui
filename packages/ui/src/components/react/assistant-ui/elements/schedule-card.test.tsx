import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ScheduleCard } from "./schedule-card";

afterEach(cleanup);

describe("ScheduleCard", () => {
  it("mirrors the switch knob in right-to-left layouts", () => {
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
    expect([...knob.classList]).toEqual(
      expect.arrayContaining([
        "translate-x-4",
        "rtl:-translate-x-4",
        "[&:dir(ltr)]:translate-x-4",
      ]),
    );
  });
});
