import type { ExamplePicture, LibrarySectionSlug } from "@/lib/registry";

export type IndexItem = {
  slug: string;
  title: string;
  description: string;
  href: string;
  command: string | null;
  /** The item's first preview, a key `LibraryDemo` answers to. */
  demo: string | null;
  /** The preview fills its frame instead of sitting in the center. */
  wide: boolean;
  picture: ExamplePicture | null;
  /** A page of its own the item runs on, framed live in its card. */
  frame: string | null;
};

export type IndexCategory = {
  name: string;
  slug: string;
  items: IndexItem[];
};

export type IndexSection = {
  slug: LibrarySectionSlug;
  name: string;
  description: string;
  href: string;
  count: number;
  categories: IndexCategory[];
};

export const hasVisual = (item: IndexItem) =>
  item.demo !== null || item.frame !== null || item.picture !== null;
