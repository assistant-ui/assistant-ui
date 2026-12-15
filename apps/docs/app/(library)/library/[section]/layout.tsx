import type { LayoutProps } from "@farm.js/core";
import { notFound } from "@farm.js/core/navigation";
import { LibrarySidebar } from "@/components/pages/library/library-sidebar";
import { PageFrame } from "@/components/shared/page-frame";
import {
  getLibraryCategories,
  getLibrarySection,
  LIBRARY_SECTIONS,
  type LibrarySectionSlug,
} from "@/lib/registry";

export function generateStaticParams() {
  return LIBRARY_SECTIONS.map((section) => ({ section: section.slug }));
}

export default function LibrarySectionLayout({
  children,
  params,
}: LayoutProps<"/library/[section]">) {
  const section = getLibrarySection(params.section);
  if (!section) notFound();

  return (
    <PageFrame pad="sub" className="pt-6 pb-0 md:pt-8">
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <Sidebar slug={section.slug} label={section.name} />
        <div className="min-w-0">{children}</div>
      </div>
    </PageFrame>
  );
}

// Farm leaves an async layout static under the root layout, which hydrates the
// whole route, so the data the sidebar needs loads in a child.
async function Sidebar({
  slug,
  label,
}: {
  slug: LibrarySectionSlug;
  label: string;
}) {
  const categories = (await getLibraryCategories(slug)).map((category) => ({
    name: category.name,
    ...(category.parent ? { parent: category.parent } : {}),
    components: category.items.map((item) => ({
      slug: item.slug,
      title: item.title,
      theme: item.theme,
      installable: item.command !== null,
    })),
  }));

  return (
    <LibrarySidebar
      label={label}
      basePath={`/library/${slug}`}
      categories={categories}
    />
  );
}
