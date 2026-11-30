// Writes lib/dev-manifest.json: every installed Element, hook, util and
// package, with the files that import each, for the app's Dev panel. Runs
// before dev and build so the panel never drifts from the code.

import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
/** A file that an app may not have, read as empty when it is missing. */
const readIfThere = (file) =>
  fs.existsSync(path.join(root, file)) ? read(file) : "";

/** Every .ts and .tsx file under a folder, as root-relative paths. */
function walk(dir) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(rel);
    return /\.(ts|tsx)$/.test(entry.name) ? [rel] : [];
  });
}

const APP = [
  "app",
  "components/chat",
  "components/tools",
  "components/welcome",
  "components/profile",
  "components/settings",
  "components/models",
  "components/usage",
  "components/marketplace",
  "components/commands",
  "components/prompts",
  "components/memories",
  "components/images-page",
  "components/tools-page",
  "lib",
  "hooks",
];
const INSTALLED = ["components/assistant-ui", "components/ui"];
const appFiles = APP.flatMap(walk);
const installedFiles = INSTALLED.flatMap(walk);

/** The imports in a file: source and the names it brings in. */
function importsOf(file) {
  const text = read(file);
  const found = [];
  const pattern =
    /import\s+(type\s+)?(?:([\w*\s{},]+?)\s+from\s+)?["']([^"']+)["']/g;
  for (const match of text.matchAll(pattern)) {
    const clause = match[2] ?? "";
    const names = [...clause.matchAll(/\{([^}]*)\}/g)]
      .flatMap(([, inner]) => inner.split(","))
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({
        name: name.replace(/^type\s+/, "").split(/\s+as\s+/)[0],
        type: Boolean(match[1]) || name.startsWith("type "),
      }));
    found.push({ source: match[3], names });
  }
  return found;
}

/** Turns a relative or @/ import into a root-relative path without extension. */
function resolveLocal(from, source) {
  if (source.startsWith("@/")) return source.slice(2);
  if (source.startsWith(".")) {
    return path.normalize(path.join(path.dirname(from), source));
  }
  return null;
}

const packageName = (source) =>
  source.startsWith("@")
    ? source.split("/").slice(0, 2).join("/")
    : source.split("/")[0];

const users = new Map();
const packageUsers = new Map();
const apis = new Map();

const note = (map, key, file) => {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(file);
};

for (const file of [...appFiles, ...installedFiles]) {
  for (const { source, names } of importsOf(file)) {
    const local = resolveLocal(file, source);
    if (local) {
      note(users, local.replace(/\.(ts|tsx)$/, ""), file);
      continue;
    }
    if (source.startsWith("node:")) continue;
    const name = packageName(source);
    note(packageUsers, name, file);
    if (name.startsWith("@assistant-ui/") || name === "assistant-stream") {
      for (const api of names)
        note(
          apis,
          `${name}\u0000${api.name}\u0000${api.type ? "type" : "value"}`,
          file,
        );
    }
  }
}

const isApp = (file) => APP.some((dir) => file.startsWith(`${dir}/`));
const title = (stem) =>
  stem
    .replace(/^use-/, "use ")
    .replace(/-/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

function describe(file, kind) {
  const stem = path.basename(file).replace(/\.(ts|tsx)$/, "");
  const by = [...(users.get(file.replace(/\.(ts|tsx)$/, "")) ?? [])];
  return {
    kind,
    name: stem,
    title: title(stem),
    file,
    usedByApp: by.filter(isApp).sort(),
    usedByElements: by.filter((entry) => !isApp(entry)).sort(),
  };
}

const elements = walk("components/assistant-ui/elements").map((file) =>
  describe(file, "element"),
);
const support = [
  ...walk("components/assistant-ui/utils").map((file) =>
    describe(file, "util"),
  ),
  ...walk("hooks").map((file) => describe(file, "hook")),
  ...walk("components/ui").map((file) => describe(file, "ui")),
];

const manifest = JSON.parse(read("package.json"));
const installedVersion = (name) => {
  try {
    return JSON.parse(read(`node_modules/${name}/package.json`)).version;
  } catch {
    return null;
  }
};
/** Packages pulled in by the stylesheet and the config files, which the import scan does not read. */
const styleImports = [
  ...readIfThere("app/globals.css").matchAll(/@import\s+["']([^"']+)["']/g),
].map(([, source]) => packageName(source));
/** Packages the config files load: imports, Prettier plugins and PostCSS plugins. */
const configPackages = new Set(
  fs
    .readdirSync(root)
    .filter((file) => /\.config\.(mjs|ts|js)$/.test(file))
    .flatMap((file) =>
      [
        ...read(file).matchAll(
          /from\s+["']([^"']+)["']|["']([^"']+)["']\s*:\s*\{/g,
        ),
      ].map(([, imported, plugin]) => packageName(imported ?? plugin)),
    )
    .concat(JSON.parse(readIfThere(".prettierrc") || "{}").plugins ?? []),
);

/** Packages whose command line the package.json scripts run. */
const BINARIES = { tsc: "typescript" };
const scriptPackages = new Set(
  Object.values(manifest.scripts ?? {}).flatMap((command) =>
    command
      .split(/\s+|&&/)
      .filter(Boolean)
      .map((word) => BINARIES[word] ?? word),
  ),
);

const packages = [
  ...Object.entries(manifest.dependencies ?? {}).map(([name, range]) => ({
    name,
    range,
    dev: false,
  })),
  ...Object.entries(manifest.devDependencies ?? {}).map(([name, range]) => ({
    name,
    range,
    dev: true,
  })),
].map((entry) => {
  const by = [...(packageUsers.get(entry.name) ?? [])];
  const usedIn = [
    ...(by.some(isApp) ? ["app"] : []),
    ...(by.some((file) => !isApp(file)) ? ["elements"] : []),
    ...(styleImports.includes(entry.name) ? ["styles"] : []),
    ...(configPackages.has(entry.name) ? ["config"] : []),
    ...(scriptPackages.has(entry.name) ? ["scripts"] : []),
    ...(entry.name === "typescript" || entry.name.startsWith("@types/")
      ? ["types"]
      : []),
  ];
  return {
    ...entry,
    installed: installedVersion(entry.name),
    usedIn,
    files: by.length,
  };
});

const runtime = [...apis.entries()]
  .map(([key, files]) => {
    const [pkg, name, kind] = key.split("\u0000");
    return { package: pkg, name, kind, files: [...files].filter(isApp).sort() };
  })
  .filter((entry) => entry.files.length > 0)
  .sort(
    (a, b) =>
      a.package.localeCompare(b.package) || a.name.localeCompare(b.name),
  );

const out = path.join(root, "lib/dev-manifest.json");
const next = `${JSON.stringify({ elements, support, packages, runtime }, null, 2)}\n`;
if (!fs.existsSync(out) || fs.readFileSync(out, "utf8") !== next) {
  fs.writeFileSync(out, next);
}
console.log(
  `dev-manifest: ${elements.length} elements, ${support.length} hooks and utils, ${packages.length} packages, ${runtime.length} runtime APIs`,
);
