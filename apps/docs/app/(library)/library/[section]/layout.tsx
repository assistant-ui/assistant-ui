import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import {
  LibrarySearchProvider,
  LibrarySidebar,
} from "@/components/pages/library/library-sidebar";
import { libraryItemChecks } from "@/components/pages/library/block-display";
import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { sidebarFacets } from "@/components/pages/library/sidebar-facets";
import { PageFrame } from "@/components/shared/page-frame";
import {
  getLibraryCategories,
  getLibrarySection,
  LIBRARY_SECTIONS,
} from "@/lib/registry";

export function generateStaticParams() {
  return LIBRARY_SECTIONS.map((section) => ({ section: section.slug }));
}

export default async function LibrarySectionLayout(props: {
  children: ReactNode;
  params: Promise<{ section: string }>;
}) {
  const { section: slug } = await props.params;
  const section = getLibrarySection(slug);
  if (!section) notFound();

  const categories = await Promise.all(
    (await getLibraryCategories(section.slug)).map(async (category) => ({
      name: category.name,
      ...(category.parent ? { parent: category.parent } : {}),
      components: await Promise.all(
        category.items.map(async (item) => ({
          slug: item.slug,
          title: item.title,
          theme: item.theme,
          installable: item.command !== null,
          ...(await sidebarFacets(
            item,
            await libraryInstallBuilds(item),
            await libraryItemChecks(item),
          )),
        })),
      ),
    })),
  );

  return (
    <PageFrame pad="sub" className="pt-6 pb-0 md:pt-8">
      <LibrarySearchProvider>
        <div className="lg:has-[>aside]:grid lg:has-[>aside]:grid-cols-[13rem_minmax(0,1fr)] lg:has-[>aside]:gap-12">
          <LibrarySidebar
            label={section.name}
            basePath={`/library/${section.slug}`}
            categories={categories}
          />
          <div className="min-w-0">{props.children}</div>
        </div>
      </LibrarySearchProvider>
    </PageFrame>
  );
}
