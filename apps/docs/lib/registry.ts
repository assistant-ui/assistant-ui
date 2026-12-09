import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { cacheLife } from "next/cache";
import { registry } from "../../registry/src/registry";
import {
  blockDemoKey,
  blockRegistryName,
  LIBRARY_BLOCKS,
} from "@/components/pages/library/blocks/blocks";
import {
  getWiredDemo,
  WIRED_DEMOS,
  WIRED_THREAD_FILE,
  wiredDemoKey,
} from "@/components/pages/library/demos/wired/wired";
import {
  CUSTOM_THEME_KEY,
  LIBRARY_THEMES,
  themeCss,
  themeDemoKey,
} from "@/components/pages/library/themes/themes";
import type { CardSpan } from "@/components/pages/library/demo-card-stage";
import { LIBRARY_ITEM_DEMOS } from "@/components/pages/library/library-demos";
import {
  ELEMENT_SECTIONS,
  elementRegistryName,
} from "@/components/pages/elements/registry";
import skillReferences from "./agent-skill-references.generated.json";
import { getSkill, getSkills } from "./agent-skills";
import type { NavGlyphKind } from "./constants";
import { SUB_PROJECT_REGISTRY } from "./docs-sites";
import { source } from "./source";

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
  /** The /elements section of the item's demo, which orders the Elements group. */
  theme: string | null;
  section: LibrarySectionSlug;
  /** What a reader runs to get the item, when a command can. */
  command: string | null;
  /** A page elsewhere on the site that says more about the item. */
  link?: { label: string; href: string };
  /** What the item connects to, in labelled groups: the items it is built with, the blocks it is used in. */
  related?: { label: string; items: { title: string; href: string }[] }[];
  /** The item's demos, the first being the one a page opens on. */
  examples: { name: string; label: string | null }[];
  /** The drawing a list row shows beside an item that has no demo. */
  glyph?: NavGlyphKind;
};

