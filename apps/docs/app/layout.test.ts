import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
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

describe("metadata icons", () => {
  it("declares favicon and apple-touch-icon assets served from public/", async () => {
    const { metadata } = await import("./layout");
    const icons = [...metadata.icons.icon, ...metadata.icons.apple];

    expect(icons.length).toBeGreaterThan(0);
    expect(icons.some((entry) => entry.url === "/favicon.ico")).toBe(true);
    expect(icons.some((entry) => entry.url === "/icon0.svg")).toBe(true);
    expect(icons.some((entry) => entry.url === "/apple-icon.png")).toBe(true);

    for (const entry of icons) {
      const publicPath = fileURLToPath(
        new URL(`../public${entry.url}`, import.meta.url),
      );
      expect(existsSync(publicPath), `missing ${publicPath}`).toBe(true);
    }
  });
});
