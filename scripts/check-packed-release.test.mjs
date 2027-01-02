import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { gzipSync } from "node:zlib";
import {
  checkPackedRelease,
  isPublishedOnNpm,
} from "./check-packed-release.mjs";
import { resolvePublishTargets } from "./resolve-publish-targets.mjs";
import { resolveReleaseSha } from "./resolve-release-sha.mjs";

const VERSION = "1.2.3";
const targets = [
  { name: "@fixture/a", version: VERSION },
  { name: "@fixture/b", version: VERSION },
];

function tarHeader({ name, size, type, linkname }) {
  const header = Buffer.alloc(512);
  header.write(name, 0, 100);
  header.write("0000644\0", 100);
  header.write("0000000\0", 108);
  header.write("0000000\0", 116);
  header.write(`${size.toString(8).padStart(11, "0")}\0`, 124);
  header.write("00000000000\0", 136);
  header.write("        ", 148);
  header.write(type, 156);
  header.write(linkname, 157, 100);
  header.write("ustar\0", 257);
  header.write("00", 263);
  const checksum = header.reduce((sum, byte) => sum + byte, 0);
  header.write(`${checksum.toString(8).padStart(6, "0")}\0 `, 148);
  return header;
}

function tarGz(entries) {
  const blocks = [];
  for (const { name, content = "", type = "0", linkname = "" } of entries) {
    const data = type === "0" ? Buffer.from(content) : Buffer.alloc(0);
    blocks.push(tarHeader({ name, size: data.length, type, linkname }), data);
    blocks.push(Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks));
}

const manifest = (name, version = VERSION) => JSON.stringify({ name, version });

function release(name, overrides = {}) {
  const file = `${name.slice(1).replace("/", "-")}-${VERSION}.tgz`;
  return {
    kind: "publish",
    name,
    version: VERSION,
    access: "public",
    tag: "latest",
    tarball: { path: `packages/${file}`, integrity: "sha256-unchecked" },
    ...overrides,
  };
}

function createPackDir(releases, entriesFor = {}) {
  const packDir = mkdtempSync(path.join(tmpdir(), "aui-packed-release-"));
  mkdirSync(path.join(packDir, "packages"));
  for (const entry of releases) {
    const file = path.join(
      packDir,
      "packages",
      path.basename(entry.tarball.path),
    );
    const entries = entriesFor[entry.name] ?? [
      { name: "package/package.json", content: manifest(entry.name) },
      { name: "package/index.js", content: "export {};\n" },
    ];
    writeFileSync(file, tarGz(entries));
  }
  writeFileSync(
    path.join(packDir, "publish-plan.json"),
    JSON.stringify({ version: 1, plan: [releases] }),
  );
  return packDir;
}

const publishedOn =
  (published = []) =>
  async (name, version) =>
    published.includes(`${name}@${version}`);

const check = (packDir, options = {}) =>
  checkPackedRelease({
    packDir,
    targets: options.targets ?? targets,
    isPublished: publishedOn(options.published),
  });

async function resolveTargets(
  t,
  packageName,
  {
    packages = targets,
    published = [],
    failing = [],
    metadata = {},
    warning = () => {},
    setFailed = assert.fail,
  } = {},
) {
  const cwd = process.cwd();
  const env = process.env;
  const root = mkdtempSync(path.join(tmpdir(), "aui-publish-targets-"));
  t.after(() => {
    process.chdir(cwd);
    process.env = env;
    rmSync(root, { recursive: true, force: true });
  });
  process.chdir(root);
  process.env = { ...env, PACKAGE: packageName, RUNNER_TEMP: root };
  for (const { name, ...fields } of packages) {
    const dir = path.join("packages", path.basename(name));
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ name, version: VERSION, ...fields }),
    );
  }
  t.mock.method(globalThis, "fetch", async (url) => {
    const name = decodeURIComponent(new URL(url).pathname.slice(1));
    if (failing.includes(name)) return new Response(null, { status: 503 });
    if (metadata[name]) return Response.json(metadata[name]);
    return published.includes(name)
      ? Response.json({ versions: { [VERSION]: {} } })
      : new Response(null, { status: 404 });
  });
  const outputs = {};
  await resolvePublishTargets({
    core: {
      info() {},
      warning,
      setFailed,
      setOutput(key, value) {
        outputs[key] = value;
      },
    },
  });
  return { ...outputs, planFile: path.join(root, "publish-plan.json") };
}

