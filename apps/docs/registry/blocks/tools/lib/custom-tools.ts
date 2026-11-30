import { createStore, useStore } from "./store";

/* Tools the person makes on the Tools page. Kept in this browser; the model sees the ones that are on. */

const KEY = "toolschat.tools";

export type InputType = "text" | "number" | "yes-no";
export type ToolKind = "reply" | "ask" | "url";

export const INPUT_TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "yes-no", label: "Yes or no" },
] as const satisfies readonly { value: InputType; label: string }[];

export const TOOL_KINDS = [
  {
    value: "reply",
    label: "Reply with text",
    detail: "Returns text you write, with the inputs filled in.",
  },
  {
    value: "ask",
    label: "Ask you in the chat",
    detail: "Shows a form in the chat; your answer goes back to the model.",
  },
  {
    value: "url",
    label: "Call a URL",
    detail:
      "Sends the inputs to a URL as JSON and hands the response to the model.",
  },
] as const satisfies readonly {
  value: ToolKind;
  label: string;
  detail: string;
}[];

export const isInputType = (value: string): value is InputType =>
  INPUT_TYPES.some((entry) => entry.value === value);

export const isToolKind = (value: string): value is ToolKind =>
  TOOL_KINDS.some((entry) => entry.value === value);

export interface ToolInput {
  name: string;
  type: InputType;
  description: string;
  required: boolean;
  /** A sample value, shown as a hint and used when the scripted model calls the tool. */
  example: string;
}

export interface CustomTool {
  id: string;
  /** What the model calls it, like `get_weather`. */
  name: string;
  description: string;
  inputs: ToolInput[];
  kind: ToolKind;
  /** Reply with text: the reply, with `{input}` placeholders. */
  reply: string;
  /** Ask you in the chat: the question, with `{input}` placeholders. */
  question: string;
  /** Call a URL: where the inputs are posted. */
  url: string;
  on: boolean;
}

/** Two tools to start from, so the page and the / menu have something to try. */
const EXAMPLES: CustomTool[] = [
  {
    id: "example-weather",
    name: "get_weather",
    description: "Get today's weather for a city.",
    inputs: [
      {
        name: "city",
        type: "text",
        description: "The city to look up",
        required: true,
        example: "Lisbon",
      },
    ],
    kind: "reply",
    reply: "It's 21°C and sunny in {city}, with a light breeze from the west.",
    question: "",
    url: "",
    on: true,
  },
  {
    id: "example-budget",
    name: "ask_budget",
    description:
      "Ask the person how much they want to spend before suggesting options.",
    inputs: [
      {
        name: "item",
        type: "text",
        description: "What they are shopping for",
        required: true,
        example: "a commuter e-bike",
      },
    ],
    kind: "ask",
    reply: "",
    question: "What's your budget for {item}?",
    url: "",
    on: true,
  },
];

const tools = createStore<readonly CustomTool[]>(EXAMPLES);

export const useCustomTools = () => useStore(tools);

export function loadCustomTools() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(saved)) tools.set(saved as CustomTool[]);
  } catch {
    // Unreadable or blocked storage keeps the examples.
  }
}

function save(next: readonly CustomTool[]) {
  tools.set(next);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The change holds until the page reloads.
  }
}

export function saveTool(tool: CustomTool) {
  const all = tools.get();
  save(
    all.some((entry) => entry.id === tool.id)
      ? all.map((entry) => (entry.id === tool.id ? tool : entry))
      : [...all, tool],
  );
}

export const removeTool = (id: string) =>
  save(tools.get().filter((entry) => entry.id !== id));

export const setToolOn = (id: string, on: boolean) =>
  save(
    tools.get().map((entry) => (entry.id === id ? { ...entry, on } : entry)),
  );

export const blankTool = (): CustomTool => ({
  id: crypto.randomUUID(),
  name: "",
  description: "",
  inputs: [],
  kind: "reply",
  reply: "",
  question: "",
  url: "",
  on: true,
});

export const blankInput = (): ToolInput => ({
  name: "",
  type: "text",
  description: "",
  required: true,
  example: "",
});

/** Lowercase words joined by underscores, as model providers accept for tool names. */
export const NAME_PATTERN = /^[a-z][a-z0-9_]{1,47}$/;

/** What is wrong with a tool before it can be saved, if anything. */
export function problemWith(
  tool: CustomTool,
  others: readonly CustomTool[],
  taken: ReadonlySet<string>,
): string | null {
  if (!NAME_PATTERN.test(tool.name))
    return "Name it with lowercase letters, digits and underscores, like get_weather.";
  if (taken.has(tool.name)) return `${tool.name} is already a built-in tool.`;
  if (others.some((entry) => entry.id !== tool.id && entry.name === tool.name))
    return `You already have a tool named ${tool.name}.`;
  if (!tool.description.trim())
    return "Describe what it does, so the model knows when to use it.";
  const names = tool.inputs.map((input) => input.name);
  if (names.some((name) => !NAME_PATTERN.test(name)))
    return "Name each input with lowercase letters, digits and underscores.";
  if (new Set(names).size !== names.length)
    return "Give each input its own name.";
  if (tool.kind === "reply" && !tool.reply.trim())
    return "Write the reply it gives.";
  if (tool.kind === "ask" && !tool.question.trim())
    return "Write the question it asks.";
  if (tool.kind === "url" && !/^https?:\/\/\S+$/.test(tool.url.trim()))
    return "Give a URL that starts with http:// or https://.";
  return null;
}

const JSON_TYPES = {
  text: "string",
  number: "number",
  "yes-no": "boolean",
} as const;

/** The JSON Schema the model fills in when it calls the tool. */
export function schemaOf(tool: CustomTool) {
  return {
    type: "object" as const,
    properties: Object.fromEntries(
      tool.inputs.map((input) => [
        input.name,
        {
          type: JSON_TYPES[input.type],
          description: input.description,
          ...(input.example ? { examples: [input.example] } : {}),
        },
      ]),
    ),
    required: tool.inputs
      .filter((input) => input.required)
      .map((input) => input.name),
    additionalProperties: false,
  };
}

/** Puts the call's inputs into a reply or question: `{city}` becomes the city asked about. */
export const fill = (template: string, args: Record<string, unknown>) =>
  template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in args ? String(args[name]) : match,
  );
