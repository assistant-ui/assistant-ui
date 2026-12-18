import { liteAliases } from "./scripts/lite-packages.mts";
import { writeLiteDemos } from "./lib/lite-demos";
import runtime from "./farm.runtime";
import { runtimeConfig } from "./scripts/runtime-config.mts";
import { MOVED_DOCS_REDIRECTS } from "./lib/moved-docs";
import { APPS_DOCUMENT_HEADERS } from "./lib/apex-redirect";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, type FarmUserConfig } from "@farm.js/core";
import { type AuiJson, resolveEnvironment } from "aui-auth";
import { withDocs } from "@farming-labs/farmjs/config";
import tailwindcss from "@tailwindcss/vite";
import { aui } from "@assistant-ui/vite";
import { CLIENT_OUTPUT } from "./scripts/client-chunks.mts";
import { docsContent } from "./scripts/content/vite-plugin.mts";
import { lazyChunkPreloads } from "./scripts/lazy-chunk-preloads.mts";
import { shipRepoSource } from "./scripts/repo-source-output.mts";
import { tsconfigAliases } from "./scripts/tsconfig-aliases.mts";
import { SETUP_ORIGIN as SETUP_URL } from "./lib/setup-origin.ts";
import {
  AGENT_DISCOVERY_REWRITES,
  API_CATALOG_LINK_HEADER,
} from "./lib/agent-discovery-routes.ts";
import { isWebMcpEnabled } from "./lib/feature-flags.ts";
import { RENDERER_ALLOWED_ORIGINS, RENDERER_PATH } from "./lib/renderer.ts";
import { LEGACY_TAP_DOCS_REDIRECTS } from "./lib/legacy-tap-docs.ts";
import { DOCS_SITE_REDIRECTS } from "./lib/docs-sites.ts";

const isDev = process.env.NODE_ENV === "development";
const lite =
  isDev && process.env.DOCS_FULL !== "1" && process.env.DOCS_LITE === "1";
const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const devAliases = lite
  ? Object.entries({
      ...liteAliases(process.cwd()),
      ...writeLiteDemos(process.cwd()),
    }).map(([find, replacement]) => ({
      // Anchor exact specifiers so a root export like "@assistant-ui/store"
      // does not prefix-match subpath imports like "@assistant-ui/store/client".
      find: new RegExp(`^${escapeRegExp(find)}$`),
      replacement: path.resolve(process.cwd(), replacement),
    }))
  : [];

// The SDK packages resolve to their sources through tsconfig paths, so no
// package build stamps their version; a deployment reports its commit instead.
const sdkVersion = process.env.VERCEL_GIT_COMMIT_SHA
  ? `0.0.0+${process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)}`
  : undefined;

// Chrome applies form-action to the redirects that follow a submit, and the
// sign-out form lands on the accounts end-session endpoint. The issuer follows
// from aui.json; a build outside Vercel without AUI_ENV signs nobody in.
const authOrigin = (() => {
  try {
    const aui = JSON.parse(
      readFileSync(path.join(process.cwd(), "aui.json"), "utf8"),
    ) as AuiJson;
    return resolveEnvironment(aui).issuer;
  } catch {
    return process.env.NEXT_PUBLIC_AUTH_URL ?? "";
  }
})();

// lib/docs-code.tsx keeps highlighted code blocks in .farm/cache, and the
// build's page check reuses the previous build's; both key them on these
// versions and on the highlighting code, so a change to either drops the old
// highlights. Farm loads this file from a bundled copy, so paths start at the
// app root, not at `import.meta.url`.
function codeHighlightVersions() {
  const versions = ["@shikijs/transformers", "fumadocs-core", "shiki"].map(
    (name) => {
      const file = path.join(
        process.cwd(),
        "node_modules",
        name,
        "package.json",
      );
      return `${name}@${JSON.parse(readFileSync(file, "utf8")).version}`;
    },
  );
  const code = createHash("sha256");
  for (const file of ["lib/docs-code.tsx", "lib/code-token-classes.ts"])
    code.update(readFileSync(path.join(process.cwd(), file)));
  return [...versions, `code@${code.digest("hex").slice(0, 16)}`].join(" ");
}

