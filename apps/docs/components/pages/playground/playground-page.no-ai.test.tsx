// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { Suspense } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("hydrates the server's UI Builder and preserves its preset when AI is disabled", async () => {
  vi.stubEnv("NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED", undefined);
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
  const page = (
    <NuqsTestingAdapter searchParams="?vp=tablet&vw=768">
      <div data-sub-project-header-portal="" />
      <PlaygroundPage />
    </NuqsTestingAdapter>
  );
  // renderToString needs a separate pass to resolve the lazy component.
  renderToString(<Suspense>{page}</Suspense>);
  await vi.dynamicImportSettled();
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(page);
  const button = screen.getByRole("button", { name: "Create Project" });
  expect(screen.getByText("768px")).toBeTruthy();

  const onRecoverableError = vi.fn();
  render(page, { container, hydrate: true, onRecoverableError });
  await act(() => vi.dynamicImportSettled());
  expect(screen.getByRole("button", { name: "Create Project" })).toBe(button);
  expect(screen.queryByRole("button", { name: "AI Builder" })).toBeNull();
  expect(onRecoverableError).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Desktop" }));
  expect(screen.getByText("100%")).toBeTruthy();
});
