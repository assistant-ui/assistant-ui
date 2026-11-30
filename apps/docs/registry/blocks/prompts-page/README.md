# Prompts page

A library of ready prompts to browse, read in full and use, with the person's own saved prompts first.

## Props

`PromptsPage` from `components/prompts/prompts-page.tsx`:

- `prompts`: `{ id, title, prompt, group?, command? }[]`.
- `groups` (optional): `{ id, label }[]`. Prompts are shown in one section per group, in this order; a prompt whose `group` is not listed goes under "More". Without `groups`, each distinct `group` value becomes a section.
- `onUse` (optional): called with the prompt when "Use" is pressed. Without it the button reads "Copy", copies the prompt text and says so in a live region.

The page opens with a header: the title "Prompts", a one-line description, the round search and a "New prompt" button beside it (`PageHeader`, `PageSearch` and `createButton` from full chat's `components/chat/page-header.tsx`). It has no scroll container of its own.

## State it owns

`lib/saved-prompts.ts` keeps the person's own prompts (`{ id, title, prompt, command? }[]`) in a store built on full chat's `lib/store.ts`, saved to `localStorage` under `fullchat.prompts`. It exports `savedPrompts`, `useSavedPrompts`, `loadSavedPrompts`, `addSavedPrompt`, `updateSavedPrompt` and `deleteSavedPrompt`. The page calls `loadSavedPrompts` on mount; calling it again does nothing.

People add a prompt with "New prompt", and edit or delete one of their own from its preview.

## In full chat

Full chat passes its scenarios as `prompts` (`{ id, title, prompt, command, group: family.id }`), its families as `groups`, and an `onUse` that puts the prompt in the message box and goes back to the chat. It can read `useSavedPrompts` to offer the person's prompts in the command palette too.

The standalone page at `app/prompts/page.tsx` shows sample prompts from `app/prompts/data.json`.
