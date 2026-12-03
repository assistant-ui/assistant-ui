export type CheckItem = {
  key: string;
  label: string;
  /** What passing means, in one sentence. */
  rule: string;
  /** The class names or values that break the rule. Empty when it passes. */
  found: string[];
};

export type CheckGroup = {
  key: "style" | "theme" | "install" | "demos" | "platforms";
  label: string;
  items: CheckItem[];
};

const unique = (values: Iterable<string>) => [...new Set(values)].sort();

const matches = (source: string, pattern: RegExp) =>
  unique([...source.matchAll(pattern)].map((match) => match[0]));

const PALETTE =
  "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone";
const COLOR_UTILITY =
  "text|bg|border|ring|fill|stroke|from|to|via|outline|decoration|caret|accent|divide|shadow";

/** The hues an element may fix: errors, warnings, success, and what is live. */
const STATUS_HUES = new Set(["red", "amber", "emerald", "green", "blue"]);

const hueClasses = (source: string) =>
  matches(
    source,
    new RegExp(`\\b(?:${COLOR_UTILITY})-(?:${PALETTE})-\\d{2,3}\\b`, "g"),
  );

const ICON_IMPORT =
  /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*"(?:lucide-react|@\/components\/icons\/[^"]*|react-icons[^"]*|@radix-ui\/react-icons|@tabler\/icons-react|@hugeicons\/[^"]*|@heroicons\/react[^"]*)"/g;

const hueOf = (name: string) => name.split("-").at(-2)!;

/**
 * What an element's source says about how it is drawn and how far a theme
 * reaches it. It reads class names, so it sees what is written, not what a
 * browser draws; the viewer measures the drawn element at each width itself.
 */
export function checkElementSource(source: string): CheckGroup[] {
  const moves = /\b(?:transition|animate-)/.test(source);
  const icons = unique([
    ...[...source.matchAll(ICON_IMPORT)].flatMap((match) =>
      match[1]!
        .split(",")
        .map((name) => name.replace(/^\s*type\s+/, "").trim())
        .filter((name) => name && name !== "LucideIcon"),
    ),
    ...(/<path\b/.test(source) ? ["inline svg path"] : []),
  ]);

  return [
    {
      key: "style",
      label: "Elements style",
      items: [
        {
          key: "surfaces",
          label: "Shared surfaces",
          rule: "Takes its surfaces from surfaces.tsx, or from the element it wraps.",
          // A file that wraps another element takes its surfaces through it.
          found: /from "\.\/[\w.-]+"/.test(source)
            ? []
            : ["no surfaces import"],
        },
        {
          key: "flat",
          label: "No shadows or glass",
          rule: "Draws no drop shadow and no backdrop blur.",
          found: matches(
            source,
            /\b(?:backdrop-blur(?:-[a-z0-9]+)?|shadow-(?!none\b)[a-z0-9]+)\b/g,
          ),
        },
        {
          key: "status-hues",
          label: "Hues only for status",
          rule: "Fixes a hue only for errors, warnings, success and live state.",
          found: hueClasses(source).filter(
            (name) => !STATUS_HUES.has(hueOf(name)),
          ),
        },
        {
          key: "focus",
          label: "Keyboard focus",
          rule: "A control it draws shows a focus ring, its own or the surfaces'.",
          found:
            /<(?:button|a|input|textarea)\b/.test(source) &&
            !source.includes("focus-visible:") &&
            // A control drawn from the surfaces takes their focus ring.
            !/from "\.\/surfaces"/.test(source)
              ? ["no focus-visible style"]
              : [],
        },
        {
          key: "reduced-motion",
          label: "Reduced motion",
          rule: "Anything that moves has a motion-reduce fallback.",
          found:
            moves && !source.includes("motion-reduce")
              ? ["no motion-reduce"]
              : [],
        },
      ],
    },
    {
      key: "theme",
      label: "Customizable",
      items: [
        {
          key: "colors",
          label: "Colors",
          rule: "Every color comes from the theme's tokens, status and accent hues included.",
          found: unique([
            ...matches(
              source,
              /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z])/g,
            ),
            ...matches(source, /\b(?:oklch|oklab|rgba?|hsla?)\([^)]*\)/g),
            ...matches(source, /\b(?:text|bg|border)-(?:white|black)\b/g),
            ...hueClasses(source),
          ]),
        },
        {
          key: "radius",
          label: "Radius",
          rule: "Every corner uses the radius scale, so a theme can reshape it.",
          found: matches(source, /\brounded(?:-[trblse]{1,2})?-\[\d[^\]]*\]/g),
        },
        {
          key: "type",
          label: "Type",
          rule: "Every text size and line height uses the type scale.",
          found: matches(source, /\b(?:text|leading|tracking)-\[\d[^\]]*\]/g),
        },
        {
          key: "spacing",
          label: "Spacing",
          rule: "Padding, margins and gaps use the spacing scale.",
          found: matches(
            source,
            /\b(?:p[xytbselr]?|m[xytbselr]?|gap(?:-[xy])?|space-[xy])-\[\d[^\]]*\]/g,
          ),
        },
        {
          key: "icons",
          label: "Icons",
          rule:
            icons.length === 0
              ? "Draws no icons, so there are none to swap."
              : "Takes its icons through an icons prop, so a project can pass Lucide, Hugeicons or any other set.",
          found: /\bicons\??\s*:/.test(source) ? [] : icons,
        },
      ],
    },
  ];
}

