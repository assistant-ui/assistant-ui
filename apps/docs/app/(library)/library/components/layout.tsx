import type { ReactNode } from "react";
import { LibrarySidebar } from "@/components/pages/library/library-sidebar";
import { PageFrame } from "@/components/shared/page-frame";
import { getLibraryCategories } from "@/lib/registry";

export default function LibraryComponentsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const categories = getLibraryCategories().map((category) => ({
    name: category.name,
    components: category.items.map((item) => ({
      slug: item.slug,
      title: item.title,
    })),
  }));

  return (
    <PageFrame pad="sub" className="pt-6 md:pt-8">
      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <LibrarySidebar categories={categories} />
        <div className="min-w-0">{children}</div>
      </div>
    </PageFrame>
  );
}
