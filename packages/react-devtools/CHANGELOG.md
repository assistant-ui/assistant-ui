# @assistant-ui/react-devtools

## 1.2.31

### Patch Changes

- [#11908](https://github.com/assistant-ui/assistant-ui/pull/11908) [`51e1329`](https://github.com/assistant-ui/assistant-ui/commit/51e132991a06f55004d1104fce9edbbe58d224c2) - avoid splitting UTF-16 surrogate pairs when DevTools shortens a thread title, message preview or state preview. ([@Mitanshu21](https://github.com/Mitanshu21))

## 1.2.30

### Patch Changes

- [#11655](https://github.com/assistant-ui/assistant-ui/pull/11655) [`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31) - support both the 0.15 and 0.16 lines of `@assistant-ui/react`, keeping the existing minimum version for each integration. ([@okisdev](https://github.com/okisdev))

## 1.2.29

### Patch Changes

- [#11206](https://github.com/assistant-ui/assistant-ui/pull/11206) [`511b5e2`](https://github.com/assistant-ui/assistant-ui/commit/511b5e25bf59a98208aaa71f84c65d768efc825f) - DevTools shows a listed thread that is not mounted as not loaded again, where it showed it as loading forever. A thread without a runtime resolves to the empty thread, and DevTools now leaves it out of the thread snapshots. ([@Yonom](https://github.com/Yonom))

- [#11206](https://github.com/assistant-ui/assistant-ui/pull/11206) [`511b5e2`](https://github.com/assistant-ui/assistant-ui/commit/511b5e25bf59a98208aaa71f84c65d768efc825f) - Adds `isMounted` to the thread list item state (`s.threads.threadItems`, `s.threadListItem` and `ThreadListItemRuntime.getState()`): whether the thread list keeps the thread mounted, so its messages are in memory and it can run. The main thread is mounted once its runtime starts, and so is every thread a thread list keeps mounted in the background; a new `threads.getById(id)` handle for a listed thread that is not mounted resolves to the empty thread until you switch to it. DevTools reads `isMounted` to leave unmounted threads out of its thread snapshots; next to an `@assistant-ui/react` that predates the field, it reads every listed thread as before. ([@Yonom](https://github.com/Yonom))
  
  <!-- caret-break: intended -->

## 1.2.28

### Patch Changes

- [#10516](https://github.com/assistant-ui/assistant-ui/pull/10516) [`1b37ba2`](https://github.com/assistant-ui/assistant-ui/commit/1b37ba21d631221269b53dfb49b683f3fefe5bf7) - fix: hide `DevToolsModal` in production builds from Vite and other bundlers that leave no `process` global in the browser ([@Kinfe123](https://github.com/Kinfe123))

## 1.2.27

### Patch Changes

- [#10166](https://github.com/assistant-ui/assistant-ui/pull/10166) [`997bd84`](https://github.com/assistant-ui/assistant-ui/commit/997bd84b6d2fc8ddfb42260b030ee3e2e56a2bd2) - Preserve array length and positions in DevTools snapshots when entries are undefined, sparse, or unreadable. ([@akim136](https://github.com/akim136))

## 1.2.26

### Patch Changes

- [#9869](https://github.com/assistant-ui/assistant-ui/pull/9869) [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 1.2.25

### Patch Changes

- [#9808](https://github.com/assistant-ui/assistant-ui/pull/9808) [`5dc1c33`](https://github.com/assistant-ui/assistant-ui/commit/5dc1c33c55017d7bfe651f5030a3c5524f98b85d) - fix: preserve the selected Activity run when older events leave the DevTools log ([@Kinfe123](https://github.com/Kinfe123))

## 1.2.24

### Patch Changes

- [#8900](https://github.com/assistant-ui/assistant-ui/pull/8900) [`8f6b33d`](https://github.com/assistant-ui/assistant-ui/commit/8f6b33d8968a96fcba840117c49a960ab350316e) - share one registry subscription and one projection per change across in-process devtools subscribers ([@okisdev](https://github.com/okisdev))

## 1.2.23

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 1.2.22

### Patch Changes

- [#8384](https://github.com/assistant-ui/assistant-ui/pull/8384) [`a34b8c3`](https://github.com/assistant-ui/assistant-ui/commit/a34b8c3866e7e7ceda87ea96c2034f49e472a439) - fix: show conversation lists that contain only archived threads ([@Kinfe123](https://github.com/Kinfe123))

- [#8385](https://github.com/assistant-ui/assistant-ui/pull/8385) [`9bf871d`](https://github.com/assistant-ui/assistant-ui/commit/9bf871d1a15c8666f66a62b3d7c64b0fed673626) - fix: restart copy feedback timing after each successful copy ([@Kinfe123](https://github.com/Kinfe123))

## 1.2.21

### Patch Changes

- [#7894](https://github.com/assistant-ui/assistant-ui/pull/7894) [`7574f09`](https://github.com/assistant-ui/assistant-ui/commit/7574f09d5eb47d832c1ef8edc502e8300aba6e23) - fix(react-devtools): show an Error's name, message and stack instead of an empty object ([@Kinfe123](https://github.com/Kinfe123))

- [#7808](https://github.com/assistant-ui/assistant-ui/pull/7808) [`9182c0c`](https://github.com/assistant-ui/assistant-ui/commit/9182c0ce1684a96861a46687f5fb89762844e310) - fix: preserve snapshots for prototype-named thread ids ([@Kinfe123](https://github.com/Kinfe123))

## 1.2.20

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 1.2.19

### Patch Changes

- [#7239](https://github.com/assistant-ui/assistant-ui/pull/7239) [`4e5fde6`](https://github.com/assistant-ui/assistant-ui/commit/4e5fde6c2d09909c5b286fee098c9950615a26d3) - fix: read the first token time as the duration the runtime records instead of subtracting the stream start, which always clamped it to zero ([@okisdev](https://github.com/okisdev))

- [#7328](https://github.com/assistant-ui/assistant-ui/pull/7328) [`a04631d`](https://github.com/assistant-ui/assistant-ui/commit/a04631df7bc655717716adadfc7ee3ca9e8d10e4) - fix: defer hidden JSON entries and clipboard serialization in DevTools ([@Kinfe123](https://github.com/Kinfe123))

- [#7321](https://github.com/assistant-ui/assistant-ui/pull/7321) [`04fcfef`](https://github.com/assistant-ui/assistant-ui/commit/04fcfef91ca61fb6ad7d204675b2ec19787f1cf4) - fix: preserve prototype-named values in sanitized runtime data ([@Kinfe123](https://github.com/Kinfe123))

## 1.2.18

### Patch Changes

- [#6993](https://github.com/assistant-ui/assistant-ui/pull/6993) [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#6931](https://github.com/assistant-ui/assistant-ui/pull/6931) [`5febc06`](https://github.com/assistant-ui/assistant-ui/commit/5febc06a6af98ed4aa48eea8f7737d890bd35015) - refactor: adjust state during render where an effect only mirrored a prop ([@okisdev](https://github.com/okisdev))
  
  The composer trigger's keyboard and navigation resources, and the devtools panel and thread tab, reset their state during render instead of scheduling a second pass from an effect, so a prop change settles in one render. Effects that genuinely synchronize with an external system (a clock, a subscription catch-up, an async load, a registry write undone on unmount) keep their `setState`.

## 1.2.17

### Patch Changes

- [#6599](https://github.com/assistant-ui/assistant-ui/pull/6599) [`75b4679`](https://github.com/assistant-ui/assistant-ui/commit/75b4679dfa9cb574dbcbec3a15b6038c32ebf899) - fix: preserve readable model context when individual properties throw ([@Kinfe123](https://github.com/Kinfe123))

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6553](https://github.com/assistant-ui/assistant-ui/pull/6553) [`80a34c4`](https://github.com/assistant-ui/assistant-ui/commit/80a34c4056a9726b8bca26e4d448e675e2d0d40c) - fix: tolerate unreadable runtime properties in DevTools snapshots ([@Kinfe123](https://github.com/Kinfe123))

- [#6639](https://github.com/assistant-ui/assistant-ui/pull/6639) [`05e3e6d`](https://github.com/assistant-ui/assistant-ui/commit/05e3e6d3971dac4ce20fc7e2a87d187d78b0e449) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#6688](https://github.com/assistant-ui/assistant-ui/pull/6688) [`8135d16`](https://github.com/assistant-ui/assistant-ui/commit/8135d16dfb871e807d94a427e958d2b957b19f1e) - fix: peer ranges on the packages this workspace releases now track the release train ([@okisdev](https://github.com/okisdev))
  
  changesets rewrites a peer range only when the new version falls outside it, so the hand-written floors had drifted below the code they describe. core declared `@assistant-ui/store: ^0.3.0` while importing `@assistant-ui/store/internal`, a subpath store did not export until 0.3.10, and react-lexical declared `*`. these peers are now `workspace:^`, which publishes as the version released alongside them.

## 1.2.16

### Patch Changes

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 1.2.15

### Patch Changes

- [#6163](https://github.com/assistant-ui/assistant-ui/pull/6163) [`cef6d73`](https://github.com/assistant-ui/assistant-ui/commit/cef6d731ebebc3c2d4d406f606a22228d650c396) - fix: contain failed DevTools conversation switches ([@okisdev](https://github.com/okisdev))
  
  Custom `DevToolsClient.switchToThread` implementations can reject. React does not observe promises returned from click handlers, so a rejection becomes an unhandledRejection. `useDevToolsClient` now consumes both synchronous throws and rejected promises at the client boundary, matching `createInProcessClient`.

## 1.2.14

### Patch Changes

- [#5957](https://github.com/assistant-ui/assistant-ui/pull/5957) [`b2f91b6`](https://github.com/assistant-ui/assistant-ui/commit/b2f91b67c1bfab271f5b1b40c708fa163523f165) - fix: sanitize circular collections and non-JSON primitives ([@Kinfe123](https://github.com/Kinfe123))

- [#6029](https://github.com/assistant-ui/assistant-ui/pull/6029) [`fedc2ce`](https://github.com/assistant-ui/assistant-ui/commit/fedc2ce49efb41eabdf102c6adaffced2715b233) - fix: sanitize invalid dates in inspected runtime values ([@Kinfe123](https://github.com/Kinfe123))

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 1.2.13

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 1.2.12

### Patch Changes

- [#5323](https://github.com/assistant-ui/assistant-ui/pull/5323) [`5caac74`](https://github.com/assistant-ui/assistant-ui/commit/5caac7482407f682930cb5ac1f0db00485c8e4bd) - fix: case-insensitive data: and http(s) scheme checks in preview parsing ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 1.2.11

### Patch Changes

- [#5285](https://github.com/assistant-ui/assistant-ui/pull/5285) [`d72c2b6`](https://github.com/assistant-ui/assistant-ui/commit/d72c2b6b5fd0e0158b07ecf00bfe4c8ac5b3e861) - refactor: migrate to aui property accessors ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321), [`2f5d0d4`](https://github.com/assistant-ui/assistant-ui/commit/2f5d0d441caf6a152bf4eef13566a2f9a161541c)]:
  - @assistant-ui/react@0.15.0

## 1.2.10

### Patch Changes

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 1.2.9

### Patch Changes

- [#4825](https://github.com/assistant-ui/assistant-ui/pull/4825) [`c13f709`](https://github.com/assistant-ui/assistant-ui/commit/c13f7096cab94d363c6f407ce5481a62f9298efb) - fix: resolve the tailwind cli entry explicitly so pnpm install completes on windows ([@okisdev](https://github.com/okisdev))

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 1.2.8

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 1.2.7

### Patch Changes

- [#4433](https://github.com/assistant-ui/assistant-ui/pull/4433) [`7b550df`](https://github.com/assistant-ui/assistant-ui/commit/7b550dfd19df2235d48cde07781fbe5d4f5b1975) - render devtools inline instead of in a hosted iframe. the devtools UI now ships inside the package and renders in an isolated shadow root, so it no longer loads the deployed `devtools-frame` web app. `DevToolsModal` is unchanged at the call site and gains an extensible tab registry via the `plugins` prop (`createDevToolsPlugin`, `DevToolsPanel`). ([@okisdev](https://github.com/okisdev))

  removes the iframe/extension transport exports that are no longer used: `DevToolsFrame`, `FrameHost`, `FrameClient`, `ExtensionHost`, `DevToolsHost`, `sanitizeForMessage`, the stale `TabType`/`ViewMode` types, and the `*_FRAME_URL` constants.

- [#4443](https://github.com/assistant-ui/assistant-ui/pull/4443) [`8dee2b3`](https://github.com/assistant-ui/assistant-ui/commit/8dee2b370b8546287843e7d91fb659249858c75a) - redesign the devtools panel and add new inspection capabilities. visually the panel becomes a borderless, flatter floating window (lighter dim backdrop, smaller spring-animated launcher) with a single consolidated top nav bar (underline-pill tabs, multi-instance select, a live status pill, close), a refreshed ChatGPT-style light/dark token theme (bumped --radius, retuned surfaces/borders, new --shadow-window and --shadow-launcher elevation tokens, prefers-reduced-motion handling), and an interactive collapsible JSONTree with copy-to-clipboard replacing the old static JSON dumps throughout. ([@okisdev](https://github.com/okisdev))

  beyond the reskin, every tab is restructured from a single scrolling stack into a master/detail layout with stable-id selection persisted per instance and per tab. Thread becomes a transcript-driven spine (ConversationList plus Transcript rail plus message detail) with status dots, trend sparklines, true interleaved tool/text rendering, a TTFT timing bar, richer tool-call and attachment previews, and a copy-message export. Context, Activity, and Raw each gain grouped left rails with dedicated detail panes; Activity adds per-run timelines, scope/text filtering, and opt-in payload diffs. the panel also defaults to the built-in inProcessClient when no client is passed.

  this is not visual only; it adds public API. ApiInfo gains an optional threadSnapshots field (cached per-thread states keyed by thread id, populated for threads mounted in the app and feeding the Thread tab), DevToolsClient gains an optional switchToThread(apiId, threadId) method (wired by inProcessClient to api.threads().switchToThread and surfaced as a per-thread switch and a "load conversation" action for unloaded threads), and DevToolsTabContext gains selection, setSelection, and switchToThread so custom tab plugins receive the new selection state and thread-switch callback. projectApi now emits threadSnapshots when at least one thread runtime is mounted. the new master/detail chassis and view components remain internal building blocks (not added to the package exports), and the internal projectApi helper has been dropped from the public exports (it was an in-process-client implementation detail; DevToolsModal, the plugin API, and the DevToolsClient surface are unchanged).

- [#4430](https://github.com/assistant-ui/assistant-ui/pull/4430) [`82f8709`](https://github.com/assistant-ui/assistant-ui/commit/82f870964335ac69719366da7e173ab95b39c824) - fix(devtools): stop reporting shared (non-cyclic) references as `[Circular]` when serializing model context ([@JSap0914](https://github.com/JSap0914))

## 1.2.6

### Patch Changes

- [#4390](https://github.com/assistant-ui/assistant-ui/pull/4390) [`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4392](https://github.com/assistant-ui/assistant-ui/pull/4392) [`4cc7eaa`](https://github.com/assistant-ui/assistant-ui/commit/4cc7eaac61d68ae970b998465bb7e5c722cc9dda) - chore: update peer and dependency ranges for @assistant-ui/tap 0.9 ([@Yonom](https://github.com/Yonom))

## 1.2.5

### Patch Changes

- [#4385](https://github.com/assistant-ui/assistant-ui/pull/4385) [`ae59baf`](https://github.com/assistant-ui/assistant-ui/commit/ae59baf3bb9b1779f403d378aca19bb3d83781ff) - feat: precompile packages with React Compiler ([@Yonom](https://github.com/Yonom))
  - aui-build runs React Compiler over packages that depend on tap and remaps `react/compiler-runtime` to the tap shim subpath, so compiled hooks and components work both in React components and inside tap resource renders
  - `@assistant-ui/tap/react-shim` exports `useMemoCache` (tap inside a resource render, `React.__COMPILER_RUNTIME.c` otherwise, with a React 18 polyfill); new `@assistant-ui/tap/react-shim/compiler-runtime` subpath mirrors `react/compiler-runtime`'s `c` export
  - tap implements `useSyncExternalStore` and a no-op `useDebugValue`; `useSubscribable` now builds on `useSyncExternalStore` so its store reads stay visible to the compiler
  - `AssistantProviderBase` opts out via `"use no memo"` because the runtime receives options through an effect inside a re-rendered child element

## 1.2.4

### Patch Changes

- [#4325](https://github.com/assistant-ui/assistant-ui/pull/4325) [`5a4f20e`](https://github.com/assistant-ui/assistant-ui/commit/5a4f20e75dcd93aeb70a4a5582a0a5a1f870b4f2) - chore: update @assistant-ui/tap dependency ranges to ^0.7.0 ([@Yonom](https://github.com/Yonom))

## 1.2.3

### Patch Changes

- [#4291](https://github.com/assistant-ui/assistant-ui/pull/4291) [`f22ac47`](https://github.com/assistant-ui/assistant-ui/commit/f22ac47f965b0829e763c8aa0f935fa94488b986) - feat: surface full tool metadata (type, provider id, MCP server, providerOptions, deferred-results, backend defaults) in the devtools model context, and redact credentials (apiKey, authorization headers, tokens, MCP server headers/env) at the serializer boundary before they cross the postMessage bridge ([@okisdev](https://github.com/okisdev))

- [#4296](https://github.com/assistant-ui/assistant-ui/pull/4296) [`8cf94ab`](https://github.com/assistant-ui/assistant-ui/commit/8cf94abc0b1639dccda9e546c0e65658a972bf23) - feat: forward the scope graph from the host (each accessor's name, source, query, and available method names) so the devtools frame can show a Scopes tab with the scope hierarchy and a per-scope read-only method catalog ([@okisdev](https://github.com/okisdev))

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- chore: allow `@assistant-ui/tap` 0.6 in the peer dependency range

## 1.2.2

### Patch Changes

- [#4151](https://github.com/assistant-ui/assistant-ui/pull/4151) [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3) - chore: drop stale `biome-ignore` pragmas now that the repo lints with oxlint ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92), [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3), [`4429aa3`](https://github.com/assistant-ui/assistant-ui/commit/4429aa32f6bd4fd50a7a8ddbad1e19f6ccad192b), [`0b99959`](https://github.com/assistant-ui/assistant-ui/commit/0b999594ff30ded9f804896093eab0478ac5ce46), [`e76611f`](https://github.com/assistant-ui/assistant-ui/commit/e76611fcb80a39d7b6071d82bcfaf1bb7345110b), [`eef724e`](https://github.com/assistant-ui/assistant-ui/commit/eef724efe4a9075337577c626d7ea7aead45cfbe), [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba), [`2d9595e`](https://github.com/assistant-ui/assistant-ui/commit/2d9595e04977ca16fb7edb1295309831945f4914), [`fcb6baf`](https://github.com/assistant-ui/assistant-ui/commit/fcb6baf161a9ee7dda65191e0b42de12b368724d)]:
  - @assistant-ui/react@0.14.12
  - @assistant-ui/tap@0.5.14

## 1.2.1

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`b02b701`](https://github.com/assistant-ui/assistant-ui/commit/b02b7012cff158b4e73b82503b9ea90638b7398d), [`0a0c306`](https://github.com/assistant-ui/assistant-ui/commit/0a0c306286598ea885b046a1dfb85016f720051c), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154), [`f2ec01c`](https://github.com/assistant-ui/assistant-ui/commit/f2ec01ce0f01317a8444b779d88f9b6a26d691c5), [`1e21076`](https://github.com/assistant-ui/assistant-ui/commit/1e2107648bc281f1673f4ad053fd019b28a602d0)]:
  - @assistant-ui/react@0.14.8
  - @assistant-ui/tap@0.5.12

## 1.2.0

### Patch Changes

- Updated dependencies [[`040d469`](https://github.com/assistant-ui/assistant-ui/commit/040d469acfcf782de6fc188c646dfd8732d27088)]:
  - @assistant-ui/react@0.14.0

## 1.1.0

### Patch Changes

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`801b9a6`](https://github.com/assistant-ui/assistant-ui/commit/801b9a68d9c7c70ab15ca53842d0df6adacb7b86), [`7098bab`](https://github.com/assistant-ui/assistant-ui/commit/7098bab4c67fbd507c3fad746ef130daa01b3fd6), [`aa6e071`](https://github.com/assistant-ui/assistant-ui/commit/aa6e071fdd6ea832c5aff3f6cf817b2e3eb6ceb0), [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94), [`df7eb3e`](https://github.com/assistant-ui/assistant-ui/commit/df7eb3eee6beeac72d3220707cf4660adf932586), [`f4a693e`](https://github.com/assistant-ui/assistant-ui/commit/f4a693ec1898f6ed0b81be47512fe51fd93a2de8), [`d864d07`](https://github.com/assistant-ui/assistant-ui/commit/d864d0709d9db5f8e042e62cf1f40669f087ba68)]:
  - @assistant-ui/react@0.13.0
  - @assistant-ui/tap@0.5.11

## 1.0.6

### Patch Changes

- c988db8: chore: update dependencies
- Updated dependencies [c988db8]
  - @assistant-ui/react@0.12.25
  - @assistant-ui/tap@0.5.8

## 1.0.5

### Patch Changes

- 376bb00: chore: update dependencies
- Updated dependencies [42bc640]
- Updated dependencies [e82726c]
- Updated dependencies [376bb00]
- Updated dependencies [87e7761]
  - @assistant-ui/react@0.12.24
  - @assistant-ui/tap@0.5.7

## 1.0.4

### Patch Changes

- 209ae81: chore: remove aui-source export condition from package.json exports
- Updated dependencies [6554892]
- Updated dependencies [d726499]
- Updated dependencies [876f75d]
- Updated dependencies [bdce66f]
- Updated dependencies [c362685]
- Updated dependencies [4abb898]
- Updated dependencies [209ae81]
- Updated dependencies [50b3100]
- Updated dependencies [af70d7f]
  - @assistant-ui/react@0.12.22
  - @assistant-ui/tap@0.5.6

## 1.0.3

### Patch Changes

- 349f3c7: chore: update deps
- Updated dependencies [1ed9867]
- Updated dependencies [427ffaa]
- Updated dependencies [349f3c7]
- Updated dependencies [02614aa]
- Updated dependencies [642bcda]
  - @assistant-ui/react@0.12.18
  - @assistant-ui/tap@0.5.3

## 1.0.2

### Patch Changes

- a845911: chore: update dependencies
- Updated dependencies [07dcce0]
- Updated dependencies [a845911]
- Updated dependencies [bc40eaf]
- Updated dependencies [be23d74]
- Updated dependencies [1eb059c]
  - @assistant-ui/react@0.12.15
  - @assistant-ui/tap@0.5.2

## 1.0.1

### Patch Changes

- 36ef3a2: chore: update dependencies
- Updated dependencies [36ef3a2]
- Updated dependencies [6692226]
- Updated dependencies [c31c0fa]
- Updated dependencies [1672be8]
- Updated dependencies [28f39fe]
- Updated dependencies [3a1cb66]
- Updated dependencies [14769af]
- Updated dependencies [7c360ce]
- Updated dependencies [a638f05]
- Updated dependencies [8a78cd2]
  - @assistant-ui/react@0.12.12
  - @assistant-ui/tap@0.5.1

## 1.0.0

### Patch Changes

- Updated dependencies [b65428e]
- Updated dependencies [5bbe8a9]
- Updated dependencies [5e304ea]
- Updated dependencies [546c053]
- Updated dependencies [a7039e3]
- Updated dependencies [16c10fd]
- Updated dependencies [98c3d54]
- Updated dependencies [b65428e]
- Updated dependencies [b181803]
- Updated dependencies [b65428e]
- Updated dependencies [6bd6419]
- Updated dependencies [7836760]
- Updated dependencies [9276547]
- Updated dependencies [b65428e]
- Updated dependencies [b65428e]
- Updated dependencies [af5b085]
- Updated dependencies [61b54e9]
- Updated dependencies [a094c45]
- Updated dependencies [4d7f712]
- Updated dependencies [ecc29ec]
- Updated dependencies [6e97999]
- Updated dependencies [a247fc9]
- Updated dependencies [b65428e]
- Updated dependencies [f414af9]
- Updated dependencies [b48912c]
- Updated dependencies [93910bd]
- Updated dependencies [58a8472]
- Updated dependencies [b65428e]
  - @assistant-ui/tap@0.5.0
  - @assistant-ui/react@0.12.11

## 0.2.3

### Patch Changes

- a088518: chore: update dependencies
- Updated dependencies [a088518]
- Updated dependencies [d8122cc]
  - @assistant-ui/react@0.12.9
  - @assistant-ui/tap@0.4.5

## 0.2.2

### Patch Changes

- d45b893: chore: update dependencies
- Updated dependencies [d45b893]
- Updated dependencies [fe71bfc]
- Updated dependencies [fe71bfc]
  - @assistant-ui/react@0.12.5
  - @assistant-ui/tap@0.4.3

## 0.2.1

### Patch Changes

- 605d825: chore: update dependencies
- Updated dependencies [1ea3e28]
- Updated dependencies [8cbf686]
- Updated dependencies [a8be364]
- Updated dependencies [605d825]
- Updated dependencies [fe15232]
  - @assistant-ui/react@0.12.2
  - @assistant-ui/tap@0.4.1

## 0.1.14

### Patch Changes

- Updated dependencies [fe06c7c]
- Updated dependencies
  - @assistant-ui/react@0.11.59
  - @assistant-ui/tap@0.4.0

## 0.1.13

### Patch Changes

- 3719567: chore: update deps
- Updated dependencies [3719567]
  - @assistant-ui/react@0.11.58
  - @assistant-ui/tap@0.3.6

## 0.1.12

### Patch Changes

- 57bd207: chore: update dependencies
- cce009d: chore: use tsc for building packages
- Updated dependencies [57bd207]
- Updated dependencies [cce009d]
  - @assistant-ui/react@0.11.53
  - @assistant-ui/tap@0.3.5

## 0.1.11

### Patch Changes

- e8ea57b: chore: update deps
- Updated dependencies [bae3aa2]
- Updated dependencies [bae3aa2]
- Updated dependencies [bae3aa2]
- Updated dependencies [bae3aa2]
- Updated dependencies [bae3aa2]
- Updated dependencies [bae3aa2]
- Updated dependencies [bae3aa2]
- Updated dependencies [e8ea57b]
- Updated dependencies [bae3aa2]
  - @assistant-ui/tap@0.3.3
  - @assistant-ui/react@0.11.50

## 0.1.10

### Patch Changes

- 01c31fe: chore: update dependencies
- Updated dependencies [ba26b22]
- Updated dependencies [d169e4f]
- Updated dependencies [da9f8a6]
- Updated dependencies [01c31fe]
  - @assistant-ui/react@0.11.48
  - @assistant-ui/tap@0.3.2

## 0.1.9

### Patch Changes

- ec662cd: chore: update dependencies
- Updated dependencies [ec662cd]
  - @assistant-ui/react@0.11.45
  - @assistant-ui/tap@0.3.1

## 0.1.8

### Patch Changes

- 2c33091: chore: update deps
- Updated dependencies [2c33091]
  - @assistant-ui/react@0.11.40
  - @assistant-ui/tap@0.2.2

## 0.1.7

### Patch Changes

- 2fc7e99: chore: update deps
- Updated dependencies [3ab9484]
- Updated dependencies [dbc4ec7]
- Updated dependencies [7a88ead]
- Updated dependencies [81b581f]
- Updated dependencies [2fc7e99]
  - @assistant-ui/react@0.11.36
  - @assistant-ui/tap@0.1.5

## 0.1.6

### Patch Changes

- 953db24: chore: update deps
- Updated dependencies [953db24]
- Updated dependencies
  - @assistant-ui/react@0.11.34
  - @assistant-ui/tap@0.1.4

## 0.1.5

### Patch Changes

- chore: update deps
- Updated dependencies
  - @assistant-ui/react@0.11.31
  - @assistant-ui/tap@0.1.3

## 0.1.4

### Patch Changes

- e6a46e4: chore: update deps
- Updated dependencies [e6a46e4]
  - @assistant-ui/react@0.11.27
  - @assistant-ui/tap@0.1.2

## 0.1.3

### Patch Changes

- 8812f86: chore: update deps

## 0.1.2

### Patch Changes

- 16b1106: fix dark mode not working
- Updated dependencies [94fcc39]
  - @assistant-ui/react@0.11.20

## 0.1.1

### Patch Changes

- 2c6198a: fix: thread empty should return false while thread is loading
  fix: devtools hydration warning
- Updated dependencies [2c6198a]
  - @assistant-ui/react@0.11.19
