/** The themes demos are filed under. Elements are listed in this order. */
export const registryCategories = [
  {
    name: "Reasoning",
    slug: "reasoning",
    description: "What the model shows while it thinks.",
  },
  {
    name: "Messages",
    slug: "messages",
    description: "The conversation surface itself.",
  },
  {
    name: "Tool use",
    slug: "tool-use",
    description: "Agent work, made legible.",
  },
  {
    name: "Knowledge",
    slug: "knowledge",
    description: "Where answers come from.",
  },
  {
    name: "Structured output",
    slug: "structured-output",
    description: "Answers with shape: tables, diffs, and counts.",
  },
  {
    name: "Agents",
    slug: "agents",
    description: "Long-running work you can supervise.",
  },
  {
    name: "Observability",
    slug: "observability",
    description: "What the run actually cost you.",
  },
  {
    name: "Composer",
    slug: "composer",
    description: "One input, every capability built in.",
  },
  {
    name: "Voice",
    slug: "voice",
    description: "When the conversation stops being typed.",
  },
  {
    name: "Thread",
    slug: "thread",
    description: "Everything around the conversation.",
  },
  {
    name: "AUI connected",
    slug: "aui-connected",
    description: "Elements that read directly from assistant-ui runtime state.",
  },
  {
    name: "Renderers",
    slug: "renderers",
    description: "Rich content renderers that plug into assistant messages.",
  },
  {
    name: "Primitives",
    slug: "primitives",
    description: "Small building blocks shared across the assistant UI kit.",
  },
];

/** The Library's sidebar groups, in order. */
export const libraryCategories = [
  { name: "Elements", slug: "elements" },
  { name: "UI", slug: "ui" },
  { name: "Primitives", slug: "primitives" },
  { name: "Pages and backends", slug: "pages-and-backends" },
  { name: "Styles", slug: "styles" },
  { name: "Hooks", slug: "hooks" },
  { name: "Helpers", slug: "helpers" },
] as const;
