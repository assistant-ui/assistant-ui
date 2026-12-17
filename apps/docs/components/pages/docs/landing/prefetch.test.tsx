// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { QuickLinks } from "./quick-links";
import { RuntimeGrid } from "./runtime-grid";
import { SurfaceGrid } from "./surface-grid";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("waits for intent before prefetching a page from the overview", async () => {
  const observeForPrefetch = vi.fn();
  const prefetch = vi.fn(async () => {});
  vi.stubGlobal("__FARM_SPA_ROUTER__", {
    observeForPrefetch,
    unobserveForPrefetch: vi.fn(),
    prefetch,
  });
  render(
    <>
      <SurfaceGrid />
      <RuntimeGrid />
      <QuickLinks />
    </>,
  );
  expect(observeForPrefetch).not.toHaveBeenCalled();
  expect(prefetch).not.toHaveBeenCalled();
  fireEvent.focus(screen.getByRole("link", { name: "Primitives" }));
  await waitFor(() =>
    expect(prefetch).toHaveBeenCalledWith("/docs/primitives"),
  );
  expect(prefetch).toHaveBeenCalledOnce();
});
