# `@assistant-ui/solid`

[![npm version](https://img.shields.io/npm/v/@assistant-ui/solid)](https://www.npmjs.com/package/@assistant-ui/solid)
[![npm downloads](https://img.shields.io/npm/dm/@assistant-ui/solid)](https://www.npmjs.com/package/@assistant-ui/solid)
[![GitHub stars](https://img.shields.io/github/stars/assistant-ui/assistant-ui)](https://github.com/assistant-ui/assistant-ui)
![License](https://img.shields.io/npm/l/@assistant-ui/solid)

Solid bindings for assistant-ui. A provider, state accessors, and unstyled primitives for streaming AI chat in Solid, running the same runtime as `@assistant-ui/react`.

## Installation

Requires Solid 2.

```bash
npm install @assistant-ui/solid @assistant-ui/ai-sdk ai react
```

`@assistant-ui/ai-sdk` connects the [AI SDK](https://ai-sdk.dev). It runs the AI SDK's chat state on the shared runtime, so it needs `react` installed even though React renders nothing.

## Usage

```tsx
// src/App.tsx
import { AISDKChat } from "@assistant-ui/ai-sdk";
import {
  AuiConfig,
  AuiProvider,
  ComposerPrimitiveInput,
  ComposerPrimitiveSend,
  MessagePrimitiveParts,
  ThreadPrimitiveMessages,
  ThreadPrimitiveViewport,
} from "@assistant-ui/solid";

export const App = () => {
  const config = AuiConfig({ threads: AISDKChat() });

  return (
    <AuiProvider config={config}>
      <ThreadPrimitiveViewport style="height: 80dvh; overflow-y: auto">
        <ThreadPrimitiveMessages>
          <MessagePrimitiveParts />
        </ThreadPrimitiveMessages>
      </ThreadPrimitiveViewport>
      <ComposerPrimitiveInput placeholder="Message..." />
      <ComposerPrimitiveSend>Send</ComposerPrimitiveSend>
    </AuiProvider>
  );
};
```

`AISDKChat()` posts to `/api/chat`, a route that returns a `streamText` result with `toUIMessageStream()` inside `createUIMessageStreamResponse()`.

## API

- `AuiProvider` owns an assistant client built from an `AuiConfig`. Its `config` prop is live. Under a parent provider, `extends` is mandatory: `extends={aui}` inherits the parent client and `extends={null}` isolates from it.
- `useAui()` returns a stable client for actions, such as `aui.composer.send()`. `useAuiState(selector)` returns an accessor that updates when the selected slice changes. `useAuiEvent(event, callback)` subscribes until its owner is disposed. Render conditionally with Solid's `<Show>` over a `useAuiState` accessor.
- Primitives cover threads (`ThreadPrimitiveRoot`, `Messages`, `Viewport`, `ViewportFooter`, `ScrollToBottom`, `Suggestions`), messages (`MessagePrimitiveRoot`, `Parts`, `Attachments`), composers (`ComposerPrimitiveInput`, `Send`, `Cancel`, `Attachments`, `AddAttachment`, `AttachmentDropzone`), attachments, branch pickers, action bars, suggestions, errors, chain of thought, and thread lists, each exported under its full name such as `ThreadPrimitiveMessages`.
- Tool calls render through Solid components registered with `Tools({ toolkit })` or `aui.tools.setToolUI`, which receive a single `tool` prop typed `ToolUIProps`; a React renderer from a toolkit shared with a React app does not render in Solid.

## Without the AI SDK

To run a runtime that does not need React, such as one mounted with `RuntimeAdapter` from `@assistant-ui/core/store`, alias `react` to `@assistant-ui/tap/standalone-shim` so the shared runtime code resolves without React installed:

```ts
// vite.config.ts
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [solid()],
  resolve: {
    alias: {
      "react/compiler-runtime": "@assistant-ui/tap/standalone-shim/compiler-runtime",
      react: "@assistant-ui/tap/standalone-shim",
    },
  },
});
```

With server rendering, also set `resolve.noExternal` to `[/^@assistant-ui\//]`. Vite otherwise loads the packages through Node, which ignores the alias and fails on the missing `react`.

## Server rendering

On the server, `AuiProvider` renders the client's initial state without subscribing or running effects, then destroys the client when Solid disposes the render root. In the browser, descendants read the same initial state during their first render, and the provider mounts the client before their `onSettled` callbacks run. Run actions that change state from `onSettled` or from event handlers.

## Documentation

- [Getting Started](https://www.assistant-ui.com/docs/solid)
- [Quickstart](https://www.assistant-ui.com/docs/solid/quickstart)
- [Example app](https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-solid)

## For other platforms

- Web with React: [`@assistant-ui/react`](https://www.npmjs.com/package/@assistant-ui/react)
- Vue: [`@assistant-ui/vue`](https://www.npmjs.com/package/@assistant-ui/vue)
- Svelte: [`@assistant-ui/svelte`](https://www.npmjs.com/package/@assistant-ui/svelte)
- React Native: [`@assistant-ui/react-native`](https://www.npmjs.com/package/@assistant-ui/react-native)
- Terminal: [`@assistant-ui/react-ink`](https://www.npmjs.com/package/@assistant-ui/react-ink)
