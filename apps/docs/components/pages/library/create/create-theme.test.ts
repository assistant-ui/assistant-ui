import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import {
  ACCENT_COLORS,
  type CreateTheme,
  DEFAULT_THEME,
  MAX_ENCODED_THEME_LENGTH,
  THEME_PRESETS,
  baseColorPatch,
  contrastRatio,
  decodeTheme,
  encodeTheme,
  presetById,
  previewCss,
  shuffleTheme,
  themeCss,
  themeCssVars,
  themeFontUrl,
  themeIssue,
  themeMatchesPreset,
  themeRegistryItem,
  tintPatch,
} from "./create-theme";
import { LOCKABLE_KEYS } from "./create-types";

const SITE_LIGHT = {
  background: "oklch(0.992 0.002 106)",
  foreground: "oklch(0.145 0.006 106)",
  card: "oklch(0.992 0.002 106)",
  "card-foreground": "oklch(0.145 0.006 106)",
  popover: "oklch(0.992 0.002 106)",
  "popover-foreground": "oklch(0.145 0.006 106)",
  primary: "oklch(0.205 0.006 106)",
  "primary-foreground": "oklch(0.985 0.003 106)",
  secondary: "oklch(0.97 0.004 106)",
  "secondary-foreground": "oklch(0.205 0.006 106)",
  muted: "oklch(0.97 0.004 106)",
  "muted-foreground": "oklch(0.556 0.007 106)",
  accent: "oklch(0.97 0.004 106)",
  "accent-foreground": "oklch(0.205 0.006 106)",
  border: "oklch(0.145 0.006 106 / 10%)",
  input: "oklch(0.922 0.005 106)",
  ring: "oklch(0.708 0.006 106)",
  sidebar: "oklch(0.978 0.003 106)",
  "sidebar-foreground": "oklch(0.145 0.006 106)",
  "sidebar-primary": "oklch(0.205 0.006 106)",
  "sidebar-primary-foreground": "oklch(0.985 0.003 106)",
  "sidebar-accent": "oklch(0.97 0.004 106)",
  "sidebar-accent-foreground": "oklch(0.205 0.006 106)",
  "sidebar-border": "oklch(0.145 0.006 106 / 10%)",
  "sidebar-ring": "oklch(0.708 0.006 106)",
};

const SITE_DARK = {
  background: "oklch(0.17 0.003 106)",
  foreground: "oklch(0.985 0.002 106)",
  card: "oklch(0.215 0.003 106)",
  "card-foreground": "oklch(0.985 0.002 106)",
  popover: "oklch(0.215 0.003 106)",
  "popover-foreground": "oklch(0.985 0.002 106)",
  primary: "oklch(0.922 0.002 106)",
  "primary-foreground": "oklch(0.215 0.003 106)",
  secondary: "oklch(0.275 0.004 106)",
  "secondary-foreground": "oklch(0.985 0.002 106)",
  muted: "oklch(0.275 0.004 106)",
  "muted-foreground": "oklch(0.708 0.004 106)",
  accent: "oklch(0.275 0.004 106)",
  "accent-foreground": "oklch(0.985 0.002 106)",
  border: "oklch(0.985 0.002 106 / 10%)",
  input: "oklch(0.985 0.002 106 / 15%)",
  ring: "oklch(0.556 0.004 106)",
  sidebar: "oklch(0.215 0.003 106)",
  "sidebar-foreground": "oklch(0.985 0.002 106)",
  "sidebar-primary": "oklch(0.922 0.002 106)",
  "sidebar-primary-foreground": "oklch(0.215 0.003 106)",
  "sidebar-accent": "oklch(0.275 0.004 106)",
  "sidebar-accent-foreground": "oklch(0.985 0.002 106)",
  "sidebar-border": "oklch(0.985 0.002 106 / 10%)",
  "sidebar-ring": "oklch(0.556 0.004 106)",
};

const theme = (patch: Partial<CreateTheme>): CreateTheme => ({
  ...DEFAULT_THEME,
  ...patch,
});

const encodeRaw = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** Each rule's declarations, keyed by selector, as a CSS parser reads them. */
function parseRules(css: string) {
  const rules = new Map<string, Record<string, string>>();
  postcss.parse(css).walkRules((rule) => {
    const decls: Record<string, string> = {};
    rule.walkDecls((decl) => {
      decls[decl.prop] = decl.value;
    });
    rules.set(rule.selector, { ...rules.get(rule.selector), ...decls });
  });
  return rules;
}

