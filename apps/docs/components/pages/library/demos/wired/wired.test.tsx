// @vitest-environment jsdom

import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { registry as publishedItems } from "../../../../../../registry/src/registry";
import { WIRED_DEMO_COMPONENTS } from "./wired-demos";
import { WIRED_DEMOS, WIRED_THREAD_FILE, wiredDemoKey } from "./wired";

describe("wired demos", () => {
  it("loads a demo for every entry and no other", () => {
    expect(Object.keys(WIRED_DEMO_COMPONENTS).sort()).toEqual(
      WIRED_DEMOS.map((demo) => wiredDemoKey(demo.slug)).sort(),
    );
  });

  it("has a source file for every entry, and the thread they share", () => {
    expect(
      [
        WIRED_THREAD_FILE,
        ...WIRED_DEMOS.map((demo) => `${demo.slug}.tsx`),
      ].filter((file) => !existsSync(path.join(__dirname, file))),
    ).toEqual([]);
  });

  it("wires only elements the registry app publishes, each once", () => {
    const published = new Set(publishedItems.map((item) => item.name));
    const elements = WIRED_DEMOS.map((demo) => demo.element);
    expect(elements.filter((name) => !published.has(name))).toEqual([]);
    expect(new Set(elements).size).toBe(elements.length);
  });
});
