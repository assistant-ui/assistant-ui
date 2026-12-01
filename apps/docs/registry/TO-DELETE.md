# Files to delete

Files that `registry/` now holds the same information as. Each stays until
nothing reads it anymore; move its readers over to `registry/` first, then
delete it.

## `components/pages/design/registry-meta.ts`

The list of UI components, their groups, and their descriptions.

- Replaced by: `registry/ui/_registry.ts` (`title`, `description`, `meta.section`).
- Still read by: `app/(home)/design/page.tsx`, `app/(home)/design/components/page.tsx`,
  `app/(design)/design/components/[slug]/page.tsx`, `app/sitemap.ts`,
  `components/pages/design/design-gallery.tsx`, `components/pages/design/design-rail.tsx`,
  `components/pages/design/registry.test.ts`, `lib/design-law.ts`,
  `lib/agent-discovery.test.ts`.

## `components/pages/design/registry.tsx`

The one preview per UI component that the Design gallery shows.

- Replaced by: the first entry of `meta.demos` in `registry/ui/_registry.ts`.
- Still read by: `components/pages/design/design-gallery.tsx`,
  `components/pages/design/registry.test.ts`.

## `components/pages/design/registry.test.ts`

Checks that the two files above agree. Goes away with them.
