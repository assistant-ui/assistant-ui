import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));

const reachable = (entry: string) => {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    for (const [, path] of source.matchAll(
      /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g,
    ))
      visit(resolve(dirname(file), path!));
  };
  visit(resolve(here, entry));
  return seen;
};

describe("@assistant-ui/trajectory/react/tree", () => {
  it("reaches neither the converter nor the highlighter", () => {
    const files = reachable("tree.ts");
    expect(files).toContain(resolve(here, "transcript.tsx"));
    expect(files).not.toContain(resolve(here, "../tree.ts"));
    expect(files).not.toContain(resolve(here, "../tree/highlight.ts"));
    expect(files).not.toContain(resolve(here, "../tree/convert.ts"));
  });

  it("is what the document path draws with, which does load the converter", () => {
    expect(reachable("document.tsx")).toContain(resolve(here, "../tree.ts"));
  });
});
