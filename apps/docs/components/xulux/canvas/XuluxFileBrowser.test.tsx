// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createVirtualArchiveFromTextFiles } from "../../../lib/xulux/virtual-archive";

const load = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock("react-shiki", async (importOriginal) => {
  await load();
  return { ...(await importOriginal<typeof import("react-shiki")>()) };
});

afterEach(cleanup);

it("skips highlighting plain files and keeps showing source if Shiki fails to load", async () => {
  const { XuluxFileBrowser } = await import("./XuluxFileBrowser");
  const archive = createVirtualArchiveFromTextFiles({
    "notes.txt": "Read me",
    "first.ts": "const first = 1;\n",
    "next.ts": "  const next = 2;\n",
  });
  const onCaughtError = vi.fn();
  const { container } = render(<XuluxFileBrowser archive={archive} />, {
    onCaughtError,
  });
  const open = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  open("notes.txt");
  expect(screen.getByText("Read me")).toBeTruthy();
  expect(load).not.toHaveBeenCalled();

  load.mockRejectedValueOnce(new Error("Highlighter unavailable"));
  open("first.ts");
  expect(container.querySelector("pre code")?.textContent).toBe(
    "const first = 1;\n",
  );
  await act(() => vi.dynamicImportSettled());
  expect(load).toHaveBeenCalledOnce();
  expect(onCaughtError).toHaveBeenCalledOnce();
  open("next.ts");
  expect(container.querySelector("pre code")?.textContent).toBe(
    "  const next = 2;\n",
  );
});
