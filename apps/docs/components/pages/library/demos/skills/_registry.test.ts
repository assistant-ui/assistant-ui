import { describe, expect, it } from "vitest";
import references from "../../../../../lib/agent-skill-references.generated.json";
import { getSkills } from "../../../../../lib/agent-skills";
import { SKILL_DEMOS } from "./_registry";

const referenceFiles: Record<string, { path: string; content: string }[]> =
  references.references;

function skillFile(skill: string, file: string) {
  if (file === "SKILL.md")
    return getSkills().find((entry) => entry.name === skill)?.content;
  return referenceFiles[skill]?.find((entry) => entry.path === file)?.content;
}

// A script may re-wrap a long line of the file, which adds line breaks and trailing commas, so the two are compared without either.
const squeeze = (text: string) => text.replaceAll(/[\s,]+/g, "");

describe("skill demos", () => {
  it("gives every skill three prompts", () => {
    expect(Object.keys(SKILL_DEMOS).sort()).toEqual(
      getSkills()
        .map((skill) => skill.name)
        .sort(),
    );
    for (const prompts of Object.values(SKILL_DEMOS)) {
      expect(prompts).toHaveLength(3);
    }
  });

  it.each(
    Object.entries(SKILL_DEMOS).flatMap(([skill, prompts]) =>
      prompts.map((entry) => [skill, entry.prompt, entry] as const),
    ),
  )("%s: %s shows only what the file it reads says", (skill, _, entry) => {
    const file = skillFile(skill, entry.reads);
    expect(file, `${skill}/${entry.reads} exists`).toBeDefined();
    const known = squeeze(file ?? "");
    for (const step of entry.steps) {
      for (const line of step.code.split("\n").map(squeeze).filter(Boolean)) {
        expect(known, `${skill}/${entry.reads}`).toContain(line);
      }
    }
  });
});
