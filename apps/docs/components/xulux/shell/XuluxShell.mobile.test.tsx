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

it("keeps mobile preview stacking without loading react-resizable-panels until resized to desktop", async () => {
  const { XuluxShell } = await import("./XuluxShell");
  const { viewport } = renderXuluxShell(XuluxShell, {
    initialWidth: 390,
    mode: "playground",
  });

  expect(chunks.resizable).not.toHaveBeenCalled();
  expect(chunks.learnCanvas).not.toHaveBeenCalled();

  fireEvent.click(await screen.findByRole("button", { name: "Browse All" }));
  const picker = screen.getByRole("dialog", { name: "Templates" });
  fireEvent.click(
    within(picker).getByRole("button", { name: /ChatGPT Style Assistant/ }),
  );
  const detail = screen.getByRole("dialog", {
    name: "ChatGPT Style Assistant",
  });
  fireEvent.click(
    within(detail).getByRole("button", {
      name: /Spin up app|Use this example/,
    }),
  );
  await act(() => vi.dynamicImportSettled());

  expect(chunks.resizable).not.toHaveBeenCalled();
  expect(screen.queryByRole("separator")).toBeNull();
  const mobileIframe = document.querySelector("iframe");
  expect(mobileIframe).not.toBeNull();
  expect(document.querySelectorAll("iframe")).toHaveLength(1);

  let finish!: () => void;
  const started = new Promise<void>((resolve) => {
    chunks.resizable.mockImplementationOnce(
      () =>
        new Promise<void>((release) => {
          finish = release;
          resolve();
        }),
    );
  });

  viewport.setWidth(1280);
  await started;
  try {
    expect(document.querySelector("iframe")).toBe(mobileIframe);
    expect(screen.queryByRole("separator")).toBeNull();
  } finally {
    await act(async () => {
      finish();
      await vi.dynamicImportSettled();
    });
  }

  expect(chunks.resizable).toHaveBeenCalledOnce();
  expect(chunks.learnCanvas).not.toHaveBeenCalled();
  expect(screen.getByRole("separator")).toBeTruthy();
  expect(document.querySelectorAll("iframe")).toHaveLength(1);

  viewport.setWidth(390);
  expect(screen.queryByRole("separator")).toBeNull();
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
}, 30_000);
