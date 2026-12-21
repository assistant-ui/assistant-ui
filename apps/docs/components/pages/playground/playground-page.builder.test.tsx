// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const load = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock("./builder-controls", async (importOriginal) => {
  await load();
  return { ...(await importOriginal<typeof import("./builder-controls")>()) };
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it("offers a reload if the default UI Builder cannot load", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED", undefined);
  const { default: PlaygroundPage } = await import("./playground-page");
  expect(load).not.toHaveBeenCalled();
  load.mockRejectedValueOnce(new Error("Builder unavailable"));
  const onCaughtError = vi.fn();
  render(<PlaygroundPage />, { onCaughtError });
  await act(() => vi.dynamicImportSettled());
  expect(onCaughtError).toHaveBeenCalledOnce();
  expect(screen.getByText("UI Builder could not load.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reload page" })).toBeTruthy();
});
