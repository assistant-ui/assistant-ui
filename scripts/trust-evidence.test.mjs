import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseWorkspaceList } from "./lib/workspace.mjs";
import {
  candidateTags,
  collectEvidence,
  githubRepo,
  judge,
  packageJsonPath,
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

test("candidateTags tries the tags that name the package before bare ones", () => {
  assert.deepEqual(candidateTags("@flue/react", "2.3.1"), [
    "@flue/react@2.3.1",
    "react@2.3.1",
    "react-v2.3.1",
    "v2.3.1",
    "2.3.1",
  ]);
});

test("packageJsonPath reads the package's directory in its repository", () => {
  assert.equal(
    packageJsonPath({ url: "x", directory: "packages/oidc" }),
    "packages/oidc/package.json",
  );
  assert.equal(
    packageJsonPath({ url: "x", directory: "./packages/a/" }),
    "packages/a/package.json",
  );
  assert.equal(packageJsonPath({ url: "x", directory: "." }), "package.json");
  assert.equal(packageJsonPath({ url: "x" }), "package.json");
  assert.equal(packageJsonPath("https://github.com/a/b"), "package.json");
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
    "https://api.github.com/repos/acme/widget/contents/package.json?ref=c0ffee":
      { name: "widget", version: "1.0.0" },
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

const vercelGit = "https://api.github.com/repos/vercel/vercel/git";
const vercelContents = "https://api.github.com/repos/vercel/vercel/contents";

test("collectEvidence rejects a monorepo's unrelated bare tag (@vercel/oidc 6.0.4)", async () => {
  const { fetchImpl, seen } = stubFetch({
    "https://registry.npmjs.org/@vercel%2Foidc/6.0.4": {
      _npmUser: { name: "GitHub Actions", trustedPublisher: { id: "github" } },
      repository: {
        url: "git+https://github.com/vercel/vercel.git",
        directory: "packages/oidc",
      },
      dist: {},
    },
    [`${vercelGit}/ref/tags/6.0.4`]: {
      object: { type: "commit", sha: "2017aaa" },
    },
  });
  const entry = await collectEvidence("@vercel/oidc@6.0.4", { fetchImpl });
  assert.equal(entry.passes, false);
  assert.equal(
    entry.reason,
    "tag 6.0.4 is not this release: it has no packages/oidc/package.json",
  );
  assert.ok(
    seen.includes(`${vercelContents}/packages/oidc/package.json?ref=2017aaa`),
  );
});

test("collectEvidence rejects a bare tag whose root package.json is another package", async () => {
  const { fetchImpl } = stubFetch({
    "https://registry.npmjs.org/@vercel%2Foidc/6.0.4": {
      repository: { url: "git+https://github.com/vercel/vercel.git" },
      dist: {},
    },
    [`${vercelGit}/ref/tags/6.0.4`]: {
      object: { type: "commit", sha: "2017aaa" },
    },
    [`${vercelContents}/package.json?ref=2017aaa`]: {
      name: "now",
      version: "6.0.4",
    },
  });
  const entry = await collectEvidence("@vercel/oidc@6.0.4", { fetchImpl });
  assert.equal(entry.passes, false);
  assert.equal(
    entry.reason,
    "tag 6.0.4 is not this release: its package.json is now@6.0.4",
  );
});

test("collectEvidence accepts a single-package repo's bare tag on gitHead (chokidar 4.0.3)", async () => {
  const gitHead = "1182965a0d3d884f15db423009262778ddba0ac4";
  const { fetchImpl } = stubFetch({
    "https://registry.npmjs.org/chokidar/4.0.3": {
      _npmUser: { name: "paulmillr" },
      repository: { url: "git+https://github.com/paulmillr/chokidar.git" },
      gitHead,
      dist: {},
    },
    "https://api.github.com/repos/paulmillr/chokidar/git/ref/tags/4.0.3": {
      object: { type: "commit", sha: gitHead },
    },
    [`https://api.github.com/repos/paulmillr/chokidar/contents/package.json?ref=${gitHead}`]:
      { name: "chokidar", version: "4.0.3" },
  });
  const entry = await collectEvidence("chokidar@4.0.3", { fetchImpl });
  assert.equal(entry.passes, true);
  assert.equal(entry.reason, "tag 4.0.3 on gitHead");
});

test("collectEvidence accepts a monorepo's v-tag when the package's directory carries the release (@flue/react 2.3.1)", async () => {
  const { fetchImpl } = stubFetch({
    "https://registry.npmjs.org/@flue%2Freact/2.3.1": {
      repository: {
        url: "https://github.com/withastro/flue",
        directory: "packages/react",
      },
      dist: {},
    },
    "https://api.github.com/repos/withastro/flue/git/ref/tags/v2.3.1": {
      object: { type: "commit", sha: "f1e" },
    },
    "https://api.github.com/repos/withastro/flue/contents/packages/react/package.json?ref=f1e":
      { name: "@flue/react", version: "2.3.1" },
  });
  const entry = await collectEvidence("@flue/react@2.3.1", { fetchImpl });
  assert.equal(entry.passes, true);
  assert.equal(entry.reason, "tag v2.3.1");
});

test("collectEvidence takes a monorepo's name@version tag over a bare one without reading package.json", async () => {
  const { fetchImpl, seen } = stubFetch({
    "https://registry.npmjs.org/@vercel%2Foidc/6.0.4": {
      repository: {
        url: "git+https://github.com/vercel/vercel.git",
        directory: "packages/oidc",
      },
      dist: {},
    },
    [`${vercelGit}/ref/tags/%40vercel/oidc%406.0.4`]: {
      object: { type: "commit", sha: "abc" },
    },
    [`${vercelGit}/ref/tags/6.0.4`]: {
      object: { type: "commit", sha: "2017aaa" },
    },
  });
  const entry = await collectEvidence("@vercel/oidc@6.0.4", { fetchImpl });
  assert.equal(entry.passes, true);
  assert.equal(entry.reason, "tag @vercel/oidc@6.0.4");
  assert.ok(!seen.some((url) => url.includes("/contents/")));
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
