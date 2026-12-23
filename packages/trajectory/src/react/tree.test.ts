import { describe, expect, it } from "vitest";

const at = (path: string) => new URL(path, import.meta.url).pathname;

const sourceOf = async (url: URL): Promise<string> =>
  (
    (await import(/* @vite-ignore */ `${url.pathname}?raw`)) as {
      default: string;
    }
  ).default;

/** Every file an entry reaches by relative imports, static or dynamic, and every package it imports. */
const reachable = async (entry: string) => {
  const files = new Set<string>();
  const packages = new Set<string>();
  const visit = async (url: URL) => {
    if (files.has(url.pathname)) return;
    files.add(url.pathname);
    for (const [, path] of (await sourceOf(url)).matchAll(
      /(?:from|import)\s*\(?\s*["']([^"']+)["']/g,
    ))
      if (path!.startsWith(".")) await visit(new URL(path!, url));
      else packages.add(path!);
  };
  await visit(new URL(entry, import.meta.url));
  return { files, packages };
};

describe("@assistant-ui/trajectory/react/tree", () => {
  it("reaches neither the converter nor the highlighter", async () => {
    const { files, packages } = await reachable("./tree.ts");
    expect(files).toContain(at("./transcript.tsx"));
    expect(files).not.toContain(at("../tree.ts"));
    expect(files).not.toContain(at("../tree/highlight.ts"));
    expect(files).not.toContain(at("../tree/convert.ts"));
    for (const module of [
      "action",
      "call",
      "context",
      "file-diff",
      "label",
      "tasks",
    ])
      expect(files).not.toContain(at(`../tree/${module}.ts`));
    expect(
      [...packages].filter((p) => /^(shiki|mdast-|micromark)/.test(p)),
    ).toEqual([]);
  });

  it("is what the document path draws with, which does load the converter", async () => {
    const { files, packages } = await reachable("./document.tsx");
    expect(files).toContain(at("../tree.ts"));
    expect([...packages].some((p) => p.startsWith("shiki"))).toBe(true);
  });
});
