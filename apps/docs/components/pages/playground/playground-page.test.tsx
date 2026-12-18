// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, expect, it, vi } from "vitest";

const loadControls = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock("./builder-controls", async (importOriginal) => {
  await loadControls();
  return { ...(await importOriginal<typeof import("./builder-controls")>()) };
});

vi.mock("@/components/xulux/XuluxApp", () => {
  throw new Error("chunk failed to load");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("keeps the current pane visible, honors the last selection and retains the builder draft", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED", "1");
  vi.stubEnv("NEXT_PUBLIC_ASSISTANT_BASE_URL", undefined);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const { default: PlaygroundPage } = await import("./playground-page");
  const onCaughtError = vi.fn();
  const onUrlUpdate = vi.fn();
  render(
    <NuqsTestingAdapter
      searchParams="?vp=tablet&vw=768&q=keep"
      onUrlUpdate={onUrlUpdate}
    >
      <div data-sub-project-header-portal="" />
      <PlaygroundPage />
    </NuqsTestingAdapter>,
    { onCaughtError },
  );
  await act(() => vi.dynamicImportSettled());
  expect(screen.getByText("AI Builder could not load.")).toBeTruthy();
  const reload = screen.getByRole("button", { name: "Reload page" });
  const ai = screen.getByRole("button", { name: "AI Builder" });
  const ui = screen.getByRole("button", { name: "UI Builder" });
  expect(loadControls).not.toHaveBeenCalled();

  let finish!: () => void;
  const started = new Promise<void>((resolve) => {
    loadControls.mockImplementationOnce(
      () =>
        new Promise<void>((release) => {
          finish = release;
          resolve();
        }),
    );
  });
  fireEvent.click(ui);
  await started;
  try {
    expect(screen.getByRole("button", { name: "Reload page" })).toBe(reload);
    fireEvent.click(ai);
  } finally {
    await act(async () => {
      finish();
      await vi.dynamicImportSettled();
    });
  }
  expect(screen.getByRole("button", { name: "Reload page" })).toBe(reload);
  expect(screen.queryByRole("button", { name: "Create Project" })).toBeNull();

  fireEvent.click(ui);
  expect(screen.getByRole("button", { name: "Create Project" })).toBeTruthy();
  expect(screen.getByText("768px")).toBeTruthy();
  const composer = screen.getByPlaceholderText("Send a message...");
  fireEvent.change(composer, { target: { value: "Preview draft" } });

  fireEvent.click(ai);
  expect(screen.getByRole("button", { name: "Reload page" })).toBe(reload);
  expect(screen.queryByRole("button", { name: "Create Project" })).toBeNull();
  fireEvent.click(ui);
  expect(screen.getByDisplayValue("Preview draft")).toBe(composer);
  expect(screen.getByText("768px")).toBeTruthy();
  expect(onUrlUpdate).not.toHaveBeenCalled();
  expect(loadControls).toHaveBeenCalledOnce();
  expect(onCaughtError).toHaveBeenCalledOnce();
});