export type LibraryCategory = {
  name: string;
  slug: string;
  /** The heading a run of groups sits under, such as Elements over its kinds. */
  parent?: string;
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

/** The Library's tabs. Support files nobody previews sit under Utilities. */
export const LIBRARY_SECTIONS = [
  { slug: "components", name: "Components" },
  { slug: "blocks", name: "Blocks" },
  { slug: "themes", name: "Themes" },
  { slug: "examples", name: "Examples" },
  { slug: "packages", name: "Packages" },
  { slug: "utilities", name: "Utilities" },
  { slug: "skills", name: "Skills" },
] as const;

/** The tabs the header shows: a section with nothing in it yet stays out. */
export const LIBRARY_TABS = LIBRARY_SECTIONS.filter(
  (section) => section.slug !== "blocks" || LIBRARY_BLOCKS.length > 0,
);

export type LibrarySectionSlug = (typeof LIBRARY_SECTIONS)[number]["slug"];

export function getLibrarySection(slug: string) {
  return LIBRARY_SECTIONS.find((section) => section.slug === slug);
}

/** The sidebar groups of the registry app's items, in order. */
const REGISTRY_CATEGORIES = [
  { name: "Elements", slug: "elements" },
  { name: "UI", slug: "ui" },
  { name: "Kit", slug: "kit" },
  { name: "Primitives", slug: "primitives" },
  { name: "Icons", slug: "icons" },
  { name: "Hooks", slug: "hooks" },
  { name: "Helpers", slug: "helpers" },
] as const;

/** Published items the Library leaves out: atif-ui's Trace and Trace header, whose place the elements' Trace takes. */
const LEFT_OUT = new Set(["atif-ui-trace", "atif-ui-trace-header"]);

const publishedItems = registry.filter((item) => !LEFT_OUT.has(item.name));

const UTILITY_CATEGORIES: readonly string[] = ["hooks", "helpers"];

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
function itemDemos(name: string): LibraryItem["examples"] {
  const demos = LIBRARY_ITEM_DEMOS[name] ?? ELEMENT_ITEM_DEMOS.get(name) ?? [];
  return demos.map((demo) => ({
    name: demo.key,
    label: demos.length > 1 ? (demo.label ?? demo.key) : null,
  }));
}

/** The registry items an item installs with, by name. */
const dependenciesOf = (item: PublishedItem) =>
  (item.registryDependencies ?? []).map(
    (entry) => /([^/]+)\.json$/.exec(entry)?.[1] ?? entry,
  );

const isElement = (item: PublishedItem) =>
  item.type !== "registry:ui" &&
  (item.files ?? []).some((file) => file.path.includes("/assistant-ui/"));

/** The UI components the elements are built on: the registry's own and the shadcn/ui ones they install. */
const ELEMENT_UI = new Set(
  publishedItems
    .filter(isElement)
    .flatMap(dependenciesOf)
    .filter((name) => {
      const item = publishedItems.find((entry) => entry.name === name);
      return item ? item.type === "registry:ui" : !name.includes("/");
    }),
);

/** The shadcn/ui components among them, which the registry installs but does not publish. */
const SHADCN_UI = [...ELEMENT_UI]
  .filter((name) => !publishedItems.some((entry) => entry.name === name))
  .sort();

function categoryOf(item: PublishedItem): string {
  if (item.type === "registry:ui")
    return ELEMENT_UI.has(item.name) ? "ui" : "kit";
  if (item.type === "registry:hook") return "hooks";
  if (item.type === "registry:style") return "styles";
  if (item.type === "registry:lib") return "helpers";
  const files = item.files ?? [];
  if (files.every((file) => file.path.includes("/utils/"))) return "helpers";
  // An item with nothing to render is logic the components share, however its folder is named.
  if (
    files.length > 0 &&
    files.every(
      (file) =>
        file.path.includes("/assistant-ui/") && !file.path.endsWith(".tsx"),
    )
  )
    return "helpers";
  return files.some((file) => file.path.includes("/assistant-ui/"))
    ? "elements"
    : "pages-and-backends";
}

const titleOfName = (name: string) =>
  name.charAt(0).toUpperCase() + name.slice(1).replaceAll("-", " ");

/** The registry's style items sit with the themes: both are CSS a project adds to its stylesheet. */
const STYLES_CATEGORY = { name: "Styles", slug: "styles" } as const;

/** Registry items that install a whole page or API route: something to start from, so they sit with the examples. */
const PAGES_CATEGORY = {
  name: "Pages and backends",
  slug: "pages-and-backends",
} as const;

/** The kinds the elements are listed by, in order. */
const ELEMENT_KINDS = [
  "Messages",
  "Tools",
  "Knowledge",
  "Generative",
  "Agents",
  "Composer",
  "Thread",
  "Shared",
] as const;

type ElementKind = (typeof ELEMENT_KINDS)[number];

/** The kind each /elements section falls under. */
const KIND_OF_SECTION: Record<string, ElementKind> = {
  Reasoning: "Messages",
  Messages: "Messages",
  "Tool use": "Tools",
  Knowledge: "Knowledge",
  "Structured output": "Generative",
  Renderers: "Generative",
  Generative: "Generative",
  Agents: "Agents",
  Observability: "Agents",
  Composer: "Composer",
  Voice: "Composer",
  Thread: "Thread",
};

/** The kind of an element whose section says how it is fed rather than what it does, read from its name. */
const KIND_OF_NAME: readonly (readonly [RegExp, ElementKind])[] = [
  [/^atif-ui-/, "Agents"],
  [/thread|assistant-(modal|sidebar)|conversation-map/, "Thread"],
  [
    /voice|model-(selector|picker|selection)|composer|suggestions|context-(display|usage)/,
    "Composer",
  ],
  [/tool|mcp/, "Tools"],
  [/sources/, "Knowledge"],
  [/generative|markdown|mermaid|shiki|syntax/, "Generative"],
  [/reasoning|message|attachment|quote|image|file|directive/, "Messages"],
];

const elementKind = (item: LibraryItem): ElementKind =>
  (item.theme ? KIND_OF_SECTION[item.theme] : undefined) ??
  KIND_OF_NAME.find(([pattern]) => pattern.test(item.name))?.[1] ??
  "Shared";

const sectionOf = (category: string) =>
  category === STYLES_CATEGORY.slug
    ? "themes"
    : category === PAGES_CATEGORY.slug
      ? "examples"
      : UTILITY_CATEGORIES.includes(category)
        ? "utilities"
        : "components";

/** The Library pages of the registry items named, skipping names it has no page for. */
function publishedLinks(names: readonly string[]) {
  return names.flatMap((name) => {
    const item = publishedItems.find((entry) => entry.name === name);
    if (!item && SHADCN_UI.includes(name))
      return [
        { title: titleOfName(name), href: `/library/components/${name}` },
      ];
    return item
      ? [
          {
            title: item.title ?? item.name,
            href: `/library/${sectionOf(categoryOf(item))}/${item.name.replaceAll("/", "-")}`,
          },
        ]
      : [];
  });
}

/** The names of the registry items that install with each item. */
const DEPENDENTS = new Map<string, string[]>();
for (const item of publishedItems)
  for (const name of dependenciesOf(item))
    DEPENDENTS.set(name, [...(DEPENDENTS.get(name) ?? []), item.name]);

/** The brand icons the kit ships beside its components; the registry publishes none of them as an item of its own. */
const KIT_ICONS = [
  { file: "github", title: "GitHub Icon", mark: "The GitHub mark" },
  { file: "discord", title: "Discord Icon", mark: "The Discord mark" },
  { file: "grok", title: "Grok Icon", mark: "The Grok wordmark" },
] as const;

function iconItems(): LibraryItem[] {
  return KIT_ICONS.map((icon) => ({
    name: `${icon.file}-icon`,
    slug: `${icon.file}-icon`,
    title: icon.title,
    description: `${icon.mark}, drawn in the current text color.`,
    category: "icons",
    theme: null,
    section: "components",
    command: null,
    examples: itemDemos(`${icon.file}-icon`),
  }));
}

async function getIconFiles(
  item: LibraryItem,
): Promise<RegistryItemWithFiles | null> {
  const icon = KIT_ICONS.find((entry) => `${entry.file}-icon` === item.name);
  if (!icon) return null;
  return {
    name: item.name,
    title: item.title,
    files: [
      {
        target: `components/icons/${icon.file}.tsx`,
        content: await readRepoFile(
          "..",
          "..",
          "packages",
          "ui",
          "src",
          "components",
          "react",
          "icons",
          `${icon.file}.tsx`,
        ),
      },
    ],
  };
}

/** The shadcn/ui components the elements install, each with the elements that use it. */
function shadcnItems(): LibraryItem[] {
  return SHADCN_UI.map((name) => {
    const users = publishedLinks(DEPENDENTS.get(name) ?? []);
    return {
      name,
      slug: name,
      title: titleOfName(name),
      description: `The shadcn/ui ${titleOfName(name).toLowerCase()} the elements are built on.`,
      category: "ui",
      theme: null,
      section: "components",
      command: `npx shadcn@latest add ${name}`,
      ...(users.length > 0
        ? { related: [{ label: "Used in", items: users }] }
        : {}),
      examples: itemDemos(name),
    };
  });
}

function toLibraryItem(item: PublishedItem): LibraryItem {
  const alone = itemDemos(item.name);
  const demo = getWiredDemo(item.name);
  const wired = demo ? [{ name: wiredDemoKey(demo.slug), label: "Wired" }] : [];
  const examples =
    wired.length > 0
      ? [
          ...alone.map((demo) => ({
            ...demo,
            label: demo.label ?? "Element",
          })),
          ...wired,
        ]
      : alone;
  const category = categoryOf(item);
  const related = [
    { label: "Uses", items: publishedLinks(dependenciesOf(item)) },
    {
      label: "Used in",
      items: [
        ...LIBRARY_BLOCKS.filter((block) =>
          block.elements.includes(item.name),
        ).map((block) => ({
          title: block.title,
          href: `/library/blocks/${block.slug}`,
        })),
        ...publishedLinks(DEPENDENTS.get(item.name) ?? []),
      ],
    },
  ].filter((group) => group.items.length > 0);

  return {
    name: item.name,
    slug: item.name.replaceAll("/", "-"),
    title: item.title ?? item.name,
    description: item.description ?? "",
    category,
    theme: ELEMENT_DEMO_META.get(examples[0]?.name ?? "")?.section ?? null,
    section: sectionOf(category),
    command: `npx assistant-ui@latest add ${item.name}`,
    ...(related.length > 0 ? { related } : {}),
    examples,
  };
}

const BLOCKS_CATEGORY = { name: "Blocks", slug: "blocks" } as const;

function blockItems(): LibraryItem[] {
  return LIBRARY_BLOCKS.map((block) => ({
    name: blockRegistryName(block.slug),
    slug: block.slug,
    title: block.title,
    description: block.description,
    category: BLOCKS_CATEGORY.slug,
    theme: null,
    section: "blocks",
    command: `npx assistant-ui@latest add ${blockRegistryName(block.slug)}`,
    related: [{ label: "Uses", items: publishedLinks(block.elements) }],
    examples: [{ name: blockDemoKey(block.slug), label: null }],
  }));
}

const references: Record<string, { path: string; content: string }[]> =
  skillReferences.references;

const SKILL_CATEGORIES = [
  {
    name: "Start",
    slug: "skills-start",
    skills: ["assistant-ui", "setup", "update"],
  },
  {
    name: "Interface",
    slug: "skills-interface",
    skills: [
      "elements",
      "primitives",
      "thread-list",
      "markdown",
      "generative-ui",
    ],
  },
  {
    name: "Platforms",
    slug: "skills-platforms",
    skills: ["ink", "react-native"],
  },
  {
    name: "Runtime",
    slug: "skills-runtime",
    skills: ["runtime", "tools"],
  },
  {
    name: "Backend",
    slug: "skills-backend",
    skills: ["streaming", "cloud", "observability"],
  },
  {
    name: "Integrations",
    slug: "skills-integrations",
    skills: ["copilots", "react-mcp"],
  },
] as const;

/** A skill no category lists yet goes in the first. */
function skillCategory(name: string): string {
  return (
    SKILL_CATEGORIES.find((category) =>
      (category.skills as readonly string[]).includes(name),
    ) ?? SKILL_CATEGORIES[0]
  ).slug;
}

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

const SKILL_GLYPHS: Record<string, NavGlyphKind> = {
  "assistant-ui": "brand",
  cloud: "cloud",
  copilots: "frame",
  elements: "elements",
  "generative-ui": "showcase",
  ink: "ink",
  markdown: "blog",
  observability: "o11y",
  primitives: "design",
  "react-mcp": "examples",
  "react-native": "native",
  runtime: "status",
  setup: "packages",
  streaming: "shimmer",
  "thread-list": "changelog",
  tools: "oss",
  update: "traction",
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
    title: skill.name,
    description:
      SKILL_DESCRIPTIONS[skill.name] ?? firstSentence(skill.description),
    category: skillCategory(skill.name),
    theme: null,
    section: "skills",
    command: `npx skills add assistant-ui/skills --skill ${skill.name}`,
    examples: [],
    glyph: SKILL_GLYPHS[skill.name] ?? "react",
  }));
}

