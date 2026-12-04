export interface ProjectMetadata {
  name: string;
  label: string;
  description?: string;
  category: "template" | "example";
  path: string;
  hasLocalComponents: boolean;
}

export const PROJECT_METADATA: ProjectMetadata[] = [
  // Templates
  {
    name: "default",
    label: "Default",
    description: "Default template with Vercel AI SDK",
    category: "template",
    path: "templates/default",
    hasLocalComponents: false,
  },
  {
    name: "minimal",
    label: "Minimal",
    description: "Bare-bones starting point",
    category: "template",
    path: "templates/minimal",
    hasLocalComponents: true,
  },
  {
    name: "cloud",
    label: "Cloud",
    description: "Cloud-backed persistence starter",
    category: "template",
    path: "templates/cloud",
    hasLocalComponents: false,
  },
  {
    name: "cloud-clerk",
    label: "Cloud + Clerk",
    description: "Cloud-backed starter with Clerk auth",
    category: "template",
    path: "templates/cloud-clerk",
    hasLocalComponents: false,
  },
  {
    name: "cloud-harness",
    label: "Shared cloud chat",
    description: "A hosted harness with a shared conversation across browsers",
    category: "template",
    path: "templates/cloud-harness",
    hasLocalComponents: true,
  },
  {
    name: "langchain",
    label: "LangChain",
    description: "LangGraph starter with the react-langchain adapter",
    category: "template",
    path: "templates/langchain",
    hasLocalComponents: false,
  },
  {
    name: "mcp",
    label: "MCP",
    description: "MCP tools + MCP Apps renderer starter",
    category: "template",
    path: "templates/mcp",
    hasLocalComponents: false,
  },
  {
    name: "eve",
    label: "Eve",
    description: "Eve agent + Next.js starter",
    category: "template",
    path: "templates/eve",
    hasLocalComponents: false,
  },
  {
    name: "vscode",
    label: "VS Code",
    description: "VS Code extension with a chat webview",
    category: "template",
    path: "templates/vscode",
    hasLocalComponents: false,
  },
  // Examples
  {
    name: "with-ag-ui",
    label: "AG-UI",
    description: "AG-UI protocol integration",
    category: "example",
    path: "examples/with-ag-ui",
    hasLocalComponents: false,
  },
  {
    name: "with-google-adk",
    label: "Google ADK",
    description: "Google ADK agent integration",
    category: "example",
    path: "examples/with-google-adk",
    hasLocalComponents: false,
  },
  {
    name: "with-ai-sdk-v7",
    label: "AI SDK v7",
    description: "Vercel AI SDK v7",
    category: "example",
    path: "examples/with-ai-sdk-v7",
    hasLocalComponents: false,
  },
  {
    name: "with-eve",
    label: "Eve",
    description: "Eve agent integration",
    category: "example",
    path: "examples/with-eve",
    hasLocalComponents: false,
  },
  {
    name: "with-artifacts",
    label: "Artifacts",
    description: "Artifact rendering",
    category: "example",
    path: "examples/with-artifacts",
    hasLocalComponents: false,
  },
  {
    name: "with-assistant-transport",
    label: "Assistant Transport",
    description: "Assistant transport protocol",
    category: "example",
    path: "examples/with-assistant-transport",
    hasLocalComponents: false,
  },
  {
    name: "with-chain-of-thought",
    label: "Chain of Thought",
    description: "Chain-of-thought, tool calls, and source citations",
    category: "example",
    path: "examples/with-chain-of-thought",
    hasLocalComponents: false,
  },
  {
    name: "with-cloud",
    label: "Cloud Example",
    description: "Cloud integration example",
    category: "example",
    path: "examples/with-cloud",
    hasLocalComponents: false,
  },
  {
    name: "with-custom-thread-list",
    label: "Custom Thread List",
    description: "Custom thread list UI",
    category: "example",
    path: "examples/with-custom-thread-list",
    hasLocalComponents: false,
  },
  {
    name: "with-elevenlabs-conversational",
    label: "ElevenLabs Conversational",
    description: "Realtime voice with ElevenLabs",
    category: "example",
    path: "examples/with-elevenlabs-conversational",
    hasLocalComponents: false,
  },
  {
    name: "with-elevenlabs-scribe",
    label: "ElevenLabs Scribe",
    description: "Audio/speech integration",
    category: "example",
    path: "examples/with-elevenlabs-scribe",
    hasLocalComponents: false,
  },
  {
    name: "with-livekit",
    label: "LiveKit Voice",
    description: "Realtime voice with LiveKit",
    category: "example",
    path: "examples/with-livekit",
    hasLocalComponents: false,
  },
  {
    name: "with-expo",
    label: "Expo",
    description: "Expo / React Native",
    category: "example",
    path: "examples/with-expo",
    hasLocalComponents: false,
  },
  {
    name: "with-interactables",
    label: "Interactables",
    description: "AI-driven interactive UI components",
    category: "example",
    path: "examples/with-interactables",
    hasLocalComponents: false,
  },
  {
    name: "with-external-store",
    label: "External Store",
    description: "Custom message store",
    category: "example",
    path: "examples/with-external-store",
    hasLocalComponents: false,
  },
  {
    name: "with-ffmpeg",
    label: "FFmpeg",
    description: "File processing",
    category: "example",
    path: "examples/with-ffmpeg",
    hasLocalComponents: false,
  },
  {
    name: "with-langgraph",
    label: "LangGraph Example",
    description: "LangGraph integration",
    category: "example",
    path: "examples/with-langgraph",
    hasLocalComponents: false,
  },
  {
    name: "with-react-hook-form",
    label: "React Hook Form",
    description: "Form integration",
    category: "example",
    path: "examples/with-react-hook-form",
    hasLocalComponents: false,
  },
  {
    name: "with-react-ink",
    label: "React Ink",
    description: "Terminal UI chat",
    category: "example",
    path: "examples/with-react-ink",
    hasLocalComponents: true,
  },
  {
    name: "with-react-router",
    label: "React Router",
    description: "React Router v7 + Vite",
    category: "example",
    path: "examples/with-react-router",
    hasLocalComponents: false,
  },
  {
    name: "with-tanstack",
    label: "TanStack",
    description: "TanStack/React Router + Vite",
    category: "example",
    path: "examples/with-tanstack",
    hasLocalComponents: false,
  },
  {
    name: "with-resumable-stream",
    label: "Resumable Stream",
    description: "Resumable LLM stream that survives reload mid-response",
    category: "example",
    path: "examples/with-resumable-stream",
    hasLocalComponents: false,
  },
  {
    name: "with-openui",
    label: "OpenUI",
    description: "OpenUI generative UI integration",
    category: "example",
    path: "examples/with-openui",
    hasLocalComponents: false,
  },
];

// Examples that exist in the monorepo but are intentionally excluded from the CLI:
//
// - waterfall: Still in development, not ready for production.
// - with-store: In development, not ready for public use of the tap store.
// - with-tap-runtime: In development, not ready for public use of the tap
//     store.

export const templateNames = PROJECT_METADATA.filter(
  (m) => m.category === "template",
).map((m) => m.name);

export const exampleNames = PROJECT_METADATA.filter(
  (m) => m.category === "example",
).map((m) => m.name);
