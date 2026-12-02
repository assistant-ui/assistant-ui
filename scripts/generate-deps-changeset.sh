#!/usr/bin/env bash
# Generate a changeset for dependency updates.
# Detects which published packages had their package.json modified since the branch left origin/main (committed, staged and unstaged) and writes a changeset with patch bumps for each.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

# A rerun on top of an existing dependency branch must diff against the fork point, because the earlier runs' manifest changes are already committed.
if ! base=$(git merge-base HEAD origin/main 2>/dev/null); then
  echo "Cannot find where this branch left origin/main; fetch origin/main (and unshallow a shallow clone) first." >&2
  exit 1
fi

# A rerun replaces the changeset an earlier run on this branch wrote instead of adding a second one, and removes it when nothing is left to release.
changeset_file=""
for file in "$REPO_ROOT"/.changeset/*.md; do
  [ -f "$file" ] || continue
  git cat-file -e "$base:.changeset/$(basename "$file")" 2>/dev/null && continue
  if [ "$(tail -n 1 "$file")" = "chore: update dependencies" ]; then
    changeset_file="$file"
    break
  fi
done

drop_stale_changeset() {
  if [ -n "$changeset_file" ]; then
    rm -f "$changeset_file"
    echo "Removed .changeset/$(basename "$changeset_file"), which an earlier run wrote."
  fi
}

changed_pkgjsons=$(git diff --name-only "$base" -- '**/package.json' 'package.json' 2>/dev/null || true)
if [ -z "$changed_pkgjsons" ]; then
  echo "No package.json changes detected."
  drop_stale_changeset
  exit 0
fi

# Collect published package names from modified package.json files
packages=()
add_package() {
  if [ ${#packages[@]} -gt 0 ]; then
    for existing in "${packages[@]}"; do
      [ "$existing" = "$1" ] && return
    done
  fi
  packages+=("$1")
}

while IFS= read -r file; do
  [ -z "$file" ] && continue
  filepath="$REPO_ROOT/$file"
  [ -f "$filepath" ] || continue

  is_private=$(node -e "const p=require('$filepath'); console.log(p.private === true ? 'true' : 'false')")
  if [ "$is_private" = "true" ]; then
    bundled_name=$(node --input-type=module -e "
import { isReleaseRelevantPackageFile, readWorkspacePackages } from './scripts/check-changesets.mjs';
const [root, file] = process.argv.slice(1);
const match = [...readWorkspacePackages(root)].find(([, pkg]) =>
  !pkg.isPrivate && pkg.hasVersion && isReleaseRelevantPackageFile(file, pkg),
);
console.log(match?.[0] ?? '');
" "$REPO_ROOT" "$file")
    [ -z "$bundled_name" ] && continue
    add_package "$bundled_name"
    continue
  fi

  # Get package name
  name=$(node -e "console.log(require('$filepath').name || '')")
  [ -z "$name" ] && continue

  # Edits the release handles itself (devDependencies, version, workspace ranges) release nothing, per the Changeset Semver Check.
  consumer_fields=$({ git show "$base:$file" 2>/dev/null || true; } | node --input-type=module -e "
import { readFileSync } from 'node:fs';
import { findChangedManifestFields, readWorkspacePackages } from './scripts/check-changesets.mjs';
const before = readFileSync(0, 'utf8');
const after = JSON.parse(readFileSync('$filepath', 'utf8'));
const names = new Set(readWorkspacePackages('$REPO_ROOT').keys());
console.log(findChangedManifestFields(before ? JSON.parse(before) : null, after, names).length);
")
  [ "$consumer_fields" = "0" ] && continue

  add_package "$name"
done <<< "$changed_pkgjsons"

if [ ${#packages[@]} -eq 0 ]; then
  echo "No published packages were modified."
  drop_stale_changeset
  exit 0
fi

if [ -z "$changeset_file" ]; then
  slug=$(node -e "
const adj=['bright','calm','cool','dull','fair','fast','flat','fond','free','full','glad','gold','good','gray','half','hard','high','holy','huge','just','keen','kind','last','lean','left','long','loud','main','mild','neat','nice','bold','pale','past','pink','poor','pure','rare','raw','rich','ripe','rude','safe','same','shy','slim','slow','soft','some','sure','tall','thin','tiny','true','ugly','vast','warm','weak','wide','wild','wise','worn','zero'];
const noun=['ants','bats','bees','bugs','cats','cows','cups','dogs','dots','eels','eggs','elms','emus','fans','figs','fish','foes','fox','gems','hats','hens','ices','inks','jams','jars','jets','keys','kits','laws','maps','mice','moms','nets','nuts','oaks','orbs','owls','pans','peas','pens','pigs','pins','pots','rats','rays','rods','rugs','seas','suns','teas','toys','urns','vans','wars','yaks','zoos'];
const verb=['add','aim','ask','beg','bid','bow','buy','cry','cut','dig','dip','eat','end','eye','fan','fit','fix','fly','get','gig','gum','hid','hug','jam','jog','kid','lay','let','lie','log','mix','nap','nod','own','pay','peg','pet','pin','pop','put','ran','rip','rob','rot','rub','run','saw','set','sew','sit','sly','tap','try','tug','use','vow','wag','win','yap','zip'];
const r=a=>a[Math.floor(Math.random()*a.length)];
console.log(r(adj)+'-'+r(noun)+'-'+r(verb));
")

  changeset_file="$REPO_ROOT/.changeset/${slug}.md"
fi

# Build changeset content
{
  echo "---"
  for pkg in "${packages[@]}"; do
    echo "\"$pkg\": patch"
  done
  echo "---"
  echo ""
  echo "chore: update dependencies"
} > "$changeset_file"

echo "Wrote changeset: .changeset/$(basename "$changeset_file") (${#packages[@]} packages)"
printf "  %s\n" "${packages[@]}"