const THEMES_CATEGORY = { name: "Themes", slug: "themes" } as const;

function themeItems(): LibraryItem[] {
  return [
    ...LIBRARY_THEMES,
    {
      key: CUSTOM_THEME_KEY,
      name: "Your theme",
      description:
        "Your own theme: start from another, change its colours, shape, spacing and type, and every preview wears it.",
    },
  ].map((theme) => ({
    name: theme.key,
    slug: theme.key,
    title: theme.name,
    description: theme.description,
    category: THEMES_CATEGORY.slug,
    theme: null,
    section: "themes",
    command: null,
    examples: [{ name: themeDemoKey(theme.key), label: null }],
  }));
}

const WIRED_CATEGORY = "wired";

/** Each wired demo as an example of its own: the element at work in a thread, with a link back to it. */
function wiredItems(): LibraryItem[] {
  return WIRED_DEMOS.flatMap((demo) => {
    const element = publishedItems.find((item) => item.name === demo.element);
    if (!element) return [];
    const title = element.title ?? element.name;
    return [
      {
        name: demo.element,
        slug: `wired-${demo.slug}`,
        title,
        description: `${title} at work in a thread.`,
        category: WIRED_CATEGORY,
        theme: null,
        section: "examples" as const,
        command: null,
        related: [{ label: "Uses", items: publishedLinks([demo.element]) }],
        examples: [{ name: wiredDemoKey(demo.slug), label: null }],
      },
    ];
  });
}

