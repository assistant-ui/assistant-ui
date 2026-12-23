import { readFileSync } from "node:fs";
import path from "node:path";

export const cliSkillFile = "packages/cli/src/lib/agent-skill.ts";

export function readSkillsCommit(
  root = path.resolve(import.meta.dirname, "../.."),
) {
  const source = readFileSync(path.join(root, cliSkillFile), "utf8");
  const commit = /^export const SKILLS_COMMIT = "([0-9a-f]{40})";$/m.exec(
    source,
  )?.[1];
  if (!commit) throw new Error(`Missing skills commit in ${cliSkillFile}`);
  return commit;
}
