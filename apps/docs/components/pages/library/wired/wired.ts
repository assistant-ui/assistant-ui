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
  {
    element: "elements-loading-state",
    slug: "loading-state",
    looks: [
      { key: "dots", label: "Dots" },
      { key: "squares", label: "Squares" },
      { key: "rounded", label: "Rounded" },
    ],
  },
  {
    element: "elements-terminal-block",
    slug: "terminal-block",
    looks: [
      { key: "paper", label: "Paper" },
      { key: "ink", label: "Ink" },
    ],
  },
  {
    element: "elements-thinking-indicator",
    slug: "thinking-indicator",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-streaming-text",
    slug: "streaming-text",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-typing-indicator",
    slug: "typing-indicator",
    looks: [
      { key: "bubble", label: "Bubble" },
      { key: "bare", label: "Bare" },
    ],
  },
  {
    element: "elements-reasoning-effort",
    slug: "reasoning-effort",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-guardrail-notice",
    slug: "guardrail-notice",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-message-branches",
    slug: "message-branches",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-message-actions",
    slug: "message-actions",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-error-state",
    slug: "error-state",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-message-queue",
    slug: "message-queue",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-feedback-dialog",
    slug: "feedback-dialog",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-stopped-run",
    slug: "stopped-run",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-day-separator",
    slug: "day-separator",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-speaker-identity",
    slug: "speaker-identity",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-regenerate-menu",
    slug: "regenerate-menu",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-confidence-marker",
    slug: "confidence-marker",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-tool-call",
    slug: "tool-call",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-run-activity",
    slug: "run-activity",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-tool-timeline",
    slug: "tool-timeline",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-code-diff",
    slug: "code-diff",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-reviewable-diff",
    slug: "reviewable-diff",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-file-tree",
    slug: "file-tree",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-elicitation-form",
    slug: "elicitation-form",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-mcp-server-panel",
    slug: "mcp-server-panel",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-tool-error",
    slug: "tool-error",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-permission-grant",
    slug: "permission-grant",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-computer-use",
    slug: "computer-use",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-code-runner",
    slug: "code-runner",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-web-search",
    slug: "web-search",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-inline-citation",
    slug: "inline-citation",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-link-preview",
    slug: "link-preview",
    looks: [
      { key: "card", label: "Card" },
      { key: "compact", label: "Compact" },
    ],
  },
  {
    element: "elements-image-generation",
    slug: "image-generation",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-image-gallery",
    slug: "image-gallery",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-retrieval-chunks",
    slug: "retrieval-chunks",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-document-reference",
    slug: "document-reference",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-memory-chips",
    slug: "memory-chips",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-research-report",
    slug: "research-report",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-map-answer",
    slug: "map-answer",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-geo-map",
    slug: "geo-map",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-data-table",
    slug: "data-table",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-number-ticker",
    slug: "number-ticker",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-chart",
    slug: "chart",
    looks: [
      { key: "area", label: "Area" },
      { key: "line", label: "Line" },
      { key: "bars", label: "Bars" },
    ],
  },
  {
    element: "elements-media-player",
    slug: "media-player",
    looks: [
      { key: "audio", label: "Audio" },
      { key: "video", label: "Video" },
    ],
  },
  {
    element: "elements-web-preview",
    slug: "web-preview",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-diagram",
    slug: "diagram",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-flow-graph",
    slug: "flow-graph",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-activity-graph",
    slug: "activity-graph",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-math-block",
    slug: "math-block",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-spec-sheet",
    slug: "spec-sheet",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-comparison-card",
    slug: "comparison-card",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-timeline",
    slug: "timeline",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-job-progress",
    slug: "job-progress",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-score-breakdown",
    slug: "score-breakdown",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-agent-plan",
    slug: "agent-plan",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-subagent-list",
    slug: "subagent-list",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "task-card",
    slug: "task-card",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "agent-status",
    slug: "agent-status",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-approval-card",
    slug: "approval-card",
    looks: [
      { key: "command", label: "Command" },
      { key: "destructive", label: "Destructive" },
    ],
  },
  {
    element: "elements-option-list",
    slug: "option-list",
    looks: [
      { key: "single", label: "Single" },
      { key: "multiple", label: "Multiple" },
    ],
  },
  {
    element: "elements-question-flow",
    slug: "question-flow",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-recommendation-card",
    slug: "recommendation-card",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-artifact-card",
    slug: "artifact-card",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-todo-list",
    slug: "todo-list",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-agent-card",
    slug: "agent-card",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-agent-handoff",
    slug: "agent-handoff",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-background-inbox",
    slug: "background-inbox",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-checkpoint-history",
    slug: "checkpoint-history",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-schedule-card",
    slug: "schedule-card",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-trace-waterfall",
    slug: "trace-waterfall",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-trace",
    slug: "trace",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "atif-ui-waterfall",
    slug: "atif-ui-waterfall",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-cost-meter",
    slug: "cost-meter",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-quota-banner",
    slug: "quota-banner",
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
    element: "voice-conversation",
    slug: "voice-conversation",
    looks: [{ key: "default", label: "Default" }],
  },
  {
    element: "elements-read-aloud",
    slug: "read-aloud",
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