// The playground AI Builder renders same-origin preview routes inside an iframe.
// Keep frame ancestors self-only so external sites still cannot embed docs pages;
// only the conversation renderer also admits the Assistant Cloud dashboard.
// Cloudflare Web Analytics injects its beacon at the edge, so script-src names
// static.cloudflareinsights.com although nothing in the repo loads it.
const csp = (frameAncestors: string) =>
  `
    default-src 'self';
    connect-src *;
    frame-src * blob:;
    script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} https://static.cloudflareinsights.com;
    style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
    img-src * blob: data:;
    font-src 'self' https://fonts.gstatic.com data:;
    object-src 'none';
    base-uri 'self';
    form-action 'self' ${authOrigin};
    frame-ancestors ${frameAncestors};
    upgrade-insecure-requests;
`.replace(/\n/g, "");

// Next inlined these at build time in server and client code alike.
const PUBLIC_ENV = [
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_ALTO_SANDBOX",
  "NEXT_PUBLIC_ASSISTANT_BASE_URL",
  "NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED",
  "NEXT_PUBLIC_AUTH_URL",
  "NEXT_PUBLIC_INK_DEMO_URL",
  "NEXT_PUBLIC_LANGGRAPH_API_URL",
  "NEXT_PUBLIC_LANGGRAPH_ASSISTANT_ID",
  "NEXT_PUBLIC_MASTRA_URL",
  "NEXT_PUBLIC_POSTHOG_API_KEY",
  "NEXT_PUBLIC_SETUP_URL",
  "NEXT_PUBLIC_WEBMCP_ENABLED",
  "NEXT_PUBLIC_XULUX_ASSISTANT_BASE_URL",
];
const publicEnv = {
  ...Object.fromEntries(PUBLIC_ENV.map((name) => [name, process.env[name]])),
  NEXT_PUBLIC_VERCEL_ENV:
    process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV,
  NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA:
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ??
    process.env.VERCEL_GIT_COMMIT_SHA,
  // A prerender cannot read the clock, so the copyright year is fixed at build time.
  COPYRIGHT_YEAR: String(new Date().getFullYear()),
  DOCS_CODE_VERSIONS: codeHighlightVersions(),
  // The account menu links to accounts; the issuer follows from aui.json.
  NEXT_PUBLIC_AUTH_URL: authOrigin,
};

