import { BlockViewer } from "@/components/pages/library/block-viewer";
import {
  createFileTreeForRegistryItemFiles,
  getRegistryItem,
  type LibraryItem,
} from "@/lib/registry";

export async function BlockDisplay({ item }: { item: LibraryItem }) {
  const files = await getRegistryItem(item.name);
  if (!files) return null;

  return (
    <BlockViewer
      examples={item.examples}
      item={{
        item: files,
        tree: createFileTreeForRegistryItemFiles(files.files),
      }}
    />
  );
}
