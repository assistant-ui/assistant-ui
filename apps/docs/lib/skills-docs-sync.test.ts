import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listSkills } from "./agent-skills";

const page = readFileSync(
  path.join(__dirname, "../content/docs/(before-you-start)/llm.mdx"),
  "utf8",
);

describe("skills table on the AI tools page", () => {
  it("lists every skill the docs site serves", () => {
    const listed = [...page.matchAll(/^\| `\/([\w-]+)` \|/gm)].map(
      (match) => match[1],
    );
    expect(listed.sort()).toEqual(
      listSkills()
        .map((skill) => skill.name)
        .sort(),
    );
  });
});