test("recovery plans only the requested package even when another version is missing", async (t) => {
  const outputs = await resolveTargets(t, "@fixture/b");
  assert.deepEqual(JSON.parse(readFileSync(outputs.planFile, "utf8")), {
    version: 1,
    plan: [
      [
        {
          kind: "publish",
          name: "@fixture/b",
          version: VERSION,
          access: "public",
          tag: "latest",
        },
      ],
    ],
  });
  const options = { targets: JSON.parse(outputs.targetsJson) };
  const selected = createPackDir([release("@fixture/b")]);
  assert.deepEqual((await check(selected, options)).problems, []);
  const packDir = createPackDir([release("@fixture/a"), release("@fixture/b")]);
  const result = await check(packDir, options);
  assert.deepEqual(result.problems, [
    `@fixture/a@${VERSION} is not a release target`,
  ]);
});

test("npm recovery passes the summary's plan artifact to Changesets pack", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/npm-publish.yaml", import.meta.url),
    "utf8",
  );
  const summary = workflow.split(/^  summary:$/m)[1].split(/^  build:$/m)[0];
  const build = workflow.split(/^  build:$/m)[1].split(/^  publish:$/m)[0];
  const upload = summary
    .split(/^      - /m)
    .find((step) => step.includes("uses: actions/upload-artifact@"));
  const pack = build
    .split(/^      - /m)
    .find((step) => step.includes("uses: changesets/action/pack@"));
  assert.ok(upload?.includes("env.PACKAGE != ''"));
  assert.ok(upload.includes("id: plan\n"));
  assert.ok(upload.includes("path: ${{ runner.temp }}/publish-plan.json"));
  assert.ok(
    summary.includes("plan_artifact_id: ${{ steps.plan.outputs.artifact-id }}"),
  );
  assert.ok(
    pack?.includes(
      "publish-plan-artifact-id: ${{ needs.summary.outputs.plan_artifact_id }}",
    ),
  );
});

test("full releases leave publish planning to Changesets", async (t) => {
  const outputs = await resolveTargets(t, "");
  assert.equal(existsSync(outputs.planFile), false);
  assert.equal(outputs.targetCount, "2");
});

const names = (outputs) =>
  JSON.parse(outputs.targetsJson).map((target) => target.name);

test("a full release carries trajectory along with the packages around it", async (t) => {
  const packages = [...targets, { name: "@assistant-ui/trajectory" }];
  assert.deepEqual(names(await resolveTargets(t, "", { packages })), [
    "@assistant-ui/trajectory",
    "@fixture/a",
    "@fixture/b",
  ]);
});

const onlyTrajectoryWaits = {
  packages: [...targets, { name: "@assistant-ui/trajectory" }],
  published: ["@fixture/a", "@fixture/b"],
};

test("an older full release skips published trajectory without suggesting a retag", async (t) => {
  const outputs = await resolveTargets(t, "", {
    packages: onlyTrajectoryWaits.packages,
    metadata: {
      "@assistant-ui/trajectory": {
        "dist-tags": { latest: "1.2.4" },
        versions: { [VERSION]: {}, "1.2.4": {} },
      },
    },
    warning: assert.fail,
  });
  assert.deepEqual(names(outputs), ["@fixture/a", "@fixture/b"]);
});

test("a full release refuses an unpublished trajectory version below latest", async (t) => {
  const failures = [];
  await resolveTargets(t, "", {
    packages: onlyTrajectoryWaits.packages,
    metadata: {
      "@assistant-ui/trajectory": {
        "dist-tags": { latest: "1.2.4" },
        versions: { "1.2.4": {} },
      },
    },
    setFailed: (message) => failures.push(message),
  });
  assert.deepEqual(failures, [
    `Refusing to retag older versions as latest: @assistant-ui/trajectory local=${VERSION} latest=1.2.4`,
  ]);
});

