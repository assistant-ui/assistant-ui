import colors from "tailwindcss/colors";
import { z } from "zod";
import type { LockableKey } from "./create-types";

export const TINT_AMOUNTS = [
  { id: "none", name: "None", multiplier: 0 },
  { id: "subtle", name: "Subtle", multiplier: 1 },
  { id: "medium", name: "Medium", multiplier: 3 },
  { id: "strong", name: "Strong", multiplier: 6 },
] as const;
export type TintAmount = (typeof TINT_AMOUNTS)[number]["id"];

const ACCENT_IDS = [
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "rose",
] as const;
export type AccentId = (typeof ACCENT_IDS)[number];

export const HIGHLIGHTS = [
  { id: "subtle", name: "Subtle" },
  { id: "bold", name: "Bold" },
] as const;
export type Highlights = (typeof HIGHLIGHTS)[number]["id"];

export const RADII = [
  { id: "default", name: "Default", value: null },
  { id: "none", name: "None", value: "0rem" },
  { id: "small", name: "Small", value: "0.3rem" },
  { id: "medium", name: "Medium", value: "0.625rem" },
  { id: "large", name: "Large", value: "0.875rem" },
  { id: "xl", name: "Extra large", value: "1.25rem" },
] as const;
export type ThemeRadius = (typeof RADII)[number]["id"];

export const THEME_FONTS = [
  {
    id: "inter",
    name: "Inter",
    stack: '"Inter", ui-sans-serif, system-ui, sans-serif',
    url: "https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap",
  },
  {
    id: "geist",
    name: "Geist",
    stack: '"Geist", ui-sans-serif, system-ui, sans-serif',
    url: "https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap",
  },
  {
    id: "public-sans",
    name: "Public Sans",
    stack: '"Public Sans", ui-sans-serif, system-ui, sans-serif',
    url: "https://fonts.googleapis.com/css2?family=Public+Sans:wght@100..900&display=swap",
  },
  {
    id: "dm-sans",
    name: "DM Sans",
    stack: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
    url: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@100..1000&display=swap",
  },
  {
    id: "manrope",
    name: "Manrope",
    stack: '"Manrope", ui-sans-serif, system-ui, sans-serif',
    url: "https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap",
  },
  {
    id: "lora",
    name: "Lora",
    stack: '"Lora", ui-serif, Georgia, serif',
    url: "https://fonts.googleapis.com/css2?family=Lora:wght@400..700&display=swap",
  },
  {
    id: "jetbrains-mono",
    name: "JetBrains Mono",
    stack: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    url: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@100..800&display=swap",
  },
] as const;
export type FontId = (typeof THEME_FONTS)[number]["id"];
export type ThemeFont = (typeof THEME_FONTS)[number];

export const TEXT_SIZES = [
  { id: "default", name: "Default", value: null },
  { id: "small", name: "Small", value: "14px" },
  { id: "large", name: "Large", value: "18px" },
] as const;
export type TextSize = (typeof TEXT_SIZES)[number]["id"];

export type ThemeAccent =
  | { kind: "neutral" }
  | { kind: "color"; id: AccentId }
  | { kind: "custom"; light: string; dark: string };

export type CreateTheme = {
  /** Hue of the neutrals, 0 to 360. */
  tint: number;
  tintAmount: TintAmount;
  accent: ThemeAccent;
  highlights: Highlights;
  radius: ThemeRadius;
  font: "default" | FontId;
  size: TextSize;
};

const DEFAULT_TINT = 106;

export const DEFAULT_THEME: CreateTheme = {
  tint: DEFAULT_TINT,
  tintAmount: "subtle",
  accent: { kind: "neutral" },
  highlights: "subtle",
  radius: "default",
  font: "default",
  size: "default",
};

export const BASE_COLORS = [
  { id: "neutral", name: "Neutral", tint: null },
  { id: "olive", name: "Olive", tint: 106 },
  { id: "stone", name: "Stone", tint: 60 },
  { id: "taupe", name: "Taupe", tint: 40 },
  { id: "zinc", name: "Zinc", tint: 286 },
  { id: "mauve", name: "Mauve", tint: 320 },
  { id: "mist", name: "Mist", tint: 220 },
] as const;
export type BaseColorId = (typeof BASE_COLORS)[number]["id"];

