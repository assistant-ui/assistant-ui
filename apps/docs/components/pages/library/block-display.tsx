import {
  BlockViewer,
  type BlockViewerElements,
} from "@/components/pages/library/block-viewer";
import { MarkdownPreview } from "@/components/pages/library/markdown-preview";
import {
  createFileTreeForRegistryItemFiles,
  getLibraryItemFiles,
  type LibraryItem,
} from "@/lib/registry";

export async function BlockDisplay({
  item,
  elements,
}: {
  item: LibraryItem;
  /** A block's Elements, used and not, for the toolbar's Elements menu. */
  elements?: BlockViewerElements;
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
      flavors={item.category === "ui" || item.category === "elements"}
      item={{
        item: files,
        command: item.command,
        tree: createFileTreeForRegistryItemFiles(files.files, {
          foldersFirst:
            item.section === "examples" || item.section === "blocks",
        }),
        ...(rendered ? { rendered } : {}),
        ...(item.picture ? { picture: item.picture } : {}),
        ...(elements ? { elements } : {}),
      }}
    />
  );
}
