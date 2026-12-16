import path from "node:path";
import { evaluate } from "@mdx-js/mdx";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps, ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import { prerender } from "react-dom/static";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rehypeCode } from "fumadocs-core/mdx-plugins/rehype-code";
import rehypeDocsCode from "./rehype-docs-code.mjs";
import { docsCodeOptions, withDocsCodeBlock } from "./docs-code";

// The on-disk highlight cache lives in memory here.
const disk = vi.hoisted(() => new Map<string, string>());

// Farm's unstable_cache keeps results across cases, so each render reaches the
// disk cache here.
vi.mock("@farm.js/core/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/cache")>()),
  unstable_cache: <T,>(fn: T) => fn,
}));

vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  readFile: async (file: string) => {
    const value = disk.get(file);
    if (value === undefined) throw new Error("ENOENT");
    return value;
  },
  writeFile: async (file: string, value: string) => {
    disk.set(file, value);
  },
  rename: async (from: string, to: string) => {
    const value = disk.get(from);
    if (value === undefined) throw new Error("ENOENT");
    disk.delete(from);
    disk.set(to, value);
  },
  rm: async (file: string) => {
    disk.delete(file);
  },
  mkdir: async () => undefined,
}));

const SOURCE = `
Intro with \`inline code\`.

\`\`\`tsx title="app/page.tsx" {2}
export default function Page() {
  return <div className="a">hi</div>; // [!code ++]
}
\`\`\`

\`\`\`
plain fence, no language
\`\`\`

\`\`\`ts tab="One"
const one = 1;
\`\`\`

\`\`\`sh
npx assistant-ui@latest setup
\`\`\`
`;

// Stand-ins that print the props the real components receive.
const baseComponents = (): MDXComponents => ({
  pre: ({
    title,
    icon,
    children,
    ...rest
  }: ComponentProps<"pre"> & { title?: string; icon?: string }) => (
    <figure data-title={title} data-icon={icon}>
      <pre {...rest}>{children}</pre>
    </figure>
  ),
  Tab: ({ value, children }: { value: string; children: ReactNode }) => (
    <section data-tab={value}>{children}</section>
  ),
});

async function renderMdx(
  rehypePlugins: Parameters<typeof evaluate>[1]["rehypePlugins"],
  components: MDXComponents,
) {
  const { default: Content } = await evaluate(SOURCE, {
    ...runtime,
    rehypePlugins,
  });
  const { prelude } = await prerender(<Content components={components} />);
  return new Response(prelude).text();
}

describe("render-time code highlighting", () => {
  beforeEach(() => disk.clear());
  afterEach(() => vi.unstubAllEnvs());

  it("compiles fences to DocsCodeBlock without any highlighted spans", async () => {
    const { compile } = await import("@mdx-js/mdx");
    const out = String(
      await compile(SOURCE, { rehypePlugins: [rehypeDocsCode] }),
    );
    expect(out).toContain("DocsCodeBlock");
    expect(out).not.toContain("--shiki");
  });

  it("reuses a highlighted block from the disk cache", async () => {
    const first = await renderMdx(
      [rehypeDocsCode],
      withDocsCodeBlock(baseComponents()),
    );
    expect(disk.size).toBe(4);
    for (const [file, value] of disk)
      disk.set(file, value.replaceAll("setup", "from-cache"));
    const second = await renderMdx(
      [rehypeDocsCode],
      withDocsCodeBlock(baseComponents()),
    );
    expect(first).toContain("setup");
    expect(second).not.toContain("setup");
    expect(second).toBe(first.replaceAll("setup", "from-cache"));
  });

  it("copies a seeded highlight into the cache instead of highlighting", async () => {
    const first = await renderMdx(
      [rehypeDocsCode],
      withDocsCodeBlock(baseComponents()),
    );
    const cacheDir = path.join(process.cwd(), ".farm/cache/docs-code");
    const seedDir = path.join(path.sep, "seed");
    const cached = [...disk];
    disk.clear();
    for (const [file, value] of cached)
      disk.set(
        path.join(seedDir, path.relative(cacheDir, file)),
        value.replaceAll("setup", "from-seed"),
      );
    vi.stubEnv("DOCS_CODE_SEED_DIR", seedDir);

    const second = await renderMdx(
      [rehypeDocsCode],
      withDocsCodeBlock(baseComponents()),
    );

    expect(second).toBe(first.replaceAll("setup", "from-seed"));
    for (const [file, value] of cached)
      expect(disk.get(file)).toBe(value.replaceAll("setup", "from-seed"));
  });

  it("paints tokens with the palette classes, not inline colors", async () => {
    const html = await renderMdx(
      [rehypeDocsCode],
      withDocsCodeBlock(baseComponents()),
    );
    expect(html).toMatch(/<span class="sl-[0-9a-f]{6} sd-[0-9a-f]{6}"/);
    expect(html).not.toMatch(/<span[^>]*style="--shiki-(light|dark):#/);
  });

  it("renders the same HTML as highlighting at compile time", async () => {
    const compileTime = await renderMdx(
      [[rehypeCode, docsCodeOptions]],
      baseComponents(),
    );
    const renderTime = await renderMdx(
      [rehypeDocsCode],
      withDocsCodeBlock(baseComponents()),
    );
    expect(compileTime).toContain("--shiki-dark");
    expect(compileTime).toContain('data-title="app/page.tsx"');
    expect(compileTime).toContain('data-tab="One"');
    expect(renderTime).toBe(compileTime);
  });
});
