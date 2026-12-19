// @vitest-environment jsdom

import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderXuluxShell } from "../../../test/xulux-shell";

const loadResizable = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock("react-resizable-panels", async (importOriginal) => {
  await loadResizable();
  return {
    ...(await importOriginal<typeof import("react-resizable-panels")>()),
  };
});

it("honors the latest view selection when leaving preview before desktop layout loads", async () => {
  const { XuluxShell } = await import("./XuluxShell");
  renderXuluxShell(XuluxShell, {
    initialWidth: 1280,
    mode: "playground",
  });

  expect(loadResizable).not.toHaveBeenCalled();

  fireEvent.click(await screen.findByRole("button", { name: "Browse All" }));
  const picker = screen.getByRole("dialog", { name: "Templates" });
  fireEvent.click(
    within(picker).getByRole("button", { name: /ChatGPT Style Assistant/ }),
  );
  const detail = screen.getByRole("dialog", {
    name: "ChatGPT Style Assistant",
  });

  let finish!: () => void;
  const started = new Promise<void>((resolve) => {
    loadResizable.mockImplementationOnce(
      () =>
        new Promise<void>((release) => {
          finish = release;
          resolve();
        }),
    );
  });

  fireEvent.click(
    within(detail).getByRole("button", {
      name: /Spin up app|Use this example/,
    }),
  );
  await started;
  try {
    const landingInput = screen.getByRole("textbox");
    fireEvent.change(landingInput, { target: { value: "Stay in chat" } });
    fireEvent.click(screen.getByRole("button", { name: "Send prompt" }));
  } finally {
    await act(async () => {
      finish();
      await vi.dynamicImportSettled();
    });
  }

  expect(screen.queryByRole("separator")).toBeNull();
  expect(document.querySelectorAll("iframe")).toHaveLength(0);
}, 30_000);
