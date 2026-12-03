import { LibraryDesignStyle } from "@/components/pages/library/library-design";
import { notFound } from "next/navigation";
import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { PreviewStage } from "@/components/pages/library/preview-stage";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getLibraryDemos, getLibraryItems, getPageItems } from "@/lib/registry";

export async function generateStaticParams() {
  return (await getLibraryDemos()).map((demo) => ({
    name: demo.name.split("/"),
  }));
}

export default async function FullPreviewPage(props: {
  params: Promise<{ name: string[] }>;
}) {
  const name = (await props.params).name.join("/");
  const items = [
    ...(await getLibraryItems("components")),
    ...(await getLibraryItems("utilities")),
    ...(await getLibraryItems("blocks")),
    ...(await getLibraryItems("themes")),
    ...getPageItems(),
  ];
  const item = items.find((entry) =>
    entry.examples.some((example) => example.name === name),
  );
  const [first, ...rest] = item?.examples ?? [];
  if (!item || !first) notFound();

  return (
    <TooltipProvider>
      <LibraryDesignStyle />
      <PreviewStage
        full
        examples={[first, ...rest]}
        initialExample={name}
        item={{
          title: item.title,
          href: `/library/${item.section}/${item.slug}`,
          builds: await libraryInstallBuilds(item),
        }}
        className="h-full p-3"
      />
    </TooltipProvider>
  );
}
