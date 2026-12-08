import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getElement } from "@/components/pages/elements/registry";
import { ELEMENT_DEMO_ENTRIES } from "./_registry";

describe("ELEMENT_DEMO_ENTRIES", () => {
  it("lists every demo file in this folder, once, under a catalog element", () => {
    const files = readdirSync(__dirname)
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => file.replace(/\.tsx$/, ""))
      .sort();
    const slugs = ELEMENT_DEMO_ENTRIES.map((entry) => entry.slug);

    expect([...slugs].sort()).toEqual(files);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.filter((slug) => !getElement(slug))).toEqual([]);
  });

  it.each(ELEMENT_DEMO_ENTRIES.map((entry) => [entry.slug, entry] as const))(
    "%s names functions its files export, under unique keys",
    async (_, entry) => {
      const names = [...entry.looks, ...entry.states].map(({ demo }) => demo);
      const demos = await Promise.all(names.map((name) => entry.demo(name)));
      expect(names.filter((_, i) => typeof demos[i] !== "function")).toEqual(
        [],
      );
      if (entry.wired) expect(typeof (await entry.wired())).toBe("function");

      const keys = [...entry.looks, ...entry.states].map(({ key }) => key);
      expect(new Set(keys).size).toBe(keys.length);
      expect(entry.states.map(({ key }) => key)).not.toContain("default");
    },
  );
});
