// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LibraryShowcase, type SetupTab } from "./library-showcase";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setupTabs = [
  { id: "ai-sdk", label: "AI SDK", caption: "", docs: "/docs/a", html: "" },
  { id: "custom", label: "Custom", caption: "", docs: "/docs/b", html: "" },
];

describe("LibraryShowcase", () => {
  it("exposes runtime choices as toggle buttons and keeps the guide link separate", () => {
    render(<LibraryShowcase setupTabs={setupTabs} />);
    const group = screen.getByRole("group", { name: "Runtime" });
    const aiSdk = within(group).getByRole("button", { name: "AI SDK" });
    const custom = within(group).getByRole("button", { name: "Custom" });

    expect(aiSdk.getAttribute("aria-pressed")).toBe("true");
    expect(custom.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(custom);
    expect(aiSdk.getAttribute("aria-pressed")).toBe("false");
    expect(custom.getAttribute("aria-pressed")).toBe("true");
    expect(
      within(group).queryByRole("link", { name: /All runtimes/ }),
    ).toBeNull();
    expect(screen.getByRole("link", { name: /All runtimes/ })).toBeTruthy();
  });

  it.each([
    "A provider, a hook, one component.",
    "What the runtime handles",
    "Yours to reshape.",
  ])("exposes %s as a level 3 heading", (name) => {
    render(<LibraryShowcase setupTabs={setupTabs} />);

    expect(screen.getByRole("heading", { level: 3, name })).toBeTruthy();
  });

  it("renders excerptNote with inline code only for abridged snippets", () => {
    const tabs: SetupTab[] = [
      {
        id: "ai-sdk",
        label: "AI SDK",
        caption: "Your route runs the model.",
        docs: "/docs/a",
        html: "",
      },
      {
        id: "custom",
        label: "Custom",
        caption: "No adapter at all.",
        excerptNote:
          "Abridged excerpt. Supply `messages`, `convertMessage`, and `onNew` from your store.",
        docs: "/docs/b",
        html: "",
      },
    ];
    const { container } = render(<LibraryShowcase setupTabs={tabs} />);

    expect(screen.queryByText(/Abridged excerpt/)).toBeNull();
    expect(container.querySelector("code")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Custom" }));

    const note = screen.getByText(/Abridged excerpt\./);
    expect(note.textContent).toBe(
      "Abridged excerpt. Supply messages, convertMessage, and onNew from your store.",
    );
    expect(note.textContent).not.toContain("No adapter at all.");
    expect(
      Array.from(note.querySelectorAll("code"), (el) => el.textContent),
    ).toEqual(["messages", "convertMessage", "onNew"]);

    fireEvent.click(screen.getByRole("button", { name: "AI SDK" }));
    expect(screen.queryByText(/Abridged excerpt/)).toBeNull();
  });
});
