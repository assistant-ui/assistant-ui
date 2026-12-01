// @vitest-environment jsdom

import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { registry as publishedItems } from "../../../../registry/src/registry";
import { ELEMENT_DEMOS } from "@/components/pages/elements/element-demos";
import { LIBRARY_DEMOS } from "./library-demo";
import { SUB_PROJECT_REGISTRY } from "@/lib/docs-sites";
import { ui } from "@/registry/ui/_registry";
import {
  LIBRARY_ITEM_DEMOS,
  LIBRARY_PACKAGE_DEMOS,
  LIBRARY_RADIX_DEMOS,
  LIBRARY_SKILL_DEMOS,
} from "./library-demos";

const primitiveNames = new Set(
  Object.keys(LIBRARY_ITEM_DEMOS).filter((name) =>
    name.startsWith("primitive-"),
  ),
);

const everyListed = [
  ...Object.values(LIBRARY_ITEM_DEMOS),
  ...Object.values(LIBRARY_RADIX_DEMOS).map((key) => ({ key })),
  ...ui.flatMap((item) =>
    item.meta.demos.flatMap((demo) =>
      [demo.key, demo.radix, demo.proposed, demo.proposedRadix]
        .filter((key) => key !== undefined)
        .map((key) => ({ key })),
    ),
  ),
  ...Object.values(LIBRARY_PACKAGE_DEMOS),
  ...Object.values(LIBRARY_SKILL_DEMOS),
].flat();

describe("Library demos", () => {
  it("loads every demo an item lists", () => {
    const missing = everyListed
      .filter((demo) => !LIBRARY_DEMOS[demo.key] && !ELEMENT_DEMOS[demo.key])
      .map((demo) => demo.key);
    expect(missing).toEqual([]);
  });

  it("loads no demo that no item lists", () => {
    const listed = new Set(everyListed.map((demo) => demo.key));
    expect(
      Object.keys(LIBRARY_DEMOS).filter((key) => !listed.has(key)),
    ).toEqual([]);
  });

  it("shadows no /elements demo", () => {
    expect(
      Object.keys(LIBRARY_DEMOS).filter((key) => key in ELEMENT_DEMOS),
    ).toEqual([]);
  });

  it("gives a primitive a demo only with its docs page and demo file", () => {
    const missing = [...primitiveNames].flatMap((name) => {
      const slug = name.replace(/^primitive-/, "");
      return [
        `content/docs/primitives/${slug}.mdx`,
        `registry/demos/primitives/${slug}.tsx`,
      ].filter((file) => !existsSync(path.join(process.cwd(), file)));
    });
    expect(missing).toEqual([]);
  });

  it("lists package demos only for packages the Library shows", () => {
    const unknown = Object.keys(LIBRARY_PACKAGE_DEMOS).filter(
      (slug) =>
        !(
          slug in SUB_PROJECT_REGISTRY &&
          "oss" in
            SUB_PROJECT_REGISTRY[slug as keyof typeof SUB_PROJECT_REGISTRY]
        ),
    );
    expect(unknown).toEqual([]);
  });

  it("lists demos only for items the registry app publishes", () => {
    const published = new Set(publishedItems.map((item) => item.name));
    const unknown = Object.keys(LIBRARY_ITEM_DEMOS).filter(
      (name) => !published.has(name) && !primitiveNames.has(name),
    );
    expect(unknown).toEqual([]);
  });

  it("gives every UI component a demo", () => {
    expect(
      ui
        .filter((item) => item.meta.demos.length === 0)
        .map((item) => item.name),
    ).toEqual([]);
  });
});
