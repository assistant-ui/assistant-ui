#!/usr/bin/env bash
# Update every workspace dependency, re-pin the Expo SDK modules, then regenerate
# the lockfile and the changeset.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

EXPO_MANIFEST="examples/with-expo/package.json"
expo_manifest_backup="$(mktemp)"
expo_matrix_backup="$(mktemp)"
install_log="$(mktemp)"
workspace_backup=""
expo_repin_skipped=0
run_completed=0

# Copies a step's stderr into the install log on its way to the terminal. stdout is
# left alone so the Expo CLI still sees a TTY.
run_logged() {
  { "$@" 2>&1 1>&3 3>&- | tee -a "$install_log" >&2; } 3>&1
}

# pnpm refuses a release that lost the trusted publishing or provenance an earlier
# release had (`trustPolicy` in pnpm-workspace.yaml). Its message wraps wherever the
# terminal width falls, so the two words match with anything between them. grep reads
# to the end rather than quitting early, which would fail `tr` under pipefail.
trust_downgraded() {
  tr '\n' ' ' <"$install_log" | grep -Ei 'trust[^[:alpha:]]+downgrade' >/dev/null
}

# Waiting never clears a trust downgrade, so it gets its own remedy instead of the
# release-age advice below.
report_trust_downgrade() {
  trust_downgraded || return 0
  # pnpm names it as `trust downgrade for "name@version"`; a wrap can split the name,
  # and package names hold no whitespace, so the whitespace is dropped.
  local flagged
  flagged="$(tr '\n' ' ' <"$install_log" |
    grep -oEi 'trust[^[:alpha:]]+downgrade[[:space:]]+for[[:space:]]+"[^"]+"' |
    sed -E 's/^[^"]*"//; s/"$//; s/[[:space:]]//g' | sort -u || true)"
  echo "" >&2
  echo "pnpm refused a release that lost the trusted publishing or provenance an earlier" >&2
  echo "release had. Its evidence against the update-deps skill's trust rule:" >&2
  if [ -n "$flagged" ]; then
    # shellcheck disable=SC2086 # one name@version per word
    node scripts/trust-evidence.mjs $flagged >&2 || true
  else
    echo "(no release name found in the log; run \`pnpm trust-evidence <name@version>\`)" >&2
  fi
  echo "" >&2
  echo "If it passes, add its exact name@version to trustPolicyExclude in" >&2
  echo "pnpm-workspace.yaml, restore the manifests and lockfile, and rerun with" >&2
  echo "\`bash scripts/update-deps.sh\`: \`pnpm deps:update\` first installs the old lockfile," >&2
  echo "which prunes the new entry. A release that fails the rule is held instead." >&2
  return 0
}

# Runs right after taze, and from the EXIT trap when taze fails partway, so a rerun never
# starts from rewritten overrides. Clearing the variable keeps the trap from undoing what
# pnpm writes to the file later.
restore_workspace() {
  [ -n "$workspace_backup" ] || return 0
  cp "$workspace_backup" pnpm-workspace.yaml
  rm -f "$workspace_backup"
  workspace_backup=""
}

# The restore fires on any pre-install failure, including one an unrelated package
# caused, and whatever failed usually kills the run again at the final install. The
# report has to survive that, or the manifest comes back reverted with no reason.
report_expo_repin() {
  [ "$expo_repin_skipped" -ne 0 ] || return 0
  echo "" >&2
  echo "The Expo repin did not run, so the Expo-managed entries in $EXPO_MANIFEST" >&2
  echo "kept their previous versions. Rerun once the blocking release has aged." >&2
  if [ "$run_completed" -ne 0 ]; then
    echo "Everything else in this run is complete." >&2
  fi
  return 0
}
trap 'restore_workspace; report_trust_downgrade; report_expo_repin; rm -f "$expo_manifest_backup" "$expo_matrix_backup" "$install_log"' EXIT
cp "$EXPO_MANIFEST" "$expo_manifest_backup"

# The wipe below removes the installed SDK matrix, and the restore runs on the path
# where the install that would have brought it back is what failed.
# shellcheck disable=SC2016 # the JS body must not be expanded by the shell
node -e '
  const fs = require("node:fs");
  const [projectDir, out] = process.argv.slice(1);
  try {
    fs.copyFileSync(require.resolve("expo/bundledNativeModules.json", { paths: [projectDir] }), out);
  } catch {}
' examples/with-expo "$expo_matrix_backup"

# The version-scoped overrides in pnpm-workspace.yaml (`undici@>=7.0.0 <7.30.2`) are
# security floors for one major. taze would raise their targets across majors and force
# every consumer of the old major onto the new one. taze 21.4 matches --exclude against
# the bare package name, so no filter can name those keys; the file is put back instead.
# A lookup that times out leaves its package unbumped, and taze's default is 5 seconds.
workspace_snapshot="$(mktemp)"
cp pnpm-workspace.yaml "$workspace_snapshot"
workspace_backup="$workspace_snapshot"
npx taze major -f -w -r --request-timeout 30000
restore_workspace

