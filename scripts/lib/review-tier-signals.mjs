import {
  areasOf,
  isDecisionPath,
  isGeneratedPath,
  isLowRiskPath,
  isTestPath,
  matchesAny,
  packageOwnerOf,
  parseTitleType,
  PUBLIC_API_AREA,
} from "./review-policy.mjs";

function canonical(value) {
  return JSON.stringify(value, (_key, item) =>
    item !== null && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).toSorted(([a], [b]) => (a < b ? -1 : 1)),
        )
      : item,
  );
}

function majorOf(range) {
  const major = /^[\s^~>=v]*(\d+)/.exec(range)?.[1];
  return major === undefined ? null : Number(major);
}

function majorsOf(range) {
  const majors = range
    .split("||")
    .map(majorOf)
    .filter((major) => major !== null);
  return majors.length === 0
    ? null
    : [...new Set(majors)].toSorted((a, b) => a - b).join(",");
}

// Scripts a package manager runs on its own during install, pack or publish.
const lifecycleScripts = [
  "pnpm:devPreinstall",
  "preinstall",
  "install",
  "postinstall",
  "preprepare",
  "prepare",
  "postprepare",
  "prepublish",
  "prepublishOnly",
  "prepack",
  "postpack",
  "publish",
  "postpublish",
];
// The npm packages live in `packages/` and, for standalone open source tools, `oss/`.
const packageDirectory = /^(?:packages|oss)\/[^/]+\//;
const packageManifests = ["packages/*/package.json", "oss/*/package.json"];

const localSpec = /^(workspace|catalog|file|link):/;
const npmAlias = /^npm:((?:@[^/@\s]+\/)?[^/@\s]+)(?:@|$)/;

// An `npm:` alias resolves from the package it names, so only a new target is a
// new source. No registry range or tag contains `:` or `/`, so any other spec
// with one (git, ssh, URL, hosted shorthand, path) counts as a whole.
function dependencySource(spec) {
  const trimmed = spec.trim();
  if (localSpec.test(trimmed)) return undefined;
  const alias = npmAlias.exec(trimmed);
  if (alias) return `npm:${alias[1]}`;
  return /[:/]/.test(trimmed) ? trimmed : undefined;
}
const dependencyFields = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
  "overrides",
  "resolutions",
];

function* stringLeaves(value, keys) {
  if (typeof value === "string") {
    yield [keys, value];
  } else if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      yield* stringLeaves(item, [...keys, key]);
    }
  }
}

function* dependencySpecs(manifest) {
  if (manifest === null || typeof manifest !== "object") return;
  for (const field of dependencyFields) {
    yield* stringLeaves(manifest[field], [field]);
  }
}

