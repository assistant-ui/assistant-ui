// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { lazy } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { guardLazy } from "@/lib/lazy-component";
import { DemoCard } from "./demo-card";

const observers: IntersectionObserverCallback[] = [];

vi.stubGlobal(
  "IntersectionObserver",
  class {
    constructor(callback: IntersectionObserverCallback) {
      observers.push(callback);
    }
    observe() {}
    disconnect() {}
  },
);

afterEach(() => {
  cleanup();
  observers.length = 0;
});

const scrollIntoView = () =>
  act(() => {
    for (const callback of observers) {
      callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    }
  });

describe("DemoCard", () => {
  it("mounts its demo once the card nears the viewport", async () => {
    render(
      <DemoCard href="/elements/x" title="X" description="An element.">
        <p>demo</p>
      </DemoCard>,
    );
    expect(screen.queryByText("demo")).toBeNull();

    await scrollIntoView();

    expect(screen.getByText("demo")).not.toBeNull();
  });

  it("commits the mount while a lazy demo is still loading", async () => {
    const Loading = guardLazy(lazy(() => new Promise<never>(() => undefined)));
    const { container } = render(
      <DemoCard href="/elements/x" title="X" description="An element.">
        <Loading />
      </DemoCard>,
    );
    const canvas = container.querySelector(".h-\\[340px\\]");
    expect(canvas?.childElementCount).toBe(0);

    await scrollIntoView();

    // The demo's wrapper is in the DOM, so the update that mounted it
    // committed instead of suspending the page until the chunk arrives.
    expect(canvas?.childElementCount).toBe(1);
  });
});
