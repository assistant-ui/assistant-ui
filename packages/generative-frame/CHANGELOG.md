# generative-frame

## 0.0.19

### Patch Changes

- Updated dependencies [[`ae1c8b8`](https://github.com/assistant-ui/assistant-ui/commit/ae1c8b823182bb4dfe7d603bc7cfdd66fb3a32dd)]:
  - @assistant-ui/vue@0.0.11

## 0.0.18

### Patch Changes

- [#11703](https://github.com/assistant-ui/assistant-ui/pull/11703) [`054e434`](https://github.com/assistant-ui/assistant-ui/commit/054e43446ddaebd7a40727f94e4c534278303501) - avoid splitting surrogate pairs when shortening widget diagnostics, edit previews, spec errors and shared model context. ([@egg119](https://github.com/egg119))
- Updated dependencies [[`fd89b2a`](https://github.com/assistant-ui/assistant-ui/commit/fd89b2a44c0bb2633600332b758f8582576bafb3), [`e7785e9`](https://github.com/assistant-ui/assistant-ui/commit/e7785e91e8ed2ded12a23e02969deb3d630c63d4)]:
  - @assistant-ui/vue@0.0.10

## 0.0.17

### Patch Changes

- [#11670](https://github.com/assistant-ui/assistant-ui/pull/11670) [`b2b2d5a`](https://github.com/assistant-ui/assistant-ui/commit/b2b2d5a7bfb134e4fa5416b84f784a963e5ca116) - `toAISDKTools(tools, { jsonSchema })` type-checks with the `jsonSchema` helper of the AI SDK ([@okisdev](https://github.com/okisdev))

## 0.0.16

### Patch Changes

- [#11655](https://github.com/assistant-ui/assistant-ui/pull/11655) [`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31) - support both the 0.15 and 0.16 lines of `@assistant-ui/react`, keeping the existing minimum version for each integration. ([@okisdev](https://github.com/okisdev))

## 0.0.15

### Patch Changes

- [#11631](https://github.com/assistant-ui/assistant-ui/pull/11631) [`2c860d2`](https://github.com/assistant-ui/assistant-ui/commit/2c860d22b0b7df7068f8feb7e7a98be496ce67b0) - chore(generative-frame): remove unused internal font constants and the redundant prop description helper. ([@okisdev](https://github.com/okisdev))

## 0.0.14

### Patch Changes

- [#11425](https://github.com/assistant-ui/assistant-ui/pull/11425) [`b378509`](https://github.com/assistant-ui/assistant-ui/commit/b3785095a33bc3054f2029c31fad62d42d7c9843) - fix(generative-frame): bound the work and memory a model-written spec can cost, and keep its failures inside the element ([@Yonom](https://github.com/Yonom))
  
  - `render_spec` and `validateSchema` report a bounded number of issues; `validateSpec` escapes each element id once.
  - The 5000-element render budget counts across the whole walk, including repeats whose children are not a list.
  - `$calc` formulas share one step budget per render, are parsed once per `$calc` object, and `currency()` reuses formatters.
  - Patch `copy` is refused past 1,000,000 characters of JSON; the patches of one call or stream push, and the saved writes a state store replays, share their copies; write paths are limited to 256 levels.
  - State store write logs, watch checks and `render_spec` replays no longer grow quadratically; watch loops stop after 50 rounds.
  - Snapshots, shared model context and widget prompts give up at their size limit instead of expanding shared or sparse values.
  - Props validation and `visible` conditions run inside the element's error boundary; a Standard Schema that throws or returns a promise is reported as not validated; a failed `$bindState` write goes to `onError` when given and is logged otherwise.
  - Inline spec fence detection runs in linear time.
  - Literal action params are checked against the catalog's schema; a renderer with a `catalog` runs `on` actions only for the component's listed events; swapping in another `createStateStore` store doesn't run watches.
  - A `repeat.key` value that is not a string, number or boolean falls back to the index.

- [#11419](https://github.com/assistant-ui/assistant-ui/pull/11419) [`07fffeb`](https://github.com/assistant-ui/assistant-ui/commit/07fffeb9031f2954d64a87db5ea020ea20d049c6) - fix(generative-frame): validate what a widget frame and a model's widget tool calls send to the host ([@Yonom](https://github.com/Yonom))
  
  - `widget.screenshot()` resolves only with a PNG data URL; `inspect()`, `error` and `log` apply the frame's diagnostics limits on the host.
  - `onOpenLink` and the MCP Apps bridge's `openLink` receive the parsed URL that was checked.
  - `previewWidget` and `preview_widget` ignore a non-numeric `width` and an unknown `appearance`; the toolkit's preview frame uses the host's `widget.csp` and `widget.css`.
  - Malformed `edit_widget` edits and `loading_messages` items no longer throw during render.
  - The widget toolkit replays a thread's widget calls once per update.
  - A widget's render report is not handed to a call with the same id in another thread.

## 0.0.13

### Patch Changes

- Updated dependencies [[`2895c3a`](https://github.com/assistant-ui/assistant-ui/commit/2895c3a5895cc0c869b5184f8ea75e1bd9ecb915), [`2ee1787`](https://github.com/assistant-ui/assistant-ui/commit/2ee1787105b6b162ba9afd9158e58f96819544ac), [`aa8a5f5`](https://github.com/assistant-ui/assistant-ui/commit/aa8a5f51b70a66503bda2d15b9e94d3bc5863d1a), [`ec87d84`](https://github.com/assistant-ui/assistant-ui/commit/ec87d84bdb290c25904f0d1ad086cdd14e95908a), [`34763e5`](https://github.com/assistant-ui/assistant-ui/commit/34763e5a1482c2837511e2b6444b812f6fec3106), [`2439aa3`](https://github.com/assistant-ui/assistant-ui/commit/2439aa334daf5f194fa186d034a9c7726c6e54f0), [`0270612`](https://github.com/assistant-ui/assistant-ui/commit/0270612b0cf64dae32ba22d88c4c36c9cd436433), [`efff6a5`](https://github.com/assistant-ui/assistant-ui/commit/efff6a5152fedabd0c1cb7d641a78d8635146c20), [`f386a90`](https://github.com/assistant-ui/assistant-ui/commit/f386a901795bd4d29327b5cd53e0a33f717b331f), [`43dccaa`](https://github.com/assistant-ui/assistant-ui/commit/43dccaab8b0dc41623afd090d96f43df8e7133b0)]:
  - @assistant-ui/vue@0.0.9

## 0.0.12

### Patch Changes

- [#10609](https://github.com/assistant-ui/assistant-ui/pull/10609) [`7a89603`](https://github.com/assistant-ui/assistant-ui/commit/7a89603ccf7ab5e36c0a91fac49bb1818ca5b8d5) - fix: the spec toolkits' default `sendMessage` puts its text in the thread composer for the user to review and send, as widget and MCP App prompts do. ([@Yonom](https://github.com/Yonom))

## 0.0.11

### Patch Changes

- [#10708](https://github.com/assistant-ui/assistant-ui/pull/10708) [`709309d`](https://github.com/assistant-ui/assistant-ui/commit/709309dac48b7fe059bda7fbc8533de0ac4b0f03) - fix(generative-frame): check props and action params after expressions resolve, and leave `__proto__`, `constructor` and `prototype` keys out of resolved props ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`cba4061`](https://github.com/assistant-ui/assistant-ui/commit/cba406112b09de49e99764b51a9d90a8ca952cc7), [`d694a8b`](https://github.com/assistant-ui/assistant-ui/commit/d694a8b638fe1ba59466a25b19aebcbfcaf5325f), [`8b606de`](https://github.com/assistant-ui/assistant-ui/commit/8b606de5b53572fb3da8be799f7324031b885524), [`415db3a`](https://github.com/assistant-ui/assistant-ui/commit/415db3acc68cb9413205d8b26f9232ea472aef07), [`f88a093`](https://github.com/assistant-ui/assistant-ui/commit/f88a093ec9b79a2137092e6d22ec51d7feb02f64)]:
  - @assistant-ui/vue@0.0.8

## 0.0.10

### Patch Changes

- [#10374](https://github.com/assistant-ui/assistant-ui/pull/10374) [`7876fe5`](https://github.com/assistant-ui/assistant-ui/commit/7876fe551aa5d1b569651aa9c6eb37e1db9bd1b9) - Add `confirm: true` on catalog actions and the `confirmAction` callback on `SpecRenderer` and `createSpecToolkit` for host confirmation before dispatch. A declined confirmation stops the action list, a protected action fails without `confirmAction`, and `watch` cannot dispatch one. ([@okisdev](https://github.com/okisdev))

- [#10372](https://github.com/assistant-ui/assistant-ui/pull/10372) [`9a53f43`](https://github.com/assistant-ui/assistant-ui/commit/9a53f439dbea1ec6d4ad79d91113c5f8f1f29f44) - format spec formula text functions with an optional locale; omitted, invalid, or unsupported locales fall back to en-US. ([@okisdev](https://github.com/okisdev))

- [#10373](https://github.com/assistant-ui/assistant-ui/pull/10373) [`4dc3fdd`](https://github.com/assistant-ui/assistant-ui/commit/4dc3fdda0191463b0c9ecf3bdbbeeb2863089d75) - preload spec guidance by default when the widget tools offer a spec module. pass `preload: { modules: [] }` to inline no guidance. retain on-demand instructions if default preloading fails. ([@okisdev](https://github.com/okisdev))

- [#10371](https://github.com/assistant-ui/assistant-ui/pull/10371) [`f9dbafa`](https://github.com/assistant-ui/assistant-ui/commit/f9dbafab250c8ac315bfc010a30dfff62320a423) - Limit rendered specs to 5000 elements and 64 levels to prevent runaway repeats from freezing the interface. The React renderer no longer passes `slots.default` to components, matching the Vue renderer, since `children` is the default slot. ([@okisdev](https://github.com/okisdev))

- [#10367](https://github.com/assistant-ui/assistant-ui/pull/10367) [`6a9b475`](https://github.com/assistant-ui/assistant-ui/commit/6a9b475fc0efe5cdae0140a842e09bb62d6fe635) - Prevent spec watch actions from running for model state changes while preserving dispatch for user writes. ([@okisdev](https://github.com/okisdev))

- [#10365](https://github.com/assistant-ui/assistant-ui/pull/10365) [`fc2ae03`](https://github.com/assistant-ui/assistant-ui/commit/fc2ae0392c8a0bba3774070accfdb56fce288503) - Add a bounded `without(list, index)` formula for removing items from spec state lists. ([@okisdev](https://github.com/okisdev))

## 0.0.9

### Patch Changes

- [#10058](https://github.com/assistant-ui/assistant-ui/pull/10058) [`f40d53f`](https://github.com/assistant-ui/assistant-ui/commit/f40d53fcb081cd4564803eadb884147e05ea017b) - fix: fill the composer with widget and MCP App prompts for review before sending. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`aa59585`](https://github.com/assistant-ui/assistant-ui/commit/aa595853589065867634b612b179be0ba0c91884), [`15699d4`](https://github.com/assistant-ui/assistant-ui/commit/15699d422754e4baa77c3c5fa044e9e3e8a98a8d), [`828339f`](https://github.com/assistant-ui/assistant-ui/commit/828339f548223bdce07361ed711de66a6b478649), [`b2e2708`](https://github.com/assistant-ui/assistant-ui/commit/b2e2708ae27f5dd5884ffaf761e394e2496a7155)]:
  - @assistant-ui/vue@0.0.7

## 0.0.8

### Patch Changes

- Updated dependencies [[`dd1acfc`](https://github.com/assistant-ui/assistant-ui/commit/dd1acfc394dcf97befc52530d105e8344344564a), [`d71ab0f`](https://github.com/assistant-ui/assistant-ui/commit/d71ab0f4671f8ae110019877c50f46e97ece9589), [`0ba19fd`](https://github.com/assistant-ui/assistant-ui/commit/0ba19fdcb989979bf892676ab0a56a087ac24036)]:
  - @assistant-ui/vue@0.0.6

## 0.0.7

### Patch Changes

- Updated dependencies [[`1bc21b3`](https://github.com/assistant-ui/assistant-ui/commit/1bc21b36e1d5965686a495e27bce6958b4b165b0), [`1808265`](https://github.com/assistant-ui/assistant-ui/commit/1808265f30837afe77a00d8bd3081a8fa20081c0), [`0c049eb`](https://github.com/assistant-ui/assistant-ui/commit/0c049ebbfcfc5589288f47b6039c883b2f1c581f)]:
  - @assistant-ui/vue@0.0.5

## 0.0.6

### Patch Changes

- [#9644](https://github.com/assistant-ui/assistant-ui/pull/9644) [`bb61b74`](https://github.com/assistant-ui/assistant-ui/commit/bb61b743f002b42626afac3d05b278d54904f87f) - fix: a `repeat` over the `/` pointer, the empty-string state key, now gives its items `//0`, `//1`, and so on, so `$bindItem` writes there instead of to numeric keys of the whole state. ([@okisdev](https://github.com/okisdev))

- [#9562](https://github.com/assistant-ui/assistant-ui/pull/9562) [`22d2688`](https://github.com/assistant-ui/assistant-ui/commit/22d268852dbf23fed3aa30a7d59c5930d5a0d360) - fix: `readThemeTokens` follows the page's `--font-sans`, or the body's computed font family when the page declares none, with the default system sans-serif stack, and a `--font-mono` the page declares with the default monospace stack, so on a page whose font stack names only web fonts with no generic fallback, such as a `next/font` family, a widget renders in a system face of the same kind instead of the browser's serif default; a stack that ends in a generic family keeps it. ([@okisdev](https://github.com/okisdev))

- [#9647](https://github.com/assistant-ui/assistant-ui/pull/9647) [`18f03fe`](https://github.com/assistant-ui/assistant-ui/commit/18f03fec45d406b0285ccc4165f6db143ba87c7d) - fix: a spec state write through an array records that array's path, so replaying it after the model state drops the array, through `seed` or restored interactions, recreates the array instead of collapsing appends into a `-` object key. ([@okisdev](https://github.com/okisdev))

- [#9543](https://github.com/assistant-ui/assistant-ui/pull/9543) [`b569bbd`](https://github.com/assistant-ui/assistant-ui/commit/b569bbd3c353b205acba6ef1ea17cb89575c76cf) - feat: `resolveSpec(spec, { state })` resolves a spec into the element tree the renderer draws for one state, with conditions, `repeat`, and expressions applied and action params resolved, for targets that cannot run a renderer. ([@okisdev](https://github.com/okisdev))

- [#9645](https://github.com/assistant-ui/assistant-ui/pull/9645) [`93e4166`](https://github.com/assistant-ui/assistant-ui/commit/93e41666fca7c81e0a2d3269be4273d52e056a4f) - fix: the assistant-ui spec toolkits fail a `sendMessage` that a `watch` dispatches or whose `text` is empty, as `copyText` does, so an action list stops there instead of confirming a message that was never sent. ([@okisdev](https://github.com/okisdev))

- [#9252](https://github.com/assistant-ui/assistant-ui/pull/9252) [`1371e4f`](https://github.com/assistant-ui/assistant-ui/commit/1371e4f22f2bd018b6fb74c177595f63f7ae9f57) - Handle sparse MCP Apps message content without scanning array holes. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9539](https://github.com/assistant-ui/assistant-ui/pull/9539) [`40b797d`](https://github.com/assistant-ui/assistant-ui/commit/40b797d9c2155e67b16261340f3d2be6b7d10e9a) - fix: an action list in a spec stops at the first action that fails, so a `setState` that confirms a host action runs only when that action succeeded. The failure is still reported to `onError`. ([@okisdev](https://github.com/okisdev))

- [#9659](https://github.com/assistant-ui/assistant-ui/pull/9659) [`5fb68df`](https://github.com/assistant-ui/assistant-ui/commit/5fb68dfa355d97e33059a47cbc3e68e258814a58) - feat(generative-frame): mount earlier tool results under `/tools` in backend execution with the spec toolkit's `toolResults` option, once the server adds the exported `SPEC_TOOL_RESULTS_RULE` to its `render_spec` and spec guidance ([@okisdev](https://github.com/okisdev))

- [#9548](https://github.com/assistant-ui/assistant-ui/pull/9548) [`1109afa`](https://github.com/assistant-ui/assistant-ui/commit/1109afabb2f9465ea93f152fb344fbd9da3ac125) - fix: a `render_spec` call that patches an earlier spec with the same title now renders on that spec when it mounts before its title has streamed in. The base follows the title, and the stream starts over when the title brings a new one. ([@okisdev](https://github.com/okisdev))

- [#9638](https://github.com/assistant-ui/assistant-ui/pull/9638) [`dfa78f1`](https://github.com/assistant-ui/assistant-ui/commit/dfa78f1f0c8bbc7e6ba6b44983273b06a37ccde4) - fix: replace two-way bound array items without inserting duplicates, preserving replacements across state reseeding and saved interactions in React, React Native, and Vue. ([@okisdev](https://github.com/okisdev))

- [#9507](https://github.com/assistant-ui/assistant-ui/pull/9507) [`f9e5643`](https://github.com/assistant-ui/assistant-ui/commit/f9e56437a067df208216d9dd57cf421c5f2a5f21) - feat: the spec guidance now teaches how to compose an answer (the takeaway first, a `Card` for each module, key figures side by side, and a `Map`, `Timeline`, `Steps`, `Table`, or `Image` where the content calls for one), naming only the components a catalog has and only uses their slots and events allow, and no longer caps a spec at about 30 elements. `render_spec`'s description carries these rules and the app's `customRules`, and `createSpecTools` takes `customRules`, so the rules hold even when a model never loads the `spec` module. ([@okisdev](https://github.com/okisdev))

- [#9540](https://github.com/assistant-ui/assistant-ui/pull/9540) [`60cdf31`](https://github.com/assistant-ui/assistant-ui/commit/60cdf317a1da31983fc5bf69adbfa28eb63860a8) - feat: specs gain the built-in action `copyText` (`{ text }`), validated in every catalog, documented when `catalog.prompt({ hostApi: { clipboard: true } })` says the host handles it, and reserved in `defineCatalog`. The assistant-ui spec toolkits for the web and for Vue write it to the clipboard with `navigator.clipboard.writeText`, only from an event a component emits, never from `watch`, and a copy that does not happen fails, so an action after it in the list, such as a confirmation, does not run. The React Native build leaves it out of the guidance unless an app passes `handlers.copyText` and `specPrompt.hostApi.clipboard`. ([@okisdev](https://github.com/okisdev))

- [#9611](https://github.com/assistant-ui/assistant-ui/pull/9611) [`d768285`](https://github.com/assistant-ui/assistant-ui/commit/d768285690d79c0235ba78871376b520e6601ffc) - fix: an element whose component threw renders again once the element changes, in the React and Vue spec renderers, so a value it rejected while the spec was still streaming, such as an `Image` `src` bound to a state path cut short at `/tools`, no longer leaves its placeholder after the path completes. ([@okisdev](https://github.com/okisdev))

- [#9560](https://github.com/assistant-ui/assistant-ui/pull/9560) [`8a3c0d3`](https://github.com/assistant-ui/assistant-ui/commit/8a3c0d371fafe0ec442b8039ba2d3e607738d363) - fix: `validateSpec` accepts an empty `children` or slot list on a component without that slot, since it adds nothing, so a repair that empties the list fixes the error instead of repeating it. ([@okisdev](https://github.com/okisdev))

- [#9472](https://github.com/assistant-ui/assistant-ui/pull/9472) [`d62f1bc`](https://github.com/assistant-ui/assistant-ui/commit/d62f1bcb05a5f633e42003b39673bb27d9f4f3b7) - fix: preserve inline spec prose when a CRLF newline is split across stream chunks. ([@Kinfe123](https://github.com/Kinfe123))

- [#9471](https://github.com/assistant-ui/assistant-ui/pull/9471) [`f2ff864`](https://github.com/assistant-ui/assistant-ui/commit/f2ff864c8d0c27f5dc0a51529180b8d4aecc440d) - fix: report malformed spec document patches without discarding the last valid spec or crashing repair feedback. ([@Kinfe123](https://github.com/Kinfe123))

- [#9658](https://github.com/assistant-ui/assistant-ui/pull/9658) [`d247e90`](https://github.com/assistant-ui/assistant-ui/commit/d247e90914847bd7e50af3acc309c835c97d53f3) - fix(generative-frame): warn with `missing-tool-result` from `render_spec` when a spec shows a `/tools` path the stored tool results do not have, so a model that read the value from output the thread does not store writes it into the spec instead of showing a blank ([@okisdev](https://github.com/okisdev))

- [#9571](https://github.com/assistant-ui/assistant-ui/pull/9571) [`c67c117`](https://github.com/assistant-ui/assistant-ui/commit/c67c11792a896adc64c90b14f29e63e3274562f3) - fix: a `render_spec` call whose `spec` argument streams in with a `root` before its `elements` no longer crashes the renderer, in the assistant-ui spec toolkits for the web, React Native, and Vue, which now give such a spec an empty `elements` object until its elements arrive, and a later patches call with the same title builds on it. ([@okisdev](https://github.com/okisdev))

- [#9619](https://github.com/assistant-ui/assistant-ui/pull/9619) [`2ecb249`](https://github.com/assistant-ui/assistant-ui/commit/2ecb2494ed04fbd73b8af8bea7e42ce64c4313af) - fix: a prop the catalog declares as a string, number, or boolean no longer receives a resolved object or array, in the React and Vue spec renderers, so a state path cut short at `/tools` while the spec streams no longer crashes a Vue mount; the element waits as pending while the spec streams and shows the invalid-props placeholder afterward. ([@okisdev](https://github.com/okisdev))

- [#9648](https://github.com/assistant-ui/assistant-ui/pull/9648) [`4984e19`](https://github.com/assistant-ui/assistant-ui/commit/4984e19bb66341c3d06d12ff3e95552b5060ace6) - fix: clear removed model state while retaining user writes in spec renderers and toolkit calls. ([@okisdev](https://github.com/okisdev))

- [#9643](https://github.com/assistant-ui/assistant-ui/pull/9643) [`8dfb9d5`](https://github.com/assistant-ui/assistant-ui/commit/8dfb9d54221f340fbaf6774224a38c55f670d7e3) - fix: `defineCatalog` rejects a host action named `setState`, as it does the other built-in action names, instead of letting the built-in shadow it in validation and guidance while a handler replaced it at runtime. ([@okisdev](https://github.com/okisdev))

- [#9637](https://github.com/assistant-ui/assistant-ui/pull/9637) [`087a4af`](https://github.com/assistant-ui/assistant-ui/commit/087a4af22e6a47b693f741c846afe5ec29b511a9) - fix: preserve root JSON Pointers in two-way state bindings across React, Vue, and React Native. ([@okisdev](https://github.com/okisdev))

- [#9469](https://github.com/assistant-ui/assistant-ui/pull/9469) [`00a590f`](https://github.com/assistant-ui/assistant-ui/commit/00a590fb2cea45128f44cb13b5c7b9286b09cf91) - fix: preserve spec child state and focus when siblings are inserted, removed, or reordered. ([@Kinfe123](https://github.com/Kinfe123))

- [#9641](https://github.com/assistant-ui/assistant-ui/pull/9641) [`d7ba4e6`](https://github.com/assistant-ui/assistant-ui/commit/d7ba4e673622c3afbf064dc9c33583af81258548) - fix: `useSpecStream`'s `reset` now restarts a followed `source` from the current `initial` in React and Vue, so a `render_spec` call whose title completes after its patches renders them onto the earlier spec with that title at once. ([@okisdev](https://github.com/okisdev))

- [#9629](https://github.com/assistant-ui/assistant-ui/pull/9629) [`b30bd7d`](https://github.com/assistant-ui/assistant-ui/commit/b30bd7d904e02720ba9653a0262b257fa8506336) - feat: while a spec streams, elements that have not arrived take no space and one pending placeholder, three dots that pulse in turn, follows the spec instead of a gray bar for every missing element, and the `render_spec` container carries `data-gf-streaming` so styles can ease elements in as they arrive. ([@okisdev](https://github.com/okisdev))

- [#9633](https://github.com/assistant-ui/assistant-ui/pull/9633) [`6e03eee`](https://github.com/assistant-ui/assistant-ui/commit/6e03eee28097258712f3b58d71dec4e96858ceeb) - fix: while a spec streams, an element whose props are invalid keeps its last valid render, or takes no space before it has one, and an unknown type or a component that throws takes no space; each placeholder shows only if the problem remains once streaming ends, so a value cut short by the stream no longer flashes an error box. ([@okisdev](https://github.com/okisdev))

- [#9558](https://github.com/assistant-ui/assistant-ui/pull/9558) [`c0e47c5`](https://github.com/assistant-ui/assistant-ui/commit/c0e47c53a25f1307a398e1afb4b1ab80556e0ab9) - fix: within one message, a `render_spec` call that a later call with the same title patches renders nothing and stops sharing its choices with the model, and model context subscribers hear when it stops, so a spec the model repairs shows once instead of once per call, in the assistant-ui spec toolkits for the web, React Native, and Vue. A later call counts once its whole top-level title has arrived, regardless of JSON escaping, so a title still streaming or a nested `title` prop never hides an earlier spec by matching it for a moment. ([@okisdev](https://github.com/okisdev))

- [#9545](https://github.com/assistant-ui/assistant-ui/pull/9545) [`5402b93`](https://github.com/assistant-ui/assistant-ui/commit/5402b93a1e991d0a3e44e253d7bd67880931c835) - feat: `createSpecToolkit` from the new `generative-frame/spec/assistant-ui/vue` entry renders `render_spec` calls in an `@assistant-ui/vue` thread with Vue components, deriving the same thread state as the React toolkit: earlier calls with the same title, earlier tool results under `/tools` in frontend execution, saved state, and what a UI shares with the model. `@assistant-ui/vue` and `@assistant-ui/core` are optional peers of that entry. ([@okisdev](https://github.com/okisdev))

- [#9564](https://github.com/assistant-ui/assistant-ui/pull/9564) [`60c7dc0`](https://github.com/assistant-ui/assistant-ui/commit/60c7dc0ac73d95e3855c4e6205e58ba1db49be15) - feat: `validateSpec` reports `unfilled-placeholder` for a plain string that holds a `${/path}`, `${$item…}`, or `${$index}` placeholder, or that is only an expression key such as `"$calc"`, since both render as written, and the spec guidance says that only `$template` and `$calc` fill placeholders and that an expression can sit at any depth inside a prop, so a model that writes `"${/guests} × 450 g"` or a `"$calc"` table cell fixes it in the repair round. ([@okisdev](https://github.com/okisdev))

- [#9646](https://github.com/assistant-ui/assistant-ui/pull/9646) [`d068bea`](https://github.com/assistant-ui/assistant-ui/commit/d068bea422365fe93d4a2fbb4ba2295eab75fbff) - fix: `validateSpec` reports a `state` that is not an object with the new `invalid-state` issue code, so `render_spec` asks the model to fix a complete spec whose state is a string, an array, or null. ([@okisdev](https://github.com/okisdev))

- [#9636](https://github.com/assistant-ui/assistant-ui/pull/9636) [`1e1da15`](https://github.com/assistant-ui/assistant-ui/commit/1e1da15c4376b24dede07755d24958b58a965a3b) - fix: hide spec elements while their visibility condition has an unrecognized object shape, including nested negation, logical groups, and conditional branches. ([@okisdev](https://github.com/okisdev))

- [#9635](https://github.com/assistant-ui/assistant-ui/pull/9635) [`7b341a2`](https://github.com/assistant-ui/assistant-ui/commit/7b341a2aaa7e0e66b23a18f2249017af65075f0f) - fix: track replacement, added, and removed spec watches without missing their next state change or changing React effect dependency counts. ([@okisdev](https://github.com/okisdev))

- [#9660](https://github.com/assistant-ui/assistant-ui/pull/9660) [`b05c885`](https://github.com/assistant-ui/assistant-ui/commit/b05c8858495566319bbf7521652f41f73bb2a5ad) - feat(generative-frame): let a widget ask the host to copy text with `genframe.copyText(text)` or `navigator.clipboard.writeText(text)`, which reaches the new `onCopyText` handler; without one, copying fails in the widget ([@okisdev](https://github.com/okisdev))

- [#9566](https://github.com/assistant-ui/assistant-ui/pull/9566) [`7358d7f`](https://github.com/assistant-ui/assistant-ui/commit/7358d7f2a072410b6dc990b0f0df31d6ecc0207d) - fix: `read_me`'s description and the widget instructions ask for it before the first `show_widget` call instead of the first widget, `render_spec`'s description points at the spec guidance in the system prompt and at the `spec` module of `read_me` only when the system prompt has none, the widget guidance's module index asks only for modules the instructions do not already include, with `preload` the instructions name the preloaded modules and tell the model not to load them again, and with `render_spec` they say that a spec answer needs none of the built-in widget modules, so a model with the spec guidance preloaded skips the redundant `read_me` round trip before `render_spec`. ([@okisdev](https://github.com/okisdev))

- [#9657](https://github.com/assistant-ui/assistant-ui/pull/9657) [`5bccbf4`](https://github.com/assistant-ui/assistant-ui/commit/5bccbf4b6e173548a9eec630bc9b41cea5cdd7ce) - fix(generative-frame): remove a replacement frame that a newer `replace()` supersedes or the widget disposes while it renders, so it cannot keep reaching host handlers ([@okisdev](https://github.com/okisdev))

- [#9618](https://github.com/assistant-ui/assistant-ui/pull/9618) [`4522748`](https://github.com/assistant-ui/assistant-ui/commit/45227481692aaca8c93a537cf635e5fc018bba97) - fix: within one message, a widget that a later `show_widget` with the same title replaces, or that a later complete `edit_widget` changes, no longer stays on screen next to its replacement, while an edit that is still streaming or fails leaves the widget in place; earlier messages keep their own widgets, and a superseded call's pending render report resolves at once. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`1485b02`](https://github.com/assistant-ui/assistant-ui/commit/1485b02d7e1ceb19d97ee17d09dcdf3299c574ed)]:
  - @assistant-ui/vue@0.0.4

## 0.0.5

### Patch Changes

- [#9427](https://github.com/assistant-ui/assistant-ui/pull/9427) [`5113baa`](https://github.com/assistant-ui/assistant-ui/commit/5113baa64eb50e2b7be167323161bb173a19c610) - feat: with `render_spec` among the tools, `buildWidgetInstructions` and `useWidgetInstructions` tell the model when to answer in markdown, with a spec, or with a widget ([@okisdev](https://github.com/okisdev))

- [#9524](https://github.com/assistant-ui/assistant-ui/pull/9524) [`c5c4fdd`](https://github.com/assistant-ui/assistant-ui/commit/c5c4fddfb57aafc7ad3043d11fe1bb3cd773656b) - feat: a rendered UI can tell the model what the user chose. Specs gain the built-in actions `sendMessage` and `updateModelContext` (validated in every catalog, documented when `catalog.prompt({ hostApi })` says the host handles them, and reserved in `defineCatalog`), widget guidance documents `genframe.updateModelContext` behind `hostApi.modelContext`, and the assistant-ui toolkits handle both: what a UI shares goes into the system prompt of later requests, marked as data and capped at 4,000 characters, and is saved with the call's state so it survives a reload. `sendMessage` runs only from a user's event, never from `watch`, which action handlers can now tell apart through `kind` on their second argument. ([@okisdev](https://github.com/okisdev))

- [#9501](https://github.com/assistant-ui/assistant-ui/pull/9501) [`d30dae6`](https://github.com/assistant-ui/assistant-ui/commit/d30dae602477a50ace87710e27b06c3faf2a6e59) - feat: add `$calc` formulas to spec expressions, so a spec can compute totals, quantities that follow an input, and formatted values from its state. Formulas are parsed by a bounded interpreter (no `eval`), give `null` instead of throwing, and `validateSpec` reports one that does not parse as `invalid-formula`. The spec guidance and the format rules now describe them, and a pointer into an array reads only the array's own items. ([@okisdev](https://github.com/okisdev))

- [#9455](https://github.com/assistant-ui/assistant-ui/pull/9455) [`986d7cf`](https://github.com/assistant-ui/assistant-ui/commit/986d7cffa2e9cde3c262e5798de62e4b6618479c) - Require explicit `fontStyleOrigins` and `fontOrigins` options for external font providers such as Google Fonts. An empty CDN allowlist now blocks external stylesheets and font files unless their resource origins are configured. ([@Yonom](https://github.com/Yonom))

- [#9318](https://github.com/assistant-ui/assistant-ui/pull/9318) [`1de1657`](https://github.com/assistant-ui/assistant-ui/commit/1de16572935587752628401d7928ba7bf9932010) - feat: keep a widget's `genframe.setState` value across reloads in the assistant-ui toolkit, and seed a frame's state with `initialState` ([@okisdev](https://github.com/okisdev))

## 0.0.4

### Patch Changes

- [#9253](https://github.com/assistant-ui/assistant-ui/pull/9253) [`1a76908`](https://github.com/assistant-ui/assistant-ui/commit/1a76908402c56b9783f2a6b3eeff8081b94f3d78) - fix(generative-frame): pass an MCP Apps widget's `ui/initialize` params to a new `onInitialized` handler, including the display modes it declares ([@rupic-app](https://github.com/apps/rupic-app))

- [#9268](https://github.com/assistant-ui/assistant-ui/pull/9268) [`afb9ad2`](https://github.com/assistant-ui/assistant-ui/commit/afb9ad2d42e4178a51eadf1ef15ad9f25be9df57) - feat: add `unsafeShimDomain` to load the shim from a self-hosted domain, and `opaqueOrigin` in generative-frame to render widgets in a `null`-origin sandbox without a shim ([@Yonom](https://github.com/Yonom))

- [#9310](https://github.com/assistant-ui/assistant-ui/pull/9310) [`2b1e1f5`](https://github.com/assistant-ui/assistant-ui/commit/2b1e1f5f95cb4cca9a2d8001e1e3b1ac68e46a0f) - feat: render spec mode on React Native, where `generative-frame/spec/react` and `generative-frame/spec/assistant-ui` resolve to React Native builds through the `react-native` condition, with `react-native` and `@assistant-ui/react-native` as optional peers ([@okisdev](https://github.com/okisdev))

- [#9286](https://github.com/assistant-ui/assistant-ui/pull/9286) [`409b896`](https://github.com/assistant-ui/assistant-ui/commit/409b896bcc11d5b0420cd3bc83b5463046a43558) - fix: validate a patch-only `render_spec` call after a reload against the spec rendered from the thread ([@okisdev](https://github.com/okisdev))

- [#9296](https://github.com/assistant-ui/assistant-ui/pull/9296) [`984674e`](https://github.com/assistant-ui/assistant-ui/commit/984674e2e0ab454c166712900e2d225cc8bc1803) - feat: keep what the user changes in a rendered spec across reloads in the assistant-ui toolkit, on the web and on React Native, and let a spec state store list and restore its writes ([@okisdev](https://github.com/okisdev))

- [#9287](https://github.com/assistant-ui/assistant-ui/pull/9287) [`1881261`](https://github.com/assistant-ui/assistant-ui/commit/1881261fd5d6605cbd1256af4f7c3547d9075d48) - feat: let assistant-ui specs read earlier tool results from state expressions ([@okisdev](https://github.com/okisdev))

- [#9288](https://github.com/assistant-ui/assistant-ui/pull/9288) [`a151d03`](https://github.com/assistant-ui/assistant-ui/commit/a151d031ca07b9441dcccbc9ad2b3f05970a648b) - feat: add `generative-frame/spec/vue`, a Vue renderer for spec mode, with `vue` as an optional peer ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`afb9ad2`](https://github.com/assistant-ui/assistant-ui/commit/afb9ad2d42e4178a51eadf1ef15ad9f25be9df57)]:
  - safe-content-frame@0.0.34

## 0.0.3

### Patch Changes

- [#9223](https://github.com/assistant-ui/assistant-ui/pull/9223) [`52e6257`](https://github.com/assistant-ui/assistant-ui/commit/52e625796b7f1cfe20f23a854c471d761c4d95e6) - fix(generative-frame): accept Standard Schema optional result members with undefined ([@rupic-app](https://github.com/apps/rupic-app))

## 0.0.2

### Patch Changes

- [#9103](https://github.com/assistant-ui/assistant-ui/pull/9103) [`6dd864b`](https://github.com/assistant-ui/assistant-ui/commit/6dd864b23bcc9290abcc68eb6b097ab99495d136) - feat: stream model-generated HTML and SVG widgets into Safe Content Frames with an MCP Apps-compatible host bridge, theme tokens, diagnostics, in-frame screenshots, per-id persistent storage, provider-agnostic widget tools, prompt guidance, and a repair loop; React bindings and an assistant-ui toolkit; and a declarative spec mode in separate entry points (`generative-frame/spec`, `/spec/react`, `/spec/tools`, `/spec/assistant-ui`) that never bundles the frame ([@Yonom](https://github.com/Yonom))
