import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ToolGroupRoot, ToolGroupTrigger } from "./tool-group.aui";

afterEach(cleanup);

const triggerSlots = () =>
  [...screen.getByRole("button", { name: "2 tool calls" }).children].map(
    (child) => child.getAttribute("data-slot"),
  );

it("keeps the label and toggle in place while showing activity", () => {
  const view = render(
    <ToolGroupRoot>
      <ToolGroupTrigger count={2} active />
    </ToolGroupRoot>,
  );
  expect(triggerSlots()).toEqual([
    "tool-group-trigger-label",
    "tool-group-trigger-loader",
    "tool-group-trigger-chevron",
  ]);
  const button = screen.getByRole("button", { name: "2 tool calls" });
  const chevron = button.lastElementChild;
  expect(button.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");

  view.rerender(
    <ToolGroupRoot>
      <ToolGroupTrigger count={2} />
    </ToolGroupRoot>,
  );
  expect(triggerSlots()).toEqual([
    "tool-group-trigger-label",
    "tool-group-trigger-chevron",
  ]);
  expect(button.lastElementChild).toBe(chevron);
  expect(button.getAttribute("aria-expanded")).toBe("true");
});
