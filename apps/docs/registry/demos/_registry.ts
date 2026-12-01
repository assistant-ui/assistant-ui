import type { RegistryItem } from "../schema";

/** The Library's previews of registry items that have no /elements demo. */
export const demos: RegistryItem[] = [
  {
    name: "mcp-config-demo",
    type: "registry:example",
    registryDependencies: ["mcp-config"],
    files: [
      { path: "demos/elements/mcp-config.tsx", type: "registry:example" },
    ],
  },
  {
    name: "attachment-demo",
    type: "registry:example",
    registryDependencies: ["attachment"],
    files: [
      { path: "demos/elements/attachment.tsx", type: "registry:example" },
    ],
  },
  {
    name: "assistant-modal-demo",
    type: "registry:example",
    registryDependencies: ["assistant-modal"],
    files: [
      { path: "demos/elements/assistant-modal.tsx", type: "registry:example" },
    ],
  },
  {
    name: "attachment-state-demo",
    type: "registry:example",
    registryDependencies: ["elements-attachment-state"],
    files: [
      { path: "demos/elements/attachment-state.tsx", type: "registry:example" },
    ],
  },
  {
    name: "collapsible-root-demo",
    type: "registry:example",
    registryDependencies: ["elements-collapsible-root"],
    files: [
      { path: "demos/elements/collapsible-root.tsx", type: "registry:example" },
    ],
  },
  {
    name: "context-display-demo",
    type: "registry:example",
    registryDependencies: ["elements-context-display"],
    files: [
      { path: "demos/elements/context-display.tsx", type: "registry:example" },
    ],
  },
  {
    name: "directive-text-demo",
    type: "registry:example",
    registryDependencies: ["elements-directive-text"],
    files: [
      { path: "demos/elements/directive-text.tsx", type: "registry:example" },
    ],
  },
  {
    name: "generative-markdown-demo",
    type: "registry:example",
    registryDependencies: ["elements-generative-markdown"],
    files: [
      {
        path: "demos/elements/generative-markdown.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "mermaid-diagram-demo",
    type: "registry:example",
    registryDependencies: ["elements-mermaid-diagram"],
    files: [
      { path: "demos/elements/mermaid-diagram.tsx", type: "registry:example" },
    ],
  },
  {
    name: "receipt-focus-demo",
    type: "registry:example",
    registryDependencies: ["elements-receipt-focus"],
    files: [
      { path: "demos/elements/receipt-focus.tsx", type: "registry:example" },
    ],
  },
  {
    name: "reasoning-demo",
    type: "registry:example",
    registryDependencies: ["elements-reasoning"],
    files: [{ path: "demos/elements/reasoning.tsx", type: "registry:example" }],
  },
  {
    name: "shiki-highlighter-demo",
    type: "registry:example",
    registryDependencies: ["elements-shiki-highlighter"],
    files: [
      {
        path: "demos/elements/shiki-highlighter.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "surfaces-demo",
    type: "registry:example",
    registryDependencies: ["elements-surfaces"],
    files: [{ path: "demos/elements/surfaces.tsx", type: "registry:example" }],
  },
  {
    name: "direction-demo",
    type: "registry:example",
    registryDependencies: ["direction"],
    files: [{ path: "demos/ui/direction.tsx", type: "registry:example" }],
  },
  {
    name: "eve-ask-question-demo",
    type: "registry:example",
    registryDependencies: ["eve-ask-question"],
    files: [
      {
        path: "demos/pages-and-backends/eve-ask-question.tsx",
        type: "registry:example",
      },
    ],
  },
  {
    name: "ai-sdk-quick-start-demo",
    type: "registry:example",
    registryDependencies: ["chat/b/ai-sdk-quick-start/json"],
    files: [
      {
        path: "demos/pages-and-backends/ai-sdk-quick-start.tsx",
        type: "registry:example",
      },
      {
        path: "demos/pages-and-backends/ai-sdk-route.ts",
        type: "registry:lib",
      },
    ],
  },
  {
    name: "ai-sdk-backend-demo",
    type: "registry:example",
    registryDependencies: ["ai-sdk-backend"],
    files: [
      {
        path: "demos/pages-and-backends/ai-sdk-backend.tsx",
        type: "registry:example",
      },
      {
        path: "demos/pages-and-backends/ai-sdk-route.ts",
        type: "registry:lib",
      },
    ],
  },
  {
    name: "ai-sdk-backend-resumable-demo",
    type: "registry:example",
    registryDependencies: ["ai-sdk-backend-resumable"],
    files: [
      {
        path: "demos/pages-and-backends/ai-sdk-backend-resumable.tsx",
        type: "registry:example",
      },
      {
        path: "demos/pages-and-backends/ai-sdk-route.ts",
        type: "registry:lib",
      },
    ],
  },
  {
    name: "eve-chat-demo",
    type: "registry:example",
    registryDependencies: ["eve-chat"],
    files: [
      {
        path: "demos/pages-and-backends/eve-chat.tsx",
        type: "registry:example",
      },
    ],
  },
];
