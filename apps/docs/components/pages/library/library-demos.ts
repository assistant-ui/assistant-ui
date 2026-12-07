export type LibraryItemDemo = {
  /** The demo's address under /view, a key of `LIBRARY_DEMOS` or `ELEMENT_DEMOS`. */
  key: string;
  label?: string;
};

/**
 * The previews of registry items that no /elements entry installs, keyed by
 * the item's name, and of items whose /elements demos show another build. An
 * item listed here shows these instead, the first being the one its page opens
 * on. `library-demo.test.tsx` fails on a key that no demo answers to.
 */
export const LIBRARY_ITEM_DEMOS: Record<string, readonly LibraryItemDemo[]> = {
  // The UI components the elements install, demoed in `demos/ui.tsx` (Base UI) and `demos/ui-radix.tsx` (Radix).
  avatar: [{ key: "base/avatar" }, { key: "radix/avatar" }],
  badge: [
    { key: "base/badge", label: "Variants" },
    { key: "base/badge/icons", label: "Icons" },
    { key: "base/badge/links", label: "Links" },
    { key: "radix/badge", label: "Variants" },
    { key: "radix/badge/icons", label: "Icons" },
    { key: "radix/badge/links", label: "Links" },
  ],
  button: [
    { key: "base/button", label: "Variants" },
    { key: "base/button/sizes", label: "Sizes" },
    { key: "base/button/icons", label: "Icons" },
    { key: "radix/button", label: "Variants" },
    { key: "radix/button/sizes", label: "Sizes" },
    { key: "radix/button/icons", label: "Icons" },
  ],
  command: [{ key: "base/command" }, { key: "radix/command" }],
  dialog: [{ key: "base/dialog" }, { key: "radix/dialog" }],
  input: [{ key: "base/input" }, { key: "radix/input" }],
  label: [{ key: "base/label" }, { key: "radix/label" }],
  popover: [{ key: "base/popover" }, { key: "radix/popover" }],
  resizable: [{ key: "radix/resizable" }],
  separator: [{ key: "base/separator" }, { key: "radix/separator" }],
  sidebar: [{ key: "base/sidebar" }, { key: "radix/sidebar" }],
  skeleton: [{ key: "base/skeleton" }],
  textarea: [{ key: "base/textarea" }],
  tooltip: [{ key: "base/tooltip" }, { key: "radix/tooltip" }],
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
  "tool-fallback": [{ key: "tool-fallback/runtime" }],
  voice: [
    { key: "orb/session", label: "Session" },
    { key: "orb/palettes", label: "Palettes" },
  ],
  "elements-voice": [
    { key: "orb/session", label: "Session" },
    { key: "orb/palettes", label: "Palettes" },
  ],
  "elements-thinking-indicator": [
    { key: "thinking-indicator", label: "Default" },
    { key: "thinking-indicator/timer", label: "Timer" },
  ],
  "tooltip-icon-button": [
    { key: "tooltip-icon-button", label: "Default" },
    { key: "tooltip-icon-button/destructive", label: "Destructive" },
  ],
  logos: [
    { key: "logos", label: "Default" },
    { key: "logos/small", label: "Small" },
    { key: "logos/labels", label: "Labels" },
    { key: "logos/tinted", label: "Tinted" },
  ],
  "eve-ask-question": [{ key: "eve-ask-question" }],
  "elements-collapsible-root": [{ key: "elements-collapsible-root" }],
  "elements-surfaces": [{ key: "elements-surfaces" }],
  "elements-context-display": [{ key: "elements-context-display" }],
  "elements-directive-text": [{ key: "elements-directive-text" }],
  "elements-generative-markdown": [{ key: "elements-generative-markdown" }],
  "elements-mermaid-diagram": [{ key: "elements-mermaid-diagram" }],
  "elements-reasoning": [{ key: "elements-reasoning" }],
  "elements-shiki-highlighter": [{ key: "elements-shiki-highlighter" }],
  "elements-model-picker": [{ key: "model-selector/static" }],
  "elements-reasoning-panel": [{ key: "reasoning/static" }],
  "elements-trace": [
    { key: "elements-trace", label: "Default" },
    { key: "elements-trace/failed", label: "Failed" },
    { key: "elements-trace/error", label: "Stack trace" },
  ],
  // atif-ui's Waterfall, demoed on its sample traces in `demos/atif-ui.tsx`.
  "atif-ui-waterfall": [
    { key: "atif-ui-waterfall", label: "Default" },
    { key: "atif-ui-waterfall/failed", label: "Failed" },
  ],
  // A primitive's demo is the Library's own, `demos/primitives/<slug>.tsx`.
  "primitive-action-bar": [{ key: "primitive-action-bar" }],
  "primitive-assistant-modal": [{ key: "primitive-assistant-modal" }],
  "primitive-attachment": [{ key: "primitive-attachment" }],
  "primitive-branch-picker": [{ key: "primitive-branch-picker" }],
  "primitive-chain-of-thought": [{ key: "primitive-chain-of-thought" }],
  "primitive-composer": [{ key: "primitive-composer" }],
  "primitive-error": [{ key: "primitive-error" }],
  "primitive-message": [{ key: "primitive-message" }],
  "primitive-selection-toolbar": [{ key: "primitive-selection-toolbar" }],
  "primitive-suggestion": [{ key: "primitive-suggestion" }],
  "primitive-thread-list": [{ key: "primitive-thread-list" }],
  "primitive-thread": [{ key: "primitive-thread" }],
};
