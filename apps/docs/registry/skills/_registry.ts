import type { RegistryItem } from "../schema";

/** The assistant-ui/skills commit these files were copied from, the one the Library's skill pages show. */
const SOURCE =
  "https://github.com/assistant-ui/skills/tree/53b2631fa16d2904e10d7cb9382bda4bec04649e/assistant-ui/skills";

/** The agent skills assistant-ui publishes, each a SKILL.md and the reference files it links to. */
export const skills: RegistryItem[] = [
  {
    name: "assistant-ui-skill",
    type: "registry:item",
    title: "assistant-ui",
    description:
      "The overview of assistant-ui that points an agent to the right skill for the job.",
    meta: { source: `${SOURCE}/assistant-ui` },
    files: [
      {
        path: "skills/assistant-ui/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/assistant-ui/SKILL.md",
      },
      {
        path: "skills/assistant-ui/references/architecture.md",
        type: "registry:file",
        target: ".agents/skills/assistant-ui/references/architecture.md",
      },
      {
        path: "skills/assistant-ui/references/packages.md",
        type: "registry:file",
        target: ".agents/skills/assistant-ui/references/packages.md",
      },
    ],
  },
  {
    name: "cloud-skill",
    type: "registry:item",
    title: "cloud",
    description:
      "Adds Assistant Cloud to an app for saved threads, sign-in and telemetry.",
    meta: { source: `${SOURCE}/cloud` },
    files: [
      {
        path: "skills/cloud/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/cloud/SKILL.md",
      },
      {
        path: "skills/cloud/references/auth-integrations.md",
        type: "registry:file",
        target: ".agents/skills/cloud/references/auth-integrations.md",
      },
      {
        path: "skills/cloud/references/authorization.md",
        type: "registry:file",
        target: ".agents/skills/cloud/references/authorization.md",
      },
      {
        path: "skills/cloud/references/custom-persistence.md",
        type: "registry:file",
        target: ".agents/skills/cloud/references/custom-persistence.md",
      },
      {
        path: "skills/cloud/references/persistence.md",
        type: "registry:file",
        target: ".agents/skills/cloud/references/persistence.md",
      },
    ],
  },
  {
    name: "copilots-skill",
    type: "registry:item",
    title: "copilots",
    description:
      "Lets the assistant read and act on what is on screen in your app.",
    meta: { source: `${SOURCE}/copilots` },
    files: [
      {
        path: "skills/copilots/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/copilots/SKILL.md",
      },
      {
        path: "skills/copilots/references/assistant-frame.md",
        type: "registry:file",
        target: ".agents/skills/copilots/references/assistant-frame.md",
      },
      {
        path: "skills/copilots/references/instructions.md",
        type: "registry:file",
        target: ".agents/skills/copilots/references/instructions.md",
      },
      {
        path: "skills/copilots/references/interactables.md",
        type: "registry:file",
        target: ".agents/skills/copilots/references/interactables.md",
      },
      {
        path: "skills/copilots/references/model-context.md",
        type: "registry:file",
        target: ".agents/skills/copilots/references/model-context.md",
      },
      {
        path: "skills/copilots/references/visible.md",
        type: "registry:file",
        target: ".agents/skills/copilots/references/visible.md",
      },
    ],
  },
  {
    name: "elements-skill",
    type: "registry:item",
    title: "elements",
    description:
      "Installs and customizes the styled components from the assistant-ui registry.",
    meta: { source: `${SOURCE}/elements` },
    files: [
      {
        path: "skills/elements/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/elements/SKILL.md",
      },
      {
        path: "skills/elements/references/aui-elements.md",
        type: "registry:file",
        target: ".agents/skills/elements/references/aui-elements.md",
      },
      {
        path: "skills/elements/references/catalog.md",
        type: "registry:file",
        target: ".agents/skills/elements/references/catalog.md",
      },
      {
        path: "skills/elements/references/standalone-elements.md",
        type: "registry:file",
        target: ".agents/skills/elements/references/standalone-elements.md",
      },
    ],
  },
  {
    name: "generative-ui-skill",
    type: "registry:item",
    title: "generative-ui",
    description:
      "Lets the model build interfaces at runtime from a set of components.",
    meta: { source: `${SOURCE}/generative-ui` },
    files: [
      {
        path: "skills/generative-ui/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/generative-ui/SKILL.md",
      },
      {
        path: "skills/generative-ui/references/a2ui-openui.md",
        type: "registry:file",
        target: ".agents/skills/generative-ui/references/a2ui-openui.md",
      },
      {
        path: "skills/generative-ui/references/actions.md",
        type: "registry:file",
        target: ".agents/skills/generative-ui/references/actions.md",
      },
      {
        path: "skills/generative-ui/references/renderers.md",
        type: "registry:file",
        target: ".agents/skills/generative-ui/references/renderers.md",
      },
      {
        path: "skills/generative-ui/references/tokens.md",
        type: "registry:file",
        target: ".agents/skills/generative-ui/references/tokens.md",
      },
      {
        path: "skills/generative-ui/references/vocabulary.md",
        type: "registry:file",
        target: ".agents/skills/generative-ui/references/vocabulary.md",
      },
    ],
  },
  {
    name: "ink-skill",
    type: "registry:item",
    title: "ink",
    description: "Builds chat interfaces for the terminal with React Ink.",
    meta: { source: `${SOURCE}/ink` },
    files: [
      {
        path: "skills/ink/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/ink/SKILL.md",
      },
      {
        path: "skills/ink/references/adapters.md",
        type: "registry:file",
        target: ".agents/skills/ink/references/adapters.md",
      },
      {
        path: "skills/ink/references/custom-backend.md",
        type: "registry:file",
        target: ".agents/skills/ink/references/custom-backend.md",
      },
      {
        path: "skills/ink/references/hooks.md",
        type: "registry:file",
        target: ".agents/skills/ink/references/hooks.md",
      },
      {
        path: "skills/ink/references/migration.md",
        type: "registry:file",
        target: ".agents/skills/ink/references/migration.md",
      },
      {
        path: "skills/ink/references/primitives.md",
        type: "registry:file",
        target: ".agents/skills/ink/references/primitives.md",
      },
    ],
  },
  {
    name: "markdown-skill",
    type: "registry:item",
    title: "markdown",
    description:
      "Renders assistant messages as Markdown, with code, math and diagrams.",
    meta: { source: `${SOURCE}/markdown` },
    files: [
      {
        path: "skills/markdown/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/markdown/SKILL.md",
      },
      {
        path: "skills/markdown/references/latex-mermaid.md",
        type: "registry:file",
        target: ".agents/skills/markdown/references/latex-mermaid.md",
      },
      {
        path: "skills/markdown/references/markdown-text.md",
        type: "registry:file",
        target: ".agents/skills/markdown/references/markdown-text.md",
      },
      {
        path: "skills/markdown/references/streamdown.md",
        type: "registry:file",
        target: ".agents/skills/markdown/references/streamdown.md",
      },
      {
        path: "skills/markdown/references/syntax-highlighting.md",
        type: "registry:file",
        target: ".agents/skills/markdown/references/syntax-highlighting.md",
      },
    ],
  },
  {
    name: "observability-skill",
    type: "registry:item",
    title: "observability",
    description:
      "Traces backend routes with Langfuse, LangSmith or Helicone and shows the traces in the UI.",
    meta: { source: `${SOURCE}/observability` },
    files: [
      {
        path: "skills/observability/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/observability/SKILL.md",
      },
      {
        path: "skills/observability/references/helicone.md",
        type: "registry:file",
        target: ".agents/skills/observability/references/helicone.md",
      },
      {
        path: "skills/observability/references/langfuse.md",
        type: "registry:file",
        target: ".agents/skills/observability/references/langfuse.md",
      },
      {
        path: "skills/observability/references/langsmith.md",
        type: "registry:file",
        target: ".agents/skills/observability/references/langsmith.md",
      },
      {
        path: "skills/observability/references/react-o11y.md",
        type: "registry:file",
        target: ".agents/skills/observability/references/react-o11y.md",
      },
    ],
  },
  {
    name: "primitives-skill",
    type: "registry:item",
    title: "primitives",
    description:
      "Builds a custom chat interface from the unstyled assistant-ui primitives.",
    meta: { source: `${SOURCE}/primitives` },
    files: [
      {
        path: "skills/primitives/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/primitives/SKILL.md",
      },
      {
        path: "skills/primitives/references/action-bar.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/action-bar.md",
      },
      {
        path: "skills/primitives/references/composer-input.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/composer-input.md",
      },
      {
        path: "skills/primitives/references/composer.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/composer.md",
      },
      {
        path: "skills/primitives/references/mentions.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/mentions.md",
      },
      {
        path: "skills/primitives/references/message.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/message.md",
      },
      {
        path: "skills/primitives/references/messages.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/messages.md",
      },
      {
        path: "skills/primitives/references/part-grouping.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/part-grouping.md",
      },
      {
        path: "skills/primitives/references/suggestions.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/suggestions.md",
      },
      {
        path: "skills/primitives/references/thread.md",
        type: "registry:file",
        target: ".agents/skills/primitives/references/thread.md",
      },
    ],
  },
  {
    name: "react-mcp-skill",
    type: "registry:item",
    title: "react-mcp",
    description:
      "Lets users connect their own MCP servers to the assistant in the browser.",
    meta: { source: `${SOURCE}/react-mcp` },
    files: [
      {
        path: "skills/react-mcp/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/react-mcp/SKILL.md",
      },
      {
        path: "skills/react-mcp/references/oauth.md",
        type: "registry:file",
        target: ".agents/skills/react-mcp/references/oauth.md",
      },
      {
        path: "skills/react-mcp/references/setup.md",
        type: "registry:file",
        target: ".agents/skills/react-mcp/references/setup.md",
      },
      {
        path: "skills/react-mcp/references/ui.md",
        type: "registry:file",
        target: ".agents/skills/react-mcp/references/ui.md",
      },
    ],
  },
  {
    name: "react-native-skill",
    type: "registry:item",
    title: "react-native",
    description: "Builds chat interfaces for Expo and React Native apps.",
    meta: { source: `${SOURCE}/react-native` },
    files: [
      {
        path: "skills/react-native/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/react-native/SKILL.md",
      },
      {
        path: "skills/react-native/references/adapters.md",
        type: "registry:file",
        target: ".agents/skills/react-native/references/adapters.md",
      },
      {
        path: "skills/react-native/references/custom-backend.md",
        type: "registry:file",
        target: ".agents/skills/react-native/references/custom-backend.md",
      },
      {
        path: "skills/react-native/references/hooks.md",
        type: "registry:file",
        target: ".agents/skills/react-native/references/hooks.md",
      },
      {
        path: "skills/react-native/references/migration.md",
        type: "registry:file",
        target: ".agents/skills/react-native/references/migration.md",
      },
      {
        path: "skills/react-native/references/primitives.md",
        type: "registry:file",
        target: ".agents/skills/react-native/references/primitives.md",
      },
    ],
  },
  {
    name: "runtime-skill",
    type: "registry:item",
    title: "runtime",
    description:
      "Explains the runtime, the state and actions behind every chat surface.",
    meta: { source: `${SOURCE}/runtime` },
    files: [
      {
        path: "skills/runtime/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/runtime/SKILL.md",
      },
      {
        path: "skills/runtime/references/adapters.md",
        type: "registry:file",
        target: ".agents/skills/runtime/references/adapters.md",
      },
      {
        path: "skills/runtime/references/external-store.md",
        type: "registry:file",
        target: ".agents/skills/runtime/references/external-store.md",
      },
      {
        path: "skills/runtime/references/local-runtime.md",
        type: "registry:file",
        target: ".agents/skills/runtime/references/local-runtime.md",
      },
      {
        path: "skills/runtime/references/runtime-concepts.md",
        type: "registry:file",
        target: ".agents/skills/runtime/references/runtime-concepts.md",
      },
      {
        path: "skills/runtime/references/state-hooks.md",
        type: "registry:file",
        target: ".agents/skills/runtime/references/state-hooks.md",
      },
      {
        path: "skills/runtime/references/types.md",
        type: "registry:file",
        target: ".agents/skills/runtime/references/types.md",
      },
      {
        path: "skills/runtime/references/voice.md",
        type: "registry:file",
        target: ".agents/skills/runtime/references/voice.md",
      },
    ],
  },
  {
    name: "setup-skill",
    type: "registry:item",
    title: "setup",
    description:
      "Installs assistant-ui with the CLI and connects it to your backend.",
    meta: { source: `${SOURCE}/setup` },
    files: [
      {
        path: "skills/setup/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/setup/SKILL.md",
      },
      {
        path: "skills/setup/references/a2a.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/a2a.md",
      },
      {
        path: "skills/setup/references/ag-ui.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/ag-ui.md",
      },
      {
        path: "skills/setup/references/ai-sdk-legacy.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/ai-sdk-legacy.md",
      },
      {
        path: "skills/setup/references/ai-sdk.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/ai-sdk.md",
      },
      {
        path: "skills/setup/references/claude-managed-agents.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/claude-managed-agents.md",
      },
      {
        path: "skills/setup/references/cloudflare-agents.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/cloudflare-agents.md",
      },
      {
        path: "skills/setup/references/custom-backend.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/custom-backend.md",
      },
      {
        path: "skills/setup/references/devtools.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/devtools.md",
      },
      {
        path: "skills/setup/references/eve.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/eve.md",
      },
      {
        path: "skills/setup/references/google-adk.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/google-adk.md",
      },
      {
        path: "skills/setup/references/langchain.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/langchain.md",
      },
      {
        path: "skills/setup/references/langgraph.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/langgraph.md",
      },
      {
        path: "skills/setup/references/mastra.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/mastra.md",
      },
      {
        path: "skills/setup/references/opencode.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/opencode.md",
      },
      {
        path: "skills/setup/references/providers.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/providers.md",
      },
      {
        path: "skills/setup/references/tanstack.md",
        type: "registry:file",
        target: ".agents/skills/setup/references/tanstack.md",
      },
    ],
  },
  {
    name: "streaming-skill",
    type: "registry:item",
    title: "streaming",
    description:
      "Covers the streaming protocols and backend helpers in assistant-stream.",
    meta: { source: `${SOURCE}/streaming` },
    files: [
      {
        path: "skills/streaming/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/streaming/SKILL.md",
      },
      {
        path: "skills/streaming/references/assistant-transport.md",
        type: "registry:file",
        target: ".agents/skills/streaming/references/assistant-transport.md",
      },
      {
        path: "skills/streaming/references/data-stream.md",
        type: "registry:file",
        target: ".agents/skills/streaming/references/data-stream.md",
      },
      {
        path: "skills/streaming/references/encoders.md",
        type: "registry:file",
        target: ".agents/skills/streaming/references/encoders.md",
      },
      {
        path: "skills/streaming/references/resumable.md",
        type: "registry:file",
        target: ".agents/skills/streaming/references/resumable.md",
      },
    ],
  },
  {
    name: "thread-list-skill",
    type: "registry:item",
    title: "thread-list",
    description:
      "Builds and customizes the list of conversations and its sidebar.",
    meta: { source: `${SOURCE}/thread-list` },
    files: [
      {
        path: "skills/thread-list/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/thread-list/SKILL.md",
      },
      {
        path: "skills/thread-list/references/custom-ui.md",
        type: "registry:file",
        target: ".agents/skills/thread-list/references/custom-ui.md",
      },
      {
        path: "skills/thread-list/references/management.md",
        type: "registry:file",
        target: ".agents/skills/thread-list/references/management.md",
      },
      {
        path: "skills/thread-list/references/remote-adapter.md",
        type: "registry:file",
        target: ".agents/skills/thread-list/references/remote-adapter.md",
      },
    ],
  },
  {
    name: "tools-skill",
    type: "registry:item",
    title: "tools",
    description:
      "Defines tools the model can call and shows their calls in the chat.",
    meta: { source: `${SOURCE}/tools` },
    files: [
      {
        path: "skills/tools/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/tools/SKILL.md",
      },
      {
        path: "skills/tools/references/human-in-loop.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/human-in-loop.md",
      },
      {
        path: "skills/tools/references/legacy-component-apis.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/legacy-component-apis.md",
      },
      {
        path: "skills/tools/references/mcp-apps.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/mcp-apps.md",
      },
      {
        path: "skills/tools/references/mcp-server.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/mcp-server.md",
      },
      {
        path: "skills/tools/references/multi-agent.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/multi-agent.md",
      },
      {
        path: "skills/tools/references/tool-ui.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/tool-ui.md",
      },
      {
        path: "skills/tools/references/toolkits.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/toolkits.md",
      },
      {
        path: "skills/tools/references/webmcp.md",
        type: "registry:file",
        target: ".agents/skills/tools/references/webmcp.md",
      },
    ],
  },
  {
    name: "update-skill",
    type: "registry:item",
    title: "update",
    description:
      "Upgrades an existing app to the current assistant-ui and AI SDK versions.",
    meta: { source: `${SOURCE}/update` },
    files: [
      {
        path: "skills/update/SKILL.md",
        type: "registry:file",
        target: ".agents/skills/update/SKILL.md",
      },
      {
        path: "skills/update/references/ai-sdk.md",
        type: "registry:file",
        target: ".agents/skills/update/references/ai-sdk.md",
      },
      {
        path: "skills/update/references/assistant-ui.md",
        type: "registry:file",
        target: ".agents/skills/update/references/assistant-ui.md",
      },
      {
        path: "skills/update/references/breaking-changes.md",
        type: "registry:file",
        target: ".agents/skills/update/references/breaking-changes.md",
      },
    ],
  },
];
