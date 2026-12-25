import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  readdirSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { parseBumpLine } from "./lib/changesets.mjs";
import { parseWorkspaceGlobs } from "./lib/workspace.mjs";
import {
  findMissingPackageChangesets,
  findUnreleasablePackages,
  findChangedManifestFields,
  isReleaseRelevantPackageFile,
  readSkipRules,
  readWorkspacePackages,
  runChangedPackageCheck,
  runCheck,
} from "./check-changesets.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");

function createWorkspace(changeset, config = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "aui-changesets-"));
  writeFileSync(
    path.join(root, "pnpm-workspace.yaml"),
    "packages:\n  - packages/*\n\nlinkWorkspacePackages: true\n",
  );
  for (const [dir, manifest] of [
    ["published", { name: "@fixture/published", version: "1.0.0" }],
    ["held", { name: "@fixture/held", version: "1.0.0" }],
    ["unversioned", { name: "@fixture/unversioned" }],
    ["internal", { name: "@fixture/internal", private: true }],
  ]) {
    mkdirSync(path.join(root, "packages", dir), { recursive: true });
    writeFileSync(
      path.join(root, "packages", dir, "package.json"),
      JSON.stringify(manifest),
    );
  }
  mkdirSync(path.join(root, ".changeset"));
  writeFileSync(
    path.join(root, ".changeset", "config.json"),
    JSON.stringify({ privatePackages: { version: false }, ...config }),
  );
  writeFileSync(path.join(root, ".changeset", "entry.md"), changeset);
  return root;
}

test("parseBumpLine reads every quoting style changesets accepts", () => {
  for (const line of [
    '"@assistant-ui/vue": patch',
    "'@assistant-ui/vue': patch",
    '"@assistant-ui/vue" : patch',
    '"@assistant-ui/vue": "patch"',
    "\"@assistant-ui/vue\": 'patch'",
    '"@assistant-ui/vue": patch # keeps the release train moving',
    '"@assistant-ui/vue": "patch" # keeps the release train moving',
    '  "@assistant-ui/vue": patch  ',
  ]) {
    assert.deepEqual(
      parseBumpLine(line),
      { name: "@assistant-ui/vue", bump: "patch" },
      line,
    );
  }
});

test("parseBumpLine ignores lines that are not bumps", () => {
  for (const line of [
    "",
    "---",
    '# "@assistant-ui/vue": patch',
    '"@assistant-ui/vue": prerelease',
    '"@assistant-ui/vue"',
    "@assistant-ui/vue: patch",
    '"@assistant-ui/vue":patch',
    '"@assistant-ui/vue": patch#note',
    '"@assistant-ui/vue": Patch',
  ]) {
    assert.equal(parseBumpLine(line), null, line);
  }
});

test("parseBumpLine keeps every bump level", () => {
  assert.equal(parseBumpLine('"a": minor')?.bump, "minor");
  assert.equal(parseBumpLine('"a": major')?.bump, "major");
});

test("parseWorkspaceGlobs survives comments and blank lines", () => {
  assert.deepEqual(
    parseWorkspaceGlobs(
      [
        "packages:",
        "  - api-surface",
        "",
        "  # the published libraries",
        "  - packages/*",
        '  - "apps/*"',
        "  - templates/* # starters",
        "",
        "linkWorkspacePackages: true",
        "  - never/reached",
      ].join("\n"),
    ),
    ["api-surface", "packages/*", "apps/*", "templates/*"],
  );
});

test("parseWorkspaceGlobs matches the repo's own workspace file", () => {
  assert.deepEqual(
    parseWorkspaceGlobs(
      "packages:\n  - api-surface\n  - packages/*\n  - examples/*\n  - apps/*\n  - templates/*\n\nlinkWorkspacePackages: true\n",
    ),
    ["api-surface", "packages/*", "examples/*", "apps/*", "templates/*"],
  );
});

test("findUnreleasablePackages flags private and unknown names", () => {
  const packages = new Map([
    [
      "@assistant-ui/core",
      {
        manifest: "packages/core/package.json",
        isPrivate: false,
        hasVersion: true,
      },
    ],
    [
      "@assistant-ui/ui",
      {
        manifest: "packages/ui/package.json",
        isPrivate: true,
        hasVersion: false,
      },
    ],
  ]);

  const rules = { ignored: [], skipsPrivate: true };

  assert.deepEqual(
    findUnreleasablePackages(
      packages,
      [{ file: "a.md", name: "@assistant-ui/core" }],
      rules,
    ),
    [],
  );

  const problems = findUnreleasablePackages(
    packages,
    [
      { file: "a.md", name: "@assistant-ui/ui" },
      { file: "a.md", name: "@assistant-ui/nope" },
    ],
    rules,
  );
  assert.equal(problems.length, 2);
  assert.match(
    problems[0].reason,
    /is private \(packages\/ui\/package\.json\)/,
  );
  assert.match(problems[1].reason, /is not a workspace package/);
});

test("isReleaseRelevantPackageFile excludes non-release package files", () => {
  const pkg = {
    manifest: "packages/core/package.json",
    releaseFiles: ["src", "!src/internal", "plugin"],
  };
  for (const file of [
    "packages/core/src/runtime.test.ts",
    "packages/core/src/runtime.spec.tsx",
    "packages/core/src/runtime.bench.ts",
    "packages/core/src/__tests__/runtime.ts",
    "packages/core/src/tests/helper.ts",
    "packages/core/src/__fixtures__/messages.ts",
    "packages/core/src/internal/private.ts",
    "packages/core/README.md",
    "packages/core/dist/index.js",
    "packages/core/package.json",
    "apps/docs/src/page.tsx",
  ]) {
    assert.equal(isReleaseRelevantPackageFile(file, pkg), false, file);
  }

  assert.equal(
    isReleaseRelevantPackageFile("packages/core/src/runtime.ts", pkg),
    true,
  );
  assert.equal(
    isReleaseRelevantPackageFile("packages/core/plugin/index.js", pkg),
    true,
  );
  assert.equal(
    isReleaseRelevantPackageFile("packages/core/plugin/SKILL.md", pkg),
    true,
  );
  assert.equal(
    isReleaseRelevantPackageFile(
      "packages/core/src/generated/protocol.generated.ts",
      pkg,
    ),
    true,
  );
});

test("every releasable workspace package publishes its src directory", () => {
  const rules = readSkipRules(
    JSON.parse(
      readFileSync(path.join(repoRoot, ".changeset", "config.json"), "utf8"),
    ),
  );
  for (const [name, pkg] of readWorkspacePackages(repoRoot)) {
    if ((pkg.isPrivate && rules.skipsPrivate) || !pkg.hasVersion) continue;
    const packageRoot = path.posix.dirname(pkg.manifest);
    if (!existsSync(path.join(repoRoot, packageRoot, "src"))) continue;
    assert.ok(
      isReleaseRelevantPackageFile(`${packageRoot}/src/index.ts`, pkg),
      `${name} does not publish src, so --changed-packages cannot see its source edits`,
    );
  }
});

