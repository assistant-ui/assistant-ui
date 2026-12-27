// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type * as PageTree from "fumadocs-core/page-tree";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantPanelProvider } from "@/components/pages/docs/assistant/context";
import { DocsSidebarProvider } from "../contexts/sidebar";
import { PlatformProvider } from "../platform/context";
import { DocsHeader } from "./docs-header";

vi.mock("@farm.js/core/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/docs",
}));

afterEach(cleanup);

const tree: PageTree.Root = { name: "docs", children: [] };

const menuPanel = () =>
  screen.getByRole("link", { name: "Elements" }).closest(".transition-opacity");

describe("docs header", () => {
  beforeEach(() => {
    render(
      <AssistantPanelProvider>
        <PlatformProvider tree={tree}>
          <DocsSidebarProvider>
            <DocsHeader section="docs" sectionHref="/docs" tree={tree} />
          </DocsSidebarProvider>
        </PlatformProvider>
      </AssistantPanelProvider>,
    );
  });

  it("waits for intent to prefetch and reaches the featured links from the small screen menu", () => {
    const toggle = screen.getByRole("button", { name: /site navigation/i });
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

    const mobile = ["search", "ask"];
    const condensed = ["search", "ask"];
    const desktop = ["search", "search", "ask"];
    expect(actions).toEqual([...mobile, ...condensed, ...desktop]);
  });

  it("gives the sidebar its own icon", () => {
    const sidebar = screen.getByRole("button", { name: /sidebar/i });

    expect(sidebar.querySelector("svg.lucide-menu")).toBeNull();
    expect(sidebar.querySelector("svg.lucide-panel-left")).not.toBeNull();
  });
});
