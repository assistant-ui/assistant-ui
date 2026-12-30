// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatScene } from "./chat";

const REPLY = /Nine PRs merged this week/;

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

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

    expect(screen.queryByText("Ask")).toBeNull();
    expect(screen.queryByText(REPLY)).toBeNull();

    advance(1_000);
    expect(screen.getByText(/^to turn/)).toBeTruthy();
    expect(screen.queryByText(/into release notes\./)).toBeNull();
    expect(screen.queryByText(REPLY)).toBeNull();

    advance(2_000);
    expect(screen.getByText(/into release notes\./)).toBeTruthy();
    expect(screen.getByText("Reading 9 pull requests")).toBeTruthy();
    expect(screen.queryByText(/Nine PRs/)).toBeNull();

    advance(1_000);
    expect(screen.queryByText("Reading 9 pull requests")).toBeNull();
    expect(screen.getByText(REPLY)).toBeTruthy();
    expect(screen.queryByText(/streaming and attachments\./)).toBeNull();

    advance(11_000);
    expect(screen.getByText(REPLY)).toBeTruthy();
    expect(screen.getByText(/streaming and attachments\./)).toBeTruthy();
    expect(screen.getByText(/into release notes\./)).toBeTruthy();
  });

  it("shows the finished scene at once under reduced motion", () => {
    stubReducedMotion(true);
    render(<ChatScene />);

    expect(screen.getByText(REPLY)).toBeTruthy();
  });
});