export default withDocs(
  defineConfig({
    srcDir: ".",
    serverComponents: { mode: "islands" },
    experimental: { ppr: true },
    deploy: { target: process.env.VERCEL ? "vercel" : "node" },
    // Farm prefixes programmatic APIs in its manifest; their public URLs need the same function limits.
    routeRules: {
      "/traction.png": { maxDuration: 60 },
      "/traction-dark.png": { maxDuration: 60 },
      "/blocks/demos/document-editor/api/chat": { maxDuration: 60 },
      "/blocks/demos/images/api/chat": { maxDuration: 300 },
    },
    plugins: [shipRepoSource, ...runtime.plugins],
    env: {
      public: Object.fromEntries(
        Object.entries(publicEnv).map(([name, value]) => [name, () => value]),
      ),
    },
    headers: () => [
      APPS_DOCUMENT_HEADERS,
      { source: "/:path*", headers: [{ key: "Vary", value: "Accept" }] },
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp("'self'") },
          { key: "Link", value: API_CATALOG_LINK_HEADER },
          ...(isWebMcpEnabled
            ? [{ key: "Origin-Agent-Cluster", value: "?1" }]
            : []),
        ],
      },
      {
        source: RENDERER_PATH,
        headers: [
          {
            key: "Content-Security-Policy",
            value: csp(["'self'", ...RENDERER_ALLOWED_ORIGINS].join(" ")),
          },
        ],
      },
    ],
    redirects: () => [
      ...LEGACY_TAP_DOCS_REDIRECTS,
      ...MOVED_DOCS_REDIRECTS,
      ...DOCS_SITE_REDIRECTS,
      // The setup wizard moved to its own app; the fragment an agent link carries survives the redirect.
      {
        source: "/components/setup/:path*",
        destination: `${SETUP_URL}/:path*`,
        permanent: false,
      },
      {
        source: "/components/cart",
        destination: "/components",
        permanent: true,
      },
      // appOS was renamed Alto.
      {
        source: "/api/appos/ai",
        destination: "/api/alto/ai",
        permanent: true,
      },
      {
        source: "/appos/:path*",
        destination: "/alto/:path*",
        permanent: true,
      },
      // atif-ui's removed blocks; Transcript took their place.
      {
        source: "/ui/atif-ui/trace",
        destination: "/ui/atif-ui/transcript",
        permanent: true,
      },
      {
        source: "/ui/atif-ui/trace-header",
        destination: "/ui/atif-ui/transcript",
        permanent: true,
      },
      {
        source: "/ui/atif-ui/waterfall",
        destination: "/ui/atif-ui/transcript",
        permanent: true,
      },
      {
        source: "/getting-started",
        destination: "/docs/installation",
        permanent: true,
      },
      {
        source: "/tap",
        destination: "/docs/tap",
        permanent: true,
      },
      {
        source: "/shop/cart.md",
        destination: "/install.md",
        permanent: true,
      },
      {
        source: "/cloud-ai-sdk",
        destination: "/docs/cloud/migrate-cloud-ai-sdk",
        permanent: true,
      },
      {
        source: "/elements/reasoning-panel",
        destination: "/elements/reasoning",
        permanent: true,
      },
      {
        source: "/elements/suggestions",
        destination: "/elements/follow-up-suggestions",
        permanent: true,
      },
      {
        source: "/elements/message-attachment",
        destination: "/elements/attachment",
        permanent: true,
      },
      {
        source: "/elements/quote-reply",
        destination: "/elements/quote",
        permanent: true,
      },
      {
        source: "/elements/timing-footer",
        destination: "/elements/message-timing",
        permanent: true,
      },
      {
        source: "/elements/parallel-tools",
        destination: "/elements/tool-group",
        permanent: true,
      },
      {
        source: "/elements/source-cards",
        destination: "/elements/sources",
        permanent: true,
      },
      {
        source: "/elements/model-picker",
        destination: "/elements/model-selector",
        permanent: true,
      },
      {
        source: "/standalone",
        destination: "/design/components",
        permanent: true,
      },
      {
        source: "/standalone/:slug",
        destination: "/design/components/:slug",
        permanent: true,
      },
      {
        source: "/elements/aui-voice",
        destination: "/elements/orb",
        permanent: true,
      },
      {
        source: "/gallery",
        destination: "/elements",
        permanent: true,
      },
      {
        source: "/gallery/components",
        destination: "/elements/vocabulary",
        permanent: true,
      },
      {
        source: "/gallery/:slug",
        destination: "/elements/generative-:slug",
        permanent: true,
      },
      {
        source: "/docs/standalone",
        destination: "/design/components",
        permanent: true,
      },
      {
        source: "/docs/standalone/:slug",
        destination: "/design/components/:slug",
        permanent: true,
      },
    ],
    // Rewrites run only where no route answers; the .md rewrites that must beat
    // the docs catch-all live in app/middleware.ts.
    rewrites: () => [
      ...AGENT_DISCOVERY_REWRITES,
      { source: "/mcp", destination: "/api/mcp" },
      { source: "/.well-known/mcp", destination: "/api/mcp" },
      { source: "/pricing.mdx", destination: "/pricing.md" },
      {
        source: "/registry/:path*",
        destination: "https://ui.shadcn.com/registry/:path*",
      },
    ],
    vite: {
      // @farm.js/core pins vite 8.4.1 while workspace plugins peer on vite 8.4.2.
      plugins: [
        runtimeConfig(process.cwd()),
        tailwindcss(),
        aui(),
        docsContent(),
        lazyChunkPreloads(),
      ] as NonNullable<
        Extract<FarmUserConfig["vite"], { plugins?: unknown }>["plugins"]
      >,
      resolve: {
        tsconfigPaths: true,
        alias: [...devAliases, ...tsconfigAliases(process.cwd())],
      },
      build: {
        manifest: true,
        rolldownOptions: { output: CLIENT_OUTPUT },
      },
      define: {
        ...Object.fromEntries(
          Object.entries(publicEnv).map(([name, value]) => [
            `process.env.${name}`,
            value === undefined ? "undefined" : JSON.stringify(value),
          ]),
        ),
        ...(sdkVersion
          ? { __AUI_PACKAGE_VERSION__: JSON.stringify(sdkVersion) }
          : {}),
      },
      ssr: { external: ["just-bash"] },
    },
  }),
  // The app renders its docs pages and routes; the adapter compiles the MDX.
  { enabled: false },
);