export type ThemePreset = { id: string; name: string; theme: CreateTheme };

export const THEME_PRESETS: readonly ThemePreset[] = [
  { id: "assistant-ui", name: "assistant-ui", theme: DEFAULT_THEME },
  {
    id: "neutral",
    name: "Neutral",
    theme: { ...DEFAULT_THEME, tintAmount: "none", radius: "medium" },
  },
  {
    id: "rounded",
    name: "Rounded",
    theme: { ...DEFAULT_THEME, tint: 286, radius: "xl", font: "geist" },
  },
  {
    id: "mono",
    name: "Mono",
    theme: {
      ...DEFAULT_THEME,
      tintAmount: "none",
      radius: "none",
      font: "jetbrains-mono",
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    theme: {
      ...DEFAULT_THEME,
      tint: 220,
      tintAmount: "medium",
      accent: { kind: "color", id: "blue" },
    },
  },
  {
    id: "warm",
    name: "Warm",
    theme: {
      ...DEFAULT_THEME,
      tint: 60,
      tintAmount: "medium",
      accent: { kind: "color", id: "orange" },
    },
  },
];

export const themesEqual = (a: CreateTheme, b: CreateTheme) =>
  JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));

const normalize = (theme: CreateTheme): CreateTheme => ({
  tint: theme.tintAmount === "none" ? DEFAULT_TINT : theme.tint,
  tintAmount: theme.tintAmount,
  accent:
    theme.accent.kind === "custom"
      ? {
          kind: "custom",
          light: theme.accent.light.toLowerCase(),
          dark: theme.accent.dark.toLowerCase(),
        }
      : theme.accent.kind === "color"
        ? { kind: "color", id: theme.accent.id }
        : { kind: "neutral" },
  highlights: theme.highlights,
  radius: theme.radius,
  font: theme.font,
  size: theme.size,
});

export const isDefaultTheme = (theme: CreateTheme) =>
  themesEqual(theme, DEFAULT_THEME);

export const presetById = (id: string): ThemePreset | undefined =>
  THEME_PRESETS.find((preset) => preset.id === id);

export const themeMatchesPreset = (
  theme: CreateTheme,
): ThemePreset | undefined =>
  THEME_PRESETS.find((preset) => themesEqual(preset.theme, theme));

export function baseColorOf(theme: CreateTheme): BaseColorId | null {
  if (theme.tintAmount === "none") return "neutral";
  return BASE_COLORS.find((color) => color.tint === theme.tint)?.id ?? null;
}

export function baseColorPatch(
  theme: CreateTheme,
  id: BaseColorId,
): Partial<CreateTheme> {
  const color = BASE_COLORS.find((entry) => entry.id === id);
  if (!color) return {};
  if (color.tint === null) return { tintAmount: "none" };
  return tintPatch(theme, color.tint);
}

/** Sets the hue, lifting a tint amount of none so the change shows. */
export function tintPatch(
  theme: CreateTheme,
  tint: number,
): Partial<CreateTheme> {
  const hue = Math.min(360, Math.max(0, Math.round(tint)));
  return theme.tintAmount === "none"
    ? { tint: hue, tintAmount: "subtle" }
    : { tint: hue };
}

type Mode = "light" | "dark";
type Tone = readonly [lightness: number, chroma: number, alpha?: number];

