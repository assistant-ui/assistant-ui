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
- Guard each lazily loaded component at its definition, with `lazyComponent(load, fallback?)` in place of `React.lazy` or `guardLazy(dynamic(…), fallback?)` around `lib/dynamic` (`lib/lazy-component.tsx`), because a chunk that fails to load otherwise crashes the whole page wherever the component renders; `lib/lazy-component.test.tsx` fails on any `lazy(` or `dynamic(` call not wrapped in `guardLazy(`. Write the `import()` inside the `dynamic(` call itself, because `scripts/lazy-chunk-preloads.mts` preloads the chunk on the server only from that literal.
- Load a client component lazily through `lazyComponent` when it must keep its server HTML through hydration and client navigations, and through `lib/dynamic` when a click or state change swaps it in (as `HeroDemos` and `DemoVariants` do), because `lib/dynamic` wraps its component in its own `Suspense` (its `loading`, or nothing), which keeps a swapped-in one from suspending the whole page but blanks the component during a client navigation, while `lazyComponent` adds none (see `lib/lazy-component.tsx`). A fallback that stands in for the content, such as the plain code `DeferredHighlight` shows, can go anywhere.
- Never await an uncached npm or GitHub read at the top of a page; read it through Farm `unstable_cache` with an explicit `revalidate` and render a fallback when it fails, because Farm renders every page on request and the build's page check renders all of them, so a failed read that escapes fails the page and the build.
- Read a repository file at request time from `generated/.repo-source` in production (as `lib/element-source.ts` does), or list it in `RUNTIME_FILES` in `scripts/repo-source-output.mts`, because the deployed server runs from its own folder; the build's page check fails a page that renders a missing-file fallback.
- Register a route handler outside `app/api` in `routes.ts`, because Farm discovers handlers only under `app/api` and `routes.ts` passes on only the GET, HEAD and POST handlers and `maxDuration`; `routes.test.ts` fails on a missing one. Farm never prerenders a handler, so it reads secrets and runtime config per request.
- Never import a multi-export `"use client"` module directly from an `async` page, because Farm islands mode turns every export of that module into a slotted island on other routes too; re-export the needed component through a dedicated single-export wrapper (as `components/pages/library/full-preview-stage.tsx` does).
- Verify a docs change with `pnpm turbo build --filter=@assistant-ui/docs-site` (a bare `farm build` skips dependency tasks, source snapshots, and production verification) and both production flags set (`NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED=1`, `NEXT_PUBLIC_WEBMCP_ENABLED=1`), because no pull request builds the docs.
- Quote a frontmatter value that contains a colon followed by a space, because CI never compiles MDX.
