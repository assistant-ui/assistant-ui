import { ELEMENT_DEMO_ENTRIES } from "../elements/_registry";

type Look = { key: string; label: string };

export type WiredDemo = {
  /** The registry item the demo wires up, whose page shows it. */
  element: string;
  /** The demo's file in this folder, without its extension. */
  slug: string;
  /** The element's looks the viewer switches between, the first being the one the demo opens in. */
  looks: readonly [Look, ...Look[]];
};

/**
 * An element's wired demo: the element at work in one small thread, where its
 * other demos show it alone. `wired.test.tsx` fails on an entry with no demo,
 * no source or no element.
 */
export const WIRED_DEMOS: readonly WiredDemo[] = [
  ...ELEMENT_DEMO_ENTRIES.flatMap((entry) =>
    entry.wired
      ? [
          {
            element: entry.wiredItem ?? `elements-${entry.slug}`,
            slug: entry.slug,
            looks: entry.looks,
          },
        ]
      : [],
  ),
  {
    element: "atif-ui-waterfall",
    slug: "atif-ui-waterfall",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-composer",
    slug: "composer",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-draft-restore",
    slug: "draft-restore",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-context-breakdown",
    slug: "context-breakdown",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-prompt-library",
    slug: "prompt-library",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-command-palette",
    slug: "command-palette",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-chat-panel",
    slug: "chat-panel",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-empty-state",
    slug: "empty-state",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-scroll-anchor",
    slug: "scroll-anchor",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-canvas-split",
    slug: "canvas-split",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-connection-state",
    slug: "connection-state",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-shared-conversation",
    slug: "shared-conversation",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-conversation-search",
    slug: "conversation-search",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-thread-search",
    slug: "thread-search",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-launcher-bubble",
    slug: "launcher-bubble",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-settings-panel",
    slug: "settings-panel",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-onboarding",
    slug: "onboarding",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-mobile-composer",
    slug: "mobile-composer",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "reasoning",
    slug: "reasoning",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "context-display",
    slug: "context-display",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "tool-fallback",
    slug: "tool-fallback",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "tool-group",
    slug: "tool-group",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "quote",
    slug: "quote",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "sources",
    slug: "sources",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "image",
    slug: "image",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "file",
    slug: "file",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "model-selector",
    slug: "model-selector",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "directive-text",
    slug: "directive-text",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "syntax-highlighter",
    slug: "syntax-highlighter",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "shiki-highlighter",
    slug: "shiki-highlighter",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "mermaid-diagram",
    slug: "mermaid-diagram",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "generative-ui",
    slug: "generative-ui",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "tooltip-icon-button",
    slug: "tooltip-icon-button",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "logos",
    slug: "logos",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "heat-graph",
    slug: "heat-graph",
    looks: [{ key: "default", label: "Default" }],
  },
];

/** A wired demo's address under /view. */
export const wiredDemoKey = (slug: string) => `wired/${slug}`;

/** The thread every wired demo is built on, shown with the demo's own source. */
export const WIRED_THREAD_FILE = "wired-thread.tsx";

export const getWiredDemo = (element: string) =>
  WIRED_DEMOS.find((demo) => demo.element === element);

export const WIRED_LOOKS: Record<string, WiredDemo["looks"]> =
  Object.fromEntries(
    WIRED_DEMOS.map((demo) => [wiredDemoKey(demo.slug), demo.looks]),
  );
