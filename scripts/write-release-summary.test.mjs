import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { writeReleaseSummary } from "./write-release-summary.mjs";

function releaseRepo(t, { packages }) {
  const cwd = mkdtempSync(path.join(tmpdir(), "aui-release-summary-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  git("init", "--quiet");
  git("config", "user.name", "test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");

  const write = (version, changelog) => {
    for (const [dir, name] of packages) {
      mkdirSync(path.join(cwd, dir), { recursive: true });
      writeFileSync(
        path.join(cwd, dir, "package.json"),
        JSON.stringify({ name, version }),
      );
      if (changelog) {
        writeFileSync(path.join(cwd, dir, "CHANGELOG.md"), changelog);
      }
    }
    git("add", "-A");
  };
  return { cwd, git, write };
}

async function summarize(t, cwd, { targets, packageDirs, releaseSha }) {
  const previousCwd = process.cwd();
  const previousEnv = { ...process.env };
  t.after(() => {
    process.chdir(previousCwd);
    process.env = previousEnv;
  });
  process.chdir(cwd);
  process.env.TARGETS_JSON = JSON.stringify(targets);
  process.env.PACKAGE_DIRS = JSON.stringify(packageDirs);
  process.env.RELEASE_SHA = releaseSha;

  let written;
  const core = {
    summary: {
      addRaw(text) {
        written = text;
        return { write: async () => {} };
      },
    },
    info() {},
  };
  await writeReleaseSummary({ core });
  return written;
}

test("finds the changelog entry for a version with regex metacharacters", async (t) => {
  const version = "1.0.0-rc+build.1";
  const { cwd, git, write } = releaseRepo(t, {
    packages: [["packages/a", "pkg-a"]],
  });
  write("0.9.0");
  git("commit", "--quiet", "-m", "chore: update versions");
  write("0.9.0");
  writeFileSync(path.join(cwd, "feature.txt"), "x");
  git("add", "-A");
  git("commit", "--quiet", "-m", "feat: a change");
  write(
    version,
    [
      "# pkg-a",
      "",
      // Under a dot-only escape, `+` stays a quantifier and this decoy is
      // the heading that matches.
      "## 1.0.0-rcbuild.1",
      "",
      "- decoy entry",
      "",
      `## ${version}`,
      "",
      "- the real entry",
      "",
      "## 0.9.0",
      "",
      "- older entry",
      "",
    ].join("\n"),
  );
  git("commit", "--quiet", "-m", "chore: update versions");
  const releaseSha = git("rev-parse", "HEAD");

  const summary = await summarize(t, cwd, {
    targets: [
      { name: "pkg-a", version, latestVersion: "0.9.0", dir: "packages/a" },
    ],
    packageDirs: ["packages/a"],
    releaseSha,
  });

  assert.match(
    summary,
    /\| `pkg-a` \| 0\.9\.0 \| \*\*1\.0\.0-rc\+build\.1\*\* \|/,
  );
  assert.match(
    summary,
    /<summary><code>pkg-a@1\.0\.0-rc\+build\.1<\/code><\/summary>\n\n- the real entry\n<\/details>/,
  );
  assert.doesNotMatch(summary, /decoy entry|older entry/);
  assert.match(
    summary,
    /### Commits in This Release\n\n```\n[0-9a-f]+ chore: update versions\n[0-9a-f]+ feat: a change\n```/,
  );
});

test("does not take a longer version's heading as the entry", async (t) => {
  const { cwd, git, write } = releaseRepo(t, {
    packages: [["packages/a", "pkg-a"]],
  });
  write("1.2.3", "# pkg-a\n\n## 1.2.30\n\n- a later release\n");
  git("commit", "--quiet", "-m", "release");
  const releaseSha = git("rev-parse", "HEAD");

  const summary = await summarize(t, cwd, {
    targets: [
      {
        name: "pkg-a",
        version: "1.2.3",
        latestVersion: null,
        dir: "packages/a",
      },
    ],
    packageDirs: ["packages/a"],
    releaseSha,
  });

  assert.match(summary, /- `pkg-a@1\.2\.3` — _no changelog entry_/);
  assert.doesNotMatch(summary, /a later release/);
});
