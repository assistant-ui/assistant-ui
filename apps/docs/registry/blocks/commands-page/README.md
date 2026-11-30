# Commands page

A page listing everything the full chat app can do, so a person can browse and run a command without remembering ⌘K or a slash name. It opens with a header (title, one-line description and the round search, from full chat's `components/chat/page-header.tsx`). Search filters by name, description, group or slash name; the arrow keys move through the list and Enter runs the highlighted command, as does a click.

## Props

`CommandsPage({ commands?, onRun? })`

- `commands`: the list to show, `COMMANDS` from `lib/commands.ts` by default.
- `onRun(id)`: runs a command in the app. Without it (standalone) running a command only notes what it would do in the app.

## State

None of its own. `lib/commands.ts` exports `COMMANDS` and the `Command` type (`id`, `label`, `description`, `group`, `keys`, `slash?`); the ids match the full chat palette's, and a `Command` fits the command palette Element's `PaletteCommand`, so the palette, the slash menu and this page can read the one list.

## In full chat

Full chat renders `<CommandsPage onRun={run} />` in its page container, where `run` is the palette's own action map.
