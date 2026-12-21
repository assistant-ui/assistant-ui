# assistant-ui docs site

The site at assistant-ui.com. Run it from the repo root with `pnpm docs:dev`.

## Dev modes

`pnpm docs:dev` compiles a docs page only when you open it. The first visit to a page shows a short "Compiling this page" note and then loads the page. Navigation and search still list every page. Pages you have opened, or that a route has read, are remembered in `.source/lite-pages.json`; delete it to start fresh.

The `.md` routes, MCP and the docs chat tools get the placeholder text the first time they read a page they haven't seen. Routes that read many pages at once, such as `/llms-full.txt`, record only the first few and get the placeholder for the rest. To test those end to end, compile every page up front:

```sh
pnpm docs:dev:full
```

Full mode loads the complete MDX import graph. Use it when checking markdown exports and search across the whole site.

### Low-RAM machines

```sh
pnpm docs:dev:lite
```

Lite mode also:

- uses the built SDK packages (`packages/*/dist`) instead of compiling their sources. The root script builds them first. After editing a package, rebuild it (`pnpm turbo run build --filter=<package>`); its changes do not hot reload.
- shows a "Load demo" button in place of the home page demo and the playground. Clicking it compiles the demo and reloads the page. Loaded demos are remembered in `.source/lite-demos.json`.

## Playground templates

The landing grid and both template pickers share one `/api/xulux/templates` request per mounted playground. **Try again** retries a failed request for all three. Leaving the playground cancels a pending request and discards the catalog.

Only the selected template loads a live preview. Cards use a lazy image or their labeled background if the image is missing or fails. When a local demo changes, refresh `public/screenshot/playground/<slug>.webp` from the production build's `/demos/<slug>` in Chrome. Use a light 896 × 504 viewport, device scale factor 0.75, reduced motion and denied `aui-consent`. Wait for the composer and fonts, blur the composer, then use `Page.captureScreenshot` with WebP quality 84.

## Playground rendering

With AI enabled, the UI Builder loads when you first select its tab, and with AI disabled it renders with the page.

The desktop preview split loads `react-resizable-panels` when a desktop preview opens and falls back to a static horizontal split if its chunk fails. The course workspace (`LearnCanvas`) loads only on `/learn`, keeping Learn chat usable while it loads or if its chunk fails.

Chat loads Markdown when the first assistant text arrives. Chat code blocks, the builder and the file browser load Shiki only when they need syntax highlighting.

The UI shows streaming plain text while Markdown loads and unhighlighted code while Shiki loads. It uses the same fallbacks if an import fails. In production, Farm.js 0.2.12 can reload the page when a `modulepreload` request fails, so the fallback may not stay visible.

## Production verification

The site builds with Farm.js. Run the complete build from the repository root:

```sh
NEXT_PUBLIC_AUI_AI_PLAYGROUND_ENABLED=1 NEXT_PUBLIC_WEBMCP_ENABLED=1 pnpm turbo build --filter=@assistant-ui/docs-site
```

The build generates content before Farm discovers routes, bundles the client and server, and copies the repository source needed by code examples into the server artifact. The content plugin also preserves the full import graph during Farm's production Vite configuration passes, including those marked `serve`.

The verification scripts start the production server, request every sitemap page and concrete route, and collect HTML and initial JavaScript sizes. They check source-file copies, runtime syntax highlighting, the existing bundle and HTML budgets, and `/llms-full.txt`. Any failed page or exceeded budget fails the build. Generated evidence stays under `.farm/diagnostics`.

Node output is under `.farm/.output`. With `VERCEL` set, Farm selects its Vercel adapter and writes `.vercel/output`. These outputs need their copied runtime assets; deploying the client directory alone cannot serve the documentation routes.

Run the same complete build with `VERCEL=1` to check the Vercel artifact. The production collector adapts its Fetch entry to a local HTTP server for read-only page checks. Manually registered API handlers retain their `maxDuration`; the matching public URLs also carry these limits in `routeRules`, since Farm prefixes programmatic API paths in its deployment manifest. Check the generated function destinations when changing these routes.

Farm starts tracing through `instrumentation.ts`. Request errors reach the existing PostHog privacy filters through the runtime plugin in `farm.runtime.ts`; Farm does not call Next.js's `onRequestError` export.

## Performance comparisons

The old Next.js build timings do not measure this implementation. Compare equivalent production builds with the same content, feature flags, dependencies, hardware, and correctness checks. Run warmups, interleaved Next/Farm trials, and Next/Next trials to measure noise; report run count, median, p95, failures, and environment. A successful compile alone is not a completed docs build or a performance improvement.