test("a full release of trajectory alone is left to its own workflow", async (t) => {
  const outputs = await resolveTargets(t, "", onlyTrajectoryWaits);
  assert.equal(outputs.targetCount, "0");
});

test("trajectory's own workflow releases it", async (t) => {
  const outputs = await resolveTargets(
    t,
    "@assistant-ui/trajectory",
    onlyTrajectoryWaits,
  );
  assert.deepEqual(names(outputs), ["@assistant-ui/trajectory"]);
});

const dependent = [
  { name: "@fixture/a" },
  { name: "@fixture/b", dependencies: { "@fixture/a": "workspace:^" } },
];

test("a single-package release publishes nothing while a workspace version it needs is missing", async (t) => {
  const outputs = await resolveTargets(t, "@fixture/b", {
    packages: dependent,
  });
  assert.equal(outputs.targetCount, "0");
  assert.equal(existsSync(outputs.planFile), false);
});

test("a peer range cannot hide a workspace dependency listed in two sections", async (t) => {
  const warnings = [];
  const outputs = await resolveTargets(t, "@fixture/b", {
    packages: [
      dependent[0],
      {
        ...dependent[1],
        optionalDependencies: { "@fixture/a": "workspace:*" },
        peerDependencies: { "@fixture/a": "^1.0.0" },
      },
    ],
    warning: (message) => warnings.push(message),
  });
  assert.equal(outputs.targetCount, "0");
  assert.deepEqual(warnings, [
    `@fixture/b waits for the full release, because it needs versions that are not on npm yet: @fixture/a@${VERSION}`,
  ]);
});

test("a single-package release goes out once the workspace versions it needs are published", async (t) => {
  const outputs = await resolveTargets(t, "@fixture/b", {
    packages: dependent,
    published: ["@fixture/a"],
  });
  assert.equal(outputs.targetCount, "1");
});

test("a failed dependency lookup fails the single-package release by name", async (t) => {
  const failures = [];
  const outputs = await resolveTargets(t, "@fixture/b", {
    packages: dependent,
    failing: ["@fixture/a"],
    setFailed: (message) => failures.push(message),
  });
  assert.equal(outputs.targetCount, undefined);
  assert.deepEqual(failures, [
    "Failed to query npm metadata for @fixture/a: HTTP 503",
  ]);
});

test("a push releases the commit that was pushed", async () => {
  const sha = "a".repeat(40);
  const outputs = {};
  await resolveReleaseSha({
    github: {},
    context: {
      eventName: "push",
      sha,
      payload: { repository: { default_branch: "main" } },
    },
    core: {
      setFailed: assert.fail,
      setOutput(key, value) {
        outputs[key] = value;
      },
    },
  });
  assert.equal(outputs.value, sha);
});

test("keeps a plan that matches the release targets", async () => {
  const packDir = createPackDir([release("@fixture/a"), release("@fixture/b")]);
  const result = await check(packDir);
  assert.deepEqual(result.problems, []);
  assert.deepEqual(
    result.document.plan.flat().map((entry) => entry.name),
    ["@fixture/a", "@fixture/b"],
  );
});

test("skips targets an earlier run published since the plan was packed", async () => {
  const packDir = createPackDir([release("@fixture/a"), release("@fixture/b")]);
  const partly = await check(packDir, { published: [`@fixture/a@${VERSION}`] });
  assert.deepEqual(partly.problems, []);
  assert.deepEqual(
    partly.document.plan.flat().map((entry) => entry.name),
    ["@fixture/b"],
  );

  const fully = await check(packDir, {
    published: [`@fixture/a@${VERSION}`, `@fixture/b@${VERSION}`],
  });
  assert.deepEqual(fully.problems, []);
  assert.deepEqual(fully.document.plan, []);
});

test("requires the plan to match the targets exactly", async () => {
  const extra = await check(
    createPackDir([
      release("@fixture/a"),
      release("@fixture/b"),
      release("@fixture/c"),
    ]),
  );
  assert.deepEqual(extra.problems, [
    `@fixture/c@${VERSION} is not a release target`,
  ]);

  const missing = await check(createPackDir([release("@fixture/a")]));
  assert.deepEqual(missing.problems, [`@fixture/b@${VERSION} is not packed`]);

  const publishedMissing = await check(createPackDir([release("@fixture/a")]), {
    published: [`@fixture/b@${VERSION}`],
  });
  assert.deepEqual(publishedMissing.problems, []);
});

