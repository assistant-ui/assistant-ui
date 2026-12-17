// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Provider } from "./provider";

vi.mock("@/instrumentation-client", () => ({}));
vi.mock("@/components/shared/search-provider", () => ({
  SearchProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/shared/webmcp-tools", () => ({
  WebMcpTools: () => null,
}));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));

const isDark = () => document.documentElement.classList.contains("dark");

const switches = [
  [
    "the button",
    () => fireEvent.click(screen.getByRole("button", { name: "Toggle theme" })),
  ],
  ["the d key", () => fireEvent.keyDown(document.body, { key: "d" })],
] as const;

beforeEach(() => {
  localStorage.setItem("theme", "light");
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addListener: () => {},
    removeListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  Reflect.deleteProperty(document, "startViewTransition");
  vi.unstubAllGlobals();
});

function renderPage() {
  render(
    <Provider>
      <ThemeToggle />
      <input aria-label="Name" />
      <div role="dialog">
        <button type="button">In dialog</button>
      </div>
    </Provider>,
  );
}

describe("theme switching", () => {
  it.each(switches)("crossfades from %s", (_, press) => {
    const darkAfterUpdate: boolean[] = [];
    Object.assign(document, {
      startViewTransition: (update: () => void) => {
        update();
        darkAfterUpdate.push(isDark());
      },
    });
    renderPage();

    press();
    press();

    expect(darkAfterUpdate).toEqual([true, false]);
  });

  it.each(switches)("switches without view transitions from %s", (_, press) => {
    renderPage();

    press();
    expect(isDark()).toBe(true);
    press();
    expect(isDark()).toBe(false);
  });

  it("ignores d while typing or inside a dialog", () => {
    renderPage();

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "d" });
    fireEvent.keyDown(screen.getByRole("button", { name: "In dialog" }), {
      key: "d",
    });

    expect(isDark()).toBe(false);
  });
});
