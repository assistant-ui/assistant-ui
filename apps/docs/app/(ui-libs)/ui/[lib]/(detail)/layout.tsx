import type { LayoutProps } from "@farm.js/core";
import { notFound } from "@farm.js/core/navigation";
import { CatalogDetailLayout } from "@/components/pages/elements/catalog-detail-layout";
import { CatalogSidebar } from "@/components/pages/elements/elements-sidebar";
import { getUiLib } from "@/lib/ui-libs";

export default async function UiLibDetailLayout({
  children,
  params,
}: LayoutProps<"/ui/[lib]">) {
  const lib = getUiLib(params.lib);
  if (!lib) notFound();
  const { sections } = await lib.registry();

  return (
    <CatalogDetailLayout
      sidebar={
        <CatalogSidebar
          title={lib.title}
          href={`/ui/${lib.id}`}
          sections={sections.map((section) => ({
            label: section.label,
            elements: section.elements.map(({ slug, title }) => ({
              slug,
              title,
            })),
          }))}
        />
      }
      backHref={`/ui/${lib.id}`}
      backLabel={lib.title}
    >
      {children}
    </CatalogDetailLayout>
  );
}