test("findMissingPackageChangesets requires each changed package bump", () => {
  const packages = new Map([
    [
      "@assistant-ui/store",
      { manifest: "packages/store/package.json", releaseFiles: ["src"] },
    ],
    [
      "@assistant-ui/core",
      { manifest: "packages/core/package.json", releaseFiles: ["src"] },
    ],
  ]);
  const changedFiles = [
    "packages/store/src/index.ts",
    "packages/core/src/index.ts",
  ];

  assert.deepEqual(
    findMissingPackageChangesets(
      packages,
      changedFiles,
      new Set(["@assistant-ui/core"]),
    ),
    [{ name: "@assistant-ui/store", files: ["packages/store/src/index.ts"] }],
  );
  assert.deepEqual(
    findMissingPackageChangesets(
      packages,
      changedFiles,
      new Set(["@assistant-ui/core", "@assistant-ui/store"]),
    ),
    [],
  );
});

test("runCheck accepts a workspace whose changesets are all releasable", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n---\n\nfix: something\n',
  );
  try {
    assert.deepEqual(runCheck(root), {
      packageCount: 4,
      parseErrors: [],
      problems: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck rejects a versionless package mixed with a released package", () => {
  const root = createWorkspace(
    '---\n"@fixture/unversioned": patch\n"@fixture/published": patch\n---\n\nfix: something\n',
  );
  try {
    const { problems } = runCheck(root);
    assert.equal(problems.length, 1);
    assert.equal(problems[0].name, "@fixture/unversioned");
    assert.match(problems[0].reason, /has no version/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck allows a versionless-only changeset", () => {
  const root = createWorkspace(
    '---\n"@fixture/unversioned": patch\n---\n\nfix: something\n',
  );
  try {
    assert.deepEqual(runCheck(root).problems, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck allows an ignored package sharing a changeset with a versionless one", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n"@fixture/unversioned": patch\n---\n\nfix: something\n',
    { ignore: ["@fixture/held"] },
  );
  try {
    assert.deepEqual(runCheck(root).problems, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck rejects a changeset naming a private package", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n"@fixture/internal": "patch" # slipped past the old matcher\n---\n\nfix: something\n',
  );
  try {
    const { problems } = runCheck(root);
    assert.equal(problems.length, 1);
    assert.equal(problems[0].name, "@fixture/internal");
    assert.match(problems[0].reason, /is private/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck rejects a changeset naming a private package with release type none", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n"@fixture/internal": none\n---\n\nfix: something\n',
  );
  try {
    const { problems } = runCheck(root);
    assert.deepEqual(
      problems.map(({ name }) => name),
      ["@fixture/internal"],
    );
    assert.match(problems[0].reason, /is private/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck rejects a none release of a package outside the workspace", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n"@fixture/renamed": none\n---\n\nfix: something\n',
  );
  try {
    assert.deepEqual(
      runCheck(root).problems.map(({ name }) => name),
      ["@fixture/renamed"],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck reads a changeset whose frontmatter follows blank lines or a byte order mark", () => {
  for (const prefix of ["\n", "\r\n", "\uFEFF"]) {
    const root = createWorkspace(
      `${prefix}---\n"@fixture/published": patch\n"@fixture/internal": patch\n---\n\nfix: something\n`,
    );
    try {
      assert.deepEqual(
        runCheck(root).problems.map(({ name }) => name),
        ["@fixture/internal"],
        JSON.stringify(prefix),
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test("runCheck rejects a changeset that changesets cannot parse", () => {
  for (const [source, name] of [
    [
      "---\n@fixture/published: patch\n---\n\nfix: x\n",
      "@fixture/published: patch",
    ],
    [
      '---\n"@fixture/published": Patch\n---\n\nfix: x\n',
      '"@fixture/published": Patch',
    ],
    [
      '---\n"@fixture/published": patch#x\n---\n\nfix: x\n',
      '"@fixture/published": patch#x',
    ],
    [
      '---\n"@fixture/published": patch\n "@fixture/held": patch\n---\n\nfix: x\n',
      '"@fixture/held": patch',
    ],
    [
      '---\n\t"@fixture/published": patch\n---\n\nfix: x\n',
      '\\u0009"@fixture/published": patch',
    ],
    [
      '---\n"@fixture/published": patch\u00a0\n---\n\nfix: x\n',
      '"@fixture/published": patch\\u00a0',
    ],
    [
      '---\n"@fixture/published"\u00a0: patch\n---\n\nfix: x\n',
      '"@fixture/published"\\u00a0: patch',
    ],
    ['---\n\u00a0\n"@fixture/published": patch\n---\n\nfix: x\n', "\\u00a0"],
    [
      '---\n"@fixture/published": patch\n\u00a0\n"@fixture/held": patch\n---\n\nfix: x\n',
      "\\u00a0",
    ],
    [
      '---\n"@fixture/published": patch\n"@fixture/published": minor\n---\n\nfix: x\n',
      "@fixture/published",
    ],
    [
      '---\n- "@fixture/published": patch\n---\n\nfix: x\n',
      '- "@fixture/published": patch',
    ],
    ["fix: no frontmatter\n", "---"],
  ]) {
    const root = createWorkspace(source);
    try {
      assert.deepEqual(
        runCheck(root).parseErrors.map((error) => error.name),
        [name],
        source,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test("runCheck reports the file line of a changeset line it cannot parse", () => {
  const root = createWorkspace(
    '\n---\n"@fixture/published": patch\n\n"@fixture/held" : Patch\n---\n\nfix: x\n',
  );
  try {
    assert.deepEqual(
      runCheck(root).parseErrors.map(({ line, name }) => [line, name]),
      [[5, '"@fixture/held" : Patch']],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck names the indentation a changeset line breaks", () => {
  for (const [source, reason] of [
    [
      '---\n"@fixture/published": patch\n "@fixture/held": patch\n---\n\nfix: x\n',
      "is indented differently from the first release",
    ],
    [
      '---\n\t"@fixture/published": patch\n---\n\nfix: x\n',
      "is indented with a tab, which YAML does not allow",
    ],
  ]) {
    const root = createWorkspace(source);
    try {
      assert.deepEqual(
        runCheck(root).parseErrors.map((error) => error.reason),
        [reason],
        source,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test("runCheck accepts every release line changesets parses", () => {
  const root = createWorkspace(
    "---\n# releases\n  \"@fixture/published\" : 'patch' # note\n\n  '@fixture/held':\tnone\n---\n\nfix: x\n",
  );
  try {
    const { parseErrors, problems } = runCheck(root);
    assert.deepEqual(parseErrors, []);
    assert.deepEqual(problems, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the command reports a changeset it cannot parse as a parse error, not a skipped package", () => {
  const root = createWorkspace(
    "---\n@fixture/published: patch\n---\n\nfix: x\n",
  );
  try {
    const result = runExecutable(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /cannot parse/);
    assert.match(
      result.stderr,
      /\.changeset\/[^:\n]+\.md:2: "@fixture\/published: patch" is not a release/,
    );
    assert.doesNotMatch(
      result.stderr,
      /cannot be released|Drop the offending line/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("readSkipRules follows .changeset/config.json", () => {
  assert.deepEqual(readSkipRules({}), {
    ignored: [],
    skipsPrivate: true,
  });
  assert.deepEqual(readSkipRules({ privatePackages: { version: true } }), {
    ignored: [],
    skipsPrivate: false,
  });
  assert.deepEqual(readSkipRules({ privatePackages: true }), {
    ignored: [],
    skipsPrivate: false,
  });
  assert.deepEqual(readSkipRules({ ignore: ["@fixture/held"] }), {
    ignored: ["@fixture/held"],
    skipsPrivate: true,
  });
});

test("runCheck allows an ignored-only changeset", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: something\n',
    { ignore: ["@fixture/held"] },
  );
  try {
    assert.deepEqual(runCheck(root).problems, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck rejects a changeset mixing ignored and released packages", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n"@fixture/published": patch\n---\n\nfix: something\n',
    { ignore: ["@fixture/held"] },
  );
  try {
    const { problems } = runCheck(root);
    assert.equal(problems.length, 1);
    assert.equal(problems[0].name, "@fixture/held");
    assert.match(problems[0].reason, /shares a changeset/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck expands ordered ignore globs", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n"@fixture/published": patch\n---\n\nfix: something\n',
    { ignore: ["@fixture/*", "!@fixture/published"] },
  );
  try {
    const { problems } = runCheck(root);
    assert.equal(problems.length, 1);
    assert.equal(problems[0].name, "@fixture/held");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("runCheck allows a private package when the config versions it", () => {
  const root = createWorkspace(
    '---\n"@fixture/internal": patch\n---\n\nfix: something\n',
    { privatePackages: { version: true } },
  );
  try {
    assert.deepEqual(runCheck(root).problems, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

function commitAll(root, message) {
  git(root, "add", ".");
  git(
    root,
    "-c",
    "user.name=fixture",
    "-c",
    "user.email=fixture@example.com",
    "commit",
    "-q",
    "-m",
    message,
  );
  return git(root, "rev-parse", "HEAD");
}

function runExecutable(root, { args = [], env = {} } = {}) {
  return spawnSync(
    process.execPath,
    [path.join(repoRoot, "scripts", "check-changesets.mjs"), ...args],
    {
      encoding: "utf8",
      env: { ...process.env, CHANGESET_CHECK_ROOT: root, ...env },
    },
  );
}

function runSemver(root, env) {
  return spawnSync(
    process.execPath,
    [path.join(repoRoot, "scripts/check-changeset-semver.mjs")],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        CHANGESET_SEMVER_CHECK_ROOT: root,
        GITHUB_STEP_SUMMARY: "",
        ...env,
      },
    },
  );
}

test("repository metadata is ignored when validating pending changesets", (t) => {
  const root = createWorkspace("---\n---\n");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const file of ["AGENTS.md", "CLAUDE.md", "GEMINI.md", "ReadMe.md"]) {
    writeFileSync(
      path.join(root, ".changeset", file),
      "Repository instructions.",
    );
  }
  const result = runExecutable(root);
  assert.equal(result.status, 0, result.stderr);
});

test("drafts and deleted changesets cannot cover a published source edit", (t) => {
  const bump = '---\n"@fixture/published": patch\n---\n';
  const root = createWorkspace(bump);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, "init", "-q");
  const base = commitAll(root, "pending release");

  rmSync(path.join(root, ".changeset/entry.md"));
  writeFileSync(path.join(root, ".changeset/.draft.md"), bump);
  const src = path.join(root, "packages/published/src");
  mkdirSync(src);
  writeFileSync(path.join(src, "index.js"), "export const value = 1;");
  const env = {
    BASE_SHA: base,
    HEAD_SHA: commitAll(root, "edit published source"),
  };

  const all = runExecutable(root);
  assert.equal(all.status, 0, all.stderr);
  const coverage = runExecutable(root, { args: ["--changed-packages"], env });
  assert.equal(coverage.status, 1, coverage.stdout);
  assert.match(
    coverage.stderr,
    /Changed published packages without a changeset:[\s\S]*"@fixture\/published"/,
  );
  const semver = runSemver(root, env);
  assert.equal(semver.status, 0, semver.stderr);
  assert.match(semver.stdout, /No changeset files changed/);
});

for (const mode of [undefined, "pre", "exit"]) {
  test(`PR checks select pre/ changesets by full path in ${mode ?? "normal"} mode`, (t) => {
    const root = createWorkspace('---\n"@fixture/held": major\n---\n');
    t.after(() => rmSync(root, { recursive: true, force: true }));
    if (mode)
      writeFileSync(
        path.join(root, ".changeset/pre.json"),
        JSON.stringify({ mode }),
      );
    git(root, "init", "-q");
    const base = commitAll(root, "root changeset");

    mkdirSync(path.join(root, ".changeset/pre"));
    writeFileSync(
      path.join(root, ".changeset/pre/entry.md"),
      '---\n"@fixture/published": major\n---\n',
    );
    writeFileSync(
      path.join(root, ".changeset/pre/check-name.md"),
      '---\n"@fixture/internal": patch\n---\n',
    );
    const src = path.join(root, "packages/published/src");
    mkdirSync(src);
    writeFileSync(path.join(src, "index.js"), "export const value = 1;");
    const env = {
      BASE_SHA: base,
      HEAD_SHA: commitAll(root, "edit with prerelease changesets"),
    };

    const all = runExecutable(root);
    const coverage = runExecutable(root, { args: ["--changed-packages"], env });
    const semver = runSemver(root, env);
    if (mode === "pre") {
      assert.equal(all.status, 0, all.stderr);
      assert.equal(coverage.status, 1);
      assert.match(coverage.stderr, /"@fixture\/published"/);
      assert.equal(semver.status, 0, semver.stdout);
      assert.match(semver.stdout, /No changeset files changed/);
    } else {
      assert.equal(all.status, 1);
      assert.match(
        all.stderr,
        /pre\/check-name\.md: "@fixture\/internal" is private/,
      );
      assert.equal(coverage.status, 0, coverage.stderr);
      assert.equal(semver.status, 1);
      assert.match(semver.stdout, /`pre\/entry\.md` \| `@fixture\/published`/);
      assert.doesNotMatch(semver.stdout, /@fixture\/held/);
    }
  });
}

test("changed package validation reports a changeset the PR adds that changesets cannot parse", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n---\n\nfix: already on base\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    writeFileSync(path.join(sourceDir, "index.ts"), "export const a = 1;\n");
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(path.join(sourceDir, "index.ts"), "export const a = 2;\n");
    writeFileSync(
      path.join(root, ".changeset", "added-by-pr.md"),
      "---\n@fixture/published: patch\n---\n\nfix: unquoted\n",
    );
    const head = commitAll(root, "source with an unparseable changeset");

    assert.deepEqual(
      runChangedPackageCheck(root, base, head).parseErrors.map(
        ({ file, name }) => [file, name],
      ),
      [["added-by-pr.md", "@fixture/published: patch"]],
    );
    const result = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: head },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /cannot parse/);
    assert.match(result.stderr, /added-by-pr\.md:2:/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation ignores non-release edits and requires a PR changeset", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n---\n\nfix: already on base\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    const source = path.join(sourceDir, "index.ts");
    const testFile = path.join(sourceDir, "index.test.ts");
    const readme = path.join(root, "packages", "published", "README.md");
    writeFileSync(source, "export const existing = 1;\n");
    writeFileSync(testFile, "// original test\n");
    writeFileSync(readme, "# published\n");
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(testFile, "// expanded test\n");
    writeFileSync(readme, "# published\n\nUsage notes.\n");
    const nonReleaseHead = commitAll(root, "tests and readme");
    assert.deepEqual(runChangedPackageCheck(root, base, nonReleaseHead), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [],
    });

    writeFileSync(source, "// clarified\nexport const existing = 1;\n");
    const missingHead = commitAll(root, "comment without changeset");

    assert.deepEqual(
      runChangedPackageCheck(root, base, missingHead).missingChangesets.map(
        ({ name }) => name,
      ),
      ["@fixture/published"],
    );
    const missingResult = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: missingHead },
    });
    assert.equal(missingResult.status, 1);
    assert.match(missingResult.stderr, /"@fixture\/published"/);

    writeFileSync(
      path.join(root, ".changeset", "added-by-pr.md"),
      '---\n"@fixture/published": patch\n---\n\nfeat: publish added type\n',
    );
    const coveredHead = commitAll(root, "add changeset");
    const coveredResult = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: coveredHead },
    });

    assert.equal(
      coveredResult.status,
      0,
      coveredResult.stdout + coveredResult.stderr,
    );
    assert.match(
      coveredResult.stdout,
      /All changed published packages have changesets\./,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function manifestReadCommands(trace) {
  return readFileSync(trace, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
    .filter(({ event }) => event === "start")
    .map(({ argv }) => argv[1])
    .filter((cmd) => ["cat-file", "ls-tree", "show"].includes(cmd));
}

test("historical manifest reads stay bounded across added, removed and moved paths", (t) => {
  const root = createWorkspace("");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const writeManifest = (name) => {
    const folder = path.join(root, "packages", name);
    mkdirSync(folder, { recursive: true });
    writeFileSync(
      path.join(folder, "package.json"),
      JSON.stringify(
        {
          name,
          version: "1.0.0",
          description: "雪".repeat(100_000),
        },
        null,
        2,
      ),
    );
  };
  writeManifest("removed");
  git(root, "init", "-q", "-b", "main");
  const base = commitAll(root, "base");

  const moved =
    process.platform === "win32" ? "雪 moved" : "雪 moved\nwith\ttabs";
  renameSync(
    path.join(root, "packages/published"),
    path.join(root, "packages", moved),
  );
  rmSync(path.join(root, "packages/removed"), { recursive: true });
  for (const dir of ["one", "two", "three", "four"]) writeManifest(dir);
  const head = commitAll(root, "add, remove and move packages");

  writeManifest("removed");
  writeFileSync(
    path.join(root, "packages", moved, "package.json"),
    JSON.stringify({
      name: "@fixture/published",
      version: "1.0.0",
      sideEffects: false,
    }),
  );
  const trace = path.join(root, "git-trace.jsonl");
  const result = runExecutable(root, {
    args: ["--changed-packages"],
    env: { BASE_SHA: base, HEAD_SHA: head, GIT_TRACE2_EVENT: trace },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /"@fixture\/published" \(package\.json: name\)/);
  for (const name of ["one", "two", "three", "four", "removed"]) {
    assert.ok(
      result.stderr.includes(`"${name}" (package.json: description, name)`),
      result.stderr,
    );
  }
  const commands = manifestReadCommands(trace);
  assert.ok(commands.length <= 4, commands.join(" "));
});

test("a covered manifest skips Git manifest reads while uncovered source still requires a changeset", (t) => {
  const root = createWorkspace("");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, "init", "-q", "-b", "main");
  const base = commitAll(root, "base");

  writeFileSync(
    path.join(root, "packages/held/package.json"),
    JSON.stringify({
      name: "@fixture/held",
      version: "1.0.0",
      sideEffects: false,
    }),
  );
  writeFileSync(
    path.join(root, ".changeset/held.md"),
    '---\n"@fixture/held": patch\n---\n\nUpdate the published manifest.\n',
  );
  mkdirSync(path.join(root, "packages/published/src"));
  writeFileSync(
    path.join(root, "packages/published/src/index.ts"),
    "export {};\n",
  );
  const head = commitAll(root, "covered manifest and uncovered source");

  const trace = path.join(root, "git-trace.jsonl");
  const result = runExecutable(root, {
    args: ["--changed-packages"],
    env: { BASE_SHA: base, HEAD_SHA: head, GIT_TRACE2_EVENT: trace },
  });
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /"@fixture\/published" \(packages\/published\/src\/index\.ts\)/,
  );
  assert.deepEqual(manifestReadCommands(trace), []);
});

test("a none release does not stand in for the changeset a changed package needs", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: base\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    writeFileSync(path.join(sourceDir, "index.ts"), "export const a = 1;\n");
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");
    writeFileSync(path.join(sourceDir, "index.ts"), "export const a = 2;\n");
    writeFileSync(
      path.join(root, ".changeset", "none.md"),
      '---\n"@fixture/published": none\n---\n\nchore: no release\n',
    );
    const head = commitAll(root, "source with a none release");
    assert.deepEqual(
      runChangedPackageCheck(root, base, head).missingChangesets.map(
        ({ name }) => name,
      ),
      ["@fixture/published"],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation skips packages that are never released", () => {
  const root = createWorkspace("---\n---\n", { ignore: ["@fixture/held"] });
  try {
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");
    for (const directory of ["held", "internal", "unversioned"]) {
      const sourceDir = path.join(root, "packages", directory, "src");
      mkdirSync(sourceDir);
      writeFileSync(
        path.join(sourceDir, "index.ts"),
        "export const value = 1;\n",
      );
    }
    const head = commitAll(root, "change skipped packages");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation includes private packages opted into versioning", () => {
  const root = createWorkspace("---\n---\n", {
    privatePackages: { version: true },
  });
  try {
    writeFileSync(
      path.join(root, "packages", "internal", "package.json"),
      JSON.stringify({
        name: "@fixture/internal",
        version: "1.0.0",
        private: true,
      }),
    );
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");
    const sourceDir = path.join(root, "packages", "internal", "src");
    mkdirSync(sourceDir);
    writeFileSync(
      path.join(sourceDir, "index.ts"),
      "export const value = 1;\n",
    );
    const head = commitAll(root, "change versioned private package");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 1,
      parseErrors: [],
      missingChangesets: [
        {
          fields: [],
          name: "@fixture/internal",
          files: ["packages/internal/src/index.ts"],
        },
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation handles non-ASCII paths", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    const source = path.join(sourceDir, "café.ts");
    writeFileSync(source, "export const value = 1;\n");
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(source, "export const value = 2;\n");
    const head = commitAll(root, "change non-ASCII path");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 1,
      parseErrors: [],
      missingChangesets: [
        {
          fields: [],
          files: ["packages/published/src/café.ts"],
          name: "@fixture/published",
        },
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation scans published packages outside packages", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    writeFileSync(
      path.join(root, "pnpm-workspace.yaml"),
      "packages:\n  - packages/*\n  - libs/*\n",
    );
    const sourceDir = path.join(root, "libs", "published", "plugin");
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(
      path.join(root, "libs", "published", "package.json"),
      JSON.stringify({ name: "@fixture/outside", version: "1.0.0" }),
    );
    const source = path.join(sourceDir, "index.ts");
    writeFileSync(source, "export const value = 1;\n");
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(source, "export const value = 2;\n");
    const head = commitAll(root, "change published package outside packages");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 1,
      parseErrors: [],
      missingChangesets: [
        {
          fields: [],
          files: ["libs/published/plugin/index.ts"],
          name: "@fixture/outside",
        },
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation ignores target branch changes after the fork", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    const source = path.join(sourceDir, "index.ts");
    writeFileSync(source, "export const value = 1;\n");
    git(root, "init", "-q", "-b", "main");
    commitAll(root, "fork point");

    git(root, "switch", "-q", "-c", "feature");
    writeFileSync(path.join(root, "notes.txt"), "feature work\n");
    const head = commitAll(root, "change a file outside packages");

    git(root, "switch", "-q", "main");
    writeFileSync(source, "export const value = 2;\n");
    const base = commitAll(root, "change source on target");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("deleting published source requires a changeset", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    const source = path.join(sourceDir, "removed.ts");
    writeFileSync(source, "export const removed = true;\n");
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    rmSync(source);
    const head = commitAll(root, "delete source");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 1,
      parseErrors: [],
      missingChangesets: [
        {
          fields: [],
          files: ["packages/published/src/removed.ts"],
          name: "@fixture/published",
        },
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("copied cloud harness starter files require an assistant-ui changeset", (t) => {
  const root = createWorkspace('---\n"@fixture/held": patch\n---\n');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (file, content) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  };
  write(
    "packages/cli/package.json",
    JSON.stringify({
      name: "assistant-ui",
      version: "1.0.0",
      files: ["templates/cloud-harness"],
    }),
  );
  const starter = "templates/cloud-harness";
  const edited = `${starter}/app/page.tsx`;
  const deleted = `${starter}/vendor/runtime.tgz`;
  const added = `${starter}/.env.example`;
  write(edited, "old page");
  write(deleted, "old archive");
  git(root, "init", "-q", "-b", "main");
  const base = commitAll(root, "base");

  write(added, "PUBLIC_KEY=");
  write(edited, "new page");
  rmSync(path.join(root, deleted));
  for (const file of [
    "nested/.next/cache.js",
    "node_modules/mod/index.js",
    ".turbo/log",
    "dist/output",
    "coverage/report",
    "out/page.html",
    "build/output",
    ".vercel/project.json",
    "nested/.DS_Store",
    ".assistant-ui/cloud.json",
    ".assistant-ui/provision.json",
    "next-env.d.ts",
    ".env",
    ".env.local",
    "nested/project.tsbuildinfo",
  ])
    write(`${starter}/${file}`, "local");
  write("templates/other/app/page.tsx", "other starter");
  git(root, "add", "-f", "templates");
  const head = commitAll(root, "change starter");
  assert.deepEqual(runChangedPackageCheck(root, base, head), {
    changedSourceCount: 3,
    parseErrors: [],
    missingChangesets: [
      { name: "assistant-ui", files: [added, edited, deleted], fields: [] },
    ],
  });
  write(".changeset/starter.md", '---\n"assistant-ui": patch\n---\n');
  const covered = commitAll(root, "cover starter");
  assert.deepEqual(runChangedPackageCheck(root, base, covered), {
    changedSourceCount: 3,
    parseErrors: [],
    missingChangesets: [],
  });
});

test("a starter manifest needs no changeset only while it follows a release", (t) => {
  const starter = "templates/cloud-harness/package.json";
  const starterManifest = (range, more = {}) => ({
    name: "starter",
    private: true,
    dependencies: { "@fixture/published": range, zod: "^4.0.0" },
    ...more,
  });
  const missing = (edit) => {
    const root = createWorkspace('---\n"@fixture/published": patch\n---\n');
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const write = (file, content) => {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), content);
    };
    const manifest = (version) =>
      JSON.stringify({ name: "@fixture/published", version });
    write(
      "packages/cli/package.json",
      JSON.stringify({
        name: "assistant-ui",
        version: "1.0.0",
        files: ["templates/cloud-harness", "src"],
      }),
    );
    write("packages/published/package.json", manifest("1.0.0"));
    write(starter, JSON.stringify(starterManifest("^1.0.0")));
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    write("packages/published/package.json", manifest(edit.version ?? "1.0.1"));
    write(starter, JSON.stringify(edit.starter ?? starterManifest("^1.0.1")));
    for (const file of edit.files ?? []) write(file, "changed");
    rmSync(path.join(root, ".changeset", "entry.md"));
    const head = commitAll(root, "version packages");
    return runChangedPackageCheck(root, base, head).missingChangesets.flatMap(
      ({ files }) => files,
    );
  };

  assert.deepEqual(missing({}), []);
  assert.deepEqual(missing({ version: "1.0.0" }), [starter]);
  for (const range of ["^1.0.2", "~1.0.1", "1.0.1", "file:vendor/x.tgz"]) {
    assert.deepEqual(missing({ starter: starterManifest(range) }), [starter]);
  }
  assert.deepEqual(
    missing({
      starter: starterManifest("^1.0.1", { scripts: { postinstall: "x" } }),
    }),
    [starter],
  );
  assert.deepEqual(
    missing({
      starter: {
        ...starterManifest("^1.0.1"),
        dependencies: { "@fixture/published": "^1.0.1", zod: "^4.0.1" },
      },
    }),
    [starter],
  );
  assert.deepEqual(missing({ files: ["packages/cli/src/index.ts"] }), [
    "packages/cli/src/index.ts",
  ]);
  assert.deepEqual(missing({ files: ["templates/cloud-harness/page.tsx"] }), [
    "templates/cloud-harness/page.tsx",
  ]);
});

test("dependency changeset generation attributes a bundled starter manifest to the CLI", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "aui-deps-changeset-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "scripts"), { recursive: true });
  cpSync(
    path.join(repoRoot, "scripts", "lib"),
    path.join(root, "scripts", "lib"),
    { recursive: true },
  );
  for (const file of [
    "check-changesets.mjs",
    "generate-deps-changeset.sh",
    "pending-changesets.mjs",
  ]) {
    cpSync(
      path.join(repoRoot, "scripts", file),
      path.join(root, "scripts", file),
    );
  }
  mkdirSync(path.join(root, ".changeset"));
  const write = (file, content) => {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  };
  const starterManifest = {
    name: "assistant-ui-starter-cloud-harness",
    version: "0.1.0",
    private: true,
    devDependencies: { typescript: "^7.0.0" },
  };
  write("pnpm-workspace.yaml", "packages:\n  - packages/*\n  - templates/*\n");
  const cliManifest = {
    name: "assistant-ui",
    version: "1.0.0",
    files: ["templates/cloud-harness"],
    dependencies: { react: "^19.3.0" },
  };
  write("packages/cli/package.json", JSON.stringify(cliManifest));
  write(
    "templates/cloud-harness/package.json",
    JSON.stringify(starterManifest),
  );
  git(root, "init", "-q", "-b", "main");
  const base = commitAll(root, "base");
  git(root, "update-ref", "refs/remotes/origin/main", base);

  starterManifest.devDependencies.typescript = "^7.0.1";
  write(
    "templates/cloud-harness/package.json",
    JSON.stringify(starterManifest),
  );
  const result = spawnSync(
    "bash",
    [path.join(root, "scripts", "generate-deps-changeset.sh")],
    { cwd: root, encoding: "utf8" },
  );

  assert.equal(result.status, 0, result.stdout + result.stderr);
  const changesets = readdirSync(path.join(root, ".changeset")).filter((file) =>
    file.endsWith(".md"),
  );
  assert.equal(changesets.length, 1);
  const expected =
    '---\n"assistant-ui": patch\n---\n\nchore: update dependencies\n';
  assert.equal(
    readFileSync(path.join(root, ".changeset", changesets[0]), "utf8"),
    expected,
  );

  cliManifest.dependencies.react = "^19.3.1";
  write("packages/cli/package.json", JSON.stringify(cliManifest));
  const rerun = spawnSync(
    "bash",
    [path.join(root, "scripts", "generate-deps-changeset.sh")],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(rerun.status, 0, rerun.stdout + rerun.stderr);
  assert.equal(
    readFileSync(path.join(root, ".changeset", changesets[0]), "utf8"),
    expected,
  );
});

test("published code outside src requires a changeset", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const manifest = path.join(root, "packages", "published", "package.json");
    const pkg = JSON.parse(readFileSync(manifest, "utf8"));
    writeFileSync(
      manifest,
      JSON.stringify({
        ...pkg,
        files: ["dist", "src", "!src/internal", "plugin", "README.md"],
      }),
    );
    const pluginDir = path.join(root, "packages", "published", "plugin");
    const internalDir = path.join(
      root,
      "packages",
      "published",
      "src",
      "internal",
    );
    mkdirSync(pluginDir);
    mkdirSync(internalDir, { recursive: true });
    const plugin = path.join(pluginDir, "entry.js");
    const internal = path.join(internalDir, "private.ts");
    writeFileSync(plugin, "export const value = 1;\n");
    writeFileSync(internal, "export const privateValue = 1;\n");
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(plugin, "export const value = 2;\n");
    writeFileSync(internal, "export const privateValue = 2;\n");
    const head = commitAll(root, "change published plugin");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 1,
      parseErrors: [],
      missingChangesets: [
        {
          fields: [],
          files: ["packages/published/plugin/entry.js"],
          name: "@fixture/published",
        },
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("moving source between published packages requires both changesets", () => {
  const root = createWorkspace(
    '---\n"@fixture/unversioned": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    mkdirSync(path.join(root, "packages", "published", "src"));
    mkdirSync(path.join(root, "packages", "held", "src"));
    writeFileSync(
      path.join(root, "packages", "published", "src", "moved.ts"),
      "export const moved = true;\n",
    );
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    git(
      root,
      "mv",
      "packages/published/src/moved.ts",
      "packages/held/src/moved.ts",
    );
    const head = commitAll(root, "move source");

    assert.deepEqual(
      runChangedPackageCheck(root, base, head).missingChangesets.map(
        ({ name }) => name,
      ),
      ["@fixture/held", "@fixture/published"],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("renaming source within a published package reports the package once", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    writeFileSync(
      path.join(sourceDir, "before.ts"),
      "export const value = true;\n",
    );
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    git(
      root,
      "mv",
      "packages/published/src/before.ts",
      "packages/published/src/after.ts",
    );
    const head = commitAll(root, "rename source");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 2,
      parseErrors: [],
      missingChangesets: [
        {
          fields: [],
          name: "@fixture/published",
          files: [
            "packages/published/src/after.ts",
            "packages/published/src/before.ts",
          ],
        },
      ],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation bounds file lists in errors", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    for (let index = 0; index < 7; index++) {
      writeFileSync(
        path.join(sourceDir, `file-${index}.ts`),
        `export const value${index} = 1;\n`,
      );
    }
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    for (let index = 0; index < 7; index++) {
      writeFileSync(
        path.join(sourceDir, `file-${index}.ts`),
        `export const value${index} = 2;\n`,
      );
    }
    const head = commitAll(root, "change many source files");
    const result = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: head },
    });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /file-0\.ts/);
    assert.match(result.stderr, /and 2 more/);
    assert.doesNotMatch(result.stderr, /file-6\.ts/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a version-only PR passes without a branch-name exemption", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n---\n\nfix: release\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    writeFileSync(
      path.join(sourceDir, "index.ts"),
      "export const value = 1;\n",
    );
    const manifest = path.join(root, "packages", "published", "package.json");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        dependencies: { "@fixture/held": "^1.0.0", zod: "^4.0.0" },
        peerDependencies: { "@fixture/held": "^1.0.0" },
      }),
    );
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.1",
        dependencies: { "@fixture/held": "^1.0.1", zod: "^4.0.0" },
        peerDependencies: { "@fixture/held": "^1.0.1" },
      }),
    );
    rmSync(path.join(root, ".changeset", "entry.md"));
    const head = commitAll(root, "version packages");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [],
    });
    const result = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: head },
    });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("findChangedManifestFields ignores what a release rewrites", () => {
  const workspaceNames = new Set(["@fixture/held"]);
  const base = {
    name: "@fixture/published",
    version: "1.0.0",
    scripts: { build: "aui-build" },
    devDependencies: { vitest: "^4.0.0" },
    dependencies: { "@fixture/held": "^1.0.0", zod: "^4.0.0" },
    peerDependencies: { "@fixture/held": "^1.0.0" },
    exports: { ".": { types: "./dist/index.d.ts" } },
  };
  assert.deepEqual(
    findChangedManifestFields(
      base,
      {
        version: "1.0.1",
        name: "@fixture/published",
        scripts: { build: "aui-build", typecheck: "tsc --noEmit" },
        devDependencies: { vitest: "^5.0.0" },
        peerDependencies: { "@fixture/held": "^1.0.1" },
        dependencies: { "@fixture/held": "^1.0.1", zod: "^4.0.0" },
        exports: { ".": { types: "./dist/index.d.ts" } },
      },
      workspaceNames,
    ),
    [],
  );
  assert.deepEqual(
    findChangedManifestFields(
      base,
      {
        ...base,
        dependencies: { "@fixture/held": "^1.0.0", zod: "^5.0.0" },
        exports: { ".": { types: "./dist/index.d.ts" }, "./edge": {} },
        files: ["dist"],
      },
      workspaceNames,
    ),
    ["dependencies", "exports", "files"],
  );
});

test("findChangedManifestFields ignores dependency entry order", () => {
  for (const key of [
    "dependencies",
    "optionalDependencies",
    "peerDependencies",
  ]) {
    assert.deepEqual(
      findChangedManifestFields(
        { [key]: { "@types/react": "*", react: "^18 || ^19" } },
        { [key]: { react: "^18 || ^19", "@types/react": "*" } },
        new Set(),
      ),
      [],
      key,
    );
  }
});

test("findChangedManifestFields watches key removal and condition order", () => {
  const base = {
    name: "@fixture/published",
    exports: {
      ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
    },
    optionalDependencies: { fsevents: "^2.3.0" },
  };
  const { exports: _dropped, ...withoutExports } = base;
  assert.deepEqual(findChangedManifestFields(base, withoutExports, new Set()), [
    "exports",
  ]);
  assert.deepEqual(
    findChangedManifestFields(
      base,
      { ...base, optionalDependencies: { fsevents: "^2.4.0" } },
      new Set(),
    ),
    ["optionalDependencies"],
  );
  assert.deepEqual(
    findChangedManifestFields(
      base,
      {
        ...base,
        exports: {
          ".": { default: "./dist/index.js", types: "./dist/index.d.ts" },
        },
      },
      new Set(),
    ),
    ["exports"],
  );
});

test("findChangedManifestFields watches the workspace dependency name set", () => {
  const workspaceNames = new Set(["@fixture/held"]);
  const base = {
    name: "@fixture/published",
    dependencies: { "@fixture/held": "^1.0.0", zod: "^4.0.0" },
    peerDependencies: {},
  };
  assert.deepEqual(
    findChangedManifestFields(
      base,
      {
        ...base,
        dependencies: { "@fixture/held": "^1.0.1", zod: "^4.0.0" },
      },
      workspaceNames,
    ),
    [],
  );
  assert.deepEqual(
    findChangedManifestFields(
      base,
      { ...base, dependencies: { zod: "^4.0.0" } },
      workspaceNames,
    ),
    ["dependencies"],
  );
  assert.deepEqual(
    findChangedManifestFields(
      base,
      {
        ...base,
        dependencies: { "@fixture/unversioned": "^1.0.0", zod: "^4.0.0" },
      },
      workspaceNames,
    ),
    ["dependencies"],
  );
  assert.deepEqual(
    findChangedManifestFields(
      base,
      {
        ...base,
        dependencies: { zod: "^4.0.0" },
        peerDependencies: { "@fixture/held": "^1.0.0" },
      },
      workspaceNames,
    ),
    ["dependencies", "peerDependencies"],
  );
});

test("findChangedManifestFields watches the scripts a consumer runs", () => {
  const base = {
    name: "@fixture/published",
    scripts: { build: "aui-build", prepublishOnly: "aui-build" },
  };
  assert.deepEqual(
    findChangedManifestFields(
      base,
      { ...base, scripts: { build: "tsc", prepack: "aui-build" } },
      new Set(),
    ),
    [],
  );
  for (const script of ["preinstall", "install", "postinstall"]) {
    assert.deepEqual(
      findChangedManifestFields(
        base,
        { ...base, scripts: { ...base.scripts, [script]: "node setup.js" } },
        new Set(),
      ),
      ["scripts"],
      script,
    );
  }
});

test("a published manifest edit requires a changeset", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const manifest = path.join(root, "packages", "published", "package.json");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        exports: { ".": "./dist/index.js" },
        scripts: { build: "aui-build" },
        devDependencies: { vitest: "^4.0.0" },
        dependencies: { zod: "^4.0.0" },
      }),
    );
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        exports: { ".": "./dist/index.js" },
        scripts: { build: "aui-build", typecheck: "tsc --noEmit" },
        devDependencies: { vitest: "^5.0.0" },
        dependencies: { zod: "^4.0.0" },
      }),
    );
    const inertHead = commitAll(root, "scripts and devDependencies");
    assert.deepEqual(runChangedPackageCheck(root, base, inertHead), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [],
    });

    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        exports: { ".": "./dist/index.js", "./edge": "./dist/edge.js" },
        files: ["dist"],
        scripts: { build: "aui-build", typecheck: "tsc --noEmit" },
        devDependencies: { vitest: "^5.0.0" },
        dependencies: { zod: "^5.0.0" },
      }),
    );
    const missingHead = commitAll(root, "widen the published surface");
    assert.deepEqual(runChangedPackageCheck(root, base, missingHead), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [
        {
          fields: ["dependencies", "exports", "files"],
          files: [],
          name: "@fixture/published",
        },
      ],
    });
    const missingResult = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: missingHead },
    });
    assert.equal(missingResult.status, 1);
    assert.match(
      missingResult.stderr,
      /"@fixture\/published" \(package\.json: dependencies, exports, files\)/,
    );

    writeFileSync(
      path.join(root, ".changeset", "added-by-pr.md"),
      '---\n"@fixture/published": patch\n---\n\nfeat: publish the edge entry\n',
    );
    const coveredHead = commitAll(root, "add changeset");
    assert.deepEqual(runChangedPackageCheck(root, base, coveredHead), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a manifest and source change report one entry", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const sourceDir = path.join(root, "packages", "published", "src");
    mkdirSync(sourceDir);
    const source = path.join(sourceDir, "index.ts");
    const manifest = path.join(root, "packages", "published", "package.json");
    writeFileSync(source, "export const value = 1;\n");
    writeFileSync(
      manifest,
      JSON.stringify({ name: "@fixture/published", version: "1.0.0" }),
    );
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");

    writeFileSync(source, "export const value = 2;\n");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        sideEffects: false,
      }),
    );
    const head = commitAll(root, "source and manifest");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 1,
      parseErrors: [],
      missingChangesets: [
        {
          fields: ["sideEffects"],
          files: ["packages/published/src/index.ts"],
          name: "@fixture/published",
        },
      ],
    });
    const result = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: head },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /index\.ts; package\.json: sideEffects/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("manifest validation ignores target branch changes after the fork", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const manifest = path.join(root, "packages", "published", "package.json");
    writeFileSync(
      manifest,
      JSON.stringify({ name: "@fixture/published", version: "1.0.0" }),
    );
    git(root, "init", "-q", "-b", "main");
    commitAll(root, "fork point");

    git(root, "switch", "-q", "-c", "feature");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        scripts: { build: "aui-build" },
      }),
    );
    const head = commitAll(root, "inert manifest edit on the feature branch");

    git(root, "switch", "-q", "main");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        sideEffects: false,
      }),
    );
    const base = commitAll(root, "publish-relevant edit on target");

    assert.deepEqual(runChangedPackageCheck(root, base, head), {
      changedSourceCount: 0,
      parseErrors: [],
      missingChangesets: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("workspace identity comes from the PR head, not the target branch", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const manifest = path.join(root, "packages", "published", "package.json");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        dependencies: { "@fixture/later": "^1.0.0" },
      }),
    );
    git(root, "init", "-q", "-b", "main");
    commitAll(root, "fork point");

    git(root, "switch", "-q", "-c", "feature");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        dependencies: { "@fixture/later": "^2.0.0" },
      }),
    );
    const head = commitAll(root, "bump a third-party range");

    git(root, "switch", "-q", "main");
    mkdirSync(path.join(root, "packages", "later"));
    writeFileSync(
      path.join(root, "packages", "later", "package.json"),
      JSON.stringify({ name: "@fixture/later", version: "1.0.0" }),
    );
    const added = commitAll(root, "adopt the dependency into the workspace");

    assert.deepEqual(
      runChangedPackageCheck(root, added, head).missingChangesets.map(
        ({ name, fields }) => [name, fields],
      ),
      [["@fixture/published", ["dependencies"]]],
    );

    rmSync(path.join(root, "packages", "later"), { recursive: true });
    writeFileSync(
      path.join(root, "packages", "held", "package.json"),
      JSON.stringify({ name: "@fixture/later", version: "1.0.0" }),
    );
    const renamed = commitAll(root, "rename an existing package to that name");

    assert.deepEqual(
      runChangedPackageCheck(root, renamed, head).missingChangesets.map(
        ({ name, fields }) => [name, fields],
      ),
      [["@fixture/published", ["dependencies"]]],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("an unreadable historical manifest fails validation even after a local repair", (t) => {
  const root = createWorkspace("");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  git(root, "init", "-q", "-b", "main");
  const base = commitAll(root, "base");
  const manifest = path.join(root, "packages/published/package.json");
  const valid = readFileSync(manifest, "utf8");
  for (const content of ["{", valid + " ".repeat(1024 * 1024)]) {
    writeFileSync(manifest, content);
    const head = commitAll(root, "unreadable manifest");
    writeFileSync(manifest, valid);
    const result = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: head },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Could not diff/);
    assert.doesNotMatch(result.stderr, /without a changeset/);
  }
});

