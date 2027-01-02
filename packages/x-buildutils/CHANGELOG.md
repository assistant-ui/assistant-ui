# @assistant-ui/x-buildutils

## 0.0.38

### Patch Changes

- [#11947](https://github.com/assistant-ui/assistant-ui/pull/11947) [`fa1f78a`](https://github.com/assistant-ui/assistant-ui/commit/fa1f78ac4c5deb61f25fdb0d007d7477040be50b) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.37

### Patch Changes

- [#11532](https://github.com/assistant-ui/assistant-ui/pull/11532) [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#11537](https://github.com/assistant-ui/assistant-ui/pull/11537) [`decb51b`](https://github.com/assistant-ui/assistant-ui/commit/decb51bb39347058d45a09f132ef2d67e15c3546) - fix: keep the published React and Next.js handler declarations usable with TypeScript 7.1 and update the bundled starter to the same compiler. ([@Yonom](https://github.com/Yonom))

## 0.0.36

### Patch Changes

- [#11455](https://github.com/assistant-ui/assistant-ui/pull/11455) [`219ef0f`](https://github.com/assistant-ui/assistant-ui/commit/219ef0f0d2c09e1ce48c5d69a3fcfc15f7423b6f) - chore: `aui-build` leaves out tsdown's per-file size report on Vercel and rolldown's `MODULE_LEVEL_DIRECTIVE` warning for unbundled builds, which keep each file's `"use client"` as written. Together they were about two thirds of every Vercel build's log lines. ([@Yonom](https://github.com/Yonom))

## 0.0.35

### Patch Changes

- [#11322](https://github.com/assistant-ui/assistant-ui/pull/11322) [`5a103d8`](https://github.com/assistant-ui/assistant-ui/commit/5a103d80eb09a8c84c8fc9895d1c78aad1b8faf5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.34

### Patch Changes

- [#11053](https://github.com/assistant-ui/assistant-ui/pull/11053) [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#11200](https://github.com/assistant-ui/assistant-ui/pull/11200) [`1176d6e`](https://github.com/assistant-ui/assistant-ui/commit/1176d6eced442a05a9cbbcc2e89e0f5cc632661f) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#11037](https://github.com/assistant-ui/assistant-ui/pull/11037) [`84b4f4b`](https://github.com/assistant-ui/assistant-ui/commit/84b4f4b31477985c9575722bfe88b0f7d6b5f7a1) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.33

### Patch Changes

- [#10544](https://github.com/assistant-ui/assistant-ui/pull/10544) [`7854908`](https://github.com/assistant-ui/assistant-ui/commit/7854908de003619397e9e30c578eb926246d2068) - Emit the declarations of ESM packages with the native TypeScript 7 compiler. In local measurements this about halved a cold build of every package in the repository. The emitted types are equivalent, though some unions, members and inferred types print differently. ([@Kinfe123](https://github.com/Kinfe123))

## 0.0.32

### Patch Changes

- [#10128](https://github.com/assistant-ui/assistant-ui/pull/10128) [`8e4a469`](https://github.com/assistant-ui/assistant-ui/commit/8e4a46935e30207121b192885fcdaef31c437b41) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.31

### Patch Changes

- [#9869](https://github.com/assistant-ui/assistant-ui/pull/9869) [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#10036](https://github.com/assistant-ui/assistant-ui/pull/10036) [`74546fc`](https://github.com/assistant-ui/assistant-ui/commit/74546fc0df817498fc35ee421688927da5ffa123) - A package that declares `@cloudflare/workers-types` may import the `cloudflare:` modules workerd provides. ([@Yonom](https://github.com/Yonom))

## 0.0.30

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.29

### Patch Changes

- [#7746](https://github.com/assistant-ui/assistant-ui/pull/7746) [`05a1f0d`](https://github.com/assistant-ui/assistant-ui/commit/05a1f0d264d12bac243fc795a99a1bc7cd1326ba) - fix: fail the build when emitted output imports an undeclared package ([@okisdev](https://github.com/okisdev))
  
  `aui-build` kept package imports external without checking them against the manifest, so emitted JavaScript or declarations could import a package a consumer cannot resolve. A build now allows only the package's own name, its declared dependencies, peers and optional dependencies (with a `@types/*` package standing in for the module it types), its `imports` map and node builtins. tsdown's `deps.onlyImport` covers import statements; a pass over the finished declarations covers the two shapes it does not visit, an inline `import("pkg").Type` and a `/// <reference types="pkg" />` directive.
  
  Test helpers, `testUtils` modules and benches under `src` are no longer build entries. They were unreachable through every exports map and carried `vitest` and `ink-testing-library` imports into published output.
  
  `@assistant-ui/react-streamdown` declares `remark-rehype`, whose `Options` type it re-exports as `RemarkRehypeOptions`.

- [#7752](https://github.com/assistant-ui/assistant-ui/pull/7752) [`6d74c3f`](https://github.com/assistant-ui/assistant-ui/commit/6d74c3fcb3fe7b13e212917ab5c653875eb4bbb7) - chore: cover the undeclared-import guard with tests ([@okisdev](https://github.com/okisdev))
  
  The allowlist and declaration scan behind the undeclared-import guard move unchanged to `src/declared-imports.ts`, where `node --test` pins the `@types/*` mapping, specifier splitting, builtin listing and the two declaration shapes the scan reports. Test files stay out of the published tarball.

- [#7920](https://github.com/assistant-ui/assistant-ui/pull/7920) [`546bf4c`](https://github.com/assistant-ui/assistant-ui/commit/546bf4cadcea6b40c5516a84c7db53782cceac55) - fix(build): catch statement-level type imports in published declarations ([@Kinfe123](https://github.com/Kinfe123))

- [#7760](https://github.com/assistant-ui/assistant-ui/pull/7760) [`84e0cf4`](https://github.com/assistant-ui/assistant-ui/commit/84e0cf4c9b7fc92a85d1360b37e2e20b73bed650) - fix: emit declarations from one TypeScript program so two builds of the same commit produce the same `.d.ts` ([@okisdev](https://github.com/okisdev))
  
  `aui-build` now emits the unbundled `.d.ts` output in one TypeScript pass over the whole package, so two builds of the same commit produce identical declarations; the per-module emit it replaced followed the bundler's load order and let union member order, alias visibility and import specifiers move between builds. Declarations import barrels as the source does and keep `import type`; the exported types are unchanged. A `/// <reference>` directive that must reach the published declarations now carries `preserve="true"` in the source.

- [#7722](https://github.com/assistant-ui/assistant-ui/pull/7722) [`4910704`](https://github.com/assistant-ui/assistant-ui/commit/4910704c29ec7db5573d3d0fe0aea6bcabab7874) - fix: sort the entry list so two builds of the same commit emit identical javascript ([@okisdev](https://github.com/okisdev))

## 0.0.28

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7591](https://github.com/assistant-ui/assistant-ui/pull/7591) [`408d5f4`](https://github.com/assistant-ui/assistant-ui/commit/408d5f43a69baa9df723b395eaafba7a501f8884) - fix: keep package imports external in `aui-build` output without resolving them, and fail the build when anything from `node_modules` would be bundled. `assistant-stream` and `@assistant-ui/react-generative-ui` now depend on `@types/json-schema` instead of shipping a copy of it under `dist/node_modules`. ([@okisdev](https://github.com/okisdev))

- [#7595](https://github.com/assistant-ui/assistant-ui/pull/7595) [`c2beb1e`](https://github.com/assistant-ui/assistant-ui/commit/c2beb1e6102dbfd5c302bb44c39daa960928b550) - chore: bump tsdown to 0.23 ([@okisdev](https://github.com/okisdev))

- [#7545](https://github.com/assistant-ui/assistant-ui/pull/7545) [`4a7002e`](https://github.com/assistant-ui/assistant-ui/commit/4a7002ed69fa010c2e05d180608a28e0c88b796b) - chore: add the ts/test preset so colocated vitest suites typecheck against the Node and ES2024 environment they run in ([@okisdev](https://github.com/okisdev))

## 0.0.27

### Patch Changes

- [#7236](https://github.com/assistant-ui/assistant-ui/pull/7236) [`063b9ec`](https://github.com/assistant-ui/assistant-ui/commit/063b9ec8c92098c51b6924d49b1a6c3cc80eec45) - feat: define `__AUI_PACKAGE_VERSION__` from the built package's version in both builds and ship its ambient declaration through the shared tsconfig base ([@okisdev](https://github.com/okisdev))

## 0.0.26

### Patch Changes

- [#6993](https://github.com/assistant-ui/assistant-ui/pull/6993) [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.25

### Patch Changes

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6543](https://github.com/assistant-ui/assistant-ui/pull/6543) [`317f769`](https://github.com/assistant-ui/assistant-ui/commit/317f769b8f14900dbff586c11317018f3d9dabe7) - chore: unpin rolldown now that 1.2.6 restores the re-exported types it dropped in 1.2.5 ([@okisdev](https://github.com/okisdev))

## 0.0.24

### Patch Changes

- [#6445](https://github.com/assistant-ui/assistant-ui/pull/6445) [`d323dc8`](https://github.com/assistant-ui/assistant-ui/commit/d323dc82a86320be6581470b7b235b7f66b02265) - refactor: derive a bundled commonjs build mode from the exports map, and drop metro's private tsdown config. a package whose exports targets are .cjs files now builds as a bundled cjs/node artifact with declared dependencies external and workspace devDependencies inlined; metro's dist is byte-identical to what its per-package config produced. ([@okisdev](https://github.com/okisdev))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.23

### Patch Changes

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#5846](https://github.com/assistant-ui/assistant-ui/pull/5846) [`d54844a`](https://github.com/assistant-ui/assistant-ui/commit/d54844a6e4d499d89f756d43bff20c772309a59f) - fix: remap a package's own bare react imports to the react-free standalone-shim when it depends on tap without a react peer, so a reactless bridge's build output no longer imports React directly ([@Yonom](https://github.com/Yonom))

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#5855](https://github.com/assistant-ui/assistant-ui/pull/5855) [`e92769d`](https://github.com/assistant-ui/assistant-ui/commit/e92769d7dd2dd796a65ba6844fbf9c6b7e2ce0b1) - fix: count direct react dependencies when selecting the tap shim target ([@Yonom](https://github.com/Yonom))

## 0.0.22

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.21

### Patch Changes

- [#5660](https://github.com/assistant-ui/assistant-ui/pull/5660) [`aa302ee`](https://github.com/assistant-ui/assistant-ui/commit/aa302eeaacd399f58b74b64eb3a1e17d9ea97e03) - fix: only run the react compiler on tap-dependent packages that declare a react peer, so non-React framework bridges do not gain memo caches that run outside any render the compiler understands ([@okisdev](https://github.com/okisdev))

## 0.0.20

### Patch Changes

- [#5208](https://github.com/assistant-ui/assistant-ui/pull/5208) [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a) - Adopt `erasableSyntaxOnly`; public enums are now `as const` objects. ([@Yonom](https://github.com/Yonom))

## 0.0.19

### Patch Changes

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.18

### Patch Changes

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4887](https://github.com/assistant-ui/assistant-ui/pull/4887) [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4887](https://github.com/assistant-ui/assistant-ui/pull/4887) [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4777](https://github.com/assistant-ui/assistant-ui/pull/4777) [`92d84cf`](https://github.com/assistant-ui/assistant-ui/commit/92d84cfb3ef443845787603bc11ef1aa6d73ba74) - chore: update TypeScript to 7 ([@Kinfe123](https://github.com/Kinfe123))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.0.17

### Patch Changes

- [#4598](https://github.com/assistant-ui/assistant-ui/pull/4598) [`6d947c9`](https://github.com/assistant-ui/assistant-ui/commit/6d947c96658a4156b41a13c89b07f6325a3328fa) - fix: preserve package imports as external build specifiers ([@Yonom](https://github.com/Yonom))

## 0.0.16

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#4484](https://github.com/assistant-ui/assistant-ui/pull/4484) [`10f2009`](https://github.com/assistant-ui/assistant-ui/commit/10f200961afd520eeaf1a339c12f4ca766f959d6) - Resolve bundled ambient types from hoisted monorepo installs. ([@Yonom](https://github.com/Yonom))

## 0.0.15

### Patch Changes

- [#4405](https://github.com/assistant-ui/assistant-ui/pull/4405) [`8d3b0e8`](https://github.com/assistant-ui/assistant-ui/commit/8d3b0e8aade47116d9616d8dac2328e0bb73f296) - fix: keep tap React hooks compatible with React 18 builds ([@Yonom](https://github.com/Yonom))

## 0.0.14

### Patch Changes

- [#4390](https://github.com/assistant-ui/assistant-ui/pull/4390) [`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.13

### Patch Changes

- [#4385](https://github.com/assistant-ui/assistant-ui/pull/4385) [`ae59baf`](https://github.com/assistant-ui/assistant-ui/commit/ae59baf3bb9b1779f403d378aca19bb3d83781ff) - feat: precompile packages with React Compiler ([@Yonom](https://github.com/Yonom))
  - aui-build runs React Compiler over packages that depend on tap and remaps `react/compiler-runtime` to the tap shim subpath, so compiled hooks and components work both in React components and inside tap resource renders
  - `@assistant-ui/tap/react-shim` exports `useMemoCache` (tap inside a resource render, `React.__COMPILER_RUNTIME.c` otherwise, with a React 18 polyfill); new `@assistant-ui/tap/react-shim/compiler-runtime` subpath mirrors `react/compiler-runtime`'s `c` export
  - tap implements `useSyncExternalStore` and a no-op `useDebugValue`; `useSubscribable` now builds on `useSyncExternalStore` so its store reads stay visible to the compiler
  - `AssistantProviderBase` opts out via `"use no memo"` because the runtime receives options through an effect inside a re-rendered child element

## 0.0.12

### Patch Changes

- [#4274](https://github.com/assistant-ui/assistant-ui/pull/4274) [`a78e4f0`](https://github.com/assistant-ui/assistant-ui/commit/a78e4f0593d6bcbd12fa8edcd19c2aa383591415) - fix: omit `onSuccess` instead of passing `undefined` so the tsdown config type-checks under `exactOptionalPropertyTypes` ([@Yonom](https://github.com/Yonom))

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.11

### Patch Changes

- [#4222](https://github.com/assistant-ui/assistant-ui/pull/4222) [`5f6946d`](https://github.com/assistant-ui/assistant-ui/commit/5f6946d9f1513aea26cb75d5b794a49244bc07a0) - fix: treat node built-ins as explicit externals during package builds ([@Yonom](https://github.com/Yonom))

## 0.0.10

### Patch Changes

- [#4175](https://github.com/assistant-ui/assistant-ui/pull/4175) [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.9

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4097](https://github.com/assistant-ui/assistant-ui/pull/4097) [`1e21076`](https://github.com/assistant-ui/assistant-ui/commit/1e2107648bc281f1673f4ad053fd019b28a602d0) - build(x-buildutils): migrate `aui-build` from `ts.createProgram` to `tsdown` with `unbundle: true` ([@Yonom](https://github.com/Yonom))

  Tsdown drives both JS and `.d.ts` emission. Reference-directive restoration is preserved (tsdown/oxc drop `/// <reference>` lines, so we re-inject them in a `build:done` hook). `deps.skipNodeModulesBundle: true` keeps the old "never bundle anything from `node_modules`" behavior — devDependencies stay external instead of getting inlined into `dist`.

  Side fixes the new strict dts pipeline surfaced:
  - `@assistant-ui/tap`: dropped the `fnSymbol` brand from the public `ResourceElement` type. It referenced an `@internal` symbol that `stripInternal` removed from emit, leaving the published `.d.ts` with a dangling reference.
  - `@assistant-ui/store`: un-marked `ClientSchema` as `@internal`. It was already re-exported from the public package index; treating the re-export as authoritative.

## 0.0.8

### Patch Changes

- [#4050](https://github.com/assistant-ui/assistant-ui/pull/4050) [`693922b`](https://github.com/assistant-ui/assistant-ui/commit/693922b182b876b28d986f528b21d33da7c5bb51) - fix(x-buildutils): include local `types/` in `typeRoots` so x-buildutils itself can resolve its ambient `browser-process` types ([@Yonom](https://github.com/Yonom))

  feat(react): re-export `Unstable_DirectiveFormatter`, `Unstable_DirectiveSegment`, `Unstable_TriggerItem`, and `unstable_defaultDirectiveFormatter` from `@assistant-ui/core` so downstream packages don't need to depend on `@assistant-ui/core` directly

## 0.0.7

### Patch Changes

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.6

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.0.5

### Patch Changes

- c988db8: chore: update dependencies

## 0.0.4

### Patch Changes

- 376bb00: chore: update dependencies

## 0.0.3

### Patch Changes

- 349f3c7: chore: update deps