function changesInstallPolicy(lines) {
  const topLevelKey = /^(['"]?)([^\s'"#].*?)\1:(?:\s|$)/;
  const packageName = /(?:@[\w.-]+\/)?[\w.-]+/;
  const exactVersion =
    /(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*)?(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?/;
  const rangeVersion =
    /(?:\d+|x|\*)(?:\.(?:\d+|x|\*)){0,2}(?:-[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?/;
  const overrideKey = /(?:[^\s:'"\\{}[\],#]+|'[^'\\]+'|"[^"\\]+")/;
  const override = new RegExp(
    `^ +${overrideKey.source}: +(?:[~^]|[<>]=?|=)? *${rangeVersion.source}(?:(?: +(?:- +)?| *\\|\\| *)(?:[~^]|[<>]=?|=)? *${rangeVersion.source})*(?: +#.*)? *$`,
  );
  const build = new RegExp(
    `^ +(['"]?)(${packageName.source})@(${exactVersion.source})\\1: +(true|false)(?: +#.*)? *$`,
  );
  const exclusion = new RegExp(
    `^ *- +(['"]?)${packageName.source}@${exactVersion.source}\\1(?: +#.*)? *$`,
  );
  let section;
  const builds = { "+": [], "-": [] };

  for (const line of lines) {
    if (line.startsWith("@@")) {
      const context = /^@@.*?@@ ?(.*)$/.exec(line)?.[1] ?? "";
      section = topLevelKey.exec(context)?.[2];
      continue;
    }
    if (
      /^(?:\+\+\+|---) (?:[ab]\/pnpm-workspace\.yaml|\/dev\/null)$/.test(line)
    ) {
      continue;
    }
    const side = line[0];
    if (side !== "+" && side !== "-" && side !== " ") continue;
    const text = line.slice(1);
    const key = topLevelKey.exec(text)?.[2];
    if (key !== undefined) {
      if (side !== " ") return true;
      section = key;
    }
    if (side === " " || /^\s*(?:#.*)?$/.test(text)) continue;
    if (section === "overrides" && override.test(text)) {
      continue;
    }
    if (section === "allowBuilds") {
      const entry = build.exec(text);
      if (entry) {
        const [, , name, version, value] = entry;
        builds[side].push({ name, version, value });
        continue;
      }
    }
    if (
      (section === "minimumReleaseAgeExclude" ||
        section === "trustPolicyExclude") &&
      exclusion.test(text)
    ) {
      continue;
    }
    return true;
  }

  const names = new Set(
    [...builds["+"], ...builds["-"]].map(({ name }) => name),
  );
  return [...names].some((name) => {
    const added = builds["+"].filter((entry) => entry.name === name);
    const removed = builds["-"].filter((entry) => entry.name === name);
    const removedVersions = new Set(removed.map(({ version }) => version));
    return (
      added.some(({ version }) => removedVersions.has(version)) ||
      ["true", "false"].some(
        (value) =>
          added.filter((entry) => entry.value === value).length !==
          removed.filter((entry) => entry.value === value).length,
      )
    );
  });
}

export function computeTier(input, policy) {
  const type = parseTitleType(policy, input.title);
  const reasons = new Map();
  const failures = [];
  const areas = new Set();
  const packages = new Set();
  const signalOwners = new Set();
  let hasUnownedSignal = false;
  let hasOwnedApiSignal = false;
  let sourceLines = 0;

  const addReason = (tier, code, detail, ownedPath) => {
    const reason = { tier, code, detail };
    reasons.set(JSON.stringify(reason), reason);
    if (tier < 2) return;
    const owner = ownedPath && packageOwnerOf(policy, ownedPath);
    if (owner) signalOwners.add(owner.id);
    else hasUnownedSignal = true;
  };
  const addApiReason = (tier, code, detail, ownedPath) => {
    addReason(tier, code, detail, ownedPath);
    if (packageOwnerOf(policy, ownedPath)) hasOwnedApiSignal = true;
    else areas.add(PUBLIC_API_AREA);
  };
  const isSourcePath = (file) =>
    !isTestPath(policy, file) &&
    !isGeneratedPath(policy, file) &&
    !isLowRiskPath(policy, file);

  for (const file of input.files) {
    const paths = [file.path];
    if (file.status === "renamed" && file.previousPath) {
      paths.push(file.previousPath);
    }
    for (const path of paths) {
      const fileAreas = areasOf(policy, path);
      if (isDecisionPath(policy, path)) {
        addReason(3, "decision-path", path);
      } else if (fileAreas.length > 0) {
        const code = fileAreas.some((area) => matchesAny(path, area.paths))
          ? "contract-area"
          : "contract-docs";
        addReason(2, code, path, path);
      } else if (/\.(?:tgz|tar\.gz|tar)$/i.test(path)) {
        addReason(3, "unowned-archive", path, path);
      } else if (isLowRiskPath(policy, path)) {
        addReason(0, "low-risk-path", path);
      } else if (isTestPath(policy, path)) {
        addReason(
          file.deletions === 0 ? 0 : 1,
          file.deletions === 0 ? "test-addition" : "test-change",
          path,
        );
      } else {
        addReason(1, "source", path);
      }
      for (const area of fileAreas) {
        if (area.id === PUBLIC_API_AREA && packageOwnerOf(policy, path)) {
          hasOwnedApiSignal = true;
        } else {
          areas.add(area.id);
        }
      }
    }

    if (isSourcePath(file.path)) {
      sourceLines += file.additions + file.deletions;
      const packageDir = packageDirectory.exec(file.path)?.[0];
      if (packageDir) packages.add(packageDir.slice(0, -1));
    }

    // A manifest renamed in from another directory is a new package path too.
    if (
      (file.status === "added" ||
        (file.status === "renamed" &&
          typeof file.previousPath === "string" &&
          file.previousPath !== file.path)) &&
      matchesAny(file.path, packageManifests, { dot: false })
    ) {
      addReason(3, "new-package", file.path);
    }

    const lines = file.patch?.split("\n") ?? [];
    const added = lines.filter(
      (line) => line.startsWith("+") && !line.startsWith("+++"),
    );
    const removed = lines.filter(
      (line) => line.startsWith("-") && !line.startsWith("---"),
    );
    if (
      packageDirectory.test(file.path) &&
      !isTestPath(policy, file.path) &&
      added.some((line) => line.includes("@deprecated"))
    ) {
      addApiReason(2, "deprecation", file.path, file.path);
    }
    if (
      file.path.startsWith(".github/workflows/") &&
      (file.patch === null ||
        [...added, ...removed].some((line) =>
          /^\s*permissions:|^\s*[a-z-]+:\s*(read|write|none)\s*(#.*)?$|\bsecrets\s*[.:[)]|[(,]\s*secrets\b|\b(pull_request_target|workflow_run|issue_comment|pull_request_review_comment|discussion_comment|repository_dispatch)\b|^\s*(-\s*)?(issues|discussion)\s*(:|$)|^\s*on\s*:.*\b(issues|discussion)\b/.test(
            line.slice(1),
          ),
        ))
    ) {
      addReason(3, "ci-permissions", file.path);
    }
    if (
      [file.path, file.previousPath].some(
        (path) => path?.split("/").at(-1) === "pnpm-workspace.yaml",
      ) &&
      (file.status === "removed" ||
        file.status === "renamed" ||
        file.patch === null ||
        changesInstallPolicy(lines))
    ) {
      addReason(3, "install-policy", file.path);
    }
    if (
      type === "refactor" &&
      isTestPath(policy, file.path) &&
      ((file.patch === null && file.deletions > 0) ||
        removed.some((line) => /\b(expect|assert)\b/.test(line)))
    ) {
      failures.push({
        code: "refactor-changes-assertions",
        detail: file.path,
        override: "type",
      });
    }
  }

  if (input.files.length === 0) addReason(1, "no-files", "No changed files");
  // The pull request files API stops at a fixed number of files. A list
  // shorter than the pull request's own count could leave out any path, so
  // the result cannot be trusted and the check fails.
  const countValid =
    Number.isInteger(input.changedFiles) && input.changedFiles >= 0;
  if (
    input.changedFiles !== undefined &&
    !(countValid && input.files.length >= input.changedFiles)
  ) {
    failures.push({
      code: "files-incomplete",
      detail: `${input.files.length} of ${countValid ? input.changedFiles : "an unknown number of"}`,
      override: null,
    });
  }
  if (input.labels.includes(policy.labels.behaviorChange)) {
    addReason(3, "behavior-change-label", policy.labels.behaviorChange);
  }

  for (const { file, diff } of input.apiSurface) {
    for (const entry of diff.entriesAdded) {
      addApiReason(3, "entry-point-added", `${file}: ${entry}`, file);
    }
    for (const entry of diff.entriesRemoved) {
      addApiReason(3, "entry-point-removed", `${file}: ${entry}`, file);
    }
    for (const [entry, names] of Object.entries(diff.exportsRemoved)) {
      for (const name of names) {
        addApiReason(3, "export-removed", `${file}: ${entry} ${name}`, file);
      }
    }
    for (const { entry, name } of diff.declarationsChanged) {
      addApiReason(2, "declaration-changed", `${file}: ${entry} ${name}`, file);
    }
    for (const [entry, names] of Object.entries(diff.exportsAdded)) {
      for (const name of names) {
        addApiReason(2, "export-added", `${file}: ${entry} ${name}`, file);
      }
    }
    if (type === "refactor" && diff.changed) {
      failures.push({
        code: "refactor-changes-api",
        detail: file,
        override: "type",
      });
    }
  }

  for (const { path, diff } of input.exportsDiffs) {
    for (const entry of diff.added) {
      addApiReason(3, "entry-point-added", `${path}: ${entry}`, path);
    }
    for (const entry of diff.removed) {
      addApiReason(3, "entry-point-removed", `${path}: ${entry}`, path);
    }
    for (const entry of diff.changed) {
      addApiReason(2, "exports-map-changed", `${path}: ${entry}`, path);
    }
    if (type === "refactor") {
      failures.push({
        code: "refactor-changes-exports",
        detail: path,
        override: "type",
      });
    }
  }

  for (const path of input.invalidManifests) {
    failures.push({ code: "manifest-invalid", detail: path, override: null });
  }

  for (const { path, base, head } of input.manifests) {
    if (head !== null) {
      for (const name of lifecycleScripts) {
        const script = head.scripts?.[name];
        if (script !== undefined && script !== base?.scripts?.[name]) {
          addReason(3, "lifecycle-script", `${path}: scripts.${name}`, path);
        }
      }
      const baseSources = new Map(
        [...dependencySpecs(base)].map(([keys, spec]) => [
          JSON.stringify(keys),
          dependencySource(spec),
        ]),
      );
      for (const [keys, spec] of dependencySpecs(head)) {
        const source = dependencySource(spec);
        if (
          source !== undefined &&
          baseSources.get(JSON.stringify(keys)) !== source
        ) {
          addReason(3, "dependency-source", `${path}: ${keys.join(".")}`, path);
        }
      }
    }
    if (
      !matchesAny(path, packageManifests, { dot: false }) ||
      base === null ||
      head === null
    ) {
      continue;
    }
    const baseDependencies = new Set(
      ["dependencies", "peerDependencies", "optionalDependencies"].flatMap(
        (field) => Object.keys(base[field] ?? {}),
      ),
    );
    for (const field of [
      "dependencies",
      "peerDependencies",
      "optionalDependencies",
    ]) {
      for (const name of Object.keys(head[field] ?? {})) {
        if (!baseDependencies.has(name)) {
          addReason(3, "new-runtime-dependency", `${path}: ${name}`, path);
        }
      }
    }
    let peerHead = head.peerDependencies;
    for (const field of ["dependencies", "peerDependencies"]) {
      for (const [name, range] of Object.entries(head[field] ?? {})) {
        if (!Object.hasOwn(base[field] ?? {}, name)) continue;
        const baseMajor = majorsOf(base[field][name]);
        const headMajor = majorsOf(range);
        if (
          baseMajor !== null &&
          headMajor !== null &&
          baseMajor !== headMajor
        ) {
          addReason(3, "upstream-major", `${path}: ${field}.${name}`, path);
          if (field === "peerDependencies") {
            peerHead = { ...peerHead, [name]: base[field][name] };
          }
        }
      }
    }
    for (const field of ["peerDependencies", "engines", "sideEffects", "bin"]) {
      const headValue = field === "peerDependencies" ? peerHead : head[field];
      if (canonical(base[field]) !== canonical(headValue)) {
        addApiReason(2, "manifest-contract-field", `${path}: ${field}`, path);
      }
    }
  }

  if (type === null) {
    failures.push({
      code: "unknown-type",
      detail: input.title,
      override: null,
    });
  }
  if (type === "refactor" && packages.size >= 2) {
    addReason(3, "cross-package-refactor", [...packages].join(", "));
  }

  const resultReasons = [...reasons.values()];
  const tier = resultReasons.reduce(
    (highest, reason) => Math.max(highest, reason.tier),
    0,
  );
  if (
    policy.sizeCap.tiers.includes(tier) &&
    sourceLines > policy.sizeCap.sourceLines
  ) {
    failures.push({
      code: "size-cap",
      detail: `${sourceLines} source lines exceed the ${policy.sizeCap.sourceLines} line cap`,
      override: "size",
    });
  }

  const ownedPackages =
    areas.size === 0 && !hasUnownedSignal ? [...signalOwners].toSorted() : [];
  if (ownedPackages.length === 0 && hasOwnedApiSignal) {
    areas.add(PUBLIC_API_AREA);
  }

  return {
    tier,
    type,
    areas: policy.areas
      .filter((area) => areas.has(area.id))
      .map((area) => area.id),
    ownedPackages,
    reasons: resultReasons,
    failures,
    sourceLines,
  };
}

// The paths among `files` behind a reason above T0, which an approval of an
// earlier commit never covered.
export function pathsAboveT0(files, policy) {
  if (files.length === 0) return [];
  const { reasons } = computeTier(
    {
      title: "",
      labels: [],
      files,
      apiSurface: [],
      manifests: [],
      invalidManifests: [],
      exportsDiffs: [],
    },
    policy,
  );
  const paths = new Set(
    reasons.filter((reason) => reason.tier > 0).map((reason) => reason.detail),
  );
  // The comparison has no manifest contents, so the install-script and
  // dependency-source signals cannot run here. Any changed package.json stays
  // above T0 so an approval never carries over a new postinstall or alias.
  for (const file of files) {
    for (const path of [file.path, file.previousPath]) {
      if (path && /(^|\/)package\.json$/.test(path)) paths.add(path);
    }
  }
  return [...paths].toSorted();
}
