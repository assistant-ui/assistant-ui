---
name: blocks
description: Build, change, or review a block in the docs registry (apps/docs/registry/blocks) — the Full chat app, or one page of it such as Marketplace, Memories or Tools, shown live in the Library's Blocks tab. Use whenever the user asks to make a new block or page block, add a feature, screen, menu, dialog, button, or chip to an existing block, register a block, or asks why part of a block looks different from the Elements, even if they don't say "block" and just name the app or page (full chat, the marketplace page, the library blocks page).
---

# Docs registry blocks

A block is built from assistant-ui Elements, shipped in the shape of a shadcn registry block and shown running in the Library (`/library/blocks/<name>`). There are two kinds, and they are the reference for everything below:

- **The app**: `apps/docs/registry/blocks/full-chat`, a whole chat app (saved chats, composer, tools, pages).
- **Page blocks**: `apps/docs/registry/blocks/<page>-page` (welcome, profile, settings, models, usage, marketplace, commands, prompts, memories, images, tools). Each is one page of the app, installable alone, and full chat renders it from there, so every page has one copy. `marketplace-page` and `memories-page` are good references.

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
  registry.ts          { name, homepage, items: [...blocks, ...demos, ...skills] } satisfies Registry
  blocks/_registry.ts  one registry:block item per block
  blocks/full-chat/
    app/full-chat/page.tsx   the page (default export + metadata)
    app/api/*/route.ts       chat, models, help, tone and tool routes
    components/chat/         the app shell: sidebar, header, composer, thread, pages.tsx, panels.tsx
    components/tools/        how each tool call renders
    lib/                     stores (store.ts, settings.ts, saved-chats.ts, …), models, scripted/, tools/
    README.md, .env.example
  blocks/<page>-page/
    app/<route>/page.tsx     the page on its own, plus data.json for its sample data
    components/<page>/       the page component and its parts
    lib/                     the state the page owns
    README.md
  demos/, skills/      Library demos and agent skills
```

The folders mirror where shadcn installs each file (`app/...` by target, `components/` and `lib/` by type), so relative imports inside a block keep working after `npx shadcn add`. Keep `registry/` self-contained: it imports only its own files, never `apps/registry` or `lib/blocks.ts`. A block has no `layout.tsx` and no CSS file of its own; it uses the site's font and tokens through the Elements.

## Page blocks

- Name `<page>-page`; route `app/<page>/page.tsx` unless another block already installs that path; the page component under `components/<page>/` renders the page's content only (no page header, no outer scroll container; full chat's `pages.tsx` supplies both).
- Every page opens with `PageHeader` from `full-chat/components/chat/page-header.tsx` (the Marketplace layout: large title, one-line description, then on the right a `PageSearch` when the page has a list, and a `createButton` next to it when the page can make something, like "New prompt"). List `page-header.tsx` in the block's `files`. The standalone shell and full chat's page bar show no title of their own.
- Anything that comes from the app (the thread, a "go to chat" action, the open chat's numbers) arrives as props, with optional callbacks so the page still works alone. State the page owns lives in its own `lib/<name>.ts` on full chat's `createStore`, persisted to `localStorage` with try/catch.
- Import another block's file as `@/registry/blocks/<owner>/lib/<x>` or `@/registry/blocks/<owner>/components/<x>`; the shadcn CLI rewrites those to `@/lib/<x>` and `@/components/<x>` on install. List that file in this block's `files` too, with its usual target, so the block installs complete.
- Full chat lists every page block file it uses in its own `files` (same `path` and `target`). `registryDependencies` cannot name them: the Library only accepts published items there.
- The standalone page passes sample data from its `data.json`. Never save sample data into a storage key full chat also reads: every preview in the Library shares one origin, so samples would show up in full chat as real. Show samples while nothing is saved, and save only once the person changes something.
- Wire the page into full chat: a key in `PAGES` (`components/chat/overlays.ts`), a branch in `pages.tsx`, and an entry point (sidebar row, account menu item, a command in `commands-page/lib/commands.ts` plus its action in `useRunCommand` in `panels.tsx`).

## Adding a block

1. Build it in `registry/blocks/<name>/` with the layout above. For a page, follow "Page blocks"; for a new app, copy the runtime, routes and scripted model from full chat and change what differs.
2. Add a `registry:block` item to `registry/blocks/_registry.ts`:
   - `name`, `title`, `description`, `meta: { preview: "/view/blocks/<name>" }`, plus `kind: "page"` in `meta` for a page block (the Blocks tab groups those under Pages)
   - `dependencies`: the npm packages its files import
   - `registryDependencies`: assistant-ui items as `https://r.assistant-ui.com/<name>.json` (they must be published items in `apps/registry/src/registry.ts`, or the Library throws; they become the badges under the preview) and shadcn items by plain name (`use-mobile`)
   - `files`: `app/**/page.tsx` as `registry:page` with `target`, `data.json` as `registry:file`, routes as `registry:page` with their `app/api/...` target, components as `registry:component`, lib files as `registry:lib`. Only listed files appear in the Code tab.
3. Make it reachable: `apps/docs/app/(view)/view/blocks/<name>/page.tsx` renders the block page inside `<div data-block-preview className="h-full overflow-hidden">` with `<BlockThemeListener />` and re-exports its `metadata` (copy `full-chat`'s). Each API route gets a file under `.../view/blocks/<name>/api/...` that re-exports `POST` and declares its own `maxDuration` (route segment config can't be re-exported). `/view/` is already an embedded path.
4. The Library picks it up from the registry: the Blocks tab card, the live preview, the Code tab opening on the page, and the element badges.

## Runtime

- Full chat uses `useChatRuntime` with `new AssistantChatTransport({ api: "/view/blocks/full-chat/api/chat", body: () => ({ … }) })`, saved chats through the remote thread list adapter in `lib/saved-chats.ts`, and tools of its own registered with `AuiConfig({ tools: Tools({ toolkit }) })`.
- Drive presentational Elements with `useAui()` and `useAuiState(selector)`: `aui.composer().setText/send()`, `aui.thread().append/cancelRun()`, `aui.message().reload/delete/switchToBranch/submitFeedback/getCopyText()`, `aui.threads().switchToNewThread/switchToThread/item(...)`. The `useActionBar*` and `useComposerSend` hooks are not exported from `@assistant-ui/react`.
- Selectors must return stable values: return primitives or existing arrays, never a freshly built array, or the component re-renders forever.
- The chat route answers from the scripted model (`scriptedReply` in `lib/scripted/engine.ts`) when `BLOCKS_LIVE_API` isn't `"true"`, there is no provider key, or the provider refuses the key (`unlessKeyRefused`). The scripted model writes a UI message stream with the same tool calls and reasoning a real model would, so every part of the block can be tried without a key; add a scenario in `lib/tools/*` or `lib/scripted/` for anything new. Ask the real model for plain sentences when replies render through Streaming text.

## Known traps

- Message pair takes the reply as plain words and can't hold tool UI; render turns with `MessagePrimitive` in its bubble style instead.
- A thread can only be renamed once its status is `"regular"`; renaming a `"new"` one throws.
- A thread list has no `lastMessageAt` of its own; record times yourself (full chat's `lib/activity.ts`).
- A text-file attachment arrives inside the message text as `<attachment name=…>…</attachment>`, and `message.attachments` is empty; strip it from the bubble and read file names from it.
- `ComposerPrimitive.TriggerPopover` renders its static children while closed; put labels inside `TriggerPopoverItems`.
- Any `lib/registry.ts` function that reads files needs `"use cache"` and `cacheLife("max")`, or the page fails prerendering.
- `/view/blocks/*` pages prerender, so `new Date()`, `Date.now()` or `Math.random()` during render fails them. Read the time in an effect, or render that part on the client only.
- The first visit after a compile can load before hydration ("Opening chat" that never ends); reload before testing.
- The docs site styles bare headings (`h1`–`h3` get its weight and negative letter-spacing), and Base UI's `Dialog.Title` renders an `h2`. Give every heading in a block its Elements look explicitly: `text-[13.5px] font-medium tracking-normal`.
- Never put `autoFocus` on a block's input. The Library frames blocks on the same origin, and a frame that takes focus on load scrolls the host page down to it and pulls keyboard focus off that page; `inert` on the iframe does not stop it. Focus in an effect instead, only when `window.self === window.top`, and re-run it when the input remounts (after dictation, say), as `full-chat/components/chat/composer.tsx` does. A Lexical input's focus plugin ignores a value that flips after hydration, so pass it `autoFocus={typeof window !== "undefined" && window.self === window.top}` read at render.

## Check before you finish

- `npx tsc --noEmit -p apps/docs` passes and the grep for `@/components/ui/` in the block is empty.
- In the Browser pane: `/view/blocks/<name>` works end to end with the scripted model, at desktop and phone width (`resize_window` mobile); a page block also works inside full chat (`/view/blocks/full-chat`); `/library/blocks/<name>` shows the preview, the Code tab opening on the page, and the badges. `/library/blocks` stays at the top with focus on the page once every card has loaded.
- Every new menu, dialog or button matches [design.md](design.md).