const STARTER_CATEGORIES = [
  { name: "Templates", slug: "templates" },
  PAGES_CATEGORY,
  { name: "Examples", slug: "example-apps" },
  { name: "Wired", slug: WIRED_CATEGORY },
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
  // under what name; the docs app does not depend on the CLI package, so only
  // the text of that list is read.
  const cli = await fs.readFile(
    path.join(
      repoRoot(),
      "packages",
      "cli",
      "src",
      "commands",
      "create",
      "metadata.ts",
    ),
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

function starterItem(starter: Starter): LibraryItem {
  return {
    name: starter.name,
    slug: starter.name,
    title: starter.title,
    description: starter.description,
    category: starter.kind === "template" ? "templates" : "example-apps",
    theme: null,
    section: "examples",
    command: starter.command,
    examples: [],
  };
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

const PACKAGES_CATEGORY = { name: "Packages", slug: "packages" } as const;

const packages = Object.entries(SUB_PROJECT_REGISTRY).flatMap(
  ([slug, project]) =>
    "oss" in project ? [{ slug, project, npm: project.oss.npm }] : [],
);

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
    examples: [],
  }));
}

/**
 * A tab's items: the registry app's items and the primitives under Components
 * and Utilities, then the starters, packages or skills. Only Examples reads
 * the starters, so no other tab depends on the checkout's git history.
 */
