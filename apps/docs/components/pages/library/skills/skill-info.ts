import type { IndexCategory } from "@/components/pages/library/section/types";

export type SkillGroupId = "start" | "interface" | "runtime" | "platforms";

export const SKILL_GROUPS: readonly { id: SkillGroupId; title: string }[] = [
  { id: "start", title: "Start" },
  { id: "interface", title: "Interface" },
  { id: "runtime", title: "Runtime and backend" },
  { id: "platforms", title: "Platforms" },
];

export type SkillInfo = {
  title: string;
  /** One line for a card. */
  summary: string;
  group: SkillGroupId;
};

/** What a skill's card shows, keyed by the skill's name. */
export const SKILL_INFO: Record<string, SkillInfo> = {
  "assistant-ui": {
    title: "assistant-ui",
    summary: "The overview: architecture, packages, and which skill to use.",
    group: "start",
  },
  setup: {
    title: "Setup",
    summary: "Install with the CLI and pick the runtime for your backend.",
    group: "start",
  },
  update: {
    title: "Update",
    summary: "Upgrade assistant-ui and the AI SDK, and apply migrations.",
    group: "start",
  },
  elements: {
    title: "Elements",
    summary: "Add and customize the styled components from the registry.",
    group: "interface",
  },
  primitives: {
    title: "Primitives",
    summary: "Build your own chat UI from unstyled parts.",
    group: "interface",
  },
  "generative-ui": {
    title: "Generative UI",
    summary: "Let the model compose UI from your components.",
    group: "interface",
  },
  "thread-list": {
    title: "Thread List",
    summary: "Add and manage multiple conversations.",
    group: "interface",
  },
  markdown: {
    title: "Markdown",
    summary: "Render messages as markdown with code, math, and diagrams.",
    group: "interface",
  },
  runtime: {
    title: "Runtime",
    summary: "Create a runtime and read or change chat state.",
    group: "runtime",
  },
  tools: {
    title: "Tools",
    summary: "Define tools the model can call and render their results.",
    group: "runtime",
  },
  streaming: {
    title: "Streaming",
    summary: "Build a custom streaming backend with assistant-stream.",
    group: "runtime",
  },
  cloud: {
    title: "Cloud",
    summary: "Save threads and add auth with Assistant Cloud.",
    group: "runtime",
  },
  copilots: {
    title: "Copilots",
    summary: "Let the assistant read and act on your app.",
    group: "runtime",
  },
  "react-mcp": {
    title: "React MCP",
    summary: "Let users connect their own MCP servers.",
    group: "runtime",
  },
  observability: {
    title: "Observability",
    summary: "Trace model calls and show the spans in your UI.",
    group: "runtime",
  },
  "react-native": {
    title: "React Native",
    summary: "Build chat for Expo and React Native.",
    group: "platforms",
  },
  ink: {
    title: "Ink",
    summary: "Build chat for the terminal with Ink.",
    group: "platforms",
  },
};

/** A skill's display title, keyed by the skill's name. */
export const SKILL_TITLES: Record<string, string> = Object.fromEntries(
  Object.entries(SKILL_INFO).map(([name, info]) => [name, info.title]),
);

/** Regroups the skills section's items under the skill groups, keeping their order; a skill without a group ends the list under the section's own name. */
export function groupSkills(categories: IndexCategory[]): IndexCategory[] {
  const items = categories.flatMap((category) => category.items);
  const grouped: IndexCategory[] = SKILL_GROUPS.map((group) => ({
    name: group.title,
    slug: group.id,
    items: items.filter((item) => SKILL_INFO[item.slug]?.group === group.id),
  }));
  const rest = items.filter((item) => !SKILL_INFO[item.slug]);
  if (rest.length > 0 && categories[0])
    grouped.push({ ...categories[0], items: rest });
  return grouped.filter((category) => category.items.length > 0);
}
