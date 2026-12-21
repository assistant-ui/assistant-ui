// @vitest-environment jsdom

import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderXuluxShell } from "../../../test/xulux-shell";

const chunks = vi.hoisted(() => ({
  resizable: vi.fn<() => Promise<void>>(),
  learnCanvas: vi.fn<() => Promise<void>>(),
}));

vi.mock("react-resizable-panels", async (importOriginal) => {
  await chunks.resizable();
  return {
    ...(await importOriginal<typeof import("react-resizable-panels")>()),
  };
});

vi.mock("../learn/LearnCanvas", async (importOriginal) => {
  await chunks.learnCanvas();
  return {
    ...(await importOriginal<typeof import("../learn/LearnCanvas")>()),
  };
});

it("loads LearnCanvas on direct /learn entry without react-resizable-panels and preserves Learn chat focus", async () => {
  const { XuluxShell } = await import("./XuluxShell");
  const { setLearnState } = renderXuluxShell(XuluxShell, {
    initialWidth: 1280,
    mode: "learn",
    learnReady: false,
  });

  expect(screen.getByText("Loading course…")).toBeTruthy();
  expect(chunks.learnCanvas).not.toHaveBeenCalled();
  expect(chunks.resizable).not.toHaveBeenCalled();

  let finish!: () => void;
  const started = new Promise<void>((resolve) => {
    chunks.learnCanvas.mockImplementationOnce(
      () =>
        new Promise<void>((release) => {
          finish = release;
          resolve();
        }),
    );
  });

  setLearnState({ learnReady: true });
  await started;

  const chatRegion = screen.getByRole("region", { name: "Learn chat" });
  const composer = within(chatRegion).getByRole("textbox");
  try {
    expect(
      within(
        screen.getByRole("region", { name: "Course workspace" }),
      ).getByText("Loading course workspace…"),
    ).toBeTruthy();
    composer.focus();
    fireEvent.change(composer, { target: { value: "Question during load" } });
    expect(document.activeElement).toBe(composer);
  } finally {
    await act(async () => {
      finish();
      await vi.dynamicImportSettled();
    });
  }

  expect(chunks.learnCanvas).toHaveBeenCalledOnce();
  expect(chunks.resizable).not.toHaveBeenCalled();
  expect(
    within(screen.getByRole("region", { name: "Course workspace" })).getByRole(
      "button",
      { name: "Curriculum" },
    ),
  ).toBeTruthy();
  expect(document.activeElement).toBe(composer);
  expect(screen.getByDisplayValue("Question during load")).toBe(composer);
}, 30_000);
