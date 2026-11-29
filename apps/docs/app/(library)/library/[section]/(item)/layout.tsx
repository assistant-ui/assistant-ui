import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { LibrarySidebar } from "@/components/pages/library/library-sidebar";
import { getLibraryCategories, getLibrarySection } from "@/lib/registry";

export default async function LibraryItemLayout(props: {
  children: ReactNode;
  params: Promise<{ section: string }>;
}) {
  const section = getLibrarySection((await props.params).section);
  if (!section) notFound();

  const categories = (await getLibraryCategories(section.slug)).map(
    (category) => ({
      name: category.name,
      components: category.items.map((item) => ({
        slug: item.slug,
        title: item.title,
      })),
    }),
  );

  return (
    <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
      <LibrarySidebar
        label={section.name}
        basePath={`/library/${section.slug}`}
        categories={categories}
      />
      <div className="min-w-0">{props.children}</div>
    </div>
  );
}
