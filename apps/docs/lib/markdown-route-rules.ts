import { AGENT_DISCOVERY_REWRITES } from "./agent-discovery-routes";
import {
  docsSiteMarkdownAcceptRewrites,
  docsSiteMarkdownFileRewrites,
} from "./docs-sites";
import {
  docsMarkdownAcceptRewrites,
  docsMarkdownFileRewrites,
} from "./markdown-rewrites";
import type { RewriteRule } from "./rewrite-rules";
const deployEnv = process.env.VERCEL_ENV ?? process.env.NODE_ENV;
const faviconVariant =
  deployEnv === "preview" || deployEnv === "development"
    ? deployEnv
    : undefined;

// Browsers prefer the app-router icon <link> tags (icon.svg, icon0.svg,
// icon1.png) over /favicon.ico, so every icon route must be rewritten for the
// environment favicon to actually show in the tab.
const faviconRewrites = faviconVariant
  ? [
      {
        source: "/favicon.ico",
        destination: `/favicon.${faviconVariant}.ico`,
      },
      {
        source: "/icon.svg",
        destination: `/favicon.${faviconVariant}.svg`,
      },
      {
        source: "/icon0.svg",
        destination: `/favicon.${faviconVariant}.svg`,
      },
      {
        source: "/icon1.png",
        destination: `/favicon.${faviconVariant}.png`,
      },
    ]
  : [];

export const MARKDOWN_ROUTE_REWRITES: readonly RewriteRule[] = [
  ...faviconRewrites,
  ...AGENT_DISCOVERY_REWRITES,
  {
    source: "/mcp",
    destination: "/api/mcp",
  },
  {
    source: "/.well-known/mcp",
    destination: "/api/mcp",
  },
  {
    source: "/docs/mcp",
    destination: "/api/mcp",
  },
  {
    source: "/docs/.well-known/mcp",
    destination: "/api/mcp",
  },
  ...docsMarkdownFileRewrites(),
  ...docsSiteMarkdownFileRewrites(),
  {
    source: "/examples.md",
    destination: "/llms.mdx/examples",
  },
  {
    source: "/examples.mdx",
    destination: "/llms.mdx/examples",
  },
  {
    source: "/elements.md",
    destination: "/llms.mdx/elements",
  },
  {
    source: "/elements.mdx",
    destination: "/llms.mdx/elements",
  },
  {
    source: "/examples/:path*.md",
    destination: "/llms.mdx/examples/:path*",
  },
  {
    source: "/examples/:path*.mdx",
    destination: "/llms.mdx/examples/:path*",
  },
  {
    source: "/design/:path+.md",
    has: [{ type: "query", key: "view", value: "radix-ui" }],
    destination: "/radix-llms.mdx/design/:path*",
  },
  {
    source: "/design/:path+.md",
    destination: "/llms.mdx/design/:path*",
  },
  {
    source: "/design/:path+.mdx",
    has: [{ type: "query", key: "view", value: "radix-ui" }],
    destination: "/radix-llms.mdx/design/:path*",
  },
  {
    source: "/design/:path+.mdx",
    destination: "/llms.mdx/design/:path*",
  },
  {
    source: "/elements/:path+.md",
    destination: "/llms.mdx/elements/:path*",
  },
  {
    source: "/elements/:path+.mdx",
    destination: "/llms.mdx/elements/:path*",
  },
  // No page under these prefixes has a markdown copy. Without this, a dynamic
  // page that renders for any slug (the changelog does while releases fail to
  // load) answers an unknown `.md` path with its own markdown and a 200.
  ...[
    "/blocks",
    "/careers",
    "/changelog",
    "/components",
    "/demos",
    "/library",
    "/view",
  ].map((prefix) => ({
    source: `${prefix}/:path(.*\\.mdx?)`,
    destination: `/missing.md?path=${prefix}/:path`,
  })),
  {
    source: "/",
    has: [{ type: "header", key: "accept", value: "(?:.*text/markdown.*)" }],
    destination: "/index.md",
  },
  {
    source: "/pricing",
    has: [{ type: "header", key: "accept", value: "(?:.*text/markdown.*)" }],
    destination: "/pricing.md",
  },
  {
    source: "/pricing.mdx",
    destination: "/pricing.md",
  },
  ...docsMarkdownAcceptRewrites(),
  ...docsSiteMarkdownAcceptRewrites(),
  {
    source: "/examples/:path*",
    has: [{ type: "header", key: "accept", value: "(?:.*text/markdown.*)" }],
    destination: "/llms.mdx/examples/:path*",
  },
  {
    source: "/design/:path*",
    has: [
      { type: "header", key: "accept", value: "(?:.*text/markdown.*)" },
      { type: "query", key: "view", value: "radix-ui" },
    ],
    destination: "/radix-llms.mdx/design/:path*",
  },
  {
    source: "/design/:path*",
    has: [{ type: "header", key: "accept", value: "(?:.*text/markdown.*)" }],
    destination: "/llms.mdx/design/:path*",
  },
  {
    source: "/elements/:path*",
    has: [{ type: "header", key: "accept", value: "(?:.*text/markdown.*)" }],
    destination: "/llms.mdx/elements/:path*",
  },
  {
    source: "/blog/:path.md",
    destination: "/blog/llms.md/:path",
  },
  {
    source: "/blog/:path.mdx",
    destination: "/blog/llms.md/:path",
  },
];
