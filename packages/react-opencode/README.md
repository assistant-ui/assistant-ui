# `@assistant-ui/react-opencode`

[OpenCode](https://opencode.ai) runtime adapter for `@assistant-ui/react`. Maps OpenCode activity onto the standard assistant-ui message primitives so an OpenCode session can drive a Thread UI.

> [!NOTE]
> This integration is experimental. APIs may change between minor versions.

## Installation

```bash
npm install @assistant-ui/react @assistant-ui/react-opencode
```

The adapter needs an OpenCode 1.x server. An OpenCode 2 server has a different API. Start one in the project the agent works on:

```bash
npm install -g opencode-ai@1
opencode serve --port 4096
```

## Usage

```tsx
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { useOpenCodeRuntime } from "@assistant-ui/react-opencode";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";

export function App() {
  const runtime = useOpenCodeRuntime({
    baseUrl: "http://localhost:4096",
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread />
    </AssistantRuntimeProvider>
  );
}
```

## See also

- `@assistant-ui/ai-sdk` for general-purpose Vercel AI SDK integration.
- `@assistant-ui/react-langgraph` for LangGraph agents.

Full reference at [assistant-ui.com/docs/runtimes/opencode](https://www.assistant-ui.com/docs/runtimes/opencode).
