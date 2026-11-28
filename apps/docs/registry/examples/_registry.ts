import type { Registry } from "../schema";

export const examples: Registry["items"] = [
  {
    name: "loading-state-demo",
    type: "registry:example",
    title: "Loader",
    description:
      "A pixel matrix that keeps time while the model has nothing to show yet.",
    categories: ["reasoning"],
    registryDependencies: ["elements-loading-state"],
    files: [
      {
        path: "elements/loading-state.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "GenerationLoaderDemo",
      slug: "loading-state",
      variants: [
        {
          label: "Dots",
          name: "loading-state-demo",
        },
        {
          label: "Squares",
          name: "loading-state-squares",
        },
        {
          label: "Rounded",
          name: "loading-state-rounded",
        },
      ],
    },
  },
  {
    name: "loading-state-squares",
    type: "registry:example",
    title: "Loader: Squares",
    registryDependencies: ["elements-loading-state"],
    files: [
      {
        path: "elements/loading-state.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "GenerationLoaderSquaresDemo",
      variantOf: "loading-state-demo",
    },
  },
  {
    name: "loading-state-rounded",
    type: "registry:example",
    title: "Loader: Rounded",
    registryDependencies: ["elements-loading-state"],
    files: [
      {
        path: "elements/loading-state.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "GenerationLoaderRoundedDemo",
      variantOf: "loading-state-demo",
    },
  },
  {
    name: "thinking-indicator-demo",
    type: "registry:example",
    title: "Thinking indicator",
    description:
      "A live status line that names what the agent is doing right now, with elapsed time.",
    categories: ["reasoning"],
    registryDependencies: ["elements-thinking-indicator"],
    files: [
      {
        path: "elements/thinking-indicator.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ThinkingIndicatorDemo",
      slug: "thinking-indicator",
      replay: true,
    },
  },
  {
    name: "streaming-text-demo",
    type: "registry:example",
    title: "Streaming text",
    description:
      "Tokens arrive softly: the newest words land in blue and settle into ink.",
    categories: ["reasoning"],
    registryDependencies: ["elements-streaming-text"],
    files: [
      {
        path: "elements/streaming-text.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "StreamingTextDemo",
      slug: "streaming-text",
      replay: true,
    },
  },
  {
    name: "typing-indicator-demo",
    type: "registry:example",
    title: "Typing indicator",
    description:
      "The classic three dots, tuned to read as presence rather than noise.",
    categories: ["reasoning"],
    registryDependencies: ["elements-typing-indicator"],
    files: [
      {
        path: "elements/typing-indicator.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TypingIndicatorDemo",
      slug: "typing-indicator",
      variants: [
        {
          label: "Bubble",
          name: "typing-indicator-demo",
        },
        {
          label: "Bare",
          name: "typing-indicator-bare",
        },
      ],
    },
  },
  {
    name: "typing-indicator-bare",
    type: "registry:example",
    title: "Typing indicator: Bare",
    registryDependencies: ["elements-typing-indicator"],
    files: [
      {
        path: "elements/typing-indicator.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TypingIndicatorBareDemo",
      variantOf: "typing-indicator-demo",
    },
  },
  {
    name: "reasoning-effort-demo",
    type: "registry:example",
    title: "Reasoning effort",
    description:
      "How hard to think, and how much of that budget the run actually spent.",
    categories: ["reasoning"],
    registryDependencies: ["elements-reasoning-effort"],
    files: [
      {
        path: "elements/reasoning-effort.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ReasoningEffortDemo",
      slug: "reasoning-effort",
      replay: true,
    },
  },
  {
    name: "guardrail-notice-demo",
    type: "registry:example",
    title: "Guardrail notice",
    description:
      "A refusal in its own shape, with the nearest thing it can do instead.",
    categories: ["reasoning"],
    registryDependencies: ["elements-guardrail-notice"],
    files: [
      {
        path: "elements/guardrail-notice.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "GuardrailNoticeDemo",
      slug: "guardrail-notice",
    },
  },
  {
    name: "message-pair-demo",
    type: "registry:example",
    title: "Message pair",
    description:
      "A user bubble and a streaming assistant reply, with actions that appear on hover.",
    categories: ["messages"],
    registryDependencies: ["elements-message-pair"],
    files: [
      {
        path: "elements/message-pair.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MessagePairDemo",
      slug: "message-pair",
      replay: true,
      variants: [
        {
          label: "Bubble",
          name: "message-pair-demo",
        },
        {
          label: "Flat",
          name: "message-pair-flat",
        },
      ],
    },
  },
  {
    name: "message-pair-flat",
    type: "registry:example",
    title: "Message pair: Flat",
    registryDependencies: ["elements-message-pair"],
    files: [
      {
        path: "elements/message-pair.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MessagePairFlatDemo",
      variantOf: "message-pair-demo",
      replay: true,
    },
  },
  {
    name: "message-branches-demo",
    type: "registry:example",
    title: "Message branches",
    description:
      "Navigate between regenerated versions of the same answer without losing your place.",
    categories: ["messages"],
    registryDependencies: ["elements-message-branches"],
    files: [
      {
        path: "elements/message-branches.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MessageBranchesDemo",
      slug: "message-branches",
    },
  },
  {
    name: "message-actions-demo",
    type: "registry:example",
    title: "Message actions",
    description:
      "Copy, rate, and regenerate. Each action confirms itself with a small state change.",
    categories: ["messages"],
    registryDependencies: ["elements-message-actions"],
    files: [
      {
        path: "elements/message-actions.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MessageActionsDemo",
      slug: "message-actions",
    },
  },
  {
    name: "error-state-demo",
    type: "registry:example",
    title: "Error state",
    description:
      "A quiet failure banner with a retry path, not a modal in your face.",
    categories: ["messages"],
    registryDependencies: ["elements-error-state"],
    files: [
      {
        path: "elements/error-state.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ErrorStateDemo",
      slug: "error-state",
    },
  },
  {
    name: "message-queue-demo",
    type: "registry:example",
    title: "Message queue",
    description:
      "Turns you typed while a run was in flight, stacked and cancelable until it finishes.",
    categories: ["messages"],
    registryDependencies: ["elements-message-queue"],
    files: [
      {
        path: "elements/message-queue.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MessageQueueDemo",
      slug: "message-queue",
    },
  },
  {
    name: "edit-message-demo",
    type: "registry:example",
    title: "Edit a sent message",
    description:
      "Rewrite a turn in place as a new branch, told up front how many replies stay behind on the old one.",
    categories: ["messages"],
    registryDependencies: ["elements-edit-message"],
    files: [
      {
        path: "elements/edit-message.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "EditMessageDemo",
      slug: "edit-message",
    },
  },
  {
    name: "feedback-dialog-demo",
    type: "registry:example",
    title: "Feedback dialog",
    description:
      "A thumbs-down that asks why, so the signal arrives with a reason attached.",
    categories: ["messages"],
    registryDependencies: ["elements-feedback-dialog"],
    files: [
      {
        path: "elements/feedback-dialog.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "FeedbackDialogDemo",
      slug: "feedback-dialog",
    },
  },
  {
    name: "stopped-run-demo",
    type: "registry:example",
    title: "Stopped run",
    description:
      "You pressed stop. The half-written answer stays, and continuing is one tap away.",
    categories: ["messages"],
    registryDependencies: ["elements-stopped-run"],
    files: [
      {
        path: "elements/stopped-run.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "StoppedRunDemo",
      slug: "stopped-run",
      replay: true,
    },
  },
  {
    name: "day-separator-demo",
    type: "registry:example",
    title: "Timestamps",
    description: "Chronology in a long thread: days marked, times on hover.",
    categories: ["messages"],
    registryDependencies: ["elements-day-separator"],
    files: [
      {
        path: "elements/day-separator.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DaySeparatorDemo",
      slug: "day-separator",
    },
  },
  {
    name: "speaker-identity-demo",
    type: "registry:example",
    title: "Speaker identity",
    description:
      "Who is talking, once a thread holds more than a user and one model.",
    categories: ["messages"],
    registryDependencies: ["elements-speaker-identity"],
    files: [
      {
        path: "elements/speaker-identity.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SpeakerIdentityDemo",
      slug: "speaker-identity",
    },
  },
  {
    name: "regenerate-menu-demo",
    type: "registry:example",
    title: "Regenerate with",
    description:
      "Fork the same turn to a different model instead of rolling the same dice.",
    categories: ["messages"],
    registryDependencies: ["elements-regenerate-menu"],
    files: [
      {
        path: "elements/regenerate-menu.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "RegenerateMenuDemo",
      slug: "regenerate-menu",
    },
  },
  {
    name: "confidence-marker-demo",
    type: "registry:example",
    title: "Confidence",
    description:
      "Which claims came from a source, which were inferred, and which are guesses.",
    categories: ["messages"],
    registryDependencies: ["elements-confidence-marker"],
    files: [
      {
        path: "elements/confidence-marker.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ConfidenceMarkerDemo",
      slug: "confidence-marker",
    },
  },
  {
    name: "tool-call-demo",
    type: "registry:example",
    title: "Tool call",
    description:
      "One tool invocation with its request and result tucked behind a disclosure.",
    categories: ["tool-use"],
    registryDependencies: ["elements-tool-call"],
    files: [
      {
        path: "elements/tool-call.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ToolCallDemo",
      slug: "tool-call",
      replay: true,
    },
  },
  {
    name: "run-activity-demo",
    type: "registry:example",
    title: "Run activity",
    description:
      "Commentary and tools in one disclosure, with the final answer always visible.",
    categories: ["tool-use"],
    registryDependencies: ["elements-run-activity"],
    files: [
      {
        path: "elements/run-activity.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "RunActivityDemo",
      slug: "run-activity",
      replay: true,
    },
  },
  {
    name: "tool-timeline-demo",
    type: "registry:example",
    title: "Tool timeline",
    description:
      "A whole working session summarized as verbs, targets, and file stats.",
    categories: ["tool-use"],
    registryDependencies: ["elements-tool-timeline"],
    files: [
      {
        path: "elements/tool-timeline.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ToolTimelineDemo",
      slug: "tool-timeline",
      replay: true,
    },
  },
  {
    name: "terminal-block-demo",
    type: "registry:example",
    title: "Terminal block",
    description:
      "Command output that streams line by line and ends with an exit status.",
    categories: ["tool-use"],
    registryDependencies: ["elements-terminal-block"],
    files: [
      {
        path: "elements/terminal-block.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TerminalBlockDemo",
      slug: "terminal-block",
      replay: true,
      variants: [
        {
          label: "Paper",
          name: "terminal-block-demo",
        },
        {
          label: "Ink",
          name: "terminal-block-ink",
        },
        {
          label: "Failed",
          name: "terminal-block-failed",
        },
      ],
    },
  },
  {
    name: "terminal-block-ink",
    type: "registry:example",
    title: "Terminal block: Ink",
    registryDependencies: ["elements-terminal-block"],
    files: [
      {
        path: "elements/terminal-block.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TerminalBlockInkDemo",
      variantOf: "terminal-block-demo",
      replay: true,
    },
  },
  {
    name: "terminal-block-failed",
    type: "registry:example",
    title: "Terminal block: Failed",
    registryDependencies: ["elements-terminal-block"],
    files: [
      {
        path: "elements/terminal-block.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TerminalBlockFailedDemo",
      variantOf: "terminal-block-demo",
      replay: true,
    },
  },
  {
    name: "code-diff-demo",
    type: "registry:example",
    title: "Code diff",
    description:
      "A unified diff with tinted additions and removals, sized for chat.",
    categories: ["tool-use"],
    registryDependencies: ["elements-code-diff"],
    files: [
      {
        path: "elements/code-diff.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "CodeDiffDemo",
      slug: "code-diff",
      replay: true,
    },
  },
  {
    name: "reviewable-diff-demo",
    type: "registry:example",
    title: "Reviewable diff",
    description:
      "The same diff, but each hunk is a decision: keep it, discard it, apply what survived.",
    categories: ["tool-use"],
    registryDependencies: ["elements-reviewable-diff"],
    files: [
      {
        path: "elements/reviewable-diff.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ReviewableDiffDemo",
      slug: "reviewable-diff",
    },
  },
  {
    name: "file-tree-demo",
    type: "registry:example",
    title: "File tree",
    description:
      "Everything a run touched, as a tree, with the churn spelled out per file.",
    categories: ["tool-use"],
    registryDependencies: ["elements-file-tree"],
    files: [
      {
        path: "elements/file-tree.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "FileTreeDemo",
      slug: "file-tree",
      replay: true,
    },
  },
  {
    name: "elicitation-form-demo",
    type: "registry:example",
    title: "Elicitation form",
    description:
      "A server pausing mid-tool-call to ask you for the fields it still needs.",
    categories: ["tool-use"],
    registryDependencies: ["elements-elicitation-form"],
    files: [
      {
        path: "elements/elicitation-form.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ElicitationFormDemo",
      slug: "elicitation-form",
    },
  },
  {
    name: "mcp-server-panel-demo",
    type: "registry:example",
    title: "Server panel",
    description:
      "Which servers are connected, what each one brought, and which is still waiting on you.",
    categories: ["tool-use"],
    registryDependencies: ["elements-mcp-server-panel"],
    files: [
      {
        path: "elements/mcp-server-panel.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "McpServerPanelDemo",
      slug: "mcp-server-panel",
    },
  },
  {
    name: "tool-error-demo",
    type: "registry:example",
    title: "Tool failure",
    description:
      "One call failed. The error, the attempt count, and a retry that doesn't restart the turn.",
    categories: ["tool-use"],
    registryDependencies: ["elements-tool-error"],
    files: [
      {
        path: "elements/tool-error.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ToolErrorDemo",
      slug: "tool-error",
    },
  },
  {
    name: "permission-grant-demo",
    type: "registry:example",
    title: "Permission grant",
    description:
      "Granting a capability rather than approving one action, with the reach spelled out.",
    categories: ["tool-use"],
    registryDependencies: ["elements-permission-grant"],
    files: [
      {
        path: "elements/permission-grant.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "PermissionGrantDemo",
      slug: "permission-grant",
    },
  },
  {
    name: "computer-use-demo",
    type: "registry:example",
    title: "Computer use",
    description:
      "The screen the agent is driving, with a cursor trail and what it is doing right now.",
    categories: ["tool-use"],
    registryDependencies: ["elements-computer-use"],
    files: [
      {
        path: "elements/computer-use.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComputerUseDemo",
      slug: "computer-use",
      replay: true,
    },
  },
  {
    name: "code-runner-demo",
    type: "registry:example",
    title: "Code runner",
    description:
      "A snippet with a run button, and the output it produced attached below it.",
    categories: ["tool-use"],
    registryDependencies: ["elements-code-runner"],
    files: [
      {
        path: "elements/code-runner.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "CodeRunnerDemo",
      slug: "code-runner",
    },
  },
  {
    name: "web-search-demo",
    type: "registry:example",
    title: "Web search",
    description:
      "A search query and its results landing one by one as the agent reads.",
    categories: ["knowledge"],
    registryDependencies: ["elements-web-search"],
    files: [
      {
        path: "elements/web-search.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "WebSearchDemo",
      slug: "web-search",
      replay: true,
    },
  },
  {
    name: "inline-citation-demo",
    type: "registry:example",
    title: "Inline citation",
    description:
      "Numbered references inside a sentence, each with a hover preview of its source.",
    categories: ["knowledge"],
    registryDependencies: ["elements-inline-citation"],
    files: [
      {
        path: "elements/inline-citation.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "InlineCitationDemo",
      slug: "inline-citation",
    },
  },
  {
    name: "link-preview-demo",
    type: "registry:example",
    title: "Link preview",
    description:
      "A returned URL unfurled into a card with enough context to decide whether to open it.",
    categories: ["knowledge"],
    registryDependencies: ["elements-link-preview"],
    files: [
      {
        path: "elements/link-preview.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "LinkPreviewDemo",
      slug: "link-preview",
      replay: true,
      variants: [
        {
          label: "Card",
          name: "link-preview-demo",
        },
        {
          label: "Compact",
          name: "link-preview-compact",
        },
      ],
    },
  },
  {
    name: "link-preview-compact",
    type: "registry:example",
    title: "Link preview: Compact",
    registryDependencies: ["elements-link-preview"],
    files: [
      {
        path: "elements/link-preview.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "LinkPreviewCompactDemo",
      variantOf: "link-preview-demo",
      replay: true,
    },
  },
  {
    name: "image-generation-demo",
    type: "registry:example",
    title: "Image generation",
    description:
      "A dot grid holds the frame while the image resolves out of a blur.",
    categories: ["knowledge"],
    registryDependencies: ["elements-image-generation"],
    files: [
      {
        path: "elements/image-generation.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ImageGenerationDemo",
      slug: "image-generation",
      replay: true,
    },
  },
  {
    name: "image-gallery-demo",
    type: "registry:example",
    title: "Image gallery",
    description:
      "A compact grid of returned images that opens each one in a shared lightbox.",
    categories: ["knowledge"],
    registryDependencies: ["elements-image-gallery"],
    files: [
      {
        path: "elements/image-gallery.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ImageGalleryDemo",
      slug: "image-gallery",
    },
  },
  {
    name: "retrieval-chunks-demo",
    type: "registry:example",
    title: "Retrieval chunks",
    description:
      "The passages a retrieval answer stands on, scored, before the answer itself arrives.",
    categories: ["knowledge"],
    registryDependencies: ["elements-retrieval-chunks"],
    files: [
      {
        path: "elements/retrieval-chunks.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "RetrievalChunksDemo",
      slug: "retrieval-chunks",
      replay: true,
    },
  },
  {
    name: "document-reference-demo",
    type: "registry:example",
    title: "Document reference",
    description:
      "A document the answer leans on, with the quoted passage and the page to jump to.",
    categories: ["knowledge"],
    registryDependencies: ["elements-document-reference"],
    files: [
      {
        path: "elements/document-reference.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DocumentReferenceDemo",
      slug: "document-reference",
    },
  },
  {
    name: "memory-chips-demo",
    type: "registry:example",
    title: "Memory",
    description:
      "What it now remembers about you, written during the turn and removable.",
    categories: ["knowledge"],
    registryDependencies: ["elements-memory-chips"],
    files: [
      {
        path: "elements/memory-chips.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MemoryChipsDemo",
      slug: "memory-chips",
      replay: true,
    },
  },
  {
    name: "research-report-demo",
    type: "registry:example",
    title: "Research report",
    description:
      "An outline that fills in section by section, each carrying the sources behind it.",
    categories: ["knowledge"],
    registryDependencies: ["elements-research-report"],
    files: [
      {
        path: "elements/research-report.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ResearchReportDemo",
      slug: "research-report",
      replay: true,
    },
  },
  {
    name: "map-answer-demo",
    type: "registry:example",
    title: "Map",
    description:
      "A location answer: pins, a route between them, and the list they came from.",
    categories: ["knowledge"],
    registryDependencies: ["elements-map-answer"],
    files: [
      {
        path: "elements/map-answer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MapAnswerDemo",
      slug: "map-answer",
    },
  },
  {
    name: "geo-map-demo",
    type: "registry:example",
    title: "Geo map",
    description:
      "Places and routes on a real tiled map, with an accessible list of every place.",
    categories: ["knowledge"],
    registryDependencies: ["elements-geo-map"],
    files: [
      {
        path: "elements/geo-map.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "GeoMapDemo",
      slug: "geo-map",
    },
  },
  {
    name: "data-table-demo",
    type: "registry:example",
    title: "Data table",
    description:
      "A tool's rows and columns with formatting, sorting, and a card layout in narrow columns.",
    categories: ["structured-output"],
    registryDependencies: ["elements-data-table"],
    files: [
      {
        path: "elements/data-table.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DataTableDemo",
      slug: "data-table",
      replay: true,
    },
  },
  {
    name: "number-ticker-demo",
    type: "registry:example",
    title: "Number ticker",
    description: "Digits that roll into place as a count updates in real time.",
    categories: ["structured-output"],
    registryDependencies: ["elements-number-ticker"],
    files: [
      {
        path: "elements/number-ticker.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "NumberTickerDemo",
      slug: "number-ticker",
      replay: true,
    },
  },
  {
    name: "chart-demo",
    type: "registry:example",
    title: "Chart",
    description:
      "Area, line, and bars, with points landing one at a time as the series streams in.",
    categories: ["structured-output"],
    registryDependencies: ["elements-chart"],
    files: [
      {
        path: "elements/chart.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ChartDemo",
      slug: "chart",
      replay: true,
      variants: [
        {
          label: "Area",
          name: "chart-demo",
        },
        {
          label: "Line",
          name: "chart-line",
        },
        {
          label: "Bars",
          name: "chart-bars",
        },
      ],
    },
  },
  {
    name: "chart-line",
    type: "registry:example",
    title: "Chart: Line",
    registryDependencies: ["elements-chart"],
    files: [
      {
        path: "elements/chart.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ChartLineDemo",
      variantOf: "chart-demo",
      replay: true,
    },
  },
  {
    name: "chart-bars",
    type: "registry:example",
    title: "Chart: Bars",
    registryDependencies: ["elements-chart"],
    files: [
      {
        path: "elements/chart.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ChartBarsDemo",
      variantOf: "chart-demo",
      replay: true,
    },
  },
  {
    name: "media-player-demo",
    type: "registry:example",
    title: "Media player",
    description:
      "Audio and video a tool returned, played inline without leaving the thread.",
    categories: ["structured-output"],
    registryDependencies: ["elements-media-player"],
    files: [
      {
        path: "elements/media-player.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AudioPlayerDemo",
      slug: "media-player",
      variants: [
        {
          label: "Audio",
          name: "media-player-demo",
        },
        {
          label: "Video",
          name: "media-player-video",
        },
      ],
    },
  },
  {
    name: "media-player-video",
    type: "registry:example",
    title: "Media player: Video",
    registryDependencies: ["elements-media-player"],
    files: [
      {
        path: "elements/media-player.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "VideoPlayerDemo",
      variantOf: "media-player-demo",
    },
  },
  {
    name: "web-preview-demo",
    type: "registry:example",
    title: "Web preview",
    description:
      "Chrome for a sandboxed preview: a URL bar, reload, and open-in-new around a frame you isolate.",
    categories: ["structured-output"],
    registryDependencies: ["elements-web-preview"],
    files: [
      {
        path: "elements/web-preview.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "WebPreviewDemo",
      slug: "web-preview",
      replay: true,
    },
  },
  {
    name: "diagram-demo",
    type: "registry:example",
    title: "Diagram",
    description:
      "A drawn answer with zoom, reset, and a full-bleed view; you hand it the rendered graphic.",
    categories: ["structured-output"],
    registryDependencies: ["elements-diagram"],
    files: [
      {
        path: "elements/diagram.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DiagramDemo",
      slug: "diagram",
    },
  },
  {
    name: "flow-graph-demo",
    type: "registry:example",
    title: "Flow graph",
    description:
      "Work as a graph rather than a list: branches that fan out and rejoin.",
    categories: ["structured-output"],
    registryDependencies: ["elements-flow-graph"],
    files: [
      {
        path: "elements/flow-graph.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "FlowGraphDemo",
      slug: "flow-graph",
      replay: true,
    },
  },
  {
    name: "activity-graph-demo",
    type: "registry:example",
    title: "Activity graph",
    description:
      "A half-year of runs as a calendar of cells, dense where the work was.",
    categories: ["structured-output"],
    registryDependencies: ["elements-activity-graph"],
    files: [
      {
        path: "elements/activity-graph.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ActivityGraphDemo",
      slug: "activity-graph",
    },
  },
  {
    name: "math-block-demo",
    type: "registry:example",
    title: "Math",
    description:
      "Rendered expressions with the working shown, one step at a time.",
    categories: ["structured-output"],
    registryDependencies: ["elements-math-block"],
    files: [
      {
        path: "elements/math-block.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MathBlockDemo",
      slug: "math-block",
      replay: true,
    },
  },
  {
    name: "spec-sheet-demo",
    type: "registry:example",
    title: "Spec sheet",
    description:
      "The most common structured answer after a table: one object, labeled.",
    categories: ["structured-output"],
    registryDependencies: ["elements-spec-sheet"],
    files: [
      {
        path: "elements/spec-sheet.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SpecSheetDemo",
      slug: "spec-sheet",
      replay: true,
    },
  },
  {
    name: "comparison-card-demo",
    type: "registry:example",
    title: "Comparison",
    description:
      "Two options weighed side by side, with the pick named and argued.",
    categories: ["structured-output"],
    registryDependencies: ["elements-comparison-card"],
    files: [
      {
        path: "elements/comparison-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComparisonCardDemo",
      slug: "comparison-card",
    },
  },
  {
    name: "timeline-demo",
    type: "registry:example",
    title: "Timeline",
    description:
      "Events on a time axis, with what already happened and what is still coming.",
    categories: ["structured-output"],
    registryDependencies: ["elements-timeline"],
    files: [
      {
        path: "elements/timeline.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TimelineDemo",
      slug: "timeline",
      replay: true,
    },
  },
  {
    name: "job-progress-demo",
    type: "registry:example",
    title: "Job progress",
    description:
      "Work measured in minutes: weighted stages, an ETA, and a way out.",
    categories: ["structured-output"],
    registryDependencies: ["elements-job-progress"],
    files: [
      {
        path: "elements/job-progress.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "JobProgressDemo",
      slug: "job-progress",
      replay: true,
    },
  },
  {
    name: "score-breakdown-demo",
    type: "registry:example",
    title: "Score breakdown",
    description:
      "A verdict with its arithmetic shown: criteria, weights, and what pulled it down.",
    categories: ["structured-output"],
    registryDependencies: ["elements-score-breakdown"],
    files: [
      {
        path: "elements/score-breakdown.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ScoreBreakdownDemo",
      slug: "score-breakdown",
      replay: true,
    },
  },
  {
    name: "agent-plan-demo",
    type: "registry:example",
    title: "Agent plan",
    description:
      "A checklist the agent works through, with progress you can glance.",
    categories: ["agents"],
    registryDependencies: ["elements-agent-plan"],
    files: [
      {
        path: "elements/agent-plan.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AgentPlanDemo",
      slug: "agent-plan",
      replay: true,
    },
  },
  {
    name: "subagent-list-demo",
    type: "registry:example",
    title: "Subagent list",
    description:
      "Parallel workers with their own progress, models, and completions.",
    categories: ["agents"],
    registryDependencies: ["elements-subagent-list"],
    files: [
      {
        path: "elements/subagent-list.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SubagentListDemo",
      slug: "subagent-list",
      replay: true,
    },
  },
  {
    name: "task-card-demo",
    type: "registry:example",
    title: "Task card",
    description:
      "A delegated task with its state, timing, result, and transcript in one card.",
    categories: ["agents"],
    registryDependencies: ["task-card"],
    files: [
      {
        path: "elements/task-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TaskCardDemo",
      slug: "task-card",
      replay: true,
      connection: "AUI",
    },
  },
  {
    name: "agent-status-demo",
    type: "registry:example",
    title: "Agent status",
    description:
      "One pill that always answers: what is it doing, and for how long.",
    categories: ["agents"],
    registryDependencies: ["agent-status"],
    files: [
      {
        path: "elements/agent-status.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AgentStatusDemo",
      slug: "agent-status",
      replay: true,
      connection: "AUI",
    },
  },
  {
    name: "approval-card-demo",
    type: "registry:example",
    title: "Approval card",
    description:
      "Human in the loop: the agent asks before it runs anything with side effects.",
    categories: ["agents"],
    registryDependencies: ["elements-approval-card"],
    files: [
      {
        path: "elements/approval-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ApprovalCardDemo",
      slug: "approval-card",
      variants: [
        {
          label: "Command",
          name: "approval-card-demo",
        },
        {
          label: "Destructive",
          name: "approval-card-destructive",
        },
      ],
    },
  },
  {
    name: "approval-card-destructive",
    type: "registry:example",
    title: "Approval card: Destructive",
    registryDependencies: ["elements-approval-card"],
    files: [
      {
        path: "elements/approval-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ApprovalCardDestructiveDemo",
      variantOf: "approval-card-demo",
    },
  },
  {
    name: "option-list-demo",
    type: "registry:example",
    title: "Option list",
    description:
      "The agent asks a question with a few answers; the pick returns to it and stays as a receipt.",
    categories: ["agents"],
    registryDependencies: ["elements-option-list"],
    files: [
      {
        path: "elements/option-list.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "OptionListDemo",
      slug: "option-list",
      variants: [
        {
          label: "Single",
          name: "option-list-demo",
        },
        {
          label: "Multiple",
          name: "option-list-multiple",
        },
      ],
    },
  },
  {
    name: "option-list-multiple",
    type: "registry:example",
    title: "Option list: Multiple",
    registryDependencies: ["elements-option-list"],
    files: [
      {
        path: "elements/option-list.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "OptionListMultipleDemo",
      variantOf: "option-list-demo",
    },
  },
  {
    name: "question-flow-demo",
    type: "registry:example",
    title: "Question flow",
    description:
      "A few short questions asked one at a time, answered together and kept as a receipt.",
    categories: ["agents"],
    registryDependencies: ["elements-question-flow"],
    files: [
      {
        path: "elements/question-flow.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "QuestionFlowDemo",
      slug: "question-flow",
    },
  },
  {
    name: "recommendation-card-demo",
    type: "registry:example",
    title: "Recommendation card",
    description:
      "The agent proposes a change with its confidence, and waits for a yes.",
    categories: ["agents"],
    registryDependencies: ["elements-recommendation-card"],
    files: [
      {
        path: "elements/recommendation-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "RecommendationCardDemo",
      slug: "recommendation-card",
    },
  },
  {
    name: "artifact-card-demo",
    type: "registry:example",
    title: "Artifact card",
    description:
      "A generated document as a tangible object, written live and versioned.",
    categories: ["agents"],
    registryDependencies: ["elements-artifact-card"],
    files: [
      {
        path: "elements/artifact-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ArtifactCardDemo",
      slug: "artifact-card",
      replay: true,
    },
  },
  {
    name: "todo-list-demo",
    type: "registry:example",
    title: "Todo list",
    description:
      "The agent's own working list, rewritten mid-run as it discovers what else is needed.",
    categories: ["agents"],
    registryDependencies: ["elements-todo-list"],
    files: [
      {
        path: "elements/todo-list.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TodoListDemo",
      slug: "todo-list",
      replay: true,
    },
  },
  {
    name: "agent-card-demo",
    type: "registry:example",
    title: "Agent card",
    description:
      "Who you are about to talk to: its skills, its model, and the endpoint behind it.",
    categories: ["agents"],
    registryDependencies: ["elements-agent-card"],
    files: [
      {
        path: "elements/agent-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AgentCardDemo",
      slug: "agent-card",
    },
  },
  {
    name: "agent-handoff-demo",
    type: "registry:example",
    title: "Handoff",
    description:
      "Control passing between agents, with the reason and what came along.",
    categories: ["agents"],
    registryDependencies: ["elements-agent-handoff"],
    files: [
      {
        path: "elements/agent-handoff.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AgentHandoffDemo",
      slug: "agent-handoff",
      replay: true,
    },
  },
  {
    name: "background-inbox-demo",
    type: "registry:example",
    title: "Background runs",
    description:
      "Work still going somewhere else, and the results waiting to be collected.",
    categories: ["agents"],
    registryDependencies: ["elements-background-inbox"],
    files: [
      {
        path: "elements/background-inbox.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "BackgroundInboxDemo",
      slug: "background-inbox",
      replay: true,
    },
  },
  {
    name: "checkpoint-history-demo",
    type: "registry:example",
    title: "Checkpoints",
    description:
      "Points you can fall back to, with what each one would give back.",
    categories: ["agents"],
    registryDependencies: ["elements-checkpoint-history"],
    files: [
      {
        path: "elements/checkpoint-history.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "CheckpointHistoryDemo",
      slug: "checkpoint-history",
    },
  },
  {
    name: "schedule-card-demo",
    type: "registry:example",
    title: "Schedule",
    description:
      "A run that repeats on its own, with its cadence and how it has been doing.",
    categories: ["agents"],
    registryDependencies: ["elements-schedule-card"],
    files: [
      {
        path: "elements/schedule-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ScheduleCardDemo",
      slug: "schedule-card",
    },
  },
  {
    name: "trace-waterfall-demo",
    type: "registry:example",
    title: "Trace waterfall",
    description:
      "Every span in a run on one time axis, nested, so you can see where it actually went.",
    categories: ["observability"],
    registryDependencies: ["elements-trace-waterfall"],
    files: [
      {
        path: "elements/trace-waterfall.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TraceWaterfallDemo",
      slug: "trace-waterfall",
      replay: true,
    },
  },
  {
    name: "cost-meter-demo",
    type: "registry:example",
    title: "Cost meter",
    description:
      "What the run spent, split by model, against the session total.",
    categories: ["observability"],
    registryDependencies: ["elements-cost-meter"],
    files: [
      {
        path: "elements/cost-meter.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "CostMeterDemo",
      slug: "cost-meter",
    },
  },
  {
    name: "quota-banner-demo",
    type: "registry:example",
    title: "Quota banner",
    description:
      "How much is left, when it comes back, and the way to get more.",
    categories: ["observability"],
    registryDependencies: ["elements-quota-banner"],
    files: [
      {
        path: "elements/quota-banner.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "QuotaBannerDemo",
      slug: "quota-banner",
      replay: true,
    },
  },
  {
    name: "composer-demo",
    type: "registry:example",
    title: "Composer",
    description:
      "The unified input: attachments, commands, mentions, models, voice, and context in one surface.",
    categories: ["composer"],
    registryDependencies: ["elements-composer"],
    files: [
      {
        path: "elements/composer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComposerDemo",
      slug: "composer",
      wide: true,
    },
  },
  {
    name: "composer-slash-commands-demo",
    type: "registry:example",
    title: "Slash commands",
    description:
      "Type a slash and the command menu floats above the input, filtering as you continue.",
    categories: ["composer"],
    registryDependencies: ["elements-composer"],
    files: [
      {
        path: "elements/composer-slash.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComposerSlashDemo",
      slug: "composer-slash-commands",
    },
  },
  {
    name: "composer-mentions-demo",
    type: "registry:example",
    title: "Mentions",
    description:
      "Type @ to pull people and agents into the conversation, filtered as you go.",
    categories: ["composer"],
    registryDependencies: ["elements-composer"],
    files: [
      {
        path: "elements/composer-mentions.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComposerMentionsDemo",
      slug: "composer-mentions",
    },
  },
  {
    name: "composer-attachments-demo",
    type: "registry:example",
    title: "Attachments",
    description:
      "Files stage inside the composer with per-file progress before the message sends.",
    categories: ["composer"],
    registryDependencies: ["elements-composer"],
    files: [
      {
        path: "elements/composer-attachments.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComposerAttachmentsDemo",
      slug: "composer-attachments",
      replay: true,
    },
  },
  {
    name: "composer-model-picker-demo",
    type: "registry:example",
    title: "Models",
    description:
      "The model lives in the composer rail, one tap away with context at a glance.",
    categories: ["composer"],
    registryDependencies: ["elements-composer"],
    files: [
      {
        path: "elements/composer-models.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComposerModelsDemo",
      slug: "composer-model-picker",
    },
  },
  {
    name: "composer-voice-demo",
    type: "registry:example",
    title: "Dictation",
    description:
      "The mic morphs the input into a live waveform, then lands the transcript as text.",
    categories: ["composer"],
    registryDependencies: ["elements-composer"],
    files: [
      {
        path: "elements/composer-voice.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComposerVoiceDemo",
      slug: "composer-voice",
      replay: true,
    },
  },
  {
    name: "composer-context-demo",
    type: "registry:example",
    title: "Context",
    description:
      "A token ring in the rail fills as the conversation grows, warning near the limit.",
    categories: ["composer"],
    registryDependencies: ["elements-composer"],
    files: [
      {
        path: "elements/composer-context.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ComposerContextDemo",
      slug: "composer-context",
      replay: true,
    },
  },
  {
    name: "draft-restore-demo",
    type: "registry:example",
    title: "Draft restore",
    description:
      "Come back to a thread and the sentence you never sent is still waiting.",
    categories: ["composer"],
    registryDependencies: ["elements-draft-restore"],
    files: [
      {
        path: "elements/draft-restore.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DraftRestoreDemo",
      slug: "draft-restore",
    },
  },
  {
    name: "context-breakdown-demo",
    type: "registry:example",
    title: "Context breakdown",
    description:
      "Where the window actually went: prompt, tools, files, conversation, and what's left.",
    categories: ["composer"],
    registryDependencies: ["elements-context-breakdown"],
    files: [
      {
        path: "elements/context-breakdown.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ContextBreakdownDemo",
      slug: "context-breakdown",
      replay: true,
    },
  },
  {
    name: "prompt-library-demo",
    type: "registry:example",
    title: "Prompt library",
    description:
      "Prompts you saved, searchable, with their variables shown before you insert one.",
    categories: ["composer"],
    registryDependencies: ["elements-prompt-library"],
    files: [
      {
        path: "elements/prompt-library.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "PromptLibraryDemo",
      slug: "prompt-library",
    },
  },
  {
    name: "command-palette-demo",
    type: "registry:example",
    title: "Command palette",
    description:
      "Everything the app can do, one keystroke away and grouped by where it acts.",
    categories: ["composer"],
    registryDependencies: ["elements-command-palette"],
    files: [
      {
        path: "elements/command-palette.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "CommandPaletteDemo",
      slug: "command-palette",
    },
  },
  {
    name: "voice-conversation-demo",
    type: "registry:example",
    title: "Voice conversation",
    description:
      "A live call: the orb tracks your voice, the caption names the turn, the transcript follows.",
    categories: ["voice"],
    registryDependencies: ["voice-conversation"],
    files: [
      {
        path: "elements/voice-conversation.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "VoiceConversationDemo",
      slug: "voice-conversation",
      replay: true,
      connection: "AUI",
    },
  },
  {
    name: "read-aloud-demo",
    type: "registry:example",
    title: "Read aloud",
    description:
      "An answer played back, the spoken word lit as it goes, speed under your thumb.",
    categories: ["voice"],
    registryDependencies: ["elements-read-aloud"],
    files: [
      {
        path: "elements/read-aloud.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ReadAloudDemo",
      slug: "read-aloud",
    },
  },
  {
    name: "chat-panel-demo",
    type: "registry:example",
    title: "Chat panel",
    description:
      "The whole family working together: a message, a pause, a streamed reply.",
    categories: ["thread"],
    registryDependencies: ["elements-chat-panel"],
    files: [
      {
        path: "elements/chat-panel.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ChatPanelDemo",
      slug: "chat-panel",
      wide: true,
      replay: true,
    },
  },
  {
    name: "empty-state-demo",
    type: "registry:example",
    title: "Empty state",
    description:
      "The first screen: a greeting, three ways in, and the composer front and center.",
    categories: ["thread"],
    registryDependencies: ["elements-empty-state"],
    files: [
      {
        path: "elements/empty-state.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "EmptyStateDemo",
      slug: "empty-state",
      wide: true,
      replay: true,
    },
  },
  {
    name: "scroll-anchor-demo",
    type: "registry:example",
    title: "Scroll anchor",
    description:
      "Streaming never steals your scroll position; a pill offers the way back down.",
    categories: ["thread"],
    registryDependencies: ["elements-scroll-anchor"],
    files: [
      {
        path: "elements/scroll-anchor.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ScrollAnchorDemo",
      slug: "scroll-anchor",
      replay: true,
    },
  },
  {
    name: "canvas-split-demo",
    type: "registry:example",
    title: "Canvas",
    description:
      "The thread steps aside and the document takes the room, still being written as you read.",
    categories: ["thread"],
    registryDependencies: ["elements-canvas-split"],
    files: [
      {
        path: "elements/canvas-split.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "CanvasSplitDemo",
      slug: "canvas-split",
      wide: true,
      replay: true,
    },
  },
  {
    name: "connection-state-demo",
    type: "registry:example",
    title: "Connection state",
    description:
      "The socket drops, the run keeps going on the server, and the stream is picked back up.",
    categories: ["thread"],
    registryDependencies: ["elements-connection-state"],
    files: [
      {
        path: "elements/connection-state.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ConnectionStateDemo",
      slug: "connection-state",
      replay: true,
    },
  },
  {
    name: "shared-conversation-demo",
    type: "registry:example",
    title: "Shared conversation",
    description:
      "A read-only transcript someone sent you, with a way to pick it up yourself.",
    categories: ["thread"],
    registryDependencies: ["elements-shared-conversation"],
    files: [
      {
        path: "elements/shared-conversation.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SharedConversationDemo",
      slug: "shared-conversation",
    },
  },
  {
    name: "conversation-search-demo",
    type: "registry:example",
    title: "Search in conversation",
    description:
      "Find inside a long thread, with every hit marked down the scrollbar.",
    categories: ["thread"],
    registryDependencies: ["elements-conversation-search"],
    files: [
      {
        path: "elements/conversation-search.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ConversationSearchDemo",
      slug: "conversation-search",
    },
  },
  {
    name: "thread-search-demo",
    type: "registry:example",
    title: "Thread search",
    description:
      "History you can actually get back into: pinned first, then grouped by when.",
    categories: ["thread"],
    registryDependencies: ["elements-thread-search"],
    files: [
      {
        path: "elements/thread-search.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ThreadSearchDemo",
      slug: "thread-search",
    },
  },
  {
    name: "launcher-bubble-demo",
    type: "registry:example",
    title: "Launcher",
    description: "The floating entry point, and the panel it opens into.",
    categories: ["thread"],
    registryDependencies: ["elements-launcher-bubble"],
    files: [
      {
        path: "elements/launcher-bubble.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "LauncherBubbleDemo",
      slug: "launcher-bubble",
      replay: true,
    },
  },
  {
    name: "settings-panel-demo",
    type: "registry:example",
    title: "Settings",
    description:
      "Model, system prompt, temperature, and what the assistant is allowed to do.",
    categories: ["thread"],
    registryDependencies: ["elements-settings-panel"],
    files: [
      {
        path: "elements/settings-panel.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SettingsPanelDemo",
      slug: "settings-panel",
    },
  },
  {
    name: "onboarding-demo",
    type: "registry:example",
    title: "Onboarding",
    description:
      "First run: three moves that teach what this assistant is actually for.",
    categories: ["thread"],
    registryDependencies: ["elements-onboarding"],
    files: [
      {
        path: "elements/onboarding.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "OnboardingDemo",
      slug: "onboarding",
    },
  },
  {
    name: "mobile-composer-demo",
    type: "registry:example",
    title: "Mobile composer",
    description:
      "The bottom sheet: keyboard-aware, quick actions above, thumb-sized targets.",
    categories: ["thread"],
    registryDependencies: ["elements-mobile-composer"],
    files: [
      {
        path: "elements/mobile-composer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MobileComposerDemo",
      slug: "mobile-composer",
    },
  },
  {
    name: "thread-demo",
    type: "registry:example",
    title: "Thread",
    description:
      "A complete chat container with messages, composer, auto-scroll, and accessibility built in.",
    categories: ["aui-connected"],
    registryDependencies: ["thread"],
    files: [
      {
        path: "elements/thread.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiThreadDemo",
      slug: "thread",
      wide: true,
      connection: "AUI",
    },
  },
  {
    name: "assistant-modal-demo",
    type: "registry:example",
    title: "Assistant modal",
    description:
      "A floating chat bubble for support widgets, help desks, and embedded assistants, with a thread list and a resizable window.",
    categories: ["aui-connected"],
    registryDependencies: ["assistant-modal"],
    files: [
      {
        path: "elements/assistant-modal.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiAssistantModalDemo",
      slug: "assistant-modal",
      wide: true,
      connection: "AUI",
    },
  },
  {
    name: "assistant-sidebar-demo",
    type: "registry:example",
    title: "Assistant sidebar",
    description:
      "A resizable side panel for copilot experiences and contextual assistance.",
    categories: ["aui-connected"],
    registryDependencies: ["assistant-sidebar"],
    files: [
      {
        path: "elements/assistant-sidebar.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiAssistantSidebarDemo",
      slug: "assistant-sidebar",
      wide: true,
      connection: "AUI",
    },
  },
  {
    name: "thread-list-demo",
    type: "registry:example",
    title: "Thread list",
    description:
      "Runtime-backed conversation switching with search, active selection, and thread actions.",
    categories: ["aui-connected"],
    registryDependencies: ["thread-list"],
    files: [
      {
        path: "elements/thread-list.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiThreadListDemo",
      slug: "thread-list",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "thread-list-demo",
        },
        {
          label: "Static",
          name: "thread-list-static",
        },
      ],
    },
  },
  {
    name: "thread-list-static",
    type: "registry:example",
    title: "Thread list: Static",
    registryDependencies: ["elements-thread-list"],
    files: [
      {
        path: "elements/thread-list.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ThreadListDemo",
      variantOf: "thread-list-demo",
    },
  },
  {
    name: "thread-list-sidebar-demo",
    type: "registry:example",
    title: "Thread list sidebar",
    description:
      "A complete sidebar shell that places the runtime thread list beside the active conversation.",
    categories: ["aui-connected"],
    registryDependencies: ["threadlist-sidebar"],
    files: [
      {
        path: "elements/thread-list-sidebar.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiThreadListSidebarDemo",
      slug: "thread-list-sidebar",
      wide: true,
      connection: "AUI",
    },
  },
  {
    name: "orb-demo",
    type: "registry:example",
    title: "Orb",
    description:
      "The realtime voice orb, with connection, mute, and speaking state controls.",
    categories: ["aui-connected"],
    registryDependencies: ["voice"],
    files: [
      {
        path: "elements/voice.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiVoiceDemo",
      slug: "orb",
      connection: "AUI",
      variants: [
        {
          label: "Session",
          name: "orb-demo",
        },
        {
          label: "States",
          name: "orb-states",
        },
        {
          label: "Palettes",
          name: "orb-palettes",
        },
      ],
    },
  },
  {
    name: "orb-states",
    type: "registry:example",
    title: "Orb: States",
    registryDependencies: ["voice"],
    files: [
      {
        path: "elements/voice.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiVoiceStatesDemo",
      variantOf: "orb-demo",
    },
  },
  {
    name: "orb-palettes",
    type: "registry:example",
    title: "Orb: Palettes",
    registryDependencies: ["voice"],
    files: [
      {
        path: "elements/voice.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiVoicePalettesDemo",
      variantOf: "orb-demo",
    },
  },
  {
    name: "reasoning-demo",
    type: "registry:example",
    title: "Reasoning",
    description:
      "A collapsible renderer for assistant reasoning that follows the active message part.",
    categories: ["aui-connected"],
    registryDependencies: ["reasoning"],
    files: [
      {
        path: "elements/reasoning.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiReasoningDemo",
      slug: "reasoning",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "reasoning-demo",
        },
        {
          label: "Static",
          name: "reasoning-static",
        },
      ],
    },
  },
  {
    name: "reasoning-static",
    type: "registry:example",
    title: "Reasoning: Static",
    registryDependencies: ["elements-reasoning-panel"],
    files: [
      {
        path: "elements/reasoning-panel.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ReasoningPanelDemo",
      variantOf: "reasoning-demo",
    },
  },
  {
    name: "message-timing-demo",
    type: "registry:example",
    title: "Message timing",
    description:
      "Streaming statistics for the current message, including first token, total time, and speed.",
    categories: ["aui-connected"],
    registryDependencies: ["message-timing"],
    files: [
      {
        path: "elements/message-timing.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiMessageTimingDemo",
      slug: "message-timing",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "message-timing-demo",
        },
        {
          label: "Static",
          name: "message-timing-static",
        },
      ],
    },
  },
  {
    name: "message-timing-static",
    type: "registry:example",
    title: "Message timing: Static",
    registryDependencies: ["elements-message-timing"],
    files: [
      {
        path: "elements/message-timing.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MessageTimingDemo",
      variantOf: "message-timing-demo",
    },
  },
  {
    name: "conversation-map-demo",
    type: "registry:example",
    title: "Conversation map",
    description:
      "A rail of the whole thread: one tick per turn, the turn being read marked and the ones on screen deepened, a hover preview, and a click that jumps there.",
    categories: ["aui-connected"],
    registryDependencies: ["conversation-map"],
    files: [
      {
        path: "elements/conversation-map.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiConversationMapDemo",
      slug: "conversation-map",
      wide: true,
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "conversation-map-demo",
        },
        {
          label: "Static",
          name: "conversation-map-static",
        },
      ],
    },
  },
  {
    name: "conversation-map-static",
    type: "registry:example",
    title: "Conversation map: Static",
    registryDependencies: ["elements-conversation-map"],
    files: [
      {
        path: "elements/conversation-map.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ConversationMapDemo",
      variantOf: "conversation-map-demo",
      wide: true,
    },
  },
  {
    name: "context-display-demo",
    type: "registry:example",
    title: "Context display",
    description:
      "Model context usage as a ring, bar, or text value with a detailed hover view.",
    categories: ["aui-connected"],
    registryDependencies: ["context-display"],
    files: [
      {
        path: "elements/context-display.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiContextDisplayDemo",
      slug: "context-display",
      connection: "AUI",
    },
  },
  {
    name: "mcp-config-demo",
    type: "registry:example",
    title: "MCP config dialog",
    description:
      "A dialog for connectors and custom MCP servers, including authentication and connection state.",
    categories: ["aui-connected"],
    registryDependencies: ["mcp-config"],
    files: [
      {
        path: "elements/mcp-config.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiMcpConfigDemo",
      slug: "mcp-config",
      connection: "AUI",
    },
  },
  {
    name: "attachment-demo",
    type: "registry:example",
    title: "Attachment",
    description:
      "Runtime attachments for the composer and messages, with previews, progress, and removal.",
    categories: ["aui-connected"],
    registryDependencies: ["attachment"],
    files: [
      {
        path: "elements/attachment.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiAttachmentDemo",
      slug: "attachment",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "attachment-demo",
        },
        {
          label: "Static",
          name: "attachment-static",
        },
      ],
    },
  },
  {
    name: "attachment-static",
    type: "registry:example",
    title: "Attachment: Static",
    registryDependencies: ["elements-message-attachment"],
    files: [
      {
        path: "elements/message-attachment.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MessageAttachmentDemo",
      variantOf: "attachment-demo",
    },
  },
  {
    name: "follow-up-suggestions-demo",
    type: "registry:example",
    title: "Follow-up suggestions",
    description:
      "Prompt chips populated from the runtime's generated follow-up suggestions.",
    categories: ["aui-connected"],
    registryDependencies: ["follow-up-suggestions"],
    files: [
      {
        path: "elements/follow-up-suggestions.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiFollowUpSuggestionsDemo",
      slug: "follow-up-suggestions",
      wide: true,
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "follow-up-suggestions-demo",
        },
        {
          label: "Pills",
          name: "follow-up-suggestions-pills",
        },
        {
          label: "List",
          name: "follow-up-suggestions-list",
        },
      ],
    },
  },
  {
    name: "follow-up-suggestions-pills",
    type: "registry:example",
    title: "Follow-up suggestions: Pills",
    registryDependencies: ["elements-suggestions"],
    files: [
      {
        path: "elements/suggestions.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SuggestionsDemo",
      variantOf: "follow-up-suggestions-demo",
      wide: true,
    },
  },
  {
    name: "follow-up-suggestions-list",
    type: "registry:example",
    title: "Follow-up suggestions: List",
    registryDependencies: ["elements-suggestions"],
    files: [
      {
        path: "elements/suggestions.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SuggestionsListDemo",
      variantOf: "follow-up-suggestions-demo",
      wide: true,
    },
  },
  {
    name: "tool-fallback-demo",
    type: "registry:example",
    title: "Tool fallback",
    description:
      "The default runtime renderer for tool calls that do not have dedicated UI.",
    categories: ["aui-connected"],
    registryDependencies: ["tool-fallback"],
    files: [
      {
        path: "elements/tool-fallback.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiToolFallbackDemo",
      slug: "tool-fallback",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "tool-fallback-demo",
        },
        {
          label: "Receipt",
          name: "tool-fallback-receipt",
        },
      ],
    },
  },
  {
    name: "tool-fallback-receipt",
    type: "registry:example",
    title: "Tool fallback: Receipt",
    registryDependencies: ["tool-fallback"],
    files: [
      {
        path: "elements/tool-fallback.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiToolFallbackReceiptDemo",
      variantOf: "tool-fallback-demo",
    },
  },
  {
    name: "tool-group-demo",
    type: "registry:example",
    title: "Tool group",
    description:
      "A collapsible runtime wrapper around consecutive tool calls in one assistant turn.",
    categories: ["aui-connected"],
    registryDependencies: ["tool-group"],
    files: [
      {
        path: "elements/tool-group.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiToolGroupDemo",
      slug: "tool-group",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "tool-group-demo",
        },
        {
          label: "Static",
          name: "tool-group-static",
        },
      ],
    },
  },
  {
    name: "tool-group-static",
    type: "registry:example",
    title: "Tool group: Static",
    registryDependencies: ["elements-tool-group"],
    files: [
      {
        path: "elements/tool-group.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ToolGroupDemo",
      variantOf: "tool-group-demo",
    },
  },
  {
    name: "quote-demo",
    type: "registry:example",
    title: "Quote",
    description:
      "Select message text, quote it from a floating toolbar, and carry it into the composer.",
    categories: ["aui-connected"],
    registryDependencies: ["quote"],
    files: [
      {
        path: "elements/quote.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiQuoteDemo",
      slug: "quote",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "quote-demo",
        },
        {
          label: "Static",
          name: "quote-static",
        },
      ],
    },
  },
  {
    name: "quote-static",
    type: "registry:example",
    title: "Quote: Static",
    registryDependencies: ["elements-quote-reply"],
    files: [
      {
        path: "elements/quote-reply.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "QuoteReplyDemo",
      variantOf: "quote-demo",
    },
  },
  {
    name: "sources-demo",
    type: "registry:example",
    title: "Sources",
    description:
      "Runtime source links for URLs, with an opt-in favicon, and file badges for documents.",
    categories: ["aui-connected"],
    registryDependencies: ["sources"],
    files: [
      {
        path: "elements/sources.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiSourcesDemo",
      slug: "sources",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "sources-demo",
        },
        {
          label: "Variants",
          name: "sources-variants",
        },
        {
          label: "Static",
          name: "sources-static",
        },
      ],
    },
  },
  {
    name: "sources-variants",
    type: "registry:example",
    title: "Sources: Variants",
    registryDependencies: ["sources"],
    files: [
      {
        path: "elements/sources.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiSourcesVariantsDemo",
      variantOf: "sources-demo",
    },
  },
  {
    name: "sources-static",
    type: "registry:example",
    title: "Sources: Static",
    registryDependencies: ["elements-sources"],
    files: [
      {
        path: "elements/sources.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SourcesDemo",
      variantOf: "sources-demo",
    },
  },
  {
    name: "image-demo",
    type: "registry:example",
    title: "Image",
    description:
      "Image message parts with preview, loading states, actions, and a fullscreen view.",
    categories: ["aui-connected"],
    registryDependencies: ["image"],
    files: [
      {
        path: "elements/image.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiImageDemo",
      slug: "image",
      connection: "AUI",
    },
  },
  {
    name: "file-demo",
    type: "registry:example",
    title: "File",
    description:
      "File message parts with type-aware icons, filename, size, and download actions.",
    categories: ["aui-connected"],
    registryDependencies: ["file"],
    files: [
      {
        path: "elements/file.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiFileDemo",
      slug: "file",
      connection: "AUI",
    },
  },
  {
    name: "model-selector-demo",
    type: "registry:example",
    title: "Model selector",
    description:
      "A searchable runtime model picker with grouped providers and reasoning effort controls.",
    categories: ["aui-connected"],
    registryDependencies: ["model-selector"],
    files: [
      {
        path: "elements/model-selector.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiModelSelectorDemo",
      slug: "model-selector",
      connection: "AUI",
      variants: [
        {
          label: "Runtime",
          name: "model-selector-demo",
        },
        {
          label: "Static",
          name: "model-selector-static",
        },
      ],
    },
  },
  {
    name: "model-selector-static",
    type: "registry:example",
    title: "Model selector: Static",
    registryDependencies: ["elements-model-picker"],
    files: [
      {
        path: "elements/model-picker.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ModelPickerDemo",
      variantOf: "model-selector-demo",
    },
  },
  {
    name: "composer-trigger-popover-demo",
    type: "registry:example",
    title: "Composer trigger popover",
    description:
      "A character-triggered picker for mentions, slash commands, and nested composer actions.",
    categories: ["aui-connected"],
    registryDependencies: ["composer-trigger-popover"],
    files: [
      {
        path: "elements/composer-trigger-popover.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiComposerTriggerPopoverDemo",
      slug: "composer-trigger-popover",
      connection: "AUI",
    },
  },
  {
    name: "directive-text-demo",
    type: "registry:example",
    title: "Directive text",
    description:
      "A message renderer that turns mention directives into inline, runtime-aware chips.",
    categories: ["aui-connected"],
    registryDependencies: ["directive-text"],
    files: [
      {
        path: "elements/directive-text.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiDirectiveTextDemo",
      slug: "directive-text",
      connection: "AUI",
    },
  },
  {
    name: "markdown-text-demo",
    type: "registry:example",
    title: "Markdown text",
    description:
      "Assistant markdown with headings, lists, links, tables, and code blocks.",
    categories: ["renderers"],
    registryDependencies: ["markdown-text"],
    files: [
      {
        path: "elements/markdown-text.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiMarkdownTextDemo",
      slug: "markdown-text",
      wide: true,
      connection: "AUI",
    },
  },
  {
    name: "syntax-highlighter-demo",
    type: "registry:example",
    title: "Syntax highlighter",
    description:
      "Prism-based code highlighting for assistant markdown code blocks.",
    categories: ["renderers"],
    registryDependencies: ["syntax-highlighter"],
    files: [
      {
        path: "elements/syntax-highlighter.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiSyntaxHighlighterDemo",
      slug: "syntax-highlighter",
    },
  },
  {
    name: "shiki-highlighter-demo",
    type: "registry:example",
    title: "Shiki highlighter",
    description:
      "Shiki code highlighting that defers tokenization until a message part settles.",
    categories: ["renderers"],
    registryDependencies: ["shiki-highlighter"],
    files: [
      {
        path: "elements/shiki-highlighter.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiShikiHighlighterDemo",
      slug: "shiki-highlighter",
      connection: "AUI",
    },
  },
  {
    name: "mermaid-diagram-demo",
    type: "registry:example",
    title: "Mermaid diagram",
    description:
      "Mermaid diagrams rendered inside messages, including partial streaming input.",
    categories: ["renderers"],
    registryDependencies: ["mermaid-diagram"],
    files: [
      {
        path: "elements/mermaid-diagram.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiMermaidDiagramDemo",
      slug: "mermaid-diagram",
    },
  },
  {
    name: "generative-ui-demo",
    type: "registry:example",
    title: "Generative UI",
    description:
      "A styled component library for rendering structured generative UI output.",
    categories: ["renderers"],
    registryDependencies: ["generative-ui"],
    files: [
      {
        path: "elements/generative-ui.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiGenerativeUIDemo",
      slug: "generative-ui",
      wide: true,
    },
  },
  {
    name: "tooltip-icon-button-demo",
    type: "registry:example",
    title: "Tooltip icon button",
    description:
      "An accessible icon button with a tooltip label and shared interaction states.",
    categories: ["primitives"],
    registryDependencies: ["tooltip-icon-button"],
    files: [
      {
        path: "elements/tooltip-icon-button.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiTooltipIconButtonDemo",
      slug: "tooltip-icon-button",
    },
  },
  {
    name: "logos-demo",
    type: "registry:example",
    title: "Model logos",
    description:
      "Inline SVG marks for OpenAI, Anthropic, and Google model providers.",
    categories: ["primitives"],
    registryDependencies: ["logos"],
    files: [
      {
        path: "elements/logos.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiLogosDemo",
      slug: "logos",
    },
  },
  {
    name: "heat-graph-demo",
    type: "registry:example",
    title: "Heat graph",
    description:
      "An activity heat map with month labels, weekday labels, legend, and tooltip.",
    categories: ["primitives"],
    registryDependencies: ["heat-graph"],
    files: [
      {
        path: "elements/heat-graph.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiHeatGraphDemo",
      slug: "heat-graph",
      wide: true,
    },
  },
  {
    name: "elements-agent-status-demo",
    type: "registry:example",
    title: "Agent status",
    registryDependencies: ["elements-agent-status"],
    files: [
      {
        path: "elements/agent-status.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AgentStatusDemo",
      replay: true,
    },
  },
  {
    name: "elements-task-card-demo",
    type: "registry:example",
    title: "Task card",
    registryDependencies: ["elements-task-card"],
    files: [
      {
        path: "elements/task-card.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TaskCardDemo",
      replay: true,
    },
  },
  {
    name: "elements-voice-conversation-demo",
    type: "registry:example",
    title: "Voice conversation",
    registryDependencies: ["elements-voice-conversation"],
    files: [
      {
        path: "elements/voice-conversation.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "VoiceConversationDemo",
      replay: true,
    },
  },
  {
    name: "elements-voice-demo",
    type: "registry:example",
    title: "Voice Orb",
    registryDependencies: ["elements-voice"],
    files: [
      {
        path: "elements/voice.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiVoiceStatesDemo",
      variants: [
        {
          label: "States",
          name: "elements-voice-demo",
        },
        {
          label: "Palettes",
          name: "elements-voice-palettes",
        },
      ],
    },
  },
  {
    name: "elements-voice-palettes",
    type: "registry:example",
    title: "Voice Orb: Palettes",
    registryDependencies: ["elements-voice"],
    files: [
      {
        path: "elements/voice.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiVoicePalettesDemo",
      variantOf: "elements-voice-demo",
    },
  },
  {
    name: "elements-model-selector-demo",
    type: "registry:example",
    title: "Model Selector",
    registryDependencies: ["elements-model-selector"],
    files: [
      {
        path: "elements/model-selector.aui.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AuiModelSelectorDemo",
    },
  },
  {
    name: "select-demo",
    type: "registry:example",
    title: "Select",
    registryDependencies: ["select"],
    files: [
      {
        path: "elements/select.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SelectSample",
      variants: [
        {
          label: "Default",
          name: "select-demo",
        },
        {
          label: "Groups",
          name: "select-groups",
        },
        {
          label: "Sizes",
          name: "select-sizes",
        },
        {
          label: "Placeholder",
          name: "select-placeholder",
        },
        {
          label: "Disabled items",
          name: "select-disabled-items",
        },
        {
          label: "Disabled",
          name: "select-disabled",
        },
        {
          label: "Scrollable",
          name: "select-scrollable",
        },
      ],
    },
  },
  {
    name: "select-groups",
    type: "registry:example",
    title: "Select: Groups",
    registryDependencies: ["select"],
    files: [
      {
        path: "elements/select.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SelectGroupsSample",
      variantOf: "select-demo",
    },
  },
  {
    name: "select-sizes",
    type: "registry:example",
    title: "Select: Sizes",
    registryDependencies: ["select"],
    files: [
      {
        path: "elements/select.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SelectSizesSample",
      variantOf: "select-demo",
    },
  },
  {
    name: "select-placeholder",
    type: "registry:example",
    title: "Select: Placeholder",
    registryDependencies: ["select"],
    files: [
      {
        path: "elements/select.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SelectPlaceholderSample",
      variantOf: "select-demo",
    },
  },
  {
    name: "select-disabled-items",
    type: "registry:example",
    title: "Select: Disabled items",
    registryDependencies: ["select"],
    files: [
      {
        path: "elements/select.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SelectDisabledItemsSample",
      variantOf: "select-demo",
    },
  },
  {
    name: "select-disabled",
    type: "registry:example",
    title: "Select: Disabled",
    registryDependencies: ["select"],
    files: [
      {
        path: "elements/select.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SelectDisabledSample",
      variantOf: "select-demo",
    },
  },
  {
    name: "select-scrollable",
    type: "registry:example",
    title: "Select: Scrollable",
    registryDependencies: ["select"],
    files: [
      {
        path: "elements/select.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "SelectScrollableSample",
      variantOf: "select-demo",
    },
  },
  {
    name: "tabs-demo",
    type: "registry:example",
    title: "Tabs",
    registryDependencies: ["tabs"],
    files: [
      {
        path: "elements/tabs.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TabsSample",
      variants: [
        {
          label: "Default",
          name: "tabs-demo",
        },
        {
          label: "Variants",
          name: "tabs-variants",
        },
        {
          label: "Icons",
          name: "tabs-icons",
        },
        {
          label: "Controlled",
          name: "tabs-controlled",
        },
        {
          label: "Links",
          name: "tabs-links",
        },
      ],
    },
  },
  {
    name: "tabs-variants",
    type: "registry:example",
    title: "Tabs: Variants",
    registryDependencies: ["tabs"],
    files: [
      {
        path: "elements/tabs.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TabsVariantsSample",
      variantOf: "tabs-demo",
    },
  },
  {
    name: "tabs-icons",
    type: "registry:example",
    title: "Tabs: Icons",
    registryDependencies: ["tabs"],
    files: [
      {
        path: "elements/tabs.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TabsWithIconsSample",
      variantOf: "tabs-demo",
    },
  },
  {
    name: "tabs-controlled",
    type: "registry:example",
    title: "Tabs: Controlled",
    registryDependencies: ["tabs"],
    files: [
      {
        path: "elements/tabs.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TabsControlledSample",
      variantOf: "tabs-demo",
    },
  },
  {
    name: "tabs-links",
    type: "registry:example",
    title: "Tabs: Links",
    registryDependencies: ["tabs"],
    files: [
      {
        path: "elements/tabs.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "TabsAsLinkSample",
      variantOf: "tabs-demo",
    },
  },
  {
    name: "accordion-demo",
    type: "registry:example",
    title: "Accordion",
    registryDependencies: ["accordion"],
    files: [
      {
        path: "elements/accordion.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AccordionSample",
      variants: [
        {
          label: "Default",
          name: "accordion-demo",
        },
        {
          label: "Multiple",
          name: "accordion-multiple",
        },
        {
          label: "Icons",
          name: "accordion-icons",
        },
        {
          label: "Controlled",
          name: "accordion-controlled",
        },
        {
          label: "FAQ",
          name: "accordion-faq",
        },
      ],
    },
  },
  {
    name: "accordion-multiple",
    type: "registry:example",
    title: "Accordion: Multiple",
    registryDependencies: ["accordion"],
    files: [
      {
        path: "elements/accordion.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AccordionMultipleSample",
      variantOf: "accordion-demo",
    },
  },
  {
    name: "accordion-icons",
    type: "registry:example",
    title: "Accordion: Icons",
    registryDependencies: ["accordion"],
    files: [
      {
        path: "elements/accordion.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AccordionWithIconsSample",
      variantOf: "accordion-demo",
    },
  },
  {
    name: "accordion-controlled",
    type: "registry:example",
    title: "Accordion: Controlled",
    registryDependencies: ["accordion"],
    files: [
      {
        path: "elements/accordion.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AccordionControlledSample",
      variantOf: "accordion-demo",
    },
  },
  {
    name: "accordion-faq",
    type: "registry:example",
    title: "Accordion: FAQ",
    registryDependencies: ["accordion"],
    files: [
      {
        path: "elements/accordion.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "AccordionFAQSample",
      variantOf: "accordion-demo",
    },
  },
  {
    name: "badge-demo",
    type: "registry:example",
    title: "Badge",
    registryDependencies: ["badge"],
    files: [
      {
        path: "elements/badge.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "BadgeSample",
      variants: [
        {
          label: "Default",
          name: "badge-demo",
        },
        {
          label: "Icons",
          name: "badge-icons",
        },
        {
          label: "Links",
          name: "badge-links",
        },
        {
          label: "Animated",
          name: "badge-animated",
        },
      ],
    },
  },
  {
    name: "badge-icons",
    type: "registry:example",
    title: "Badge: Icons",
    registryDependencies: ["badge"],
    files: [
      {
        path: "elements/badge.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "BadgeWithIconSample",
      variantOf: "badge-demo",
    },
  },
  {
    name: "badge-links",
    type: "registry:example",
    title: "Badge: Links",
    registryDependencies: ["badge"],
    files: [
      {
        path: "elements/badge.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "BadgeAsLinkSample",
      variantOf: "badge-demo",
    },
  },
  {
    name: "badge-animated",
    type: "registry:example",
    title: "Badge: Animated",
    registryDependencies: ["badge"],
    files: [
      {
        path: "elements/badge.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "BadgeAnimatedSample",
      variantOf: "badge-demo",
    },
  },
  {
    name: "diff-viewer-demo",
    type: "registry:example",
    title: "Diff Viewer",
    registryDependencies: ["diff-viewer"],
    files: [
      {
        path: "elements/diff-viewer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DiffViewerSample",
      variants: [
        {
          label: "Unified",
          name: "diff-viewer-demo",
        },
        {
          label: "Split",
          name: "diff-viewer-split",
        },
        {
          label: "View modes",
          name: "diff-viewer-view-modes",
        },
        {
          label: "Variants",
          name: "diff-viewer-variants",
        },
        {
          label: "Sizes",
          name: "diff-viewer-sizes",
        },
      ],
    },
  },
  {
    name: "diff-viewer-split",
    type: "registry:example",
    title: "Diff Viewer: Split",
    registryDependencies: ["diff-viewer"],
    files: [
      {
        path: "elements/diff-viewer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DiffViewerSplitSample",
      variantOf: "diff-viewer-demo",
    },
  },
  {
    name: "diff-viewer-view-modes",
    type: "registry:example",
    title: "Diff Viewer: View modes",
    registryDependencies: ["diff-viewer"],
    files: [
      {
        path: "elements/diff-viewer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DiffViewerViewModesSample",
      variantOf: "diff-viewer-demo",
    },
  },
  {
    name: "diff-viewer-variants",
    type: "registry:example",
    title: "Diff Viewer: Variants",
    registryDependencies: ["diff-viewer"],
    files: [
      {
        path: "elements/diff-viewer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DiffViewerVariantsSample",
      variantOf: "diff-viewer-demo",
    },
  },
  {
    name: "diff-viewer-sizes",
    type: "registry:example",
    title: "Diff Viewer: Sizes",
    registryDependencies: ["diff-viewer"],
    files: [
      {
        path: "elements/diff-viewer.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DiffViewerSizesSample",
      variantOf: "diff-viewer-demo",
    },
  },
  {
    name: "dot-matrix-demo",
    type: "registry:example",
    title: "Dot Matrix",
    registryDependencies: ["dot-matrix"],
    files: [
      {
        path: "elements/dot-matrix.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DotMatrixSample",
      variants: [
        {
          label: "Default",
          name: "dot-matrix-demo",
        },
        {
          label: "Lifecycle",
          name: "dot-matrix-lifecycle",
        },
        {
          label: "Inline",
          name: "dot-matrix-inline",
        },
        {
          label: "Sizes",
          name: "dot-matrix-sizes",
        },
      ],
    },
  },
  {
    name: "dot-matrix-lifecycle",
    type: "registry:example",
    title: "Dot Matrix: Lifecycle",
    registryDependencies: ["dot-matrix"],
    files: [
      {
        path: "elements/dot-matrix.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DotMatrixLifecycleSample",
      variantOf: "dot-matrix-demo",
    },
  },
  {
    name: "dot-matrix-inline",
    type: "registry:example",
    title: "Dot Matrix: Inline",
    registryDependencies: ["dot-matrix"],
    files: [
      {
        path: "elements/dot-matrix.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DotMatrixInlineSample",
      variantOf: "dot-matrix-demo",
    },
  },
  {
    name: "dot-matrix-sizes",
    type: "registry:example",
    title: "Dot Matrix: Sizes",
    registryDependencies: ["dot-matrix"],
    files: [
      {
        path: "elements/dot-matrix.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DotMatrixSizesSample",
      variantOf: "dot-matrix-demo",
    },
  },
  {
    name: "number-roll-demo",
    type: "registry:example",
    title: "Number Roll",
    registryDependencies: ["number-roll"],
    files: [
      {
        path: "elements/number-roll.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "NumberRollSample",
      variants: [
        {
          label: "Default",
          name: "number-roll-demo",
        },
        {
          label: "Compact",
          name: "number-roll-compact",
        },
        {
          label: "Format",
          name: "number-roll-format",
        },
        {
          label: "Live",
          name: "number-roll-live",
        },
      ],
    },
  },
  {
    name: "number-roll-compact",
    type: "registry:example",
    title: "Number Roll: Compact",
    registryDependencies: ["number-roll"],
    files: [
      {
        path: "elements/number-roll.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "NumberRollCompactSample",
      variantOf: "number-roll-demo",
    },
  },
  {
    name: "number-roll-format",
    type: "registry:example",
    title: "Number Roll: Format",
    registryDependencies: ["number-roll"],
    files: [
      {
        path: "elements/number-roll.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "NumberRollFormatSample",
      variantOf: "number-roll-demo",
    },
  },
  {
    name: "number-roll-live",
    type: "registry:example",
    title: "Number Roll: Live",
    registryDependencies: ["number-roll"],
    files: [
      {
        path: "elements/number-roll.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "NumberRollLiveSample",
      variantOf: "number-roll-demo",
    },
  },
  {
    name: "direction-demo",
    type: "registry:example",
    title: "Direction Provider",
    registryDependencies: ["direction"],
    files: [
      {
        path: "elements/direction.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DirectionDemo",
    },
  },
  {
    name: "elements-reasoning-demo",
    type: "registry:example",
    title: "Reasoning Panel",
    registryDependencies: ["elements-reasoning"],
    files: [
      {
        path: "elements/reasoning.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ReasoningDemo",
    },
  },
  {
    name: "elements-context-display-demo",
    type: "registry:example",
    title: "Context Display Core",
    registryDependencies: ["elements-context-display"],
    files: [
      {
        path: "elements/context-display.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ContextDisplayDemo",
    },
  },
  {
    name: "elements-shiki-highlighter-demo",
    type: "registry:example",
    title: "Shiki Highlighter",
    registryDependencies: ["elements-shiki-highlighter"],
    files: [
      {
        path: "elements/shiki-highlighter.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "ShikiHighlighterDemo",
    },
  },
  {
    name: "elements-mermaid-diagram-demo",
    type: "registry:example",
    title: "Mermaid Diagram",
    registryDependencies: ["elements-mermaid-diagram"],
    files: [
      {
        path: "elements/mermaid-diagram.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "MermaidDiagramDemo",
    },
  },
  {
    name: "elements-directive-text-demo",
    type: "registry:example",
    title: "Directive Text",
    registryDependencies: ["elements-directive-text"],
    files: [
      {
        path: "elements/directive-text.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "DirectiveTextDemo",
    },
  },
  {
    name: "elements-collapsible-root-demo",
    type: "registry:example",
    title: "Collapsible Root",
    registryDependencies: ["elements-collapsible-root"],
    files: [
      {
        path: "elements/collapsible-root.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "CollapsibleRootDemo",
    },
  },
  {
    name: "elements-generative-markdown-demo",
    type: "registry:example",
    title: "Generative Markdown",
    registryDependencies: ["elements-generative-markdown"],
    files: [
      {
        path: "elements/generative-markdown.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "GenerativeMarkdownDemo",
    },
  },
  {
    name: "eve-ask-question-demo",
    type: "registry:example",
    title: "Eve Ask Question",
    registryDependencies: ["eve-ask-question"],
    files: [
      {
        path: "elements/eve-ask-question.tsx",
        type: "registry:example",
      },
    ],
    meta: {
      export: "EveAskQuestionDemo",
    },
  },
];