test("rejects entries that publish another way than a target release", async () => {
  const result = await check(
    createPackDir([
      release("@fixture/a", { tag: "next" }),
      release("@fixture/b", { kind: "tag-only" }),
    ]),
  );
  assert.deepEqual(result.problems, [
    `@fixture/a@${VERSION} would publish with tag next and access public`,
    `@fixture/b@${VERSION} is a tag-only entry`,
    `@fixture/b@${VERSION} is not packed`,
  ]);

  const duplicate = await check(
    createPackDir([
      release("@fixture/a"),
      release("@fixture/b"),
      release("@fixture/a"),
    ]),
  );
  assert.deepEqual(duplicate.problems, ["@fixture/a is planned twice"]);
});

test("rejects a tarball outside the packed packages", async () => {
  const packDir = createPackDir([
    release("@fixture/a", { tarball: { path: "../a.tgz" } }),
    release("@fixture/b"),
  ]);
  const result = await check(packDir);
  assert.deepEqual(result.problems, [
    `@fixture/a@${VERSION} points at ../a.tgz, not a packed file`,
  ]);
});

test("rejects a tarball whose manifest names another package", async () => {
  const packDir = createPackDir(
    [release("@fixture/a"), release("@fixture/b")],
    {
      "@fixture/a": [
        { name: "package/package.json", content: manifest("@fixture/other") },
      ],
    },
  );
  const result = await check(packDir);
  assert.deepEqual(result.problems, [
    `@fixture/a@${VERSION} contains @fixture/other@${VERSION}`,
  ]);
});

for (const alias of [
  "./package/package.json",
  "package//package.json",
  "package/lib/../package.json",
  "package\\package.json",
  "package/package.json",
]) {
  test(`rejects a second manifest entry named ${alias}`, async () => {
    const packDir = createPackDir(
      [release("@fixture/a"), release("@fixture/b")],
      {
        "@fixture/a": [
          { name: "package/package.json", content: manifest("@fixture/a") },
          { name: alias, content: manifest("@fixture/a", "99.0.0") },
        ],
      },
    );
    const { problems } = await check(packDir);
    const prefix = `@fixture/a@${VERSION} has an entry pnpm could read under another path: `;
    assert.ok(
      problems.some((problem) => problem.startsWith(prefix)),
      problems.join("\n"),
    );
  });
}

test("rejects a manifest that is not a readable file", async () => {
  const packDir = createPackDir(
    [release("@fixture/a"), release("@fixture/b")],
    {
      "@fixture/a": [
        { name: "package/other.json", content: manifest("@fixture/a") },
        { name: "package/package.json", type: "2", linkname: "other.json" },
      ],
    },
  );
  const result = await check(packDir);
  assert.deepEqual(result.problems, [
    `@fixture/a@${VERSION} has no readable package/package.json`,
  ]);
});

test("leaves the plan file for the caller to rewrite", async () => {
  const packDir = createPackDir([release("@fixture/a"), release("@fixture/b")]);
  const before = readFileSync(path.join(packDir, "publish-plan.json"), "utf8");
  await check(packDir, { published: [`@fixture/a@${VERSION}`] });
  assert.equal(
    readFileSync(path.join(packDir, "publish-plan.json"), "utf8"),
    before,
  );
});

test("the packed check rechecks latest after approval and skips an exact version", async (t) => {
  const versions = {};
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      "dist-tags": { latest: "1.2.4" },
      versions,
    }),
  );
  const packDir = createPackDir([release("@fixture/a")]);
  t.after(() => rmSync(packDir, { recursive: true, force: true }));
  const run = () =>
    checkPackedRelease({
      packDir,
      targets: targets.slice(0, 1),
      isPublished: isPublishedOnNpm,
    });
  await assert.rejects(
    run,
    /Cannot publish @fixture\/a@1.2.3 over latest 1.2.4/,
  );
  versions[VERSION] = {};
  assert.equal((await run()).skipped, 1);
});
