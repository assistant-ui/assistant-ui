/** The colour tokens a theme sets, in the order a theme file lists them. */
export const THEME_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
] as const;

export type ThemeToken = (typeof THEME_TOKENS)[number];
export type ThemeColors = Record<ThemeToken, string>;
export type ThemeMode = "light" | "dark";

/**
 * What a theme sets besides colour, in the order the editor lists them.
 * `theme` names the Tailwind theme variable a project sets for it. `rounded`
 * names the radius class a preview frame redraws, since this site's build
 * writes those radii into the classes.
 */
export const THEME_SCALES = [
  { key: "radius", label: "Radius", group: "Shape", value: "0.5rem" },
  {
    key: "radius-sm",
    label: "Small radius",
    group: "Shape",
    value: "0.375rem",
    theme: "--radius-sm",
    rounded: "sm",
  },
  {
    key: "radius-md",
    label: "Medium radius",
    group: "Shape",
    value: "0.5rem",
    theme: "--radius-md",
    rounded: "md",
  },
  {
    key: "radius-xl",
    label: "Large radius",
    group: "Shape",
    value: "0.75rem",
    theme: "--radius-xl",
    rounded: "xl",
  },
  {
    key: "radius-2xl",
    label: "Card radius",
    group: "Shape",
    value: "1rem",
    theme: "--radius-2xl",
    rounded: "2xl",
  },
  {
    key: "pill",
    label: "Pill radius",
    group: "Shape",
    value: "9999px",
    rounded: "full",
  },
  {
    key: "spacing",
    label: "Spacing unit",
    group: "Spacing",
    value: "0.25rem",
    theme: "--spacing",
  },
  {
    key: "font-sans",
    label: "Font",
    group: "Type",
    value: '"Public Sans", sans-serif',
    theme: "--font-sans",
  },
  {
    key: "text-xs",
    label: "Small text",
    group: "Type",
    value: "0.75rem",
    theme: "--text-xs",
  },
  {
    key: "text-sm",
    label: "Body text",
    group: "Type",
    value: "0.875rem",
    theme: "--text-sm",
  },
  {
    key: "text-base",
    label: "Large text",
    group: "Type",
    value: "1rem",
    theme: "--text-base",
  },
  {
    key: "font-weight-normal",
    label: "Regular weight",
    group: "Type",
    value: "400",
    theme: "--font-weight-normal",
  },
  {
    key: "font-weight-medium",
    label: "Medium weight",
    group: "Type",
    value: "500",
    theme: "--font-weight-medium",
  },
  {
    key: "font-weight-semibold",
    label: "Bold weight",
    group: "Type",
    value: "600",
    theme: "--font-weight-semibold",
  },
  { key: "icon-stroke", label: "Line weight", group: "Icons", value: "2" },
] as const satisfies readonly {
  key: string;
  label: string;
  group: "Shape" | "Spacing" | "Type" | "Icons";
  /** The value this site has, which a theme changes nothing by keeping. */
  value: string;
  theme?: string;
  rounded?: string;
}[];

export type ThemeScaleKey = (typeof THEME_SCALES)[number]["key"];
export type ThemeScale = Record<ThemeScaleKey, string>;

export const DEFAULT_SCALE = Object.fromEntries(
  THEME_SCALES.map((entry) => [entry.key, entry.value]),
) as ThemeScale;

/** Everything a theme decides: each colour in light and in dark, then shape, spacing and type. */
export type ThemeValues = {
  light: ThemeColors;
  dark: ThemeColors;
  scale: ThemeScale;
};

export type LibraryTheme = ThemeValues & {
  key: string;
  name: string;
  description: string;
};

/** The theme the site itself wears, so a preview needs nothing to show it. */
export const DEFAULT_THEME_KEY = "elements";

/** The reader's own theme, which lives in their browser. */
export const CUSTOM_THEME_KEY = "custom";

/**
 * The Library's themes. aui-elements is this site's own stylesheet and
 * assistant-ui is the one `assistant-ui create` writes; `themes.test.ts` fails
 * when either drifts from its source.
 */
