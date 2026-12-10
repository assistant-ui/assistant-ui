// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import * as generativeDemos from "@/components/demo/elements/generative-demos";
import { GENERATIVE_ELEMENTS } from "@/lib/generative-elements";
import { ELEMENT_DEMOS, generativeDemoName } from "./element-demos";
import { ELEMENTS } from "./registry";

// In the app directory Next bundles `next/dynamic` as its `React.lazy` loader,
// which throws a chunk that fails to load. A bare import gets the pages loader,
// which swallows it, so the test below would pass without a guard.
vi.mock("next/dynamic", async () => ({
  default: (await import("next/dist/shared/lib/app-dynamic")).default,
}));
// The chunk behind the catalog's `logos` demo fails to load.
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

    expect(await screen.findByText("The rest of the page")).toBeTruthy();
    expect(screen.getByRole("main").textContent).toBe("The rest of the page");
  });
});
