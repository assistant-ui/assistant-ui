import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { appInputs, changedInput } from "./vercel-ignore-unchanged.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const script = path.join(repoRoot, "scripts/vercel-ignore-unchanged.mjs");
const production = { production: true };
const preview = { production: false };

test("the setup app runs this ignore step after the version-branch one", () => {
  const config = JSON.parse(
    readFileSync(path.join(repoRoot, "apps/setup/vercel.json"), "utf8"),
  );
  assert.equal(
    config.ignoreCommand,
    "bash ../../scripts/vercel-ignore-changeset-release.sh || node ../../scripts/vercel-ignore-unchanged.mjs",
  );
});

test("production follows the app's workspace dependency graph", () => {
  const inputs = appInputs(repoRoot, "apps/setup", production);
  for (const input of [
    "apps/setup",
    "packages/setup-agent",
    "packages/ui",
    "packages/react",
    "packages/core",
    "packages/assistant-stream",
    "packages/tw-shimmer",
    "packages/x-buildutils",
    "pnpm-lock.yaml",
    "turbo.json",
  ]) {
    assert.ok(inputs.includes(input), `apps/setup should watch ${input}`);
  }
  for (const input of ["apps/docs", "packages/react-ink", "python"]) {
    assert.ok(!inputs.includes(input), `apps/setup should not watch ${input}`);
  }
});

test("production builds for source changes and skips the rest", () => {
  const changed = (files) =>
    changedInput(repoRoot, "apps/setup", files, production);
  for (const file of [
    "apps/setup/app/page.tsx",
    "packages/core/src/index.ts",
    "packages/ui/src/components/react/assistant-ui/elements/composer.tsx",
    "packages/ui/src/components/react/assistant-ui/atif-ui/heredoc.test.ts",
    "packages/setup-agent/package.json",
    "pnpm-lock.yaml",
  ]) {
    assert.equal(changed([file]), file);
  }
  assert.equal(
    changed([
      ".github/workflows/code-quality.yaml",
      "apps/docs/content/docs/index.mdx",
      "apps/setup/lib/config.test.ts",
      "packages/core/src/index.test.ts",
      "packages/core/src/index.spec.ts",
      "packages/core/src/__tests__/helper.ts",
      "packages/ui/vitest.peer-react18.config.ts",
      "packages/cmdfold/README.md",
      "packages/react-ink/src/index.ts",
      "python/assistant-stream/pyproject.toml",
      ".changeset/some-change.md",
    ]),
    undefined,
  );
});

test("a preview builds only when the app's own files change", () => {
  const changed = (files) =>
    changedInput(repoRoot, "apps/setup", files, preview);
  assert.equal(
    changed(["packages/core/src/index.ts", "apps/setup/app/page.tsx"]),
    "apps/setup/app/page.tsx",
  );
  assert.equal(
    changed(["packages/core/src/index.ts", "pnpm-lock.yaml"]),
    undefined,
  );
  assert.equal(changed(["apps/setup/lib/config.test.ts"]), undefined);
});

test("the command builds on a same-commit redeploy", () => {
  const head = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  }).stdout.trim();
  const result = spawnSync(process.execPath, [script], {
    cwd: path.join(repoRoot, "apps/setup"),
    encoding: "utf8",
    env: {
      ...process.env,
      VERCEL_ENV: "production",
      VERCEL_GIT_PREVIOUS_SHA: head,
    },
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /^Building: same-commit redeploy /);
});

test("the command skips when only unrelated files changed since the last deployment", () => {
  const worktree = mkdtempSync(path.join(tmpdir(), "vercel-ignore-"));
  const runGit = (args, cwd = worktree) => {
    const res = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.equal(res.status, 0, res.stderr);
    return res.stdout.trim();
  };
  try {
    runGit(["worktree", "add", "--detach", worktree, "HEAD"], repoRoot);
    const base = runGit(["rev-parse", "HEAD"]);
    writeFileSync(path.join(worktree, "README.md"), "unrelated change\n");
    runGit(["add", "README.md"]);
    runGit([
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "--no-verify",
      "-m",
      "unrelated",
    ]);
    const result = spawnSync(
      process.execPath,
      [path.join(worktree, "scripts/vercel-ignore-unchanged.mjs")],
      {
        cwd: path.join(worktree, "apps/setup"),
        encoding: "utf8",
        env: {
          ...process.env,
          VERCEL_ENV: "production",
          VERCEL_GIT_PREVIOUS_SHA: base,
        },
      },
    );
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /^Skipping build: /);
  } finally {
    spawnSync("git", ["worktree", "remove", "--force", worktree], {
      cwd: repoRoot,
    });
    rmSync(worktree, { recursive: true, force: true });
  }
});

test("production builds when there is no earlier deployment", () => {
  const env = { ...process.env, VERCEL_ENV: "production" };
  delete env.VERCEL_GIT_PREVIOUS_SHA;
  const result = spawnSync(process.execPath, [script], {
    cwd: path.join(repoRoot, "apps/setup"),
    encoding: "utf8",
    env,
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /^Building: no earlier production deployment/);
});
