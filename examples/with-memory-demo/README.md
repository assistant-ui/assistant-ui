# Memory demo

The live demo in the [supermemory guide](https://www.assistant-ui.com/docs/integrations/memory/supermemory): what you say about yourself in one thread is known in the next, and a panel shows and forgets it.

It does not call supermemory. The model picks out the facts with a `remember` tool, and the threads and memories are stored in the browser's `localStorage`. If storage is unavailable or full, new threads and facts last only until you reload the page. Each message goes to the model together with the memories. For an app of your own, follow the guide.

- `components/assistant.tsx`: the runtime, with threads in `localStorage`
- `components/memory-panel.tsx`: the Memory element in standalone mode
- `lib/memory.ts`: the list of memories, in `localStorage`
- `app/api/chat/route.ts`: adds the memories to the prompt and defines `remember`

The docs build (`apps/docs/scripts/build-alto-examples.mjs`) packs it as an Alto app.

```bash
pnpm dev     # needs AI_GATEWAY_API_KEY (Vercel AI Gateway)
```
