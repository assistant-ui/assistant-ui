import {
  generativeUiThemeVars,
  generativeUiVocabularyCss,
} from "@assistant-ui/ui/lib/generative-ui-vocabulary-css.ts";
import type { Registry } from "../../schema";

export const elements: Registry["items"] = [
  {
    name: "elements-model-picker",
    type: "registry:component",
    title: "Model picker",
    description:
      "The full list rather than the rail: grouped by family, priced, with what each one can do.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/model-picker.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/model-picker.tsx",
      },
    ],
  },
  {
    name: "elements-surfaces",
    type: "registry:component",
    title: "Elements Surfaces",
    description:
      "Shared design language for the elements family: surface, ink, and motion class recipes plus the shimmer utility.",
    dependencies: ["tw-shimmer@^0.4.14"],
    files: [
      {
        path: "elements/surfaces.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/surfaces.tsx",
      },
      {
        path: "utils/useIsomorphicLayoutEffect.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/useIsomorphicLayoutEffect.ts",
      },
    ],
    css: {
      '@import "tw-shimmer"': {},
    },
  },
  {
    name: "elements-reasoning-panel",
    type: "registry:component",
    title: "Reasoning panel",
    description:
      "A collapsible trace that streams reasoning steps along a timeline, then settles into a summary.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
    ],
    files: [
      {
        path: "elements/reasoning-panel.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/reasoning-panel.tsx",
      },
    ],
  },
  {
    name: "elements-collapsible-root",
    type: "registry:component",
    title: "Collapsible Root",
    description: "Ref-bearing disclosure root for assistant-ui components.",
    dependencies: ["@base-ui/react"],
    files: [
      {
        path: "elements/collapsible-root.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/collapsible-root.tsx",
      },
    ],
  },
  {
    name: "elements-range",
    type: "registry:component",
    title: "Elements Range",
    description:
      "Range normalization for the elements family: clamping a caller's counts, indexes, and shares to what the element can render.",
    files: [
      {
        path: "utils/range.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/range.ts",
      },
    ],
  },
  {
    name: "elements-loading-state",
    type: "registry:component",
    title: "Loading state",
    description:
      "A pixel matrix that keeps time while the model has nothing to show yet.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/loading-state.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/loading-state.tsx",
      },
    ],
  },
  {
    name: "elements-thinking-indicator",
    type: "registry:component",
    title: "Thinking indicator",
    description:
      "A live status line that names what the agent is doing right now, with elapsed time.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/thinking-indicator.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/thinking-indicator.tsx",
      },
    ],
  },
  {
    name: "elements-streaming-text",
    type: "registry:component",
    title: "Streaming text",
    description:
      "Tokens arrive softly: the newest words land in blue and settle into ink.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/streaming-text.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/streaming-text.tsx",
      },
    ],
  },
  {
    name: "elements-typing-indicator",
    type: "registry:component",
    title: "Typing indicator",
    description:
      "The classic three dots, tuned to read as presence rather than noise.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/typing-indicator.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/typing-indicator.tsx",
      },
    ],
  },
  {
    name: "elements-reasoning-effort",
    type: "registry:component",
    title: "Reasoning effort",
    description:
      "How hard to think, and how much of that budget the run actually spent.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/reasoning-effort.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/reasoning-effort.tsx",
      },
    ],
  },
  {
    name: "elements-guardrail-notice",
    type: "registry:component",
    title: "Guardrail notice",
    description:
      "A refusal in its own shape, with the nearest thing it can do instead.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/guardrail-notice.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/guardrail-notice.tsx",
      },
    ],
  },
  {
    name: "elements-message-pair",
    type: "registry:component",
    title: "Message pair",
    description:
      "A user bubble and a streaming assistant reply, with actions that appear on hover.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/message-pair.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/message-pair.tsx",
      },
    ],
  },
  {
    name: "elements-message-branches",
    type: "registry:component",
    title: "Message branches",
    description:
      "Navigate between regenerated versions of the same answer without losing your place.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/message-branches.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/message-branches.tsx",
      },
    ],
  },
  {
    name: "elements-message-actions",
    type: "registry:component",
    title: "Message actions",
    description:
      "Copy, rate, and regenerate. Each action confirms itself with a small state change.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/message-actions.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/message-actions.tsx",
      },
    ],
  },
  {
    name: "elements-error-state",
    type: "registry:component",
    title: "Error state",
    description:
      "A quiet failure banner with a retry path, not a modal in your face.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/error-state.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/error-state.tsx",
      },
    ],
  },
  {
    name: "elements-message-queue",
    type: "registry:component",
    title: "Message queue",
    description:
      "Turns you typed while a run was in flight, stacked and cancelable until it finishes.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/message-queue.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/message-queue.tsx",
      },
    ],
  },
  {
    name: "elements-edit-message",
    type: "registry:component",
    title: "Edit a sent message",
    description:
      "Rewrite a turn in place as a new branch, told up front how many replies stay behind on the old one.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/edit-message.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/edit-message.tsx",
      },
    ],
  },
  {
    name: "elements-feedback-dialog",
    type: "registry:component",
    title: "Feedback dialog",
    description:
      "A thumbs-down that asks why, so the signal arrives with a reason attached.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/feedback-dialog.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/feedback-dialog.tsx",
      },
    ],
  },
  {
    name: "elements-stopped-run",
    type: "registry:component",
    title: "Stopped run",
    description:
      "You pressed stop. The half-written answer stays, and continuing is one tap away.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/stopped-run.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/stopped-run.tsx",
      },
    ],
  },
  {
    name: "elements-day-separator",
    type: "registry:component",
    title: "Timestamps",
    description: "Chronology in a long thread: days marked, times on hover.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/day-separator.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/day-separator.tsx",
      },
    ],
  },
  {
    name: "elements-speaker-identity",
    type: "registry:component",
    title: "Speaker identity",
    description:
      "Who is talking, once a thread holds more than a user and one model.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/speaker-identity.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/speaker-identity.tsx",
      },
    ],
  },
  {
    name: "elements-regenerate-menu",
    type: "registry:component",
    title: "Regenerate with",
    description:
      "Fork the same turn to a different model instead of rolling the same dice.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/regenerate-menu.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/regenerate-menu.tsx",
      },
    ],
  },
  {
    name: "elements-confidence-marker",
    type: "registry:component",
    title: "Confidence",
    description:
      "Which claims came from a source, which were inferred, and which are guesses.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/confidence-marker.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/confidence-marker.tsx",
      },
    ],
  },
  {
    name: "elements-tool-call",
    type: "registry:component",
    title: "Tool call",
    description:
      "One tool invocation with its request and result tucked behind a disclosure.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
    ],
    files: [
      {
        path: "elements/tool-call.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/tool-call.tsx",
      },
    ],
  },
  {
    name: "elements-run-activity",
    type: "registry:component",
    title: "Run activity",
    description:
      "Ordered commentary and tools, with a live summary and a final answer that stays visible.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
    ],
    files: [
      {
        path: "elements/run-activity.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/run-activity.tsx",
      },
    ],
  },
  {
    name: "elements-tool-timeline",
    type: "registry:component",
    title: "Tool timeline",
    description:
      "A whole working session summarized as verbs, targets, and file stats.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
    ],
    files: [
      {
        path: "elements/tool-timeline.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/tool-timeline.tsx",
      },
    ],
  },
  {
    name: "elements-terminal-block",
    type: "registry:component",
    title: "Terminal block",
    description:
      "Command output that streams line by line and ends with an exit status.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
      "https://r.assistant-ui.com/base/use-copy-to-clipboard.json",
    ],
    files: [
      {
        path: "elements/terminal-block.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/terminal-block.tsx",
      },
    ],
  },
  {
    name: "elements-code-diff",
    type: "registry:component",
    title: "Code diff",
    description:
      "A unified diff with tinted additions and removals, sized for chat.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/code-diff.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/code-diff.tsx",
      },
    ],
  },
  {
    name: "elements-reviewable-diff",
    type: "registry:component",
    title: "Reviewable diff",
    description:
      "The same diff, but each hunk is a decision: keep it, discard it, apply what survived.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-code-diff.json",
    ],
    files: [
      {
        path: "elements/reviewable-diff.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/reviewable-diff.tsx",
      },
    ],
  },
  {
    name: "elements-file-tree",
    type: "registry:component",
    title: "File tree",
    description:
      "Everything a run touched, as a tree, with the churn spelled out per file.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/file-tree.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/file-tree.tsx",
      },
    ],
  },
  {
    name: "elements-elicitation-form",
    type: "registry:component",
    title: "Elicitation form",
    description:
      "A server pausing mid-tool-call to ask you for the fields it still needs.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-receipt-focus.json",
    ],
    files: [
      {
        path: "elements/elicitation-form.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/elicitation-form.tsx",
      },
    ],
  },
  {
    name: "elements-receipt-focus",
    type: "registry:component",
    title: "Receipt focus",
    description:
      "Keeps focus on a receipt when the focused answer is replaced.",
    files: [
      {
        path: "elements/receipt-focus.ts",
        type: "registry:component",
        target: "components/assistant-ui/elements/receipt-focus.ts",
      },
      {
        path: "utils/useIsomorphicLayoutEffect.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/useIsomorphicLayoutEffect.ts",
      },
    ],
  },
  {
    name: "elements-mcp-server-panel",
    type: "registry:component",
    title: "Server panel",
    description:
      "Which servers are connected, what each one brought, and which is still waiting on you.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/mcp-server-panel.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/mcp-server-panel.tsx",
      },
    ],
  },
  {
    name: "elements-tool-error",
    type: "registry:component",
    title: "Tool failure",
    description:
      "One call failed. The error, the attempt count, and a retry that doesn't restart the turn.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/tool-error.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/tool-error.tsx",
      },
    ],
  },
  {
    name: "elements-permission-grant",
    type: "registry:component",
    title: "Permission grant",
    description:
      "Granting a capability rather than approving one action, with the reach spelled out.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-receipt-focus.json",
    ],
    files: [
      {
        path: "elements/permission-grant.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/permission-grant.tsx",
      },
    ],
  },
  {
    name: "elements-computer-use",
    type: "registry:component",
    title: "Computer use",
    description:
      "The screen the agent is driving, with a cursor trail and what it is doing right now.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/computer-use.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/computer-use.tsx",
      },
    ],
  },
  {
    name: "elements-code-runner",
    type: "registry:component",
    title: "Code runner",
    description:
      "A snippet with a run button, and the output it produced attached below it.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/code-runner.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/code-runner.tsx",
      },
    ],
  },
  {
    name: "elements-web-search",
    type: "registry:component",
    title: "Web search",
    description:
      "A search query and its results landing one by one as the agent reads.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/web-search.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/web-search.tsx",
      },
    ],
  },
  {
    name: "elements-inline-citation",
    type: "registry:component",
    title: "Inline citation",
    description:
      "Numbered references inside a sentence, each with a hover preview of its source.",
    dependencies: ["@base-ui/react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-href.json",
    ],
    files: [
      {
        path: "elements/inline-citation.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/inline-citation.tsx",
      },
    ],
  },
  {
    name: "elements-href",
    type: "registry:component",
    title: "Elements Href",
    description:
      "Link safety for the elements family: reducing a model's or a tool's URL to a target a browser can follow without running script, and deciding which URLs may load before the user acts.",
    files: [
      {
        path: "utils/href.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/href.ts",
      },
    ],
  },
  {
    name: "elements-link-preview",
    type: "registry:component",
    title: "Link preview",
    description:
      "A returned URL unfurled into a card with enough context to decide whether to open it.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-href.json",
    ],
    files: [
      {
        path: "elements/link-preview.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/link-preview.tsx",
      },
    ],
  },
  {
    name: "elements-image-generation",
    type: "registry:component",
    title: "Image generation",
    description:
      "A dot grid holds the frame while the image resolves out of a blur.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/image-generation.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/image-generation.tsx",
      },
    ],
  },
  {
    name: "elements-image-gallery",
    type: "registry:component",
    title: "Image gallery",
    description:
      "A compact grid of returned images that opens each one in a shared lightbox.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-href.json",
      "https://r.assistant-ui.com/base/elements-range.json",
      "dialog",
    ],
    files: [
      {
        path: "elements/image-gallery.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/image-gallery.tsx",
      },
    ],
  },
  {
    name: "elements-retrieval-chunks",
    type: "registry:component",
    title: "Retrieval chunks",
    description:
      "The passages a retrieval answer stands on, scored, before the answer itself arrives.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/retrieval-chunks.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/retrieval-chunks.tsx",
      },
    ],
  },
  {
    name: "elements-document-reference",
    type: "registry:component",
    title: "Document reference",
    description:
      "A document the answer leans on, with the quoted passage and the page to jump to.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/document-reference.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/document-reference.tsx",
      },
    ],
  },
  {
    name: "elements-memory-chips",
    type: "registry:component",
    title: "Memory",
    description:
      "What it now remembers about you, written during the turn and removable.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/memory-chips.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/memory-chips.tsx",
      },
    ],
  },
  {
    name: "elements-research-report",
    type: "registry:component",
    title: "Research report",
    description:
      "An outline that fills in section by section, each carrying the sources behind it.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/research-report.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/research-report.tsx",
      },
    ],
  },
  {
    name: "elements-map-answer",
    type: "registry:component",
    title: "Map",
    description:
      "A location answer: pins, a route between them, and the list they came from.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/map-answer.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/map-answer.tsx",
      },
    ],
  },
  {
    name: "elements-geo-map",
    type: "registry:component",
    title: "Geo map",
    description:
      "Places and routes on a real tiled map, with an accessible list of every place.",
    dependencies: ["leaflet"],
    devDependencies: ["@types/leaflet"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/geo-map.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/geo-map.tsx",
      },
    ],
  },
  {
    name: "elements-data-table",
    type: "registry:component",
    title: "Data table",
    description:
      "A tool's rows and columns with formatting, sorting, and a card layout in narrow columns.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-href.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/data-table.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/data-table.tsx",
      },
    ],
  },
  {
    name: "elements-number-ticker",
    type: "registry:component",
    title: "Number ticker",
    description: "Digits that roll into place as a count updates in real time.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/number-ticker.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/number-ticker.tsx",
      },
    ],
  },
  {
    name: "elements-chart",
    type: "registry:component",
    title: "Chart",
    description:
      "Area, line, and bars, with points landing one at a time as the series streams in.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/chart.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/chart.tsx",
      },
    ],
  },
  {
    name: "elements-media-player",
    type: "registry:component",
    title: "Media player",
    description:
      "Audio and video a tool returned, played inline without leaving the thread.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-href.json",
    ],
    files: [
      {
        path: "elements/media-player.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/media-player.tsx",
      },
    ],
  },
  {
    name: "elements-web-preview",
    type: "registry:component",
    title: "Web preview",
    description:
      "Chrome for a sandboxed preview: a URL bar, reload, and open-in-new around a frame you isolate.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/web-preview.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/web-preview.tsx",
      },
    ],
  },
  {
    name: "elements-diagram",
    type: "registry:component",
    title: "Diagram",
    description:
      "A drawn answer with zoom, reset, and a full-bleed view; you hand it the rendered graphic.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/diagram.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/diagram.tsx",
      },
    ],
  },
  {
    name: "elements-flow-graph",
    type: "registry:component",
    title: "Flow graph",
    description:
      "Work as a graph rather than a list: branches that fan out and rejoin.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/flow-graph.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/flow-graph.tsx",
      },
    ],
  },
  {
    name: "elements-activity-graph",
    type: "registry:component",
    title: "Activity graph",
    description:
      "A half-year of runs as a calendar of cells, dense where the work was.",
    dependencies: ["heat-graph@^0.0.26"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/activity-graph.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/activity-graph.tsx",
      },
    ],
  },
  {
    name: "elements-math-block",
    type: "registry:component",
    title: "Math",
    description:
      "Rendered expressions with the working shown, one step at a time.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/math-block.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/math-block.tsx",
      },
    ],
  },
  {
    name: "elements-spec-sheet",
    type: "registry:component",
    title: "Spec sheet",
    description:
      "The most common structured answer after a table: one object, labeled.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/spec-sheet.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/spec-sheet.tsx",
      },
    ],
  },
  {
    name: "elements-comparison-card",
    type: "registry:component",
    title: "Comparison",
    description:
      "Two options weighed side by side, with the pick named and argued.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/comparison-card.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/comparison-card.tsx",
      },
    ],
  },
  {
    name: "elements-timeline",
    type: "registry:component",
    title: "Timeline",
    description:
      "Events on a time axis, with what already happened and what is still coming.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/timeline.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/timeline.tsx",
      },
    ],
  },
  {
    name: "elements-job-progress",
    type: "registry:component",
    title: "Long job",
    description:
      "Work measured in minutes: weighted stages, an ETA, and a way out.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/job-progress.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/job-progress.tsx",
      },
    ],
  },
  {
    name: "elements-score-breakdown",
    type: "registry:component",
    title: "Score breakdown",
    description:
      "A verdict with its arithmetic shown: criteria, weights, and what pulled it down.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/score-breakdown.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/score-breakdown.tsx",
      },
    ],
  },
  {
    name: "elements-agent-plan",
    type: "registry:component",
    title: "Agent plan",
    description:
      "A checklist the agent works through, with progress you can glance.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/agent-plan.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/agent-plan.tsx",
      },
    ],
  },
  {
    name: "elements-subagent-list",
    type: "registry:component",
    title: "Subagent list",
    description:
      "Parallel workers with their own progress, models, and completions.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/subagent-list.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/subagent-list.tsx",
      },
    ],
  },
  {
    name: "task-card",
    type: "registry:component",
    title: "Task card",
    description:
      "A runtime task card with nested transcripts, timing, results, and grouped task lanes.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-task-card.json",
      "https://r.assistant-ui.com/base/elements-task.json",
      "https://r.assistant-ui.com/base/markdown-text.json",
      "https://r.assistant-ui.com/base/tool-fallback.json",
    ],
    files: [
      {
        path: "elements/task-card.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/task-card.aui.tsx",
      },
    ],
  },
  {
    name: "tool-fallback",
    type: "registry:component",
    title: "Tool Fallback",
    description: "Default renderer for tool calls that have no dedicated UI.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "lucide-react",
      "tw-shimmer@^0.4.14",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
      "button",
      "textarea",
    ],
    files: [
      {
        path: "elements/tool-fallback.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/tool-fallback.aui.tsx",
      },
    ],
    css: {
      '@import "tw-shimmer"': {},
      '@custom-variant data-open (&:where([data-state="open"], [data-open]:not([data-open="false"])))':
        {},
      '@custom-variant data-closed (&:where([data-state="closed"], [data-closed]:not([data-closed="false"])))':
        {},
      "@keyframes collapsible-down": {
        from: {
          height: "0",
        },
        to: {
          height:
            "var(--radix-collapsible-content-height, var(--collapsible-panel-height, auto))",
        },
      },
      "@keyframes collapsible-up": {
        from: {
          height:
            "var(--radix-collapsible-content-height, var(--collapsible-panel-height, auto))",
        },
        to: {
          height: "0",
        },
      },
    },
  },
  {
    name: "markdown-text",
    type: "registry:component",
    title: "Markdown Text",
    description:
      "Render assistant markdown with headings, lists, links, and code blocks.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "@assistant-ui/react-markdown@^0.14.26",
      "lucide-react",
      "remark-gfm",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/tooltip-icon-button.json",
      "https://r.assistant-ui.com/base/use-copy-to-clipboard.json",
    ],
    files: [
      {
        path: "elements/markdown-text.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/markdown-text.tsx",
      },
    ],
  },
  {
    name: "tooltip-icon-button",
    type: "registry:component",
    title: "Tooltip Icon Button",
    description:
      "Icon button with an accessible tooltip label, shared across the assistant UI components.",
    registryDependencies: ["tooltip", "button"],
    files: [
      {
        path: "elements/tooltip-icon-button.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/tooltip-icon-button.tsx",
      },
    ],
  },
  {
    name: "elements-task",
    type: "registry:component",
    title: "Elements Task",
    description:
      "Shared task state, labels, timing, and elapsed time for task elements.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    files: [
      {
        path: "utils/task.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/task.ts",
      },
      {
        path: "utils/useIsomorphicLayoutEffect.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/useIsomorphicLayoutEffect.ts",
      },
    ],
  },
  {
    name: "elements-task-card",
    type: "registry:component",
    title: "Task card",
    description:
      "A delegated task with its state, timing, result, and transcript in one card.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/task-card.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/task-card.tsx",
      },
    ],
  },
  {
    name: "agent-status",
    type: "registry:component",
    title: "Agent status",
    description:
      "A runtime task summary chip with an optional tray for every task in the thread.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-agent-status.json",
      "https://r.assistant-ui.com/base/elements-task-card.json",
      "https://r.assistant-ui.com/base/elements-task.json",
      "popover",
    ],
    files: [
      {
        path: "elements/agent-status.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/agent-status.aui.tsx",
      },
    ],
  },
  {
    name: "elements-agent-status",
    type: "registry:component",
    title: "Agent status",
    description:
      "One pill that always answers: what is it doing, and for how long.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/agent-status.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/agent-status.tsx",
      },
    ],
  },
  {
    name: "elements-approval-card",
    type: "registry:component",
    title: "Approval card",
    description:
      "Human in the loop: the agent asks before it runs anything with side effects.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-receipt-focus.json",
    ],
    files: [
      {
        path: "elements/approval-card.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/approval-card.tsx",
      },
    ],
  },
  {
    name: "elements-option-list",
    type: "registry:component",
    title: "Option list",
    description:
      "The agent asks a question with a few answers; the pick returns to it and stays as a receipt.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
      "https://r.assistant-ui.com/base/elements-receipt-focus.json",
    ],
    files: [
      {
        path: "elements/option-list.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/option-list.tsx",
      },
    ],
  },
  {
    name: "elements-question-flow",
    type: "registry:component",
    title: "Question flow",
    description:
      "A few short questions asked one at a time, answered together and kept as a receipt.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-option-list.json",
      "https://r.assistant-ui.com/base/elements-receipt-focus.json",
    ],
    files: [
      {
        path: "elements/question-flow.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/question-flow.tsx",
      },
    ],
  },
  {
    name: "elements-recommendation-card",
    type: "registry:component",
    title: "Recommendation card",
    description:
      "The agent proposes a change with its confidence, and waits for a yes.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-receipt-focus.json",
    ],
    files: [
      {
        path: "elements/recommendation-card.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/recommendation-card.tsx",
      },
    ],
  },
  {
    name: "elements-artifact-card",
    type: "registry:component",
    title: "Artifact card",
    description:
      "A generated document as a tangible object, written live and versioned.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/artifact-card.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/artifact-card.tsx",
      },
    ],
  },
  {
    name: "elements-todo-list",
    type: "registry:component",
    title: "Todo list",
    description:
      "The agent's own working list, rewritten mid-run as it discovers what else is needed.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/todo-list.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/todo-list.tsx",
      },
    ],
  },
  {
    name: "elements-agent-card",
    type: "registry:component",
    title: "Agent card",
    description:
      "Who you are about to talk to: its skills, its model, and the endpoint behind it.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/agent-card.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/agent-card.tsx",
      },
    ],
  },
  {
    name: "elements-agent-handoff",
    type: "registry:component",
    title: "Handoff",
    description:
      "Control passing between agents, with the reason and what came along.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/agent-handoff.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/agent-handoff.tsx",
      },
    ],
  },
  {
    name: "elements-background-inbox",
    type: "registry:component",
    title: "Background runs",
    description:
      "Work still going somewhere else, and the results waiting to be collected.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/background-inbox.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/background-inbox.tsx",
      },
    ],
  },
  {
    name: "elements-checkpoint-history",
    type: "registry:component",
    title: "Checkpoints",
    description:
      "Points you can fall back to, with what each one would give back.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/checkpoint-history.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/checkpoint-history.tsx",
      },
    ],
  },
  {
    name: "elements-schedule-card",
    type: "registry:component",
    title: "Schedule",
    description:
      "A run that repeats on its own, with its cadence and how it has been doing.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/schedule-card.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/schedule-card.tsx",
      },
    ],
  },
  {
    name: "elements-trace-waterfall",
    type: "registry:component",
    title: "Trace waterfall",
    description:
      "Every span in a run on one time axis, nested, so you can see where it actually went.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/trace-waterfall.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/trace-waterfall.tsx",
      },
    ],
  },
  {
    name: "elements-cost-meter",
    type: "registry:component",
    title: "Cost meter",
    description:
      "What the run spent, split by model, against the session total.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
      "https://r.assistant-ui.com/base/elements-tokens.json",
    ],
    files: [
      {
        path: "elements/cost-meter.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/cost-meter.tsx",
      },
    ],
  },
  {
    name: "elements-tokens",
    type: "registry:component",
    title: "Elements Tokens",
    description:
      "Token count formatting for the elements family: a count in the unit that keeps it short, such as 48.2k or 912.5M.",
    files: [
      {
        path: "utils/tokens.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/tokens.ts",
      },
    ],
  },
  {
    name: "elements-quota-banner",
    type: "registry:component",
    title: "Quota",
    description:
      "How much is left, when it comes back, and the way to get more.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/quota-banner.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/quota-banner.tsx",
      },
    ],
  },
  {
    name: "elements-composer",
    type: "registry:component",
    title: "Composer",
    description:
      "The unified input: attachments, commands, mentions, models, voice, and context in one surface.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/composer.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/composer.tsx",
      },
    ],
  },
  {
    name: "elements-draft-restore",
    type: "registry:component",
    title: "Draft restore",
    description:
      "Come back to a thread and the sentence you never sent is still waiting.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/draft-restore.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/draft-restore.tsx",
      },
    ],
  },
  {
    name: "elements-context-breakdown",
    type: "registry:component",
    title: "Context breakdown",
    description:
      "Where the window actually went: prompt, tools, files, conversation, and what's left.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/context-breakdown.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/context-breakdown.tsx",
      },
    ],
  },
  {
    name: "elements-prompt-library",
    type: "registry:component",
    title: "Prompt library",
    description:
      "Prompts you saved, searchable, with their variables shown before you insert one.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/prompt-library.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/prompt-library.tsx",
      },
    ],
  },
  {
    name: "elements-command-palette",
    type: "registry:component",
    title: "Command palette",
    description:
      "Everything the app can do, one keystroke away and grouped by where it acts.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/command-palette.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/command-palette.tsx",
      },
    ],
  },
  {
    name: "voice-conversation",
    type: "registry:component",
    title: "Voice conversation",
    description:
      "The live call screen bound to the thread's voice session: orb, caption, transcript, mute, and end call.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-voice-conversation.json",
    ],
    files: [
      {
        path: "elements/voice-conversation.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/voice-conversation.aui.tsx",
      },
    ],
  },
  {
    name: "elements-voice-conversation",
    type: "registry:component",
    title: "Voice conversation",
    description:
      "A live call: the orb tracks your voice, the caption names the turn, the transcript follows.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/voice-conversation.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/voice-conversation.tsx",
      },
    ],
  },
  {
    name: "elements-read-aloud",
    type: "registry:component",
    title: "Read aloud",
    description:
      "An answer played back, the spoken word lit as it goes, speed under your thumb.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/read-aloud.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/read-aloud.tsx",
      },
    ],
  },
  {
    name: "elements-chat-panel",
    type: "registry:component",
    title: "Chat panel",
    description:
      "The whole family working together: a message, a pause, a streamed reply.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/chat-panel.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/chat-panel.tsx",
      },
    ],
  },
  {
    name: "elements-empty-state",
    type: "registry:component",
    title: "Empty state",
    description:
      "The first screen: a greeting, three ways in, and the composer front and center.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/empty-state.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/empty-state.tsx",
      },
    ],
  },
  {
    name: "elements-scroll-anchor",
    type: "registry:component",
    title: "Scroll anchor",
    description:
      "Streaming never steals your scroll position; a pill offers the way back down.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/scroll-anchor.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/scroll-anchor.tsx",
      },
    ],
  },
  {
    name: "elements-canvas-split",
    type: "registry:component",
    title: "Canvas",
    description:
      "The thread steps aside and the document takes the room, still being written as you read.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/canvas-split.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/canvas-split.tsx",
      },
    ],
  },
  {
    name: "elements-connection-state",
    type: "registry:component",
    title: "Connection state",
    description:
      "The socket drops, the run keeps going on the server, and the stream is picked back up.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/connection-state.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/connection-state.tsx",
      },
    ],
  },
  {
    name: "elements-shared-conversation",
    type: "registry:component",
    title: "Shared conversation",
    description:
      "A read-only transcript someone sent you, with a way to pick it up yourself.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/shared-conversation.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/shared-conversation.tsx",
      },
    ],
  },
  {
    name: "elements-conversation-search",
    type: "registry:component",
    title: "Search in conversation",
    description:
      "Find inside a long thread, with every hit marked down the scrollbar.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/conversation-search.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/conversation-search.tsx",
      },
    ],
  },
  {
    name: "elements-thread-search",
    type: "registry:component",
    title: "Thread search",
    description:
      "History you can actually get back into: pinned first, then grouped by when.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/thread-search.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/thread-search.tsx",
      },
    ],
  },
  {
    name: "elements-launcher-bubble",
    type: "registry:component",
    title: "Launcher",
    description: "The floating entry point, and the panel it opens into.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/launcher-bubble.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/launcher-bubble.tsx",
      },
    ],
  },
  {
    name: "elements-settings-panel",
    type: "registry:component",
    title: "Settings",
    description:
      "Model, system prompt, temperature, and what the assistant is allowed to do.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/settings-panel.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/settings-panel.tsx",
      },
    ],
  },
  {
    name: "elements-onboarding",
    type: "registry:component",
    title: "Onboarding",
    description:
      "First run: three moves that teach what this assistant is actually for.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/onboarding.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/onboarding.tsx",
      },
    ],
  },
  {
    name: "elements-mobile-composer",
    type: "registry:component",
    title: "Mobile composer",
    description:
      "The bottom sheet: keyboard-aware, quick actions above, thumb-sized targets.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/mobile-composer.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/mobile-composer.tsx",
      },
    ],
  },
  {
    name: "thread",
    type: "registry:component",
    title: "Thread",
    description:
      "Chat container with message list, composer, auto scroll, and accessibility built in.",
    dependencies: ["@assistant-ui/react@^0.15.38", "lucide-react"],
    registryDependencies: [
      "button",
      "skeleton",
      "https://r.assistant-ui.com/base/attachment.json",
      "https://r.assistant-ui.com/base/file.json",
      "https://r.assistant-ui.com/base/follow-up-suggestions.json",
      "https://r.assistant-ui.com/base/image.json",
      "https://r.assistant-ui.com/base/markdown-text.json",
      "https://r.assistant-ui.com/base/reasoning.json",
      "https://r.assistant-ui.com/base/tooltip-icon-button.json",
      "https://r.assistant-ui.com/base/tool-fallback.json",
      "https://r.assistant-ui.com/base/tool-group.json",
    ],
    files: [
      {
        path: "elements/thread.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/thread.aui.tsx",
      },
    ],
  },
  {
    name: "tool-group",
    type: "registry:component",
    title: "Tool Group",
    description: "Collapsible wrapper around consecutive tool calls.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "lucide-react",
      "class-variance-authority",
      "tw-shimmer@^0.4.14",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
    ],
    files: [
      {
        path: "elements/tool-group.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/tool-group.aui.tsx",
      },
    ],
    css: {
      '@import "tw-shimmer"': {},
      '@custom-variant data-open (&:where([data-state="open"], [data-open]:not([data-open="false"])))':
        {},
      '@custom-variant data-closed (&:where([data-state="closed"], [data-closed]:not([data-closed="false"])))':
        {},
      "@keyframes collapsible-down": {
        from: {
          height: "0",
        },
        to: {
          height:
            "var(--radix-collapsible-content-height, var(--collapsible-panel-height, auto))",
        },
      },
      "@keyframes collapsible-up": {
        from: {
          height:
            "var(--radix-collapsible-content-height, var(--collapsible-panel-height, auto))",
        },
        to: {
          height: "0",
        },
      },
    },
  },
  {
    name: "reasoning",
    type: "registry:component",
    title: "Reasoning",
    description:
      "Collapsible panel for assistant reasoning and thinking content.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-reasoning.json",
      "https://r.assistant-ui.com/base/markdown-text.json",
    ],
    files: [
      {
        path: "elements/reasoning.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/reasoning.aui.tsx",
      },
    ],
  },
  {
    name: "elements-reasoning",
    type: "registry:component",
    title: "Reasoning Panel",
    description:
      "The props-driven reasoning disclosure: streaming preview, fades, and variants, no runtime required.",
    dependencies: [
      "lucide-react",
      "class-variance-authority",
      "tw-shimmer@^0.4.14",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
    ],
    files: [
      {
        path: "elements/reasoning.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/reasoning.tsx",
      },
      {
        path: "utils/useIsomorphicLayoutEffect.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/useIsomorphicLayoutEffect.ts",
      },
    ],
    css: {
      '@import "tw-shimmer"': {},
      '@custom-variant data-open (&:where([data-state="open"], [data-open]:not([data-open="false"])))':
        {},
      '@custom-variant data-closed (&:where([data-state="closed"], [data-closed]:not([data-closed="false"])))':
        {},
      "@keyframes collapsible-down": {
        from: {
          height: "0",
        },
        to: {
          height:
            "var(--radix-collapsible-content-height, var(--collapsible-panel-height, auto))",
        },
      },
      "@keyframes collapsible-up": {
        from: {
          height:
            "var(--radix-collapsible-content-height, var(--collapsible-panel-height, auto))",
        },
        to: {
          height: "0",
        },
      },
    },
  },
  {
    name: "image",
    type: "registry:component",
    title: "Image",
    description:
      "Display image parts with preview, loading states, and a fullscreen dialog.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "lucide-react",
      "class-variance-authority",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-href.json",
    ],
    files: [
      {
        path: "elements/image.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/image.tsx",
      },
    ],
  },
  {
    name: "follow-up-suggestions",
    type: "registry:component",
    title: "Follow Up Suggestions",
    description:
      "Prompt chips rendered from runtime generated follow up suggestions.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    files: [
      {
        path: "elements/follow-up-suggestions.aui.tsx",
        type: "registry:component",
        target:
          "components/assistant-ui/elements/follow-up-suggestions.aui.tsx",
      },
    ],
  },
  {
    name: "file",
    type: "registry:component",
    title: "File",
    description:
      "Display file parts with icon, name, size, and a download button, playing audio and video inline.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "lucide-react",
      "class-variance-authority",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-media-player.json",
    ],
    files: [
      {
        path: "elements/file.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/file.tsx",
      },
    ],
  },
  {
    name: "attachment",
    type: "registry:component",
    title: "Attachment",
    description:
      "Attach files from the composer and view them inside messages.",
    dependencies: ["@assistant-ui/react@^0.15.38", "lucide-react"],
    registryDependencies: [
      "dialog",
      "tooltip",
      "avatar",
      "https://r.assistant-ui.com/base/tooltip-icon-button.json",
      "https://r.assistant-ui.com/base/elements-attachment-state.json",
    ],
    files: [
      {
        path: "elements/attachment.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/attachment.aui.tsx",
      },
    ],
  },
  {
    name: "elements-attachment-state",
    type: "registry:component",
    title: "Elements Attachment State",
    description: "Shared attachment status and preview state.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/use-attachment-src.json",
    ],
    files: [
      {
        path: "elements/attachment-state.ts",
        type: "registry:component",
        target: "components/assistant-ui/elements/attachment-state.ts",
      },
    ],
  },
  {
    name: "assistant-modal",
    type: "registry:component",
    title: "Assistant Modal",
    description:
      "Floating chat bubble for support widgets and help desks, with a thread list and a resizable window.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "lucide-react",
      "@base-ui/react",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/thread.json",
      "https://r.assistant-ui.com/base/thread-list.json",
      "https://r.assistant-ui.com/base/tooltip-icon-button.json",
      "https://r.assistant-ui.com/base/elements-modal-size.json",
    ],
    files: [
      {
        path: "elements/assistant-modal.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/assistant-modal.aui.tsx",
      },
    ],
  },
  {
    name: "elements-modal-size",
    type: "registry:component",
    title: "Elements Modal Size",
    description: "Shared resizing and stored size for the assistant modal.",
    files: [
      {
        path: "utils/modal-size.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/modal-size.ts",
      },
    ],
  },
  {
    name: "thread-list",
    type: "registry:component",
    title: "Thread List",
    description:
      "Sidebar or dropdown for switching conversations, with search and active selection.",
    dependencies: ["@assistant-ui/react@^0.15.38", "lucide-react"],
    registryDependencies: ["button", "input", "skeleton"],
    files: [
      {
        path: "elements/thread-list.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/thread-list.aui.tsx",
      },
    ],
  },
  {
    name: "assistant-sidebar",
    type: "registry:component",
    title: "Assistant Sidebar",
    description:
      "Side panel chat for copilot experiences and inline assistance.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "resizable",
      "https://r.assistant-ui.com/base/thread.json",
    ],
    files: [
      {
        path: "elements/assistant-sidebar.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/assistant-sidebar.aui.tsx",
      },
    ],
  },
  {
    name: "elements-thread-list",
    type: "registry:component",
    title: "Thread list",
    description:
      "Conversation history with unread marks and actions that wait for hover.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/thread-list.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/thread-list.tsx",
      },
    ],
  },
  {
    name: "threadlist-sidebar",
    type: "registry:component",
    title: "Thread List Sidebar",
    description: "Sidebar shell that hosts the thread list beside a thread.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "sidebar",
      "https://r.assistant-ui.com/base/thread-list.json",
    ],
    files: [
      {
        path: "elements/threadlist-sidebar.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/threadlist-sidebar.aui.tsx",
      },
      {
        path: "icons/github.tsx",
        type: "registry:component",
        target: "components/icons/github.tsx",
      },
    ],
  },
  {
    name: "voice",
    type: "registry:component",
    title: "Voice",
    description:
      "Realtime voice session controls with connect, mute, and a status indicator.",
    dependencies: ["@assistant-ui/react@^0.15.38", "lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-voice.json",
      "button",
      "https://r.assistant-ui.com/base/tooltip-icon-button.json",
    ],
    files: [
      {
        path: "elements/voice.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/voice.aui.tsx",
      },
    ],
  },
  {
    name: "elements-voice",
    type: "registry:component",
    title: "Voice Orb",
    description:
      "The props-driven voice orb: five session states and four palettes, no runtime required.",
    files: [
      {
        path: "elements/voice.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/voice.tsx",
      },
    ],
  },
  {
    name: "message-timing",
    type: "registry:component",
    title: "Message Timing",
    description:
      "Badge with streaming stats: time to first token, total time, and tokens per second.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: ["tooltip"],
    files: [
      {
        path: "elements/message-timing.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/message-timing.aui.tsx",
      },
    ],
  },
  {
    name: "elements-message-timing",
    type: "registry:component",
    title: "Timing footer",
    description:
      "What the turn cost: time to first token, throughput, tokens, money.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/message-timing.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/message-timing.tsx",
      },
    ],
  },
  {
    name: "conversation-map",
    type: "registry:component",
    title: "Conversation Map",
    description:
      "Runtime-backed thread rail: a tick per turn, the turn being read marked and the ones on screen deepened, a hover preview, and a click that scrolls there.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-conversation-map.json",
    ],
    files: [
      {
        path: "elements/conversation-map.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/conversation-map.aui.tsx",
      },
    ],
  },
  {
    name: "elements-conversation-map",
    type: "registry:component",
    title: "Conversation map",
    description:
      "A rail of the whole thread: one tick per turn, the turn being read marked and the ones on screen deepened, and a hover preview of what it says.",
    dependencies: ["@base-ui/react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-range.json",
    ],
    files: [
      {
        path: "elements/conversation-map.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/conversation-map.tsx",
      },
    ],
  },
  {
    name: "context-display",
    type: "registry:component",
    title: "Context Display",
    description:
      "Token usage against a model's context window as a ring, bar, or text, with a hover popover.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "@assistant-ui/ai-sdk@^0.0.20",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-context-display.json",
    ],
    files: [
      {
        path: "elements/context-display.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/context-display.aui.tsx",
      },
    ],
  },
  {
    name: "elements-context-display",
    type: "registry:component",
    title: "Context Display Core",
    description:
      "The props-driven context usage display: ring, bar, and text presets with the usage popover, no runtime required.",
    registryDependencies: [
      "tooltip",
      "https://r.assistant-ui.com/base/elements-tokens.json",
      "https://r.assistant-ui.com/base/elements-context-usage.json",
      "https://r.assistant-ui.com/base/elements-context-display-state.json",
    ],
    files: [
      {
        path: "elements/context-display.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/context-display.tsx",
      },
    ],
  },
  {
    name: "elements-context-display-state",
    type: "registry:component",
    title: "Elements Context Display State",
    description: "Shared context display state and reset behavior.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-context-usage.json",
    ],
    files: [
      {
        path: "utils/context-display-state.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/context-display-state.ts",
      },
    ],
  },
  {
    name: "elements-context-usage",
    type: "registry:component",
    title: "Elements Context Usage",
    description: "Shared usage colors and segment labels for context displays.",
    files: [
      {
        path: "utils/context-usage.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/context-usage.ts",
      },
    ],
  },
  {
    name: "mcp-config",
    type: "registry:component",
    title: "MCP Config Dialog",
    description:
      "Dialog listing MCP connectors and custom servers, with OAuth and bearer auth controls.",
    dependencies: [
      "@assistant-ui/react-mcp@^0.1.29",
      "@assistant-ui/store@^0.3.25",
      "lucide-react",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/badge.json",
      "button",
      "dialog",
      "label",
      "separator",
      "https://r.assistant-ui.com/base/elements-mcp-config-state.json",
    ],
    files: [
      {
        path: "elements/mcp-config.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/mcp-config.aui.tsx",
      },
    ],
  },
  {
    name: "elements-mcp-config-state",
    type: "registry:component",
    title: "Elements MCP Config State",
    description: "Shared focus and announcement state for MCP config dialogs.",
    dependencies: [
      "@assistant-ui/react-mcp@^0.1.29",
      "@assistant-ui/store@^0.3.25",
    ],
    files: [
      {
        path: "utils/mcp-config-state.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/mcp-config-state.ts",
      },
    ],
  },
  {
    name: "elements-message-attachment",
    type: "registry:component",
    title: "Attachments in a message",
    description:
      "Files as received rather than staged: an image to open, a document with its page count.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-href.json",
    ],
    files: [
      {
        path: "elements/message-attachment.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/message-attachment.tsx",
      },
    ],
  },
  {
    name: "elements-suggestions",
    type: "registry:component",
    title: "Follow-up suggestions",
    description:
      "Prompt pills that stagger in after a reply and invite the next turn.",
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/suggestions.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/suggestions.tsx",
      },
    ],
  },
  {
    name: "elements-tool-group",
    type: "registry:component",
    title: "Parallel tools",
    description:
      "Calls that went out together, collapsed to one row until you want the detail.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/tool-group.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/tool-group.tsx",
      },
    ],
  },
  {
    name: "quote",
    type: "registry:component",
    title: "Quote",
    description:
      "Select and quote message text with a floating toolbar and a composer preview.",
    dependencies: ["@assistant-ui/react@^0.15.38", "lucide-react"],
    files: [
      {
        path: "elements/quote.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/quote.aui.tsx",
      },
    ],
  },
  {
    name: "elements-quote-reply",
    type: "registry:component",
    title: "Quote reply",
    description:
      "Select a phrase in an answer and a toolbar offers to quote, explain, or rewrite it.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
    ],
    files: [
      {
        path: "elements/quote-reply.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/quote-reply.tsx",
      },
    ],
  },
  {
    name: "sources",
    type: "registry:component",
    title: "Sources",
    description:
      "Display URL sources with a domain initial or an opt-in favicon, title, and an external link.",
    dependencies: ["@assistant-ui/react@^0.15.38", "lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/badge.json",
      "https://r.assistant-ui.com/base/elements-href.json",
    ],
    files: [
      {
        path: "elements/sources.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/sources.aui.tsx",
      },
    ],
  },
  {
    name: "elements-sources",
    type: "registry:component",
    title: "Sources",
    description:
      "Citations collapsed into a pill, expanding into scannable source cards.",
    dependencies: ["lucide-react"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-surfaces.json",
      "https://r.assistant-ui.com/base/elements-href.json",
      "https://r.assistant-ui.com/base/elements-collapsible-root.json",
    ],
    files: [
      {
        path: "elements/sources.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/sources.tsx",
      },
    ],
  },
  {
    name: "model-selector",
    type: "registry:component",
    title: "Model Selector",
    description:
      "Model picker with reasoning effort levels, search, and runtime integration.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-model-selector.json",
    ],
    files: [
      {
        path: "elements/model-selector.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/model-selector.aui.tsx",
      },
    ],
  },
  {
    name: "elements-model-selector",
    type: "registry:component",
    title: "Model Selector",
    description:
      "The props-driven model picker: search, groups, and reasoning effort levels, no runtime required.",
    dependencies: [
      "lucide-react",
      "class-variance-authority",
      "@base-ui/react",
    ],
    registryDependencies: [
      "command",
      "popover",
      "https://r.assistant-ui.com/base/elements-model-selection.json",
    ],
    files: [
      {
        path: "elements/model-selector.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/model-selector.tsx",
      },
    ],
  },
  {
    name: "elements-model-selection",
    type: "registry:component",
    title: "Elements Model Selection",
    description:
      "Shared model selection state and effort resolution for model selectors.",
    files: [
      {
        path: "utils/model-selection.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/model-selection.ts",
      },
    ],
  },
  {
    name: "composer-trigger-popover",
    type: "registry:component",
    title: "Composer Trigger Popover",
    description:
      "Character triggered picker for @ mentions, / commands, and similar popovers.",
    dependencies: ["@assistant-ui/react@^0.15.38", "lucide-react"],
    files: [
      {
        path: "elements/composer-trigger-popover.aui.tsx",
        type: "registry:component",
        target:
          "components/assistant-ui/elements/composer-trigger-popover.aui.tsx",
      },
    ],
  },
  {
    name: "directive-text",
    type: "registry:component",
    title: "Directive Text",
    description: "Render mention directives as inline chips in user messages.",
    dependencies: ["@assistant-ui/react@^0.15.38"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-directive-text.json",
    ],
    files: [
      {
        path: "elements/directive-text.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/directive-text.aui.tsx",
      },
    ],
  },
  {
    name: "elements-directive-text",
    type: "registry:component",
    title: "Directive Text",
    description:
      "The props-driven directive chip renderer: bring your own formatter, no runtime required.",
    registryDependencies: ["https://r.assistant-ui.com/base/badge.json"],
    files: [
      {
        path: "elements/directive-text.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/directive-text.tsx",
      },
    ],
  },
  {
    name: "syntax-highlighter",
    type: "registry:component",
    title: "Syntax Highlighter",
    description: "Code block highlighting powered by react-syntax-highlighter.",
    dependencies: [
      "@assistant-ui/react-syntax-highlighter@^0.14.7",
      "@assistant-ui/react-markdown@^0.14.26",
      "react-syntax-highlighter",
      "@types/react-syntax-highlighter",
    ],
    files: [
      {
        path: "elements/syntax-highlighter.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/syntax-highlighter.tsx",
      },
    ],
  },
  {
    name: "shiki-highlighter",
    type: "registry:component",
    title: "Shiki Highlighter",
    description: "Code block highlighting powered by react-shiki.",
    dependencies: [
      "react-shiki",
      "shiki",
      "@assistant-ui/react@^0.15.38",
      "@assistant-ui/react-markdown@^0.14.26",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-shiki-highlighter.json",
    ],
    files: [
      {
        path: "elements/shiki-highlighter.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/shiki-highlighter.aui.tsx",
      },
    ],
  },
  {
    name: "elements-shiki-highlighter",
    type: "registry:component",
    title: "Shiki Highlighter",
    description:
      "The props-driven Shiki code block: streaming-aware highlighting, no runtime required.",
    dependencies: ["react-shiki", "shiki"],
    files: [
      {
        path: "elements/shiki-highlighter.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/shiki-highlighter.tsx",
      },
    ],
  },
  {
    name: "mermaid-diagram",
    type: "registry:component",
    title: "Mermaid Diagram",
    description:
      "Render Mermaid diagrams in messages, including while they stream.",
    dependencies: [
      "@assistant-ui/react@^0.15.38",
      "@assistant-ui/react-markdown@^0.14.26",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/base/elements-mermaid-diagram.json",
    ],
    files: [
      {
        path: "elements/mermaid-diagram.aui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/mermaid-diagram.aui.tsx",
      },
    ],
  },
  {
    name: "elements-mermaid-diagram",
    type: "registry:component",
    title: "Mermaid Diagram",
    description:
      "The props-driven Mermaid renderer: zoom overlay, skeleton, and error fallback, no runtime required.",
    dependencies: ["beautiful-mermaid", "lucide-react"],
    files: [
      {
        path: "elements/mermaid-diagram.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/mermaid-diagram.tsx",
      },
    ],
  },
  {
    name: "generative-ui",
    type: "registry:component",
    title: "Generative UI",
    description: "Styled component library for rendering generative UI output.",
    dependencies: ["@assistant-ui/generative-ui@^0.0.13", "zod"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/generative-ui-style.json",
      "https://r.assistant-ui.com/base/elements-generative-markdown.json",
      "https://r.assistant-ui.com/base/elements-mermaid-diagram.json",
      "https://r.assistant-ui.com/base/elements-geo-map.json",
    ],
    files: [
      {
        path: "elements/generative-ui.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/generative-ui.tsx",
      },
    ],
  },
  {
    name: "elements-generative-markdown",
    type: "registry:component",
    title: "Generative Markdown",
    description: "Render streamed Markdown and nested generative UI content.",
    dependencies: ["react-markdown", "remark-gfm"],
    registryDependencies: [
      "https://r.assistant-ui.com/base/generative-ui-style.json",
    ],
    files: [
      {
        path: "elements/generative-markdown.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/generative-markdown.tsx",
      },
    ],
  },
  {
    name: "generative-ui-style",
    type: "registry:style",
    title: "Generative UI Style",
    description: "Theme variables and vocabulary CSS for generative UI output.",
    files: [],
    cssVars: generativeUiThemeVars,
    css: generativeUiVocabularyCss,
  },
  {
    name: "logos",
    type: "registry:component",
    title: "Logos",
    description: "Model provider logos as inline SVG components.",
    files: [
      {
        path: "elements/logos.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/logos.tsx",
      },
    ],
  },
  {
    name: "heat-graph",
    type: "registry:component",
    title: "Heat Graph",
    description: "Activity heat map with month and weekday labels.",
    dependencies: ["heat-graph@^0.0.26"],
    files: [
      {
        path: "elements/heat-graph.tsx",
        type: "registry:component",
        target: "components/assistant-ui/elements/heat-graph.tsx",
      },
      {
        path: "utils/useIsomorphicLayoutEffect.ts",
        type: "registry:component",
        target: "components/assistant-ui/utils/useIsomorphicLayoutEffect.ts",
      },
    ],
  },
];
