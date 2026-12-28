// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantPanelProvider } from "@/components/pages/docs/assistant/context";
import { Header } from "./header";

vi.mock("@farm.js/core/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/docs",
}));

afterEach(cleanup);

const menuPanel = () =>
  screen.getByRole("link", { name: "Elements" }).closest(".transition-opacity");

describe("marketing header", () => {
  beforeEach(() => {
    render(
      <AssistantPanelProvider>
        <Header />
      </AssistantPanelProvider>,
    );
  });

  it("waits for intent to prefetch and reaches the featured links from the small screen menu", () => {
    const toggle = screen.getByRole("button", { name: /menu/i });
    expect(toggle.querySelector("svg.lucide-menu")).not.toBeNull();
    expect(menuPanel()?.classList.contains("opacity-100")).toBe(false);
    expect(
      screen
        .getByRole("link", { name: "Elements" })
        .getAttribute("data-farm-prefetch"),
    ).toBe("intent");

    fireEvent.click(toggle);
    expect(menuPanel()?.classList.contains("opacity-100")).toBe(true);

    expect(screen.getByRole("link", { name: "Elements" })).toHaveProperty(
      "pathname",
      "/elements",
    );
    expect(screen.getByRole("link", { name: "Design" })).toHaveProperty(
      "pathname",
      "/design",
    );
    expect(screen.getByRole("link", { name: "Examples" })).toHaveProperty(
      "pathname",
      "/examples",
    );
  });

  it("puts Search before Ask AI in every layout", () => {
    const actions = screen
      .getAllByRole("button", { name: /^(search|ask ai)/i })
      .map((button) =>
        (button.getAttribute("aria-label") ?? button.textContent ?? "")
          .toLowerCase()
          .startsWith("ask")
          ? "ask"
          : "search",
      );

    const smallScreenSearch = "search";
    const wideScreenSearch = "search";
    expect(actions).toEqual([smallScreenSearch, wideScreenSearch, "ask"]);
  });
});
