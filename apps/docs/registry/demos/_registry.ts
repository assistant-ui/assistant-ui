import type { RegistryItem } from "../schema";

/** The Library's previews of registry items that have no /elements demo. */
export const demos: RegistryItem[] = [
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
];
