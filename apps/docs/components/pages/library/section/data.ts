import {
  getLibraryCategories,
  getLibraryDemos,
  LIBRARY_SECTIONS,
  type LibrarySectionSlug,
} from "@/lib/registry";
import type { IndexItem, IndexSection } from "./types";

const SECTION_DESCRIPTIONS: Record<LibrarySectionSlug, string> = {
  components:
    "Styled elements, UI parts and primitives, with a live preview and the source.",
  blocks: "Full apps built from the components, running live.",
  examples: "Templates and example apps to start a project from.",
  packages: "The npm packages around assistant-ui.",
  utilities: "The styles, hooks and helpers the components build on.",
  skills: "Instructions that teach a coding agent to work with assistant-ui.",
};

const FEATURED_COUNT = 8;

type ThemedSection = IndexSection & { themes: Map<string, string> };

async function buildSection(slug: LibrarySectionSlug): Promise<ThemedSection> {
  const section = LIBRARY_SECTIONS.find((entry) => entry.slug === slug)!;
  const wide = new Set(
    (await getLibraryDemos())
      .filter((demo) => demo.wide)
      .map((demo) => demo.name),
  );
  const themes = new Map<string, string>();
  const categories = (await getLibraryCategories(slug)).map((category) => ({
    name: category.name,
    slug: category.slug,
    items: category.items.map((item): IndexItem => {
      const first = item.examples[0];
      const demo = first && !first.src ? first.name : null;
      if (item.theme) themes.set(item.slug, item.theme);
      return {
        slug: item.slug,
        title: item.title,
        description: item.description,
        href: `/library/${slug}/${item.slug}`,
        command: item.command,
        demo,
        wide: demo !== null && wide.has(demo),
        screenshot: item.screenshot ?? null,
        frame: first?.src ?? null,
      };
    }),
  }));

  return {
    slug,
    name: section.name,
    description: SECTION_DESCRIPTIONS[slug],
    href: `/library/${slug}`,
    count: categories.reduce(
      (count, category) => count + category.items.length,
      0,
    ),
    categories,
    themes,
  };
}

function strip({ themes: _themes, ...section }: ThemedSection): IndexSection {
  return section;
}

export async function getIndexSection(
  slug: LibrarySectionSlug,
): Promise<IndexSection> {
  return strip(await buildSection(slug));
}

/** Every tab, plus components whose preview fits a card, one per theme. */
export async function getIndexSections(): Promise<{
  sections: IndexSection[];
  featured: IndexItem[];
}> {
  const built = await Promise.all(
    LIBRARY_SECTIONS.map((section) => buildSection(section.slug)),
  );
  const components = built.find((section) => section.slug === "components");
  const featured: IndexItem[] = [];
  const seen = new Set<string>();
  for (const item of components?.categories.flatMap((entry) => entry.items) ??
    []) {
    const theme = components?.themes.get(item.slug);
    if (!item.demo || item.wide || !theme || seen.has(theme)) continue;
    seen.add(theme);
    featured.push(item);
    if (featured.length === FEATURED_COUNT) break;
  }
  return { sections: built.map(strip), featured };
}
