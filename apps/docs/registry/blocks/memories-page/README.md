# Memories page

The page where a person sees and manages what the assistant remembers about them across chats. It opens with a header (the title, a line saying what memories are or that memory is off, the round search and a "New memory" button, from full chat's `components/chat/page-header.tsx`), then an on/off switch, the count with "Forget everything" behind a confirm dialog, and the list newest first (each with when it was saved and the chat it came from). A memory is edited in place; "New memory" opens the same editor as a new row at the top of the list.

## Props

`MemoriesPage` from `components/memories/memories-page.tsx` renders the content, header included; the app supplies the scrolling.

- `enabled?: boolean` (default `true`): whether memory is on. When off, the page says so.
- `onEnabledChange?: (enabled: boolean) => void`: shows the switch. Without it there is no switch, since nothing would read it.
- `onOpenChat?: (chatId: string) => void`: turns "From <chat>" into a button that opens that chat.
- `seed?: SeedMemory[]`: sample memories shown while nothing has ever been saved. They are saved only once the person edits the list, so they never reach another page on the same site.

## State

`lib/memories.ts` keeps the memories (`{ id, text, createdAt, source?: { chatId?, title? } }`) on full chat's store and in `localStorage` under `fullchat.memories`. It exports `useMemories()` (newest first), `useMemoriesLoaded()`, `loadMemories(seed?)`, `rememberFacts(texts, source?)` (skips text already remembered, case-insensitive), `updateMemory(id, text)`, `forgetMemory(id)` and `forgetAll()`.

## In full chat

Render `<MemoriesPage enabled={settings.memory} onEnabledChange={(memory) => updateSettings({ memory })} onOpenChat={openChat} />`, and call `rememberFacts(texts, { chatId, title })` when the `remember` tool runs while `settings.memory` is on.

The standalone page at `app/memories/page.tsx` seeds the store from `app/memories/data.json`.
