import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { workspaceInputs } from "./deploy-examples-changes.mjs";
import { isExecutedAsMain } from "./lib/main.mjs";
import { isExcludedPackageTest } from "./lib/package-test-inputs.mjs";
import { posixPath, readJson } from "./lib/workspace.mjs";

// Vercel's Ignored Build Step for an app: exit 0 skips the deployment, exit 1
// builds it. Vercel's own unaffected-project skip treats every file outside a
// workspace package (.github, python, scripts) as a change to every app, and
// counts package tests, so this narrows it to what the app's build reads.
// Production builds when any of that changes; a preview only when the app's
// own directory does, because a package change is previewed where it is used.

const ROOT_INPUTS = [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "turbo.json",
];

const isTestFile = (file) =>
  /\.(test|spec)\.tsx?$/.test(file) ||
  file.includes("/__tests__/") ||
  /(^|\/)vitest\.peer-[^/]+\.config\.ts$/.test(file);

// Packages whose src/ is scanned for CSS (ui, react-devtools) or built
// separately (metro): tests under their src/ remain build inputs.
const isCssScannedPackageSrc = (file) =>
  /^packages\/(ui|react-devtools|metro)\/src\//.test(file);

// Turbo's build inputs leave these out as well.
const isInertPackageFile = (file) =>
  isExcludedPackageTest(file) ||
  (!isCssScannedPackageSrc(file) && isTestFile(file)) ||
  /^packages\/[^/]+\/(README|CHANGELOG)\.md$/.test(file);

const touches = (file, input) => file === input || file.startsWith(`${input}/`);

export function appInputs(repoRoot, appDir, { production }) {
  if (!production) return [appDir];
  const pkg = readJson(path.join(repoRoot, appDir, "package.json"));
  return [appDir, ...ROOT_INPUTS, ...workspaceInputs(repoRoot, pkg)];
}

// A package's tests and docs reach no build output when aui-build builds it,
// or the app compiles its source, and no build hook or bundled
// devDependency could read them.
function testsAreInert(repoRoot, packageDir) {
  const pkg = readJson(path.join(repoRoot, packageDir, "package.json"));
  return (
    [undefined, "aui-build"].includes(pkg.scripts?.build) &&
    pkg.scripts?.prebuild === undefined &&
    pkg.scripts?.postbuild === undefined &&
    !JSON.stringify(pkg.exports ?? {}).includes(".cjs")
  );
}

export function changedInput(repoRoot, appDir, changedFiles, options) {
  for (const input of appInputs(repoRoot, appDir, options)) {
    const files = changedFiles.filter((file) => touches(file, input));
    if (files.length === 0) continue;
    const relevant =
      input === appDir || !input.startsWith("packages/")
        ? files.filter((file) => !(input === appDir && isTestFile(file)))
        : testsAreInert(repoRoot, input)
          ? files.filter((file) => !isInertPackageFile(file))
          : files;
    if (relevant.length > 0) return relevant[0];
  }
  return undefined;
}

function git(repoRoot, args) {
  const result = spawnSync("git", args, { cwd: repoRoot, encoding: "utf8" });
  return result.status === 0 ? result.stdout : undefined;
}

const hasCommit = (repoRoot, sha) =>
  git(repoRoot, ["cat-file", "-e", `${sha}^{commit}`]) !== undefined;

// Vercel clones 10 commits deep, so a base further back is fetched alone.
function resolveBase(repoRoot, env) {
  const remote =
    env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG
      ? `https://github.com/${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}.git`
      : "origin";
  const fetch = (ref) =>
    git(repoRoot, ["fetch", "--quiet", "--no-tags", "--depth=1", remote, ref]);

  const previous = env.VERCEL_GIT_PREVIOUS_SHA;
  if (previous) {
    if (!hasCommit(repoRoot, previous)) fetch(previous);
    return hasCommit(repoRoot, previous)
      ? { base: previous }
      : { reason: `could not fetch the last deployed commit ${previous}` };
  }
  if (env.VERCEL_ENV === "production")
    return { reason: "no earlier production deployment to compare with" };
  // A branch's first deployment compares with the production branch's tip;
  // when that branch has moved on, its newer changes count too and the app
  // builds.
  if (fetch("main") === undefined)
    return { reason: "could not fetch main to compare with" };
  return { base: git(repoRoot, ["rev-parse", "FETCH_HEAD"]).trim() };
}

function decide(repoRoot, appDir, env) {
  const { base, reason } = resolveBase(repoRoot, env);
  if (base === undefined) return { build: true, reason };
  // A same-commit redeploy in Vercel (e.g. after updating NEXT_PUBLIC_* env
  // vars) has no git diff, so rebuild instead of skipping it.
  const head = git(repoRoot, ["rev-parse", "HEAD"])?.trim();
  if (head !== undefined && base === head) {
    return { build: true, reason: `same-commit redeploy at ${base}` };
  }
  const diff = git(repoRoot, [
    "diff",
    "--name-only",
    "--no-renames",
    "-z",
    base,
    "HEAD",
  ]);
  if (diff === undefined)
    return { build: true, reason: `could not diff ${base} with HEAD` };
  const changed = diff.split("\0").filter((file) => file !== "");
  const production = env.VERCEL_ENV === "production";
  const file = changedInput(repoRoot, appDir, changed, { production });
  if (file !== undefined)
    return { build: true, reason: `${file} changed since ${base}` };
  return {
    build: false,
    reason: production
      ? `nothing ${appDir} builds from changed since ${base}`
      : `nothing in ${appDir} changed since ${base}`,
  };
}

if (isExecutedAsMain(import.meta.url, process.argv[1])) {
  const repoRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
  );
  const appDir = posixPath(path.relative(repoRoot, process.cwd()));
  const { build, reason } = decide(repoRoot, appDir, process.env);
  console.log(`${build ? "Building" : "Skipping build"}: ${reason}`);
  process.exit(build ? 1 : 0);
}