const NEUTRALS = {
  background: { light: [0.992, 0.002], dark: [0.17, 0.003] },
  foreground: { light: [0.145, 0.006], dark: [0.985, 0.002] },
  card: { light: [0.992, 0.002], dark: [0.215, 0.003] },
  "card-foreground": { light: [0.145, 0.006], dark: [0.985, 0.002] },
  popover: { light: [0.992, 0.002], dark: [0.215, 0.003] },
  "popover-foreground": { light: [0.145, 0.006], dark: [0.985, 0.002] },
  primary: { light: [0.205, 0.006], dark: [0.922, 0.002] },
  "primary-foreground": { light: [0.985, 0.003], dark: [0.215, 0.003] },
  secondary: { light: [0.97, 0.004], dark: [0.275, 0.004] },
  "secondary-foreground": { light: [0.205, 0.006], dark: [0.985, 0.002] },
  muted: { light: [0.97, 0.004], dark: [0.275, 0.004] },
  "muted-foreground": { light: [0.556, 0.007], dark: [0.708, 0.004] },
  accent: { light: [0.97, 0.004], dark: [0.275, 0.004] },
  "accent-foreground": { light: [0.205, 0.006], dark: [0.985, 0.002] },
  border: { light: [0.145, 0.006, 10], dark: [0.985, 0.002, 10] },
  input: { light: [0.922, 0.005], dark: [0.985, 0.002, 15] },
  ring: { light: [0.708, 0.006], dark: [0.556, 0.004] },
  sidebar: { light: [0.978, 0.003], dark: [0.215, 0.003] },
  "sidebar-foreground": { light: [0.145, 0.006], dark: [0.985, 0.002] },
  "sidebar-primary": { light: [0.205, 0.006], dark: [0.922, 0.002] },
  "sidebar-primary-foreground": {
    light: [0.985, 0.003],
    dark: [0.215, 0.003],
  },
  "sidebar-accent": { light: [0.97, 0.004], dark: [0.275, 0.004] },
  "sidebar-accent-foreground": {
    light: [0.205, 0.006],
    dark: [0.985, 0.002],
  },
  "sidebar-border": { light: [0.145, 0.006, 10], dark: [0.985, 0.002, 10] },
  "sidebar-ring": { light: [0.708, 0.006], dark: [0.556, 0.004] },
} satisfies Record<string, Record<Mode, Tone>>;

type ThemeToken = keyof typeof NEUTRALS;
const THEME_TOKENS = Object.keys(NEUTRALS) as ThemeToken[];

const num = (value: number) => String(Number(value.toFixed(4)));

function neutral(tone: Tone, hue: number, multiplier: number) {
  const [lightness, chroma, alpha] = tone;
  const color = `${num(lightness)} ${num(chroma * multiplier)} ${hue}`;
  return alpha === undefined
    ? `oklch(${color})`
    : `oklch(${color} / ${alpha}%)`;
}

const OKLCH = /^oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)$/;

