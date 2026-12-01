import type { NavGlyphKind } from "@/lib/constants";
import type { LibrarySectionSlug } from "@/lib/registry";

export type LibraryNavCategory = {
  slug: string;
  label: string;
  description: string;
  glyph: NavGlyphKind;
};

/** Categories shown in each Library tab's hover menu. An empty list is a plain link. */
export const LIBRARY_NAV: Record<
  LibrarySectionSlug,
  readonly LibraryNavCategory[]
> = {
  components: [
    {
      slug: "elements",
      label: "Elements",
      description: "Styled chat pieces with a live preview",
      glyph: "elements",
    },
    {
      slug: "ui",
      label: "UI",
      description: "Shared parts the elements build on",
      glyph: "design",
    },
    {
      slug: "primitives",
      label: "Primitives",
      description: "Unstyled building blocks for a custom chat UI",
      glyph: "frame",
    },
  ],
  helpers: [
    {
      slug: "utilities",
      label: "Utilities",
      description: "Small modules and styles the elements share",
      glyph: "shimmer",
    },
    {
      slug: "hooks",
      label: "Hooks",
      description: "React hooks the components call",
      glyph: "shimmer",
    },
    {
      slug: "lib",
      label: "Lib",
      description: "The lib files every component imports",
      glyph: "shimmer",
    },
  ],
  blocks: [
    {
      slug: "blocks",
      label: "Apps",
      description: "Full apps built from the components",
      glyph: "playground",
    },
    {
      slug: "block-pages",
      label: "Pages",
      description: "One page of an app, installable alone",
      glyph: "examples",
    },
  ],
  examples: [
    {
      slug: "templates",
      label: "Templates",
      description: "Starters the CLI scaffolds from",
      glyph: "examples",
    },
    {
      slug: "example-apps",
      label: "Examples",
      description: "Apps that show a pattern end to end",
      glyph: "showcase",
    },
    {
      slug: "pages-and-backends",
      label: "Backends",
      description: "Pages and API routes that wire chat to a model",
      glyph: "playground",
    },
  ],
  packages: [],
  skills: [
    {
      slug: "start",
      label: "Start",
      description: "Install, set up and upgrade an app",
      glyph: "react",
    },
    {
      slug: "interface",
      label: "Interface",
      description: "Elements, primitives and generative UI",
      glyph: "elements",
    },
    {
      slug: "runtime",
      label: "Runtime",
      description: "Runtime, tools, streaming and backends",
      glyph: "cloud",
    },
    {
      slug: "platforms",
      label: "Platforms",
      description: "React Native, Ink and browser MCP",
      glyph: "native",
    },
  ],
};
