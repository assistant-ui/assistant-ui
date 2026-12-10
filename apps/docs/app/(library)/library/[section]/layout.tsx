import type { ReactNode } from "react";
import { notFound } from "@farm.js/core/navigation";
import { LibrarySidebar } from "@/components/pages/library/library-sidebar";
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

  const categories = (await getLibraryCategories(section.slug)).map(
    (category) => ({
      name: category.name,
      ...(category.parent ? { parent: category.parent } : {}),
      components: category.items.map((item) => ({
        slug: item.slug,
        title: item.title,
        theme: item.theme,
        installable: item.command !== null,
      })),
    }),
  );

  return (
    <PageFrame pad="sub" className="pt-6 pb-0 md:pt-8">
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <LibrarySidebar
          label={section.name}
          basePath={`/library/${section.slug}`}
          categories={categories}
        />
        <div className="min-w-0">{props.children}</div>
      </div>
    </PageFrame>
  );
}
