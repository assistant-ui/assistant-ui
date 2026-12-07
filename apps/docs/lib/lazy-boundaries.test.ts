import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// A lazily loaded component whose chunk fails to load throws to the nearest
// error boundary, and without a `FallbackBoundary` in its wrapper that is the
// whole page (AGENTS.md). This reads the source: every `React.lazy` or
// `lib/dynamic` component rendered in its own file must sit inside a
// `FallbackBoundary` there, and one rendered elsewhere must be listed below
// with the wrapper that renders it.

const docsRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const rel = (file: string) => relative(docsRoot, file).replaceAll("\\", "/");

/** Files whose lazy components a wrapper elsewhere renders, and that wrapper. */
const RENDERED_BY: Record<string, string> = {
  "components/pages/home/hero-scenes/index.tsx":
    "components/pages/home/hero-demos.tsx",
  "components/pages/elements/element-demos.tsx":
    "components/pages/elements/element-demos.tsx",
  "components/pages/library/library-demo.tsx":
    "components/pages/library/library-demo.tsx",
  // The Code tab makes a fresh lazy after a failed load.
  "components/diagrammatic/example-frame.tsx":
    "components/diagrammatic/example-frame.tsx",
};

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name);
    if (statSync(file).isDirectory()) return walk(file);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [file] : [];
  });
}

const stripComments = (source: string) =>
  source.replace(/\/\*[^]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** The calls that load a component lazily in this file, by callee. */
function lazyCallees(source: string): string[] {
  const callees: string[] = [];
  if (/import\s*\{[^}]*\blazy\b[^}]*\}\s*from\s*["']react["']/.test(source))
    callees.push("lazy");
  if (/\bReact\.lazy\(/.test(source)) callees.push("React\\.lazy");
  const dynamic = source.match(
    /import\s+(\w+)\s+from\s*["'](?:@\/lib\/dynamic|next\/dynamic)["']/,
  )?.[1];
  if (dynamic) callees.push(dynamic);
  return callees;
}

/** Whether the JSX at `index` sits inside an open `<FallbackBoundary>`. */
const insideBoundary = (source: string, index: number) => {
  const before = source.slice(0, index);
  const opens = before.match(/<FallbackBoundary\b/g)?.length ?? 0;
  const closes = before.match(/<\/FallbackBoundary>/g)?.length ?? 0;
  return opens > closes;
};

// lib/dynamic is the loader itself, as next/dynamic was: the wrapper that
// renders what it returns holds the boundary.
const LOADERS = new Set(["lib/dynamic.tsx"]);

const lazyFiles = [
  ...["app", "components", "hooks", "lib", "runtimes"].flatMap((dir) =>
    walk(join(docsRoot, dir)),
  ),
  join(docsRoot, "mdx-components.tsx"),
].flatMap((file) => {
  if (LOADERS.has(rel(file))) return [];
  const source = stripComments(readFileSync(file, "utf8"));
  const callees = lazyCallees(source);
  if (callees.length === 0) return [];
  const call = `\\b(?:${callees.join("|")})\\(`;
  const calls = source.match(new RegExp(call, "g"))?.length ?? 0;
  if (calls === 0) return [];
  // `const Name = lazy(…)`, also behind a flag: `const Name = on ? dynamic(…) : null`.
  const bound = [
    ...source.matchAll(
      new RegExp(
        `(?:const|let)\\s+(\\w+)\\s*=\\s*(?:[\\w.]+\\s*\\?\\s*)?${call}`,
        "g",
      ),
    ),
  ].map((match) => match[1]!);
  const rendered = bound.filter((name) =>
    new RegExp(`<${name}\\b`).test(source),
  );
  // Some lazy component here is rendered by a wrapper in another place.
  const elsewhere = rendered.length < calls;
  return [{ file: rel(file), source, rendered, elsewhere }];
});

describe("lazily loaded components", () => {
  it("finds the playground's AI Builder", () => {
    expect(lazyFiles.map(({ file }) => file)).toContain(
      "components/pages/playground/playground-page.tsx",
    );
  });

  it("render inside a FallbackBoundary in their wrapper", () => {
    const unguarded: string[] = [];
    for (const { file, source, rendered, elsewhere } of lazyFiles) {
      for (const name of rendered) {
        for (const match of source.matchAll(new RegExp(`<${name}\\b`, "g"))) {
          if (!insideBoundary(source, match.index))
            unguarded.push(`${file}: <${name}>`);
        }
      }
      if (!elsewhere) continue;
      const wrapper = RENDERED_BY[file];
      if (!wrapper) {
        unguarded.push(
          `${file}: a lazy component rendered elsewhere; add it to RENDERED_BY with its wrapper`,
        );
      } else if (
        !/<FallbackBoundary\b/.test(
          readFileSync(join(docsRoot, wrapper), "utf8"),
        )
      ) {
        unguarded.push(`${wrapper}: renders ${file} with no FallbackBoundary`);
      }
    }
    expect(unguarded).toEqual([]);
  });

  it("lists in RENDERED_BY only files that still need it", () => {
    const stale = Object.keys(RENDERED_BY).filter(
      (file) => !lazyFiles.some((lazy) => lazy.file === file && lazy.elsewhere),
    );
    expect(stale).toEqual([]);
  });
});
