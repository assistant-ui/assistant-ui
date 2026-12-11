/**
 * The example prompts the site offers as suggestion chips. The public chat
 * route answers these in full for signed-out visitors, while it keeps every
 * other signed-out request to assistant-ui topics, so a chip and its
 * whitelisted text live here, read by both the chips and the route.
 */

/** The landing page demo's chips. */
export const HOME_DEMO_SUGGESTIONS = [
  {
    label: "Show a sales dashboard",
    prompt:
      "Show a sales dashboard for a coffee roaster's last quarter: revenue, orders, and average order value as key figures, monthly revenue as a chart, and the top five products in a table, with online and wholesale sales on separate tabs.",
  },
  {
    label: "Plan a road trip",
    prompt:
      "Plan a four-day road trip from San Francisco to Los Angeles along the coast. Tell me where to stay each night, how long each day's drive is, and one thing worth stopping for each day, with a photo of each stop.",
  },
  {
    label: "Plan a dinner party",
    prompt:
      "I'm hosting a Sunday lamb roast and anywhere from 4 to 10 people might come. Plan the menu with a photo of each dish and a cooking timeline, and let me change the guest count and see how much of everything to buy.",
  },
  {
    label: "Play Monty Hall",
    prompt:
      "I don't get the Monty Hall problem. Explain why switching doors is better, and let me play some rounds myself so I can see how staying and switching compare.",
  },
  { label: "Weather in Tokyo", prompt: "What's the weather in Tokyo?" },
  {
    label: "Switch to dark mode",
    prompt: "Switch this page to dark mode.",
  },
  {
    label: "Diagram a streaming chat app",
    prompt:
      "Draw the request flow of a streaming chat app as a mermaid sequence diagram, then explain it briefly.",
  },
  {
    label: "Add a thread list",
    prompt: "How do I add a thread list to an assistant-ui app?",
  },
  {
    label: "Remember my stack",
    prompt:
      "Remember that I build with Next.js and prefer TypeScript examples.",
  },
] as const;

/** The runtime's default chips, for the docs-site chats built on it. */
export const DOCS_CHAT_SUGGESTIONS = [
  {
    title: "What's the weather",
    label: "in San Francisco?",
    prompt: "What's the weather in San Francisco?",
  },
  {
    title: "Explain React hooks",
    label: "like useState and useEffect",
    prompt: "Explain React hooks like useState and useEffect",
  },
  {
    title: "Show a live dashboard",
    label: "with the present tool",
    prompt:
      "Use the present tool to show a compact sales dashboard: a Card with two Facts in a Row and a bar Chart of monthly sales.",
  },
];

/**
 * The chips of the examples page's base thread
 * (components/pages/examples/base.tsx, which ships as a self-contained
 * download and so keeps its own copy).
 */
export const EXAMPLES_PAGE_PROMPTS = [
  "What's the weather in San Francisco?",
  "What's the weather in Singapore?",
  "What's the weather in Tokyo?",
  "What's the weather in London?",
  "Explain React hooks like useState and useEffect",
  "Write a debounce function in TypeScript",
  "Show me the right way to clean up a subscription in useEffect",
  "Help me write a birthday card message for a friend in the notepad",
  "Draft a short product announcement for a new dark mode",
  "Write release notes for a bugfix release of a React component library",
  "Write a pull request description for a change that adds keyboard shortcuts",
  "Compare React, Vue, and Svelte in a table",
  "Compare the GDP of the United States, China, and Japan in a table",
  "What are the pros and cons of server-side rendering?",
  "Brainstorm five side project ideas for a React developer",
  "Brainstorm names for a developer tools startup",
  "Brainstorm talk topics for a React meetup",
] as const;

/**
 * The chips of the Expo example (examples/with-expo/app/_layout.tsx), whose
 * web build calls this route from its own origin.
 */
export const EXPO_DEMO_PROMPTS = [
  "What's the weather in Tokyo?",
  "Tell me a joke",
  "Help me write an email",
] as const;

const normalize = (text: string) => text.trim().replace(/\s+/g, " ");

const EXAMPLE_PROMPTS: ReadonlySet<string> = new Set(
  [
    ...HOME_DEMO_SUGGESTIONS.map((suggestion) => suggestion.prompt),
    ...DOCS_CHAT_SUGGESTIONS.map((suggestion) => suggestion.prompt),
    ...EXAMPLES_PAGE_PROMPTS,
    ...EXPO_DEMO_PROMPTS,
  ].map(normalize),
);

/** Whether `text` is one of the site's example prompts, as a chip sends it. */
export function isExamplePrompt(text: string): boolean {
  return EXAMPLE_PROMPTS.has(normalize(text));
}
