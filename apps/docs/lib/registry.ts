import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { cacheLife } from "next/cache";
import { registry as publishedItems } from "../../registry/src/registry";
import type { BlockElementLink } from "@/components/pages/blocks/sections";
import {
  LIBRARY_ITEM_DEMOS,
  LIBRARY_RADIX_DEMOS,
  LIBRARY_PACKAGE_DEMOS,
  LIBRARY_SKILL_DEMOS,
} from "@/components/pages/library/library-demos";
import {
  ELEMENT_SECTIONS,
  elementRegistryName,
} from "@/components/pages/elements/registry";
import skillReferences from "./agent-skill-references.generated.json";
import { getSkill, getSkills } from "./agent-skills";
import { getAppOSExampleSrc } from "./appos-examples";
import {
  type ExamplePicture,
  examplePicture,
} from "@/registry/demos/examples/_registry";
import { registry as docsRegistry } from "@/registry/registry";
import { ui as uiItems, type UiItem } from "@/registry/ui/_registry";
import { SUB_PROJECT_REGISTRY } from "./docs-sites";
import {
  SKILL_GROUPS,
  SKILL_INFO,
} from "@/components/pages/library/skills/skill-info";
import { source } from "./source";

export type RegistryFile = {
  /** Where the file lands in a project that installs the item. */
  target: string;
  content: string;
  /** The file's Radix build, when it ships one apart from the Base UI one. */
  radix?: string;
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

export type { ExamplePicture };

export type LibraryItem = {
  /** The registry app's item name, which the install command takes. */
  name: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  /** The /elements section of the item's demo, which orders the Elements group. */
  theme: string | null;
  section: LibrarySectionSlug;
  /** What a reader runs to get the item, when a command can. */
  command: string | null;
  /** A page elsewhere on the site that says more about the item. */
  link?: { label: string; href: string };
  /** The item's demos, the first being the one a page opens on. */
  examples: {
    name: string;
    label: string | null;
    src?: string;
    /** The same demo built on Radix, which the preview's flavor switch shows. */
    radix?: string;
    /** The demo built on the proposed restyle in registry/ui, which the version switch shows. */
    proposed?: string;
    /** The proposed demo built on Radix. */
    proposedRadix?: string;
  }[];
  /** A still of the item, and its recording, shown in the preview when it has no demo. */
  picture?: ExamplePicture;
};

export type LibraryCategory = {
  name: string;
  slug: string;
  items: LibraryItem[];
};

/** A preview the Library frames, at /view/<name>. */
export type LibraryDemo = {
  name: string;
  /** The preview plays a scripted story once and can be replayed. */
  replay: boolean;
  /** The preview fills the frame instead of sitting in its center. */
  wide: boolean;
};

/** The Library's tabs. */
export const LIBRARY_SECTIONS = [
  { slug: "components", name: "Components" },
  { slug: "helpers", name: "Helpers" },
  { slug: "blocks", name: "Blocks" },
  { slug: "examples", name: "Examples" },
  { slug: "packages", name: "Packages" },
  { slug: "skills", name: "Skills" },
] as const;

export type LibrarySectionSlug = (typeof LIBRARY_SECTIONS)[number]["slug"];

export function getLibrarySection(slug: string) {
  return LIBRARY_SECTIONS.find((section) => section.slug === slug);
}

/** The sidebar groups of the registry app's items, in order. */
const REGISTRY_CATEGORIES = [
  { name: "Elements", slug: "elements" },
  { name: "UI", slug: "ui" },
  { name: "Primitives", slug: "primitives" },
] as const;

/** The Helpers tab's groups: the files the components import. */
const HELPER_CATEGORIES = [
  { name: "Utilities", slug: "utilities" },
  { name: "Hooks", slug: "hooks" },
  { name: "Lib", slug: "lib" },
] as const;

/** Installable page and API recipes, listed under Examples. */
const BACKENDS_CATEGORY = {
  name: "Backends",
  slug: "pages-and-backends",
} as const;

type PublishedItem = (typeof publishedItems)[number];

type ElementDemo = { key: string; label: string };

/** Each /elements demo by its key, with the section and stage it has there. */
const ELEMENT_DEMO_META = new Map<
  string,
  { section: string; replay: boolean; wide: boolean }
>();

/**
 * The /elements demos of each registry item an /elements entry installs. An
 * entry with a standalone build shows the same demos on that item's page, as
 * its /elements page does for both.
 */
const ELEMENT_ITEM_DEMOS = new Map<string, ElementDemo[]>();

for (const section of ELEMENT_SECTIONS) {
  for (const element of section.elements) {
    const demos = element.variants
      ? element.variants.map((variant) => ({
          key: `${element.slug}/${variant.key}`,
          label: variant.label,
        }))
      : [{ key: element.slug, label: element.title }];
    for (const demo of demos) {
      ELEMENT_DEMO_META.set(demo.key, {
        section: section.label,
        replay: element.replay !== false,
        wide: element.wide === true,
      });
    }
    for (const name of new Set([
      elementRegistryName(element),
      element.standaloneItem,
    ])) {
      if (name)
        ELEMENT_ITEM_DEMOS.set(name, [
          ...(ELEMENT_ITEM_DEMOS.get(name) ?? []),
          ...demos,
        ]);
    }
  }
}

/** A registry item's demos, labelled only when there is more than one. */
const radixDemo = (demo: { key: string; radix?: string }) =>
  demo.radix ?? LIBRARY_RADIX_DEMOS[demo.key];

function itemDemos(name: string): LibraryItem["examples"] {
  const demos =
    getUiItem(name)?.meta.demos ??
    LIBRARY_ITEM_DEMOS[name] ??
    ELEMENT_ITEM_DEMOS.get(name) ??
    [];
  return demos.map((demo) => ({
    name: demo.key,
    label: demos.length > 1 ? (demo.label ?? demo.key) : null,
    ...(radixDemo(demo) ? { radix: radixDemo(demo)! } : {}),
    ...("proposed" in demo && demo.proposed ? { proposed: demo.proposed } : {}),
    ...("proposedRadix" in demo && demo.proposedRadix
      ? { proposedRadix: demo.proposedRadix }
      : {}),
  }));
}

function categoryOf(item: PublishedItem): string {
  if (item.type === "registry:ui") return "ui";
  if (item.type === "registry:hook") return "hooks";
  if (item.type === "registry:lib") return "lib";
  if (item.type === "registry:style") return "utilities";
  const files = item.files ?? [];
  if (files.every((file) => file.path.includes("/utils/"))) return "utilities";
  return files.some((file) => file.path.includes("/assistant-ui/"))
    ? "elements"
    : "pages-and-backends";
}

function toLibraryItem(item: PublishedItem): LibraryItem {
  const examples = itemDemos(item.name);
  const category = categoryOf(item);

  return {
    name: item.name,
    slug: item.name.replaceAll("/", "-"),
    title: item.title ?? item.name,
    description: item.description ?? "",
    category,
    theme: ELEMENT_DEMO_META.get(examples[0]?.name ?? "")?.section ?? null,
    section:
      category === BACKENDS_CATEGORY.slug
        ? "examples"
        : HELPER_CATEGORIES.some((entry) => entry.slug === category)
          ? "helpers"
          : "components",
    command: `npx assistant-ui@latest add ${item.name}`,
    examples,
  };
}

const references: Record<string, { path: string; content: string }[]> =
  skillReferences.references;

const SKILLS_CATEGORY = { name: "Skills", slug: "skills" } as const;

/** One plain sentence per skill. A skill's own description is written for an agent to route on. */
const SKILL_DESCRIPTIONS: Record<string, string> = {
  "assistant-ui":
    "The overview of assistant-ui that points an agent to the right skill for the job.",
  cloud:
    "Adds Assistant Cloud to an app for saved threads, sign-in and telemetry.",
  copilots: "Lets the assistant read and act on what is on screen in your app.",
  elements:
    "Installs and customizes the styled components from the assistant-ui registry.",
  "generative-ui":
    "Lets the model build interfaces at runtime from a set of components.",
  ink: "Builds chat interfaces for the terminal with React Ink.",
  markdown:
    "Renders assistant messages as Markdown, with code, math and diagrams.",
  observability:
    "Traces backend routes with Langfuse, LangSmith or Helicone and shows the traces in the UI.",
  primitives:
    "Builds a custom chat interface from the unstyled assistant-ui primitives.",
  "react-mcp":
    "Lets users connect their own MCP servers to the assistant in the browser.",
  "react-native": "Builds chat interfaces for Expo and React Native apps.",
  runtime:
    "Explains the runtime, the state and actions behind every chat surface.",
  setup: "Installs assistant-ui with the CLI and connects it to your backend.",
  streaming:
    "Covers the streaming protocols and backend helpers in assistant-stream.",
  "thread-list":
    "Builds and customizes the list of conversations and its sidebar.",
  tools: "Defines tools the model can call and shows their calls in the chat.",
  update:
    "Upgrades an existing app to the current assistant-ui and AI SDK versions.",
};

/** Used for a skill that has no line in `SKILL_DESCRIPTIONS` yet. */
function firstSentence(text: string) {
  const end = text.search(/\.\s/);
  return end === -1 ? text : text.slice(0, end + 1);
}

function skillItems(): LibraryItem[] {
  return getSkills().map((skill) => ({
    name: skill.name,
    slug: skill.name,
    title: SKILL_INFO[skill.name]?.title ?? skill.name,
    description:
      SKILL_DESCRIPTIONS[skill.name] ?? firstSentence(skill.description),
    category: SKILL_INFO[skill.name]?.group ?? SKILLS_CATEGORY.slug,
    theme: null,
    section: "skills",
    command: `npx skills add assistant-ui/skills --skill ${skill.name}`,
    examples: (LIBRARY_SKILL_DEMOS[skill.name] ?? []).map((demo) => ({
      name: demo.key,
      label: null,
    })),
  }));
}

const STARTER_CATEGORIES = [
  { name: "Templates", slug: "templates" },
  { name: "Examples", slug: "example-apps" },
] as const;

type Starter = {
  name: string;
  kind: "template" | "example";
  title: string;
  description: string;
  /** The folder, from the repository root. */
  directory: string;
  /** Null when `assistant-ui create` does not offer the folder. */
  command: string | null;
  files: string[];
};

const STARTER_FILE =
  /(?:\.(?:[cm]?[jt]sx?|json|css|mdx?|vue|svelte|py|html|toml|ya?ml)|\.env\.example|\.gitignore)$/;
const MAX_STARTER_FILE_BYTES = 200_000;

const execFileAsync = promisify(execFile);

// Not in `outputFileTracingIncludes`: a glob over these folders also matches
// each one's node_modules, whose links the tracer follows into every installed
// package. The pages are prerendered from the checkout instead.
const repoRoot = () =>
  path.join(/* turbopackIgnore: true */ process.cwd(), "..", "..");

/** The templates and example apps, read from the repository's tracked files. */
async function getStarters(): Promise<Starter[]> {
  "use cache";
  cacheLife("max");

  // The CLI's own list says which folders `assistant-ui create` offers, and
  // under what name; its module pulls in the whole CLI, so only the text is read.
  const cli = await fs.readFile(
    path.join(repoRoot(), "packages", "cli", "src", "commands", "create.ts"),
    "utf8",
  );
  const offered = new Map(
    [
      ...cli.matchAll(
        /name: "([^"]+)",\s*label: "([^"]+)",(?:\s*description:\s*"([^"]*)",)?\s*category: "(template|example)",\s*path: "([^"]+)"/g,
      ),
    ].map(([, name, label, description, , directory]) => [
      directory!,
      { name: name!, label: label!, description: description ?? "" },
    ]),
  );
  if (offered.size === 0)
    throw new Error("Found no projects in the CLI's PROJECT_METADATA");

  const { stdout } = await execFileAsync(
    "git",
    ["ls-files", "-z", "--", "templates", "examples"],
    { cwd: repoRoot(), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const starterFiles = new Map<string, string[]>();
  for (const file of stdout.split("\0")) {
    const [root, folder, ...rest] = file.split("/");
    const relative = rest.join("/");
    if (
      !root ||
      !folder ||
      !STARTER_FILE.test(relative) ||
      /(^|\/)package-lock\.json$/.test(relative)
    )
      continue;
    const { size } = await fs.stat(path.join(repoRoot(), file));
    if (size > MAX_STARTER_FILE_BYTES) continue;
    const directory = `${root}/${folder}`;
    starterFiles.set(directory, [
      ...(starterFiles.get(directory) ?? []),
      relative,
    ]);
  }

  return [...starterFiles]
    .filter(([, files]) => files.includes("package.json"))
    .map(([directory, files]): Starter => {
      const [root, folder] = directory.split("/") as [string, string];
      const kind = root === "templates" ? "template" : "example";
      const cliEntry = offered.get(directory);
      return {
        name: folder,
        kind,
        title: cliEntry?.label ?? folder,
        description: cliEntry?.description ?? "",
        directory,
        command: cliEntry
          ? `npx assistant-ui@latest create ${kind === "template" ? "-t" : "-e"} ${cliEntry.name}`
          : null,
        files: files.sort(),
      };
    })
    .sort(
      (a, b) =>
        Number(b.kind === "template") - Number(a.kind === "template") ||
        Number(b.command !== null) - Number(a.command !== null) ||
        a.name.localeCompare(b.name),
    );
}

/** Where the Library runs an example that is packed for appOS, at /view/examples/<name>. */
const liveExamplePath = (name: string) =>
  getAppOSExampleSrc(name) ? `/view/examples/${name}` : null;

/** The examples the Library runs live: those packed for appOS. */
export async function getLiveExampleNames(): Promise<string[]> {
  return (await getStarters())
    .map((starter) => starter.name)
    .filter((name) => liveExamplePath(name) !== null);
}

function starterItem(starter: Starter): LibraryItem {
  const picture = examplePicture(starter.name);
  const live = liveExamplePath(starter.name);
  return {
    name: starter.name,
    slug: starter.name,
    title: starter.title,
    description: starter.description,
    category: starter.kind === "template" ? "templates" : "example-apps",
    theme: null,
    section: "examples",
    command: starter.command,
    examples: live ? [{ name: starter.name, label: null, src: live }] : [],
    ...(picture ? { picture } : {}),
  };
}

const BLOCKS_CATEGORY = { name: "Apps", slug: "blocks" } as const;
const PAGE_BLOCKS_CATEGORY = { name: "Pages", slug: "block-pages" } as const;

/** The blocks built in the Library's own demos folder. */
const docsBlocks = docsRegistry.items.filter(
  (item) => item.type === "registry:block",
);

const getDocsBlock = (name: string) =>
  docsBlocks.find((block) => block.name === name);

const DOCS_REGISTRY_SOURCE =
  "https://github.com/assistant-ui/assistant-ui/tree/main/apps/docs/registry";

function blockItems(): LibraryItem[] {
  return docsBlocks.map((block) => ({
    name: block.name,
    slug: block.name,
    title: block.title ?? block.name,
    description: block.description ?? "",
    // A page block (`meta.kind: "page"`) is one page of an app, which the full chat block also uses.
    category:
      block.meta?.["kind"] === "page"
        ? PAGE_BLOCKS_CATEGORY.slug
        : BLOCKS_CATEGORY.slug,
    theme: null,
    section: "blocks",
    command: null,
    link: {
      label: "Source",
      href: `${DOCS_REGISTRY_SOURCE}/blocks/${block.name}`,
    },
    // A block runs on a page of its own: the one its meta names, or app/(blocks)/blocks/demos/<name>.
    examples: [
      {
        name: block.name,
        label: null,
        src:
          typeof block.meta?.["preview"] === "string"
            ? block.meta["preview"]
            : `/blocks/demos/${block.name}`,
      },
    ],
  }));
}

/** The primitives' docs pages, which the Library lists with their samples. */
function primitivePages() {
  return source
    .getPages()
    .filter((page) => page.slugs[0] === "primitives" && page.slugs.length === 2)
    .sort((a, b) => a.slugs[1]!.localeCompare(b.slugs[1]!));
}

function primitiveItems(): LibraryItem[] {
  return primitivePages().map((page) => {
    const name = `primitive-${page.slugs[1]}`;
    return {
      name,
      slug: name,
      title: page.data.title,
      description: page.data.description ?? "",
      category: "primitives",
      theme: null,
      section: "components",
      command: "npm install @assistant-ui/react",
      link: { label: "Docs", href: page.url },
      examples: itemDemos(name),
    };
  });
}

const getUiItem = (name: string): UiItem | undefined =>
  uiItems.find((item) => item.name === name);

/** The UI components the registry app does not publish, from `registry/ui`. */
function uiOnlyItems(): LibraryItem[] {
  const published = new Set(publishedItems.map((item) => item.name));
  return uiItems
    .filter((item) => !published.has(item.name))
    .map((item) => ({
      name: item.name,
      slug: item.name,
      title: item.title,
      description: item.description,
      category: "ui",
      theme: null,
      section: "components",
      command: null,
      link: { label: "Design", href: `/design/components/${item.name}` },
      examples: itemDemos(item.name),
    }));
}

const PACKAGES_CATEGORY = { name: "Packages", slug: "packages" } as const;

const packages = Object.entries(SUB_PROJECT_REGISTRY).flatMap(
  ([slug, project]) =>
    "oss" in project ? [{ slug, project, npm: project.oss.npm }] : [],
);

/** A package's demos, labelled as tabs when it has more than one; a framed one runs on its own /view page. */
function packageDemos(slug: string): LibraryItem["examples"] {
  const demos = LIBRARY_PACKAGE_DEMOS[slug] ?? [];
  return demos.map((demo) => ({
    name: demo.key,
    label: demos.length > 1 ? (demo.label ?? demo.key) : null,
    ...(demo.framed ? { src: `/view/${demo.key}` } : {}),
  }));
}

function packageItems(): LibraryItem[] {
  return packages.map(({ slug, project, npm }) => ({
    name: slug,
    slug,
    title: project.title,
    description: project.description,
    category: PACKAGES_CATEGORY.slug,
    theme: null,
    section: "packages",
    command: `npm install ${npm}`,
    link: { label: "Live page", href: `/${slug}` },
    examples: packageDemos(slug),
  }));
}

/**
 * A tab's items: the registry app's items and the primitives under Components,
 * then the starters, packages or skills. Only Examples reads the starters, so
 * no other tab depends on the checkout's git history.
 */
export async function getLibraryItems(
  section: LibrarySectionSlug,
): Promise<LibraryItem[]> {
  if (section === "blocks") return blockItems();
  if (section === "examples") {
    return [
      ...(await getStarters()).map(starterItem),
      ...publishedItems
        .map(toLibraryItem)
        .filter((item) => item.section === "examples"),
    ];
  }
  if (section === "packages") return packageItems();
  if (section === "skills") return skillItems();
  return [
    ...publishedItems.map(toLibraryItem),
    ...uiOnlyItems(),
    ...primitiveItems(),
  ].filter((item) => item.section === section);
}

export async function getLibraryItem(
  section: string,
  slug: string,
): Promise<LibraryItem | undefined> {
  const tab = getLibrarySection(section);
  if (!tab) return undefined;
  return (await getLibraryItems(tab.slug)).find((item) => item.slug === slug);
}

export async function getLibraryCategories(
  section: LibrarySectionSlug,
): Promise<LibraryCategory[]> {
  const themes = ELEMENT_SECTIONS.map((entry) => entry.label);
  const themeOrder = (item: LibraryItem) => {
    const index = item.theme ? themes.indexOf(item.theme) : -1;
    return index === -1 ? themes.length : index;
  };
  const uiOrder = (item: LibraryItem) => {
    const index = uiItems.findIndex((entry) => entry.name === item.name);
    return index === -1 ? uiItems.length : index;
  };
  const items = (await getLibraryItems(section)).sort(
    (a, b) => themeOrder(a) - themeOrder(b) || uiOrder(a) - uiOrder(b),
  );
  return [
    ...REGISTRY_CATEGORIES,
    ...HELPER_CATEGORIES,
    BLOCKS_CATEGORY,
    PAGE_BLOCKS_CATEGORY,
    ...STARTER_CATEGORIES,
    BACKENDS_CATEGORY,
    PACKAGES_CATEGORY,
    ...SKILL_GROUPS.map((group) => ({ name: group.title, slug: group.id })),
    SKILLS_CATEGORY,
  ]
    .map((category) => ({
      name: category.name,
      slug: category.slug,
      items: items.filter((item) => item.category === category.slug),
    }))
    .filter((category) => category.items.length > 0);
}

/** Every preview a Library page frames. */
export async function getLibraryDemos(): Promise<LibraryDemo[]> {
  const items = [
    ...(await getLibraryItems("components")),
    ...(await getLibraryItems("helpers")),
    ...(await getLibraryItems("examples")),
    ...(await getLibraryItems("packages")),
    ...(await getLibraryItems("skills")),
  ];
  const names = new Set(
    items.flatMap((item) =>
      item.examples.flatMap((example) =>
        [
          example.name,
          example.radix,
          example.proposed,
          example.proposedRadix,
        ].filter((name) => name !== undefined),
      ),
    ),
  );
  return [...names].map((name) => {
    const meta = ELEMENT_DEMO_META.get(name);
    return {
      name,
      replay: meta?.replay ?? false,
      wide: meta?.wide ?? false,
    };
  });
}

export type SetupProvider = {
  name: string;
  install: string;
  route: string;
  env: string;
};

/** The manual setup steps, read from the installation guide. */
export async function getSetupSteps(): Promise<{
  providers: SetupProvider[];
  page: string;
}> {
  "use cache";
  cacheLife("max");

  const guide = await readRepoFile(
    "content",
    "docs",
    "(getting-started)",
    "manual-installation.mdx",
  );
  const providerNames = JSON.parse(
    /<Tabs groupId="provider" items=\{(\[[^\]]+\])\}>/.exec(guide)?.[1] ?? "[]",
  ) as string[];
  const providerPackages = [
    ...guide.matchAll(/<InstallCommand npm=\{(\[[^\]]+\])\} \/>/g),
  ].map((match) => JSON.parse(match[1]!) as string[]);
  const fenced = (title: string | null, tab: string) =>
    new RegExp(
      "```\\w+" +
        (title ? ` title="${title}"` : "") +
        ` tab="${tab}"\\n([\\s\\S]*?)\\n\`\`\``,
    ).exec(guide)?.[1];
  const providers = providerNames.map((name, index) => {
    const packages = providerPackages[index];
    const route = fenced("/app/api/chat/route.ts", name);
    const env = fenced("/.env.local", name) ?? fenced(null, name);
    if (!packages || !route || env === undefined)
      throw new Error(`The installation guide has no full setup for ${name}`);
    return { name, install: `npm install ${packages.join(" ")}`, route, env };
  });
  const page = fenced("/app/page.tsx", "Thread");
  if (providers.length === 0 || !page)
    throw new Error(
      "Could not read the setup steps from the installation guide",
    );
  return { providers, page };
}

/** The files a Library item's Code tab lists. */
export async function getLibraryItemFiles(
  item: LibraryItem,
): Promise<RegistryItemWithFiles | null> {
  if (item.section === "blocks") return getBlockFiles(item.name);
  if (item.section === "examples") return getStarterFiles(item.name);
  if (item.section === "packages") return getPackageFiles(item.name);
  if (item.category === "primitives") return getPrimitiveFiles(item);
  if (item.category === "ui" && item.command === null) return getUiFiles(item);
  if (item.section !== "skills") {
    const registry = await getRegistryItem(item.name);
    if (!registry) return null;
    const demo = await getLibraryDemoFile(item);
    const files = registry.files.some((file) => file.radix !== undefined)
      ? (["base", "radix"] as const).flatMap((flavor) =>
          registry.files.map(({ target, content, radix }) => ({
            target: `${flavor}/${target}`,
            content: flavor === "radix" ? (radix ?? content) : content,
          })),
        )
      : registry.files.map(({ target, content }) => ({ target, content }));
    const proposed =
      item.category === "ui" ? await readProposedFiles(item) : [];
    const shipped =
      proposed.length > 0
        ? [
            ...files.map((file) => ({
              ...file,
              target: `published/${file.target}`,
            })),
            ...proposed,
          ]
        : files;
    return { ...registry, files: demo ? [demo, ...shipped] : shipped };
  }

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

async function readRepoFile(...segments: string[]) {
  // Routes that read these files list them in `outputFileTracingIncludes`.
  const content = await fs.readFile(
    path.join(/* turbopackIgnore: true */ process.cwd(), ...segments),
    "utf8",
  );
  return content.trimEnd();
}

/** A package's README, read from its folder. */
async function getPackageFiles(
  slug: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const entry = packages.find((item) => item.slug === slug);
  if (!entry) return null;
  return {
    name: slug,
    title: entry.project.title,
    files: [
      {
        target: "README.md",
        content: await readRepoFile(
          "..",
          "..",
          entry.project.path,
          "README.md",
        ),
      },
    ],
  };
}

/** A UI component's source in each flavor it ships in. */
/** A UI kit file read from each flavor folder under `segments`, its target under `prefix`. */
async function readKitFlavors(kit: string, prefix: string, segments: string[]) {
  const files = await Promise.all(
    ["base", "radix"].map(async (flavor) => {
      const content = await tryReadRepoFile(...segments, flavor, `${kit}.tsx`);
      return content === null
        ? null
        : { target: `${prefix}${flavor}/components/ui/${kit}.tsx`, content };
    }),
  );
  return files.filter((file) => file !== null);
}

const PUBLISHED_KIT = [
  "..",
  "..",
  "packages",
  "ui",
  "src",
  "components",
  "react",
  "ui",
];

/** A UI component's proposed restyle in registry/ui, in each flavor it has one. */
async function readProposedFiles(item: LibraryItem): Promise<RegistryFile[]> {
  "use cache";
  cacheLife("max");

  const kit = getUiItem(item.name)?.meta.kit;
  return kit ? readKitFlavors(kit, "proposed/", ["registry", "ui"]) : [];
}

/** A UI component's source in each flavor it ships in, and its proposed restyle beside it. */
async function getUiFiles(item: LibraryItem): Promise<RegistryItemWithFiles> {
  "use cache";
  cacheLife("max");

  const kit = getUiItem(item.name)?.meta.kit ?? null;
  if (kit === null) return { name: item.name, title: item.title, files: [] };
  const proposed = await readProposedFiles(item);
  // Published files sit under their own folder only when a proposed restyle sits beside them.
  const published = await readKitFlavors(
    kit,
    proposed.length > 0 ? "published/" : "",
    PUBLISHED_KIT,
  );
  return {
    name: item.name,
    title: item.title,
    files: [...published, ...proposed],
  };
}

/** A primitive's demo file, which shows how it is used. */
async function getPrimitiveFiles(
  item: LibraryItem,
): Promise<RegistryItemWithFiles> {
  "use cache";
  cacheLife("max");

  const demo = `${item.name.replace(/^primitive-/, "")}.tsx`;
  return {
    name: item.name,
    title: item.title,
    files:
      item.examples.length > 0
        ? [
            {
              target: demo,
              content: await readRepoFile(
                "registry",
                "demos",
                "primitives",
                demo,
              ),
            },
          ]
        : [],
  };
}

/** Where a registry file lands in a project, as the shadcn CLI places it. */
function fileTarget(file: {
  path: string;
  type: string;
  target?: string | undefined;
}) {
  if (file.target) return file.target;
  const name = path.basename(file.path);
  if (file.type === "registry:component") return `components/${name}`;
  if (file.type === "registry:lib") return `lib/${name}`;
  if (file.type === "registry:hook") return `hooks/${name}`;
  return name;
}

/** A block's files from the docs registry, its page first. */
async function getBlockFiles(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const block = getDocsBlock(name);
  if (!block) return null;
  const files = [...(block.files ?? [])].sort(
    (a, b) =>
      Number(fileTarget(b).endsWith("/page.tsx")) -
      Number(fileTarget(a).endsWith("/page.tsx")),
  );
  return {
    name: block.name,
    title: block.title ?? block.name,
    files: await Promise.all(
      files.map(async (file) => ({
        target: fileTarget(file),
        content: await readRepoFile("registry", ...file.path.split("/")),
      })),
    ),
  };
}

const ASSISTANT_UI_REGISTRY_URL =
  /^https:\/\/r\.assistant-ui\.com\/(.+)\.json$/;

/** The assistant-ui items a block depends on, each linked to its page in the Library. */
export function getBlockElements(name: string): BlockElementLink[] {
  const block = getDocsBlock(name);
  if (!block) return [];
  return (block.registryDependencies ?? [])
    .flatMap((dependency) => {
      const itemName = ASSISTANT_UI_REGISTRY_URL.exec(dependency)?.[1];
      if (!itemName) return [];
      const item = publishedItems.find((entry) => entry.name === itemName);
      if (!item)
        throw new Error(
          `Block "${name}" depends on "${itemName}", which is not a published registry item`,
        );
      return [toElementLink(item)];
    })
    .sort(byGroup);
}

/** The Elements' own sections, then the Library's categories for everything else. */
const GROUP_ORDER: readonly string[] = [
  ...ELEMENT_SECTIONS.map((entry) => entry.label),
  ...REGISTRY_CATEGORIES.map((entry) => entry.name),
];

const byGroup = (a: BlockElementLink, b: BlockElementLink) =>
  GROUP_ORDER.indexOf(a.section) - GROUP_ORDER.indexOf(b.section) ||
  a.title.localeCompare(b.title);

function toElementLink(item: PublishedItem): BlockElementLink {
  const library = toLibraryItem(item);
  return {
    slug: library.slug,
    title: library.title,
    description: library.description,
    section:
      library.theme ??
      REGISTRY_CATEGORIES.find((entry) => entry.slug === library.category)
        ?.name ??
      library.category,
    kind: "element",
    names: [item.name],
    href: `/library/${library.section}/${library.slug}`,
  };
}

/** The Library's Elements a block does not use, directly or through another Element, by section. */
export function getUnusedBlockElements(name: string): BlockElementLink[] {
  const used = new Set<string>();
  const visit = (itemName: string) => {
    if (used.has(itemName)) return;
    used.add(itemName);
    const item = publishedItems.find((entry) => entry.name === itemName);
    for (const dependency of item?.registryDependencies ?? []) {
      const dependencyName = ASSISTANT_UI_REGISTRY_URL.exec(dependency)?.[1];
      if (dependencyName) visit(dependencyName);
    }
  };
  for (const link of getBlockElements(name)) link.names.forEach(visit);
  return publishedItems
    .filter((item) => categoryOf(item) === "elements" && !used.has(item.name))
    .map(toElementLink)
    .sort(byGroup);
}

/** A template or example folder, read from the repository. */
async function getStarterFiles(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const starter = (await getStarters()).find((entry) => entry.name === name);
  if (!starter) return null;

  const ordered = [...starter.files].sort(
    (a, b) => Number(b === "README.md") - Number(a === "README.md"),
  );
  const files = await Promise.all(
    ordered.map(async (file) => ({
      target: file,
      content: (
        await fs.readFile(
          path.join(repoRoot(), starter.directory, file),
          "utf8",
        )
      ).trimEnd(),
    })),
  );

  return { name: starter.name, title: starter.title, files };
}

/**
 * The registry item name a dependency installs, when that dependency is in
 * this repository's registry. Bare shadcn names that are not published here
 * are skipped: their source is not part of the item's install tree.
 */
function assistantUiRegistryDepName(dep: string): string | null {
  if (dep.startsWith("https://r.assistant-ui.com/")) {
    return dep
      .replace("https://r.assistant-ui.com/", "")
      .replace(/^(?:base|native)\//, "")
      .replace(/\.json$/, "");
  }
  return publishedItems.some((entry) => entry.name === dep) ? dep : null;
}

/** The preview source for a Library item, when the docs ship one. */
async function getLibraryDemoFile(
  item: LibraryItem,
): Promise<RegistryFile | null> {
  "use cache";
  cacheLife("max");

  const candidates: { target: string; segments: string[] }[] = [];
  const demoKey = item.examples[0]?.name.split("/")[0];
  if (demoKey) {
    candidates.push({
      target: `demo/${demoKey}.tsx`,
      segments: ["components", "demo", "elements", `${demoKey}.tsx`],
    });
  }
  const example = docsRegistry.items.find(
    (entry) =>
      entry.type === "registry:example" &&
      entry.registryDependencies?.includes(item.name),
  );
  const exampleFile = example?.files?.[0];
  if (exampleFile) {
    candidates.push({
      target: `demo/${path.basename(exampleFile.path)}`,
      segments: ["registry", ...exampleFile.path.split("/")],
    });
  }
  if (item.category === "ui") {
    candidates.push({
      target: `demo/${item.name}.tsx`,
      segments: ["components", "pages", "docs", "samples", `${item.name}.tsx`],
    });
  }

  for (const candidate of candidates) {
    const content = await tryReadRepoFile(...candidate.segments);
    if (content !== null) return { target: candidate.target, content };
  }
  return null;
}

async function tryReadRepoFile(...segments: string[]) {
  try {
    return await readRepoFile(...segments);
  } catch {
    return null;
  }
}

/**
 * An item of the registry app, with the source of each file it installs and
 * each assistant-ui registry dependency that install pulls in.
 */
export async function getRegistryItem(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const root = publishedItems.find((entry) => entry.name === name);
  if (!root) return null;

  const visited = new Set<string>();
  const seenTargets = new Set<string>();
  const files: RegistryFile[] = [];

  async function addItem(itemName: string) {
    if (visited.has(itemName)) return;
    visited.add(itemName);
    const item = publishedItems.find((entry) => entry.name === itemName);
    if (!item) return;

    for (const file of item.files ?? []) {
      const target = file.target ?? file.path;
      if (seenTargets.has(target)) continue;
      seenTargets.add(target);
      const source = file.sourcePath ?? file.path;
      const radix = source.endsWith(".tsx")
        ? await tryReadRepoFile(
            "..",
            "registry",
            source.replace(/\.tsx$/, ".radix.tsx"),
          )
        : null;
      files.push({
        target,
        content: await readRepoFile("..", "registry", source),
        ...(radix === null
          ? {}
          : {
              radix: radix.replaceAll(
                "@/components/ui/radix/",
                "@/components/ui/",
              ),
            }),
      });
    }

    for (const dep of item.registryDependencies ?? []) {
      const depName = assistantUiRegistryDepName(dep);
      if (depName) await addItem(depName);
    }
  }

  await addItem(name);

  return {
    name: root.name,
    ...(root.title ? { title: root.title } : {}),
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
