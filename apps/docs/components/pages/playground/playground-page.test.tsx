// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import PlaygroundPage from "./playground-page";

// The app directory's `next/dynamic`, as in element-demos.test.tsx.
vi.mock("next/dynamic", async () => ({
  default: (await import("next/dist/shared/lib/app-dynamic")).default,
}));
// Production turns the AI Builder on.
vi.mock("@/lib/feature-flags", () => ({
  isAiPlaygroundEnabled: true,
  isWebMcpEnabled: false,
}));
// The AI Builder's chunk fails to load.
vi.mock("@/components/xulux/XuluxApp", () => {
  throw new Error("chunk failed to load");
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("PlaygroundPage", () => {
  it("stays up when the AI Builder's chunk fails to load", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    onTestFinished(() => consoleError.mockRestore());

    const header = document.createElement("div");
    header.setAttribute("data-sub-project-header-portal", "");
    document.body.append(header);

    render(<PlaygroundPage />);

    expect(await screen.findByText("AI Builder could not load.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reload page" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "UI Builder" })).toBeTruthy();
  });
});
