#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { committedRangeChangedFiles } from "./lib/changed-files.mjs";
import { parseReleaseLine, readChangesetSource } from "./lib/changesets.mjs";
import {
  cloudHarnessTemplate,
  isCloudHarnessTemplateEntry,
} from "./lib/cloud-harness-template.mjs";
import { isExecutedAsMain } from "./lib/main.mjs";
import { hasOption } from "./lib/script-options.mjs";
import {
  readJson,
  posixPath,
  readRequiredWorkspaceManifests,
} from "./lib/workspace.mjs";
import { pendingChangesets } from "./pending-changesets.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const BUMP_VALUES = new Set(["patch", "minor", "major"]);
const TEST_DIRECTORIES = new Set(["__fixtures__", "__tests__", "tests"]);
const TEST_FILE = /\.(?:bench|spec|test)\.[^/]+$/;
const RELEASE_REWRITTEN_KEYS = new Set(["version"]);
const CONSUMER_INERT_KEYS = new Set(["devDependencies"]);
const DEPENDENCY_KEYS = new Set([
  "dependencies",
  "optionalDependencies",
  "peerDependencies",
]);
const CONSUMER_RUN_SCRIPTS = new Set(["install", "postinstall", "preinstall"]);
const MAX_MANIFEST_BYTES = 1024 * 1024;
const RELEASE_MANAGED_RANGE = "<release managed>";
const starterManifest = `${cloudHarnessTemplate}/package.json`;

