import { LibraryDesignStyle } from "@/components/pages/library/library-design";
import { notFound } from "@farm.js/core/navigation";
import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { FullPreviewStage } from "@/components/pages/library/full-preview-stage";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getLibraryDemoItems, getLibraryDemos } from "@/lib/registry";
import { routeSegments } from "@/lib/route-segments";

export async function generateStaticParams() {
  return (await getLibraryDemos()).map((demo) => ({
    name: demo.name.split("/"),
  }));
}

export default async function FullPreviewPage(props: {
  params: Promise<{ name: string | string[] }>;
}) {
  const name = routeSegments((await props.params).name).join("/");
  const item = (await getLibraryDemoItems()).find((entry) =>
    entry.examples.some((example) => example.name === name),
  );
  const [first, ...rest] = item?.examples ?? [];
  if (!item || !first) notFound();

  return (
    <TooltipProvider>
      <LibraryDesignStyle />
      <FullPreviewStage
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
