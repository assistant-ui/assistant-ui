#!/usr/bin/env node
// Prints the trust evidence for exact npm releases and whether each passes the
// update-deps skill's rule: provenance, or a public upstream tag for that version,
// on the commit its gitHead names when it names one. A bare or v-prefixed tag names
// no package, so it counts only when the package's own package.json on that commit
// carries the release: a monorepo's bare tag can belong to another package.
//
//   node scripts/trust-evidence.mjs [name@version ...]
//
// With no arguments it checks every trustPolicyExclude entry in pnpm-workspace.yaml.
// It exits 1 when a lookup fails, never for a verdict: entries kept on other
// evidence are named in .claude/skills/update-deps/SKILL.md.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isExecutedAsMain } from "./lib/main.mjs";
import { parseWorkspaceList } from "./lib/workspace.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

export function parseSpec(spec) {
  const at = spec.lastIndexOf("@");
  if (at <= 0) throw new Error(`Expected name@version, got "${spec}".`);
  return { name: spec.slice(0, at), version: spec.slice(at + 1) };
}

export function githubRepo(repository) {
  const url = typeof repository === "string" ? repository : repository?.url;
  const match = /github\.com[/:]([^/]+)\/([^/#]+?)(?:\.git)?(?:[/#].*)?$/.exec(
    url ?? "",
  );
  return match ? `${match[1]}/${match[2]}` : null;
}

// The tag shapes upstream repositories use for a package release, the ones that
// name the package first.
export function candidateTags(name, version) {
  const unscoped = name.replace(/^@[^/]+\//, "");
  return [
    ...new Set([
      `${name}@${version}`,
      `${unscoped}@${version}`,
      `${unscoped}-v${version}`,
      `v${version}`,
      version,
    ]),
  ];
}

function isBareTag(tagName, version) {
  return tagName === version || tagName === `v${version}`;
}

export function packageJsonPath(repository) {
  const directory = (repository?.directory ?? "").replace(/^\.?\/*|\/+$/g, "");
  return directory ? `${directory}/package.json` : "package.json";
}

export function judge({ provenance, gitHead, tag }) {
  if (provenance) return { passes: true, reason: "provenance" };
  if (!tag) return { passes: false, reason: "no provenance, no tag" };
  if (tag.mismatch) {
    return {
      passes: false,
      reason: `tag ${tag.name} is not this release: ${tag.mismatch}`,
    };
  }
  if (gitHead && tag.commit !== gitHead) {
    return {
      passes: false,
      reason: `tag ${tag.name} is on ${tag.commit}, not gitHead ${gitHead}`,
    };
  }
  return {
    passes: true,
    reason: gitHead ? `tag ${tag.name} on gitHead` : `tag ${tag.name}`,
  };
}

function githubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try {
    return execFileSync("gh", ["auth", "token"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

async function getJson(fetchImpl, url, headers) {
  const response = await fetchImpl(url, { headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

async function findTag(fetchImpl, repo, manifestPath, name, version, token) {
  const auth = token ? { authorization: `Bearer ${token}` } : {};
  const headers = { accept: "application/vnd.github+json", ...auth };
  const api = `https://api.github.com/repos/${repo}/git`;
  let rejected = null;
  for (const tagName of candidateTags(name, version)) {
    const ref = await getJson(
      fetchImpl,
      `${api}/ref/tags/${tagName.split("/").map(encodeURIComponent).join("/")}`,
      headers,
    );
    if (!ref || Array.isArray(ref)) continue;
    let { type, sha } = ref.object;
    if (type === "tag") {
      sha = (await getJson(fetchImpl, `${api}/tags/${sha}`, headers)).object
        .sha;
    }
    if (isBareTag(tagName, version)) {
      const pkg = await getJson(
        fetchImpl,
        `https://api.github.com/repos/${repo}/contents/${manifestPath.split("/").map(encodeURIComponent).join("/")}?ref=${sha}`,
        { ...auth, accept: "application/vnd.github.raw+json" },
      );
      if (pkg?.name !== name || pkg?.version !== version) {
        rejected ??= {
          name: tagName,
          commit: sha,
          mismatch: pkg
            ? `its ${manifestPath} is ${pkg.name}@${pkg.version}`
            : `it has no ${manifestPath}`,
        };
        continue;
      }
    }
    return { name: tagName, commit: sha };
  }
  return rejected;
}

export async function collectEvidence(
  spec,
  { fetchImpl = fetch, token = "" } = {},
) {
  const { name, version } = parseSpec(spec);
  const manifest = await getJson(
    fetchImpl,
    `https://registry.npmjs.org/${name.replaceAll("/", "%2F")}/${encodeURIComponent(version)}`,
  );
  if (!manifest) throw new Error(`${spec} is not on the npm registry.`);
  const repo = githubRepo(manifest.repository);
  const evidence = {
    spec,
    trustedPublisher: Boolean(manifest._npmUser?.trustedPublisher),
    publisher: manifest._npmUser?.name ?? null,
    provenance: Boolean(manifest.dist?.attestations?.provenance),
    gitHead: manifest.gitHead ?? null,
    repo,
    tag: repo
      ? await findTag(
          fetchImpl,
          repo,
          packageJsonPath(manifest.repository),
          name,
          version,
          token,
        )
      : null,
  };
  return { ...evidence, ...judge(evidence) };
}

export function formatEvidence(entry) {
  return [
    `${entry.passes ? "pass" : "FAIL"}  ${entry.spec}: ${entry.reason}`,
    `      trusted publishing: ${entry.trustedPublisher ? "yes" : "no"}; publisher: ${entry.publisher ?? "none"}; gitHead: ${entry.gitHead ?? "none"}; repository: ${entry.repo ?? "not on GitHub"}`,
  ].join("\n");
}

export async function main(argv, { root = repoRoot, fetchImpl = fetch } = {}) {
  const specs = argv.length
    ? argv
    : parseWorkspaceList(
        readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8"),
        "trustPolicyExclude",
      );
  const token = githubToken();
  let failed = false;
  for (const spec of specs) {
    try {
      console.log(
        formatEvidence(await collectEvidence(spec, { fetchImpl, token })),
      );
    } catch (error) {
      failed = true;
      console.error(`ERROR ${spec}: ${error.message}`);
    }
  }
  return failed ? 1 : 0;
}

if (isExecutedAsMain(import.meta.url, process.argv[1])) {
  process.exitCode = await main(process.argv.slice(2));
}
