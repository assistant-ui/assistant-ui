import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { readSkillsCommit } from "./lib/skills-commit.mts";
import {
  findSkillsCommitProblems,
  readPinnedCommits,
  runCheck,
  SKILLS_COMMIT_PINS,
} from "./check-skills-commit.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");
const a = "a".repeat(40);
const b = "b".repeat(40);

const bodyFor = (pin, commit) =>
  pin.file.endsWith(".json")
    ? JSON.stringify({ source: `assistant-ui/skills@${commit}` })
    : `export const SKILLS_COMMIT = "${commit}";\n`;

function createRepo(commits) {
  const root = mkdtempSync(path.join(tmpdir(), "aui-skills-commit-"));
  SKILLS_COMMIT_PINS.forEach((pin, index) => {
    const commit = commits[index];
    if (commit === null) return;
    const file = path.join(root, pin.file);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
      file,
      commit === undefined ? "const NOTHING = 1;\n" : bodyFor(pin, commit),
    );
  });
  return root;
}

const withRepo = (commits, assertions) => {
  const root = createRepo(commits);
  try {
    assertions(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

test("accepts pins that agree", () => {
  withRepo([a, a, a], (root) => {
    const { missing, mismatched } = findSkillsCommitProblems(
      readPinnedCommits(root),
    );
    assert.deepEqual(missing, []);
    assert.deepEqual(mismatched, []);
    assert.equal(runCheck(root), true);
  });
});

test("rejects a stale Library reference snapshot", () => {
  withRepo([a, a, a], (root) => {
    const file = "apps/docs/lib/agent-skill-references.generated.json";
    writeFileSync(
      path.join(root, file),
      JSON.stringify({ source: `assistant-ui/skills@${b}`, references: {} }),
    );
    assert.equal(runCheck(root), false);
  });
});

test("rejects an array containing the expected source", () => {
  withRepo([a, a, a], (root) => {
    writeFileSync(
      path.join(root, "apps/docs/lib/agent-skills.generated.json"),
      JSON.stringify({ source: [`assistant-ui/skills@${a}`] }),
    );
    assert.equal(runCheck(root), false);
  });
});

test("refuses ambiguous pins before generating snapshots", () => {
  withRepo([a, a, a], (root) => {
    const pin = SKILLS_COMMIT_PINS[0];
    writeFileSync(
      path.join(root, pin.file),
      `/*\n${bodyFor(pin, b)}*/\n${bodyFor(pin, a)}`,
    );
    assert.throws(() => readSkillsCommit(root), /Expected one skills commit/);
  });
});

test("rejects a constant bumped on its own", () => {
  withRepo([b, a, a], (root) => {
    const { mismatched } = findSkillsCommitProblems(readPinnedCommits(root));
    assert.equal(mismatched.length, 2);
    assert.equal(runCheck(root), false);
  });
});

test("rejects a snapshot left behind by a bump", () => {
  withRepo([b, a, b], (root) => {
    const { mismatched } = findSkillsCommitProblems(readPinnedCommits(root));
    assert.equal(mismatched.length, 1);
    assert.ok(mismatched[0].file.endsWith("agent-skills.generated.json"));
    assert.equal(runCheck(root), false);
  });
});

test("does not read a commit out of a commented-out example", () => {
  const root = createRepo([a, a, a]);
  try {
    const pin = SKILLS_COMMIT_PINS[0];
    writeFileSync(
      path.join(root, pin.file),
      `// export const SKILLS_COMMIT = "${b}";\nexport const SKILLS_COMMIT = "${a}";\n`,
    );
    assert.equal(readSkillsCommit(root), a);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("reports a pin whose file is missing rather than crashing", () => {
  withRepo([a, a, null], (root) => {
    const pins = readPinnedCommits(root);
    const { missing } = findSkillsCommitProblems(pins);
    assert.equal(missing.length, 1);
    assert.ok(missing[0].unreadable);
    assert.equal(runCheck(root), false);
  });
});

test("reports a pin whose declaration it cannot match", () => {
  withRepo([undefined, a, a], (root) => {
    const { missing } = findSkillsCommitProblems(readPinnedCommits(root));
    assert.equal(missing.length, 1);
    assert.throws(() => readSkillsCommit(root), /Expected one skills commit/);
    assert.equal(runCheck(root), false);
  });
});

function runExecutable(root) {
  return spawnSync(
    process.execPath,
    [path.join(repoRoot, "scripts", "check-skills-commit.mjs")],
    {
      encoding: "utf8",
      env: { ...process.env, SKILLS_COMMIT_CHECK_ROOT: root },
    },
  );
}

test("the executable reports agreeing pins and exits 0", () => {
  withRepo([a, a, a], (root) => {
    const result = runExecutable(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /pinned consistently across 3 files/);
  });
});

test("the executable reports drift and exits 1", () => {
  withRepo([a, b, b], (root) => {
    const result = runExecutable(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /pinned inconsistently/);
    assert.match(result.stderr, /regenerate both docs snapshots/);
  });
});

test("the checked-in pins agree", () => {
  assert.equal(runCheck(repoRoot), true);
});