export const LIBRARY_THEMES: readonly [LibraryTheme, ...LibraryTheme[]] = [
  {
    key: DEFAULT_THEME_KEY,
    name: "aui-elements",
    description:
      "How the elements are drawn on this site: warm near-neutral greys and hairline borders.",
    scale: DEFAULT_SCALE,
    light: {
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
      destructive: "oklch(0.577 0.245 27.325)",
      border: "oklch(0.145 0.006 106 / 10%)",
      input: "oklch(0.922 0.005 106)",
      ring: "oklch(0.708 0.006 106)",
    },
    dark: {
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
      destructive: "oklch(0.704 0.191 22.216)",
      border: "oklch(0.985 0.002 106 / 10%)",
      input: "oklch(0.985 0.002 106 / 15%)",
      ring: "oklch(0.556 0.004 106)",
    },
  },
  {
    key: "assistant-ui",
    name: "assistant-ui",
    description:
      "How a new assistant-ui project is styled: cool zinc greys, pure white ground, solid borders and Inter.",
    scale: {
      ...DEFAULT_SCALE,
      radius: "0.625rem",
      "radius-sm": "0.375rem",
      "radius-md": "0.5rem",
      "radius-xl": "0.875rem",
      "radius-2xl": "1.125rem",
      "font-sans": "Inter, ui-sans-serif, system-ui, sans-serif",
    },
    light: {
      background: "oklch(1 0 0)",
      foreground: "oklch(0.141 0.005 285.823)",
      card: "oklch(1 0 0)",
      "card-foreground": "oklch(0.141 0.005 285.823)",
      popover: "oklch(1 0 0)",
      "popover-foreground": "oklch(0.141 0.005 285.823)",
      primary: "oklch(0.21 0.006 285.885)",
      "primary-foreground": "oklch(0.985 0 0)",
      secondary: "oklch(0.967 0.001 286.375)",
      "secondary-foreground": "oklch(0.21 0.006 285.885)",
      muted: "oklch(0.967 0.001 286.375)",
      "muted-foreground": "oklch(0.552 0.016 285.938)",
      accent: "oklch(0.967 0.001 286.375)",
      "accent-foreground": "oklch(0.21 0.006 285.885)",
      destructive: "oklch(0.577 0.245 27.325)",
      border: "oklch(0.92 0.004 286.32)",
      input: "oklch(0.92 0.004 286.32)",
      ring: "oklch(0.705 0.015 286.067)",
    },
    dark: {
      background: "oklch(0.141 0.005 285.823)",
      foreground: "oklch(0.985 0 0)",
      card: "oklch(0.21 0.006 285.885)",
      "card-foreground": "oklch(0.985 0 0)",
      popover: "oklch(0.21 0.006 285.885)",
      "popover-foreground": "oklch(0.985 0 0)",
      primary: "oklch(0.92 0.004 286.32)",
      "primary-foreground": "oklch(0.21 0.006 285.885)",
      secondary: "oklch(0.274 0.006 286.033)",
      "secondary-foreground": "oklch(0.985 0 0)",
      muted: "oklch(0.274 0.006 286.033)",
      "muted-foreground": "oklch(0.705 0.015 286.067)",
      accent: "oklch(0.274 0.006 286.033)",
      "accent-foreground": "oklch(0.985 0 0)",
      destructive: "oklch(0.704 0.191 22.216)",
      border: "oklch(1 0 0 / 10%)",
      input: "oklch(1 0 0 / 15%)",
      ring: "oklch(0.552 0.016 285.938)",
    },
  },
];

export function getLibraryTheme(key: string | null | undefined) {
  return LIBRARY_THEMES.find((theme) => theme.key === key);
}

// A value is written into a stylesheet, so it may not close a rule or a tag.
const clean = (value: string) => value.replace(/[;{}<>]/g, "").trim();

const colorLines = (values: ThemeValues, mode: ThemeMode) =>
  THEME_TOKENS.map((token) => `--${token}: ${clean(values[mode][token])};`);

/** The scales a theme moves away from where this site has them. */
const changedScales = (values: ThemeValues) =>
  THEME_SCALES.filter(
    (entry) =>
      entry.key !== "radius" && values.scale[entry.key] !== entry.value,
  );

const block = (selector: string, lines: readonly string[]) =>
  `${selector} {\n${lines.map((line) => `  ${line}`).join("\n")}\n}`;

