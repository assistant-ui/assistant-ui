import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { BlockViewer } from "@/components/pages/library/block-viewer";
import { MarkdownPreview } from "@/components/pages/library/markdown-preview";
import type { ReactNode } from "react";
import {
  createFileTreeForRegistryItemFiles,
  getLibraryItemFiles,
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
      }}
    />
  );
}
