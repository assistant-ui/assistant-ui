import { createElement, type ComponentType } from "react";
import { ELEMENT_STATES } from "@/components/demo/elements/states";
import { ONLY_DEFAULT } from "./states/pick";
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
  // The loader takes a label, a tick and a shape: it has no state but running.
  "loading-state",
  // The timer is a choice of the author, so it is a variant.
  "thinking-indicator",
  "typing-indicator",
  "day-separator",
  "speaker-identity",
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
    [...DEFAULT_ONLY].map((slug) => [slug, async () => ONLY_DEFAULT]),
  ),
  "message-pair": () => import("./states/message-pair").then((m) => m.states),
  "terminal-block": () =>
    import("./states/terminal-block").then((m) => m.states),
  "link-preview": () => import("./states/link-preview").then((m) => m.states),
  chart: () => import("./states/chart").then((m) => m.states),
  "media-player": () => import("./states/media-player").then((m) => m.states),
  "approval-card": () => import("./states/approval-card").then((m) => m.states),
  "option-list": () => import("./states/option-list").then((m) => m.states),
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
  "streaming-text": () =>
    import("./states/streaming-text").then((m) => m.states),
  "reasoning-effort": () =>
    import("./states/reasoning-effort").then((m) => m.states),
  "guardrail-notice": () =>
    import("./states/guardrail-notice").then((m) => m.states),
  "message-branches": () =>
    import("./states/message-branches").then((m) => m.states),
  "message-actions": () =>
    import("./states/message-actions").then((m) => m.states),
  "error-state": () => import("./states/error-state").then((m) => m.states),
  "message-queue": () => import("./states/message-queue").then((m) => m.states),
  "edit-message": () => import("./states/edit-message").then((m) => m.states),
  "feedback-dialog": () =>
    import("./states/feedback-dialog").then((m) => m.states),
  "stopped-run": () => import("./states/stopped-run").then((m) => m.states),
  "regenerate-menu": () =>
    import("./states/regenerate-menu").then((m) => m.states),
  "confidence-marker": () =>
    import("./states/confidence-marker").then((m) => m.states),
  "tool-call": () => import("./states/tool-call").then((m) => m.states),
  "run-activity": () => import("./states/run-activity").then((m) => m.states),
  "tool-timeline": () => import("./states/tool-timeline").then((m) => m.states),
  "code-diff": () => import("./states/code-diff").then((m) => m.states),
  "reviewable-diff": () =>
    import("./states/reviewable-diff").then((m) => m.states),
  "file-tree": () => import("./states/file-tree").then((m) => m.states),
  "elicitation-form": () =>
    import("./states/elicitation-form").then((m) => m.states),
  "mcp-server-panel": () =>
    import("./states/mcp-server-panel").then((m) => m.states),
  "tool-error": () => import("./states/tool-error").then((m) => m.states),
  "permission-grant": () =>
    import("./states/permission-grant").then((m) => m.states),
  "computer-use": () => import("./states/computer-use").then((m) => m.states),
  "code-runner": () => import("./states/code-runner").then((m) => m.states),
  "web-search": () => import("./states/web-search").then((m) => m.states),
  "inline-citation": () =>
    import("./states/inline-citation").then((m) => m.states),
  "image-generation": () =>
    import("./states/image-generation").then((m) => m.states),
  "image-gallery": () => import("./states/image-gallery").then((m) => m.states),
  "retrieval-chunks": () =>
    import("./states/retrieval-chunks").then((m) => m.states),
  "document-reference": () =>
    import("./states/document-reference").then((m) => m.states),
  "memory-chips": () => import("./states/memory-chips").then((m) => m.states),
  "research-report": () =>
    import("./states/research-report").then((m) => m.states),
  "map-answer": () => import("./states/map-answer").then((m) => m.states),
  "geo-map": () => import("./states/geo-map").then((m) => m.states),
  "data-table": () => import("./states/data-table").then((m) => m.states),
  "number-ticker": () => import("./states/number-ticker").then((m) => m.states),
  "web-preview": () => import("./states/web-preview").then((m) => m.states),
  diagram: () => import("./states/diagram").then((m) => m.states),
  "flow-graph": () => import("./states/flow-graph").then((m) => m.states),
  "activity-graph": () =>
    import("./states/activity-graph").then((m) => m.states),
  "math-block": () => import("./states/math-block").then((m) => m.states),
  "spec-sheet": () => import("./states/spec-sheet").then((m) => m.states),
  "comparison-card": () =>
    import("./states/comparison-card").then((m) => m.states),
  timeline: () => import("./states/timeline").then((m) => m.states),
  "job-progress": () => import("./states/job-progress").then((m) => m.states),
  "score-breakdown": () =>
    import("./states/score-breakdown").then((m) => m.states),
  "agent-plan": () => import("./states/agent-plan").then((m) => m.states),
  "subagent-list": () => import("./states/subagent-list").then((m) => m.states),
  "task-card": () => import("./states/task-card").then((m) => m.states),
  "agent-status": () => import("./states/agent-status").then((m) => m.states),
  "question-flow": () => import("./states/question-flow").then((m) => m.states),
  "recommendation-card": () =>
    import("./states/recommendation-card").then((m) => m.states),
  "artifact-card": () => import("./states/artifact-card").then((m) => m.states),
  "todo-list": () => import("./states/todo-list").then((m) => m.states),
  "agent-card": () => import("./states/agent-card").then((m) => m.states),
  "agent-handoff": () => import("./states/agent-handoff").then((m) => m.states),
  "background-inbox": () =>
    import("./states/background-inbox").then((m) => m.states),
  "checkpoint-history": () =>
    import("./states/checkpoint-history").then((m) => m.states),
  "schedule-card": () => import("./states/schedule-card").then((m) => m.states),
  "trace-waterfall": () =>
    import("./states/trace-waterfall").then((m) => m.states),
  "cost-meter": () => import("./states/cost-meter").then((m) => m.states),
  "quota-banner": () => import("./states/quota-banner").then((m) => m.states),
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
  "voice-conversation": () =>
    import("./states/voice-conversation").then((m) => m.states),
  "read-aloud": () => import("./states/read-aloud").then((m) => m.states),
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
