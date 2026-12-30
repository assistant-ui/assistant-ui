import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import "@/test/mock-content";
import { listSkills } from "./agent-skills";
import { getLibraryItems } from "./registry";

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

describe("skills in the Library", () => {
  it("shows a short line for people, not the description agents route on", async () => {
    const routed = new Map(
      listSkills().map((skill) => [skill.name, skill.description]),
    );
    const unwritten = (await getLibraryItems("skills"))
      .filter((item) => routed.get(item.name)?.startsWith(item.description))
      .map((item) => item.name);
    expect(unwritten).toEqual([]);
  });
});
