// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ClickToLoadFrame } from "./click-to-load-frame";

afterEach(cleanup);

function renderFrame() {
  return render(
    <ClickToLoadFrame
      src="https://app.example/"
      title="Example app"
      image="/still.png"
      imageDark="/still-dark.png"
      allow="microphone; clipboard-write"
    />,
  );
}

describe("ClickToLoadFrame", () => {
  it("loads nothing from the app before the visitor starts it", () => {
    const { container } = renderFrame();

    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("[data-not-started]")).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "Start the live app" }),
    ).toBeTruthy();
  });

  it("frames the app with its permissions and focus once started", () => {
    const { container } = renderFrame();

    fireEvent.click(screen.getByRole("button", { name: "Start the live app" }));

    const frame = screen.getByTitle("Example app");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame.getAttribute("src")).toBe("https://app.example/");
    expect(frame.getAttribute("allow")).toBe("microphone; clipboard-write");
    expect(document.activeElement).toBe(frame);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-not-started]")).toBeNull();
  });

  it("goes full screen and back without reloading the frame", () => {
    renderFrame();
    fireEvent.click(screen.getByRole("button", { name: "Start the live app" }));
    const frame = screen.getByTitle("Example app");

    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByTitle("Example app")).toBe(frame);

    fireEvent.click(screen.getByRole("button", { name: "Exit full screen" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTitle("Example app")).toBe(frame);
  });

  it("lets the keyboard reach the frame in full screen", () => {
    renderFrame();
    fireEvent.click(screen.getByRole("button", { name: "Start the live app" }));
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    const toggle = screen.getByRole("button", { name: "Exit full screen" });
    toggle.focus();

    fireEvent.keyDown(toggle, { key: "Tab", shiftKey: true });

    expect(document.activeElement).toBe(screen.getByTitle("Example app"));
  });
});
