# Drawing what the Elements don't provide

First look for an Element that already does the job: the Library's Components tab and `packages/ui/src/components/react/assistant-ui/elements/` list them, and a presentational Element wired to the runtime beats anything drawn by hand. Draw a piece yourself only when nothing fits, and then build it from `elements/surfaces.tsx` so it reads as part of the same set.

`surfaces.tsx` holds the vocabulary:

| Token | What it is |
|---|---|
| `paper` | bordered card on the background (message bubbles, cards, modals) |
| `floating` | the same, for things that float (menus) |
| `field` | the soft filled surface for inputs, selected rows and quiet chips |
| `ghostButton` | the round, borderless button that lights up on hover |
| `inkButton` | the solid primary button (send, save) |
| `mono` | the small monospace label ("memory", "today") |

## Recipes

Each recipe names the block file to copy it from, so the code stays in one place.

**Icon and text buttons** (`blocks/full-chat/components/chat/ui.ts`: `textButton`, `primaryButton`, `quietButton`)
- icon: `cn(ghostButton, "size-8 [&_svg]:size-4")`, with an `aria-label`
- with a label: `cn(ghostButton, "h-8 gap-1.5 px-3 text-[13px] font-medium [&_svg]:size-3.5")`
- primary action: `cn(inkButton, "flex h-8 items-center rounded-full px-3.5 text-xs font-medium")`
- quiet secondary action next to it: `text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 h-8 rounded-full px-3.5 text-xs font-medium` (Edit message's Cancel)

**Menus** (`Menu` in `blocks/full-chat/components/chat/menu.tsx`)
The Composer element's `ComposerMenu` panel with `ComposerMenuItem` rows, opening above its trigger. It moves focus to the first item, arrows between items, closes on Escape (returning focus to the trigger) and on a press outside. Give items `outline-none focus-visible:bg-foreground/[0.06]` so keyboard focus looks like the hover state, not the browser's outline.

**Dialogs** (`RenameChat` in `blocks/full-chat/components/chat/sidebar.tsx`; a confirm step is `ConfirmDialog` in `blocks/full-chat/components/chat/confirm-dialog.tsx`)
Base UI's `Dialog` (`@base-ui/react/dialog`) for focus trapping and Escape, drawn like the Feedback dialog element: popup `paper` with `rounded-[20px] p-4`, title `text-[13.5px] font-medium tracking-normal`, input `field` with `rounded-xl px-3 py-2.5 text-[13.5px] outline-none focus-visible:ring-1 focus-visible:ring-foreground/20`, then Cancel and an ink Save. Select an input's text on focus when it holds a value to replace.

**List rows** (`rowButton` in `blocks/full-chat/components/chat/ui.ts`, the New chat row in `blocks/full-chat/components/chat/sidebar.tsx`)
Match the Thread list element: `rounded-xl px-3 py-2 text-[13.5px]`, `field` when selected (with `aria-current`), `hover:bg-foreground/[0.03]` otherwise, icons `text-muted-foreground size-3.5`.

**Chips** (the Memory chips Element, `elements/memory-chips.tsx`)
Its pill: `inline-flex items-center gap-1 rounded-full bg-blue-500/12 px-2 py-0.5 text-xs text-blue-700 dark:bg-blue-400/15 dark:text-blue-300` for something new or picked; `field` with `text-muted-foreground` for something existing. Draw the same chip wherever the same thing appears (message box and sent message), even if that means not using an Element that draws it differently.

**Titles**
Elements titles are `text-[13.5px] font-medium` in the normal text color, with secondary text muted at 12–13px or as a `mono` label. On a heading element (a page or header `h1`, a dialog title) add `tracking-normal`, or the site's heading letter-spacing leaks in.

**Panels and labels**
A side panel is the background with a `border-l` (`md:static md:w-80`, covering the chat with `absolute inset-0` on phones); section labels use `mono` with `text-muted-foreground`.

## Checklist

- No `@/components/ui/*` import in the block.
- Every button is `ghostButton` or `inkButton` based; every input is `field`; every floating thing is `ComposerMenu` or `paper`.
- Sentence case and short text, like the Elements ("New chat", "Forget everything").
- Keyboard: every control is reachable, menus and dialogs close on Escape and give focus back.
- Phone width still works.
