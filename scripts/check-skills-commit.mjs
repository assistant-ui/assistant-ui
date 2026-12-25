import { readFileSync } from "node:fs";
import path from "node:path";
import { cliSkillFile, readSkillsCommit } from "./lib/skills-commit.mts";
import { isExecutedAsMain } from "./lib/main.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");

const cli = {
  file: cliSkillFile,
  describes: "the commit `assistant-ui agent` fetches",
};

export const SKILLS_COMMIT_PINS = [
  cli,
  ...["agent-skills", "agent-skill-references"].map((name) => ({
    file: `apps/docs/lib/${name}.generated.json`,
    describes: `the commit the ${name} snapshot was generated from`,
    regenerateWith: "pnpm -C apps/docs generate:agent-skills",
  })),
];

export function readPinnedCommits(root = repoRoot) {
  return SKILLS_COMMIT_PINS.map((pin) => {
    try {
      if (pin === cli) return { ...pin, commit: readSkillsCommit(root) };
      const { source } = JSON.parse(
        readFileSync(path.join(root, pin.file), "utf8"),
      );
      const commit =
        typeof source === "string"
          ? /^assistant-ui\/skills@([0-9a-f]{40})$/.exec(source)?.[1]
          : undefined;
      return { ...pin, commit };
    } catch (error) {
      return { ...pin, commit: undefined, unreadable: error };
    }
  });
}

export function findSkillsCommitProblems(readPins) {
  const missing = readPins.filter((pin) => pin.commit === undefined);
  if (missing.length > 0) return { missing, mismatched: [] };

  const [first] = readPins;
  return {
    missing,
    mismatched: readPins.filter((pin) => pin.commit !== first.commit),
  };
}

export function runCheck(root = repoRoot) {
  const pins = readPinnedCommits(root);
  const { missing, mismatched } = findSkillsCommitProblems(pins);

  for (const pin of missing) {
    console.error(
      pin.unreadable
        ? `Could not read ${pin.file}: ${pin.unreadable.message}`
        : `Could not read a 40-character skills commit from ${pin.file}.`,
    );
  }

  if (mismatched.length > 0) {
    console.error("The assistant-ui/skills commit is pinned inconsistently:\n");
    for (const pin of pins) {
      console.error(`  ${pin.commit}  ${pin.file} (${pin.describes})`);
    }
    console.error(
      "\nSet the CLI commit and regenerate both docs snapshots in the same change.",
    );
    for (const pin of pins) {
      if (pin.regenerateWith) {
        console.error(
          `${pin.file} moves only through \`${pin.regenerateWith}\`.`,
        );
      }
    }
  }

  if (missing.length > 0 || mismatched.length > 0) return false;

  console.log(
    `The assistant-ui/skills commit is pinned consistently across ${pins.length} files. (${pins[0].commit})`,
  );
  return true;
}

if (isExecutedAsMain(import.meta.url, process.argv[1])) {
  if (!runCheck(process.env.SKILLS_COMMIT_CHECK_ROOT)) process.exit(1);
}