describe("theme tokens", () => {
  it("reproduces the site's own tokens for the default theme", () => {
    expect(themeCssVars(DEFAULT_THEME)).toEqual({
      light: SITE_LIGHT,
      dark: SITE_DARK,
    });
  });

  it("matches the values written in the site's globals.css", () => {
    const css = readFileSync(
      resolve(__dirname, "../../../../styles/globals.css"),
      "utf8",
    );
    const rules = parseRules(css.replaceAll("var(--tint)", "106"));
    const site = (selector: string, name: string) =>
      rules.get(selector)?.[`--${name}`];
    for (const [name, value] of Object.entries(SITE_LIGHT)) {
      expect(site(":root", name), name).toBe(value);
    }
    for (const [name, value] of Object.entries(SITE_DARK)) {
      expect(site(".dark", name), name).toBe(value);
    }
  });

  it("puts the tint hue on every neutral", () => {
    const { light, dark } = themeCssVars(theme({ tint: 220 }));
    expect(light["background"]).toBe("oklch(0.992 0.002 220)");
    expect(dark["border"]).toBe("oklch(0.985 0.002 220 / 10%)");
  });

  it.each([
    ["none", "oklch(0.145 0 106)", "oklch(0.97 0 106)"],
    ["subtle", "oklch(0.145 0.006 106)", "oklch(0.97 0.004 106)"],
    ["medium", "oklch(0.145 0.018 106)", "oklch(0.97 0.012 106)"],
    ["strong", "oklch(0.145 0.036 106)", "oklch(0.97 0.024 106)"],
  ] as const)(
    "scales the neutrals' chroma for a %s tint",
    (tintAmount, foreground, muted) => {
      const { light } = themeCssVars(theme({ tintAmount }));
      expect(light["foreground"]).toBe(foreground);
      expect(light["muted"]).toBe(muted);
    },
  );

  it("sets primary, ring and a contrasting foreground for an accent color", () => {
    const { light, dark } = themeCssVars(
      theme({ accent: { kind: "color", id: "blue" } }),
    );
    expect(light["primary"]).toBe("oklch(54.6% 0.245 262.881)");
    expect(light["primary-foreground"]).toBe("oklch(97% 0.014 254.604)");
    expect(light["ring"]).toBe(light["primary"]);
    expect(light["sidebar-primary"]).toBe(light["primary"]);
    expect(dark["primary"]).toBe("oklch(62.3% 0.214 259.815)");
    expect(dark["ring"]).toBe(dark["primary"]);
    expect(dark["accent"]).toBe(SITE_DARK.accent);
  });

  it("gives a light accent a dark foreground", () => {
    const { dark } = themeCssVars(
      theme({ accent: { kind: "color", id: "yellow" } }),
    );
    expect(dark["primary"]).toBe("oklch(79.5% 0.184 86.047)");
    expect(dark["primary-foreground"]).toBe("oklch(28.6% 0.066 53.813)");
  });

  it("picks the more readable ink for a custom accent", () => {
    const { light, dark } = themeCssVars(
      theme({ accent: { kind: "custom", light: "#1d4ed8", dark: "#fde047" } }),
    );
    expect(light["primary"]).toBe("#1d4ed8");
    expect(
      contrastRatio("#1d4ed8", light["primary-foreground"]!),
    ).toBeGreaterThan(4.5);
    expect(dark["primary"]).toBe("#fde047");
    expect(
      contrastRatio("#fde047", dark["primary-foreground"]!),
    ).toBeGreaterThan(4.5);
    expect(light["primary-foreground"]).not.toBe(dark["primary-foreground"]);
  });

  it.each(ACCENT_COLORS.map((accent) => [accent.id] as const))(
    "keeps text on the %s accent at 4.5:1 or more",
    (id) => {
      const vars = themeCssVars(theme({ accent: { kind: "color", id } }));
      for (const mode of [vars.light, vars.dark]) {
        expect(
          contrastRatio(mode["primary"]!, mode["primary-foreground"]!),
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it("makes highlights use the primary color when bold", () => {
    const { light, dark } = themeCssVars(
      theme({ highlights: "bold", accent: { kind: "color", id: "rose" } }),
    );
    for (const vars of [light, dark]) {
      expect(vars["accent"]).toBe(vars["primary"]);
      expect(vars["accent-foreground"]).toBe(vars["primary-foreground"]);
      expect(vars["sidebar-accent"]).toBe(vars["primary"]);
    }
  });

  it("adds the radius and font only when they are set", () => {
    expect(themeCssVars(DEFAULT_THEME).light).not.toHaveProperty("radius");
    expect(themeCssVars(DEFAULT_THEME)).not.toHaveProperty("theme");

    const vars = themeCssVars(theme({ radius: "large", font: "geist" }));
    expect(vars.light["radius"]).toBe("0.875rem");
    expect(vars.dark).not.toHaveProperty("radius");
    expect(vars.theme?.["font-sans"]).toMatch(/^"Geist", .*sans-serif$/);
  });

  it("lifts a tint amount of none when a base color is picked", () => {
    const flat = theme({ tintAmount: "none" });
    expect(baseColorPatch(flat, "zinc")).toEqual({
      tint: 286,
      tintAmount: "subtle",
    });
    expect(baseColorPatch(DEFAULT_THEME, "neutral")).toEqual({
      tintAmount: "none",
    });
    expect(tintPatch(theme({ tintAmount: "strong" }), 12)).toEqual({
      tint: 12,
    });
  });
});

describe("theme CSS", () => {
  it("writes valid declarations for both modes", () => {
    const css = themeCss(
      theme({
        accent: { kind: "color", id: "emerald" },
        radius: "small",
        font: "lora",
        size: "large",
      }),
    );
    const rules = parseRules(css);
    expect([...rules.keys()]).toEqual([":root", ".dark", "html"]);
    expect(rules.get(":root")?.["--radius"]).toBe("0.3rem");
    expect(rules.get(":root")?.["--primary"]).toBe(
      "oklch(59.6% 0.145 163.225)",
    );
    expect(Object.keys(rules.get(".dark")!)).toHaveLength(25);
    expect(rules.get("html")).toEqual({ "font-size": "18px" });
    expect(css).toContain('@theme inline {\n  --font-sans: "Lora"');
    for (const line of css.split("\n")) {
      expect(line).toMatch(/^(\S.* \{| {2}(--)?[a-z0-9-]+: [^;{}]+;|\}|)$/);
    }
  });

  it("leaves the font and text size out of the default theme", () => {
    expect(themeCss(DEFAULT_THEME)).not.toMatch(/@theme|font-size|--radius/);
  });
});

describe("preview CSS", () => {
  it("overrides the site's tokens in both modes", () => {
    const rules = parseRules(previewCss(DEFAULT_THEME));
    expect(rules.get("html:root")?.["--background"]).toBe(
      SITE_LIGHT.background,
    );
    expect(rules.get("html.dark")?.["--background"]).toBe(SITE_DARK.background);
  });

  it("carries the radius bridge only when a radius is set", () => {
    expect(previewCss(DEFAULT_THEME)).not.toContain("rounded-");

    const rules = parseRules(previewCss(theme({ radius: "xl" })));
    expect(rules.get("html:root")?.["--radius"]).toBe("1.25rem");
    expect(rules.get("html:root")?.["--radius-sm"]).toBe(
      "max(0px, calc(var(--radius) - 4px))",
    );
    expect(rules.get("html:root")?.["--radius-surface"]).toBe("var(--radius)");
    expect(rules.get("html:root .rounded-xl")).toEqual({
      "border-radius": "var(--radius-xl)",
    });
    expect(rules.get("html:root .rounded-t-2xl")).toEqual({
      "border-top-left-radius": "var(--radius-2xl)",
      "border-top-right-radius": "var(--radius-2xl)",
    });
    expect(rules.get("html:root .rounded-ee-sm")).toEqual({
      "border-end-end-radius": "var(--radius-sm)",
    });
  });

  it("sets the font on body, where the site's font variable lives", () => {
    const withFont = theme({ font: "jetbrains-mono", size: "small" });
    const rules = parseRules(previewCss(withFont));
    expect(rules.get("html:root body")?.["--font-public-sans"]).toMatch(
      /^"JetBrains Mono", .*monospace$/,
    );
    expect(rules.get("html:root")?.["font-size"]).toBe("14px");
    expect(themeFontUrl(withFont)).toMatch(
      /^https:\/\/fonts\.googleapis\.com\/css2\?family=JetBrains\+Mono/,
    );
    expect(themeFontUrl(DEFAULT_THEME)).toBeNull();
    expect(previewCss(DEFAULT_THEME)).not.toContain("--font-public-sans");
  });
});

describe("registry item", () => {
  it("is a registry:theme item with the theme's variables", () => {
    const ocean = presetById("ocean")!.theme;
    expect(themeRegistryItem(ocean)).toEqual({
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      name: "assistant-ui-theme",
      type: "registry:theme",
      cssVars: themeCssVars(ocean),
    });
  });

  it("carries the text size as base CSS", () => {
    expect(themeRegistryItem(theme({ size: "small" })).css).toEqual({
      "@layer base": { html: { "font-size": "14px" } },
    });
  });
});

describe("theme codec", () => {
  const custom = theme({
    tint: 12,
    tintAmount: "strong",
    accent: { kind: "custom", light: "#123abc", dark: "#fedcba" },
    highlights: "bold",
    radius: "none",
    font: "manrope",
    size: "small",
  });

  it("round-trips a theme", () => {
    expect(decodeTheme(encodeTheme(custom))).toEqual(custom);
    expect(decodeTheme(encodeTheme(DEFAULT_THEME))).toEqual(DEFAULT_THEME);
  });

  it("encodes only what differs from the default", () => {
    const encoded = encodeTheme(theme({ radius: "large" }));
    expect(JSON.parse(Buffer.from(encoded, "base64url").toString())).toEqual({
      radius: "large",
    });
  });

  it.each<[string, unknown]>([
    ["an unknown key", { files: ["x"] }],
    ["a prototype key", JSON.parse('{"__proto__":{"radius":"none"}}')],
    ["an unknown accent key", { accent: { kind: "neutral", id: "red" } }],
    ["a bad enum", { radius: "huge" }],
    ["an unknown accent color", { accent: { kind: "color", id: "gold" } }],
    ["a fractional tint", { tint: 10.5 }],
    ["a tint out of range", { tint: 400 }],
    [
      "a declaration break in a custom color",
      { accent: { kind: "custom", light: "#fff; } body {", dark: "#000000" } },
    ],
    [
      "a quote in a custom color",
      { accent: { kind: "custom", light: '#00000"', dark: "#000000" } },
    ],
    [
      "a named custom color",
      { accent: { kind: "custom", light: "red", dark: "#000000" } },
    ],
    ["a non-object", ["radius"]],
  ])("rejects %s", (_, diff) => {
    expect(() => decodeTheme(encodeRaw(diff))).toThrow();
  });

  it("rejects input that is not base64url JSON or is too long", () => {
    expect(() => decodeTheme("{bad")).toThrow();
    expect(() =>
      decodeTheme(Buffer.from("{bad").toString("base64url")),
    ).toThrow();
    expect(() =>
      decodeTheme(
        encodeRaw({
          radius: "none",
          pad: "a".repeat(MAX_ENCODED_THEME_LENGTH),
        }),
      ),
    ).toThrow("too long");
  });

  it("reports why a theme cannot be shared", () => {
    expect(themeIssue(custom)).toBeUndefined();
    expect(
      themeIssue(
        theme({ accent: { kind: "custom", light: "blue", dark: "#000000" } }),
      ),
    ).toMatch(/hex/);
  });
});

describe("presets", () => {
  it.each(THEME_PRESETS.map((preset) => [preset.id, preset] as const))(
    "%s matches itself",
    (_, preset) => {
      expect(themeMatchesPreset(preset.theme)).toBe(preset);
      expect(presetById(preset.id)).toBe(preset);
    },
  );

  it("ignores the hue when the tint amount is none", () => {
    const neutral = presetById("neutral")!;
    expect(themeMatchesPreset({ ...neutral.theme, tint: 220 })).toBe(neutral);
  });

  it("matches no preset for a changed theme", () => {
    expect(themeMatchesPreset(theme({ size: "large" }))).toBeUndefined();
    expect(presetById("missing")).toBeUndefined();
  });
});

describe("shuffle", () => {
  const sequence = (...values: number[]) => {
    let index = 0;
    return () => values[index++ % values.length]!;
  };

  it("gives the same theme for the same random source", () => {
    expect(
      shuffleTheme(DEFAULT_THEME, new Set(), sequence(0.1, 0.7, 0.4)),
    ).toEqual(shuffleTheme(DEFAULT_THEME, new Set(), sequence(0.1, 0.7, 0.4)));
  });

  it("changes every unlocked setting the random source points at", () => {
    expect(shuffleTheme(DEFAULT_THEME, new Set(), () => 0.999)).toEqual({
      tint: 220,
      tintAmount: "strong",
      accent: { kind: "color", id: "rose" },
      highlights: "bold",
      radius: "xl",
      font: "jetbrains-mono",
      size: "large",
    });
  });

  it("keeps locked settings", () => {
    const start = theme({
      tint: 33,
      accent: { kind: "custom", light: "#123456", dark: "#abcdef" },
      font: "lora",
    });
    const next = shuffleTheme(
      start,
      new Set(["baseColor", "accent", "font"]),
      () => 0.999,
    );
    expect(next.tint).toBe(33);
    expect(next.accent).toEqual(start.accent);
    expect(next.font).toBe("lora");
    expect(next.radius).toBe("xl");
  });

  it("keeps a locked base color through the tint amount", () => {
    const locked = new Set(["baseColor"] as const);
    expect(
      shuffleTheme(theme({ tintAmount: "none" }), locked, () => 0.01)
        .tintAmount,
    ).toBe("none");
    expect(shuffleTheme(DEFAULT_THEME, locked, () => 0.01).tintAmount).toBe(
      "subtle",
    );
  });

  it("changes nothing when every setting is locked", () => {
    expect(
      shuffleTheme(DEFAULT_THEME, new Set(LOCKABLE_KEYS), () => 0.5),
    ).toEqual(DEFAULT_THEME);
  });
});
