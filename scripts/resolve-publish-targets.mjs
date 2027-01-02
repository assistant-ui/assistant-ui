import fs from "node:fs";
import path from "node:path";

// Packages with a workflow that publishes them as soon as their version on the default branch changes.
const separatelyPublished = new Set(["@assistant-ui/trajectory"]);

export async function resolvePublishTargets({ core }) {
  const fetchNpmMetadata = async (packageName) => {
    const encodedName = encodeURIComponent(packageName);
    const url = `https://registry.npmjs.org/${encodedName}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
      });

      if (response.ok) {
        return await response.json();
      }

      if (response.status === 404) {
        return null;
      }

      throw new Error(`HTTP ${response.status}`);
    } finally {
      clearTimeout(timeout);
    }
  };

  const parseStableSemver = (value) => {
    if (typeof value !== "string") return null;
    const match = value.match(/^(\d+)\.(\d+)\.(\d+)$/);
    if (!match) return null;
    return match.slice(1).map((part) => Number(part));
  };

  const compareStableSemver = (a, b) => {
    const parsedA = parseStableSemver(a);
    const parsedB = parseStableSemver(b);
    if (!parsedA || !parsedB) return null;

    for (let index = 0; index < 3; index += 1) {
      if (parsedA[index] > parsedB[index]) return 1;
      if (parsedA[index] < parsedB[index]) return -1;
    }

    return 0;
  };

  const packageDirs = fs
    .readdirSync("packages", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join("packages", entry.name));

  const prereleasePackages = [];
  const downgradePackages = [];
  const targets = [];
  const workspaceVersions = new Map();
  let releasedManifest = null;
  let packageFound = false;

  for (const dir of packageDirs) {
    const manifestPath = path.join(dir, "package.json");
    if (!fs.existsSync(manifestPath)) continue;

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (manifest.private === true) continue;
    workspaceVersions.set(manifest.name, manifest.version);
    if (process.env.PACKAGE && manifest.name !== process.env.PACKAGE) continue;
    packageFound = true;
    releasedManifest = manifest;

    if (typeof manifest.version !== "string" || manifest.version.length === 0) {
      core.setFailed(`Package ${manifest.name} is missing a version`);
      return;
    }

    if (manifest.version.includes("-")) {
      prereleasePackages.push(`${manifest.name}@${manifest.version}`);
      continue;
    }

    const pkgName = manifest.name;
    const pkgVersion = manifest.version;
    let metadata = null;
    try {
      metadata = await fetchNpmMetadata(pkgName);
    } catch (error) {
      core.setFailed(
        `Failed to query npm metadata for ${pkgName}: ${error.message}`,
      );
      return;
    }

    const latestTag = metadata?.["dist-tags"]?.latest ?? null;
    const hasVersion = Boolean(metadata?.versions?.[pkgVersion]);

    if (latestTag !== null) {
      const comparison = compareStableSemver(pkgVersion, latestTag);
      if (comparison === null) {
        core.setFailed(
          `Unsupported semver for ${pkgName}: local=${pkgVersion} latest=${latestTag}`,
        );
        return;
      }

      if (comparison < 0) {
        if (hasVersion) continue;
        downgradePackages.push(
          `${pkgName} local=${pkgVersion} latest=${latestTag}`,
        );
        continue;
      }
    }

    if (hasVersion) {
      if (latestTag !== pkgVersion) {
        core.warning(
          `${pkgName}@${pkgVersion} is on npm but latest is ${latestTag ?? "unset"}; run: npm dist-tag add ${pkgName}@${pkgVersion} latest --registry https://registry.npmjs.org`,
        );
      }
    } else {
      targets.push({
        name: pkgName,
        version: pkgVersion,
        latestVersion: latestTag,
        dir,
      });
    }
  }

  if (process.env.PACKAGE && !packageFound) {
    core.setFailed(
      `No published workspace package is named ${process.env.PACKAGE}`,
    );
    return;
  }

  if (prereleasePackages.length > 0) {
    core.setFailed(
      `Prerelease versions are not allowed on default-branch releases: ${prereleasePackages.join(", ")}`,
    );
    return;
  }

  if (downgradePackages.length > 0) {
    core.setFailed(
      `Refusing to retag older versions as latest: ${downgradePackages.join(", ")}`,
    );
    return;
  }

  targets.sort((a, b) => a.name.localeCompare(b.name));

  if (process.env.PACKAGE && targets.length === 1) {
    const workspaceDependencies = new Set();
    for (const section of [
      releasedManifest.dependencies,
      releasedManifest.optionalDependencies,
      releasedManifest.peerDependencies,
    ]) {
      for (const [name, range] of Object.entries(section ?? {})) {
        if (range.startsWith("workspace:")) workspaceDependencies.add(name);
      }
    }

    const missing = [];
    for (const name of workspaceDependencies) {
      const version = workspaceVersions.get(name);
      try {
        const metadata = await fetchNpmMetadata(name);
        if (!metadata?.versions?.[version]) missing.push(`${name}@${version}`);
      } catch (error) {
        core.setFailed(
          `Failed to query npm metadata for ${name}: ${error.message}`,
        );
        return;
      }
    }
    if (missing.length > 0) {
      core.warning(
        `${process.env.PACKAGE} waits for the full release, because it needs versions that are not on npm yet: ${missing.join(", ")}`,
      );
      targets.length = 0;
    }
  }

  // A full release that would carry nothing else would only ask for an approval nobody needs to give.
  if (
    !process.env.PACKAGE &&
    targets.every((target) => separatelyPublished.has(target.name))
  ) {
    targets.length = 0;
  }

  if (process.env.PACKAGE && targets.length > 0) {
    if (targets.length !== 1) {
      core.setFailed(`Multiple release targets for ${process.env.PACKAGE}`);
      return;
    }
    const { name, version } = targets[0];
    fs.writeFileSync(
      path.join(process.env.RUNNER_TEMP, "publish-plan.json"),
      JSON.stringify({
        version: 1,
        plan: [
          [{ kind: "publish", name, version, access: "public", tag: "latest" }],
        ],
      }),
    );
  }

  core.info(
    `Targets: ${targets.length === 0 ? "none" : targets.map((target) => `${target.name}@${target.version}`).join(", ")}`,
  );

  core.setOutput("targetCount", String(targets.length));
  core.setOutput("packageDirs", JSON.stringify(packageDirs));
  core.setOutput("targetsJson", JSON.stringify(targets));
}
