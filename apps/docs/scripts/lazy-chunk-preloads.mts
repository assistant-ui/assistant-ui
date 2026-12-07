import path from "node:path";
import type { Plugin } from "vite";

export type ClientManifest = Record<
  string,
  { file: string; imports?: string[] }
>;

/** The client files `key`'s chunk runs with: the chunk, then its static imports, transitively. */
export function chunkFiles(
  manifest: ClientManifest,
  key: string,
): string[] | undefined {
  if (!manifest[key]) return undefined;
  const files: string[] = [];
  const seen = new Set<string>();
  const visit = (entryKey: string) => {
    if (seen.has(entryKey)) return;
    seen.add(entryKey);
    const entry = manifest[entryKey];
    if (!entry) throw new Error(`Vite manifest import ${entryKey} is missing.`);
    files.push(entry.file);
    for (const imported of entry.imports ?? []) visit(imported);
  };
  visit(key);
  return files;
}

// lib/lazy-component.test.tsx requires the name `dynamic` for this import.
const LIB_DYNAMIC_IMPORT = /import\s+dynamic\s+from\s+["']@\/lib\/dynamic["']/;
const DYNAMIC_CALL =
  /(?<![\w$.])dynamic\(\s*(?:async\s*)?\(\)\s*=>\s*import\(\s*(["'])([^"'\n]+)\1\s*\)/g;

/** Each `dynamic(() => import("…")` call: where it starts, and the import's specifier. */
export function findDynamicCalls(
  code: string,
): { index: number; specifier: string }[] {
  if (!LIB_DYNAMIC_IMPORT.test(code)) return [];
  return [...code.matchAll(DYNAMIC_CALL)].map((match) => ({
    index: match.index,
    specifier: match[2]!,
  }));
}

const PLACEHOLDER = "__DOCS_LAZY_CHUNKS__";
const PLACEHOLDER_LITERAL = new RegExp(
  `(["'\`])${PLACEHOLDER}\\(([^)"'\`]+)\\)\\1`,
  "g",
);

/**
 * Rewrites each `dynamic(() => import("…"))` call into
 * `dynamic.preloading(placeholder)(…)`, where the placeholder names the
 * import's client manifest key; `fillChunkPreloads` replaces it with the
 * files once the client build has written its manifest. Returns null when
 * nothing changes.
 */
export async function addChunkPreloads(
  code: string,
  {
    root,
    resolve,
  }: {
    root: string;
    resolve: (specifier: string) => Promise<string | null>;
  },
): Promise<string | null> {
  const calls = findDynamicCalls(code);
  let rewritten = code;
  for (const { index, specifier } of calls.reverse()) {
    const id = await resolve(specifier);
    if (!id) continue;
    const key = path
      .relative(root, id.replace(/[?#].*$/, ""))
      .split(path.sep)
      .join("/");
    rewritten =
      rewritten.slice(0, index) +
      `dynamic.preloading(${JSON.stringify(`${PLACEHOLDER}(${key})`)})` +
      rewritten.slice(index + "dynamic".length);
  }
  return rewritten === code ? null : rewritten;
}

/**
 * Replaces each placeholder with the client files its module runs with. A
 * module the client build folded into another chunk has no chunk of its own
 * to preload. Returns null when the code has no placeholder.
 */
export function fillChunkPreloads(
  code: string,
  manifest: ClientManifest,
): string | null {
  if (!code.includes(PLACEHOLDER)) return null;
  return code.replace(PLACEHOLDER_LITERAL, (_, _quote, key: string) =>
    JSON.stringify(chunkFiles(manifest, key) ?? []),
  );
}

/**
 * Farm preloads the islands and client references a page renders, but not a
 * chunk that `lib/dynamic` loads inside one, so a lazy demo became interactive
 * one download after hydration reached it. In a production build this plugin
 * passes each such chunk's files to `lib/dynamic`, which preloads them.
 *
 * Farm builds the client and the server in parallel, in one process, with the
 * same plugin instances: the server build marks each call in `transform`, and
 * waits in `renderChunk` for the manifest the client build hands over in
 * `writeBundle`.
 */
export function lazyChunkPreloads(): Plugin {
  let root = "";
  let production = false;
  let settle!: (result: ClientManifest | Error) => void;
  const clientManifest = new Promise<ClientManifest>((resolve, reject) => {
    let settled = false;
    settle = (result) => {
      if (settled) return;
      settled = true;
      if (result instanceof Error) reject(result);
      else resolve(result);
    };
  });
  // The server build reports the rejection when it waits; the client build
  // reports its own error.
  clientManifest.catch(() => {});
  const clientBuildFailed = (error: Error) =>
    settle(
      new Error(
        "The client build failed, so the server build cannot preload lib/dynamic chunks. Its error is reported above.",
        { cause: error },
      ),
    );

  return {
    name: "docs:lazy-chunk-preloads",
    configResolved(config) {
      root = config.root;
      production = config.command === "build" && config.isProduction;
    },
    async transform(code, id) {
      if (!production || this.environment.config.consumer !== "server")
        return null;
      if (id.includes("/node_modules/") || !code.includes("@/lib/dynamic"))
        return null;
      const rewritten = await addChunkPreloads(code, {
        root,
        resolve: async (specifier) =>
          (await this.resolve(specifier, id, { skipSelf: true }))?.id ?? null,
      });
      return rewritten === null ? null : { code: rewritten, map: null };
    },
    async renderChunk(code) {
      if (!production || this.environment.config.consumer !== "server")
        return null;
      if (!code.includes(PLACEHOLDER)) return null;
      const filled = fillChunkPreloads(code, await clientManifest);
      return filled === null ? null : { code: filled, map: null };
    },
    generateBundle(_, bundle) {
      if (!production || this.environment.config.consumer !== "server") return;
      for (const output of Object.values(bundle))
        if (output.type === "chunk" && output.code.includes(PLACEHOLDER))
          throw new Error(
            `${output.fileName} still holds a lib/dynamic preload placeholder after renderChunk.`,
          );
    },
    buildEnd(error) {
      if (production && error && this.environment.config.consumer === "client")
        clientBuildFailed(error);
    },
    renderError(error) {
      if (production && error && this.environment.config.consumer === "client")
        clientBuildFailed(error);
    },
    writeBundle(_, bundle) {
      if (!production || this.environment.config.consumer !== "client") return;
      const asset = bundle[".vite/manifest.json"];
      if (asset?.type !== "asset")
        return settle(
          new Error(
            "The client build wrote no .vite/manifest.json, so the server build cannot preload lib/dynamic chunks. Set `vite.build.manifest: true` in farm.config.ts.",
          ),
        );
      const source =
        typeof asset.source === "string"
          ? asset.source
          : new TextDecoder().decode(asset.source);
      settle(JSON.parse(source) as ClientManifest);
    },
    closeBundle() {
      if (production && this.environment.config.consumer === "client")
        settle(
          new Error(
            "The client build ended without writing its bundle, so the server build cannot preload lib/dynamic chunks.",
          ),
        );
    },
  };
}
