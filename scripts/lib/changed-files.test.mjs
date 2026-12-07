import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import {
  changedFilesSince,
  committedRangeChangedFiles,
} from "./changed-files.mjs";

const gitEnv = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
};

const runGit = (cwd, args) => {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: gitEnv,
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};

const makeRepo = () => {
  const repoRoot = mkdtempSync(path.join(tmpdir(), "changed-files-test-"));
  runGit(repoRoot, ["init", "--quiet"]);
  for (const file of ["plain.txt", "line\nbreak.txt"]) {
    writeFileSync(path.join(repoRoot, file), "before");
  }
  runGit(repoRoot, ["add", "--all"]);
  runGit(repoRoot, [
    "-c",
    "user.email=test@example.com",
    "-c",
    "user.name=Test",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "--quiet",
    "-m",
    "base",
  ]);
  return repoRoot;
};

test("changedFilesSince parses NUL-delimited paths", () => {
  const repoRoot = makeRepo();
  try {
    const base = runGit(repoRoot, ["rev-parse", "HEAD"]);
    for (const file of ["plain.txt", "line\nbreak.txt"]) {
      writeFileSync(path.join(repoRoot, file), "after");
    }
    assert.deepEqual(changedFilesSince(base, repoRoot, gitEnv).sort(), [
      "line\nbreak.txt",
      "plain.txt",
    ]);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("changedFilesSince returns an empty list for an unchanged tree", () => {
  const repoRoot = makeRepo();
  try {
    const base = runGit(repoRoot, ["rev-parse", "HEAD"]);
    assert.deepEqual(changedFilesSince(base, repoRoot, gitEnv), []);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("changedFilesSince reports git failures", () => {
  const repoRoot = makeRepo();
  try {
    assert.throws(
      () => changedFilesSince("missing-revision", repoRoot, gitEnv),
      /Unable to determine changed files since missing-revision/,
    );
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("committedRangeChangedFiles resolves the fork point and honors pathspecs", () => {
  const repoRoot = makeRepo();
  try {
    const base = runGit(repoRoot, ["rev-parse", "HEAD"]);
    writeFileSync(path.join(repoRoot, "plain.txt"), "after");
    writeFileSync(path.join(repoRoot, "line\nbreak.txt"), "after");
    runGit(repoRoot, ["add", "--all"]);
    runGit(repoRoot, [
      "-c",
      "user.email=test@example.com",
      "-c",
      "user.name=Test",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "--quiet",
      "-m",
      "head",
    ]);
    const head = runGit(repoRoot, ["rev-parse", "HEAD"]);
    assert.deepEqual(committedRangeChangedFiles(repoRoot, base, head), {
      forkPoint: base,
      files: ["line\nbreak.txt", "plain.txt"],
    });
    assert.deepEqual(
      committedRangeChangedFiles(repoRoot, base, head, ["--", "plain.txt"])
        .files,
      ["plain.txt"],
    );
    assert.throws(() => committedRangeChangedFiles(repoRoot, "missing", head));
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});

test("committedRangeChangedFiles uses the supplied git runner for both commands", () => {
  const calls = [];
  const git = (args) => {
    calls.push(args);
    return args[0] === "merge-base"
      ? "fork\n"
      : "api-surface/a.ts\0packages/b\nfile\0";
  };
  const result = committedRangeChangedFiles(
    ".",
    "base",
    "head",
    ["--", "api-surface", "packages"],
    git,
  );
  assert.deepEqual(calls, [
    ["merge-base", "base", "head"],
    [
      "diff",
      "--name-only",
      "--no-renames",
      "-z",
      "base...head",
      "--",
      "api-surface",
      "packages",
    ],
  ]);
  assert.deepEqual(result, {
    forkPoint: "fork",
    files: ["api-surface/a.ts", "packages/b\nfile"],
  });
});

test("committedRangeChangedFiles diffs a diverged head from its fork point", () => {
  const repoRoot = makeRepo();
  const commit = (message) =>
    runGit(repoRoot, [
      "-c",
      "user.email=test@example.com",
      "-c",
      "user.name=Test",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "--quiet",
      "-m",
      message,
    ]);
  try {
    const forkPoint = runGit(repoRoot, ["rev-parse", "HEAD"]);
    writeFileSync(path.join(repoRoot, "head.txt"), "head");
    runGit(repoRoot, ["add", "--all"]);
    commit("head");
    const head = runGit(repoRoot, ["rev-parse", "HEAD"]);
    runGit(repoRoot, ["checkout", "--quiet", forkPoint]);
    writeFileSync(path.join(repoRoot, "base.txt"), "base");
    runGit(repoRoot, ["add", "--all"]);
    commit("base");
    const base = runGit(repoRoot, ["rev-parse", "HEAD"]);
    assert.deepEqual(committedRangeChangedFiles(repoRoot, base, head), {
      forkPoint,
      files: ["head.txt"],
    });
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
});
