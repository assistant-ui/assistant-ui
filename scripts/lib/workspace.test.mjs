import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  apiSurfaceFileName,
  collectPackages,
  packageDirectories,
  packageManifestFiles,
  parseWorkspaceGlobs,
  posixPath,
  readJson,
  readPackageDirectories,
  readRequiredWorkspaceManifests,
  readWorkspaceManifestEntries,
} from "./workspace.mjs";

test("API surface filenames match scoped and unscoped package names", () => {
  assert.equal(
    apiSurfaceFileName("@assistant-ui/react"),
    "assistant-ui__react.ts",
  );
  assert.equal(apiSurfaceFileName("assistant-ui"), "assistant-ui.ts");
  assert.equal(
    apiSurfaceFileName("create-assistant-ui"),
    "create-assistant-ui.ts",
  );
});

const makeRepo = (packages) => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), "workspace-test-"));
  for (const [dir, pkg] of Object.entries(packages)) {
    const packageDir = path.join(repoRoot, "packages", dir);
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(path.join(packageDir, "package.json"), JSON.stringify(pkg));
  }
  return repoRoot;
};

const byName = (a, b) => a.localeCompare(b);

test("collectPackages skips private packages and sorts by comparator", () => {
  const repoRoot = makeRepo({
    zeta: { name: "zeta" },
    alpha: { name: "alpha" },
    hidden: { name: "hidden", private: true },
  });
  try {
    const names = collectPackages(repoRoot, null, byName).map(
      ({ pkg }) => pkg.name,
    );
    assert.deepEqual(names, ["alpha", "zeta"]);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("collectPackages honors the filtered name set", () => {
  const repoRoot = makeRepo({
    alpha: { name: "alpha" },
    beta: { name: "beta" },
  });
  try {
    const names = collectPackages(repoRoot, new Set(["beta"]), byName).map(
      ({ pkg }) => pkg.name,
    );
    assert.deepEqual(names, ["beta"]);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("collectPackages ignores directories without a package.json", () => {
  const repoRoot = makeRepo({ alpha: { name: "alpha" } });
  mkdirSync(path.join(repoRoot, "packages", "empty"));
  try {
    const names = collectPackages(repoRoot, null, byName).map(
      ({ pkg }) => pkg.name,
    );
    assert.deepEqual(names, ["alpha"]);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("package directory helpers retain private and manifestless directories", () => {
  const repoRoot = makeRepo({
    alpha: { name: "alpha", private: true },
    beta: { name: "beta" },
  });
  mkdirSync(path.join(repoRoot, "packages", "orphan"));
  try {
    assert.deepEqual(
      packageDirectories(repoRoot).map((dir) => path.basename(dir)),
      ["alpha", "beta", "orphan"],
    );
    const packages = path.join(repoRoot, "packages");
    assert.deepEqual(
      packageManifestFiles(packages),
      ["alpha", "beta"].map((name) => ({
        packageDir: path.join(packages, name),
        manifest: path.join(packages, name, "package.json"),
      })),
    );
    assert.deepEqual(
      readPackageDirectories(repoRoot).map(({ pkg }) => pkg.name),
      ["alpha", "beta"],
    );
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("posixPath and readJson round-trip", () => {
  assert.equal(posixPath("a\\b\\c.ts"), "a/b/c.ts");
  const repoRoot = makeRepo({ alpha: { name: "alpha" } });
  try {
    assert.deepEqual(
      readJson(path.join(repoRoot, "packages", "alpha", "package.json")),
      { name: "alpha" },
    );
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("readWorkspaceManifestEntries follows globs and includes private packages", () => {
  const repoRoot = makeRepo({
    alpha: { name: "alpha", private: true },
    beta: { name: "beta" },
  });
  const source = "packages:\n  - 'packages/*'\nallowBuilds:\n  example: true\n";
  writeFileSync(path.join(repoRoot, "pnpm-workspace.yaml"), source);
  try {
    const result = readWorkspaceManifestEntries(repoRoot);
    assert.equal(result.source, source);
    assert.deepEqual(result.globs, ["packages/*"]);
    assert.deepEqual(result.manifests.map(({ pkg }) => pkg.name).sort(), [
      "alpha",
      "beta",
    ]);
    assert.deepEqual(
      parseWorkspaceGlobs("packages:\n  - packages/*\nother: true\n"),
      ["packages/*"],
    );
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("readRequiredWorkspaceManifests requires a declared package glob even in an empty workspace", (t) => {
  const root = makeRepo({});
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const workspace = path.join(root, "pnpm-workspace.yaml");
  writeFileSync(workspace, "packages: []\n");
  assert.throws(() => readRequiredWorkspaceManifests(root), {
    message: "pnpm-workspace.yaml declares no `packages:` entries.",
  });
  writeFileSync(workspace, "packages:\n  - packages/*\n");
  assert.deepEqual(readRequiredWorkspaceManifests(root), []);
});
