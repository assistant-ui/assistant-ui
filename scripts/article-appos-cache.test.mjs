import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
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
// cached docs build must miss when one of them changes, and the example's own
// build must run first. This runs Turbo's planner on a two-package fixture
// with the repo's real turbo.json files.
const repo = resolve(import.meta.dirname, "..");
const docs = "apps/docs";
const app = "examples/with-article-assistant";
const name = "with-article-assistant";
const docsName = "@assistant-ui/docs-site";

test("the docs build's cache follows the appOS examples it embeds", (t) => {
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
    `packages:\n  - ${docs}\n  - ${app}\nverifyDepsBeforeRun: false\n`,
  );
  write(
    "pnpm-lock.yaml",
    `lockfileVersion: '9.0'\nimporters:\n  .: {}\n  ${docs}:\n    devDependencies:\n      ${name}:\n        specifier: workspace:*\n        version: link:../../${app}\n  ${app}: {}\n`,
  );
  for (const file of ["turbo.json", `${docs}/turbo.json`, ".gitignore"]) {
    write(file, readFileSync(join(repo, file)));
  }
  write(`${docs}/package.json`, {
    name: docsName,
    private: true,
    scripts: { build: "node -e 0" },
    devDependencies: { [name]: "workspace:*" },
  });
  write(`${app}/package.json`, {
    name,
    private: true,
    scripts: { build: "node -e 0" },
  });
  write(`${app}/app/page.tsx`, "export default function Page() {}\n");

  const plan = () => {
    const { tasks } = JSON.parse(
      execFileSync(
        join(repo, "node_modules/.bin/turbo"),
        ["run", "build", `--filter=${docsName}`, "--dry=json"],
        {
          cwd: fixture,
          encoding: "utf8",
          env: { ...process.env, TURBO_TELEMETRY_DISABLED: "1" },
          stdio: "pipe",
          timeout: 30_000,
        },
      ),
    );
    const task = tasks.find((entry) => entry.taskId === `${docsName}#build`);
    assert.ok(task);
    return task;
  };

  const baseline = plan();
  assert.ok(
    baseline.dependencies.includes(`${name}#build`),
    "the example builds before the docs",
  );
  assert.ok(
    baseline.outputs.includes("public/appos/**"),
    "the docs build caches the bundles it writes",
  );

  write(
    `${app}/app/page.tsx`,
    "export default function Page() { return 1; }\n",
  );
  assert.notEqual(plan().hash, baseline.hash, "an example edit misses");
  write(`${app}/app/page.tsx`, "export default function Page() {}\n");
  assert.equal(plan().hash, baseline.hash, "reverting it hits again");
});
