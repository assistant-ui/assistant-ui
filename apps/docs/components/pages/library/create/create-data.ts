import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { cacheLife } from "next/cache";
import { getIndexSection } from "@/components/pages/library/section/data";
import {
  getLibraryCategories,
  getLibraryItems,
  LIBRARY_SECTIONS,
  type LibrarySectionSlug,
} from "@/lib/registry";
import type {
  CreateItem,
  CreateItemGroup,
  CreateOverviewGroup,
  CreateTemplate,
} from "./create-types";

const TEMPLATE_COMMAND = /^npx assistant-ui@latest create -t ([a-z0-9-]+)$/;

/** Examples run as nested sandboxes a theme cannot reach. */
const PREVIEWABLE_SECTIONS = new Set<LibrarySectionSlug>([
  "components",
  "blocks",
  "packages",
  "skills",
]);

const BLOCK_GROUP_NAMES: Record<string, string> = {
  blocks: "Blocks",
  "block-pages": "Block pages",
};

/** Sections whose category names (Start, Interface) do not say what they hold on their own. */
const SECTION_NAMED_GROUPS = new Set<LibrarySectionSlug>(["skills"]);

/** Categories whose demos need a backend of their own, or are not themed components. */
const OVERVIEW_LEFT_OUT = new Set(["pages-and-backends", "utilities"]);

/** Where each project name sits in the CLI's PROJECT_METADATA, which is the order its picker shows. */
async function getCliOrder(): Promise<string[]> {
  const cli = await fs
    .readFile(
      path.join(
        /* turbopackIgnore: true */ process.cwd(),
        "..",
        "..",
        "packages",
        "cli",
        "src",
        "commands",
        "create.ts",
      ),
      "utf8",
    )
    .catch(() => "");
  return [...cli.matchAll(/\bname: "([^"]+)",\s*label:/g)].map(
    ([, name]) => name!,
  );
}

async function getTemplates(): Promise<CreateTemplate[]> {
  const order = await getCliOrder();
  const rank = (name: string) => {
    const index = order.indexOf(name);
    return index === -1 ? order.length : index;
  };
  return (await getLibraryItems("examples"))
    .flatMap((item): CreateTemplate[] => {
      const name = TEMPLATE_COMMAND.exec(item.command ?? "")?.[1];
      return name
        ? [{ name, title: item.title, description: item.description }]
        : [];
    })
    .sort((a, b) => rank(a.name) - rank(b.name));
}

async function getItemGroups(): Promise<CreateItemGroup[]> {
  const groups: CreateItemGroup[] = [];
  for (const { slug: section, name: sectionName } of LIBRARY_SECTIONS) {
    if (!PREVIEWABLE_SECTIONS.has(section)) continue;
    for (const category of await getLibraryCategories(section)) {
      const group =
        section === "blocks"
          ? (BLOCK_GROUP_NAMES[category.slug] ?? category.name)
          : SECTION_NAMED_GROUPS.has(section)
            ? `${sectionName} / ${category.name}`
            : category.name;
      const items = category.items.flatMap((item): CreateItem[] => {
        const first = item.examples[0];
        if (!first) return [];
        return [
          {
            id: `${section}/${item.slug}`,
            title: item.title,
            name: item.name,
            group,
            section,
            previewUrl: first.src ?? `/view/${first.name}`,
            command: item.command,
            href: `/library/${section}/${item.slug}`,
          },
        ];
      });
      if (items.length > 0) groups.push({ name: group, items });
    }
  }
  return groups;
}

export async function getCreateOptions(): Promise<{
  templates: CreateTemplate[];
  groups: CreateItemGroup[];
}> {
  "use cache";
  cacheLife("max");

  const [templates, groups] = await Promise.all([
    getTemplates(),
    getItemGroups(),
  ]);
  return { templates, groups };
}

export async function getOverviewGroups(): Promise<CreateOverviewGroup[]> {
  "use cache";
  cacheLife("max");

  const section = await getIndexSection("components");
  return section.categories
    .filter((category) => !OVERVIEW_LEFT_OUT.has(category.slug))
    .map((category) => ({
      name: category.name,
      items: category.items.flatMap((item) =>
        item.demo === null
          ? []
          : [
              {
                id: `components/${item.slug}`,
                title: item.title,
                demo: item.demo,
                wide: item.wide,
                previewUrl: `/view/${item.demo}`,
              },
            ],
      ),
    }))
    .filter((group) => group.items.length > 0);
}
