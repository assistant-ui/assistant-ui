# @assistant-ui/docs-site

The documentation site; the root AGENTS.md still applies.

## Commands

- `pnpm generate:api-reference -- --strict` regenerates `content/docs/(reference)/api-reference/` the way the API Reference Drift job does, and that job fails when the run leaves a diff.

## Rules

- Read `content/design.md` before drawing a surface or writing a string on one, because it owns the shape, color, type, copy, and line rules for the site.
- Never hand-edit a page carrying `{/* AUTO-GENERATED PAGE by scripts/generate-api-reference.mts */}` outside its `api-manual`, `api-manual:<export>`, or `api-example:<export>` slots, because the next run rewrites it; durable prose belongs in the source JSDoc.
- Put `{/* api-reference:skip-auto-generation */}` right after the frontmatter of a hand-maintained page under `api-reference/`, or `--strict` fails it as an unmanaged stale page.
- Never hand-edit a `meta.json` under `api-reference/`; the generator writes them.
- When moving a folder under `app/`, also fix the `@/app/<folder>` imports in `content/**/*.mdx`, because Vercel builds the docs only after a merge and tsc skips MDX.
- Give a live demo used in MDX a one-line `description` prop saying what it shows, because agent markdown (`.md`, `llms-full.txt`, MCP `read_page`) prints that line in its place. Give any other component its text form where the renderer will find it: `LLM_COMPONENTS` in `lib/llm-components.tsx` for components the MDX map provides, a `.llm` static for server components MDX imports directly (as `PreviewCode` does), or `CLIENT_LLM_VARIANTS` in `lib/get-llm-text.tsx` for client components; `check:agent-markdown` fails the build on a placeholder or raw component tag and only reports a heading left empty.
- Wrap a docs sample that builds its own runtime in `SampleScope`, because every `/docs` page renders inside `DocsRuntimeProvider` and a nested thread list throws.
- Give a lazily loaded component its `FallbackBoundary` in the wrapper that renders it (`lazyComponent`, `ElementDemo`, `LibraryDemo`, and `HeroDemos` for its scenes), never at each place it is used, because a chunk that fails to load otherwise crashes the whole page; `lib/lazy-boundaries.test.ts` checks every `React.lazy` and `next/dynamic` use.
- Wrap a `next/dynamic` component that a click or state change swaps in with `<Suspense fallback={null}>` inside the swap's keyed boundary (as `HeroDemos` and `DemoVariants` do), because `next/dynamic` without `ssr: false` or `loading` adds no Suspense boundary, so a still-loading component suspends the whole page, where any timer that commits meanwhile can crash it with "Maximum update depth exceeded". Add that Suspense only where the swap is, because one around the first render blanks the component during a client navigation (see `lib/lazy-component.tsx`).
- Never await an npm or GitHub read at the top of a prerendered page; read it in a `"use cache"` function with an explicit `cacheLife`, or behind `Suspense` after `connection()`, because a non-200 build response is never cached and fails the prerender.
- Call `await connection()` before a GET route handler reads secrets or runtime config, because the handler otherwise prerenders with the build env, which withholds undeclared secrets.
- Verify a docs change with the app's `pnpm build` (a bare `next build` skips the source snapshot and trace checks) and both production flags set (`NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED=1`, `NEXT_PUBLIC_WEBMCP_ENABLED=1`), because no pull request builds the docs.
- Quote a frontmatter value that contains a colon followed by a space, because CI never compiles MDX.
