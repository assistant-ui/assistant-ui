import { useEffect } from "react";
import { createStore, useStore } from "@/registry/blocks/full-chat/lib/store";

const KEY = "fullchat.custom-tools";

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

const example = (
  tool: Omit<CustomTool, "id" | "on" | "reply" | "question" | "url"> &
    Partial<Pick<CustomTool, "reply" | "question" | "url">>,
): CustomTool => ({
  id: `example-${tool.name}`,
  reply: "",
  question: "",
  url: "",
  on: true,
  ...tool,
});

/** Ready-made tools the Tools page offers to add, one or more of each kind. */
export const EXAMPLES: readonly CustomTool[] = [
  example({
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
  }),
  example({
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
    question: "What's your budget for {item}?",
  }),
  example({
    name: "lookup_order",
    description: "Find where an order is and when it arrives.",
    inputs: [
      {
        name: "order_id",
        type: "text",
        description: "The order number",
        required: true,
        example: "A1042",
      },
    ],
    kind: "reply",
    reply: "Order {order_id} shipped yesterday and arrives on Thursday.",
  }),
  example({
    name: "confirm_action",
    description:
      "Ask the person to confirm before doing something that can't be undone.",
    inputs: [
      {
        name: "action",
        type: "text",
        description: "What is about to happen",
        required: true,
        example: "delete last year's drafts",
      },
    ],
    kind: "ask",
    question: "Should I go ahead and {action}?",
  }),
  example({
    name: "pick_date",
    description: "Ask the person which day works for something.",
    inputs: [
      {
        name: "event",
        type: "text",
        description: "What is being planned",
        required: true,
        example: "the team lunch",
      },
    ],
    kind: "ask",
    question: "Which day works for {event}?",
  }),
  example({
    name: "echo_inputs",
    description:
      "Send a message to httpbin.org, which sends it straight back, to see a URL tool work.",
    inputs: [
      {
        name: "message",
        type: "text",
        description: "Anything to send",
        required: true,
        example: "Hello from the chat",
      },
    ],
    kind: "url",
    url: "https://httpbin.org/post",
  }),
];

/** What a first visit shows, so there is something to try; saved only once the person changes a tool. */
const STARTERS = EXAMPLES.filter(
  (tool) => tool.name === "get_weather" || tool.name === "ask_budget",
);

export const customTools = createStore<readonly CustomTool[]>(STARTERS);

let loaded = false;

/** Reads the saved tools once the page is in the browser. */
export function loadCustomTools() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved: unknown = JSON.parse(
      window.localStorage.getItem(KEY) ?? "null",
    );
    if (Array.isArray(saved)) customTools.set(saved as CustomTool[]);
  } catch {
    // Unreadable or blocked storage keeps the starters.
  }
}

/** The tools the person made, loading the saved ones on first use. */
export function useCustomTools(): readonly CustomTool[] {
  useEffect(loadCustomTools, []);
  return useStore(customTools);
}

function save(next: readonly CustomTool[]) {
  customTools.set(next);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // The change holds until the page reloads.
  }
}

export function saveTool(tool: CustomTool) {
  const all = customTools.get();
  save(
    all.some((entry) => entry.id === tool.id)
      ? all.map((entry) => (entry.id === tool.id ? tool : entry))
      : [...all, tool],
  );
}

export const removeTool = (id: string) =>
  save(customTools.get().filter((entry) => entry.id !== id));

export const setToolOn = (id: string, on: boolean) =>
  save(
    customTools
      .get()
      .map((entry) => (entry.id === id ? { ...entry, on } : entry)),
  );

/** Adds a ready-made tool, turned on. */
export const addExample = (tool: CustomTool) => saveTool({ ...tool, on: true });

/** A tool's name as people read it: get_weather is "Get weather". */
export const titleOf = (name: string) => {
  const words = name.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const blankTool = (kind: ToolKind = "reply"): CustomTool => ({
  id: crypto.randomUUID(),
  name: "",
  description: "",
  inputs: [],
  kind,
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

/** A message that makes the assistant call the tool, with its first input's example. */
export function madePrompt(tool: CustomTool) {
  const example = tool.inputs.find((input) => input.example)?.example;
  return `Use ${tool.name}${example ? ` for ${example}` : ""}.`;
}
