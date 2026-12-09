import {
  checkElementDemos,
  checkElementInstall,
  checkElementPlatforms,
  checkElementSource,
  installRegistry,
  type CheckGroup,
} from "@/components/pages/library/checks/element-checks";
import { registry as publishedItems } from "../../../../registry/src/registry";
import { getWiredDemo } from "@/components/pages/library/demos/wired/wired";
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
  getNativeElementSource,
  getDemoFiles,
  getWiredFiles,
  cardSpan,
  type LibraryItem,
} from "@/lib/registry";

const REGISTRY = installRegistry(publishedItems);

/** What the viewer checks in an element's own files; empty for any other item. */
export async function libraryItemChecks(
  item: LibraryItem,
  own: { files: readonly { target: string; content: string }[] } | null = null,
): Promise<CheckGroup[]> {
  if (item.category !== "elements") return [];
  const files = (own ?? (await getLibraryItemFiles(item)))?.files ?? [];
  if (files.length === 0) return [];
  return [
    ...checkElementSource(files.map((file) => file.content).join("\n")),
    checkElementInstall(
      {
        ...REGISTRY.get(item.name),
        name: item.name,
        files: files.map((file) => ({
          path: file.target,
          content: file.content,
        })),
      },
      REGISTRY,
    ),
    checkElementPlatforms({
      source: files[0]!.content,
      native: await getNativeElementSource(files[0]!.target),
    }),
    checkElementDemos({
      wired: getWiredDemo(item.name) !== undefined,
    }),
  ];
}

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
  // The checks read the item's own files; the Code tab adds its demo and its wired demo.
  const demoFiles = await getDemoFiles(item);
  const extraFiles = [
    ...demoFiles,
    ...(item.category === "elements" ? await getWiredFiles(item.name) : []),
  ];
  const files =
    extraFiles.length > 0
      ? { ...own, files: [...own.files, ...extraFiles] }
      : own;

  const checks = await libraryItemChecks(item, own);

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
        ...(checks.length > 0 ? { checks } : {}),
        cardSpan: cardSpan(item.examples[0]?.name),
      }}
    />
  );
}
