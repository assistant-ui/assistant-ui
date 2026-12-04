import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, globSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readJson } from "./lib/workspace.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");

// Packages whose types other packages extend with `declare module`. An
// augmentation only reaches the copy of the package it resolves to, so a
// tsconfig that reads one entry point from src and another from dist ends up
// with an augmented and an unaugmented `AssistantClient` in the same program.
const AUGMENTED_PACKAGES = ["core", "store"];
const SOURCE_WILDCARD = "@assistant-ui/*";

function resolveThroughPaths(paths, specifier) {
  let best;
  for (const [pattern, [target]] of Object.entries(paths)) {
    const [prefix, suffix] = pattern.split("*");
    const matches =
      suffix === undefined
        ? specifier === pattern
        : specifier.startsWith(prefix) && specifier.endsWith(suffix);
    if (!matches) continue;
    if (best && best.prefix.length >= prefix.length) continue;
    const captured = specifier.slice(
      prefix.length,
      specifier.length - (suffix ?? "").length,
    );
    best = { prefix, target: target.replaceAll("*", captured) };
  }
  return best?.target;
}

const isSourceEntry = (target) =>
  [target, path.join(target, "index")].some((base) =>
    [".ts", ".tsx"].some((extension) => existsSync(`${base}${extension}`)),
  );

const sourceMappedTsconfigs = execFileSync(
  "git",
  [
    "ls-files",
    "-z",
    "--",
    ...["apps", "examples", "templates"].map(
      (group) => `:(glob)${group}/**/tsconfig.json`,
    ),
  ],
  { cwd: repoRoot, encoding: "utf8" },
)
  .split("\0")
  .filter(
    (file) =>
      file !== "" &&
      readJson(path.join(repoRoot, file)).compilerOptions?.paths?.[
        SOURCE_WILDCARD
      ],
  );

test("finds the tsconfigs that map workspace packages to source", () => {
  assert.ok(
    sourceMappedTsconfigs.includes(
      "examples/with-chain-of-thought/tsconfig.json",
    ),
  );
});

for (const file of sourceMappedTsconfigs) {
  test(`${file} reads every entry point of an augmented package from source`, () => {
    const { paths } = readJson(path.join(repoRoot, file)).compilerOptions;
    for (const dir of AUGMENTED_PACKAGES) {
      const pkg = readJson(
        path.join(repoRoot, "packages", dir, "package.json"),
      );
      const sourceRoot = path.join(repoRoot, "packages", dir, "src", path.sep);
      for (const entry of Object.keys(pkg.exports)) {
        if (entry === "./package.json") continue;
        const specifier = path.posix.join(pkg.name, entry);
        const mapped = resolveThroughPaths(paths, specifier);
        const target =
          mapped && path.resolve(repoRoot, path.dirname(file), mapped);
        assert.ok(
          target && path.join(target, path.sep).startsWith(sourceRoot),
          `${specifier} resolves to ${mapped ?? "the built dist"}; map it to packages/${dir}/src in ${file}`,
        );
        assert.ok(
          isSourceEntry(target),
          `${specifier} maps to ${mapped} in ${file}, which is not a source file`,
        );
      }
    }
  });
}

for (const file of globSync("templates/*/tsconfig.json", { cwd: repoRoot })) {
  const directory = path.dirname(file);
  const paths =
    readJson(path.join(repoRoot, file)).compilerOptions?.paths ?? {};
  const uiRoot = path.join(repoRoot, "packages/ui/src", path.sep);
  const readsUi = Object.values(paths)
    .flat()
    .some((target) =>
      path.resolve(repoRoot, directory, target).startsWith(uiRoot),
    );
  if (!readsUi) continue;

  test(`${directory} exposes its canonical UI source dependency to the build graph`, () => {
    const pkg = readJson(path.join(repoRoot, directory, "package.json"));
    assert.equal(pkg.dependencies?.["@assistant-ui/ui"], "workspace:*");
  });
}
