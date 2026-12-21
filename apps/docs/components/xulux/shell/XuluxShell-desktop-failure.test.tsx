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

it("falls back to a static desktop split when react-resizable-panels fails to load", async () => {
  const { XuluxShell } = await import("./XuluxShell");
  const onCaughtError = vi.fn();
  renderXuluxShell(XuluxShell, {
    initialWidth: 1280,
    mode: "playground",
    renderOptions: { onCaughtError },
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

  loadResizable.mockRejectedValueOnce(new Error("resizable chunk failed"));
  fireEvent.click(
    within(detail).getByRole("button", {
      name: /Spin up app|Use this example/,
    }),
  );
  await act(() => vi.dynamicImportSettled());

  expect(onCaughtError).toHaveBeenCalledOnce();
  expect(screen.queryByRole("separator")).toBeNull();
  const iframes = document.querySelectorAll("iframe");
  expect(iframes).toHaveLength(1);
  expect(iframes[0]?.getAttribute("src")).toContain("/demos/chatgpt");
  expect(screen.getByRole("textbox")).toBeTruthy();
}, 30_000);