/** The theme as the CSS a Tailwind project pastes into its global stylesheet. */
export function themeCss(values: ThemeValues): string {
  const changed = changedScales(values);
  const themed = changed.flatMap((entry) =>
    "theme" in entry
      ? [`${entry.theme}: ${clean(values.scale[entry.key])};`]
      : [],
  );
  return `${[
    block(":root", [
      `--radius: ${clean(values.scale.radius)};`,
      ...colorLines(values, "light"),
    ]),
    block(".dark", colorLines(values, "dark")),
    ...(themed.length > 0 ? [block("@theme", themed)] : []),
    ...(changed.some((entry) => entry.key === "pill")
      ? [
          block("@utility rounded-full", [
            `border-radius: ${clean(values.scale.pill)};`,
          ]),
        ]
      : []),
    ...(changed.some((entry) => entry.key === "icon-stroke")
      ? [
          block(".lucide", [
            `stroke-width: ${clean(values.scale["icon-stroke"])};`,
          ]),
        ]
      : []),
  ].join("\n\n")}\n`;
}

/**
 * The theme as rules for a preview frame. `html` outranks the site's own
 * `:root`, `.dark` and radius classes, and a scale left where the site has it
 * writes nothing.
 */
export function themeFrameCss(values: ThemeValues): string {
  const changed = changedScales(values);
  const variables = changed.flatMap((entry) =>
    "theme" in entry && !("rounded" in entry)
      ? [`${entry.theme}: ${clean(values.scale[entry.key])};`]
      : [],
  );
  const font = changed.some((entry) => entry.key === "font-sans")
    ? `html body{font-family:${clean(values.scale["font-sans"])}}`
    : "";
  const rounded = changed
    .flatMap((entry) =>
      "rounded" in entry
        ? [
            `html .rounded-${entry.rounded}{border-radius:${clean(values.scale[entry.key])}}`,
          ]
        : [],
    )
    .join("");
  const icons = changed.some((entry) => entry.key === "icon-stroke")
    ? `html svg.lucide{stroke-width:${clean(values.scale["icon-stroke"])}}`
    : "";
  return `html:root{--radius: ${clean(values.scale.radius)};${colorLines(values, "light").join("")}${variables.join("")}}html.dark{${colorLines(values, "dark").join("")}}${font}${rounded}${icons}`;
}

/**
 * Reads back what `themeCss` wrote, or any stylesheet with a `:root` and a
 * `.dark` block. Null when a colour or the radius is missing; any other scale
 * it does not name stays where this site has it.
 */
export function parseThemeCss(css: string): ThemeValues | null {
  const blockOf = (selector: string) =>
    new RegExp(`(?:^|\\})\\s*${selector}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  const read = (body: string | undefined) =>
    new Map(
      [...(body ?? "").matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map(
        ([, name, value]) => [name!, value!.trim()],
      ),
    );
  const light = read(blockOf(":root"));
  const dark = read(blockOf("\\.dark"));
  const themed = read(blockOf("@theme"));
  const colors = (source: Map<string, string>) =>
    Object.fromEntries(
      THEME_TOKENS.map((token) => [token, source.get(token)]),
    ) as Record<ThemeToken, string | undefined>;
  const lightColors = colors(light);
  const darkColors = colors(dark);
  const complete = (value: typeof lightColors): value is ThemeColors =>
    THEME_TOKENS.every((token) => value[token] !== undefined);
  const radius = light.get("radius");
  if (!radius || !complete(lightColors) || !complete(darkColors)) return null;

  const pill = /@utility rounded-full\s*\{\s*border-radius:\s*([^;]+);/.exec(
    css,
  )?.[1];
  const stroke = /\.lucide\s*\{\s*stroke-width:\s*([^;]+);/.exec(css)?.[1];
  const scale = Object.fromEntries(
    THEME_SCALES.map((entry) => [
      entry.key,
      ("theme" in entry ? themed.get(entry.theme.slice(2)) : undefined) ??
        entry.value,
    ]),
  ) as ThemeScale;
  return {
    light: lightColors,
    dark: darkColors,
    scale: {
      ...scale,
      radius,
      ...(pill ? { pill: pill.trim() } : {}),
      ...(stroke ? { "icon-stroke": stroke.trim() } : {}),
    },
  };
}

/** A theme's address under /view. */
export const themeDemoKey = (key: string) => `themes/${key}`;
