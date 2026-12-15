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

describe("layouts", () => {
  it("are synchronous, so Farm hydrates their client components", () => {
    const app = import.meta.dirname;
    const asyncLayouts = globSync("**/layout.tsx", { cwd: app }).filter(
      (file) =>
        /\bexport\s+default\s+async\b/.test(
          readFileSync(join(app, file), "utf8"),
        ),
    );

    expect(asyncLayouts).toEqual([]);
  });
});