export async function getLibraryItems(
  section: LibrarySectionSlug,
): Promise<LibraryItem[]> {
  if (section === "blocks") return blockItems();
  if (section === "themes")
    return [
      ...themeItems(),
      ...publishedItems
        .map(toLibraryItem)
        .filter((item) => item.section === "themes"),
    ];
  if (section === "examples")
    return [
      ...(await getStarters()).map(starterItem),
      ...getPageItems(),
      ...wiredItems(),
    ];
  if (section === "packages") return packageItems();
  if (section === "skills") return skillItems();
  const users = await getPrimitiveUsers();
  return [
    ...publishedItems.map(toLibraryItem).map((item) => {
      const primitives = primitiveItems()
        .filter((primitive) => users.get(primitive.title)?.includes(item.name))
        .map((primitive) => ({
          title: primitive.title,
          href: `/library/components/${primitive.slug}`,
        }));
      return primitives.length > 0
        ? {
            ...item,
            related: [
              ...(item.related ?? []),
              { label: "Primitives", items: primitives },
            ],
          }
        : item;
    }),
    ...shadcnItems(),
    ...iconItems(),
    ...primitiveItems().map((primitive) => {
      const usedIn = publishedLinks(users.get(primitive.title) ?? []);
      return usedIn.length > 0
        ? { ...primitive, related: [{ label: "Used in", items: usedIn }] }
        : primitive;
    }),
  ].filter((item) => item.section === section);
}

/** The registry items that install a page or a backend, which the Examples tab lists. */
export function getPageItems(): LibraryItem[] {
  return publishedItems
    .map(toLibraryItem)
    .filter((item) => item.category === PAGES_CATEGORY.slug);
}

/** The registry items whose source uses each primitive, by the primitive's name. */
async function getPrimitiveUsers(): Promise<Map<string, string[]>> {
  "use cache";
  cacheLife("max");

  const users = new Map<string, string[]>();
  await Promise.all(
    publishedItems.map(async (item) => {
      const sources = await Promise.all(
        (item.files ?? []).map((file) =>
          "sourcePath" in file && typeof file.sourcePath === "string"
            ? readRepoFile("..", "registry", file.sourcePath).catch(() => "")
            : "",
        ),
      );
      const names = new Set(
        sources.flatMap((source) =>
          [...source.matchAll(/\b([A-Z]\w*)Primitive\b/g)].map(
            (match) => match[1]!,
          ),
        ),
      );
      for (const name of names)
        users.set(name, [...(users.get(name) ?? []), item.name]);
    }),
  );
  return users;
}

