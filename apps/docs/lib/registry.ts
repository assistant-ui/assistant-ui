import { cacheLife } from "next/cache";
import { promises as fs } from "node:fs";
import path from "node:path";
import { registryCategories } from "@/lib/registry-categories";
import { Index } from "@/registry/__index__";
import { fixImport } from "@/registry/install-paths";
import type { RegistryItem, RegistryItemFile } from "@/registry/schema";

export const REGISTRY_STYLE = "assistant-ui";

export type RegistryFile = RegistryItemFile & {
  target: string;
  content: string;
};

export type RegistryItemWithFiles = Omit<RegistryItem, "files"> & {
  files: RegistryFile[];
};

export type FileTree = {
  name: string;
  path?: string;
  children?: FileTree[];
};

export type LibraryComponent = RegistryItem & {
  slug: string;
  /** The item a project installs to get this component. */
  item: string;
};

export type LibraryCategory = {
  name: string;
  slug: string;
  components: LibraryComponent[];
};

function getRegistryEntry(name: string): RegistryItem | undefined {
  return Index[REGISTRY_STYLE]?.[name];
}

export function getRegistryEntries(
  filter?: (item: RegistryItem) => boolean,
): RegistryItem[] {
  const entries = Object.values(Index[REGISTRY_STYLE] ?? {});
  return filter ? entries.filter(filter) : entries;
}

/** The examples the Library lists, one per component, in registry order. */
export function getLibraryComponents(): LibraryComponent[] {
  return getRegistryEntries(
    (item) => item.type === "registry:example" && !item.meta?.variantOf,
  ).flatMap((item) => {
    const slug = item.meta?.slug;
    const dependency = item.registryDependencies?.[0];
    return slug && dependency ? [{ ...item, slug, item: dependency }] : [];
  });
}

export function getLibraryComponent(
  slug: string,
): LibraryComponent | undefined {
  return getLibraryComponents().find((component) => component.slug === slug);
}

export function getLibraryCategories(): LibraryCategory[] {
  const components = getLibraryComponents();
  return registryCategories
    .map((category) => ({
      name: category.name,
      slug: category.slug,
      components: components.filter((component) =>
        component.categories?.includes(category.slug),
      ),
    }))
    .filter((category) => category.components.length > 0);
}

export function getRegistryExample(name: string): RegistryItem | undefined {
  const entry = getRegistryEntry(name);
  return entry?.type === "registry:example" ? entry : undefined;
}

export async function getRegistryItem(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const item = getRegistryEntry(name);
  if (!item) return null;

  const files = await Promise.all(
    item.files.map(async (file) => ({
      ...file,
      target: getFileTarget(file),
      content: await getFileContent(file),
    })),
  );

  return { ...item, files };
}

async function getFileContent(file: RegistryItemFile) {
  const code = await fs.readFile(
    path.join(/* turbopackIgnore: true */ process.cwd(), file.path),
    "utf8",
  );
  return fixImport(code).trimEnd();
}

function getFileTarget(file: RegistryItemFile) {
  if (file.target) return file.target;

  const fileName = file.path.split("/").pop() ?? file.path;
  if (file.type === "registry:ui") return `components/ui/${fileName}`;
  if (file.type === "registry:hook") return `hooks/${fileName}`;
  if (file.type === "registry:lib") return `lib/${fileName}`;
  return `components/${fileName}`;
}

export function createFileTreeForRegistryItemFiles(
  files: readonly { path: string; target?: string }[],
): FileTree[] {
  const root: FileTree[] = [];

  for (const file of files) {
    const filePath = file.target ?? file.path;
    const parts = filePath.split("/");
    let currentLevel = root;

    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const existingNode = currentLevel.find((node) => node.name === part);

      if (existingNode) {
        if (isFile) existingNode.path = filePath;
        else currentLevel = existingNode.children ?? currentLevel;
        return;
      }

      const newNode: FileTree = isFile
        ? { name: part, path: filePath }
        : { name: part, children: [] };
      currentLevel.push(newNode);
      if (newNode.children) currentLevel = newNode.children;
    });
  }

  return root;
}
