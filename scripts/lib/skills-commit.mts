import { readFileSync } from "node:fs";
import path from "node:path";

export const cliSkillFile = "packages/cli/src/lib/agent-skill.ts";

export function readSkillsCommit(
  root = path.resolve(import.meta.dirname, "../.."),
) {
  const source = readFileSync(path.join(root, cliSkillFile), "utf8");
  const matches = [
    ...source.matchAll(/^export const SKILLS_COMMIT = "([0-9a-f]{40})";$/gm),
  ];
  if (matches.length !== 1)
    throw new Error(
      `Expected one skills commit in ${cliSkillFile}, found ${matches.length}`,
    );
  return matches[0]![1]!;
}
