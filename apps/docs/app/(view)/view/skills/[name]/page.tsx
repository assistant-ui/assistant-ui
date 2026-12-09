import { notFound } from "next/navigation";
import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { LibraryDesignStyle } from "@/components/pages/library/library-design";
import { Markdown } from "@/components/pages/library/markdown";
import { FullRenderedFiles } from "@/components/pages/library/rendered-files";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getSkills } from "@/lib/agent-skills";
import { getLibraryItem, getLibraryItemFiles } from "@/lib/registry";

export function generateStaticParams() {
  return getSkills().map((skill) => ({ name: skill.name }));
}

export default async function FullSkillPage(props: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await props.params;
  const item = await getLibraryItem("skills", name);
  const files = item ? await getLibraryItemFiles(item) : null;
  if (!item || !files) notFound();
  const href = `/library/${item.section}/${item.slug}`;

  return (
    <TooltipProvider>
      <LibraryDesignStyle />
      <FullRenderedFiles
        item={{
          title: item.title,
          href,
          builds: await libraryInstallBuilds(item),
        }}
        zip={`${href}/zip`}
        rendered={Object.fromEntries(
          files.files.map((file) => [
            file.target,
            <Markdown key={file.target}>{file.content}</Markdown>,
          ]),
        )}
      />
    </TooltipProvider>
  );
}
