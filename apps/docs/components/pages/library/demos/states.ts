import { createElement, type ComponentType } from "react";
import { ELEMENT_STATES } from "@/components/demo/elements/states";
import { DEFAULT_STATE, ONLY_DEFAULT } from "./states/pick";
import { ELEMENT_DEMO_ENTRIES } from "./elements/_registry";
import type { ElementStates } from "@/components/demo/elements/states/types";

export type LibraryState = {
  /** URL value for `?state=`. */
  key: string;
  label: string;
  /** One plain sentence on what the state shows, for the caption under the preview. */
  note?: string;
  /** The state drawn in the variant the reader picked. Omitted on `default`, which shows the live demo. */
  Component?: ComponentType<{ variant: string | undefined }>;
  /** The variant keys the state can be drawn in. Omitted when it applies to every variant. */
  only?: readonly string[];
};

export type LibraryStates = readonly [LibraryState, ...LibraryState[]];

/** Elements that show only their default, each with why it has nothing more. */
const DEFAULT_ONLY: ReadonlySet<string> = new Set([
  // Nothing about them changes but their look.
  "typing-indicator",
  "draft-restore",
  "scroll-anchor",
  // A URL, a provider ID or an audio file is what the author passes, not a condition of the card.
  "file",
  // Markdown, diagram and map are kinds of node the model sends, not conditions.
  "generative-ui",
  // Size, labels and tint are looks, so they are variants.
  "logos",
  "mcp-config",
]);

/**
 * The states the Library decides itself, so each one follows the variant on
 * show. An element with nothing to show beyond its variants has only its default.
 */
const LIBRARY_STATES: Record<string, () => Promise<LibraryStates>> = {
  ...Object.fromEntries(
    ELEMENT_DEMO_ENTRIES.filter((entry) => entry.states.length > 0).map(
      (entry) => [
        entry.slug,
        async (): Promise<LibraryStates> => [
          DEFAULT_STATE,
          ...(await Promise.all(
            entry.states.map(
              async ({
                key,
                label,
                note,
                demo,
                only,
              }): Promise<LibraryState> => ({
                key,
                label,
                note,
                Component: await entry.demo(demo),
                ...(only ? { only } : {}),
              }),
            ),
          )),
        ],
      ],
    ),
  ),
  ...Object.fromEntries(
    [...DEFAULT_ONLY].map((slug) => [slug, async () => ONLY_DEFAULT]),
  ),
  "thread-list": () => import("./states/thread-list").then((m) => m.states),
  orb: () => import("./states/orb").then((m) => m.states),
  reasoning: () => import("./states/reasoning").then((m) => m.states),
  "message-timing": () =>
    import("./states/message-timing").then((m) => m.states),
  "conversation-map": () =>
    import("./states/conversation-map").then((m) => m.states),
  attachment: () => import("./states/attachment").then((m) => m.states),
  "follow-up-suggestions": () =>
    import("./states/follow-up-suggestions").then((m) => m.states),
  "tool-fallback": () => import("./states/tool-fallback").then((m) => m.states),
  "tool-group": () => import("./states/tool-group").then((m) => m.states),
  quote: () => import("./states/quote").then((m) => m.states),
  sources: () => import("./states/sources").then((m) => m.states),
  "model-selector": () =>
    import("./states/model-selector").then((m) => m.states),
  "tooltip-icon-button": () =>
    import("./states/tooltip-icon-button").then((m) => m.states),
  composer: () => import("./states/composer").then((m) => m.states),
  "composer-slash-commands": () =>
    import("./states/composer-slash-commands").then((m) => m.states),
  "composer-mentions": () =>
    import("./states/composer-mentions").then((m) => m.states),
  "composer-attachments": () =>
    import("./states/composer-attachments").then((m) => m.states),
  "composer-model-picker": () =>
    import("./states/composer-model-picker").then((m) => m.states),
  "composer-voice": () =>
    import("./states/composer-voice").then((m) => m.states),
  "composer-context": () =>
    import("./states/composer-context").then((m) => m.states),
  "context-breakdown": () =>
    import("./states/context-breakdown").then((m) => m.states),
  "prompt-library": () =>
    import("./states/prompt-library").then((m) => m.states),
  "command-palette": () =>
    import("./states/command-palette").then((m) => m.states),
  "chat-panel": () => import("./states/chat-panel").then((m) => m.states),
  "empty-state": () => import("./states/empty-state").then((m) => m.states),
  "canvas-split": () => import("./states/canvas-split").then((m) => m.states),
  "connection-state": () =>
    import("./states/connection-state").then((m) => m.states),
  "shared-conversation": () =>
    import("./states/shared-conversation").then((m) => m.states),
  "conversation-search": () =>
    import("./states/conversation-search").then((m) => m.states),
  "thread-search": () => import("./states/thread-search").then((m) => m.states),
  "launcher-bubble": () =>
    import("./states/launcher-bubble").then((m) => m.states),
  "settings-panel": () =>
    import("./states/settings-panel").then((m) => m.states),
  onboarding: () => import("./states/onboarding").then((m) => m.states),
  "mobile-composer": () =>
    import("./states/mobile-composer").then((m) => m.states),
  thread: () => import("./states/thread").then((m) => m.states),
  "assistant-modal": () =>
    import("./states/assistant-modal").then((m) => m.states),
  "assistant-sidebar": () =>
    import("./states/assistant-sidebar").then((m) => m.states),
  "thread-list-sidebar": () =>
    import("./states/thread-list-sidebar").then((m) => m.states),
  "context-display": () =>
    import("./states/context-display").then((m) => m.states),
  image: () => import("./states/image").then((m) => m.states),
  "composer-trigger-popover": () =>
    import("./states/composer-trigger-popover").then((m) => m.states),
  "directive-text": () =>
    import("./states/directive-text").then((m) => m.states),
  "markdown-text": () => import("./states/markdown-text").then((m) => m.states),
  "syntax-highlighter": () =>
    import("./states/syntax-highlighter").then((m) => m.states),
  "shiki-highlighter": () =>
    import("./states/shiki-highlighter").then((m) => m.states),
  "mermaid-diagram": () =>
    import("./states/mermaid-diagram").then((m) => m.states),
  "heat-graph": () => import("./states/heat-graph").then((m) => m.states),
};

/** The states of the element `slug`: the Library's own, else the fixed fixtures /elements shows. */
/** Whether an element has states beyond its default, read without drawing them, as the server reads its client fixtures. */
export function hasLibraryStates(slug: string): boolean {
  return DEFAULT_ONLY.has(slug)
    ? false
    : slug in LIBRARY_STATES || slug in ELEMENT_STATES;
}

export async function loadLibraryStates(
  slug: string,
): Promise<LibraryStates | undefined> {
  const own = LIBRARY_STATES[slug];
  if (own) return own();
  const source = await ELEMENT_STATES[slug]?.();
  if (!source) return undefined;
  const states = Array.isArray(source)
    ? (source as ElementStates)
    : (source as Readonly<Record<string, ElementStates>>)[slug];
  if (!states) return undefined;
  const [first, ...rest] = states.map(
    ({ key, label, note, Component }): LibraryState => ({
      key,
      label,
      ...(note ? { note } : {}),
      ...(Component ? { Component: () => createElement(Component) } : {}),
    }),
  );
  return first && [first, ...rest];
}
