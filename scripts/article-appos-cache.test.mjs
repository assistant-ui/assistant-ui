import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

// The docs build makes the appOS bundles of the examples it embeds
// (apps/docs/scripts/build-appos-examples.mjs) and keeps them in its own
// outputs. Each such example is a workspace devDependency of the docs, so a
// cached docs build must miss when one of them changes, and what the example
// imports must build first. The docs build runs `next build` in the example
// itself, in the example's `.next`, so the example's own build must finish
// before it. The other docs tasks don't use the example's build and must not
// run it. This runs Turbo's planner on a three-package fixture with the
// repo's real turbo.json files.
const repo = resolve(import.meta.dirname, "..");
const docs = "apps/docs";
const app = "examples/with-article-assistant";
const name = "with-article-assistant";
const lib = "packages/lib";
const libName = "@assistant-ui/fixture-lib";
const docsName = "@assistant-ui/docs-site";
const bundle = "public/appos/with-article-assistant.0123456789ab.wbn";

test("the docs tasks follow the appOS examples without building them", (t) => {
  const fixture = mkdtempSync(join(tmpdir(), "aui-appos-cache-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const write = (file, contents) => {
    const target = join(fixture, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(
      target,
      typeof contents === "string" || Buffer.isBuffer(contents)
        ? contents
        : JSON.stringify(contents),
    );
  };
  const { packageManager } = JSON.parse(
    readFileSync(join(repo, "package.json"), "utf8"),
  );
  write("package.json", { private: true, packageManager });
  write(
    "pnpm-workspace.yaml",
    `packages:\n  - ${docs}\n  - ${app}\n  - ${lib}\nverifyDepsBeforeRun: false\n`,
  );
  write(
    "pnpm-lock.yaml",
    `lockfileVersion: '9.0'\nimporters:\n  .: {}\n  ${docs}:\n    devDependencies:\n      ${name}:\n        specifier: workspace:*\n        version: link:../../${app}\n  ${app}:\n    dependencies:\n      '${libName}':\n        specifier: workspace:*\n        version: link:../../${lib}\n  ${lib}: {}\n`,
  );
  for (const file of [
    "turbo.json",
    `${docs}/turbo.json`,
    `${app}/turbo.json`,
    ".gitignore",
    `${docs}/.gitignore`,
  ]) {
    write(file, readFileSync(join(repo, file)));
  }
  const scripts = {
    build: "node -e 0",
    typecheck: "node -e 0",
    test: "node -e 0",
    "test:coverage": "node -e 0",
    dev: "node -e 0",
  };
  write(`${docs}/package.json`, {
    name: docsName,
    private: true,
    scripts: { ...scripts, build: "node build.mjs" },
    devDependencies: { [name]: "workspace:*" },
  });
  write(`${app}/package.json`, {
    name,
    private: true,
    scripts,
    dependencies: { [libName]: "workspace:*" },
  });
  write(`${lib}/package.json`, {
    name: libName,
    private: true,
    scripts: { build: "node -e 0" },
  });
  write(`${app}/app/page.tsx`, "export default function Page() {}\n");
  write(
    `${docs}/build.mjs`,
    `import {mkdirSync, writeFileSync} from "node:fs";
mkdirSync("public/appos", {recursive: true});
writeFileSync("${bundle}", "built");`,
  );

  const turbo = (task, ...args) =>
    execFileSync(
      join(repo, "node_modules/.bin/turbo"),
      ["run", task, `--filter=${docsName}`, "--cache=local:rw", ...args],
      {
        cwd: fixture,
        encoding: "utf8",
        env: { ...process.env, TURBO_TELEMETRY_DISABLED: "1" },
        stdio: "pipe",
        timeout: 30_000,
      },
    );
  const plan = (task = "build") => {
    const { tasks } = JSON.parse(turbo(task, "--dry=json"));
    const docsTask = tasks.find(
      (entry) => entry.taskId === `${docsName}#${task}`,
    );
    assert.ok(docsTask);
    const run = tasks
      .filter((entry) => entry.command !== "<NONEXISTENT>")
      .map((entry) => entry.taskId);
    return { ...docsTask, run };
  };

  for (const task of ["build", "dev", "typecheck", "test", "test:coverage"]) {
    const { run } = plan(task);
    assert.ok(
      run.includes(`${libName}#build`),
      `docs ${task}: what the example imports builds first`,
    );
    assert.equal(
      run.includes(`${name}#build`),
      task === "build",
      `docs ${task}: the example's own build runs only for the docs build`,
    );
  }

  const baseline = plan();
  assert.ok(
    baseline.dependencies.includes(`${name}#build`),
    "the example's own build finishes before the docs build",
  );
  assert.ok(
    baseline.outputs.includes("public/appos/**"),
    "the docs build caches the bundles it writes",
  );

  // pnpm records its own version in the lockfile on the first run, which the
  // root inputs see, so the cache is checked from the second run on.
  turbo("build");
  turbo("build");
  rmSync(join(fixture, docs, "public"), { recursive: true });
  assert.equal(plan().cache.status, "HIT");
  turbo("build");
  assert.ok(
    existsSync(join(fixture, docs, bundle)),
    "a cache hit restores the bundles",
  );

  const cached = plan();
  write(
    `${app}/app/page.tsx`,
    "export default function Page() { return 1; }\n",
  );
  assert.notEqual(plan().hash, cached.hash, "an example edit misses");
  write(`${app}/app/page.tsx`, "export default function Page() {}\n");
  assert.equal(plan().hash, cached.hash, "reverting it hits again");
});
