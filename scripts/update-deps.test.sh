#!/usr/bin/env bash
set -euo pipefail

fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT
mkdir -p "$fixture"/{scripts,bin,examples/with-expo,old,new}
cp "$(dirname "$0")/update-deps.sh" "$fixture/scripts/"
cd "$fixture"
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
git init -q

echo '{"name":"fixture","private":true}' > package.json
printf 'packages:\n  - examples/*\noffline: true\n' > pnpm-workspace.yaml
echo '{"name":"example","dependencies":{"react-native":"link:../../old"},"devDependencies":{"@react-native/metro-config":"link:../../old"}}' > examples/with-expo/package.json
git add package.json examples/with-expo/package.json pnpm-workspace.yaml

cat > bin/npx <<'EOF'
#!/bin/sh
case "$1" in
  taze) exit 0 ;;
  expo) node -e '
    const manifest = require("./package.json");
    manifest.dependencies["react-native"] = "link:../../new";
    require("node:fs").writeFileSync("package.json", JSON.stringify(manifest));
  ' ;;
  *) exit 1 ;;
esac
EOF
chmod +x bin/npx
echo 'touch changeset-step' > scripts/generate-deps-changeset.sh

export CI=true PATH="$fixture/bin:$PATH"
bash scripts/update-deps.sh
test -f changeset-step
grep -Fq "link:../../new" pnpm-lock.yaml
pnpm install --frozen-lockfile --offline
