import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { libraryItemChecks } from "@/components/pages/library/block-display";
import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { LibraryDemoGrid } from "@/components/pages/library/library-demo-grid";
import {
  LibraryGroupToggles,
  LibrarySearchField,
} from "@/components/pages/library/library-sidebar";
import { SkillsSource } from "@/components/pages/library/skills-fetch";
import { sidebarFacets } from "@/components/pages/library/sidebar-facets";
import { getSkillsSnapshot } from "@/lib/agent-skills";
import { createOgMetadata } from "@/lib/og";
import {
  getLibraryCategories,
  getLibrarySection,
  cardSpan,
} from "@/lib/registry";

export async function generateMetadata(props: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section: slug } = await props.params;
  const section = getLibrarySection(slug);
  if (!section) return { title: "Not Found" };
  const description = `Every item in the Library's ${section.name}.`;
  return {
    title: section.name,
    description,
    ...createOgMetadata(section.name, description),
  };
}

export default async function LibrarySectionPage(props: {
  params: Promise<{ section: string }>;
}) {
  const { section: slug } = await props.params;
  const section = getLibrarySection(slug);
  if (!section) notFound();
  const categories = await getLibraryCategories(section.slug);
  const total = categories.reduce(
    (count, category) => count + category.items.length,
    0,
  );

  const basePath = `/library/${section.slug}`;
  const snapshot = getSkillsSnapshot();
  const grid = await Promise.all(
    categories.map(async (category) => ({
      slug: category.slug,
      name: category.name,
      ...(category.parent ? { parent: category.parent } : {}),
      components: await Promise.all(
        category.items.map(async (item) => {
          const builds = await libraryInstallBuilds(item);
          const checks = await libraryItemChecks(item);
          return {
            slug: item.slug,
            title: item.title,
            description: item.description,
            theme: item.theme,
            installable: item.command !== null,
            demo: item.examples[0]?.name ?? null,
            examples: item.examples,
            span: cardSpan(item.examples[0]?.name),
            builds: item.examples.length > 0 || item.glyph ? builds : [],
            checks: item.examples.length > 0 ? checks : [],
            ...(item.glyph ? { glyph: item.glyph } : {}),
            ...(item.section === "skills"
              ? {
                  zip: `${basePath}/${item.slug}/zip`,
                  full: `/view/skills/${item.slug}`,
                }
              : {}),
            ...(await sidebarFacets(item, builds, checks)),
          };
        }),
      ),
    })),
  );

  return (
    <article className="pb-16">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display tracking-section text-2xl font-[550]">
            {section.name}
          </h1>
          <p className="text-muted-foreground mt-1 text-[14px] leading-relaxed">
            {total} {total === 1 ? "item" : "items"} in {categories.length}{" "}
            {categories.length === 1 ? "group" : "groups"}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LibrarySearchField
            categories={grid}
            basePath={basePath}
            className="w-full sm:w-72"
          />
          {section.slug === "skills" && snapshot.fetchedAt && (
            <SkillsSource
              fetchedAt={snapshot.fetchedAt}
              source={snapshot.source}
              refresh={process.env.NODE_ENV === "development"}
            />
          )}
        </div>
      </header>
      <LibraryGroupToggles categories={grid} className="mt-6" />
      <LibraryDemoGrid categories={grid} basePath={basePath} />
    </article>
  );
}
