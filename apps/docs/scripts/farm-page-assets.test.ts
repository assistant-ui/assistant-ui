import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import NextImage from "next/image";
import {
  firstLoadAssets,
  matchPageRoute,
  staticImports,
} from "./farm-page-assets.mts";

describe("Farm production assets", () => {
  it("rejects a streamed document nested inside the hydration root", () => {
    const hint = '<link rel="preload" href="/demo.js" as="script">';
    const layout = '<html lang="en"><head></head><body>Demo</body></html>';
    const shell = `<!doctype html><html><head></head><body><div id="root">${hint}<div data-farm-layout-pattern="/">${layout}</div></div><script src="/boot.js"></script></body></html>`;
    expect(() => firstLoadAssets(shell, { boot: { file: "boot.js" } })).toThrow(
      "nested HTML document",
    );
  });

  it("allows head preloads and HTML examples in scripts and page content", () => {
    const page = `<!doctype html><html lang="en"><head><link rel="preload" as="script" href="/demo.js"></head><body><div id="root"><code>&lt;html&gt;</code></div><script>const example = "<html><head></head></html>";</script><script src="/boot.js"></script></body></html>`;
    expect(firstLoadAssets(page, { boot: { file: "boot.js" } })).toEqual([
      "boot.js",
    ]);
  });

  it("rejects images that still require Next's optimizer", () => {
    const image = renderToStaticMarkup(
      createElement(NextImage, {
        src: "/example.png",
        alt: "Example",
        width: 100,
        height: 100,
      }),
    );
    expect(() =>
      firstLoadAssets(image + '<script src="/boot.js"></script>', {
        boot: { file: "boot.js" },
      }),
    ).toThrow("Next.js image optimizer");
  });
  it("counts preload, bootstrap and static imports once, excluding deferred chunks", () => {
    const manifest = {
      boot: { file: "boot.js", imports: ["shared"] },
      runtime: { file: "runtime.js", imports: ["shared"] },
      shared: { file: "shared.js" },
      island: { file: "island.js", imports: ["shared"] },
      deferred: { file: "deferred.js" },
    };
    expect(
      firstLoadAssets(
        '<link rel="modulepreload" href="/island.js"><link rel="modulepreload" href="/shared.js"><script type="module" src="/boot.js" data-farm-runtime="/runtime.js"></script><script>import("/deferred.js")</script>',
        manifest,
      ),
    ).toEqual(["boot.js", "island.js", "runtime.js", "shared.js"]);
  });
  it("leaves out a lazily loaded component's low-priority preload, as Next.js's first-load figure did", () => {
    expect(
      firstLoadAssets(
        '<link rel="preload" href="/chunks/demo.js" as="script" crossorigin="" fetchPriority="low"/><script type="module" src="/boot.js"></script>',
        {
          boot: { file: "boot.js" },
          demo: { file: "chunks/demo.js" },
        },
      ),
    ).toEqual(["boot.js"]);
  });
  it("reads script and preload tags written in upper case", () => {
    expect(
      firstLoadAssets(
        '<LINK REL="modulepreload" HREF="/island.js"><SCRIPT TYPE="module" SRC="/boot.js"></SCRIPT>',
        { boot: { file: "boot.js" }, island: { file: "island.js" } },
      ),
    ).toEqual(["boot.js", "island.js"]);
  });
  it("follows the static imports of a client module the manifest does not list", () => {
    const manifest = {
      boot: { file: "boot.js", imports: ["shared"] },
      shared: { file: "chunks/shared.js" },
    };
    const output: Record<string, string> = {
      "chunks/styles-h1bc887e6.js":
        'import{a as b}from"./shared.js";import"/boot.js";export*from"./tokens-h2.js";const later=()=>import("./deferred.js");',
      "chunks/tokens-h2.js": "export const tokens=1;",
    };
    expect(
      firstLoadAssets(
        '<script type="module" src="/chunks/styles-h1bc887e6.js"></script>',
        manifest,
        (file) =>
          output[file] === undefined ? undefined : staticImports(output[file]),
      ),
    ).toEqual([
      "boot.js",
      "chunks/shared.js",
      "chunks/styles-h1bc887e6.js",
      "chunks/tokens-h2.js",
    ]);
  });
  it("rejects an untraceable entry or an HTML response with no client modules", () => {
    expect(() =>
      firstLoadAssets('<script src="/missing.js"></script>', {}),
    ).toThrow("missing from the Vite manifest and the built output");
    expect(() => firstLoadAssets("<h1>Oops</h1>", {})).toThrow(
      "no first-load JavaScript",
    );
  });
  it.each([
    ["/", "/"],
    ["/docs", "/docs/[[...slug]]"],
    ["/docs/a/b", "/docs/[[...slug]]"],
    ["/diagrammatic/docs/charts", "/[site]/docs/[[...slug]]"],
    ["/elements/thread", "/elements/[slug]"],
    ["/elements/vocabulary", "/elements/vocabulary"],
    ["/view/full/thread", "/view/full/[...name]"],
  ])("groups %s under %s for the route's union budget", (path, expected) => {
    expect(
      matchPageRoute(path, [
        "/[site]/docs/[[...slug]]",
        "/view/[...name]",
        "/view/full/[...name]",
        "/elements/[slug]",
        "/elements/vocabulary",
        "/docs/[[...slug]]",
        "/",
      ]),
    ).toBe(expected);
  });
});
