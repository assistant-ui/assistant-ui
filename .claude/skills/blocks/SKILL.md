---
name: blocks
description: Build, change, or review a block in the docs registry (apps/docs/registry/blocks) — a full app such as Chat or Memory, shown live in the Library's Blocks tab. Use whenever the user asks to make a new block, add a feature, screen, menu, dialog, button, or chip to an existing block, register a block, or asks why part of a block looks different from the Elements, even if they don't say "block" and just name the app (the chat block, the memory demo, the library blocks page).
---

# Docs registry blocks

A block is a whole app built from assistant-ui Elements, shipped in the shape of a shadcn registry block and shown running in the Library (`/library/blocks/<name>`). Two blocks exist and are the reference for everything below: `apps/docs/registry/blocks/chat` and `apps/docs/registry/blocks/memory`.

Read [design.md](design.md) before drawing any piece of UI that no Element provides.

## The one design rule

Everything a person sees in a block comes from the Elements (`packages/ui/src/components/react/assistant-ui/elements/`) or is drawn in the Elements' own design language from `elements/surfaces.tsx`. Never import `@/components/ui/*` (the shadcn layer: Button, Dialog, DropdownMenu, Input, Badge, …) into a block.

Why: the shadcn layer takes its look from the docs site's theme, while the Elements carry their own (bordered paper cards, soft field inputs, round ghost buttons, the ink send button, the floating menu panel). Mixing them makes a block look half like the website and half like the Elements, which is exactly what the maintainer flagged. Before finishing, `grep -rn "@/components/ui/" apps/docs/registry/blocks/<name>` should print nothing.

Two more rules from the same maintainer:

- Use the Elements as they are. Never restyle a kit component or edit `packages/ui/src` for looks. A `className` on an Element is for layout only (`max-w-none`, `min-h-0`, hiding a part with `[&>p]:hidden`).
- Prefer the newer, static Elements (they import `surfaces`) over the "AUI connected" ones (`*.aui.tsx`: Thread, Thread list runtime build, Assistant modal), which are older and look like plain shadcn. Wire the static Elements to the runtime yourself (see "Runtime" below).

## Layout

```
apps/docs/registry/
  schema.ts            our own copy of shadcn's registry item types
  registry.ts          { name, homepage, items: [...blocks, ...demos] } satisfies Registry
  blocks/_registry.ts  one registry:block item per block
  blocks/<name>/
    app/<name>/page.tsx    the page (default export + metadata)
    app/<name>/data.json   model ids, suggestions, scripted replies
    app/api/chat/route.ts  the chat route
    components/            the block's components
    lib/                   stores, the scripted model, helpers
    README.md, .env.example
  demos/_registry.ts   one registry:example item per Library demo
  demos/{elements,ui,pages-and-backends}/   demos, grouped by Library category
```

The folders mirror where shadcn installs each file (`app/...` by target, `components/` and `lib/` by type), so relative imports inside a block keep working after `npx shadcn add`. Keep `registry/` self-contained: it imports only its own files, never `apps/registry` or `lib/blocks.ts`. A block has no `layout.tsx` and no CSS file of its own; it uses the site's font and tokens through the Elements.

## Adding a block

1. Build it in `registry/blocks/<name>/` with the layout above. Copy the runtime, route and scripted model from the Chat block and change what differs.
2. Add a `registry:block` item to `registry/blocks/_registry.ts`:
   - `name`, `title`, `description`
   - `dependencies`: the npm packages its files import
   - `registryDependencies`: assistant-ui items as `https://r.assistant-ui.com/<name>.json` (these become the badges under the Library preview, in this order) and shadcn items by plain name (`use-mobile`)
   - `files`: `app/<name>/page.tsx` as `registry:page` with `target`, `data.json` as `registry:file` with `target`, the route as `registry:page` with `target: "app/api/chat/route.ts"`, components as `registry:component`, lib files as `registry:lib`. Only listed files appear in the Code tab.
3. Make it reachable: `apps/docs/app/(blocks)/blocks/demos/<name>/page.tsx` re-exports `default, metadata` from the block page, and `.../api/chat/route.ts` re-exports `POST` and declares `export const maxDuration = 60`. Add `"/blocks/demos/<name>"` to `BLOCK_PREVIEW_PATHS` in `apps/docs/lib/embedded-paths.ts`.
4. The Library picks it up from the registry: the Blocks tab card, the live preview at `/blocks/demos/<name>`, the Code tab opening on the page, and the element badges.

## Runtime

- `useChatRuntime` with `new AssistantChatTransport({ api: "/blocks/demos/<name>/api/chat" })`; pass extra body fields with `body: () => ({ … })`.
- Drive presentational Elements with `useAui()` and `useAuiState(selector)`: `aui.composer().setText/send()`, `aui.thread().append/cancelRun()`, `aui.message().reload/delete/switchToBranch/submitFeedback/getCopyText()`, `aui.threads().switchToNewThread/switchToThread/item(...)`. The `useActionBar*` and `useComposerSend` hooks are not exported from `@assistant-ui/react`.
- Selectors must return stable values: return primitives or existing arrays, never a freshly built array, or the component re-renders forever.
- The route answers from a scripted model in `lib/scripted-model.ts` when `BLOCKS_LIVE_API` isn't `"true"`, there is no `OPENAI_API_KEY`, or OpenAI refuses the key (401 or `insufficient_quota`, read from the first stream part). The scripted model writes a UI message stream with the same tool calls and reasoning a real model would, so every part of the block can be tried without a key. Ask the real model for plain sentences when replies render through Streaming text.

## Known traps

- Message pair takes the reply as plain words and can't hold tool UI; render turns with `MessagePrimitive` in its bubble style instead.
- A thread can only be renamed once its status is `"regular"`; renaming a `"new"` one throws.
- The in-memory thread list has no `lastMessageAt`; record times yourself.
- A text-file attachment arrives inside the message text as `<attachment name=…>…</attachment>`, and `message.attachments` is empty; strip it from the bubble and read file names from it.
- `ComposerPrimitive.TriggerPopover` renders its static children while closed; put labels inside `TriggerPopoverItems`.
- Any `lib/registry.ts` function that reads files needs `"use cache"` and `cacheLife("max")`, or the page fails prerendering.
- The first visit after a compile can load before hydration; reload before testing.
- The docs site styles bare headings (`h1`–`h3` get its weight and negative letter-spacing), and Base UI's `Dialog.Title` renders an `h2`. Give every heading in a block its Elements look explicitly: `text-[13.5px] font-medium tracking-normal`.
- Never put `autoFocus` on a block's message box. The Library frames blocks on the same origin, and a frame that takes focus on load scrolls the host page down to it and pulls keyboard focus off that page; `inert` on the iframe does not stop it. Focus in an effect instead, only when `window.self === window.top`, and re-run it when the input remounts (after dictation, say). For the Lexical input, pass `autoFocus={typeof window !== "undefined" && window.self === window.top}` read at render, since its focus plugin ignores a value that flips after hydration. See `chat/components/chat-composer.tsx` and `memory/components/memory-composer.tsx`.

## Check before you finish

- `npx tsc --noEmit -p apps/docs` passes and the grep for `@/components/ui/` in the block is empty.
- In the Browser pane: `/blocks/demos/<name>` works end to end with the scripted model, at desktop and phone width (`resize_window` mobile), and `/library/blocks/<name>` shows the preview, the Code tab opening on the page, and the badges. `/library/blocks` stays at the top with focus on the page once every card has loaded.
- Every new menu, dialog or button matches [design.md](design.md).
