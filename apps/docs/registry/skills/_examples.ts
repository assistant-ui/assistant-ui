/** A request a developer might type to a coding agent, and how the agent would use the skill to answer it. */
export type SkillExample = {
  /** The developer's words. */
  prompt: string;
  /** Reference files the agent opens for this request, relative to the skill folder. */
  reads: readonly string[];
  /** What the agent then does, as one sentence. */
  outcome: string;
};

/** Example prompts for each assistant-ui agent skill, keyed by the skill's folder name. */
export const SKILL_EXAMPLES: Record<string, readonly SkillExample[]> = {
  "assistant-ui": [
    {
      prompt:
        "We're adding a support chat to our Next.js dashboard. Which assistant-ui packages do we actually need?",
      reads: ["references/packages.md"],
      outcome:
        "Recommends `@assistant-ui/react` with `@assistant-ui/ai-sdk` for `useChatRuntime`, and copies the styled thread in with `npx assistant-ui@latest add thread`.",
    },
    {
      prompt:
        "Explain how a reply gets from our LangGraph server onto the screen, layer by layer.",
      reads: ["references/architecture.md"],
      outcome:
        "Traces `useLangGraphRuntime` into the runtime, the aui client that `useAuiState` reads, and the primitives and elements that render the thread.",
    },
    {
      prompt:
        "Our chat messages already live in a Zustand store. Which runtime should the app use?",
      reads: ["references/architecture.md"],
      outcome:
        "Picks `useExternalStoreRuntime` from the runtime decision tree and hands the wiring to the runtime skill.",
    },
    {
      prompt:
        "Register our toolkit and two starter suggestions on the chat provider.",
      reads: ["references/architecture.md"],
      outcome:
        "Builds `AuiConfig({ tools: Tools({ toolkit }), suggestions: Suggestions([...]) })` and passes it as `config` on `AssistantRuntimeProvider`.",
    },
  ],
  cloud: [
    {
      prompt:
        "Save chat history in our Next.js app so users see their past conversations on any device.",
      reads: ["references/persistence.md"],
      outcome:
        "Creates an `AssistantCloud` client, passes it as `cloud` to `useChatRuntime`, and renders `<ThreadList />` beside `<Thread />`.",
    },
    {
      prompt:
        "We sign users in with Clerk. Connect it to Assistant Cloud so each user only sees their own threads.",
      reads: ["references/authorization.md"],
      outcome:
        'Switches the client to `authToken` returning the Clerk JWT, with the template\'s aud claim set to "assistant-ui".',
    },
    {
      prompt:
        "The thumbs up and down buttons under replies render, but no feedback is ever saved.",
      reads: ["references/persistence.md"],
      outcome:
        "Checks that `cloud` reaches `useChatRuntime` and that no custom `adapters.feedback` replaces the default cloud feedback adapter.",
    },
    {
      prompt:
        "We use better-auth. Mint Assistant Cloud tokens on our server instead of exposing the API key.",
      reads: ["references/auth-integrations.md", "references/authorization.md"],
      outcome:
        "Adds a server endpoint that calls `cloud.auth.tokens.create()` with an API key client and points the browser client's `authToken` at it.",
    },
  ],
  copilots: [
    {
      prompt:
        "Let the assistant on our checkout page know what's in the cart when someone asks a question.",
      reads: ["references/model-context.md"],
      outcome:
        "Adds `useAssistantContext({ getContext })` returning the current cart, which is read fresh each time a message is sent.",
    },
    {
      prompt:
        "The assistant should be able to fill in the shipping address fields for the user.",
      reads: ["references/visible.md"],
      outcome:
        "Wraps the address form with `makeAssistantVisible(Component, { editable: true })` so the model can edit its inputs.",
    },
    {
      prompt:
        "Give the assistant a kanban board it can add and move cards on, with the board state kept in sync.",
      reads: ["references/interactables.md"],
      outcome:
        "Mounts `unstable_Interactables()` in `AuiConfig` and registers the board with `unstable_useInteractable`, which generates an `update_{name}` tool for it.",
    },
    {
      prompt:
        "Our editor runs in an iframe. Share its tools and instructions with the assistant on the parent page.",
      reads: ["references/assistant-frame.md"],
      outcome:
        "Calls `AssistantFrameProvider.addModelContextProvider` in the iframe and `useAssistantFrameHost` in the parent, both with the same explicit `targetOrigin`.",
    },
  ],
  elements: [
    {
      prompt:
        "Add a chat page with a conversation sidebar to our Next.js app, like ChatGPT.",
      reads: ["references/aui-elements.md"],
      outcome:
        "Runs `npx assistant-ui@latest add thread thread-list` and renders `<ThreadList />` beside `<Thread />` under `AssistantRuntimeProvider`.",
    },
    {
      prompt:
        "Show an approval card when our agent wants to run a database migration.",
      reads: ["references/catalog.md", "references/standalone-elements.md"],
      outcome:
        "Installs `elements-approval-card` and renders the props-driven `ApprovalCard` from the tool's `render`.",
    },
    {
      prompt:
        "Replace the Thread welcome screen with our own heading without forking thread.aui.tsx.",
      reads: ["references/aui-elements.md"],
      outcome:
        "Passes a module-scope `components` object with a `Welcome` slot to `<Thread />`.",
    },
    {
      prompt:
        "Render the file changes our coding tool returns as a diff in the chat.",
      reads: ["references/catalog.md", "references/standalone-elements.md"],
      outcome:
        "Installs `elements-code-diff` and renders `CodeDiff` with the filename, counts, and diff lines from the tool result.",
    },
  ],
  "generative-ui": [
    {
      prompt:
        "Let the model build dashboards with charts and tables in our analytics chat instead of answering in plain text.",
      reads: ["references/vocabulary.md"],
      outcome:
        'Registers `present` from `JSONGenerativeUI` with `defaultGenerativeUILibrary` in a `"use generative"` toolkit and sets `sendAutomaticallyWhen` on `useChatRuntime`.',
    },
    {
      prompt:
        "Add our own PricingCard component to what the model can present.",
      reads: ["references/vocabulary.md", "references/tokens.md"],
      outcome:
        "Declares the card with `defineGenerativeComponents` and adds it to the library passed to `JSONGenerativeUI`.",
    },
    {
      prompt:
        "Make the forms the model presents submit their values back into our app.",
      reads: ["references/actions.md"],
      outcome:
        "Routes `_action` dispatch through `createActionRegistry` and handles the `$input` values the form sends back.",
    },
    {
      prompt: "Post the same generated cards to our team's Slack channel.",
      reads: ["references/renderers.md"],
      outcome:
        "Converts the `present` tree with `toSlackBlocks` and checks the returned `warnings` for anything the conversion dropped.",
    },
  ],
  ink: [
    {
      prompt:
        "Build a terminal chat for our docs bot that talks to our existing Next.js /api/chat route.",
      reads: ["references/primitives.md"],
      outcome:
        "Gives `AssistantChatTransport` the absolute route URL and composes `ThreadPrimitive`, `ComposerPrimitive.Input` with `submitOnEnter`, and `MarkdownText` in Ink.",
    },
    {
      prompt: "Keep conversations after the CLI restarts.",
      reads: ["references/adapters.md"],
      outcome:
        "Passes `createFileStorageAdapter` to `useRemoteThreadListRuntime` so each thread and its messages are written as JSON files.",
    },
    {
      prompt:
        "We have a web chat on assistant-ui. Port it to the terminal and tell me what carries over.",
      reads: ["references/migration.md"],
      outcome:
        "Keeps the runtime and backend, rebuilds the UI with Ink `Box` and `Text` plus `@assistant-ui/react-ink` primitives, and swaps markdown for `@assistant-ui/react-ink-markdown`.",
    },
    {
      prompt:
        "Show tool calls and the agent's todo checklist in our terminal agent.",
      reads: ["references/primitives.md", "references/hooks.md"],
      outcome:
        "Renders parts with `MessagePrimitive.Parts` and derives the checklist from the tool call with `useToolCallChecklist`.",
    },
  ],
  markdown: [
    {
      prompt: "Code blocks in our assistant replies show up with no colors.",
      reads: ["references/syntax-highlighting.md"],
      outcome:
        "Installs `shiki-highlighter` and registers its `SyntaxHighlighter` in the `markdown-text` component map.",
    },
    {
      prompt:
        "Our tutoring app needs LaTeX math, but prices like $5 keep turning into equations.",
      reads: ["references/latex-mermaid.md"],
      outcome:
        "Adds `remark-math`, `rehype-katex`, and the KaTeX stylesheet, and preprocesses text with `escapeCurrencyDollars(normalizeMathDelimiters(text))`.",
    },
    {
      prompt:
        "Render Mermaid diagrams in replies without them redrawing on every streamed token.",
      reads: ["references/latex-mermaid.md"],
      outcome:
        "Installs `mermaid-diagram` and registers `mermaid-diagram.aui` as the `mermaid` entry in `componentsByLanguage`.",
    },
    {
      prompt:
        "Switch our long streamed answers to Streamdown with math and CJK support.",
      reads: ["references/streamdown.md"],
      outcome:
        "Renders `StreamdownTextPrimitive` in the text branch with `@streamdown/math` and `@streamdown/cjk` passed explicitly, and adds a Tailwind `@source` for each.",
    },
  ],
  observability: [
    {
      prompt: "Send traces from our /api/chat route to Langfuse.",
      reads: ["references/langfuse.md"],
      outcome:
        "Registers `LangfuseSpanProcessor` in the Node runtime and sets `experimental_telemetry: { isEnabled: true }` on `streamText`.",
    },
    {
      prompt:
        "Our LangSmith traces show up locally but disappear once deployed to Vercel.",
      reads: ["references/langsmith.md"],
      outcome:
        "Calls the functions returned by `wrapAISDK(ai)` and awaits `client.awaitPendingTraceBatches()` before the function exits.",
    },
    {
      prompt: "Log cost and latency for every OpenAI request through Helicone.",
      reads: ["references/helicone.md"],
      outcome:
        "Points the provider `baseURL` at `https://oai.helicone.ai/v1` and sends the `Helicone-Auth` header from the server.",
    },
    {
      prompt: "Show a timeline of each agent run's spans in our admin panel.",
      reads: ["references/react-o11y.md"],
      outcome:
        "Mounts `SpanResource({ spans })` under an isolated `AuiProvider` and renders rows with `SpanPrimitive.Children` and `SpanPrimitive.Timeline`.",
    },
  ],
  primitives: [
    {
      prompt:
        "Build our chat thread from scratch so it matches our design system, with none of the prebuilt styles.",
      reads: [
        "references/thread.md",
        "references/message.md",
        "references/composer.md",
      ],
      outcome:
        "Composes `ThreadPrimitive.Root`, `Viewport`, and `Messages` with a `ComposerPrimitive` footer, styled with the project's own classes.",
    },
    {
      prompt: "Add @ mentions for teammates and / commands to the composer.",
      reads: ["references/mentions.md"],
      outcome:
        "Builds the composer trigger popover from `ComposerPrimitive.Unstable_TriggerPopoverRoot` with `unstable_useMentionAdapter` and `unstable_useSlashCommandAdapter`.",
    },
    {
      prompt:
        "Add copy, regenerate, and thumbs up and down buttons under each assistant message.",
      reads: ["references/action-bar.md"],
      outcome:
        "Adds `ActionBarPrimitive.Root` with `Copy`, `Reload`, `FeedbackPositive`, and `FeedbackNegative` inside `MessagePrimitive.Root`.",
    },
    {
      prompt:
        "Fold reasoning and tool calls into one collapsible thinking block.",
      reads: ["references/part-grouping.md"],
      outcome:
        "Renders the parts with `MessagePrimitive.GroupedParts` and `groupPartByType` so chain of thought shows as one group.",
    },
  ],
  "react-mcp": [
    {
      prompt:
        "Let users connect Linear and their own MCP servers to our chat app.",
      reads: ["references/setup.md"],
      outcome:
        "Mounts `McpManagerResource` with a `defineConnector` preset for Linear and sets `sendAutomaticallyWhen` so connected tools resume the model.",
    },
    {
      prompt: "Add a settings dialog where users add and remove MCP servers.",
      reads: ["references/ui.md"],
      outcome:
        "Installs `mcp-config` and renders `McpConfigDialog` under the manager provider.",
    },
    {
      prompt: "The OAuth redirect for an MCP server never completes.",
      reads: ["references/oauth.md"],
      outcome:
        "Makes the callback route match `oauthRedirectUri` exactly and renders `McpOAuthCallback` beneath the manager provider.",
    },
    {
      prompt:
        "Store MCP tokens somewhere safer than localStorage in production.",
      reads: ["references/setup.md", "references/oauth.md"],
      outcome:
        "Replaces `McpLocalStorage()` with a `McpCustomStorage` backed by an HTTP only cookie.",
    },
  ],
  "react-native": [
    {
      prompt:
        "Add an AI chat screen to our Expo app that uses our hosted /api/chat.",
      reads: ["references/primitives.md"],
      outcome:
        "Creates the runtime with `useChatRuntime` and the absolute `EXPO_PUBLIC_CHAT_ENDPOINT_URL`, then composes `ThreadPrimitive.MessagesFlatList` and a `ComposerPrimitive` row.",
    },
    {
      prompt:
        "Keep chat threads in our own backend so they show up on every device.",
      reads: ["references/adapters.md", "references/custom-backend.md"],
      outcome:
        "Wraps `useLocalRuntime` in `useRemoteThreadListRuntime` with a `RemoteThreadListAdapter` and a history adapter.",
    },
    {
      prompt:
        "We built a web chat with assistant-ui. Port it to iOS and Android.",
      reads: ["references/migration.md"],
      outcome:
        "Keeps the runtime and backend, moves the provider import to `@assistant-ui/react-native`, and rebuilds the UI layer with native primitives.",
    },
    {
      prompt:
        "Assistant replies show literal asterisks and code fences on the phone.",
      reads: ["references/primitives.md"],
      outcome:
        "Passes a React Native Markdown renderer through `renderText` on `MessagePrimitive.Content`.",
    },
  ],
  runtime: [
    {
      prompt:
        "Connect our chat UI to our own REST endpoint that streams the model's reply.",
      reads: ["references/local-runtime.md"],
      outcome:
        "Implements a `ChatModelAdapter` whose `run` streams the response and passes it to `useLocalRuntime`.",
    },
    {
      prompt: "Our messages live in a Redux store. Hook assistant-ui up to it.",
      reads: ["references/external-store.md"],
      outcome:
        "Uses `useExternalStoreRuntime` with the store's `messages`, `isRunning`, `convertMessage`, and an `onNew` handler that dispatches to Redux.",
    },
    {
      prompt:
        "The component that reads thread state re-renders in an endless loop.",
      reads: ["references/state-hooks.md"],
      outcome:
        "Replaces the object literal `useAuiState` selector with one call per primitive value.",
    },
    {
      prompt: "Add realtime voice conversations to our chat with LiveKit.",
      reads: ["references/voice.md"],
      outcome:
        "Writes a LiveKit `RealtimeVoiceAdapter` and passes it as `adapters.voice` on `useChatRuntime`.",
    },
  ],
  setup: [
    {
      prompt:
        "Set up assistant-ui in our existing Next.js app with the Vercel AI SDK.",
      reads: ["references/ai-sdk.md"],
      outcome:
        "Runs `npx assistant-ui@latest init -y` and wires `useChatRuntime` to the `/api/chat` route through `AssistantChatTransport`.",
    },
    {
      prompt:
        "Connect our chat to a LangGraph agent on LangGraph Cloud, including its interrupts.",
      reads: ["references/langgraph.md"],
      outcome:
        "Wires `useLangGraphRuntime` from `@assistant-ui/react-langgraph` and returns `interrupts` alongside `messages` from `load`.",
    },
    {
      prompt:
        "Our agent runs on Google ADK in Python. Add a chat frontend for it.",
      reads: ["references/google-adk.md"],
      outcome:
        "Uses `useAdkRuntime` from `@assistant-ui/react-google-adk` to stream the agent into the chat.",
    },
    {
      prompt: "Set up assistant-ui in our Vite and TanStack Start app.",
      reads: ["references/tanstack.md"],
      outcome:
        "Follows the manual setup with the `aui()` compiler plugin from `@assistant-ui/vite`, since Vite apps have no `create` template.",
    },
  ],
  streaming: [
    {
      prompt:
        "Write a custom /api/chat endpoint for our in-house model that streams text and tool calls without the AI SDK.",
      reads: ["references/data-stream.md", "references/encoders.md"],
      outcome:
        "Builds the response with `createAssistantStreamResponse`, writing through `appendText` and `addToolCallPart`, and connects the client with `useDataStreamRuntime`.",
    },
    {
      prompt:
        "Answers are lost when someone reloads mid-reply. Make them resume.",
      reads: ["references/resumable.md"],
      outcome:
        "Wraps the endpoint with `createResumableStreamContext` from `assistant-stream/resumable` and a store from `createRedisResumableStreamStore`.",
    },
    {
      prompt:
        "Our backend streams the whole agent state each step and accepts custom commands.",
      reads: ["references/assistant-transport.md"],
      outcome:
        "Encodes the stream with `AssistantTransportEncoder` and uses `useAssistantTransportRuntime` on the client.",
    },
    {
      prompt: "Tool calls from our custom stream never finish in the UI.",
      reads: ["references/encoders.md"],
      outcome:
        "Closes `argsText` or calls `setResponse` on every `addToolCallPart` controller so each part finishes.",
    },
  ],
  "thread-list": [
    {
      prompt:
        "Add a conversation sidebar with new, rename, archive, and delete to our chat.",
      reads: ["references/custom-ui.md", "references/management.md"],
      outcome:
        "Installs `thread-list`, passes an `AssistantCloud` client to `useChatRuntime`, and renders `<ThreadList />` beside `<Thread />`.",
    },
    {
      prompt:
        "Store conversations in our Postgres database instead of a hosted service.",
      reads: ["references/remote-adapter.md"],
      outcome:
        "Implements a `RemoteThreadListAdapter` for `useRemoteThreadListRuntime` and adds a history adapter for each thread's messages.",
    },
    {
      prompt: "Group the sidebar by project and let users pin favorites.",
      reads: ["references/custom-ui.md"],
      outcome:
        "Selects `s.threads.threadItems`, groups it outside the selector, and keeps project and pin in `custom` metadata through `updateCustom`.",
    },
    {
      prompt:
        "Some users have hundreds of conversations. Load the list in pages.",
      reads: ["references/management.md", "references/custom-ui.md"],
      outcome:
        "Returns `nextCursor` from the adapter's `list` and mounts `ThreadListPrimitive.LoadMore` at the end of the list.",
    },
  ],
  tools: [
    {
      prompt:
        "Let the assistant look up an order's status in our database and show it as a card.",
      reads: ["references/toolkits.md", "references/tool-ui.md"],
      outcome:
        'Adds a backend entry with a `render` to a `"use generative"` toolkit, mounts it with `Tools({ toolkit })`, and exposes it through `AISDKToolkit`.',
    },
    {
      prompt: "Ask the user to confirm before the agent sends an email.",
      reads: ["references/human-in-loop.md"],
      outcome:
        "Lists the tool in `toolApproval` and renders Approve and Deny buttons that call `respondToApproval` while `approval.approved` is undefined.",
    },
    {
      prompt:
        "Connect our GitHub MCP server on the backend so the model can use its tools.",
      reads: ["references/mcp-server.md"],
      outcome:
        "Spreads a `defineMcpToolkit` fragment into the toolkit and keeps `AISDKToolkit` at module scope, closing it from `onFinish`.",
    },
    {
      prompt: "Move our makeAssistantToolUI components to the new toolkit API.",
      reads: ["references/legacy-component-apis.md"],
      outcome:
        "Moves each tool's schema, executor, and renderer into a `defineToolkit` entry registered with `AuiConfig({ tools: Tools({ toolkit }) })`.",
    },
  ],
  update: [
    {
      prompt: "Upgrade our app from assistant-ui 0.12 to the latest version.",
      reads: ["references/assistant-ui.md", "references/breaking-changes.md"],
      outcome:
        "Previews the codemods with `npx assistant-ui@latest upgrade -d -p`, applies them, then sweeps the 0.15.x follow-ups.",
    },
    {
      prompt: "Move our chat from AI SDK v5 to v7 without breaking it.",
      reads: ["references/ai-sdk.md"],
      outcome:
        "Moves to `ai@^7` and `@ai-sdk/react@^4` first, then imports `useChatRuntime` from `@assistant-ui/ai-sdk`.",
    },
    {
      prompt:
        "After updating, useThreadRuntime no longer exists and the typecheck fails.",
      reads: ["references/breaking-changes.md", "references/assistant-ui.md"],
      outcome:
        "Replaces it with `useAui().thread` from the removed-hook mapping, reading reactive values through `useAuiState`.",
    },
  ],
};
