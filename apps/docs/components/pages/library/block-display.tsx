import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { libraryItemCss } from "@/components/pages/library/item-extras";
import { BlockViewer } from "@/components/pages/library/block-viewer";
import { SKILL_DEMOS } from "@/components/pages/library/demos/skills/_registry";
import { SkillDemo } from "@/components/pages/library/demos/skills/skill-demo";
import { Markdown } from "@/components/pages/library/markdown";
import type { ReactNode } from "react";
import {
  createFileTreeForRegistryItemFiles,
  getLibraryItemFiles,
  getDemoFiles,
  getWiredFiles,
  type LibraryItem,
} from "@/lib/registry";

export async function BlockDisplay({
  item,
  pager,
  pagerSide = "end",
  link = true,
}: {
  item: LibraryItem;
  /** The previous and next arrows, when the viewer's bar holds them. */
  pager?: ReactNode;
  pagerSide?: "start" | "end";
  /** Whether the viewer's bar holds the item's link. */
  link?: boolean;
}) {
  const own = await getLibraryItemFiles(item);
  if (!own) return null;
  const demoFiles = await getDemoFiles(item);
  const extraFiles = [
    ...demoFiles,
    ...(item.category === "elements" ? await getWiredFiles(item.name) : []),
  ];
  const files =
    extraFiles.length > 0
      ? { ...own, files: [...own.files, ...extraFiles] }
      : own;

  const rendered =
    item.section === "skills" || item.section === "packages"
      ? Object.fromEntries(
          files.files.map((file) => [
            file.target,
            <Markdown key={file.target}>{file.content}</Markdown>,
          ]),
        )
      : undefined;

  const skillPrompts =
    item.section === "skills" ? SKILL_DEMOS[item.name] : undefined;

  return (
    <BlockViewer
      examples={item.examples}
      pager={pager}
      pagerSide={pagerSide}
      item={{
        item: files,
        builds: await libraryInstallBuilds(item),
        ...(link && item.link ? { link: item.link } : {}),
        tree: createFileTreeForRegistryItemFiles(files.files, {
          foldersFirst: item.section === "examples",
        }),
        ...(rendered ? { rendered } : {}),
        ...(item.section === "skills"
          ? { fullHref: `/view/skills/${item.slug}` }
          : {}),
        ...(skillPrompts
          ? {
              demo: (
                <SkillDemo
                  skill={item.name}
                  description={item.description}
                  prompts={skillPrompts}
                />
              ),
            }
          : {}),
        css: await libraryItemCss(item),
        ...(item.related ? { related: item.related } : {}),
      }}
    />
  );
}
