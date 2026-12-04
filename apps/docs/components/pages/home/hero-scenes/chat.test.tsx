// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatScene } from "./chat";

const REPLY = /Nine PRs merged this week/;

const stubReducedMotion = (matches: boolean) =>
  vi.stubGlobal("matchMedia", () => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ChatScene", () => {
  it("types the prompt, then streams the reply over time", () => {
    stubReducedMotion(false);
    vi.useFakeTimers({
      toFake: ["setInterval", "clearInterval", "performance"],
    });
    render(<ChatScene />);

    expect(screen.queryByText(REPLY)).toBeNull();

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(screen.getByText(REPLY)).toBeTruthy();
    expect(screen.getByText(/into release notes\./)).toBeTruthy();
  });

  it("shows the finished scene at once under reduced motion", () => {
    stubReducedMotion(true);
    render(<ChatScene />);

    expect(screen.getByText(REPLY)).toBeTruthy();
  });
});
