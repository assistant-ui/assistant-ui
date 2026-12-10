// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { lazy, useEffect } from "react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

const mocks = vi.hoisted(() => ({ mounted: vi.fn(), unmounted: vi.fn() }));

vi.mock("./hero-scenes", async () => {
  // Each scene is guarded at its definition, as in hero-scenes/index.tsx.
  const { guardLazy } = await import("@/lib/lazy-component");
  function Scene({ name }: { name: string }) {
    useEffect(() => {
      mocks.mounted(name);
      return () => mocks.unmounted(name);
    }, [name]);
    return <p>{name} scene</p>;
  }
  function Broken(): never {
    throw new Error("chunk failed to load");
  }
  return {
    SCENES: [
      { id: "chat", label: "Chat", Component: () => <Scene name="Chat" /> },
      { id: "data", label: "Data", Component: () => <Scene name="Data" /> },
      { id: "broken", label: "Broken", Component: guardLazy(Broken) },
      {
        id: "loading",
        label: "Loading",
        Component: guardLazy(lazy(() => new Promise<never>(() => undefined))),
      },
    ],
  };
});

const { HeroDemos } = await import("./hero-demos");

afterEach(() => {
  cleanup();
});

const tab = (name: string) => screen.getByRole("tab", { name });

const expectSelected = (name: string) => {
  for (const item of screen.getAllByRole("tab")) {
    const selected = item === tab(name);
    expect(item.getAttribute("aria-selected")).toBe(String(selected));
    expect(item.tabIndex).toBe(selected ? 0 : -1);
  }
};

const expectFocusedAndSelected = (name: string) => {
  expectSelected(name);
  expect(document.activeElement).toBe(tab(name));
};

describe("HeroDemos", () => {
  it("starts on the first scene with one focusable tab", () => {
    render(<HeroDemos />);

    expectSelected("Chat");
    expect(screen.getByRole("tabpanel").textContent).toBe("Chat scene");
  });

  it("makes the stage focusable, ahead of the tabs as it appears on screen", () => {
    render(<HeroDemos />);
    const tablist = screen.getByRole("tablist");
    const panel = screen.getByRole("tabpanel");

    expect(panel.tabIndex).toBe(0);
    expect(panel.nextElementSibling).toBe(tablist);
  });

  it("moves selection and focus with the arrow, Home and End keys, wrapping at the ends", () => {
    render(<HeroDemos />);
    const tablist = screen.getByRole("tablist");
    tab("Chat").focus();

    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expectFocusedAndSelected("Data");
    expect(screen.getByRole("tabpanel").textContent).toBe("Data scene");

    fireEvent.keyDown(tablist, { key: "End" });
    expectFocusedAndSelected("Loading");

    fireEvent.keyDown(tablist, { key: "ArrowRight" });
    expectFocusedAndSelected("Chat");

    fireEvent.keyDown(tablist, { key: "ArrowLeft" });
    expectFocusedAndSelected("Loading");

    fireEvent.keyDown(tablist, { key: "Home" });
    expectFocusedAndSelected("Chat");
  });

  it("replays a scene when its tab is chosen again", () => {
    render(<HeroDemos />);
    mocks.mounted.mockClear();

    fireEvent.click(tab("Chat"));

    expect(mocks.mounted).toHaveBeenCalledWith("Chat");
  });

  it("switches tabs at once and stops the previous scene while the next one loads", () => {
    render(<HeroDemos />);

    fireEvent.click(tab("Loading"));

    expectSelected("Loading");
    expect(mocks.unmounted).toHaveBeenCalledWith("Chat");
    expect(screen.getByRole("tabpanel").textContent).toBe("");
  });

  it("keeps the tabs working when a scene fails to load", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    onTestFinished(() => consoleError.mockRestore());
    render(<HeroDemos />);

    fireEvent.click(tab("Broken"));
    expect(screen.getByRole("tabpanel").textContent).toBe("");

    fireEvent.click(tab("Data"));
    expect(screen.getByRole("tabpanel").textContent).toBe("Data scene");
  });
});
