import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  type CreateTheme,
  DEFAULT_THEME,
  MAX_ENCODED_THEME_LENGTH,
  encodeTheme,
  presetById,
  themeCssVars,
} from "@/components/pages/library/create/create-theme";
import { GET } from "./route";

const ROUTE = "https://www.assistant-ui.com/library/create/theme";

function request(diff: unknown) {
  const encoded = Buffer.from(JSON.stringify(diff)).toString("base64url");
  return new NextRequest(`${ROUTE}?c=${encoded}`);
}

/** The parts of a registry:theme item `shadcn add` reads. */
function expectThemeItem(item: Record<string, unknown>, theme: CreateTheme) {
  expect(item["$schema"]).toBe(
    "https://ui.shadcn.com/schema/registry-item.json",
  );
  expect(item["type"]).toBe("registry:theme");
  expect(item["name"]).toMatch(/^[a-z0-9-]+$/);
  expect(item["cssVars"]).toEqual(themeCssVars(theme));
  const { light, dark } = item["cssVars"] as Record<
    string,
    Record<string, string>
  >;
  for (const [key, value] of Object.entries({ ...light, ...dark })) {
    expect(key).toMatch(/^[a-z0-9-]+$/);
    expect(value).toMatch(/^[^;{}"'\n]+$/);
  }
}

describe("GET /library/create/theme", () => {
  it("serves the default theme without a query", async () => {
    const response = GET(new NextRequest(ROUTE));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=3600, s-maxage=3600",
    );
    expectThemeItem(await response.json(), DEFAULT_THEME);
  });

  it("serves a preset by its id", async () => {
    const response = GET(new NextRequest(`${ROUTE}?preset=ocean`));

    expect(response.status).toBe(200);
    expectThemeItem(await response.json(), presetById("ocean")!.theme);
  });

  it("serves an encoded theme, with its text size as CSS", async () => {
    const theme: CreateTheme = {
      ...DEFAULT_THEME,
      tint: 300,
      accent: { kind: "custom", light: "#0a7d5a", dark: "#5eead4" },
      radius: "large",
      font: "inter",
      size: "large",
    };
    const response = GET(new NextRequest(`${ROUTE}?c=${encodeTheme(theme)}`));

    expect(response.status).toBe(200);
    const item = await response.json();
    expectThemeItem(item, theme);
    expect(item.cssVars.light.radius).toBe("0.875rem");
    expect(item.cssVars.theme["font-sans"]).toContain("Inter");
    expect(item.css).toEqual({
      "@layer base": { html: { "font-size": "18px" } },
    });
  });

  it("answers 404 for an unknown preset", async () => {
    const response = GET(new NextRequest(`${ROUTE}?preset=missing`));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: 'Preset "missing" not found',
    });
  });

  it.each<[string, unknown]>([
    [
      "a declaration break in a custom color",
      {
        accent: {
          kind: "custom",
          light: "#000000; } body { display: none",
          dark: "#000000",
        },
      },
    ],
    [
      "a quote in a custom color",
      { accent: { kind: "custom", light: '#fff"', dark: "#000000" } },
    ],
    [
      "a newline in a custom color",
      { accent: { kind: "custom", light: "#ffffff\n", dark: "#000000" } },
    ],
    ["an unknown top-level key", { css: { body: { display: "none" } } }],
    ["an unknown accent key", { accent: { kind: "color", id: "red", x: 1 } }],
    ["a prototype key", JSON.parse('{"__proto__":{"radius":"none"}}')],
    ["an out-of-range enum", { size: "20px" }],
    ["a font that is not offered", { font: "Comic Sans MS" }],
    ["a tint that is not a number", { tint: "106; color: red" }],
  ])("rejects %s before building the item", async (_, diff) => {
    const response = GET(request(diff));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid theme encoding" });
  });

  it("rejects an oversized encoded theme", () => {
    const response = GET(
      new NextRequest(`${ROUTE}?c=${"a".repeat(MAX_ENCODED_THEME_LENGTH + 1)}`),
    );
    expect(response.status).toBe(400);
  });

  it("rejects an encoding that is not JSON", () => {
    const response = GET(
      new NextRequest(
        `${ROUTE}?c=${Buffer.from("{bad").toString("base64url")}`,
      ),
    );
    expect(response.status).toBe(400);
  });
});
