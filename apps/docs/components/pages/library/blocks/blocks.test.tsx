// @vitest-environment jsdom

import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { registry as publishedItems } from "../../../../../registry/src/registry";
import { BLOCK_DEMOS } from "./block-demos";
import { blockDemoKey, LIBRARY_BLOCKS } from "./blocks";

describe("Library blocks", () => {
  it("loads a demo for every block and no other", () => {
    expect(Object.keys(BLOCK_DEMOS).sort()).toEqual(
      LIBRARY_BLOCKS.map((block) => blockDemoKey(block.slug)).sort(),
    );
  });

  it("lists only source files that exist, the block's own first", () => {
    const wrong = LIBRARY_BLOCKS.flatMap((block) =>
      block.files[0] === `${block.slug}.tsx`
        ? block.files.filter((file) => !existsSync(path.join(__dirname, file)))
        : [block.slug],
    );
    expect(wrong).toEqual([]);
  });

  it("uses only items the registry app publishes", () => {
    const published = new Set(publishedItems.map((item) => item.name));
    expect(
      LIBRARY_BLOCKS.flatMap((block) =>
        block.elements.filter((name) => !published.has(name)),
      ),
    ).toEqual([]);
  });

  it("gives each block its own slug", () => {
    const slugs = LIBRARY_BLOCKS.map((block) => block.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
