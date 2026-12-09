import { GENERATIVE_ELEMENTS } from "@/lib/generative-elements";
import {
  ELEMENT_DEMO_ENTRIES,
  type ElementDemos,
} from "@/components/pages/library/demos/elements/_registry";
import {
  defineStates,
  type ElementState,
  type ElementStatesSource,
} from "./types";

type StatesLoader = () => Promise<ElementStatesSource>;

/**
 * Every handwritten element's preview states, keyed by slug. Each entry is its
 * own dynamic import, so an element page loads its own fixtures and nothing
 * else. `states.test.tsx` fails on a missing slug.
 */
const HANDWRITTEN_STATES: Record<string, StatesLoader> = {
  "assistant-modal": () => import("./assistant-modal").then((m) => m.states),
  "assistant-sidebar": () =>
    import("./assistant-sidebar").then((m) => m.states),
  attachment: () => import("./attachment").then((m) => m.states),
  "composer-trigger-popover": () =>
    import("./composer-trigger-popover").then((m) => m.states),
  "context-display": () => import("./context-display").then((m) => m.states),
  "conversation-map": () => import("./conversation-map").then((m) => m.states),
  "directive-text": () => import("./directive-text").then((m) => m.states),
  file: () => import("./file").then((m) => m.states),
  "follow-up-suggestions": () =>
    import("./follow-up-suggestions").then((m) => m.states),
  "generative-ui": () => import("./generative-ui").then((m) => m.states),
  "heat-graph": () => import("./heat-graph").then((m) => m.states),
  image: () => import("./image").then((m) => m.states),
  logos: () => import("./logos").then((m) => m.states),
  "markdown-text": () => import("./markdown-text").then((m) => m.states),
  "mcp-config": () => import("./mcp-config").then((m) => m.states),
  "mermaid-diagram": () => import("./mermaid-diagram").then((m) => m.states),
  "message-timing": () => import("./message-timing").then((m) => m.states),
  "model-selector": () => import("./model-selector").then((m) => m.states),
  orb: () => import("./orb").then((m) => m.states),
  quote: () => import("./quote").then((m) => m.states),
  reasoning: () => import("./reasoning").then((m) => m.states),
  "shiki-highlighter": () =>
    import("./shiki-highlighter").then((m) => m.states),
  sources: () => import("./sources").then((m) => m.states),
  "syntax-highlighter": () =>
    import("./syntax-highlighter").then((m) => m.states),
  "thread-list-sidebar": () =>
    import("./thread-list-sidebar").then((m) => m.states),
  "thread-list": () => import("./thread-list").then((m) => m.states),
  thread: () => import("./thread").then((m) => m.states),
  "tool-fallback": () => import("./tool-fallback").then((m) => m.states),
  "tool-group": () => import("./tool-group").then((m) => m.states),
  "tooltip-icon-button": () =>
    import("./tooltip-icon-button").then((m) => m.states),
};

// The generative templates share one module, so their loader hands over the
// whole map and the preview picks its slug on the client.
const loadGenerativeStates: StatesLoader = () =>
  import("./generative").then((m) => m.GENERATIVE_STATES);

/**
 * Elements whose states hold only `default`, so the preview shows no switcher.
 * The preview reads this before their states load, so it does not hold an
 * empty switcher row for them. `states.test.tsx` keeps it in sync.
 */
export const DEFAULT_ONLY_STATE_SLUGS: ReadonlySet<string> = new Set([
  "mcp-config",
  "typing-indicator",
]);

/** An element's states from the one list, each in the element's first look. */
async function listedStates(entry: ElementDemos) {
  const states = await Promise.all(
    entry.states.map(
      async ({ key, label, note, demo }): Promise<ElementState> => ({
        key,
        label,
        note,
        Component: await entry.demo(demo),
      }),
    ),
  );
  return defineStates([{ key: "default", label: "Default" }, ...states]);
}

export const ELEMENT_STATES: Record<string, StatesLoader> = {
  ...HANDWRITTEN_STATES,
  ...Object.fromEntries(
    ELEMENT_DEMO_ENTRIES.map((entry) => [
      entry.slug,
      () => listedStates(entry),
    ]),
  ),
  ...Object.fromEntries(
    GENERATIVE_ELEMENTS.map((entry) => [entry.slug, loadGenerativeStates]),
  ),
};