test("a git read failure fails the check instead of charging every field", () => {
  const root = createWorkspace(
    '---\n"@fixture/held": patch\n---\n\nfix: unrelated package\n',
  );
  try {
    const manifest = path.join(root, "packages", "published", "package.json");
    writeFileSync(
      manifest,
      JSON.stringify({ name: "@fixture/published", version: "1.0.0" }),
    );
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "base");
    writeFileSync(
      manifest,
      JSON.stringify({
        name: "@fixture/published",
        version: "1.0.0",
        sideEffects: false,
      }),
    );
    const head = commitAll(root, "manifest edit");

    const blob = git(
      root,
      "rev-parse",
      `${head}:packages/published/package.json`,
    );
    rmSync(
      path.join(root, ".git", "objects", blob.slice(0, 2), blob.slice(2)),
      { force: true },
    );

    const result = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: base, HEAD_SHA: head },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Could not diff/);
    assert.doesNotMatch(result.stderr, /package\.json: /);
    assert.doesNotMatch(result.stderr, /^\s+at /m);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("changed package validation reports an unresolvable range", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n---\n\nfix: fixture\n',
  );
  try {
    git(root, "init", "-q", "-b", "main");
    const head = commitAll(root, "base");
    const result = runExecutable(root, {
      args: ["--changed-packages"],
      env: { BASE_SHA: "missing-base", HEAD_SHA: head },
    });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Could not diff missing-base/);
    assert.doesNotMatch(result.stderr, /^\s+at /m);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the executable reports success and exits 0", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n---\n\nfix: something\n',
  );
  try {
    const result = runExecutable(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(
      result.stdout,
      /All changeset bumps name releasable workspace packages\./,
      "the guard produced no verdict, so main() never ran",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the executable reports the offending line and exits 1", () => {
  const root = createWorkspace(
    '---\n"@fixture/published": patch\n"@fixture/internal": patch\n---\n\nfix: something\n',
  );
  try {
    const result = runExecutable(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /"@fixture\/internal" is private/);
    assert.match(result.stderr, /entry\.md/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
