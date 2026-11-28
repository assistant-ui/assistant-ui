/** One plain sentence per skill, for the Library. A skill's own description is written for an agent to route on. */
export const skillDescriptions: Record<string, string> = {
  "assistant-ui":
    "The overview of assistant-ui that points an agent to the right skill for the job.",
  cloud:
    "Adds Assistant Cloud to an app for saved threads, sign-in and telemetry.",
  copilots: "Lets the assistant read and act on what is on screen in your app.",
  elements:
    "Installs and customizes the styled components from the assistant-ui registry.",
  "generative-ui":
    "Lets the model build interfaces at runtime from a set of components.",
  ink: "Builds chat interfaces for the terminal with React Ink.",
  markdown:
    "Renders assistant messages as Markdown, with code, math and diagrams.",
  observability:
    "Traces backend routes with Langfuse, LangSmith or Helicone and shows the traces in the UI.",
  primitives:
    "Builds a custom chat interface from the unstyled assistant-ui primitives.",
  "react-mcp":
    "Lets users connect their own MCP servers to the assistant in the browser.",
  "react-native": "Builds chat interfaces for Expo and React Native apps.",
  runtime:
    "Explains the runtime, the state and actions behind every chat surface.",
  setup: "Installs assistant-ui with the CLI and connects it to your backend.",
  streaming:
    "Covers the streaming protocols and backend helpers in assistant-stream.",
  "thread-list":
    "Builds and customizes the list of conversations and its sidebar.",
  tools: "Defines tools the model can call and shows their calls in the chat.",
  update:
    "Upgrades an existing app to the current assistant-ui and AI SDK versions.",
};