export async function getLibraryItem(
  section: string,
  slug: string,
): Promise<LibraryItem | undefined> {
  const tab = getLibrarySection(section);
  if (!tab) return undefined;
  return (await getLibraryItems(tab.slug)).find((item) => item.slug === slug);
}

/**
 * When each repository file last changed, newest commit first. Empty in a
 * shallow clone, whose oldest commit would otherwise date every file it holds.
 */
async function getFileUpdatedTimes(): Promise<Map<string, string>> {
  "use cache";
  cacheLife("max");

  const git = (args: string[]) =>
    execFileAsync("git", args, {
      cwd: repoRoot(),
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    }).then(({ stdout }) => stdout.trim());
  const times = new Map<string, string>();
  try {
    if ((await git(["rev-parse", "--is-shallow-repository"])) !== "false")
      return times;
    const log = await git([
      "log",
      "--format=%x00%cI",
      "--name-only",
      "--",
      "packages/ui/src",
    ]);
    for (const commit of log.split("\0")) {
      const [time, ...files] = commit.trim().split("\n");
      if (!time) continue;
      for (const file of files)
        if (file && !times.has(file)) times.set(file, time);
    }
  } catch {
    // Without git history the pages show no date.
  }
  return times;
}

/** When a registry item's source files last changed, as an ISO time, or null when the history cannot say. */
export async function getLibraryItemUpdatedAt(
  name: string,
): Promise<string | null> {
  const item = publishedItems.find((entry) => entry.name === name);
  const times = await getFileUpdatedTimes();
  const updated = (item?.files ?? [])
    .flatMap((file) =>
      "sourcePath" in file && typeof file.sourcePath === "string"
        ? [
            times.get(
              path.posix.normalize(
                path.posix.join("apps/registry", file.sourcePath),
              ),
            ),
          ]
        : [],
    )
    .filter((time) => time !== undefined)
    .sort((a, b) => Date.parse(b) - Date.parse(a));
  return updated[0] ?? null;
}

export async function getLibraryCategories(
  section: LibrarySectionSlug,
): Promise<LibraryCategory[]> {
  const themes = ELEMENT_SECTIONS.map((entry) => entry.label);
  const themeOrder = (item: LibraryItem) => {
    const index = item.theme ? themes.indexOf(item.theme) : -1;
    return index === -1 ? themes.length : index;
  };
  const all = await getLibraryItems(section);
  const names = new Set(all.map((item) => item.name));
  const items = all
    .filter((item) => !names.has(RUNTIME_TWINS.get(item.name) ?? ""))
    .sort((a, b) => themeOrder(a) - themeOrder(b));
  return [
    ...REGISTRY_CATEGORIES,
    BLOCKS_CATEGORY,
    THEMES_CATEGORY,
    STYLES_CATEGORY,
    ...STARTER_CATEGORIES,
    PACKAGES_CATEGORY,
    ...SKILL_CATEGORIES,
  ]
    .flatMap((category): LibraryCategory[] => {
      const inCategory = items.filter(
        (item) => item.category === category.slug,
      );
      if (category.slug !== "elements")
        return [
          { name: category.name, slug: category.slug, items: inCategory },
        ];
      return ELEMENT_KINDS.map((kind) => ({
        name: kind,
        slug: `elements-${kind.toLowerCase()}`,
        parent: category.name,
        items: inCategory.filter((item) => elementKind(item) === kind),
      }));
    })
    .filter((category) => category.items.length > 0);
}

/** Each standalone build's registry item, with the runtime item of the same element. */
const RUNTIME_TWINS = new Map(
  ELEMENT_SECTIONS.flatMap((section) => section.elements).flatMap((element) =>
    element.standaloneItem &&
    element.standaloneItem !== elementRegistryName(element)
      ? [[element.standaloneItem, elementRegistryName(element)] as const]
      : [],
  ),
);

/**
 * The item a standalone build is listed under: the runtime item of the same
 * element, whose page installs either build. Undefined for any other item.
 */
export async function getMergedLibraryItem(
  item: LibraryItem,
): Promise<LibraryItem | undefined> {
  const twin = RUNTIME_TWINS.get(item.name);
  if (!twin) return undefined;
  return (await getLibraryItems(item.section)).find(
    (entry) => entry.name === twin,
  );
}

