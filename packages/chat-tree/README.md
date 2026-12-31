# `@assistant-ui/chat-tree`

A conversation as a [unist](https://github.com/syntax-tree/unist) tree. The server builds it from what a model streams, parses its markdown, highlights its code and sends it as [statepatch](https://github.com/assistant-ui/assistant-ui/tree/main/packages/unist-util-statepatch#operations) frames; the client draws the tree with your components and redraws only what each frame changed.

> Highly experimental: any release may break the API and the wire format. Update the server and the client together.

## Install

```sh
npm install @assistant-ui/chat-tree
```

For `/react`, install `react` and `react-unist-statepatch`. The converters in `/server` use `ai` and `@ag-ui/core` as optional peers.

## Server

```ts
import { ConversationStore, fromUIMessageStream } from "@assistant-ui/chat-tree/server";
import { streamText } from "ai";
import { model } from "@/lib/ai"; // your model

const conversations = new ConversationStore();

export const GET = (req: Request) =>
  conversations.get(new URL(req.url).searchParams.get("id") ?? "").response();

export async function POST(req: Request) {
  const { id, message } = await req.json();
  return conversations.get(id).run(message, async (builder, changed) => {
    const result = streamText({ model, prompt: message.text });
    await fromUIMessageStream(result.toUIMessageStream())(builder, changed);
  });
}
```

`fromAgUiEvents(events)` does the same for an AG-UI agent.

Before this faces users:

- Conversations live in one process's memory unless your app keeps them itself: a restart loses them all. `ConversationStore` never drops one. It suits a demo or a single server.
- Anyone who knows an `id` can read that conversation and add to it. Check who is asking before you call `get`.
- A run that throws shows the browser "Something went wrong." The error itself goes to `new ConversationStore({ onError })`, or to `console.error`. A tool's error text is part of the tree, so the browser does get that.

## Client

```tsx
import { ChatTreeRenderer, useTreeChat } from "@assistant-ui/chat-tree/react";

function Chat({ id }: { id: string }) {
  const { tree, status, send } = useTreeChat({ api: "/api/chat", id });
  return <ChatTreeRenderer tree={tree} components={{ message: Message, "tool-call": ToolCall }} />;
}
```

Raw HTML in the model's markdown is dropped, and a link or image to anything but an `http(s):`, `mailto:` or `#` URL stays text. Remote images do load; override `img` to stop that.

The [docs](https://www.assistant-ui.com/docs/experimental/chat-tree) cover the tree, the frames, what redraws, and the `chat-tree-thread` component.

## License

MIT
