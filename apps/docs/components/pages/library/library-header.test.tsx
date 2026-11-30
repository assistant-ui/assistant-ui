// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LibraryHeader } from "./library-header";

const navigation = vi.hoisted(() => ({ pathname: "/library/components" }));

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => navigation.pathname,
}));

vi.mock("./setup-dialog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./setup-dialog")>()),
  SetupDialog: () => null,
}));
vi.mock("./mcp-dialog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./mcp-dialog")>()),
  McpDialog: () => null,
}));

afterEach(cleanup);

const renderAt = (pathname: string) => {
  navigation.pathname = pathname;
  render(
    <LibraryHeader
      sections={[{ slug: "components", name: "Components" }]}
      setup={{ providers: [], page: "" }}
    />,
  );
  return screen.getByRole("link", { name: "Create" });
};

describe("library header", () => {
  it("links Create to the create page", () => {
    expect(renderAt("/library/components")).toHaveProperty(
      "pathname",
      "/library/create",
    );
  });

  it("marks Create as the current page only on the create page", () => {
    expect(renderAt("/library/create").getAttribute("aria-current")).toBe(
      "page",
    );
    cleanup();
    expect(renderAt("/library/components").hasAttribute("aria-current")).toBe(
      false,
    );
  });
});
