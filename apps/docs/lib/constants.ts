import { SUB_PROJECT_SLUGS, subProject } from "./docs-sites.ts";
import { isAiPlaygroundEnabled } from "./feature-flags.ts";

export const BASE_URL = "https://www.assistant-ui.com";
export const CLOUD_URL = "https://cloud.assistant-ui.com";
export const STATUS_URL = "https://status.assistant-ui.com";

export const SURFACES = ["react", "rn", "ink"] as const;
export type Surface = (typeof SURFACES)[number];

export const PLATFORMS = [
  ...SURFACES,
  "vue",
  "solid",
  "svelte",
  "tap",
  "cloud",
] as const;
export type Platform = (typeof PLATFORMS)[number];

export const DEFAULT_PLATFORM: Surface = "react";

export const PLATFORM_LABELS: Record<Platform, string> = {
  react: "React",
  rn: "React Native",
  ink: "React Ink",
  vue: "Vue",
  solid: "Solid",
  svelte: "Svelte",
  tap: "Tap",
  cloud: "assistant-cloud",
};

export type Product = {
  /** Route segment for internal products (e.g. "tw-shimmer", "native"). Omit for external. */
  slug?: string;
  label: string;
  href: string;
  description: string;
  external: boolean;
};

export const PRODUCTS: Product[] = SUB_PROJECT_SLUGS.filter(
  (slug) => slug !== "playground" && slug !== "learn",
).map((slug) => {
  const project = subProject(slug);
  return {
    slug,
    label: project.productLabel ?? project.title,
    href: `/${slug}`,
    description: project.productDescription,
    external: false,
  };
});

/** Internal products/pages that have sub-project routes (used by SubProjectLayout switcher). */
export const SUB_PROJECTS: (Product & { slug: string })[] = [
  ...(isAiPlaygroundEnabled
    ? [
        {
          slug: "learn",
          label: subProject("learn").title,
          href: "/learn",
          description: subProject("learn").productDescription,
          external: false,
        },
      ]
    : []),
  {
    slug: "playground",
    label: subProject("playground").title,
    href: "/playground",
    description: subProject("playground").productDescription,
    external: false,
  },
  ...PRODUCTS.filter((p): p is Product & { slug: string } => !!p.slug),
];

export type NavGlyphKind =
  | "elements"
  | "design"
  | "react"
  | "native"
  | "ink"
  | "vue"
  | "solid"
  | "svelte"
  | "cloud"
  | "playground"
  | "shimmer"
  | "heat"
  | "frame"
  | "o11y"
  | "examples"
  | "changelog"
  | "showcase"
  | "oss"
  | "packages"
  | "traction"
  | "blog"
  | "careers"
  | "brand"
  | "status";

export type DropdownItem = {
  label: string;
  href: string;
  description: string;
  external: boolean;
  glyph?: NavGlyphKind;
};

export type NavGroup = {
  label: string;
  items: DropdownItem[];
};

export type NavItem =
  | { type: "link"; label: string; href: string }
  | {
      type: "mega";
      label: string;
      featured?: {
        label: string;
        item: DropdownItem;
        extraItems?: DropdownItem[];
      };
      groups: NavGroup[];
    };

export function megaGroups(
  item: Extract<NavItem, { type: "mega" }>,
): NavGroup[] {
  if (!item.featured) return item.groups;
  const { label, item: lead, extraItems = [] } = item.featured;
  return [{ label, items: [lead, ...extraItems] }, ...item.groups];
}

export const PLATFORM_LINKS: DropdownItem[] = [
  {
    label: "React",
    href: "/docs",
    description: "The web distribution",
    external: false,
    glyph: "react",
  },
  {
    label: "React Native",
    href: "/native",
    description: "Mobile apps on the same runtime",
    external: false,
    glyph: "native",
  },
  {
    label: "Ink",
    href: "/ink",
    description: "Terminal UIs on the same runtime",
    external: false,
    glyph: "ink",
  },
  {
    label: "Vue",
    href: "/docs/vue",
    description: "Vue and Nuxt apps on the same runtime",
    external: false,
    glyph: "vue",
  },
  {
    label: "Solid",
    href: "/docs/solid",
    description: "Solid apps on the same runtime",
    external: false,
    glyph: "solid",
  },
  {
    label: "Svelte",
    href: "/docs/svelte",
    description: "Svelte apps on the same runtime",
    external: false,
    glyph: "svelte",
  },
];

