import { describe, expect, it } from "vitest";
import type { Plugin } from "vite";
import {
  addChunkPreloads,
  chunkFiles,
  fillChunkPreloads,
  findDynamicCalls,
  lazyChunkPreloads,
  type ClientManifest,
} from "./lazy-chunk-preloads.mts";

const manifest: ClientManifest = {
  "components/samples/composer.tsx": {
    file: "chunks/composer-h1.js",
    imports: ["_react-h2.js", "_input-h3.js"],
  },
  "_react-h2.js": { file: "_react-h2.js" },
  "_input-h3.js": { file: "_input-h3.js", imports: ["_react-h2.js"] },
  "components/samples/thread.tsx": { file: "chunks/thread-h4.js" },
};

describe("findDynamicCalls", () => {
  it("finds a formatted call and one that picks an export", () => {
    const code = `import dynamic from "@/lib/dynamic";
const Composer = guardLazy(
  dynamic(() =>
    import("./samples/composer"),
  ),
);
const Thread = dynamic(() => import("./samples/thread").then((m) => m.Thread));`;
    expect(findDynamicCalls(code).map((call) => call.specifier)).toEqual([
      "./samples/composer",
      "./samples/thread",
    ]);
  });

  it("gives where each call starts", () => {
    const code = `import dynamic from "@/lib/dynamic";
const A = dynamic(() => import("./a"));`;
    expect(findDynamicCalls(code)).toEqual([
      { index: code.indexOf("dynamic(()"), specifier: "./a" },
    ]);
  });

  it("skips other functions and modules that don't import lib/dynamic", () => {
    const imported = `import dynamic from "@/lib/dynamic";
const A = next.dynamic(() => import("./a"));
const B = notdynamic(() => import("./b"));
const C = dynamic(load);`;
    expect(findDynamicCalls(imported)).toEqual([]);
    expect(
      findDynamicCalls(`import dynamic from "next/dynamic";
const A = dynamic(() => import("./a"));`),
    ).toEqual([]);
  });
});

describe("chunkFiles", () => {
  it("lists the chunk and its static imports once each", () => {
    expect(chunkFiles(manifest, "components/samples/composer.tsx")).toEqual([
      "chunks/composer-h1.js",
      "_react-h2.js",
      "_input-h3.js",
    ]);
  });

  it("returns undefined for a module with no chunk of its own", () => {
    expect(chunkFiles(manifest, "components/samples/inlined.tsx")).toBe(
      undefined,
    );
  });

  it("throws on an import the manifest doesn't list", () => {
    expect(() =>
      chunkFiles(
        { "a.tsx": { file: "chunks/a.js", imports: ["_gone.js"] } },
        "a.tsx",
      ),
    ).toThrow("Vite manifest import _gone.js is missing.");
  });
});

describe("addChunkPreloads", () => {
  const options = {
    root: "/app",
    resolve: async (specifier: string) =>
      ({
        "./samples/composer": "/app/components/samples/composer.tsx",
        "./samples/thread": "/app/components/samples/thread.tsx?v=1",
      })[specifier] ?? null,
  };

  it("marks each call with its import's manifest key", async () => {
    const code = `import dynamic from "@/lib/dynamic";
const Composer = dynamic(() => import("./samples/composer"));
const Thread = dynamic(() =>
  import("./samples/thread").then((m) => m.Thread),
);`;
    expect(await addChunkPreloads(code, options))
      .toBe(`import dynamic from "@/lib/dynamic";
const Composer = dynamic.preloading("__DOCS_LAZY_CHUNKS__(components/samples/composer.tsx)")(() => import("./samples/composer"));
const Thread = dynamic.preloading("__DOCS_LAZY_CHUNKS__(components/samples/thread.tsx)")(() =>
  import("./samples/thread").then((m) => m.Thread),
);`);
  });

  it("leaves a call alone when its import doesn't resolve", async () => {
    const code = `import dynamic from "@/lib/dynamic";
const A = dynamic(() => import("./missing"));`;
    expect(await addChunkPreloads(code, options)).toBe(null);
  });
});

describe("fillChunkPreloads", () => {
  it("replaces each placeholder with its module's files, or none for a module without a chunk", () => {
    expect(
      fillChunkPreloads(
        `a(dynamic.preloading("__DOCS_LAZY_CHUNKS__(components/samples/composer.tsx)"));
b(dynamic.preloading('__DOCS_LAZY_CHUNKS__(components/samples/inlined.tsx)'));`,
        manifest,
      ),
    )
      .toBe(`a(dynamic.preloading(["chunks/composer-h1.js","_react-h2.js","_input-h3.js"]));
b(dynamic.preloading([]));`);
  });

  it("returns null for code without a placeholder", () => {
    expect(fillChunkPreloads("const a = 1;", manifest)).toBe(null);
  });

  it("handles route group paths containing parentheses", () => {
    const groupManifest: ClientManifest = {
      "app/(demos)/playground/demo.tsx": { file: "chunks/demo-h5.js" },
    };
    expect(
      fillChunkPreloads(
        `dynamic.preloading("__DOCS_LAZY_CHUNKS__(app/(demos)/playground/demo.tsx)")`,
        groupManifest,
      ),
    ).toBe(`dynamic.preloading(["chunks/demo-h5.js"])`);
  });
});

describe("lazyChunkPreloads", () => {
  type Hook = (this: unknown, ...args: unknown[]) => unknown;
  const setup = () => {
    const plugin = lazyChunkPreloads();
    const call = (
      name: keyof Plugin,
      consumer: "client" | "server",
      ...args: unknown[]
    ) =>
      (plugin[name] as Hook).call(
        { environment: { config: { consumer } } },
        ...args,
      );
    call("configResolved", "server", {
      root: "/app",
      command: "build",
      isProduction: true,
    });
    return call;
  };
  const marked = `dynamic.preloading("__DOCS_LAZY_CHUNKS__(components/samples/thread.tsx)")`;

  it("fills the server build's chunks once the client build writes its manifest", async () => {
    const call = setup();
    const rendered = call("renderChunk", "server", marked);
    call(
      "writeBundle",
      "client",
      {},
      {
        ".vite/manifest.json": {
          type: "asset",
          source: new TextEncoder().encode(JSON.stringify(manifest)),
        },
      },
    );
    expect(await rendered).toEqual({
      code: `dynamic.preloading(["chunks/thread-h4.js"])`,
      map: null,
    });
  });

  it("fails the server build when the client build fails or ends without a manifest", async () => {
    const failed = setup();
    const waiting = failed("renderChunk", "server", marked);
    failed("buildEnd", "client", new Error("client broke"));
    await expect(waiting).rejects.toThrow(
      "The client build failed, so the server build cannot preload lib/dynamic chunks.",
    );

    const ended = setup();
    const waitingForManifest = ended("renderChunk", "server", marked);
    ended("writeBundle", "client", {}, {});
    await expect(waitingForManifest).rejects.toThrow(
      "Set `vite.build.manifest: true` in farm.config.ts.",
    );
  });

  it("rejects a server chunk that still holds a placeholder", () => {
    const call = setup();
    expect(() =>
      call(
        "generateBundle",
        "server",
        {},
        {
          "index.mjs": { type: "chunk", fileName: "index.mjs", code: marked },
        },
      ),
    ).toThrow("index.mjs still holds a lib/dynamic preload placeholder");
  });
});
