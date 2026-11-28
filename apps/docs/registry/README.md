# Registry

What the Library pages (`/library`) need on top of the registry app. The
components and the list of installable items are not kept here.

## Where things live

- A component's source is in `packages/ui/src`.
- Its registry entry (name, description, files, dependencies) is in
  `apps/registry/src/registry.ts`, which builds what `r.assistant-ui.com`
  serves.
- `examples/_registry.ts` is the Library's list: one entry per demo, with its
  title, description, sidebar category, the registry item it shows in
  `registryDependencies`, and the export to render in `meta.export`.
- `examples/elements/` and `examples/ui/` hold the demo files, and `examples/lib/` the helpers
  they share.
- `categories.ts` holds the sidebar groups and the themes that order the Elements group.
- `schema.ts` holds the entry types.

A Library page takes its preview from the demo, and its Code tab and install
command from the registry app's entry, reading each file from `packages/ui`.

## Generated

`pnpm registry:build` reads `examples/_registry.ts` and writes
`__components__.tsx`, which loads each demo on its own so a preview page ships
only the demo it shows. Never edit it by hand.

## Adding a component

1. Write the component in `packages/ui/src`.
2. Add its demo to `examples/elements/`, importing the component from
   `@/components/assistant-ui/...`.
3. List the demo in `examples/_registry.ts` and run `pnpm registry:build`.
4. Add the component's entry in `apps/registry/src/registry.ts` when it is
   ready to install. The Code tab stays empty until then.
