// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const stubSearchDialog = vi.hoisted(() => () => ({
  SearchDialog: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" /> : null,
}));

const loadSearch = async () => {
  vi.resetModules();
  const loadChunk = vi.fn(stubSearchDialog);
  vi.doMock("./search-dialog", loadChunk);
  return { loadChunk, ...(await import("./lazy-search-dialog")) };
};

afterEach(() => {
  cleanup();
  vi.doUnmock("./search-dialog");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  { connection: { saveData: true }, nativeIdle: true, idleLoads: 0 },
  { connection: { saveData: true }, nativeIdle: false, idleLoads: 0 },
  { connection: { saveData: false }, nativeIdle: true, idleLoads: 1 },
  { connection: undefined, nativeIdle: false, idleLoads: 1 },
])(
  "preloads on idle unless data saving is enabled ($connection, requestIdleCallback: $nativeIdle)",
  async ({ connection, nativeIdle, idleLoads }) => {
    vi.stubGlobal("navigator", { connection });
    const { SearchDialog, preloadSearchDialog, loadChunk } = await loadSearch();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    if (nativeIdle) {
      vi.stubGlobal("requestIdleCallback", (run: () => void) =>
        window.setTimeout(run),
      );
      vi.stubGlobal("cancelIdleCallback", window.clearTimeout);
    }
    render(<SearchDialog open={false} onOpenChange={() => {}} />);
    await act(async () => {
      vi.runOnlyPendingTimers();
      await vi.dynamicImportSettled();
    });
    expect(loadChunk).toHaveBeenCalledTimes(idleLoads);

    preloadSearchDialog();
    await vi.dynamicImportSettled();
    expect(loadChunk).toHaveBeenCalledOnce();
  },
);

it("skips idle preload if data saving is enabled while the idle callback is pending", async () => {
  const connection = { saveData: false };
  vi.stubGlobal("navigator", { connection });
  const { SearchDialog, preloadSearchDialog, loadChunk } = await loadSearch();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  render(<SearchDialog open={false} onOpenChange={() => {}} />);

  connection.saveData = true;
  await act(async () => {
    vi.runOnlyPendingTimers();
    await vi.dynamicImportSettled();
  });
  expect(loadChunk).not.toHaveBeenCalled();

  preloadSearchDialog();
  await vi.dynamicImportSettled();
  expect(loadChunk).toHaveBeenCalledOnce();
});

it("keeps an open requested before the chunk loads and shows the dialog once it arrives", async () => {
  const { SearchDialog } = await loadSearch();
  const { findByRole, queryByRole, rerender } = render(
    <SearchDialog open={false} onOpenChange={() => {}} />,
  );
  expect(queryByRole("dialog")).toBeNull();

  rerender(<SearchDialog open onOpenChange={() => {}} />);
  expect(await findByRole("dialog")).not.toBeNull();

  rerender(<SearchDialog open={false} onOpenChange={() => {}} />);
  expect(queryByRole("dialog")).toBeNull();
});

it("retries a failed dialog import on the next open with data saving enabled", async () => {
  vi.stubGlobal("navigator", { connection: { saveData: true } });
  const { SearchDialog, loadChunk } = await loadSearch();
  loadChunk.mockImplementationOnce(() => {
    throw new Error("chunk failed");
  });
  const { findByRole, rerender } = render(
    <SearchDialog open onOpenChange={() => {}} />,
  );
  await vi.dynamicImportSettled();
  expect(loadChunk).toHaveBeenCalledOnce();
  vi.resetModules();
  rerender(<SearchDialog open={false} onOpenChange={() => {}} />);
  rerender(<SearchDialog open onOpenChange={() => {}} />);
  expect(await findByRole("dialog")).not.toBeNull();
});
