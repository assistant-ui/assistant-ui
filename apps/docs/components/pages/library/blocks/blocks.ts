type Look = { key: string; label: string };

export type LibraryBlock = {
  slug: string;
  title: string;
  description: string;
  /** The registry items the block uses. The first is the one it is built around, whose page links here. */
  elements: readonly [string, ...string[]];
  /** The element's looks the viewer switches between, the first being the one the block opens in. */
  looks: readonly [Look, ...Look[]];
  /** The block's source in this folder, its own file first. */
  files: readonly string[];
};

/**
 * The Library's blocks: an element at work among the others it is used with.
 * An element's own page shows it alone, in each variant and state.
 * `blocks.test.tsx` fails on a block with no demo, no source or no element.
 */
export const LIBRARY_BLOCKS: readonly LibraryBlock[] = [
  {
    slug: "file-job",
    title: "File job",
    description:
      "A chat that holds a slow job's place with the loading state, then hands back the file it made.",
    elements: [
      "elements-loading-state",
      "elements-composer",
      "elements-suggestions",
      "elements-artifact-card",
    ],
    looks: [
      { key: "dots", label: "Dots" },
      { key: "squares", label: "Squares" },
      { key: "rounded", label: "Rounded" },
    ],
    files: ["file-job.tsx", "block-chat.tsx"],
  },
  {
    slug: "terminal-run",
    title: "Terminal run",
    description:
      "A chat that runs a command and streams its output into a terminal block, whether it passes, fails or prints nothing.",
    elements: [
      "elements-terminal-block",
      "elements-composer",
      "elements-suggestions",
    ],
    looks: [
      { key: "paper", label: "Paper" },
      { key: "ink", label: "Ink" },
    ],
    files: ["terminal-run.tsx", "block-chat.tsx"],
  },
];

/** The name a block installs under, as an element's is `elements-<slug>`. */
export const blockRegistryName = (slug: string) => `blocks-${slug}`;

/** A block's address under /view. */
export const blockDemoKey = (slug: string) => `blocks/${slug}`;

export const BLOCK_LOOKS: Record<string, LibraryBlock["looks"]> =
  Object.fromEntries(
    LIBRARY_BLOCKS.map((block) => [blockDemoKey(block.slug), block.looks]),
  );
