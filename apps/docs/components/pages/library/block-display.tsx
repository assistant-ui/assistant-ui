import {
  checkElementDemos,
  checkElementInstall,
  checkElementSource,
  installRegistry,
} from "@/components/pages/library/checks/element-checks";
import { registry as publishedItems } from "../../../../registry/src/registry";
import { LIBRARY_BLOCKS } from "@/components/pages/library/blocks/blocks";
import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { BlockViewer } from "@/components/pages/library/block-viewer";
import { MarkdownPreview } from "@/components/pages/library/markdown-preview";
import type { ReactNode } from "react";
import {
  createFileTreeForRegistryItemFiles,
  getLibraryItemFiles,
  type LibraryItem,
} from "@/lib/registry";

const REGISTRY = installRegistry(publishedItems);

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
  const files = await getLibraryItemFiles(item);
  if (!files) return null;

  const rendered =
    item.section === "skills" || item.section === "packages"
      ? Object.fromEntries(
          files.files.map((file) => [
            file.target,
            <MarkdownPreview key={file.target}>{file.content}</MarkdownPreview>,
          ]),
        )
      : undefined;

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
        ...(item.related ? { related: item.related } : {}),
        ...(item.category === "elements" && files.files.length > 0
          ? {
              checks: [
                ...checkElementSource(
                  files.files.map((file) => file.content).join("\n"),
                ),
                checkElementInstall(
                  {
                    ...REGISTRY.get(item.name),
                    name: item.name,
                    files: files.files.map((file) => ({
                      path: file.target,
                      content: file.content,
                    })),
                  },
                  REGISTRY,
                ),
                checkElementDemos({
                  wired: LIBRARY_BLOCKS.some(
                    (block) => block.elements[0] === item.name,
                  ),
                }),
              ],
            }
          : {}),
      }}
    />
  );
}
