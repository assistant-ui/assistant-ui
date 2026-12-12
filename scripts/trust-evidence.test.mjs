import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseWorkspaceList } from "./lib/workspace.mjs";
import {
  candidateTags,
  collectEvidence,
  githubRepo,
  judge,
  parseSpec,
} from "./trust-evidence.mjs";

function stubFetch(routes) {
  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    const body = routes[url];
    return {
      ok: body !== undefined,
      status: body === undefined ? 404 : 200,
      json: async () => body,
    };
  };
  return { fetchImpl, seen };
}

const tagApi = "https://api.github.com/repos/acme/widget/git";

test("parseSpec splits scoped and prerelease specs and refuses a bare name", () => {
  assert.deepEqual(parseSpec("@vercel/vc-native-linux-x64@68.2.0"), {
    name: "@vercel/vc-native-linux-x64",
    version: "68.2.0",
  });
  assert.deepEqual(parseSpec("chromium-bidi@157.0.8090-0"), {
    name: "chromium-bidi",
    version: "157.0.8090-0",
  });
  assert.throws(() => parseSpec("vercel"), {
    message: 'Expected name@version, got "vercel".',
  });
  assert.throws(() => parseSpec("@vercel/node"), {
    message: 'Expected name@version, got "@vercel/node".',
  });
});

test("githubRepo reads the registry's repository shapes", () => {
  assert.equal(
    githubRepo({ url: "git+https://github.com/vercel/vercel.git" }),
    "vercel/vercel",
  );
  assert.equal(
    githubRepo("https://github.com/withastro/flue"),
    "withastro/flue",
  );
  assert.equal(
    githubRepo({ url: "git@github.com:acme/widget.git#main" }),
    "acme/widget",
  );
  assert.equal(githubRepo({ url: "https://gitlab.com/acme/widget" }), null);
  assert.equal(githubRepo(undefined), null);
});

test("candidateTags covers the monorepo and single-package shapes", () => {
  assert.deepEqual(candidateTags("@flue/react", "2.3.1"), [
    "@flue/react@2.3.1",
    "v2.3.1",
    "2.3.1",
    "react@2.3.1",
    "react-v2.3.1",
  ]);
});

test("judge passes provenance or a tag on gitHead, and fails a tag on another commit", () => {
  assert.deepEqual(judge({ provenance: true, gitHead: null, tag: null }), {
    passes: true,
    reason: "provenance",
  });
  assert.deepEqual(
    judge({
      provenance: false,
      gitHead: "abc",
      tag: { name: "v1", commit: "abc" },
    }),
    { passes: true, reason: "tag v1 on gitHead" },
  );
  assert.deepEqual(
    judge({
      provenance: false,
      gitHead: null,
      tag: { name: "v1", commit: "abc" },
    }),
    { passes: true, reason: "tag v1" },
  );
  assert.deepEqual(
    judge({
      provenance: false,
      gitHead: "abc",
      tag: { name: "v1", commit: "def" },
    }),
    { passes: false, reason: "tag v1 is on def, not gitHead abc" },
  );
  assert.deepEqual(judge({ provenance: false, gitHead: null, tag: null }), {
    passes: false,
    reason: "no provenance, no tag",
  });
});

test("collectEvidence follows an annotated tag to its commit", async () => {
  const { fetchImpl } = stubFetch({
    "https://registry.npmjs.org/widget/1.0.0": {
      _npmUser: { name: "someone" },
      repository: { url: "git+https://github.com/acme/widget.git" },
      gitHead: "c0ffee",
      dist: {},
    },
    [`${tagApi}/ref/tags/v1.0.0`]: { object: { type: "tag", sha: "7a9" } },
    [`${tagApi}/tags/7a9`]: { object: { type: "commit", sha: "c0ffee" } },
  });
  const entry = await collectEvidence("widget@1.0.0", { fetchImpl });
  assert.equal(entry.passes, true);
  assert.equal(entry.reason, "tag v1.0.0 on gitHead");
  assert.deepEqual(entry.tag, { name: "v1.0.0", commit: "c0ffee" });
});

test("collectEvidence fails a trusted-published release with no tag or provenance", async () => {
  const { fetchImpl, seen } = stubFetch({
    "https://registry.npmjs.org/@acme%2Fwidget/2.0.0": {
      _npmUser: { name: "GitHub Actions", trustedPublisher: { id: "github" } },
      repository: { url: "git+https://github.com/acme/widget.git" },
      dist: {},
    },
  });
  const entry = await collectEvidence("@acme/widget@2.0.0", { fetchImpl });
  assert.equal(entry.passes, false);
  assert.equal(entry.trustedPublisher, true);
  assert.equal(entry.reason, "no provenance, no tag");
  assert.equal(seen.filter((url) => url.startsWith(tagApi)).length, 5);
});

test("collectEvidence throws for a release the registry doesn't have", async () => {
  const { fetchImpl } = stubFetch({});
  await assert.rejects(collectEvidence("widget@9.9.9", { fetchImpl }), {
    message: "widget@9.9.9 is not on the npm registry.",
  });
});

test("parseWorkspaceList reads trustPolicyExclude up to the next key", () => {
  const source = [
    "trustPolicy: no-downgrade",
    "# comment",
    "trustPolicyExclude:",
    "  - '@scope/a@1.0.0'",
    "  # kept",
    "",
    "  - b@2.0.0 # note",
    '  - "c@3.0.0"',
    "trustPolicyExcludePrune: true",
    "  - d@4.0.0",
  ].join("\n");
  assert.deepEqual(parseWorkspaceList(source, "trustPolicyExclude"), [
    "@scope/a@1.0.0",
    "b@2.0.0",
    "c@3.0.0",
  ]);
  const workspace = readFileSync(
    new URL("../pnpm-workspace.yaml", import.meta.url),
    "utf8",
  );
  const entries = parseWorkspaceList(workspace, "trustPolicyExclude");
  assert.ok(entries.length > 0);
  for (const spec of entries) {
    assert.doesNotThrow(() => parseSpec(spec), spec);
  }
});