/** Whether the element has a wired demo: itself at work in a chat, with the elements around it. */
export function checkElementDemos({ wired }: { wired: boolean }): CheckGroup {
  return {
    key: "demos",
    label: "Demos",
    items: [
      {
        key: "wired",
        label: "Wired",
        rule: "Has a wired demo, the element at work in a chat.",
        found: wired ? [] : ["no wired demo"],
      },
    ],
  };
}

const exportsOf = (source: string) =>
  unique(
    [
      ...source.matchAll(
        /export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z_$][\w$]*)/g,
      ),
    ].map((match) => match[1]!),
  );

/**
 * Whether the element also ships for React Native: a file of the same name in
 * the native elements, exporting every component and helper the React one does.
 * `native` is that file's source, or null when there is none.
 */
export function checkElementPlatforms({
  source,
  native,
}: {
  source: string;
  native: string | null;
}): CheckGroup {
  const nativeExports = new Set(native === null ? [] : exportsOf(native));
  return {
    key: "platforms",
    label: "Platforms",
    items: [
      {
        key: "react-native",
        label: "React Native",
        rule: "Has a React Native twin that exports the same names.",
        found:
          native === null
            ? ["no native file"]
            : exportsOf(source).filter((name) => !nativeExports.has(name)),
      },
    ],
  };
}

export type InstallItem = {
  name: string;
  /** Each file by the path it installs at, with its source. */
  files: readonly { path: string; content: string }[];
  dependencies?: readonly string[] | undefined;
  registryDependencies?: readonly string[] | undefined;
};

/** The registry as the install check reads it: what each item brings, by name. */
export function installRegistry(
  items: readonly {
    name: string;
    files?:
      | readonly { path: string; target?: string | undefined }[]
      | undefined;
    dependencies?: readonly string[] | undefined;
    registryDependencies?: readonly string[] | undefined;
  }[],
): Map<string, Omit<InstallItem, "name">> {
  return new Map(
    items.map((item) => [
      item.name,
      {
        files: (item.files ?? []).map((file) => ({
          path: file.target ?? file.path,
          content: "",
        })),
        dependencies: item.dependencies,
        registryDependencies: item.registryDependencies,
      },
    ]),
  );
}

/** Packages every project that can install an element already has. */
const GIVEN_PACKAGES = new Set(["react", "react-dom"]);
/** Files `shadcn init` writes before any item is added. */
const GIVEN_FILES = new Set(["lib/utils"]);

const bare = (file: string) => file.replace(/\.(?:tsx?|jsx?|css)$/, "");

const packageOf = (specifier: string) =>
  specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");

const registryName = (entry: string) =>
  /([^/]+)\.json$/.exec(entry)?.[1] ?? entry;

function resolve(from: string, specifier: string) {
  const parts = from.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  return bare(parts.join("/"));
}

/**
 * Whether `add` leaves a project with everything the item's files import:
 * each package in its dependencies, each file in the item or in a registry
 * item it installs with.
 */
export function checkElementInstall(
  item: InstallItem,
  registry: ReadonlyMap<string, Omit<InstallItem, "name">>,
): CheckGroup {
  const packages = new Set(item.dependencies);
  const installed = new Set(item.files.map((file) => bare(file.path)));
  const seen = new Set<string>();
  const queue = (item.registryDependencies ?? []).map(registryName);
  while (queue.length > 0) {
    const name = queue.pop()!;
    if (seen.has(name)) continue;
    seen.add(name);
    const entry = registry.get(name);
    // A name this registry does not hold is a shadcn item, which lands in ui.
    if (!entry) {
      installed.add(`components/ui/${name}`);
      continue;
    }
    for (const file of entry.files) installed.add(bare(file.path));
    queue.push(...(entry.registryDependencies ?? []).map(registryName));
  }

  const missingPackages = new Set<string>();
  const missingFiles = new Set<string>();
  for (const file of item.files) {
    for (const [, specifier] of file.content.matchAll(
      /(?:from|import)\s+"([^"]+)"/g,
    )) {
      if (specifier!.startsWith("@/")) {
        const target = bare(specifier!.slice(2));
        if (!GIVEN_FILES.has(target) && !installed.has(target))
          missingFiles.add(specifier!);
      } else if (specifier!.startsWith(".")) {
        if (!installed.has(resolve(file.path, specifier!)))
          missingFiles.add(specifier!);
      } else {
        const name = packageOf(specifier!);
        if (!GIVEN_PACKAGES.has(name) && !packages.has(name))
          missingPackages.add(name);
      }
    }
  }

  return {
    key: "install",
    label: "Install",
    items: [
      {
        key: "packages",
        label: "Packages",
        rule: "Every package it imports is in its dependencies.",
        found: unique(missingPackages),
      },
      {
        key: "files",
        label: "Files",
        rule: "Every file it imports comes with it or with an item it installs.",
        found: unique(missingFiles),
      },
    ],
  };
}

/** The keys of the checks that fail, as `group/item`. */
export function failedChecks(groups: readonly CheckGroup[]): string[] {
  return groups.flatMap((group) =>
    group.items
      .filter((item) => item.found.length > 0)
      .map((item) => `${group.key}/${item.key}`),
  );
}
