# @assistant-ui/react-streamdown

## 0.3.28

### Patch Changes

- [#11655](https://github.com/assistant-ui/assistant-ui/pull/11655) [`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31) - support both the 0.15 and 0.16 lines of `@assistant-ui/react`, keeping the existing minimum version for each integration. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31)]:
  - @assistant-ui/react-markdown@0.14.31

## 0.3.27

### Patch Changes

- [#11633](https://github.com/assistant-ui/assistant-ui/pull/11633) [`921094b`](https://github.com/assistant-ui/assistant-ui/commit/921094b3e9f4c5f6af07db2f65230b0b2b22b7e2) - share the internal Markdown line scanner across the math preprocessor and streaming renderer. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`2292834`](https://github.com/assistant-ui/assistant-ui/commit/2292834df39db7e24debc707fbfecac61ba047e1), [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c), [`921094b`](https://github.com/assistant-ui/assistant-ui/commit/921094b3e9f4c5f6af07db2f65230b0b2b22b7e2)]:
  - @assistant-ui/react-markdown@0.14.30

## 0.3.26

### Patch Changes

- [#11430](https://github.com/assistant-ui/assistant-ui/pull/11430) [`ce11019`](https://github.com/assistant-ui/assistant-ui/commit/ce110196519b668949b5d829839278cfdbb52d4e) - `rehype-harden` and `rehype-sanitize` passed in `rehypePlugins` run as separate steps after the built-in ones. Their options used to be merged into the built-in steps, which left the allow-all default in place for an empty or omitted allow-list and applied one instance's sanitize schema to all the others. A step added this way can only restrict what the built-in steps let through; `allowedTags` is the way to allow more tags. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`ce11019`](https://github.com/assistant-ui/assistant-ui/commit/ce110196519b668949b5d829839278cfdbb52d4e), [`ce11019`](https://github.com/assistant-ui/assistant-ui/commit/ce110196519b668949b5d829839278cfdbb52d4e), [`ce11019`](https://github.com/assistant-ui/assistant-ui/commit/ce110196519b668949b5d829839278cfdbb52d4e)]:
  - @assistant-ui/react-markdown@0.14.29

## 0.3.25

### Patch Changes

- [#11349](https://github.com/assistant-ui/assistant-ui/pull/11349) [`4ba4eed`](https://github.com/assistant-ui/assistant-ui/commit/4ba4eedbe460a4d49a3c9476942e0f6163e5b009) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#11324](https://github.com/assistant-ui/assistant-ui/pull/11324) [`94dcc20`](https://github.com/assistant-ui/assistant-ui/commit/94dcc2030409dd270300b0f078b88cf72f4b0dd1) - Require rehype-harden 1.1.12, whose hardening drops `name` on image, link and form tags and blocks in-page links with control characters; ids stay prefixed and in-page links keep working. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`e0962a0`](https://github.com/assistant-ui/assistant-ui/commit/e0962a04f909781b8327dd6313acb72dd9fdf92b), [`5a103d8`](https://github.com/assistant-ui/assistant-ui/commit/5a103d80eb09a8c84c8fc9895d1c78aad1b8faf5)]:
  - @assistant-ui/react-markdown@0.14.28

## 0.3.24

### Patch Changes

- [#11053](https://github.com/assistant-ui/assistant-ui/pull/11053) [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#11068](https://github.com/assistant-ui/assistant-ui/pull/11068) [`156b552`](https://github.com/assistant-ui/assistant-ui/commit/156b552d37a9802c939f1f480661fc16466404b8) - fix: with link safety on (the default), footnote references and other `#` links move to their target in the message instead of opening the external-link dialog and a new tab. Other links keep the dialog. ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`8d723de`](https://github.com/assistant-ui/assistant-ui/commit/8d723defa469d079d663c59bff58bb5d703b8f82)]:
  - @assistant-ui/react-markdown@0.14.27

## 0.3.23

### Patch Changes

- [#10596](https://github.com/assistant-ui/assistant-ui/pull/10596) [`f154104`](https://github.com/assistant-ui/assistant-ui/commit/f15410492c531412555984830028ccc745f10949) - fix: prefix `id` and `name` attributes from markdown with `user-content-`, and keep the sanitize step when custom `rehypePlugins` are passed without `security` ([@Yonom](https://github.com/Yonom))

## 0.3.22

### Patch Changes

- [#10414](https://github.com/assistant-ui/assistant-ui/pull/10414) [`f201150`](https://github.com/assistant-ui/assistant-ui/commit/f2011505050cd13ecfa7341782c9536de67983e6) - accept `@streamdown/code` 2 as the optional code-highlighting peer, alongside 1 ([@Yonom](https://github.com/Yonom))

## 0.3.21

### Patch Changes

- [#10069](https://github.com/assistant-ui/assistant-ui/pull/10069) [`9821ecb`](https://github.com/assistant-ui/assistant-ui/commit/9821ecbb31fb279ab9f89eb1c1e684935c2f5adc) - Document defaultOrigin in restricted security examples ([@rupic-app](https://github.com/apps/rupic-app))

- [#10075](https://github.com/assistant-ui/assistant-ui/pull/10075) [`86d482d`](https://github.com/assistant-ui/assistant-ui/commit/86d482d5927b566798db7bb16d5f17b82c5916ef) - docs: set `defaultOrigin` in the security examples, which rehype-harden requires once a prefix list is specific. ([@okisdev](https://github.com/okisdev))

- [#10128](https://github.com/assistant-ui/assistant-ui/pull/10128) [`8e4a469`](https://github.com/assistant-ui/assistant-ui/commit/8e4a46935e30207121b192885fcdaef31c437b41) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.20

### Patch Changes

- [#8875](https://github.com/assistant-ui/assistant-ui/pull/8875) [`3aff80b`](https://github.com/assistant-ui/assistant-ui/commit/3aff80bcd2b0579ba4bc0deee0e8998c96b0c216) - serve the preprocess helpers from one source: `@assistant-ui/react-markdown/preprocess` is a new subpath, and `@assistant-ui/react-streamdown` re-exports the same functions instead of carrying a copy ([@okisdev](https://github.com/okisdev))

- [#8973](https://github.com/assistant-ui/assistant-ui/pull/8973) [`8e4852c`](https://github.com/assistant-ui/assistant-ui/commit/8e4852c5d78679c536d7e299e64c61b35e692b05) - chore: maintenance update with no changes to runtime behavior. ([@Kinfe123](https://github.com/Kinfe123))

- [#7074](https://github.com/assistant-ui/assistant-ui/pull/7074) [`df4d532`](https://github.com/assistant-ui/assistant-ui/commit/df4d532a40e3a152e6c636922464c8a719fd43c2) - fix: type every `PluginConfig` slot with its streamdown plugin interface instead of `unknown` ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#8897](https://github.com/assistant-ui/assistant-ui/pull/8897) [`dff60b2`](https://github.com/assistant-ui/assistant-ui/commit/dff60b2ab3f20fc55e2988c616243fb20cff22ea) - render `StreamdownTextPrimitive` through a single memoized body component ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`9ea0271`](https://github.com/assistant-ui/assistant-ui/commit/9ea02712b3e16a06dcf44e060fc0212fbd113b6a), [`c306b56`](https://github.com/assistant-ui/assistant-ui/commit/c306b56a1f2957d201ea9d3e6ce14287849963b3), [`3aff80b`](https://github.com/assistant-ui/assistant-ui/commit/3aff80bcd2b0579ba4bc0deee0e8998c96b0c216), [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5), [`ce74db7`](https://github.com/assistant-ui/assistant-ui/commit/ce74db795727b1d68c7cc3b0ccdec40a22f15bd2), [`c46e1a2`](https://github.com/assistant-ui/assistant-ui/commit/c46e1a2a321f5839403d9045dffc1867d5c7cb81)]:
  - @assistant-ui/react-markdown@0.14.20

## 0.3.19

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#8725](https://github.com/assistant-ui/assistant-ui/pull/8725) [`4f0f4f5`](https://github.com/assistant-ui/assistant-ui/commit/4f0f4f573c3cd0599bb7df57da691e811e92001b) - require streamdown 2.7 and remend 1.4, and keep the tail-bounded remend repair in step with remend 1.4's code spans, so a comparison after an escaped backtick still gets escaped ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9)]:
  - @assistant-ui/react-markdown@0.14.19

## 0.3.18

### Patch Changes

- [#8562](https://github.com/assistant-ui/assistant-ui/pull/8562) [`b48b05d`](https://github.com/assistant-ui/assistant-ui/commit/b48b05d05b9714e71453435712552eac40ed76f3) - preserve currency and math delimiters inside html blocks during preprocessing. ([@okisdev](https://github.com/okisdev))

- [#8564](https://github.com/assistant-ui/assistant-ui/pull/8564) [`92f42ee`](https://github.com/assistant-ui/assistant-ui/commit/92f42eeae1bea5edb440be32ec02933a1091e75e) - preserve raw html bodies inside list and blockquote containers during streaming repair. ([@okisdev](https://github.com/okisdev))

- [#8563](https://github.com/assistant-ui/assistant-ui/pull/8563) [`31970dc`](https://github.com/assistant-ui/assistant-ui/commit/31970dcafcb86ad27dc87731dd3708c00f9a8c55) - keep comparison escapes within each line without splitting settled prose or slowing down on blank lines. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`b48b05d`](https://github.com/assistant-ui/assistant-ui/commit/b48b05d05b9714e71453435712552eac40ed76f3)]:
  - @assistant-ui/react-markdown@0.14.18

## 0.3.17

### Patch Changes

- [#7746](https://github.com/assistant-ui/assistant-ui/pull/7746) [`05a1f0d`](https://github.com/assistant-ui/assistant-ui/commit/05a1f0d264d12bac243fc795a99a1bc7cd1326ba) - fix: fail the build when emitted output imports an undeclared package ([@okisdev](https://github.com/okisdev))
  
  `aui-build` kept package imports external without checking them against the manifest, so emitted JavaScript or declarations could import a package a consumer cannot resolve. A build now allows only the package's own name, its declared dependencies, peers and optional dependencies (with a `@types/*` package standing in for the module it types), its `imports` map and node builtins. tsdown's `deps.onlyImport` covers import statements; a pass over the finished declarations covers the two shapes it does not visit, an inline `import("pkg").Type` and a `/// <reference types="pkg" />` directive.
  
  Test helpers, `testUtils` modules and benches under `src` are no longer build entries. They were unreachable through every exports map and carried `vitest` and `ink-testing-library` imports into published output.
  
  `@assistant-ui/react-streamdown` declares `remark-rehype`, whose `Options` type it re-exports as `RemarkRehypeOptions`.

- [#8012](https://github.com/assistant-ui/assistant-ui/pull/8012) [`e721183`](https://github.com/assistant-ui/assistant-ui/commit/e7211831c11987428bc8db6c97caf6750fc8232d) - fix: stop applying streaming tail repair after a message finishes. ([@Kinfe123](https://github.com/Kinfe123))

- [#7973](https://github.com/assistant-ui/assistant-ui/pull/7973) [`6d4e873`](https://github.com/assistant-ui/assistant-ui/commit/6d4e8732cc6b65d1f297120580c081371d97c56e) - fix(react-streamdown): stop an unmatched mid-line `$$` from pairing with later display math ([@rupic-app](https://github.com/apps/rupic-app))

- [#8039](https://github.com/assistant-ui/assistant-ui/pull/8039) [`41ec387`](https://github.com/assistant-ui/assistant-ui/commit/41ec38783a0a1ed60bf60faae7bf466ac37475e0) - fix(markdown): end quoted code fences and `$$` blocks where their own blockquote ends, so a deeper `>` line no longer closes one early and a blank or shallower line no longer leaves one open ([@rupic-app](https://github.com/apps/rupic-app))

- [#7663](https://github.com/assistant-ui/assistant-ui/pull/7663) [`1ba52b8`](https://github.com/assistant-ui/assistant-ui/commit/1ba52b8aa601f2685fbece233db6fe148234a65b) - fix: stop nested raw pre markup from causing quadratic rerender comparisons ([@rupic-app](https://github.com/apps/rupic-app))

- [#7982](https://github.com/assistant-ui/assistant-ui/pull/7982) [`c8f6943`](https://github.com/assistant-ui/assistant-ui/commit/c8f6943c5583b8fd08912e5fba5f526882d1bfee) - fix(react-streamdown): end streaming `$$` math where remark-math ends it, so a `$$` inside a display block no longer leaks escapes into the math or appends a stray closer ([@rupic-app](https://github.com/apps/rupic-app))

- [#7846](https://github.com/assistant-ui/assistant-ui/pull/7846) [`b758f0c`](https://github.com/assistant-ui/assistant-ui/commit/b758f0c364958403be06b496a53492847d487d8f) - fix: let a new `SyntaxHighlighter`, `CodeHeader` or `componentsByLanguage` entry reach settled code blocks ([@okisdev](https://github.com/okisdev))
  
  a code block that streamdown had already rendered kept the previous highlighter or header when `components.SyntaxHighlighter`, `components.CodeHeader` or an entry of `componentsByLanguage` changed without new text, because streamdown's root memo ignores `components` and never re-renders the block. the code adapter now reads its components from a context that the primitive provides above streamdown, so the change reaches every mounted code block in place; the block, its siblings and the rest of the message keep their DOM and state, and a streamed token still re-renders nothing that has settled.

- [#7770](https://github.com/assistant-ui/assistant-ui/pull/7770) [`4afc116`](https://github.com/assistant-ui/assistant-ui/commit/4afc1165f3c4531555fb0a9574ae5dd8797ade3a) - fix: keep the streaming escapes out of every fence and `$$` block, including one that opens right after a paragraph line or nests in a list item, and settle the paragraph a block interrupts, so `~` inside code and math is no longer escaped and a dangling `**` before a fence no longer lands its closer after the closing marker ([@okisdev](https://github.com/okisdev))

- [#8047](https://github.com/assistant-ui/assistant-ui/pull/8047) [`bc07dc7`](https://github.com/assistant-ui/assistant-ui/commit/bc07dc733bedfd6d8e9abac4e0947bd1aa265f98) - fix(react-streamdown): stop the streaming repair from escaping text inside raw HTML blocks ([@rupic-app](https://github.com/apps/rupic-app))

- [#7969](https://github.com/assistant-ui/assistant-ui/pull/7969) [`768549f`](https://github.com/assistant-ui/assistant-ui/commit/768549fda2dc5e7f7192b95ba7345a3eddb05aa7) - fix: recognize a fence or `$$` block that opens on a list marker line (`- ~~~`, ``1. ```bash``, `- $$`), so `~` inside it is no longer escaped and its closing marker no longer opens a fence that leaves the rest of the message without streaming repair or escapes ([@okisdev](https://github.com/okisdev))

- [#7886](https://github.com/assistant-ui/assistant-ui/pull/7886) [`5f21b37`](https://github.com/assistant-ui/assistant-ui/commit/5f21b37bee60458cf721b68369b251636cd939e3) - fix(react-streamdown): stop `preprocess` from restarting smooth streaming when a rewrite changes already-revealed text ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`41ec387`](https://github.com/assistant-ui/assistant-ui/commit/41ec38783a0a1ed60bf60faae7bf466ac37475e0)]:
  - @assistant-ui/react-markdown@0.14.17

## 0.3.16

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7651](https://github.com/assistant-ui/assistant-ui/pull/7651) [`f36e945`](https://github.com/assistant-ui/assistant-ui/commit/f36e94500e361814c76bc860ea17f7303d939f40) - fix: keep settled code blocks from re-rendering when streamdown re-renders their block ([@okisdev](https://github.com/okisdev))
  
  a custom `SyntaxHighlighter` ran again for every settled code block on each streamed token when any `components` entry was an inline function, and for every code block once an `animated` message completed; components reading `useStreamdownPreProps` re-rendered the same way. `PreOverride` now keeps its context value while the parsed pre props are equal by value, the code adapter compares the hast `node` by value, and an inline `componentsByLanguage` map keeps its identity while its entries are unchanged. a code block whose fence metadata changes while its code stays the same now hands the new `node` to `CodeHeader` and `SyntaxHighlighter` instead of the previous one.
- Updated dependencies [[`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc), [`5f6b4a8`](https://github.com/assistant-ui/assistant-ui/commit/5f6b4a8a62a9ed693ac83f58ce364809c8dfba92)]:
  - @assistant-ui/react-markdown@0.14.16

## 0.3.15

### Patch Changes

- [#7053](https://github.com/assistant-ui/assistant-ui/pull/7053) [`57d8db5`](https://github.com/assistant-ui/assistant-ui/commit/57d8db58e2e40732fc1efd67443e674a5507f5b9) - fix: keep remend escapes out of settled `~~~` fences and `$$` math blocks ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.3.14

### Patch Changes

- [#6987](https://github.com/assistant-ui/assistant-ui/pull/6987) [`b8c5e68`](https://github.com/assistant-ui/assistant-ui/commit/b8c5e68298a81ff6c9c99b504bc57479c5dd4f05) - fix: compare arrays with indexed loops so sparse-array holes cannot read as equal; a sparse suggestions list now compacts to a dense one before it reaches the per-suggestion lookup ([@Kinfe123](https://github.com/Kinfe123))

- [#6873](https://github.com/assistant-ui/assistant-ui/pull/6873) [`2590b3f`](https://github.com/assistant-ui/assistant-ui/commit/2590b3f7691656f8044c765b0c9eb286d27a755c) - fix: read tilde fences in the currency walker, and end an unclosed fence with its blockquote instead of the rest of the input ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6807](https://github.com/assistant-ui/assistant-ui/pull/6807) [`9d218b3`](https://github.com/assistant-ui/assistant-ui/commit/9d218b33513eb0b71f9854604bda72a833bc071e) - fix: keep a fenced display body inside the list item or blockquote it was written in ([@okisdev](https://github.com/okisdev))
  
  giving the `$$` markers their own lines put them at the root column, which ends the container the math was written inside: an equation in a list item rendered as a sibling of the list. the markers now carry the prefix of the line the match opened on and the body is aligned to it, and that line is read from the original text so a code span earlier on it cannot truncate it.

- [#6807](https://github.com/assistant-ui/assistant-ui/pull/6807) [`9d218b3`](https://github.com/assistant-ui/assistant-ui/commit/9d218b33513eb0b71f9854604bda72a833bc071e) - perf: parse once per token with `defer` on ([@okisdev](https://github.com/okisdev))
  
  the deferred path rendered the previous text at normal priority and the new text in the deferred pass, and react-markdown parses the whole accumulated text on every render, so a token cost two full parses. the renderer is memoized, which turns the urgent pass into a bail-out because that text was parsed on the previous commit. a caller's inline `remarkPlugins` array no longer defeats the memo.

- [#6941](https://github.com/assistant-ui/assistant-ui/pull/6941) [`05c7904`](https://github.com/assistant-ui/assistant-ui/commit/05c7904e733ed183a4a810c7cdbce01f15c14a7e) - perf: bound the streaming remend window scan to each line, so the boundary pass stays linear in the message instead of scanning the remaining text once per line ([@rupic-app](https://github.com/apps/rupic-app))

- [#6810](https://github.com/assistant-ui/assistant-ui/pull/6810) [`910bab3`](https://github.com/assistant-ui/assistant-ui/commit/910bab3c33f9052e69868626f239fa7e8f721498) - fix: read a backtick run as a fence only when it starts a line, so an info string no longer closes a fenced block ([@rupic-app](https://github.com/apps/rupic-app))

- [#7069](https://github.com/assistant-ui/assistant-ui/pull/7069) [`95cdda5`](https://github.com/assistant-ui/assistant-ui/commit/95cdda53e7ddfe63066a69da20bb4af89e150c82) - fix: update memoized children when their text or props change ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6885](https://github.com/assistant-ui/assistant-ui/pull/6885) [`f38aea4`](https://github.com/assistant-ui/assistant-ui/commit/f38aea4f7361254490d5b00e23eb4043c91fd8e2) - fix: preserve text escapes and custom handler changes in earlier paragraphs without completing or deleting their unfinished Markdown. ([@ephraimduncan](https://github.com/ephraimduncan))
  
  Incomplete Markdown repair stays in the final block. Earlier blocks receive numeric-range escapes, comparison-operator escapes, and custom handlers. Custom handlers receive the earlier text and final block as separate strings.
  
  `RemendConfig` gains `singleTilde` and `comparisonOperators`, so the two escapes that now reach settled text can be turned off without disabling incomplete-Markdown repair.

- [#6897](https://github.com/assistant-ui/assistant-ui/pull/6897) [`11678cb`](https://github.com/assistant-ui/assistant-ui/commit/11678cbfc809078ca0c3e86f76e185f57df320e1) - fix: preserve rehype plugin markup in code blocks and pass the complete code text to code headers in both Markdown renderers. ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7082](https://github.com/assistant-ui/assistant-ui/pull/7082) [`3a45a01`](https://github.com/assistant-ui/assistant-ui/commit/3a45a01c0d6141102638ecd4f32d1af4d01fb510) - fix: render user `pre` and `code` components through the code adapter without remounting the code block on every render, and keep the element of a raw `<pre>` that has no `code` child ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6919](https://github.com/assistant-ui/assistant-ui/pull/6919) [`caa643f`](https://github.com/assistant-ui/assistant-ui/commit/caa643f88ab34c860abc76bff863c638664f08f1) - fix: preserve currency and math inside indented tilde fences ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`b8c5e68`](https://github.com/assistant-ui/assistant-ui/commit/b8c5e68298a81ff6c9c99b504bc57479c5dd4f05), [`2590b3f`](https://github.com/assistant-ui/assistant-ui/commit/2590b3f7691656f8044c765b0c9eb286d27a755c), [`9d218b3`](https://github.com/assistant-ui/assistant-ui/commit/9d218b33513eb0b71f9854604bda72a833bc071e), [`9d218b3`](https://github.com/assistant-ui/assistant-ui/commit/9d218b33513eb0b71f9854604bda72a833bc071e), [`910bab3`](https://github.com/assistant-ui/assistant-ui/commit/910bab3c33f9052e69868626f239fa7e8f721498), [`11678cb`](https://github.com/assistant-ui/assistant-ui/commit/11678cbfc809078ca0c3e86f76e185f57df320e1), [`caa643f`](https://github.com/assistant-ui/assistant-ui/commit/caa643f88ab34c860abc76bff863c638664f08f1)]:
  - @assistant-ui/react-markdown@0.14.15

## 0.3.13

### Patch Changes

- [#6732](https://github.com/assistant-ui/assistant-ui/pull/6732) [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59) - fix: stop bracket-delimited math from swallowing the rest of the message ([@okisdev](https://github.com/okisdev))

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6732](https://github.com/assistant-ui/assistant-ui/pull/6732) [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59) - fix: keep code spans and fences inert when normalizing math delimiters ([@okisdev](https://github.com/okisdev))

- [#6732](https://github.com/assistant-ui/assistant-ui/pull/6732) [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59) - fix: stop charging every streamed token a second render pass when `defer` is off ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59), [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59), [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59)]:
  - @assistant-ui/react-markdown@0.14.14

## 0.3.12

### Patch Changes

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6449](https://github.com/assistant-ui/assistant-ui/pull/6449) [`e818d4a`](https://github.com/assistant-ui/assistant-ui/commit/e818d4a8e84d671172545cc03048a3c4f5c9cd64) - refactor: single-source the code-fence contract on a react-markdown subpath. the CodeHeader/SyntaxHighlighter prop types, the by-language override entry, and the language-class parser now live in @assistant-ui/react-markdown/code-fence; react-streamdown re-exports the types from there instead of keeping structurally compatible copies. @types/hast moves to dependencies in both packages so the published declarations reference hast by name instead of a broken store-relative path. ([@okisdev](https://github.com/okisdev))

- [#6330](https://github.com/assistant-ui/assistant-ui/pull/6330) [`3d4fa54`](https://github.com/assistant-ui/assistant-ui/commit/3d4fa549895190624009fe32254d6f459eb79f78) - fix: bump streamdown to 2.6 so fenced code updates when streamed content changes ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`6dcd69f`](https://github.com/assistant-ui/assistant-ui/commit/6dcd69f8f743b156e4733dcc2d4819c6f7891804), [`0fa835c`](https://github.com/assistant-ui/assistant-ui/commit/0fa835cf4abc38eddcb2e6fa998a8c14b3299f50), [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d), [`e818d4a`](https://github.com/assistant-ui/assistant-ui/commit/e818d4a8e84d671172545cc03048a3c4f5c9cd64)]:
  - @assistant-ui/react-markdown@0.14.13

## 0.3.11

### Patch Changes

- [#6160](https://github.com/assistant-ui/assistant-ui/pull/6160) [`235fa59`](https://github.com/assistant-ui/assistant-ui/commit/235fa598a99f33170bb1e69c99c96fdb2bd643fc) - fix: preserve currency inside one- and two-backtick code spans that contain longer backtick runs ([@okisdev](https://github.com/okisdev))

## 0.3.10

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.3.9

### Patch Changes

- [#5612](https://github.com/assistant-ui/assistant-ui/pull/5612) [`c3fed24`](https://github.com/assistant-ui/assistant-ui/commit/c3fed240af35e6dd9a6e2d8710e28c06731a10fe) - fix: merge user rehypePlugins after the security hardening pipeline instead of dropping it ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5615](https://github.com/assistant-ui/assistant-ui/pull/5615) [`b3561cb`](https://github.com/assistant-ui/assistant-ui/commit/b3561cb71bd11ce059b7fc2360ef5a87d6efbb9a) - fix: preserve Streamdown sanitization extensions with security ([@rupic-app](https://github.com/apps/rupic-app))

## 0.3.8

### Patch Changes

- Updated dependencies [[`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321), [`2f5d0d4`](https://github.com/assistant-ui/assistant-ui/commit/2f5d0d441caf6a152bf4eef13566a2f9a161541c)]:
  - @assistant-ui/react@0.15.0

## 0.3.7

### Patch Changes

- [#5160](https://github.com/assistant-ui/assistant-ui/pull/5160) [`1999b21`](https://github.com/assistant-ui/assistant-ui/commit/1999b218dfcab245f14549ca7d39f6756f51ee6b) - fix: keep inline math that opens with a digit out of currency escaping ([@SiKreuz](https://github.com/SiKreuz))

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.6

### Patch Changes

- [#4887](https://github.com/assistant-ui/assistant-ui/pull/4887) [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.3.5

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.3.4

### Patch Changes

- [#4408](https://github.com/assistant-ui/assistant-ui/pull/4408) [`b6016d1`](https://github.com/assistant-ui/assistant-ui/commit/b6016d1d3dd98ee9c3d3e7ee6ff1fa818a225abb) - feat: export math-delimiter preprocess helpers for the markdown text primitives ([@okisdev](https://github.com/okisdev))

  adds `normalizeMathDelimiters`, `rewriteLatexBracketDelimiters`, `rewriteCustomMathTags`, and `escapeCurrencyDollars` so you can pass them to the `preprocess` prop instead of copy-pasting a regex blob. they rewrite the `\(...\)` / `\[...\]` brackets and `[/math]` / `[/inline]` tags that models emit to the `$...$` / `$$...$$` form remark-math parses, and escape `$5`-style currency so single-dollar math doesn't eat it.

- [#4418](https://github.com/assistant-ui/assistant-ui/pull/4418) [`2a03d96`](https://github.com/assistant-ui/assistant-ui/commit/2a03d9680e63011c0091750036137dc713d50dd9) - perf: repair only the trailing block of streaming markdown instead of the whole message ([@okisdev](https://github.com/okisdev))

  `StreamdownTextPrimitive` let Streamdown run `remend` (incomplete-markdown repair) over the entire accumulated message on every streaming flush, which grows with the message. It now repairs only the last top-level block (the only place a dangling opener can be, since inline constructs cannot cross a blank line and blocks are split after repair), which is render-equivalent but bounds the heavier `remend` repair to the tail instead of running it over the whole message each flush. `tailBoundedRemend` and `findRemendWindowStart` are exported so you can apply the same windowing yourself. Custom `remend` options are honored, repair falls back to the full message when a custom `parseMarkdownIntoBlocksFn` is supplied, and `parseIncompleteMarkdown={false}` still disables repair entirely.

## 0.3.3

### Patch Changes

- [#4348](https://github.com/assistant-ui/assistant-ui/pull/4348) [`5ca6558`](https://github.com/assistant-ui/assistant-ui/commit/5ca655858351dc7ad852ef4bc8292aa74d90e174) - feat: opt-in `defer` prop on the markdown text primitives ([@okisdev](https://github.com/okisdev))

  `StreamdownTextPrimitive` and `MarkdownTextPrimitive` accept a `defer` flag that routes the streamed text through `useDeferredValue`, so re-parsing the growing message runs at a lower priority and typing/scrolling stay responsive while a long message streams in. intermediate streaming states may be skipped under load; the final text always renders. default off; the shadcn kit's markdown-text turns it on.

- [#4357](https://github.com/assistant-ui/assistant-ui/pull/4357) [`fb1a7d3`](https://github.com/assistant-ui/assistant-ui/commit/fb1a7d373cebf29803a83b275fb4795449aef4bd) - feat: `smooth` prop on `StreamdownTextPrimitive` ([@okisdev](https://github.com/okisdev))

  opt-in typewriter reveal via the now-public `useSmooth`, accepting `boolean | SmoothOptions`. the pipeline runs preprocess, then smooth, then the existing `defer` deferral, and `data-status`/`isAnimating` derive from the smooth status so the caret keeps blinking and the copy/download controls stay disabled until the reveal catches up. default off; streamdown's block memoization bounds the per-frame cost to linear string scans plus the tail block parse. the `@assistant-ui/react` peer floor moves to the release that ships `SmoothOptions`.

## 0.3.2

### Patch Changes

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.1

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`b02b701`](https://github.com/assistant-ui/assistant-ui/commit/b02b7012cff158b4e73b82503b9ea90638b7398d), [`0a0c306`](https://github.com/assistant-ui/assistant-ui/commit/0a0c306286598ea885b046a1dfb85016f720051c), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154), [`f2ec01c`](https://github.com/assistant-ui/assistant-ui/commit/f2ec01ce0f01317a8444b779d88f9b6a26d691c5)]:
  - @assistant-ui/react@0.14.8

## 0.3.0

### Patch Changes

- Updated dependencies [[`040d469`](https://github.com/assistant-ui/assistant-ui/commit/040d469acfcf782de6fc188c646dfd8732d27088)]:
  - @assistant-ui/react@0.14.0

## 0.2.0

### Patch Changes

- Updated dependencies [[`801b9a6`](https://github.com/assistant-ui/assistant-ui/commit/801b9a68d9c7c70ab15ca53842d0df6adacb7b86), [`7098bab`](https://github.com/assistant-ui/assistant-ui/commit/7098bab4c67fbd507c3fad746ef130daa01b3fd6), [`aa6e071`](https://github.com/assistant-ui/assistant-ui/commit/aa6e071fdd6ea832c5aff3f6cf817b2e3eb6ceb0), [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94), [`df7eb3e`](https://github.com/assistant-ui/assistant-ui/commit/df7eb3eee6beeac72d3220707cf4660adf932586), [`f4a693e`](https://github.com/assistant-ui/assistant-ui/commit/f4a693ec1898f6ed0b81be47512fe51fd93a2de8), [`d864d07`](https://github.com/assistant-ui/assistant-ui/commit/d864d0709d9db5f8e042e62cf1f40669f087ba68)]:
  - @assistant-ui/react@0.13.0

## 0.1.11

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#3851](https://github.com/assistant-ui/assistant-ui/pull/3851) [`e19c347`](https://github.com/assistant-ui/assistant-ui/commit/e19c34787097bcf9aedd77f416e28ebd85f948ba) - fix: pass memoized code component to streamdown instead of invoking it as a function, and render CodeHeader when no SyntaxHighlighter is configured for a block ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6), [`c56f98f`](https://github.com/assistant-ui/assistant-ui/commit/c56f98f5759e710281fc57b343b41af102914f1a), [`9aa5410`](https://github.com/assistant-ui/assistant-ui/commit/9aa54107fc76509830309bb5e2c74984408b97fe), [`a1f84ae`](https://github.com/assistant-ui/assistant-ui/commit/a1f84ae7b7782be19a25369905171de997f327ac), [`b4fde97`](https://github.com/assistant-ui/assistant-ui/commit/b4fde97355b51ed7a35401eeed0e5f5943a51150), [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063), [`17958c9`](https://github.com/assistant-ui/assistant-ui/commit/17958c9234ccc42394260125df54d897c06a47fd), [`477fa8a`](https://github.com/assistant-ui/assistant-ui/commit/477fa8a4c94d8922f5639dac8888fc55926f36cd)]:
  - @assistant-ui/react@0.12.26

## 0.1.10

### Patch Changes

- c988db8: chore: update dependencies
- Updated dependencies [c988db8]
  - @assistant-ui/react@0.12.25

## 0.1.9

### Patch Changes

- bdce66f: chore: update dependencies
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

## 0.1.8

### Patch Changes

- 52403c3: chore: update dependencies
- Updated dependencies [3227e71]
- Updated dependencies [52403c3]
  - @assistant-ui/react@0.12.21

## 0.1.7

### Patch Changes

- 736344c: chore: update dependencies
- 3bd38ed: fix(react-streamdown): preserve data-block in PreOverride for block code detection
- Updated dependencies [28a987a]
- Updated dependencies [736344c]
- Updated dependencies [ff3be2a]
- Updated dependencies [70b19f3]
- Updated dependencies [70b19f3]
- Updated dependencies [c71cb58]
  - @assistant-ui/react@0.12.20

## 0.1.6

### Patch Changes

- 349f3c7: chore: update deps
- Updated dependencies [1ed9867]
- Updated dependencies [427ffaa]
- Updated dependencies [349f3c7]
- Updated dependencies [02614aa]
- Updated dependencies [642bcda]
  - @assistant-ui/react@0.12.18

## 0.1.5

### Patch Changes

- 613c884: fix(react-streamdown): useMessagePartText provide status
- Updated dependencies [5ae74fe]
- Updated dependencies [8ed9d6f]
  - @assistant-ui/react@0.12.16

## 0.1.4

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

## 0.1.3

### Patch Changes

- 93910bd: Rename .tsx files to .ts where no JSX syntax is used
- Updated dependencies [5bbe8a9]
- Updated dependencies [5e304ea]
- Updated dependencies [546c053]
- Updated dependencies [a7039e3]
- Updated dependencies [16c10fd]
- Updated dependencies [98c3d54]
- Updated dependencies [b181803]
- Updated dependencies [7836760]
- Updated dependencies [9276547]
- Updated dependencies [b65428e]
- Updated dependencies [af5b085]
- Updated dependencies [61b54e9]
- Updated dependencies [a094c45]
- Updated dependencies [4d7f712]
- Updated dependencies [ecc29ec]
- Updated dependencies [6e97999]
- Updated dependencies [a247fc9]
- Updated dependencies [f414af9]
- Updated dependencies [b48912c]
- Updated dependencies [93910bd]
- Updated dependencies [58a8472]
  - @assistant-ui/react@0.12.11

## 0.1.2

### Patch Changes

- a088518: chore: update dependencies
- Updated dependencies [a088518]
- Updated dependencies [d8122cc]
  - @assistant-ui/react@0.12.9

## 0.1.1

### Patch Changes

- d45b893: chore: update dependencies
- Updated dependencies [d45b893]
- Updated dependencies [fe71bfc]
  - @assistant-ui/react@0.12.5

## 0.1.0

### Minor Changes

- 378a9fd: feat: add @assistant-ui/react-streamdown package

  New package providing Streamdown-based markdown rendering as an alternative to `@assistant-ui/react-markdown`.

  Features:
  - `StreamdownTextPrimitive` component for rendering markdown
  - Built-in support for Shiki syntax highlighting, KaTeX math, and Mermaid diagrams via plugins
  - Compatibility API for migrating from react-markdown (SyntaxHighlighter, CodeHeader, componentsByLanguage)
  - Optimized streaming with block-based rendering and remend

### Patch Changes

- Updated dependencies [07d1c65]
- Updated dependencies [b591d72]
- Updated dependencies [59a338a]
- Updated dependencies [acbaf07]
- Updated dependencies [c665612]
- Updated dependencies [0371d72]
- Updated dependencies [e8b3f34]
  - @assistant-ui/react@0.12.3
