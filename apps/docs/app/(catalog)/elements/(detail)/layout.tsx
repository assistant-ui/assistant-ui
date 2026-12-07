import { CatalogDetailLayout } from "@/components/pages/elements/catalog-detail-layout";
import { ElementsSidebar } from "@/components/pages/elements/elements-sidebar";

export default function ElementDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CatalogDetailLayout
      sidebar={<ElementsSidebar />}
      backHref="/elements"
      backLabel="Elements"
    >
      {children}
    </CatalogDetailLayout>
  );
}
