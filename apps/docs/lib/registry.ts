import { cacheLife } from "next/cache";
import { promises as fs } from "node:fs";
import path from "node:path";
import { registry as publishedItems } from "../../registry/src/registry";
import {
  registryCategories,
  registryFallbackCategories,
} from "@/registry/categories";
import { Starters } from "@/registry/__starters__";
import { examples } from "@/registry/examples/_registry";
import type { RegistryItem } from "@/registry/schema";
import { skillDescriptions } from "@/registry/skills";
import skillReferences from "./agent-skill-references.generated.json";
import { getSkill, getSkills } from "./agent-skills";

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
  section: LibrarySectionSlug;
  /** What a reader runs to get the item, when a command can. */
  command: string | null;
  /** The item's demos, the first being the one a page opens on. */
  examples: { name: string; label: string | null }[];
};

export type LibraryCategory = {
  name: string;
  slug: string;
  items: LibraryItem[];
};

/** The Library's tabs. Support files nobody previews sit under Utilities. */
export const LIBRARY_SECTIONS = [
  { slug: "components", name: "Components" },
  { slug: "examples", name: "Examples" },
  { slug: "utilities", name: "Utilities" },
  { slug: "skills", name: "Skills" },
] as const;

export type LibrarySectionSlug = (typeof LIBRARY_SECTIONS)[number]["slug"];

const UTILITY_CATEGORIES: readonly string[] = ["styles", "hooks", "helpers"];

export function getLibrarySection(slug: string) {
  return LIBRARY_SECTIONS.find((section) => section.slug === slug);
}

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
  if (item.type === "registry:lib") return "helpers";
  if (item.type !== "registry:component") return "pages-and-backends";
  const files = item.files ?? [];
  return files.every((file) => file.path.includes("/utils/"))
    ? "helpers"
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

  const category = primary?.categories?.[0] ?? fallbackCategory(item);

  return {
    name: item.name,
    slug: item.name.replaceAll("/", "-"),
    title: item.title ?? item.name,
    description: item.description ?? "",
    category,
    section: UTILITY_CATEGORIES.includes(category) ? "utilities" : "components",
    command: `npx assistant-ui@latest add ${item.name}`,
    examples: demos.map((demo) => ({
      name: demo.name,
      label:
        demos.length > 1
          ? (variantLabels.get(demo.name) ?? demo.title ?? demo.name)
          : null,
    })),
  };
}

const references: Record<string, { path: string; content: string }[]> =
  skillReferences.references;

const SKILLS_CATEGORY = { name: "Skills", slug: "skills" } as const;

/** Used for a skill that has no hand-written line in `registry/skills.ts` yet. */
function firstSentence(text: string) {
  const end = text.search(/\.\s/);
  return end === -1 ? text : text.slice(0, end + 1);
}

function skillItems(): LibraryItem[] {
  return getSkills().map((skill) => ({
    name: skill.name,
    slug: skill.name,
    title: skill.name,
    description:
      skillDescriptions[skill.name] ?? firstSentence(skill.description),
    category: SKILLS_CATEGORY.slug,
    section: "skills",
    command: `npx skills add assistant-ui/skills --skill ${skill.name}`,
    examples: [],
  }));
}

const STARTER_CATEGORIES = [
  { name: "Templates", slug: "templates" },
  { name: "Examples", slug: "example-apps" },
] as const;

function starterItems(): LibraryItem[] {
  return Starters.map((starter) => ({
    name: starter.name,
    slug: starter.name,
    title: starter.title,
    description: starter.description,
    category: starter.kind === "template" ? "templates" : "example-apps",
    section: "examples",
    command: starter.command,
    examples: [],
  }));
}

/** Every registry app item in its order, then the starters and the skills. */
export function getLibraryItems(): LibraryItem[] {
  return [
    ...publishedItems.map(toLibraryItem),
    ...starterItems(),
    ...skillItems(),
  ];
}

export function getLibraryItem(
  section: string,
  slug: string,
): LibraryItem | undefined {
  return getLibraryItems().find(
    (item) => item.section === section && item.slug === slug,
  );
}

export function getLibraryCategories(
  section: LibrarySectionSlug,
): LibraryCategory[] {
  const items = getLibraryItems().filter((item) => item.section === section);
  return [
    ...registryCategories,
    ...registryFallbackCategories,
    ...STARTER_CATEGORIES,
    SKILLS_CATEGORY,
  ]
    .map((category) => ({
      name: category.name,
      slug: category.slug,
      items: items.filter((item) => item.category === category.slug),
    }))
    .filter((category) => category.items.length > 0);
}

/** The files a Library item's Code tab lists. */
export async function getLibraryItemFiles(
  item: LibraryItem,
): Promise<RegistryItemWithFiles | null> {
  if (item.section === "examples") return getStarterFiles(item.name);
  if (item.section !== "skills") return getRegistryItem(item.name);

  const skill = getSkill(item.name);
  if (!skill) return null;
  return {
    name: skill.name,
    files: [
      {
        target: `${skill.name}/SKILL.md`,
        content: skill.content.trimEnd(),
      },
      ...(references[skill.name] ?? []).map((file) => ({
        target: `${skill.name}/${file.path}`,
        content: file.content.trimEnd(),
      })),
    ],
  };
}

/** A template or example folder, read from the repository. */
async function getStarterFiles(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const starter = Starters.find((entry) => entry.name === name);
  if (!starter) return null;

  const ordered = [...starter.files].sort(
    (a, b) => Number(b === "README.md") - Number(a === "README.md"),
  );
  const files = await Promise.all(
    ordered.map(async (file) => ({
      target: file,
      // Routes that read these files list them in `outputFileTracingIncludes`.
      content: (
        await fs.readFile(
          path.join(
            /* turbopackIgnore: true */ process.cwd(),
            "..",
            "..",
            starter.directory,
            file,
          ),
          "utf8",
        )
      ).trimEnd(),
    })),
  );

  return { name: starter.name, title: starter.title, files };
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

function foldersFirst(nodes: FileTree[]): FileTree[] {
  return nodes
    .map((node) =>
      node.children ? { ...node, children: foldersFirst(node.children) } : node,
    )
    .sort((a, b) => Number(Boolean(b.children)) - Number(Boolean(a.children)));
}

export function createFileTreeForRegistryItemFiles(
  files: readonly { target: string }[],
  options: { foldersFirst?: boolean } = {},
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

  return options.foldersFirst ? foldersFirst(root) : root;
}
