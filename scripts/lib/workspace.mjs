import { spawnSync } from "node:child_process";
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { optionArgs } from "./script-options.mjs";

export function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function posixPath(file) {
  return file.replaceAll("\\", "/");
}

export function apiSurfaceFileName(packageName) {
  return `${packageName.replace(/^@/, "").replaceAll("/", "__")}.ts`;
}

export function parseWorkspaceGlobs(source) {
  const globs = [];
  let inPackages = false;
  for (const line of source.split("\n")) {
    if (/^packages:\s*$/.test(line)) {
      inPackages = true;
      continue;
    }
    if (!inPackages) continue;
    if (/^\s*(?:#.*)?$/.test(line)) continue;
    const entry = line.match(
      /^\s+-\s*(?:"([^"]*)"|'([^']*)'|([^\s#]+))\s*(?:#.*)?$/,
    );
    if (!entry) break;
    globs.push(entry[1] ?? entry[2] ?? entry[3]);
  }
  return globs;
}

export function readWorkspaceManifestEntries(root) {
  const source = readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8");
  const globs = parseWorkspaceGlobs(source);
  const manifests = globs.flatMap((glob) =>
    globSync(`${glob}/package.json`, { cwd: root }).map((manifest) => ({
      manifest,
      pkg: readJson(path.join(root, manifest)),
    })),
  );
  return { source, globs, manifests };
}

export function readRequiredWorkspaceManifests(root) {
  const { globs, manifests } = readWorkspaceManifestEntries(root);
  if (globs.length === 0) {
    throw new Error("pnpm-workspace.yaml declares no `packages:` entries.");
  }
  return manifests;
}

function childDirectories(packagesRoot) {
  return readdirSync(packagesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(packagesRoot, entry.name));
}

/** The folders whose children are the npm packages: assistant-ui's own, and standalone open source tools. */
export const PACKAGE_ROOTS = ["packages", "oss"];

function packageRoots(repoRoot) {
  return PACKAGE_ROOTS.map((root) => path.join(repoRoot, root)).filter((root) =>
    existsSync(root),
  );
}

export function packageDirectories(repoRoot) {
  return packageRoots(repoRoot).flatMap(childDirectories);
}

export function packageManifestFiles(directory) {
  return childDirectories(directory)
    .map((packageDir) => ({
      packageDir,
      manifest: path.join(packageDir, "package.json"),
    }))
    .filter(({ manifest }) => existsSync(manifest));
}

export function readPackageDirectories(repoRoot) {
  return packageRoots(repoRoot)
    .flatMap(packageManifestFiles)
    .map(({ packageDir, manifest }) => ({
      packageDir,
      pkg: readJson(manifest),
    }));
}

export function collectPackages(
  repoRoot,
  filteredPackageNames,
  comparePackageNames,
) {
  return readPackageDirectories(repoRoot)
    .filter(({ pkg }) => !pkg.private)
    .filter(
      ({ pkg }) => !filteredPackageNames || filteredPackageNames.has(pkg.name),
    )
    .sort((a, b) => comparePackageNames(a.pkg.name, b.pkg.name));
}

export function collectTurboFilteredPackageNames(
  repoRoot,
  filters,
  { failureMessage, skipWithoutFilters = false },
) {
  if (skipWithoutFilters && filters.length === 0) return null;

  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "turbo",
      "ls",
      ...optionArgs("--filter", filters),
      "--output=json",
    ],
    { cwd: repoRoot, encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(`${failureMessage}:\n${result.stdout}${result.stderr}`);
  }

  const jsonStart = result.stdout.indexOf("{");
  if (jsonStart === -1) {
    throw new Error(`Turbo did not return JSON output:\n${result.stdout}`);
  }

  const output = JSON.parse(result.stdout.slice(jsonStart));
  return new Set(
    output.packages.items.map((item) => {
      if (typeof item.name !== "string") {
        throw new Error("Turbo package list included an item without a name.");
      }
      return item.name;
    }),
  );
}