function linearFromOklch(value: string): [number, number, number] | null {
  const match = OKLCH.exec(value);
  if (!match) return null;
  const lightness = Number(match[1]) / 100;
  const chroma = Number(match[2]);
  const hue = (Number(match[3]) * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function linearFromHex(value: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (!match) return null;
  const channel = (hex: string) => {
    const c = parseInt(hex, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(match[1]!), channel(match[2]!), channel(match[3]!)];
}

function relativeLuminance(value: string): number {
  const rgb = linearFromOklch(value) ?? linearFromHex(value);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => Math.min(1, Math.max(0, c))) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [high, low] = [relativeLuminance(a), relativeLuminance(b)].sort(
    (x, y) => y - x,
  ) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const moreContrast = (base: string, options: readonly string[]) =>
  options.reduce((best, option) =>
    contrastRatio(base, option) > contrastRatio(base, best) ? option : best,
  );

const LIGHT_INK = "oklch(98.5% 0 0)";
const DARK_INK = "oklch(14.5% 0 0)";

type Palette = Record<"50" | "500" | "600" | "950", string>;
const palette = (id: AccentId): Palette => colors[id];

export const ACCENT_COLORS: readonly {
  id: AccentId;
  name: string;
  light: string;
  dark: string;
}[] = ACCENT_IDS.map((id) => ({
  id,
  name: id[0]!.toUpperCase() + id.slice(1),
  light: palette(id)[600],
  dark: palette(id)[500],
}));

function accentPair(
  accent: ThemeAccent,
  mode: Mode,
): { primary: string; foreground: string } | null {
  if (accent.kind === "neutral") return null;
  if (accent.kind === "custom") {
    const primary = accent[mode];
    return {
      primary,
      foreground: moreContrast(primary, [LIGHT_INK, DARK_INK]),
    };
  }
  const shades = palette(accent.id);
  const primary = mode === "light" ? shades[600] : shades[500];
  const tinted = moreContrast(primary, [shades[50], shades[950]]);
  return {
    primary,
    foreground:
      contrastRatio(primary, tinted) >= 4.5
        ? tinted
        : moreContrast(primary, ["#ffffff", "#000000"]),
  };
}

function tokens(theme: CreateTheme, mode: Mode): Record<string, string> {
  const multiplier =
    TINT_AMOUNTS.find((entry) => entry.id === theme.tintAmount)?.multiplier ??
    1;
  const vars: Record<string, string> = {};
  for (const token of THEME_TOKENS) {
    vars[token] = neutral(NEUTRALS[token][mode], theme.tint, multiplier);
  }

  const pair = accentPair(theme.accent, mode);
  if (pair) {
    vars["primary"] = pair.primary;
    vars["primary-foreground"] = pair.foreground;
    vars["ring"] = pair.primary;
    vars["sidebar-primary"] = pair.primary;
    vars["sidebar-primary-foreground"] = pair.foreground;
    vars["sidebar-ring"] = pair.primary;
  }

  if (theme.highlights === "bold") {
    vars["accent"] = vars["primary"]!;
    vars["accent-foreground"] = vars["primary-foreground"]!;
    vars["sidebar-accent"] = vars["primary"]!;
    vars["sidebar-accent-foreground"] = vars["primary-foreground"]!;
  }
  return vars;
}

export const radiusValue = (radius: ThemeRadius): string | null =>
  RADII.find((entry) => entry.id === radius)?.value ?? null;

export const themeFont = (theme: CreateTheme): ThemeFont | null =>
  THEME_FONTS.find((font) => font.id === theme.font) ?? null;

const textSizeValue = (size: TextSize): string | null =>
  TEXT_SIZES.find((entry) => entry.id === size)?.value ?? null;

/** The Google Fonts stylesheet the preview loads, or null for the default font. */
export const themeFontUrl = (theme: CreateTheme): string | null =>
  themeFont(theme)?.url ?? null;

export type ThemeCssVars = {
  light: Record<string, string>;
  dark: Record<string, string>;
  theme?: Record<string, string>;
};

/** The theme's CSS variables, keyed without the leading dashes, as a registry item carries them. */
export function themeCssVars(theme: CreateTheme): ThemeCssVars {
  const radius = radiusValue(theme.radius);
  const light = {
    ...(radius === null ? {} : { radius }),
    ...tokens(theme, "light"),
  };
  const font = themeFont(theme);
  return {
    light,
    dark: tokens(theme, "dark"),
    ...(font ? { theme: { "font-sans": font.stack } } : {}),
  };
}

function block(selector: string, declarations: Record<string, string>) {
  const lines = Object.entries(declarations).map(
    ([name, value]) => `  ${name}: ${value};`,
  );
  return `${selector} {\n${lines.join("\n")}\n}`;
}

const dashed = (vars: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(vars).map(([name, value]) => [`--${name}`, value]),
  );

export function themeCss(theme: CreateTheme): string {
  const vars = themeCssVars(theme);
  const size = textSizeValue(theme.size);
  return [
    block(":root", dashed(vars.light)),
    block(".dark", dashed(vars.dark)),
    vars.theme ? block("@theme inline", dashed(vars.theme)) : null,
    size ? block("html", { "font-size": size }) : null,
  ]
    .filter((part): part is string => part !== null)
    .join("\n\n");
}

const RADIUS_STEPS = {
  sm: "var(--radius-sm)",
  md: "var(--radius-md)",
  lg: "var(--radius-lg)",
  xl: "var(--radius-xl)",
  "2xl": "var(--radius-2xl)",
} as const;

const RADIUS_SIDES: Record<string, readonly string[]> = {
  "": ["border-radius"],
  t: ["border-top-left-radius", "border-top-right-radius"],
  b: ["border-bottom-left-radius", "border-bottom-right-radius"],
  l: ["border-top-left-radius", "border-bottom-left-radius"],
  r: ["border-top-right-radius", "border-bottom-right-radius"],
  s: ["border-start-start-radius", "border-end-start-radius"],
  e: ["border-start-end-radius", "border-end-end-radius"],
  tl: ["border-top-left-radius"],
  tr: ["border-top-right-radius"],
  bl: ["border-bottom-left-radius"],
  br: ["border-bottom-right-radius"],
  ss: ["border-start-start-radius"],
  se: ["border-start-end-radius"],
  es: ["border-end-start-radius"],
  ee: ["border-end-end-radius"],
};

/**
 * Preview only: makes this site's radius utilities, which compile to fixed
 * values, follow `--radius` the way a project made from a template does.
 */
function radiusBridgeCss(radius: ThemeRadius): string {
  const value = radiusValue(radius);
  if (value === null) return "";
  const rules = [
    block("html:root", {
      "--radius": value,
      "--radius-sm": "max(0px, calc(var(--radius) - 4px))",
      "--radius-md": "max(0px, calc(var(--radius) - 2px))",
      "--radius-lg": "var(--radius)",
      "--radius-xl": "calc(var(--radius) + 4px)",
      "--radius-2xl": "calc(var(--radius) + 8px)",
      "--radius-surface": "var(--radius)",
    }),
  ];
  for (const [side, properties] of Object.entries(RADIUS_SIDES)) {
    for (const [step, size] of Object.entries(RADIUS_STEPS)) {
      const name = side ? `rounded-${side}-${step}` : `rounded-${step}`;
      rules.push(
        block(
          `html:root .${name}`,
          Object.fromEntries(properties.map((property) => [property, size])),
        ),
      );
    }
  }
  return rules.join("\n");
}

export function previewCss(theme: CreateTheme): string {
  const vars = themeCssVars(theme);
  const font = themeFont(theme);
  const size = textSizeValue(theme.size);
  return [
    block("html:root", dashed(vars.light)),
    block("html.dark", dashed(vars.dark)),
    font ? block("html:root body", { "--font-public-sans": font.stack }) : null,
    size ? block("html:root", { "font-size": size }) : null,
    radiusBridgeCss(theme.radius) || null,
  ]
    .filter((part): part is string => part !== null)
    .join("\n\n");
}

const THEME_REGISTRY_ITEM_NAME = "assistant-ui-theme";

type ThemeRegistryItem = {
  $schema: "https://ui.shadcn.com/schema/registry-item.json";
  name: string;
  type: "registry:theme";
  cssVars: ThemeCssVars;
  css?: Record<string, Record<string, Record<string, string>>>;
};

/** A shadcn registry:theme item; `shadcn add` writes its variables and its CSS into the project's global CSS. */
export function themeRegistryItem(theme: CreateTheme): ThemeRegistryItem {
  const size = textSizeValue(theme.size);
  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: THEME_REGISTRY_ITEM_NAME,
    type: "registry:theme",
    cssVars: themeCssVars(theme),
    ...(size
      ? { css: { "@layer base": { html: { "font-size": size } } } }
      : {}),
  };
}

export function themeSummary(theme: CreateTheme): string {
  const preset = themeMatchesPreset(theme);
  const accent =
    theme.accent.kind === "neutral"
      ? "neutral accent"
      : theme.accent.kind === "custom"
        ? "custom accent"
        : `${theme.accent.id} accent`;
  const radius = RADII.find((entry) => entry.id === theme.radius)!;
  const font = themeFont(theme);
  return [
    preset ? preset.name : "Custom",
    accent,
    theme.radius === "default"
      ? "default radius"
      : `${radius.name.toLowerCase()} radius`,
    font ? font.name : "default font",
  ].join(", ");
}

/** Longest encoded theme accepted from a URL; every valid theme encodes far shorter. */
export const MAX_ENCODED_THEME_LENGTH = 1024;

const HEX = /^#[0-9a-fA-F]{6}$/;
const ids = <T extends readonly { id: string }[]>(list: T) =>
  list.map((entry) => entry.id) as [T[number]["id"], ...T[number]["id"][]];

const themeSchema = z.strictObject({
  tint: z.number().int().min(0).max(360),
  tintAmount: z.enum(ids(TINT_AMOUNTS)),
  accent: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("neutral") }),
    z.strictObject({ kind: z.literal("color"), id: z.enum(ACCENT_IDS) }),
    z.strictObject({
      kind: z.literal("custom"),
      light: z.string().regex(HEX),
      dark: z.string().regex(HEX),
    }),
  ]),
  highlights: z.enum(ids(HIGHLIGHTS)),
  radius: z.enum(ids(RADII)),
  font: z.enum(["default", ...ids(THEME_FONTS)]),
  size: z.enum(ids(TEXT_SIZES)),
}) satisfies z.ZodType<CreateTheme>;

