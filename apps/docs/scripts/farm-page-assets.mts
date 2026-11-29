export type ViteManifest = Record<string, { file: string; imports?: string[] }>;

export function firstLoadAssets(
  html: string,
  manifest: ViteManifest,
): string[] {
  const byFile = new Map(
    Object.values(manifest).map((entry) => [entry.file, entry]),
  );
  const files = new Set<string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    const entry = byFile.get(file);
    if (!entry)
      throw new Error(
        `First-load module ${file} is missing from the Vite manifest.`,
      );
    files.add(file);
    for (const key of entry.imports ?? []) {
      const imported = manifest[key];
      if (!imported) throw new Error(`Vite manifest import ${key} is missing.`);
      visit(imported.file);
    }
  };
  for (const [tag] of html.matchAll(/<(?:script|link|img)\b[^>]*>/g)) {
    const attrs = Object.fromEntries(
      [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [
        key!,
        value!,
      ]),
    );
    if (
      tag.startsWith("<img") &&
      [attrs.src, attrs.srcset, attrs.srcSet].some((value) =>
        /(?:^|\s)\/_next\/image\?/.test(value ?? ""),
      )
    )
      throw new Error(
        "The page still requires the Next.js image optimizer. Use @farm.js/core/image.",
      );
    const source = tag.startsWith("<script")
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

export function matchPageRoute(
  pathname: string,
  patterns: readonly string[],
): string | undefined {
  return patterns.find((pattern) => {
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