# Two kinds of entry go back to their committed range after taze. An alias named for a
# major (`"react-v18": "npm:react@^18.3.1"`, `typescript-7`) exists to test that major,
# but taze raises the aliased package to its newest one; the fresh resolve below still
# installs that major's newest release. A range on another workspace package moves with
# the release, and raising a floor on tap or store installs a second copy beside the host's.
# shellcheck disable=SC2016 # the JS body must not be expanded by the shell
git ls-files -z -- '*/package.json' 'package.json' | xargs -0 node -e '
  const fs = require("node:fs");
  const { execFileSync } = require("node:child_process");
  const majorOf = (spec) => /^npm:(?:@[^/]+\/)?[^@]+@[\^~]?(\d+)/.exec(spec ?? "")?.[1];
  const manifestPaths = process.argv.slice(1);
  const manifests = new Map(manifestPaths.map((path) => [path, JSON.parse(fs.readFileSync(path, "utf8"))]));
  const workspaceNames = new Set([...manifests.values()].map((manifest) => manifest.name).filter(Boolean));
  for (const [manifestPath, manifest] of manifests) {
    let committed;
    let changed = false;
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      for (const [name, spec] of Object.entries(manifest[field] ?? {})) {
        const aliasMajor = /-v?(\d+)$/.exec(name)?.[1];
        const aliasMoved = aliasMajor !== undefined && majorOf(spec) !== undefined && majorOf(spec) !== aliasMajor;
        const workspaceRange = workspaceNames.has(name) && !spec.startsWith("workspace:");
        if (!aliasMoved && !workspaceRange) continue;
        try {
          committed ??= JSON.parse(execFileSync("git", ["show", `HEAD:${manifestPath}`], { encoding: "utf8" }));
        } catch {
          committed = {};
        }
        const previous = committed[field]?.[name];
        if (previous === undefined || previous === spec) continue;
        if (aliasMoved && majorOf(previous) !== aliasMajor) continue;
        manifest[field][name] = previous;
        changed = true;
      }
    }
    if (changed) fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  }
'

# The tracked manifests name exactly this checkout's packages. A repository-wide
# `find` also reaches into any git worktree checked out under the repository and
# wipes a tree another session is using.
git ls-files -z -- '*/package.json' 'package.json' | while IFS= read -r -d '' manifest; do
  rm -rf "$(dirname "$manifest")/node_modules"
done
rm -f pnpm-lock.yaml

# `expo install --fix` compares the versions resolved in `node_modules` against the
# SDK matrix, so the manifest taze just wrote is invisible to it until it has been
# installed, and an install that still has the old lockfile to reuse resolves back
# to the versions taze replaced. The resolve therefore has to be the fresh one, and
# it has to happen here rather than after the repin. `expo install --fix` also
# upgrades the expo package itself before it repins anything, so a release inside
# pnpm's minimumReleaseAge window makes either step exit non-zero having applied
# nothing: the floor taze wrote resolves to nothing the age policy allows. Taze's
# Expo bumps are unsanctioned without the repin, so restoring just those entries
# drops them until the release ages, while taze's other bumps in the same manifest
# stand.
if ! run_logged pnpm install --no-frozen-lockfile ||
  ! (cd examples/with-expo && run_logged npx expo install --fix); then
  # Restoring the Expo entries only gets past a release-age block. The final install
  # would hit a trust downgrade again, so stop here and report it.
  if trust_downgraded; then
    exit 1
  fi
  expo_repin_skipped=1
  # shellcheck disable=SC2016 # the JS body must not be expanded by the shell
  node -e '
    const fs = require("node:fs");
    const [backupPath, manifestPath, projectDir, matrixPath] = process.argv.slice(1);
    // The SDK native-module matrix, read rather than hardcoded so the set tracks
    // the SDK. `expo install --fix` also merges relatedPackages from the versions
    // endpoint, which needs the network, so those entries are left to taze. The name
    // pattern covers only the Expo packages and the three Expo pins, so a community
    // react-native-* package comes back only when the matrix keys it.
    const expoFamily = /^(@expo\/.+|expo|expo-.+|react|react-dom|react-native)$/;
    let matrixKeys = new Set();
    try {
      const matrix = fs.statSync(matrixPath).size > 0
        ? matrixPath
        : require.resolve("expo/bundledNativeModules.json", { paths: [projectDir] });
      matrixKeys = new Set(Object.keys(JSON.parse(fs.readFileSync(matrix, "utf8"))));
    } catch {}
    // Union, not a fallback: a package Expo ships in the SDK batch without keying
    // it here would otherwise keep the age-blocked floor and fail the install below.
    const isOwned = (name) => matrixKeys.has(name) || expoFamily.test(name);
    const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      for (const name of Object.keys(manifest[field] ?? {})) {
        if (isOwned(name) && backup[field]?.[name]) {
          manifest[field][name] = backup[field][name];
        }
      }
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  ' "$expo_manifest_backup" "$EXPO_MANIFEST" examples/with-expo "$expo_matrix_backup"
fi

# expo install --fix repins react-native but does not manage the scoped Metro
# package, so align the explicit peer-resolution pin on both success and fallback
# paths after Expo has finished rewriting the manifest.
node -e '
  const fs = require("node:fs");
  const manifestPath = process.argv[1];
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const reactNative = manifest.dependencies?.["react-native"];
  if (reactNative && manifest.devDependencies?.["@react-native/metro-config"]) {
    manifest.devDependencies["@react-native/metro-config"] = reactNative;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  }
' "$EXPO_MANIFEST"

run_logged pnpm install --no-frozen-lockfile
run_logged pnpm dedupe
bash scripts/generate-deps-changeset.sh

run_completed=1

if [ "$expo_repin_skipped" -ne 0 ]; then
  exit 1
fi
