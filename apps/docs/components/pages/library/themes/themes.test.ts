import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SCALE,
  DEFAULT_THEME_KEY,
  getLibraryTheme,
  LIBRARY_THEMES,
  parseThemeCss,
  themeCss,
  themeFrameCss,
} from "./themes";

const docs = process.cwd();
const read = (...segments: string[]) =>
  readFileSync(path.join(docs, ...segments), "utf8");

describe("Library themes", () => {
  it("lists the site's own theme first and gives each theme its own key", () => {
    expect(LIBRARY_THEMES[0].key).toBe(DEFAULT_THEME_KEY);
    const keys = LIBRARY_THEMES.map((theme) => theme.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps aui-elements equal to this site's stylesheet", () => {
    const site = parseThemeCss(
      read("styles", "globals.css").replaceAll("var(--tint)", "106"),
    );
    const { light, dark, scale } = LIBRARY_THEMES[0];
    expect(site).toMatchObject({
      light,
      dark,
      scale: { radius: scale.radius },
    });
    expect(scale).toEqual(DEFAULT_SCALE);
  });

  it("keeps assistant-ui equal to the stylesheet a new project gets", () => {
    const template = parseThemeCss(
      read("..", "..", "templates", "default", "app", "globals.css"),
    );
    const { light, dark, scale } = getLibraryTheme("assistant-ui")!;
    expect(template).toMatchObject({
      light,
      dark,
      scale: { radius: scale.radius },
    });
  });

  it("reads back the stylesheet it writes, every scale included", () => {
    const edited = {
      ...LIBRARY_THEMES[0],
      scale: {
        ...DEFAULT_SCALE,
        radius: "2px",
        "radius-2xl": "6px",
        pill: "8px",
        "icon-stroke": "1.5",
        spacing: "0.3rem",
        "font-sans": "Georgia, serif",
        "font-weight-medium": "700",
      },
    };
    for (const { light, dark, scale } of [...LIBRARY_THEMES, edited])
      expect(parseThemeCss(themeCss({ light, dark, scale }))).toEqual({
        light,
        dark,
        scale,
      });
  });

  it("writes nothing into a frame for a scale left where the site has it", () => {
    const css = themeFrameCss(LIBRARY_THEMES[0]);
    expect(css).not.toMatch(/--spacing|font-family|\.rounded-/);
  });

  it("redraws a frame's radius classes, spacing and type for a changed scale", () => {
    const css = themeFrameCss({
      ...LIBRARY_THEMES[0],
      scale: {
        ...DEFAULT_SCALE,
        pill: "8px",
        "radius-md": "2px",
        spacing: "0.3rem",
        "font-sans": "Georgia, serif",
        "text-sm": "1rem",
        "font-weight-medium": "700",
      },
    });
    expect(css).toContain("html .rounded-full{border-radius:8px}");
    expect(css).toContain("html .rounded-md{border-radius:2px}");
    expect(css).toContain("--spacing: 0.3rem;");
    expect(css).toContain("--text-sm: 1rem;");
    expect(css).toContain("--font-weight-medium: 700;");
    expect(css).toContain("html body{font-family:Georgia, serif}");
    expect(css).not.toContain("--radius-md");
  });

  it("refuses a stylesheet that leaves a colour out", () => {
    const css = themeCss(LIBRARY_THEMES[0]).replace(/ {2}--ring: [^;]+;\n/, "");
    expect(parseThemeCss(css)).toBeNull();
  });

  it("keeps a typed value from closing the frame's rule or its style tag", () => {
    const theme = LIBRARY_THEMES[0];
    const css = themeFrameCss({
      ...theme,
      light: { ...theme.light, primary: "red;}</style><b>{" },
    });
    expect(css).toContain("--primary: red/styleb;");
    expect(css.match(/[{}]/g)).toEqual(["{", "}", "{", "}"]);
  });
});
