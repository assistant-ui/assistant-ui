import { SKILL_EXAMPLES } from "@/registry/skills/_examples";

export type LibraryItemDemo = {
  /** The demo's address under /view, a key of `LIBRARY_DEMOS` or `ELEMENT_DEMOS`. */
  key: string;
  label?: string;
  /** The demo takes over its page (a sidebar on the body), so cards frame its /view page instead of rendering it inline. */
  framed?: boolean;
};

/**
 * The previews of registry items that no /elements entry installs, keyed by
 * the item's name, and of items whose /elements demos show another build. An
 * item listed here shows these instead, the first being the one its page opens
 * on. `library-demo.test.tsx` fails on a key that no demo answers to.
 */
export const LIBRARY_ITEM_DEMOS: Record<string, readonly LibraryItemDemo[]> = {
  select: [
    { key: "select", label: "Default" },
    { key: "select/groups", label: "Groups" },
    { key: "select/sizes", label: "Sizes" },
    { key: "select/placeholder", label: "Placeholder" },
    { key: "select/disabled-items", label: "Disabled items" },
    { key: "select/disabled", label: "Disabled" },
    { key: "select/scrollable", label: "Scrollable" },
  ],
  tabs: [
    { key: "tabs", label: "Default" },
    { key: "tabs/variants", label: "Variants" },
    { key: "tabs/icons", label: "Icons" },
    { key: "tabs/controlled", label: "Controlled" },
    { key: "tabs/links", label: "Links" },
  ],
  accordion: [
    { key: "accordion", label: "Default" },
    { key: "accordion/multiple", label: "Multiple" },
    { key: "accordion/icons", label: "Icons" },
    { key: "accordion/controlled", label: "Controlled" },
    { key: "accordion/faq", label: "FAQ" },
  ],
  badge: [
    { key: "badge", label: "Default" },
    { key: "badge/icons", label: "Icons" },
    { key: "badge/links", label: "Links" },
    { key: "badge/animated", label: "Animated" },
  ],
  "diff-viewer": [
    { key: "diff-viewer", label: "Unified" },
    { key: "diff-viewer/split", label: "Split" },
    { key: "diff-viewer/view-modes", label: "View modes" },
    { key: "diff-viewer/variants", label: "Variants" },
    { key: "diff-viewer/sizes", label: "Sizes" },
  ],
  "dot-matrix": [
    { key: "dot-matrix", label: "Default" },
    { key: "dot-matrix/lifecycle", label: "Lifecycle" },
    { key: "dot-matrix/inline", label: "Inline" },
    { key: "dot-matrix/sizes", label: "Sizes" },
  ],
  "number-roll": [
    { key: "number-roll", label: "Default" },
    { key: "number-roll/compact", label: "Compact" },
    { key: "number-roll/format", label: "Format" },
    { key: "number-roll/live", label: "Live" },
  ],
  direction: [{ key: "direction" }],
  "eve-ask-question": [{ key: "eve-ask-question" }],
  "chat/b/ai-sdk-quick-start/json": [{ key: "ai-sdk-quick-start" }],
  "ai-sdk-backend": [{ key: "ai-sdk-backend" }],
  "ai-sdk-backend-resumable": [{ key: "ai-sdk-backend-resumable" }],
  "eve-chat": [{ key: "eve-chat" }],
  "elements-attachment-state": [{ key: "elements-attachment-state" }],
  "elements-collapsible-root": [{ key: "elements-collapsible-root" }],
  "elements-context-display": [{ key: "elements-context-display" }],
  "elements-directive-text": [{ key: "elements-directive-text" }],
  "elements-generative-markdown": [{ key: "elements-generative-markdown" }],
  "elements-mermaid-diagram": [{ key: "elements-mermaid-diagram" }],
  "elements-receipt-focus": [{ key: "elements-receipt-focus" }],
  "elements-reasoning": [{ key: "elements-reasoning" }],
  "elements-shiki-highlighter": [{ key: "elements-shiki-highlighter" }],
  "elements-surfaces": [{ key: "elements-surfaces" }],
  "elements-model-picker": [{ key: "model-selector/static" }],
  "elements-reasoning-panel": [{ key: "reasoning/static" }],
  // A utility's demo is `registry/demos/utilities/<name>.tsx`.
  "elements-context-display-state": [
    { key: "utility-elements-context-display-state" },
  ],
  "elements-context-usage": [{ key: "utility-elements-context-usage" }],
  "elements-href": [{ key: "utility-elements-href" }],
  "elements-mcp-config-state": [{ key: "utility-elements-mcp-config-state" }],
  "elements-modal-size": [{ key: "utility-elements-modal-size" }],
  "elements-model-selection": [{ key: "utility-elements-model-selection" }],
  "elements-range": [{ key: "utility-elements-range" }],
  "elements-task": [{ key: "utility-elements-task" }],
  "elements-tokens": [{ key: "utility-elements-tokens" }],
  "generative-ui-style": [{ key: "utility-generative-ui-style" }],
  "shimmer-style": [{ key: "utility-shimmer-style" }],
  "use-attachment-src": [{ key: "utility-use-attachment-src" }],
  "use-copy-to-clipboard": [{ key: "utility-use-copy-to-clipboard" }],
  utils: [{ key: "utility-utils" }],
  // A primitive's demos are the functions of `registry/demos/primitives/<slug>.tsx`.
  "primitive-action-bar": [
    { key: "primitive-action-bar", label: "Default" },
    { key: "primitive-action-bar/autohide", label: "Auto-hide" },
  ],
  "primitive-assistant-modal": [{ key: "primitive-assistant-modal" }],
  "primitive-attachment": [{ key: "primitive-attachment" }],
  "primitive-branch-picker": [{ key: "primitive-branch-picker" }],
  "primitive-chain-of-thought": [{ key: "primitive-chain-of-thought" }],
  "primitive-composer": [
    { key: "primitive-composer", label: "Default" },
    { key: "primitive-composer/dictation", label: "Dictation" },
    { key: "primitive-composer/triggers", label: "Mentions and commands" },
  ],
  "primitive-error": [{ key: "primitive-error" }],
  "primitive-message": [
    { key: "primitive-message", label: "Default" },
    { key: "primitive-message/grouped", label: "Grouped parts" },
  ],
  "primitive-selection-toolbar": [{ key: "primitive-selection-toolbar" }],
  "primitive-suggestion": [{ key: "primitive-suggestion" }],
  "primitive-thread-list": [{ key: "primitive-thread-list" }],
  "primitive-thread": [
    { key: "primitive-thread", label: "Default" },
    { key: "primitive-thread/load-earlier", label: "Load earlier" },
  ],
};

