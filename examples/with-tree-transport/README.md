# Tree transport (experimental)

An AI SDK app and an AG-UI app whose server streams the run as a unist tree over statepatch (`@assistant-ui/tree-transport`). The client side is a drop-in: `TreeChatTransport` for `useChat` / `useChatRuntime`, `TreeAgent` for `useAgUiRuntime`.

- `/`: AI SDK. `app/api/chat/route.ts` answers with `createTreeStreamResponse` instead of `createUIMessageStreamResponse`; `app/api/chat/[id]/stream/route.ts` answers reconnects with the tree so far.
- `/ag-ui`: AG-UI. `app/api/ag-ui/route.ts` turns the same AI SDK run into AG-UI events, and answers with `createAgUiTreeStreamResponse`.

Set `OPENAI_API_KEY` in `.env.local` for a real model; without it the routes stream a canned answer.

```bash
pnpm install
pnpm dev
```
