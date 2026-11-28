import { cacheLife } from "next/cache";
import { promises as fs } from "node:fs";
import path from "node:path";
import { registry as publishedItems } from "../../registry/src/registry";
import {
  registryCategories,
  registryFallbackCategories,
} from "@/registry/categories";
import { examples } from "@/registry/examples/_registry";
import type { RegistryItem } from "@/registry/schema";

export type RegistryFile = {
  /** Where the file lands in a project that installs the item. */
  target: string;
  content: string;
};

export type RegistryItemWithFiles = {
  name: string;
  title?: string;
  files: RegistryFile[];
};

export type FileTree = {
  name: string;
  path?: string;
  children?: FileTree[];
};

export type LibraryItem = {
  /** The registry app's item name, which the install command takes. */
  name: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  /** The item's demos, the first being the one a page opens on. */
  examples: { name: string; label: string | null }[];
};

export type LibraryCategory = {
  name: string;
  slug: string;
  items: LibraryItem[];
};

type PublishedItem = (typeof publishedItems)[number];

export function getRegistryExamples(): readonly RegistryItem[] {
  return examples;
}

export function getRegistryExample(name: string): RegistryItem | undefined {
  return examples.find((example) => example.name === name);
}

const variantLabels = new Map(
  examples.flatMap((example) =>
    (example.meta?.variants ?? []).map(
      (variant) => [variant.name, variant.label] as const,
    ),
  ),
);

function fallbackCategory(item: PublishedItem): string {
  if (item.type === "registry:ui") return "ui";
  if (item.type === "registry:hook") return "hooks";
  if (item.type === "registry:style") return "styles";
  if (item.type === "registry:lib") return "utilities";
  if (item.type !== "registry:component") return "pages-and-backends";
  const files = item.files ?? [];
  return files.every((file) => file.path.includes("/utils/"))
    ? "utilities"
    : "more-components";
}

function toLibraryItem(item: PublishedItem): LibraryItem {
  const demos = examples.filter(
    (example) => example.registryDependencies?.[0] === item.name,
  );
  const first = demos[0];
  const primary = first?.meta?.variantOf
    ? getRegistryExample(first.meta.variantOf)
    : first;

  return {
    name: item.name,
    slug: item.name.replaceAll("/", "-"),
    title: item.title ?? item.name,
    description: item.description ?? "",
    category: primary?.categories?.[0] ?? fallbackCategory(item),
    examples: demos.map((demo) => ({
      name: demo.name,
      label:
        demos.length > 1
          ? (variantLabels.get(demo.name) ?? demo.title ?? demo.name)
          : null,
    })),
  };
}

/** Every item the registry app serves, in its order. */
export function getLibraryItems(): LibraryItem[] {
  return publishedItems.map(toLibraryItem);
}

export function getLibraryItem(slug: string): LibraryItem | undefined {
  return getLibraryItems().find((item) => item.slug === slug);
}

export function getLibraryCategories(): LibraryCategory[] {
  const items = getLibraryItems();
  return [...registryCategories, ...registryFallbackCategories]
    .map((category) => ({
      name: category.name,
      slug: category.slug,
      items: items.filter((item) => item.category === category.slug),
    }))
    .filter((category) => category.items.length > 0);
}

/** An item of the registry app, with the source of each file it installs. */
export async function getRegistryItem(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const item = publishedItems.find((entry) => entry.name === name);
  if (!item) return null;

  const files = await Promise.all(
    (item.files ?? []).flatMap((file) => {
      const sourcePath = file.sourcePath ?? file.path;
      return [
        // Routes that read these files list them in `outputFileTracingIncludes`.
        fs
          .readFile(
            path.join(
              /* turbopackIgnore: true */ process.cwd(),
              "..",
              "registry",
              sourcePath,
            ),
            "utf8",
          )
          .then((content) => ({
            target: file.target ?? file.path,
            content: content.trimEnd(),
          })),
      ];
    }),
  );

  return {
    name: item.name,
    ...(item.title ? { title: item.title } : {}),
    files,
  };
}

export function createFileTreeForRegistryItemFiles(
  files: readonly { target: string }[],
): FileTree[] {
  const root: FileTree[] = [];

  for (const file of files) {
    const parts = file.target.split("/");
    let currentLevel = root;

    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const existingNode = currentLevel.find((node) => node.name === part);

      if (existingNode) {
        if (isFile) existingNode.path = file.target;
        else currentLevel = existingNode.children ?? currentLevel;
        return;
      }

      const newNode: FileTree = isFile
        ? { name: part, path: file.target }
        : { name: part, children: [] };
      currentLevel.push(newNode);
      if (newNode.children) currentLevel = newNode.children;
    });
  }

  return root;
}
