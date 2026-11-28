# Registry

The components the Library pages (`/library`) show, laid out like the shadcn/ui
registry (`apps/v4/registry`). The Library reads its list, its previews and its
code from here.

## Layout

- `assistant-ui/elements/` holds the elements, with the `utils/`, `hooks/`,
  `ui/`, `lib/` and `icons/` files they import.
- `assistant-ui/examples/elements/` holds one demo file per preview, and
  `assistant-ui/examples/lib/` the helpers those demos share.
- Each folder has a `_registry.ts` that lists its items, and
  `assistant-ui/registry.ts` joins them.
- `schema.ts` holds the item types.
- `../registry.json`, beside `package.json`, is the registry in the
  [shadcn format](https://ui.shadcn.com/docs/registry/registry-json). It is
  generated; see below.

The `_registry.ts` files list assistant-ui's own items only. The stock shadcn
components in `ui/` and `hooks/use-mobile.ts` are shadcn's items: an element
names them in `registryDependencies` (`button`, `dialog`), and they sit here so
the previews can render.

## Installed with the CLI

Everything outside `examples/` and the `_registry.ts` files was written by the
shadcn CLI from `r.assistant-ui.com`, in the Base UI flavor (`base-nova`). Run
it in a throwaway project, not here, because it rewrites `package.json` with
npm versions of the workspace packages. The throwaway project's
`components.json` points every alias at this folder:

```json
{
  "style": "base-nova",
  "aliases": {
    "components": "@/registry/assistant-ui",
    "utils": "@/registry/assistant-ui/lib/utils",
    "ui": "@/registry/assistant-ui/ui",
    "lib": "@/registry/assistant-ui/lib",
    "hooks": "@/registry/assistant-ui/hooks"
  },
  "registries": {
    "@assistant-ui": "https://r.assistant-ui.com/styles/{style}/{name}.json"
  }
}
```

```bash
npx shadcn@latest add @assistant-ui/thread @assistant-ui/elements-tool-call
```

Then copy `registry/assistant-ui` over, with three fixes the CLI needs:

- An import of an `.aui` file comes out as
  `@/registry/assistant-ui/assistant-ui/elements/...`. Drop the repeated
  `assistant-ui/`.
- `github.tsx` lands beside the folders. It belongs in `icons/`.
- `lib/utils.ts` lands in the project's own `lib/`. It belongs in `lib/` here.

Finish with `pnpm lint:fix` from the repository root.

## Generated

`pnpm registry:build` reads `assistant-ui/registry.ts` and writes the files
below. Never edit them by hand.

- `../registry.json` lists every installable item with its dependencies, files
  and CSS, each following the
  [registry-item schema](https://ui.shadcn.com/docs/registry/registry-item-json).
  Examples are left out, because the schema has no type for them. `shadcn build`
  accepts the file as it is. `../public/r/registry.json` is a copy the site
  serves.
- `../public/r/<name>.json` is one file per installable item, the same shape
  `shadcn build` writes. Each carries its files' content, with imports
  rewritten to their installed paths.
- `__index__.tsx` is the lookup the Library pages read: every item and example,
  with file paths from the app root.
- `__components__.tsx` loads each example on its own, so a preview page ships
  only the demo it shows.

The `_registry.ts` files name an assistant-ui dependency by its published
`https://r.assistant-ui.com/base/<name>.json` address. The built files point at
this registry instead, as `<site>/r/<name>.json`, so an install never mixes the
two. `REGISTRY_URL=http://localhost:3000 pnpm registry:build` builds for a local
server; run a plain `pnpm registry:build` afterwards. The test
`../scripts/registry-outputs.test.ts` fails when the built files are stale.

## Adding an element

1. Install it with the CLI as above.
2. List it in `assistant-ui/elements/_registry.ts`, as its published item
   reads: `target` is the path the file has once installed, and an
   assistant-ui item it needs goes in `registryDependencies` by its full
   `https://r.assistant-ui.com/base/<name>.json` address.
3. Add its demo to `assistant-ui/examples/elements/`, and list the demo in
   `assistant-ui/examples/_registry.ts` with its category, the element it
   shows in `registryDependencies`, and the export to render in `meta.export`.
4. Run `pnpm registry:build`.

The Code tab shows files with their installed paths, so an import of
`@/registry/assistant-ui/ui/button` reads as `@/components/ui/button` there.
