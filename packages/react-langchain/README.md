# `@assistant-ui/react-langchain`

Adapter that wraps [`useStream`](https://reference.langchain.com/javascript/langchain-react/use-stream) from `@langchain/react` and exposes it as an assistant-ui runtime. Bridges LangChain's `useStream` to an `AssistantRuntime` with hooks for interrupts, raw state submission, and reading custom LangGraph state keys.

## When to use this

assistant-ui also ships `@assistant-ui/react-langgraph`, which integrates with `@langchain/langgraph-sdk` directly and has a broader feature set (subgraph events, UI messages, message metadata, cancellation). The two packages are independent adapters targeting different upstream libraries; pick whichever matches the SDK you already use.

## Installation

```bash
npm install @assistant-ui/react @assistant-ui/react-langchain @langchain/react @langchain/langgraph-sdk
```

Needs `@langchain/react` 2.1 or a later 2.x. It works with any Agent Server, and its full behavior, such as streaming each subagent transcript on its own and showing live UI that a subagent pushes before its first message has rendered, needs Agent Server 0.20 or later. Use the latest Agent Server where you can.

## Usage

```tsx
import { useStreamRuntime } from "@assistant-ui/react-langchain";
import { AssistantRuntimeProvider } from "@assistant-ui/react";
import { Client } from "@langchain/langgraph-sdk";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";

const apiUrl = "http://localhost:2024";
const client = new Client({ apiUrl });

export function App() {
  const runtime = useStreamRuntime({
    assistantId: "agent",
    apiUrl,
    create: async () => {
      const { thread_id } = await client.threads.create();
      return { externalId: thread_id };
    },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread />
    </AssistantRuntimeProvider>
  );
}
```

`create` gives the runtime the id of the LangGraph thread, which regenerate and edit need. `useStreamRuntime` accepts every option `@langchain/react`'s `useStream` does, plus `cloud` for thread persistence, an `adapters` bag, and a `messagesKey` override.

Full reference for `useLangChainState`, `useLangChainInterruptState`, `useLangChainError`, `useLangChainSubmit`, and `convertLangChainBaseMessage` at [assistant-ui.com/docs/runtimes/langchain](https://www.assistant-ui.com/docs/runtimes/langchain).