export const NAV_ITEMS: NavItem[] = [
  { type: "link", label: "Components", href: "/components" },
  { type: "link", label: "Docs", href: "/docs" },
  {
    type: "mega",
    label: "Products",
    featured: {
      label: "Extend",
      item: {
        label: "Elements",
        href: "/elements",
        description: "Single interface pieces for AI products",
        external: false,
        glyph: "elements",
      },
      extraItems: [
        {
          label: "Design",
          href: "/design",
          description: "Rules and the component kit",
          external: false,
          glyph: "design",
        },
      ],
    },
    groups: [
      {
        label: "Platforms",
        items: PLATFORM_LINKS,
      },
      {
        label: "Hosted",
        items: [
          {
            label: "Cloud",
            href: CLOUD_URL,
            description: "Hosted threads and persistence",
            external: true,
            glyph: "cloud",
          },
          {
            label: "Playground",
            href: "/playground",
            description: "Try the library in the browser",
            external: false,
            glyph: "playground",
          },
        ],
      },
      {
        label: "Primitives",
        items: [
          {
            label: "tw-shimmer",
            href: "/tw-shimmer",
            description: "Shimmer loading states for Tailwind",
            external: false,
            glyph: "shimmer",
          },
          {
            label: "Heat Graph",
            href: "/heat-graph",
            description: "Headless activity heatmaps",
            external: false,
            glyph: "heat",
          },
          {
            label: "Safe Content Frame",
            href: "/safe-content-frame",
            description: "Sandboxed iframes for untrusted HTML",
            external: false,
            glyph: "frame",
          },
          {
            label: "react-o11y",
            href: "/react-o11y",
            description: "Span primitives for agent runs",
            external: false,
            glyph: "o11y",
          },
        ],
      },
    ],
  },
  {
    type: "mega",
    label: "Resources",
    featured: {
      label: "Explore",
      item: {
        label: "Examples",
        href: "/examples",
        description: "Full implementations and demos",
        external: false,
        glyph: "examples",
      },
    },
    groups: [
      {
        label: "Learn",
        items: [
          ...(isAiPlaygroundEnabled
            ? [
                {
                  label: "Interactive course",
                  href: "/learn",
                  description: "Build your first AI app, step by step",
                  external: false,
                  glyph: "playground" as const,
                },
              ]
            : []),
          {
            label: "Changelog",
            href: "/changelog",
            description: "Release notes and updates",
            external: false,
            glyph: "changelog",
          },
          {
            label: "Showcase",
            href: "/showcase",
            description: "Apps built with assistant-ui",
            external: false,
            glyph: "showcase",
          },
          {
            label: "Open source",
            href: "/oss",
            description: "Projects and repos in the open",
            external: false,
            glyph: "oss",
          },
          {
            label: "Packages",
            href: "/packages",
            description: "Every package we publish on npm",
            external: false,
            glyph: "packages",
          },
        ],
      },
      {
        label: "Company",
        items: [
          {
            label: "Blog",
            href: "/blog",
            description: "Latest news and updates",
            external: false,
            glyph: "blog",
          },
          {
            label: "Careers",
            href: "/careers",
            description: "Join our team",
            external: false,
            glyph: "careers",
          },
          {
            label: "Brand",
            href: "/brand",
            description: "Logos and brand assets",
            external: false,
            glyph: "brand",
          },
          {
            label: "Traction",
            href: "/traction",
            description: "Stars and downloads, live",
            external: false,
            glyph: "traction",
          },
          {
            label: "Status",
            href: STATUS_URL,
            description: "Uptime and incident history",
            external: true,
            glyph: "status",
          },
        ],
      },
    ],
  },
  { type: "link", label: "Pricing", href: "/pricing" },
];
