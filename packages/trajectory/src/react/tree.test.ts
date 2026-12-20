import { describe, expect, it } from "vitest";

const at = (path: string) => new URL(path, import.meta.url).pathname;

const sourceOf = async (url: URL): Promise<string> =>
  (
    (await import(/* @vite-ignore */ `${url.pathname}?raw`)) as {
      default: string;
    }
  ).default;

const reachable = async (entry: string) => {
  const seen = new Set<string>();
  const visit = async (url: URL) => {
    if (seen.has(url.pathname)) return;
    seen.add(url.pathname);
    for (const [, path] of (await sourceOf(url)).matchAll(
      /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g,
    ))
      await visit(new URL(path!, url));
  };
  await visit(new URL(entry, import.meta.url));
  return seen;
};

describe("@assistant-ui/trajectory/react/tree", () => {
  it("reaches neither the converter nor the highlighter", async () => {
    const files = await reachable("./tree.ts");
    expect(files).toContain(at("./transcript.tsx"));
    expect(files).not.toContain(at("../tree.ts"));
    expect(files).not.toContain(at("../tree/highlight.ts"));
    expect(files).not.toContain(at("../tree/convert.ts"));
  });

  it("is what the document path draws with, which does load the converter", async () => {
    expect(await reachable("./document.tsx")).toContain(at("../tree.ts"));
  });
});
