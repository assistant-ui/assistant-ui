import path from "node:path";
import { parseAst } from "vite";

export type ViteManifest = Record<string, { file: string; imports?: string[] }>;

export function staticImports(code: string): string[] {
  return parseAst(code).body.flatMap((node) =>
    (node.type === "ImportDeclaration" ||
      node.type === "ExportAllDeclaration" ||
      node.type === "ExportNamedDeclaration") &&
    typeof node.source?.value === "string"
      ? [node.source.value]
      : [],
  );
}

export function firstLoadAssets(
  html: string,
  manifest: ViteManifest,
  clientModuleImports: (file: string) => string[] | undefined = () => undefined,
): string[] {
  const byFile = new Map(
    Object.values(manifest).map((entry) => [entry.file, entry]),
  );
  const files = new Set<string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    const entry = byFile.get(file);
    if (entry) {
      files.add(file);
      for (const key of entry.imports ?? []) {
        const imported = manifest[key];
        if (!imported)
          throw new Error(`Vite manifest import ${key} is missing.`);
        visit(imported.file);
      }
      return;
    }
    // Farm 0.2 serves client chunks that Vite's manifest does not list,
    // so such a module is followed through its own static imports on disk.
    const imports = clientModuleImports(file);
    if (imports === undefined)
      throw new Error(
        `First-load module ${file} is missing from the Vite manifest and the built output.`,
      );
    files.add(file);
    for (const specifier of imports) {
      if (specifier.startsWith("/")) visit(specifier.slice(1));
      else if (specifier.startsWith("."))
        visit(path.posix.join(path.posix.dirname(file), specifier));
    }
  };
  // A browser repairs a second document tag before React hydrates. Check the
  // response itself, ignoring examples inside scripts, raw text and comments.
  let documentSeen = false;
  for (const [tag, name] of html.matchAll(
    /<!--.*?-->|<(script|style|title|textarea)\b[^>]*>.*?<\/\1\s*>|<html(?=[\s>])/gis,
  )) {
    if (name || tag.startsWith("<!--")) continue;
    if (documentSeen)
      throw new Error(
        "The response contains a nested HTML document. Check the streamed layout and its preload hints before hydration.",
      );
    documentSeen = true;
  }

  for (const [tag, name] of html.matchAll(/<(script|link|img)\b[^>]*>/gi)) {
    const element = name!.toLowerCase();
    const attrs = Object.fromEntries(
      [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [
        key!.toLowerCase(),
        value!,
      ]),
    );
    if (
      element === "img" &&
      [attrs.src, attrs.srcset].some((value) =>
        /(?:^|\s)\/_next\/image\?/.test(value ?? ""),
      )
    )
      throw new Error(
        "The page still requires the Next.js image optimizer. Use @farm.js/core/image.",
      );
    const source =
      element === "script"
        ? attrs.src
        : attrs.rel === "modulepreload"
          ? attrs.href
          : undefined;
    for (const url of [source, attrs["data-farm-runtime"]]) {
      if (
        url?.startsWith("/") &&
        !url.startsWith("//") &&
        /\.js(?:\?|$)/.test(url)
      )
        visit(url.slice(1).split("?", 1)[0]!);
    }
  }
  if (files.size === 0)
    throw new Error("The page has no first-load JavaScript modules.");
  return [...files].sort();
}

function segmentRank(segment: string): number {
  if (/^\[\[\.\.\..+\]\]$/.test(segment)) return 0;
  if (/^\[\.\.\..+\]$/.test(segment)) return 1;
  if (/^\[.+\]$/.test(segment)) return 2;
  return 3;
}

function compareRouteSpecificity(a: string, b: string): number {
  const segA = a.split("/").filter(Boolean);
  const segB = b.split("/").filter(Boolean);
  const len = Math.max(segA.length, segB.length);
  for (let i = 0; i < len; i++) {
    const rankA = segA[i] === undefined ? -1 : segmentRank(segA[i]!);
    const rankB = segB[i] === undefined ? -1 : segmentRank(segB[i]!);
    if (rankA !== rankB) return rankB - rankA;
  }
  return segB.length - segA.length;
}

export function matchPageRoute(
  pathname: string,
  patterns: readonly string[],
): string | undefined {
  const ordered = [...patterns].sort(compareRouteSpecificity);
  return ordered.find((pattern) => {
    const segments = pattern.split("/").slice(1);
    const source = segments
      .map((segment) => {
        if (/^\[\[\.\.\..+\]\]$/.test(segment)) return "(?:/.*)?";
        if (/^\[\.\.\..+\]$/.test(segment)) return "/.+";
        if (/^\[.+\]$/.test(segment)) return "/[^/]+";
        return "/" + segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      })
      .join("");
    return new RegExp(`^${source}/?$`).test(pathname);
  });
}
