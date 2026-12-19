// @vitest-environment jsdom

import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderXuluxShell } from "../../../test/xulux-shell";

const loadLearnCanvas = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock("../learn/LearnCanvas", async (importOriginal) => {
  await loadLearnCanvas();
  return {
    ...(await importOriginal<typeof import("../learn/LearnCanvas")>()),
  };
});

it("isolates a LearnCanvas import failure to the course workspace while keeping Learn chat usable", async () => {
  const { XuluxShell } = await import("./XuluxShell");
  const onCaughtError = vi.fn();
  expect(loadLearnCanvas).not.toHaveBeenCalled();
  loadLearnCanvas.mockRejectedValueOnce(new Error("learn canvas chunk failed"));

  renderXuluxShell(XuluxShell, {
    initialWidth: 1280,
    mode: "learn",
    learnReady: true,
    renderOptions: { onCaughtError },
  });
  await act(() => vi.dynamicImportSettled());

  expect(onCaughtError).toHaveBeenCalledOnce();
  const workspace = screen.getByRole("region", { name: "Course workspace" });
  expect(
    within(workspace).getByText("Course workspace could not load."),
  ).toBeTruthy();
  expect(
    within(workspace).getByRole("button", { name: "Reload page" }),
  ).toBeTruthy();

  const chat = screen.getByRole("region", { name: "Learn chat" });
  const composer = within(chat).getByRole("textbox");
  fireEvent.change(composer, { target: { value: "Still able to ask" } });
  expect(screen.getByDisplayValue("Still able to ask")).toBe(composer);
}, 30_000);
