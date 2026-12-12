#!/usr/bin/env node
// Prints the trust evidence for exact npm releases and whether each passes the
// update-deps skill's rule: provenance, or a public upstream tag for that version,
// on the commit its gitHead names when it names one.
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

// The tag shapes upstream repositories use for a package release.
export function candidateTags(name, version) {
  const unscoped = name.replace(/^@[^/]+\//, "");
  return [
    ...new Set([
      `${name}@${version}`,
      `v${version}`,
      version,
      `${unscoped}@${version}`,
      `${unscoped}-v${version}`,
    ]),
  ];
}

export function judge({ provenance, gitHead, tag }) {
  if (provenance) return { passes: true, reason: "provenance" };
  if (!tag) return { passes: false, reason: "no provenance, no tag" };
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

async function findTag(fetchImpl, repo, name, version, token) {
  const headers = {
    accept: "application/vnd.github+json",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const api = `https://api.github.com/repos/${repo}/git`;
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
    return { name: tagName, commit: sha };
  }
  return null;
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
    tag: repo ? await findTag(fetchImpl, repo, name, version, token) : null,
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
