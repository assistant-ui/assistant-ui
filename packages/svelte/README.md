# `@assistant-ui/svelte`

[![npm version](https://img.shields.io/npm/v/@assistant-ui/svelte)](https://www.npmjs.com/package/@assistant-ui/svelte)
[![npm downloads](https://img.shields.io/npm/dm/@assistant-ui/svelte)](https://www.npmjs.com/package/@assistant-ui/svelte)
[![GitHub stars](https://img.shields.io/github/stars/assistant-ui/assistant-ui)](https://github.com/assistant-ui/assistant-ui)
![License](https://img.shields.io/npm/l/@assistant-ui/svelte)

Svelte bindings for assistant-ui. A provider, reactive state readers, and builders that you spread onto your own elements, for streaming AI chat in Svelte and SvelteKit. It runs the same runtime as `@assistant-ui/react`.

## Installation

Requires Svelte 5.29 or newer.

```bash
npm install @assistant-ui/svelte @assistant-ui/ai-sdk ai react
```

`@assistant-ui/ai-sdk` connects the [AI SDK](https://ai-sdk.dev). It runs the AI SDK's chat state on the shared runtime, so it needs `react` installed even though React renders nothing.

## Usage

Create the client in a parent component:

```svelte
<!-- src/routes/+page.svelte -->
<script lang="ts">
  import { AISDKChat } from "@assistant-ui/ai-sdk";
  import { AuiConfig, provideAui } from "@assistant-ui/svelte";
  import Thread from "../lib/Thread.svelte";

  provideAui(AuiConfig({ threads: AISDKChat() }));
</script>

<Thread />
```

Read state and spread the builders in the components below it:

```svelte
<!-- src/lib/Thread.svelte -->
<script lang="ts">
  import {
    composerInput,
    composerSend,
    threadMessages,
    threadViewport,
  } from "@assistant-ui/svelte";

  const messages = threadMessages();
  const viewport = threadViewport();
  const input = composerInput();
  const send = composerSend();
</script>

<div {@attach viewport.attach} style="height: 80dvh; overflow-y: auto">
  {#each messages.items as message}
    {#each message.parts as part}
      {#if part.type === "text"}
        <p data-role={message.role}>{part.text}</p>
      {/if}
    {/each}
  {/each}
</div>

<textarea {...input.props} placeholder="Message..."></textarea>
<button {...send.props}>Send</button>
```

`AISDKChat()` posts to `/api/chat`, a route that returns a `streamText` result with `toUIMessageStream()` inside `createUIMessageStreamResponse()`. In SvelteKit, turn off server rendering for the chat page with `export const ssr = false` in its `+page.ts`, because the server would otherwise build a runtime for every request only to throw it away.

## API

- `provideAui(config, options?)` creates the assistant client for the component subtree. Call it during component initialization. Pass a function (`provideAui(() => config)`) to keep the config live. Under a parent provider, `extends` is mandatory: `{ extends: aui }` inherits the parent client and `{ extends: null }` isolates from it.
- `useAui()` returns a stable client for actions, such as `aui.composer.send()`. `useAuiState(selector)` returns an object whose `current` is the selected slice. `useAuiEvent(event, callback)` subscribes for the component's lifetime.
- Builders return `props` to spread onto a native element. They cover the composer (`composerInput`, `composerSend`, `composerCancel`), action bar (`actionBarCopy`, `actionBarEdit`, `actionBarReload`), branch picker (`branchPickerPrevious`, `branchPickerNext`), suggestions (`suggestionTrigger`), and thread list (`threadListNew`, `threadListItemTrigger`).
- `threadMessages()`, `messageParts()`, and `threadList()` return a list to iterate and an `item(index)` handle that scopes the other builders and `useAuiState` to one entry: `actionBarCopy({ item: messages.item(index) })`. Iterate them with an unkeyed `{#each}`, because a handle is bound to its position.
- `threadViewport()` keeps the thread scrolled to the newest message, and `threadScrollToBottom` and `threadViewportFooter` work with it. Attach the viewport and footer with `{@attach}`.

Attachments, errors, and tool calls have no builder. Read them with `useAuiState` and act on them with `useAui`, for example `aui.composer.addAttachment(file)`.

## Without the AI SDK

To run a runtime that does not need React, such as one mounted with `RuntimeAdapter` from `@assistant-ui/core/store`, alias `react` to `@assistant-ui/tap/standalone-shim` so the shared runtime code resolves without React installed:

```ts
// vite.config.ts
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte()],
  resolve: {
    alias: {
      "react/compiler-runtime": "@assistant-ui/tap/standalone-shim/compiler-runtime",
      react: "@assistant-ui/tap/standalone-shim",
    },
  },
});
```

## Documentation

- [Getting Started](https://www.assistant-ui.com/docs/svelte)
- [Quickstart](https://www.assistant-ui.com/docs/svelte/quickstart)
- [SvelteKit example](https://github.com/assistant-ui/assistant-ui/tree/main/examples/with-sveltekit)

## For other platforms

- Web with React: [`@assistant-ui/react`](https://www.npmjs.com/package/@assistant-ui/react)
- Vue: [`@assistant-ui/vue`](https://www.npmjs.com/package/@assistant-ui/vue)
- Solid: [`@assistant-ui/solid`](https://www.npmjs.com/package/@assistant-ui/solid)
- React Native: [`@assistant-ui/react-native`](https://www.npmjs.com/package/@assistant-ui/react-native)
- Terminal: [`@assistant-ui/react-ink`](https://www.npmjs.com/package/@assistant-ui/react-ink)