/**
 * The previews on the Packages tab, keyed by the package's slug in
 * `SUB_PROJECT_REGISTRY`. A package is not a registry item, and some share a
 * name with one (`heat-graph`), so their demos are listed apart.
 */
export const LIBRARY_PACKAGE_DEMOS: Record<string, readonly LibraryItemDemo[]> =
  {
    "tw-shimmer": [
      { key: "package-tw-shimmer", label: "Overview" },
      { key: "package-tw-shimmer/text", label: "Text" },
      { key: "package-tw-shimmer/skeleton", label: "Skeletons" },
      { key: "package-tw-shimmer/timing", label: "Timing" },
      { key: "package-tw-shimmer/shape", label: "Angle and spread" },
      { key: "package-tw-shimmer/motion", label: "Reduced motion" },
    ],
    "safe-content-frame": [
      { key: "package-safe-content-frame", label: "Overview" },
      { key: "package-safe-content-frame/origins", label: "Origins" },
      { key: "package-safe-content-frame/content", label: "Content types" },
      { key: "package-safe-content-frame/messaging", label: "Messaging" },
      { key: "package-safe-content-frame/sandbox", label: "Sandbox" },
      { key: "package-safe-content-frame/lifecycle", label: "Lifecycle" },
    ],
    "generative-frame": [
      { key: "package-generative-frame", label: "Overview" },
      { key: "package-generative-frame/bridge", label: "Bridge" },
      { key: "package-generative-frame/theme", label: "Theme" },
      { key: "package-generative-frame/diagnostics", label: "Diagnostics" },
      { key: "package-generative-frame/repair", label: "Repair", framed: true },
      {
        key: "package-generative-frame/security",
        label: "Security",
        framed: true,
      },
      { key: "package-generative-frame/tools", label: "Tools", framed: true },
      { key: "package-generative-frame/prompts", label: "Prompts" },
      { key: "package-generative-frame/spec", label: "Spec mode" },
    ],
    diagrammatic: [
      { key: "package-diagrammatic", label: "Overview" },
      { key: "package-diagrammatic/gallery", label: "All forms" },
      { key: "package-diagrammatic/interaction", label: "Interaction" },
      { key: "package-diagrammatic/zoom", label: "Zoom" },
      { key: "package-diagrammatic/motion", label: "Motion" },
      { key: "package-diagrammatic/theming", label: "Theming" },
      { key: "package-diagrammatic/figures", label: "Axes and sizing" },
      { key: "package-diagrammatic/spec", label: "Specs" },
    ],
    "remote-components": [
      { key: "package-remote-components", label: "Overview" },
      { key: "package-remote-components/layout", label: "Layout" },
      { key: "package-remote-components/callbacks", label: "Callbacks" },
      { key: "package-remote-components/loading", label: "Loading" },
      { key: "package-remote-components/focus", label: "Keyboard" },
      {
        key: "package-remote-components/overlays",
        label: "Overlays",
        framed: true,
      },
      { key: "package-remote-components/theming", label: "Theming" },
      { key: "package-remote-components/isolation", label: "Isolation" },
    ],
    "heat-graph": [
      { key: "package-heat-graph", label: "Overview" },
      { key: "package-heat-graph/options", label: "Options" },
      { key: "package-heat-graph/styles", label: "Custom cells" },
      { key: "package-heat-graph/tooltip", label: "Tooltip" },
    ],
    "react-o11y": [
      { key: "package-react-o11y", label: "Overview" },
      { key: "package-react-o11y/states", label: "States" },
      { key: "package-react-o11y/range", label: "Time range" },
      { key: "package-react-o11y/tree", label: "Sub-agents" },
      { key: "package-react-o11y/rendering", label: "Rendering" },
    ],
    variants: [
      { key: "package-variants", label: "Overview", framed: true },
      { key: "package-variants/props", label: "Props", framed: true },
      { key: "package-variants/nesting", label: "Nesting", framed: true },
      { key: "package-variants/url", label: "URL and canvas", framed: true },
      {
        key: "package-variants/handoff",
        label: "Agent hand-off",
        framed: true,
      },
      { key: "package-variants/setup", label: "Setup and guard", framed: true },
    ],
  };

/** Each skill with example prompts previews them, keyed by the skill's name. */
export const LIBRARY_SKILL_DEMOS: Record<string, readonly LibraryItemDemo[]> =
  Object.fromEntries(
    Object.keys(SKILL_EXAMPLES).map((name) => [
      name,
      [{ key: `skill-${name}` }],
    ]),
  );
