import {
  checkElementDemos,
  checkElementInstall,
  checkElementPlatforms,
  checkElementSource,
  installRegistry,
} from "@/components/pages/library/checks/element-checks";
import { registry as publishedItems } from "../../../../registry/src/registry";
import { getWiredDemo } from "@/components/pages/library/wired/wired";
import { libraryInstallBuilds } from "@/components/pages/library/install-builds";
import { BlockViewer } from "@/components/pages/library/block-viewer";
import { MarkdownPreview } from "@/components/pages/library/markdown-preview";
import type { ReactNode } from "react";
import {
  createFileTreeForRegistryItemFiles,
  getLibraryItemFiles,
  getNativeElementSource,
  getWiredFiles,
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
  const own = await getLibraryItemFiles(item);
  if (!own) return null;
  // The checks read the element's own files; the Code tab adds its wired demo's.
  const files =
    item.category === "elements"
      ? { ...own, files: [...own.files, ...(await getWiredFiles(item.name))] }
      : own;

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
        ...(item.category === "elements" && own.files.length > 0
          ? {
              checks: [
                ...checkElementSource(
                  own.files.map((file) => file.content).join("\n"),
                ),
                checkElementInstall(
                  {
                    ...REGISTRY.get(item.name),
                    name: item.name,
                    files: own.files.map((file) => ({
                      path: file.target,
                      content: file.content,
                    })),
                  },
                  REGISTRY,
                ),
                checkElementPlatforms({
                  source: own.files[0]!.content,
                  native: await getNativeElementSource(own.files[0]!.target),
                }),
                checkElementDemos({
                  wired: getWiredDemo(item.name) !== undefined,
                }),
              ],
            }
          : {}),
      }}
    />
  );
}
