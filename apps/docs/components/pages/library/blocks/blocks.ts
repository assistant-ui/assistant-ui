type Look = { key: string; label: string };

export type LibraryBlock = {
  slug: string;
  title: string;
  description: string;
  /** The registry items the block uses. */
  elements: readonly [string, ...string[]];
  /** The element's looks the viewer switches between, the first being the one the block opens in. */
  looks: readonly [Look, ...Look[]];
  /** The block's source in this folder, its own file first. */
  files: readonly string[];
};

/**
 * The Library's blocks: several elements composed into one piece of an app.
 * An element at work on its own in a thread is its wired demo, under `wired/`.
 * `blocks.test.tsx` fails on a block with no demo, no source or no element.
 */
export const LIBRARY_BLOCKS: readonly LibraryBlock[] = [];

/** The name a block installs under, as an element's is `elements-<slug>`. */
export const blockRegistryName = (slug: string) => `blocks-${slug}`;

/** A block's address under /view. */
export const blockDemoKey = (slug: string) => `blocks/${slug}`;

export const BLOCK_LOOKS: Record<string, LibraryBlock["looks"]> =
  Object.fromEntries(
    LIBRARY_BLOCKS.map((block) => [blockDemoKey(block.slug), block.looks]),
  );
