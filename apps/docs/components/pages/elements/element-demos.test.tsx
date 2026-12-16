// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import * as generativeDemos from "@/components/demo/elements/generative-demos";
import { GENERATIVE_ELEMENTS } from "@/lib/generative-elements";
import { ELEMENT_DEMOS, generativeDemoName } from "./element-demos";
import { ELEMENTS } from "./registry";

// The chunk behind the catalog's `logos` demo fails to load. lib/dynamic is
// React.lazy underneath, so the failure throws and only the demo's guardLazy
// boundary keeps it from crashing the render.
vi.mock("@/components/demo/elements/aui/logos", () => {
  throw new Error("chunk failed to load");
});

afterEach(() => {
  cleanup();
});

const expectedKeys = ELEMENTS.flatMap((element) => [
  element.slug,
  ...(element.variants ?? []).map(
    (variant) => `${element.slug}/${variant.key}`,
  ),
]);

describe("element demos", () => {
  it("has a demo for every element and variant", () => {
    const missing = expectedKeys.filter((key) => !ELEMENT_DEMOS[key]);
    expect(missing).toEqual([]);
  });

  it("has no demo for an element or variant that is not in the registry", () => {
    const keys = new Set(expectedKeys);
    const stray = Object.keys(ELEMENT_DEMOS).filter((key) => !keys.has(key));
    expect(stray).toEqual([]);
  });

  it("names a real export for every generative demo", () => {
    const missing = GENERATIVE_ELEMENTS.map((entry) =>
      generativeDemoName(entry.templateSlug),
    ).filter((name) => !(name in generativeDemos));
    expect(missing).toEqual([]);
  });
});

describe("ELEMENT_DEMOS", () => {
  it("leaves the page up wherever a demo whose chunk fails to load renders", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    onTestFinished(() => consoleError.mockRestore());
    const Logos = ELEMENT_DEMOS.logos!;

    render(
      <main>
        <Logos />
        <p>The rest of the page</p>
      </main>,
    );

    // lib/dynamic renders the rest of the page while the demo loads, so wait
    // for React to report this failed load, not any other error, before
    // checking that the page stayed.
    const reportsFailedChunk = (arg: unknown): boolean =>
      arg instanceof Error
        ? arg.message.includes("chunk failed to load") ||
          reportsFailedChunk(arg.cause)
        : String(arg).includes("chunk failed to load");
    await waitFor(() =>
      expect(consoleError.mock.calls.flat().some(reportsFailedChunk)).toBe(
        true,
      ),
    );
    expect(screen.getByRole("main").textContent).toBe("The rest of the page");
  });
});