/** Every Library item that has demos. */
export async function getLibraryDemoItems(): Promise<LibraryItem[]> {
  return [
    ...(await getLibraryItems("components")),
    ...(await getLibraryItems("utilities")),
    ...(await getLibraryItems("blocks")),
    ...(await getLibraryItems("themes")),
    ...getPageItems(),
  ].filter((item) => item.examples.length > 0);
}

/** Demos whose Library card spans more columns than /elements gives them: each is bigger than a card. */
const LIBRARY_CARD_SPANS: Record<string, CardSpan> = {
  "voice-conversation": 3,
  "settings-panel": 3,
  "scroll-anchor": 3,
  "elements-surfaces": 2,
};

/** How many grid columns a demo's Library card spans; a wide /elements demo takes the row. */
export function cardSpan(name: string | undefined): CardSpan {
  if (!name) return 1;
  return (
    LIBRARY_CARD_SPANS[name] ?? (ELEMENT_DEMO_META.get(name)?.wide ? 3 : 1)
  );
}

/** Every preview a Library page frames. */
export async function getLibraryDemos(): Promise<LibraryDemo[]> {
  const items = await getLibraryDemoItems();
  const names = new Set(
    items.flatMap((item) => item.examples.map((example) => example.name)),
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
  if (item.section === "blocks") return getBlockFiles(item);
  if (item.category === THEMES_CATEGORY.slug) {
    const theme = LIBRARY_THEMES.find((entry) => entry.key === item.slug);
    // The reader's own theme lives in their browser, so its page has no file to show.
    return {
      name: item.slug,
      title: item.title,
      files: theme
        ? [{ target: "theme.css", content: themeCss(theme).trimEnd() }]
        : [],
    };
  }
  if (item.category === WIRED_CATEGORY)
    return {
      name: item.slug,
      title: item.title,
      files: await getWiredFiles(item.name),
    };
  if (item.category === PAGES_CATEGORY.slug) return getRegistryItem(item.name);
  if (item.section === "examples") return getStarterFiles(item.name);
  if (item.section === "packages") return getPackageFiles(item.name);
  if (item.category === "primitives") return getPrimitiveFiles(item);
  if (item.category === "icons") return getIconFiles(item);
  if (item.category === STYLES_CATEGORY.slug) return getStyleFiles(item.name);
  if (SHADCN_UI.includes(item.name)) return getKitUiFiles(item.name);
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

export type CssTree = { [key: string]: string | CssTree };

export const cssText = (tree: CssTree, depth = 0): string =>
  Object.entries(tree)
    .map(([key, value]) => {
      const pad = "  ".repeat(depth);
      if (typeof value === "string") return `${pad}${key}: ${value};`;
      // An at-rule with no body, such as an @import or @custom-variant, ends at its semicolon.
      if (Object.keys(value).length === 0) return `${pad}${key};`;
      return `${pad}${key} {\n${cssText(value, depth + 1)}\n${pad}}`;
    })
    .join("\n");

/** A registry style item as the CSS it adds to a project's stylesheet. */
function getStyleFiles(name: string): RegistryItemWithFiles | null {
  const item = publishedItems.find((entry) => entry.name === name);
  if (!item) return null;
  const { cssVars, css } = item as {
    cssVars?: { theme?: CssTree; light?: CssTree; dark?: CssTree };
    css?: CssTree;
  };
  const blocks = [
    cssVars?.theme && cssText({ "@theme inline": cssVars.theme }),
    cssVars?.light && cssText({ ":root": cssVars.light }),
    cssVars?.dark && cssText({ ".dark": cssVars.dark }),
    css && cssText(css),
  ].filter(Boolean);
  return {
    name,
    ...(item.title ? { title: item.title } : {}),
    files: [{ target: `${name}.css`, content: blocks.join("\n\n") }],
  };
}

/** A shadcn/ui component as the kit ships it. */
async function getKitUiFiles(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const flavors = (
    await Promise.all(
      (["base", "radix"] as const).map(async (flavor) => {
        try {
          return {
            flavor,
            content: await readRepoFile(
              "..",
              "..",
              "packages",
              "ui",
              "src",
              "components",
              "react",
              "ui",
              flavor,
              `${name}.tsx`,
            ),
          };
        } catch {
          return null;
        }
      }),
    )
  ).filter((entry) => entry !== null);
  if (flavors.length === 0) return null;
  return {
    name,
    files: flavors.map((entry) => ({
      target:
        flavors.length > 1
          ? `${entry.flavor === "base" ? "base-ui" : "radix"}/components/ui/${name}.tsx`
          : `components/ui/${name}.tsx`,
      content: entry.content,
    })),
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

/** The source of an element's wired demo and the thread it is built on, or nothing when it has none. */
export async function getWiredFiles(element: string): Promise<RegistryFile[]> {
  "use cache";
  cacheLife("max");

  const demo = getWiredDemo(element);
  if (!demo) return [];
  return Promise.all(
    [`${demo.slug}.tsx`, WIRED_THREAD_FILE].map(async (file) => ({
      target: `demos/wired/${file}`,
      content: await readRepoFile(
        "components",
        "pages",
        "library",
        "demos",
        "wired",
        file,
      ),
    })),
  );
}

/** The item's demo file from the Library's demos folder, named by its element's slug, and the list that names its demos; nothing when it has none there. */
export async function getDemoFiles(item: LibraryItem): Promise<RegistryFile[]> {
  "use cache";
  cacheLife("max");

  const slug =
    ELEMENT_SECTIONS.flatMap((section) => section.elements).find(
      (element) => elementRegistryName(element) === item.name,
    )?.slug ?? item.slug;
  const read = (file: string) =>
    readRepoFile("components", "pages", "library", "demos", "elements", file);
  try {
    return [
      {
        target: `demos/elements/${slug}.tsx`,
        content: await read(`${slug}.tsx`),
      },
      {
        target: "demos/elements/_registry.ts",
        content: await read("_registry.ts"),
      },
    ];
  } catch {
    return [];
  }
}

/** The source of an element's React Native twin, or null when the kit has none under that file name. */
export async function getNativeElementSource(
  file: string,
): Promise<string | null> {
  "use cache";
  cacheLife("max");

  try {
    return await readRepoFile(
      "..",
      "..",
      "packages",
      "ui",
      "src",
      "components",
      "react-native",
      "assistant-ui",
      "elements",
      path.basename(file),
    );
  } catch {
    return null;
  }
}

/** A block's source, read from the Library's blocks folder. */
async function getBlockFiles(
  item: LibraryItem,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const block = LIBRARY_BLOCKS.find((entry) => entry.slug === item.slug);
  if (!block) return null;
  return {
    name: block.slug,
    title: block.title,
    files: await Promise.all(
      block.files.map(async (file) => ({
        target: file,
        content: await readRepoFile(
          "components",
          "pages",
          "library",
          "blocks",
          file,
        ),
      })),
    ),
  };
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

/** A primitive's Library demo and the demo runtime it runs on, which is how it is used. */
async function getPrimitiveFiles(
  item: LibraryItem,
): Promise<RegistryItemWithFiles> {
  "use cache";
  cacheLife("max");

  const read = (file: string) =>
    readRepoFile("components", "pages", "library", "demos", "primitives", file);
  const demo = `${item.name.replace(/^primitive-/, "")}.tsx`;
  return {
    name: item.name,
    title: item.title,
    files:
      item.examples.length > 0
        ? [
            { target: demo, content: await read(demo) },
            {
              target: "demo-runtime.tsx",
              content: await read("demo-runtime.tsx"),
            },
          ]
        : [],
  };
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

/** An item of the registry app, with the source of each file it installs. */
export async function getRegistryItem(
  name: string,
): Promise<RegistryItemWithFiles | null> {
  "use cache";
  cacheLife("max");

  const item = publishedItems.find((entry) => entry.name === name);
  if (!item) return null;

  const files = await Promise.all(
    (item.files ?? []).map(async (file) => ({
      target: file.target ?? file.path,
      content: await readRepoFile(
        "..",
        "registry",
        file.sourcePath ?? file.path,
      ),
    })),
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
