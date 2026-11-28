import {
  BlockViewer,
  type BlockViewerExample,
  type BlockViewerItem,
} from "@/components/pages/library/block-viewer";
import {
  createFileTreeForRegistryItemFiles,
  getRegistryExample,
  getRegistryItem,
  type LibraryComponent,
} from "@/lib/registry";

export async function BlockDisplay({
  component,
}: {
  component: LibraryComponent;
}) {
  const variants = component.meta?.variants ?? [];
  const examples: BlockViewerExample[] =
    variants.length > 0
      ? variants.flatMap((variant) => {
          const item = getRegistryExample(variant.name)
            ?.registryDependencies?.[0];
          return item
            ? [{ name: variant.name, label: variant.label, item }]
            : [];
        })
      : [{ name: component.name, label: null, item: component.item }];

  const [first, ...rest] = examples;
  if (!first) return null;

  const names = [...new Set(examples.map((example) => example.item))];
  const loaded = await Promise.all(
    names.map(async (name) => {
      const item = await getRegistryItem(name);
      if (!item) throw new Error(`Missing registry item: ${name}`);
      const entry: BlockViewerItem = {
        item,
        tree: createFileTreeForRegistryItemFiles(item.files),
      };
      return [name, entry] as const;
    }),
  );

  return (
    <BlockViewer
      examples={[first, ...rest]}
      items={Object.fromEntries(loaded)}
    />
  );
}
