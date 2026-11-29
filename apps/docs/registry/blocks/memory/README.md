# Memory

A chat that remembers you across chats, built on the Memory element. When you share something that will still matter later, the model saves it with a tool call and the reply shows what it saved. The Memory panel lists everything saved, and any of it can be forgotten from the panel or from the reply.

## Files

| Concern | Where it lives |
|---|---|
| The page | `app/memory/page.tsx` |
| Runtime, header | `components/memory-chat.tsx` |
| Messages and reply actions | `components/memory-thread.tsx` |
| The message box, its @ list of memories | `components/memory-composer.tsx` |
| A picked memory as a blue pill, in the message box and in the sent message | `components/memory-mention.tsx` |
| The Memory panel | `components/memory-panel.tsx` |
| The `save_memory` and `forget_memory` tools, run in the browser, and what they draw | `components/memory-tools.tsx` |
| The saved memories, kept in the browser's storage | `lib/memory-store.ts` |
| The scripted model the route answers with when it has no key | `lib/scripted-model.ts` |
| The chat route and its instructions | `app/api/chat/route.ts` |
| The model and the suggestions | `app/memory/data.json` |

The saved memories reach the model as instructions on every request, so a new chat starts with them.

Typing @ lists the saved memories. A picked memory becomes a chip in the message box and in the sent message, and reaches the model as `:memory[text]{name=id}`, so the model knows exactly which memory is meant. The chip message box is `LexicalComposerInput` from `@assistant-ui/react-lexical`, which needs `lexical`, `@lexical/react`, `@lexical/utils`, `@lexical/history` and `@lexical/plain-text` installed beside it.

## Elements

| Element | Where it is used |
|---|---|
| Memory | What a reply saved, and everything in the Memory panel |
| Empty state | The greeting and suggestions in a new chat |
| Message pair | The look of each turn: the message in a bubble, the reply below it with its actions on hover |
| Streaming text | The words of each reply, fading in as they arrive |
| Message actions | Copy, rate, regenerate, and a More menu to forget what a reply saved |
| Composer | The message box, its send button, and the look of the @ list |

## Run it

It runs without a key: the route then answers from a scripted model that saves and forgets memories with the same tool calls, and replies from a few set answers. For a real model, copy `.env.example` to `.env.local` beside your app's `package.json`, set `OPENAI_API_KEY`, and set `BLOCKS_LIVE_API` to `true`. A key OpenAI refuses, for a bad key or no credits, also gets the scripted model.

The memories live in the browser here. To keep them per user, store them on your server and read them in the route instead.
