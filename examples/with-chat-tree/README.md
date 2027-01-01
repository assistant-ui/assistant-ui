# Chat tree (highly experimental)

A chat whose server streams the conversation as a unist tree over statepatch (`@assistant-ui/chat-tree`), and whose client draws that tree directly: no thread messages, no runtime.

- `app/api/chat/route.ts`: `POST { id, message: { id, text } }` runs `streamText` and answers with the tree's frames; `GET ?id=` answers with the tree so far (and the rest of a run that is going).
- `app/page.tsx`: `useTreeChat` and the `chat-tree-thread` registry component, with a UI of its own for `get_weather`.

Set `OPENAI_API_KEY` in `.env.local` for a real model; without it the route streams a canned answer with a tool call.

```bash
pnpm install
pnpm turbo build --filter="with-chat-tree^..."
pnpm dev
```
