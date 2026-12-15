import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@farm.js/core/font", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/font")>()),
  localFont: () => ({ variable: "", className: "" }),
}));

vi.mock("@/styles/globals.css", () => ({}));
vi.mock("./provider", () => ({ Provider: () => null }));
vi.mock("@/components/pages/docs/assistant/site-assistant", () => ({
  SiteAssistant: () => null,
}));
vi.mock("@/components/analytics-gate", () => ({ AnalyticsGate: () => null }));
vi.mock("@/components/consent-banner", () => ({ ConsentBanner: () => null }));
vi.mock("@/components/outside-renderer", () => ({
  OutsideRenderer: () => null,
}));

describe("viewport", () => {
  it("leaves pinch zoom available", async () => {
    const { viewport } = await import("./layout");

    expect(viewport).not.toHaveProperty("maximumScale");
    expect(viewport).not.toHaveProperty("userScalable");
  });
});

// Both forms Farm reads as an async default export.
function hasAsyncDefaultExport(source: string) {
  if (/\bexport\s+default\s+async\b/.test(source)) return true;
  const name =
    /\bexport\s+default\s+(?!function\b|class\b)([A-Za-z_]\w*)\s*(?:;|$)/m.exec(
      source,
    )?.[1];
  return (
    name !== undefined &&
    new RegExp(
      `\\basync\\s+function\\s+${name}\\b|\\b${name}\\s*=\\s*async\\b`,
    ).test(source)
  );
}

describe("layouts", () => {
  it("are synchronous, so Farm hydrates their client components", () => {
    const app = import.meta.dirname;
    const asyncLayouts = globSync("**/layout.tsx", { cwd: app }).filter(
      (file) => hasAsyncDefaultExport(readFileSync(join(app, file), "utf8")),
    );

    expect(asyncLayouts).toEqual([]);
  });
});