const themeDiffSchema = themeSchema.partial();

function themeDiff(theme: CreateTheme): Partial<CreateTheme> {
  const current = normalize(theme);
  const defaults = normalize(DEFAULT_THEME);
  return Object.fromEntries(
    (Object.keys(current) as (keyof CreateTheme)[])
      .filter(
        (key) => JSON.stringify(current[key]) !== JSON.stringify(defaults[key]),
      )
      .map((key) => [key, current[key]]),
  );
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(encoded: string): string {
  if (!/^[A-Za-z0-9_-]*$/.test(encoded)) throw new Error("Not base64url");
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder("utf-8", { fatal: true }).decode(
    Uint8Array.from(binary, (char) => char.charCodeAt(0)),
  );
}

export const encodeTheme = (theme: CreateTheme): string =>
  toBase64Url(JSON.stringify(themeDiff(theme)));

/** Throws unless the encoded diff matches the theme schema exactly. */
export function decodeTheme(encoded: string): CreateTheme {
  if (encoded.length > MAX_ENCODED_THEME_LENGTH) {
    throw new Error("Theme is too long");
  }
  const diff = themeDiffSchema.parse(JSON.parse(fromBase64Url(encoded)));
  return { ...DEFAULT_THEME, ...diff } as CreateTheme;
}

/** Why the theme cannot be put in a link or command, or undefined when it can. */
export function themeIssue(theme: CreateTheme): string | undefined {
  const result = themeSchema.safeParse(theme);
  if (!result.success) {
    const issue = result.error.issues[0];
    if (issue?.path[0] === "accent") {
      return "Use a six-digit hex color, such as #2563eb, for a custom accent.";
    }
    return issue
      ? `${issue.path.join(".") || "theme"}: ${issue.message}`
      : "This theme is not valid.";
  }
  if (encodeTheme(theme).length > MAX_ENCODED_THEME_LENGTH) {
    return "This theme is too long for a link.";
  }
  return undefined;
}

const pick = <T>(options: readonly T[], random: () => number): T =>
  options[
    Math.min(
      options.length - 1,
      Math.max(0, Math.floor(random() * options.length)),
    )
  ]!;

const SHUFFLE_TINTS = BASE_COLORS.flatMap((color) =>
  color.tint === null ? [] : [color.tint],
);
const TINTED_AMOUNTS = ids(TINT_AMOUNTS).filter((id) => id !== "none");
const SHUFFLE_ACCENTS: readonly ThemeAccent[] = [
  { kind: "neutral" },
  ...ACCENT_IDS.map((id): ThemeAccent => ({ kind: "color", id })),
];

/** A new theme with every unlocked setting picked by `random`, a source of numbers in [0, 1). */
export function shuffleTheme(
  theme: CreateTheme,
  locked: ReadonlySet<LockableKey>,
  random: () => number,
): CreateTheme {
  const next = { ...theme };
  if (!locked.has("baseColor")) next.tint = pick(SHUFFLE_TINTS, random);
  if (!locked.has("tintAmount")) {
    next.tintAmount = !locked.has("baseColor")
      ? pick(ids(TINT_AMOUNTS), random)
      : theme.tintAmount === "none"
        ? "none"
        : pick(TINTED_AMOUNTS, random);
  }
  if (!locked.has("accent")) next.accent = pick(SHUFFLE_ACCENTS, random);
  if (!locked.has("highlights")) {
    next.highlights = pick(ids(HIGHLIGHTS), random);
  }
  if (!locked.has("radius")) next.radius = pick(ids(RADII), random);
  if (!locked.has("font")) {
    next.font = pick(["default", ...ids(THEME_FONTS)] as const, random);
  }
  if (!locked.has("size")) next.size = pick(ids(TEXT_SIZES), random);
  return next;
}