const visible = (text) =>
  text.replace(
    /[^\S ]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

function readChangesetReleases(source) {
  const changeset = readChangesetSource(source);
  if (!changeset) {
    return {
      releases: [],
      errors: [
        { name: "---", reason: "opens no frontmatter changesets can find" },
      ],
    };
  }
  const releases = [];
  const errors = [];
  const firstLine = source.slice(0, source.indexOf("---")).split("\n").length;
  let indent;
  for (const [index, line] of changeset.frontmatter.split("\n").entries()) {
    if (/^[ \t]*(?:#.*)?\r?$/.test(line)) continue;
    const release = parseReleaseLine(line);
    const lineIndent = line.slice(0, line.length - line.trimStart().length);
    const reason = !release
      ? "is not a release changesets can parse"
      : lineIndent.includes("\t")
        ? "is indented with a tab, which YAML does not allow"
        : indent !== undefined && lineIndent !== indent
          ? "is indented differently from the first release"
          : undefined;
    if (reason) {
      errors.push({
        name: visible(line.replace(/\r$/, "").replace(/^ +| +$/g, "")),
        line: firstLine + index,
        reason,
      });
      continue;
    }
    indent ??= lineIndent;
    if (releases.some(({ name }) => name === release.name)) {
      errors.push({
        name: release.name,
        line: firstLine + index,
        reason: "is named twice in one changeset",
      });
      continue;
    }
    releases.push(release);
  }
  return { releases, errors };
}

export function readWorkspacePackages(root) {
  const manifests = readRequiredWorkspaceManifests(root);
  const byName = new Map();
  for (const { manifest, pkg } of manifests) {
    if (typeof pkg.name !== "string") continue;
    byName.set(pkg.name, {
      manifest: posixPath(manifest),
      isPrivate: pkg.private === true,
      hasVersion: Boolean(pkg.version),
      releaseFiles: (Array.isArray(pkg.files) ? pkg.files : ["."])
        .filter((entry) => typeof entry === "string")
        .map((entry) => entry.replace(/^(!?)\.\//, "$1"))
        .filter(Boolean),
    });
  }
  return byName;
}

function readChangesetBumps(root, files = pendingChangesets(root)) {
  const changesetDir = path.join(root, ".changeset");
  const bumps = [];
  const errors = [];
  for (const file of files.sort()) {
    const changeset = readChangesetReleases(
      readFileSync(path.join(changesetDir, file), "utf8"),
    );
    for (const release of changeset.releases) bumps.push({ file, ...release });
    for (const error of changeset.errors) errors.push({ file, ...error });
  }
  return { bumps, errors };
}

export function readSkipRules(config) {
  const privatePackages = config.privatePackages;
  const versionsPrivate =
    typeof privatePackages === "object" && privatePackages !== null
      ? privatePackages.version === true
      : privatePackages === true;
  return {
    ignored: config.ignore ?? [],
    skipsPrivate: !versionsPrivate,
  };
}

function expandPackageGlobs(packageNames, patterns) {
  const names = [...packageNames];
  const matches = new Set();
  for (const rawPattern of patterns) {
    let pattern = rawPattern;
    let negated = false;
    while (pattern.startsWith("!") && !pattern.startsWith("!(")) {
      negated = !negated;
      pattern = pattern.slice(1);
    }

    for (const name of names) {
      if (!path.matchesGlob(name, pattern)) continue;
      if (negated) matches.delete(name);
      else matches.add(name);
    }
  }
  return matches;
}

function packageSkipRules(packages, rules) {
  const ignored = expandPackageGlobs(packages.keys(), rules.ignored);
  const isSkipped = (name, pkg) =>
    ignored.has(name) ||
    (pkg.isPrivate && rules.skipsPrivate) ||
    !pkg.hasVersion;
  return { ignored, isSkipped };
}

export function findUnreleasablePackages(packages, bumps, rules) {
  const { ignored, isSkipped } = packageSkipRules(packages, rules);
  const filesWithReleasedBumps = new Set(
    bumps
      .filter(({ name }) => {
        const pkg = packages.get(name);
        return pkg && !isSkipped(name, pkg);
      })
      .map(({ file }) => file),
  );
  const problems = [];
  for (const { file, name } of bumps) {
    const pkg = packages.get(name);
    if (!pkg) {
      problems.push({
        file,
        name,
        reason: "is not a workspace package (misspelled or renamed?)",
      });
    } else if (pkg.isPrivate && rules.skipsPrivate) {
      problems.push({
        file,
        name,
        reason: `is private (${pkg.manifest}) and is never versioned`,
      });
    } else if (ignored.has(name) && filesWithReleasedBumps.has(file)) {
      problems.push({
        file,
        name,
        reason:
          "matches `ignore` in .changeset/config.json and shares a changeset with a released package",
      });
    } else if (!pkg.hasVersion && filesWithReleasedBumps.has(file)) {
      problems.push({
        file,
        name,
        reason: "has no version and shares a changeset with a released package",
      });
    }
  }
  return problems;
}

function matchesFilesEntry(relative, entry) {
  const pattern = entry.replace(/^!/, "").replace(/\/$/, "");
  if (pattern === ".") return true;
  if (!/[*?{}[\]]/.test(pattern)) {
    return relative === pattern || relative.startsWith(`${pattern}/`);
  }
  return path.matchesGlob(relative, pattern);
}

function matchesReleaseFiles(relative, pkg) {
  return (
    pkg.releaseFiles.some(
      (entry) => !entry.startsWith("!") && matchesFilesEntry(relative, entry),
    ) &&
    !pkg.releaseFiles.some(
      (entry) => entry.startsWith("!") && matchesFilesEntry(relative, entry),
    )
  );
}

export function isReleaseRelevantPackageFile(file, pkg) {
  const packageRoot = path.posix.dirname(pkg.manifest);
  if (
    pkg.manifest === "packages/cli/package.json" &&
    file.startsWith(`${cloudHarnessTemplate}/`)
  ) {
    const relative = file.slice(cloudHarnessTemplate.length + 1);
    return (
      relative.split("/").every(isCloudHarnessTemplateEntry) &&
      matchesReleaseFiles(file, pkg)
    );
  }
  if (!file.startsWith(`${packageRoot}/`)) return false;

  const relative = file.slice(packageRoot.length + 1);
  if (
    relative === "package.json" ||
    relative.startsWith("dist/") ||
    (!relative.includes("/") && /\.md$/i.test(relative)) ||
    relative.split("/").some((segment) => TEST_DIRECTORIES.has(segment)) ||
    TEST_FILE.test(relative)
  ) {
    return false;
  }

  return matchesReleaseFiles(relative, pkg);
}

export function findMissingPackageChangesets(
  packages,
  changedFiles,
  bumpedNames,
) {
  const missing = [];
  for (const [name, pkg] of packages) {
    if (bumpedNames.has(name)) continue;
    const files = changedFiles.filter((file) =>
      isReleaseRelevantPackageFile(file, pkg),
    );
    if (files.length > 0) missing.push({ name, files });
  }
  return missing.sort((a, b) => (a.name < b.name ? -1 : 1));
}

function mapEntries(block, map) {
  if (block === null || typeof block !== "object") return {};
  return Object.fromEntries(
    Object.entries(block).flatMap(([key, value]) => {
      const mapped = map(key, value);
      return mapped === undefined ? [] : [[key, mapped]];
    }),
  );
}

function publishedManifestFields(manifest, workspacePackageNames) {
  const fields = {};
  for (const [key, value] of Object.entries(manifest)) {
    if (
      RELEASE_REWRITTEN_KEYS.has(key) ||
      CONSUMER_INERT_KEYS.has(key) ||
      DEPENDENCY_KEYS.has(key) ||
      key === "scripts"
    ) {
      continue;
    }
    fields[key] = value;
  }
  for (const key of DEPENDENCY_KEYS) {
    fields[key] = mapEntries(manifest[key], (dependency, range) =>
      workspacePackageNames.has(dependency) ? RELEASE_MANAGED_RANGE : range,
    );
  }
  fields.scripts = mapEntries(manifest.scripts, (script, command) =>
    CONSUMER_RUN_SCRIPTS.has(script) ? command : undefined,
  );
  return fields;
}

export function findChangedManifestFields(base, head, workspacePackageNames) {
  const before = publishedManifestFields(base ?? {}, workspacePackageNames);
  const after = publishedManifestFields(head ?? {}, workspacePackageNames);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) =>
      DEPENDENCY_KEYS.has(key)
        ? !isDeepStrictEqual(before[key], after[key])
        : JSON.stringify(before[key]) !== JSON.stringify(after[key]),
    )
    .sort();
}

const FOLLOWED_RANGE_KEYS = [...DEPENDENCY_KEYS, "devDependencies"];

// `versions` maps each workspace package to its version before and after the
// diff. The edit follows a release when undoing `<old>` to `<new>` range moves
// onto versions raised in the same diff gives the old manifest back.
export function followsRelease(base, head, versions) {
  if (!base || !head) return false;
  const undone = { ...head };
  for (const key of FOLLOWED_RANGE_KEYS) {
    if (!head[key]) continue;
    undone[key] = mapEntries(head[key], (dependency, range) => {
      const before = base[key]?.[dependency];
      const version = versions.get(dependency);
      if (
        typeof before !== "string" ||
        !version?.after ||
        version.before === version.after
      ) {
        return range;
      }
      const operator = /^[\^~]?/.exec(before)[0];
      return range === `${operator}${version.after}` ? before : range;
    });
  }
  return JSON.stringify(undone) === JSON.stringify(base);
}

function starterFollowsRelease(root, forkPoint, headSha, workspacePackages) {
  const manifests = [{ manifest: starterManifest }, ...workspacePackages];
  const before = readManifestsAt(root, forkPoint, manifests);
  const after = readManifestsAt(root, headSha, manifests);
  const versions = new Map();
  for (const { manifest } of workspacePackages) {
    const head = after.get(manifest);
    const base = before.get(manifest);
    if (!head?.name || base?.name !== head.name) continue;
    versions.set(head.name, { before: base.version, after: head.version });
  }
  return followsRelease(
    before.get(starterManifest),
    after.get(starterManifest),
    versions,
  );
}

function readManifestsAt(root, ref, packages) {
  const tree = execFileSync(
    "git",
    ["ls-tree", "-r", "-z", "--name-only", ref],
    {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const treeFiles = new Set(tree.split("\0"));
  const files = packages
    .map((pkg) => pkg.manifest)
    .filter((file) => treeFiles.has(file));
  const manifests = new Map();
  if (!files.length) return manifests;

  const batch = execFileSync(
    "git",
    ["cat-file", "-z", "--batch=%(objecttype) %(objectsize)"],
    {
      cwd: root,
      input: files.map((file) => `${ref}:${file}\0`).join(""),
      // Git frames each blob with a type/size line and a trailing newline.
      maxBuffer: files.length * (MAX_MANIFEST_BYTES + 64),
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  let offset = 0;
  for (const file of files) {
    const newline = batch.indexOf(10, offset);
    const header = batch.toString("utf8", offset, newline);
    const match = /^blob (\d+)$/.exec(header);
    if (!match) throw new Error(`Could not read manifest ${ref}:${file}.`);
    const size = Number(match[1]);
    if (size > MAX_MANIFEST_BYTES)
      throw new Error(
        `Manifest ${ref}:${file} exceeds ${MAX_MANIFEST_BYTES} bytes.`,
      );
    const end = newline + 1 + size;
    manifests.set(file, JSON.parse(batch.toString("utf8", newline + 1, end)));
    offset = end + 1;
  }
  return manifests;
}

function gitFailure(error) {
  const stderr = String(error.stderr ?? "").trim();
  return { error: stderr.split("\n").at(-1) || error.message };
}

export function runChangedPackageCheck(root, baseSha, headSha) {
  let forkPoint;
  let changedFiles;
  try {
    ({ forkPoint, files: changedFiles } = committedRangeChangedFiles(
      root,
      baseSha,
      headSha,
    ));
  } catch (error) {
    return gitFailure(error);
  }

  const workspacePackages = readWorkspacePackages(root);
  const { isSkipped } = packageSkipRules(
    workspacePackages,
    readSkipRules(readJson(path.join(root, ".changeset", "config.json"))),
  );
  const packages = new Map(
    [...workspacePackages].filter(([name, pkg]) => !isSkipped(name, pkg)),
  );
  const releasable = [...packages.values()];
  let sourceFiles = changedFiles.filter((file) =>
    releasable.some((pkg) => isReleaseRelevantPackageFile(file, pkg)),
  );
  if (sourceFiles.includes(starterManifest)) {
    try {
      if (
        starterFollowsRelease(root, forkPoint, headSha, [
          ...workspacePackages.values(),
        ])
      ) {
        sourceFiles = sourceFiles.filter((file) => file !== starterManifest);
      }
    } catch (error) {
      return gitFailure(error);
    }
  }
  const changedPaths = new Set(changedFiles);
  const changesetFiles = pendingChangesets(root).filter((file) =>
    changedPaths.has(`.changeset/${file}`),
  );
  const changesets = readChangesetBumps(root, changesetFiles);
  const bumpedNames = new Set(
    changesets.bumps
      .filter(({ bump }) => BUMP_VALUES.has(bump))
      .map(({ name }) => name),
  );

  const missing = new Map(
    findMissingPackageChangesets(packages, sourceFiles, bumpedNames).map(
      ({ name, files }) => [name, { name, files, fields: [] }],
    ),
  );
  const changedManifests = new Set(
    changedFiles.filter((file) => path.posix.basename(file) === "package.json"),
  );
  const unbumpedManifests = [...packages].filter(
    ([name, pkg]) =>
      changedManifests.has(pkg.manifest) && !bumpedNames.has(name),
  );
  if (unbumpedManifests.length > 0) {
    try {
      const headManifests = readManifestsAt(root, headSha, [
        ...workspacePackages.values(),
      ]);
      const workspacePackageNames = new Set();
      for (const manifest of headManifests.values()) {
        if (typeof manifest?.name === "string") {
          workspacePackageNames.add(manifest.name);
        }
      }
      const baseManifests = readManifestsAt(
        root,
        forkPoint,
        unbumpedManifests.map(([, pkg]) => pkg),
      );
      for (const [name, pkg] of unbumpedManifests) {
        const fields = findChangedManifestFields(
          baseManifests.get(pkg.manifest),
          headManifests.get(pkg.manifest),
          workspacePackageNames,
        );
        if (fields.length === 0) continue;
        const entry = missing.get(name);
        if (entry) entry.fields = fields;
        else missing.set(name, { name, files: [], fields });
      }
    } catch (error) {
      return gitFailure(error);
    }
  }

  return {
    changedSourceCount: sourceFiles.length,
    parseErrors: changesets.errors,
    missingChangesets: [...missing.values()].sort((a, b) =>
      a.name < b.name ? -1 : 1,
    ),
  };
}

export function runCheck(root = repoRoot) {
  const packages = readWorkspacePackages(root);
  const rules = readSkipRules(
    readJson(path.join(root, ".changeset", "config.json")),
  );
  const { bumps, errors } = readChangesetBumps(root);
  return {
    packageCount: packages.size,
    parseErrors: errors,
    problems: findUnreleasablePackages(packages, bumps, rules),
  };
}

function reportParseErrors(parseErrors) {
  if (parseErrors.length === 0) return;
  console.error("Changesets that `changeset version` cannot parse:\n");
  for (const { file, line, name, reason } of parseErrors) {
    const at = line === undefined ? file : `${file}:${line}`;
    console.error(`  .changeset/${at}: "${name}" ${reason}`);
  }
  console.error(
    '\nWrite each release as `"<package>": patch` on its own line between `---` fences, with the name quoted, each package once, and every line indented the same way with spaces.',
  );
}

function main() {
  const { packageCount, parseErrors, problems } = runCheck(
    process.env.CHANGESET_CHECK_ROOT,
  );

  reportParseErrors(parseErrors);

  if (problems.length > 0) {
    if (parseErrors.length > 0) console.error("");
    console.error("Changesets name packages that cannot be released:\n");
    for (const { file, name, reason } of problems) {
      console.error(`  .changeset/${file}: "${name}" ${reason}`);
    }
    console.error(
      "\nChangesets refuses a changeset that mixes a skipped package with a released one,",
    );
    console.error(
      "so `changeset version` aborts and every release stays blocked until the line is removed.",
    );
    console.error("\nDrop the offending line from the changeset frontmatter.");
  }

  if (parseErrors.length > 0 || problems.length > 0) process.exit(1);

  console.log(
    `All changeset bumps name releasable workspace packages. (${packageCount} packages scanned)`,
  );
}

function summarize(items) {
  const limit = 5;
  const summary = items.slice(0, limit).join(", ");
  const remaining = items.length - limit;
  return remaining > 0 ? `${summary}, and ${remaining} more` : summary;
}

function describeMissingChangeset({ name, files, fields }) {
  const evidence = [];
  if (files.length > 0) evidence.push(summarize(files));
  if (fields.length > 0) evidence.push(`package.json: ${summarize(fields)}`);
  return `  "${name}" (${evidence.join("; ")})`;
}

function mainChangedPackages() {
  const { BASE_SHA, HEAD_SHA } = process.env;
  if (!BASE_SHA || !HEAD_SHA) {
    console.error(
      "BASE_SHA and HEAD_SHA are required with --changed-packages.",
    );
    process.exit(1);
  }

  const result = runChangedPackageCheck(
    process.env.CHANGESET_CHECK_ROOT ?? repoRoot,
    BASE_SHA,
    HEAD_SHA,
  );
  if ("error" in result) {
    console.error(
      `Could not diff ${BASE_SHA}...${HEAD_SHA}: ${result.error}. Failing instead of skipping changeset validation.`,
    );
    process.exit(1);
  }

  reportParseErrors(result.parseErrors);
  if (result.missingChangesets.length > 0) {
    if (result.parseErrors.length > 0) console.error("");
    console.error("Changed published packages without a changeset:\n");
    for (const missing of result.missingChangesets) {
      console.error(describeMissingChangeset(missing));
    }
    console.error(
      "\nAdd a changeset from this PR that names every changed published package.",
    );
  }
  if (result.parseErrors.length > 0 || result.missingChangesets.length > 0) {
    process.exit(1);
  }

  console.log(
    `All changed published packages have changesets. (${result.changedSourceCount} source files scanned)`,
  );
}

if (isExecutedAsMain(import.meta.url, process.argv[1])) {
  if (hasOption(process.argv.slice(2), "--changed-packages")) {
    mainChangedPackages();
  } else {
    main();
  }
}
