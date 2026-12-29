# @assistant-ui/react-lexical

## 0.2.28

### Patch Changes

- [#11642](https://github.com/assistant-ui/assistant-ui/pull/11642) [`fb198e6`](https://github.com/assistant-ui/assistant-ui/commit/fb198e62a9a5a7a000012bf6b584cfa2aad13b2a) - parse registered trigger syntax before the default formatter while keeping other directives on the same line. ([@nawazish2](https://github.com/nawazish2))

## 0.2.27

### Patch Changes

- [#11655](https://github.com/assistant-ui/assistant-ui/pull/11655) [`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31) - support both the 0.15 and 0.16 lines of `@assistant-ui/react`, keeping the existing minimum version for each integration. ([@okisdev](https://github.com/okisdev))

## 0.2.26

### Patch Changes

- [#11381](https://github.com/assistant-ui/assistant-ui/pull/11381) [`80bc3a9`](https://github.com/assistant-ui/assistant-ui/commit/80bc3a9dd84804bb635b9ec9c2769b5bbfab0dfc) - `LexicalComposerInput` accepts an `extensions` prop (`readonly AnyLexicalExtensionArgument[]`) that registers extra Lexical extensions — custom nodes, themes, and extension plugins such as `AutoLinkExtension` — with the composer editor. Extensions are captured on mount only, so inline arrays never recreate the editor; remount with a React `key` to apply different extensions. Runtime cursor offsets now recurse into inline elements registered this way, so a caret inside a link or other inline element keeps its runtime offset across syncs. ([@jimmyallinai](https://github.com/jimmyallinai))

## 0.2.25

### Patch Changes

- [#10731](https://github.com/assistant-ui/assistant-ui/pull/10731) [`9ee2ddb`](https://github.com/assistant-ui/assistant-ui/commit/9ee2ddbe2058c7cda3840f4b649713c813a7be68) - `LexicalComposerInput` accepts `formatter={null}` to keep composer text as plain text, so directive-shaped text set through the runtime round-trips unchanged; registered trigger formatters still apply. ([@okisdev](https://github.com/okisdev))

## 0.2.24

### Patch Changes

- [#10553](https://github.com/assistant-ui/assistant-ui/pull/10553) [`d156e79`](https://github.com/assistant-ui/assistant-ui/commit/d156e7987ddf4aca65feb89df8d23f29d8b1bc63) - fix: omit `aria-expanded` from `unstable_useTriggerPopoverAriaProps` and `ComposerPrimitive.Input` so textbox inputs do not emit invalid ARIA attributes when a trigger popover is open ([@chuganzy](https://github.com/chuganzy))

- [#10649](https://github.com/assistant-ui/assistant-ui/pull/10649) [`8b606de`](https://github.com/assistant-ui/assistant-ui/commit/8b606de5b53572fb3da8be799f7324031b885524) - share composition, attachment key, and message id helpers across bindings without changing their behavior. ([@okisdev](https://github.com/okisdev))

## 0.2.23

### Patch Changes

- [#10493](https://github.com/assistant-ui/assistant-ui/pull/10493) [`2691e38`](https://github.com/assistant-ui/assistant-ui/commit/2691e38409423e2ab5e51771a16fa05410554f80) - react: expose `unstable_useComposerRunStartFocusGuard`, the decision `ComposerPrimitive.Input` makes on `thread.runStart`, and use it in `LexicalComposerInput` instead of a copy that resolved the thread root from the DOM. The guard reads the thread root from context, so a composer portaled outside `ThreadPrimitive.Root` now takes focus on a run start when focus sits inside its thread, matching `ComposerPrimitive.Input`. ([@egg119](https://github.com/egg119))
  
  react-lexical: raise the `@assistant-ui/react` peer floor to `^0.15.36`, the first release that exports the hook. `@assistant-ui/react` is a host-supplied peer and `onlyUpdatePeerDependentsWhenOutOfRange` is set, so the floor has to be raised by hand.

## 0.2.22

### Patch Changes

- [#10439](https://github.com/assistant-ui/assistant-ui/pull/10439) [`3e04e44`](https://github.com/assistant-ui/assistant-ui/commit/3e04e44f33f8313356305f0b01e2321133228632) - fix(react-lexical): point the composer textbox at the open trigger popover with `aria-controls`, `aria-haspopup`, and `aria-activedescendant` ([@chuganzy](https://github.com/chuganzy))

- [#10410](https://github.com/assistant-ui/assistant-ui/pull/10410) [`34c82b6`](https://github.com/assistant-ui/assistant-ui/commit/34c82b6d8c9e7470706500fcae418d5e5a836dcf) - keep focus in a field outside the thread when a run starts, as `ComposerPrimitive.Input` does, instead of moving it to the Lexical composer ([@jcater](https://github.com/jcater))

## 0.2.21

### Patch Changes

- [#10320](https://github.com/assistant-ui/assistant-ui/pull/10320) [`c359dba`](https://github.com/assistant-ui/assistant-ui/commit/c359dbac04c1d6843cb4ad0cc53d1443fae6dd61) - Keep a space after a selected directive and place the caret after it, matching `ComposerInput`. ([@chuganzy](https://github.com/chuganzy))

## 0.2.20

### Patch Changes

- [#9990](https://github.com/assistant-ui/assistant-ui/pull/9990) [`dd1acfc`](https://github.com/assistant-ui/assistant-ui/commit/dd1acfc394dcf97befc52530d105e8344344564a) - feat: report every composer text write as a `textChange` event (`composer.textChange` in the store) with the text it left and its origin, so a user clearing the draft can be told apart from a send, a returned send, a reset, or input history recall; `setText` accepts `{ origin }` ([@okisdev](https://github.com/okisdev))

- [#10015](https://github.com/assistant-ui/assistant-ui/pull/10015) [`f6c3f0c`](https://github.com/assistant-ui/assistant-ui/commit/f6c3f0cd71e0da8b13827011e258de4328c0226f) - Preserve Lexical undo history when the composer accessor is recreated for the same client. ([@okisdev](https://github.com/okisdev))

- [#9993](https://github.com/assistant-ui/assistant-ui/pull/9993) [`0dd293a`](https://github.com/assistant-ui/assistant-ui/commit/0dd293a8ed894f84bdd32097f841bea5dd52ae71) - fix: synchronize the Lexical composer with ExternalThread so programmatic drafts appear in the editor and submitted text clears after sending. ([@Kinfe123](https://github.com/Kinfe123))

## 0.2.19

### Patch Changes

- [#9789](https://github.com/assistant-ui/assistant-ui/pull/9789) [`479d267`](https://github.com/assistant-ui/assistant-ui/commit/479d267ad32d7ac5945a25b5503c4530225db9f2) - fix: call a directive trigger's `onInserted` under the Lexical composer once the directive is in the composer text; `onDirectiveSelect` now fires at the same point ([@bnb](https://github.com/bnb))

## 0.2.18

### Patch Changes

- [#9593](https://github.com/assistant-ui/assistant-ui/pull/9593) [`bae7070`](https://github.com/assistant-ui/assistant-ui/commit/bae7070af8d2463f07ceec39c7edff7c86507565) - Reset Lexical undo and redo history when the active composer changes threads. ([@rupic-app](https://github.com/apps/rupic-app))

## 0.2.17

### Patch Changes

- [#8336](https://github.com/assistant-ui/assistant-ui/pull/8336) [`1616a61`](https://github.com/assistant-ui/assistant-ui/commit/1616a61ec371bfff9a07fcfee0337edc9d710e85) - Prevent Safari's IME confirmation Enter from sending messages in Lexical and Vue composers. ([@rupic-app](https://github.com/apps/rupic-app))

- [#8898](https://github.com/assistant-ui/assistant-ui/pull/8898) [`9354adc`](https://github.com/assistant-ui/assistant-ui/commit/9354adc9555c51aa199074c8793f8e7c6a44a246) - reuse the parsed composer text across the Lexical SyncPlugin's checks instead of reparsing it for each one ([@okisdev](https://github.com/okisdev))

## 0.2.16

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.2.15

### Patch Changes

- [#8011](https://github.com/assistant-ui/assistant-ui/pull/8011) [`53dceec`](https://github.com/assistant-ui/assistant-ui/commit/53dceecae1cd7fbcd4e1ecd211ba96bd885d1050) - fix: allow Lexical composer submission while a queued run is active. ([@Kinfe123](https://github.com/Kinfe123))

- [#7830](https://github.com/assistant-ui/assistant-ui/pull/7830) [`039c3c3`](https://github.com/assistant-ui/assistant-ui/commit/039c3c32822632f2a564164f089f538926886124) - fix: build the composer with `LexicalExtensionComposer` instead of the deprecated `LexicalComposer`, with `PlainTextExtension` and `HistoryExtension` replacing the legacy plugins. The editable textbox now carries `aria-placeholder`, and the visual placeholder is hidden from assistive technology. ([@okisdev](https://github.com/okisdev))

- [#7621](https://github.com/assistant-ui/assistant-ui/pull/7621) [`bb12d41`](https://github.com/assistant-ui/assistant-ui/commit/bb12d41c6619ff80a01cfd282770250a2c06465b) - chore: migrate to Lexical 0.51 ([@samdickson22](https://github.com/samdickson22))

- [#7841](https://github.com/assistant-ui/assistant-ui/pull/7841) [`b1b9691`](https://github.com/assistant-ui/assistant-ui/commit/b1b96912a8529aa33d14dd48be5f15a7aa2ccbc2) - fix: declare `lexical` and the `@lexical/*` packages as peer dependencies, so the app resolves one copy of lexical and custom plugins passed as `LexicalComposerInput` children find the composer context. npm, pnpm and bun install the peers on their own; a yarn app adds `lexical`, `@lexical/react`, `@lexical/utils`, `@lexical/history` and `@lexical/plain-text` itself ([@okisdev](https://github.com/okisdev))

## 0.2.14

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.2.13

### Patch Changes

- [#7331](https://github.com/assistant-ui/assistant-ui/pull/7331) [`cc7bbec`](https://github.com/assistant-ui/assistant-ui/commit/cc7bbec443eb5a9f3627382705e4903e39bf8a60) - fix: skip rebuilding unchanged drafts on selection-only Lexical updates while preserving deferred parser retries ([@Kinfe123](https://github.com/Kinfe123))

- [#7295](https://github.com/assistant-ui/assistant-ui/pull/7295) [`66ec382`](https://github.com/assistant-ui/assistant-ui/commit/66ec3829b4d7b52b5e89363eda6890ac064b42c0) - fix: keep composer plugin cursor positions in sync after selection changes and edits before the caret. ([@Kinfe123](https://github.com/Kinfe123))

- [#7333](https://github.com/assistant-ui/assistant-ui/pull/7333) [`f7c5cb5`](https://github.com/assistant-ui/assistant-ui/commit/f7c5cb5f2447c9e3cf01bbd843d095ed90dbcf7a) - fix: report the runtime cursor offset for collapsed element selections, including empty paragraphs after text ([@Kinfe123](https://github.com/Kinfe123))

- [#7296](https://github.com/assistant-ui/assistant-ui/pull/7296) [`ef288b9`](https://github.com/assistant-ui/assistant-ui/commit/ef288b94e517484b11924b47ca0d95ba73814ae6) - fix: forward accessibility labels and description references to the Lexical composer textbox instead of its wrapper. ([@Kinfe123](https://github.com/Kinfe123))

## 0.2.12

### Patch Changes

- [#6688](https://github.com/assistant-ui/assistant-ui/pull/6688) [`8135d16`](https://github.com/assistant-ui/assistant-ui/commit/8135d16dfb871e807d94a427e958d2b957b19f1e) - fix: peer ranges on the packages this workspace releases now track the release train ([@okisdev](https://github.com/okisdev))
  
  changesets rewrites a peer range only when the new version falls outside it, so the hand-written floors had drifted below the code they describe. core declared `@assistant-ui/store: ^0.3.0` while importing `@assistant-ui/store/internal`, a subpath store did not export until 0.3.10, and react-lexical declared `*`. these peers are now `workspace:^`, which publishes as the version released alongside them.

## 0.2.11

### Patch Changes

- [#6226](https://github.com/assistant-ui/assistant-ui/pull/6226) [`fd2fc2b`](https://github.com/assistant-ui/assistant-ui/commit/fd2fc2b1110dee79015a1b0d472d2dbd43cfe9db) - fix: keep leading blank lines when reading composer text back from the editor ([@Kinfe123](https://github.com/Kinfe123))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6284](https://github.com/assistant-ui/assistant-ui/pull/6284) [`1424afb`](https://github.com/assistant-ui/assistant-ui/commit/1424afb52b1139af5233c1b905d1cee4a951f131) - feat: allow trigger popovers to override query matching ([@dawNotPoi](https://github.com/dawNotPoi))

## 0.2.10

### Patch Changes

- [#6088](https://github.com/assistant-ui/assistant-ui/pull/6088) [`4b4808e`](https://github.com/assistant-ui/assistant-ui/commit/4b4808ef9cd18c7be62e049e9e673f0d3c690376) - fix: reparse an unedited composer draft when directive formatters register ([@okisdev](https://github.com/okisdev))

## 0.2.9

### Patch Changes

- [#5739](https://github.com/assistant-ui/assistant-ui/pull/5739) [`913df42`](https://github.com/assistant-ui/assistant-ui/commit/913df42f58d03e103a4468214111327dcb8c1de9) - fix: clear stale composer text when switching to a thread with an empty draft ([@Kinfe123](https://github.com/Kinfe123))

## 0.2.8

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#5725](https://github.com/assistant-ui/assistant-ui/pull/5725) [`15f9bd9`](https://github.com/assistant-ui/assistant-ui/commit/15f9bd9faed088edbe8889930de44c2f35cc120d) - feat: support lexical 0.49 ([@okisdev](https://github.com/okisdev))

## 0.2.7

### Patch Changes

- [#5285](https://github.com/assistant-ui/assistant-ui/pull/5285) [`d72c2b6`](https://github.com/assistant-ui/assistant-ui/commit/d72c2b6b5fd0e0158b07ecf00bfe4c8ac5b3e861) - refactor: migrate to aui property accessors ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321), [`ae5f831`](https://github.com/assistant-ui/assistant-ui/commit/ae5f83129b20edb38b7f9e7f92b6c60f3c8fe8d9), [`a196711`](https://github.com/assistant-ui/assistant-ui/commit/a1967113d52c6e5751af7ae4109c13b6a322fe23), [`dcc41bb`](https://github.com/assistant-ui/assistant-ui/commit/dcc41bb50948f64744a052b22720f0f8dffa510e), [`2f5d0d4`](https://github.com/assistant-ui/assistant-ui/commit/2f5d0d441caf6a152bf4eef13566a2f9a161541c)]:
  - @assistant-ui/core@0.3.0
  - @assistant-ui/react@0.15.0

## 0.2.6

### Patch Changes

- [#5193](https://github.com/assistant-ui/assistant-ui/pull/5193) [`249cab0`](https://github.com/assistant-ui/assistant-ui/commit/249cab039f2840772d1c5644e16b303b13ad0dc8) - feat: support lexical 0.48 ([@okisdev](https://github.com/okisdev))

- [#5145](https://github.com/assistant-ui/assistant-ui/pull/5145) [`d8f38e0`](https://github.com/assistant-ui/assistant-ui/commit/d8f38e0dfe9f4aea54c07999a626fdfb876a40a3) - fix: delegate Tab key events to composer input plugins ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.2.5

### Patch Changes

- [#4952](https://github.com/assistant-ui/assistant-ui/pull/4952) [`faf7db3`](https://github.com/assistant-ui/assistant-ui/commit/faf7db328cd495e99cefd3f117724dbc40428762) - fix: delete directive chips as one unit with forward Delete and on mobile backspace ([@okisdev](https://github.com/okisdev))

- [#4975](https://github.com/assistant-ui/assistant-ui/pull/4975) [`595fcba`](https://github.com/assistant-ui/assistant-ui/commit/595fcba174398f0fbb5ebda80ab36187ca32edee) - feat: support lexical 0.47 ([@okisdev](https://github.com/okisdev))

- [#4950](https://github.com/assistant-ui/assistant-ui/pull/4950) [`4ee0836`](https://github.com/assistant-ui/assistant-ui/commit/4ee0836bded314ce240514e0987157e37db92703) - feat: render children as custom Lexical plugins in LexicalComposerInput ([@okisdev](https://github.com/okisdev))

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.2.4

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.2.3

### Patch Changes

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.2.2

### Patch Changes

- [#4175](https://github.com/assistant-ui/assistant-ui/pull/4175) [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92), [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3), [`4429aa3`](https://github.com/assistant-ui/assistant-ui/commit/4429aa32f6bd4fd50a7a8ddbad1e19f6ccad192b), [`0b99959`](https://github.com/assistant-ui/assistant-ui/commit/0b999594ff30ded9f804896093eab0478ac5ce46), [`e76611f`](https://github.com/assistant-ui/assistant-ui/commit/e76611fcb80a39d7b6071d82bcfaf1bb7345110b), [`76f7d16`](https://github.com/assistant-ui/assistant-ui/commit/76f7d161c2d802b72e07a12f67595f94c9ad7e4d), [`eef724e`](https://github.com/assistant-ui/assistant-ui/commit/eef724efe4a9075337577c626d7ea7aead45cfbe), [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba), [`2d9595e`](https://github.com/assistant-ui/assistant-ui/commit/2d9595e04977ca16fb7edb1295309831945f4914), [`fcb6baf`](https://github.com/assistant-ui/assistant-ui/commit/fcb6baf161a9ee7dda65191e0b42de12b368724d)]:
  - @assistant-ui/core@0.2.8
  - @assistant-ui/react@0.14.12
  - @assistant-ui/store@0.2.13

## 0.2.1

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`b02b701`](https://github.com/assistant-ui/assistant-ui/commit/b02b7012cff158b4e73b82503b9ea90638b7398d), [`0a0c306`](https://github.com/assistant-ui/assistant-ui/commit/0a0c306286598ea885b046a1dfb85016f720051c), [`6a0ecb2`](https://github.com/assistant-ui/assistant-ui/commit/6a0ecb2e49f24c5f066052018db5a9f1411dcc59), [`e4634a5`](https://github.com/assistant-ui/assistant-ui/commit/e4634a59b7a926d158e929d559326f243efe438b), [`325de4c`](https://github.com/assistant-ui/assistant-ui/commit/325de4c73b348d4c20dafa4a2ac6d436c69dbf28), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154), [`f2ec01c`](https://github.com/assistant-ui/assistant-ui/commit/f2ec01ce0f01317a8444b779d88f9b6a26d691c5), [`1e21076`](https://github.com/assistant-ui/assistant-ui/commit/1e2107648bc281f1673f4ad053fd019b28a602d0)]:
  - @assistant-ui/react@0.14.8
  - @assistant-ui/core@0.2.5
  - @assistant-ui/store@0.2.12

## 0.2.0

### Patch Changes

- Updated dependencies [[`040d469`](https://github.com/assistant-ui/assistant-ui/commit/040d469acfcf782de6fc188c646dfd8732d27088)]:
  - @assistant-ui/react@0.14.0
  - @assistant-ui/core@0.2.0

## 0.1.0

### Patch Changes

- Updated dependencies [[`801b9a6`](https://github.com/assistant-ui/assistant-ui/commit/801b9a68d9c7c70ab15ca53842d0df6adacb7b86), [`7098bab`](https://github.com/assistant-ui/assistant-ui/commit/7098bab4c67fbd507c3fad746ef130daa01b3fd6), [`aa6e071`](https://github.com/assistant-ui/assistant-ui/commit/aa6e071fdd6ea832c5aff3f6cf817b2e3eb6ceb0), [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94), [`df7eb3e`](https://github.com/assistant-ui/assistant-ui/commit/df7eb3eee6beeac72d3220707cf4660adf932586), [`f4a693e`](https://github.com/assistant-ui/assistant-ui/commit/f4a693ec1898f6ed0b81be47512fe51fd93a2de8), [`5fdf17e`](https://github.com/assistant-ui/assistant-ui/commit/5fdf17e019c91b000c6f4cf9e3e56c89d764a435), [`d864d07`](https://github.com/assistant-ui/assistant-ui/commit/d864d0709d9db5f8e042e62cf1f40669f087ba68)]:
  - @assistant-ui/react@0.13.0
  - @assistant-ui/core@0.1.18
  - @assistant-ui/store@0.2.10

## 0.0.8

### Patch Changes

- [#3909](https://github.com/assistant-ui/assistant-ui/pull/3909) [`005f83f`](https://github.com/assistant-ui/assistant-ui/commit/005f83f3ebfb94b3a9d7c34bc7d2a71bbaf63a9e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`549037a`](https://github.com/assistant-ui/assistant-ui/commit/549037ac77aed8736823cfb82baf9645e3364adf), [`005f83f`](https://github.com/assistant-ui/assistant-ui/commit/005f83f3ebfb94b3a9d7c34bc7d2a71bbaf63a9e), [`976aec5`](https://github.com/assistant-ui/assistant-ui/commit/976aec566330bee3c607cfb356f3358eefe28ac1), [`25b97d5`](https://github.com/assistant-ui/assistant-ui/commit/25b97d5c62fb038471b06eaa784ad4b7e23ef533), [`2008fc9`](https://github.com/assistant-ui/assistant-ui/commit/2008fc9af3d6fe05604d6b08275c2e9cec099bd9), [`88fcd35`](https://github.com/assistant-ui/assistant-ui/commit/88fcd352ecffd12f124abe988cc5499f784f81d6)]:
  - @assistant-ui/core@0.1.16
  - @assistant-ui/react@0.12.27
  - @assistant-ui/store@0.2.9

## 0.0.7

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#3879](https://github.com/assistant-ui/assistant-ui/pull/3879) [`f57ba3f`](https://github.com/assistant-ui/assistant-ui/commit/f57ba3f8f25149a9bdfd4130ac1369339bccac20) - fix: lexical composer scroll overflow ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#3831](https://github.com/assistant-ui/assistant-ui/pull/3831) [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063) - chore: remove decorative separator comments across packages ([@okisdev](https://github.com/okisdev))

- [#3834](https://github.com/assistant-ui/assistant-ui/pull/3834) [`17958c9`](https://github.com/assistant-ui/assistant-ui/commit/17958c9234ccc42394260125df54d897c06a47fd) - refactor: unify mention/slash under behavior sub-primitives; delete Mention/SlashCommand aliases and the `execute` field on `Unstable_TriggerItem`; split TriggerPopoverResource; rename react-lexical `MentionNode`/`MentionPlugin`/`MentionChipProvider`/`mentionChip` prop to `DirectiveNode`/`DirectivePlugin`/`DirectiveChipProvider`/`directiveChip`; fix IME/Unicode/copy-paste/undo bugs. Breaking (`Unstable_` APIs): replace `onSelect={{type:"insertDirective",formatter}}` with `<Unstable_TriggerPopover.Directive formatter={...}>`; replace `onSelect={{type:"action",handler}}` with `<Unstable_TriggerPopover.Action onExecute={...}>`. Rename `unstable_useToolMentionAdapter` → `unstable_useMentionAdapter` with new `items`/`categories`/`includeModelContextTools` options. `unstable_useSlashCommandAdapter` now returns `{ adapter, action }` — `execute` stays in the hook closure instead of on the item. Rename CSS class `aui-mention-chip` → `aui-directive-chip` and attributes `data-mention-*` → `data-directive-*`. ([@okisdev](https://github.com/okisdev))

- [#3827](https://github.com/assistant-ui/assistant-ui/pull/3827) [`477fa8a`](https://github.com/assistant-ui/assistant-ui/commit/477fa8a4c94d8922f5639dac8888fc55926f36cd) - feat: unify mention and slash command primitives under `Unstable_TriggerPopover` ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`c7a274e`](https://github.com/assistant-ui/assistant-ui/commit/c7a274e968f8e081ded4c29cc37986392f04130e), [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6), [`ca8f526`](https://github.com/assistant-ui/assistant-ui/commit/ca8f526944968036d47849a7659353765072a836), [`c56f98f`](https://github.com/assistant-ui/assistant-ui/commit/c56f98f5759e710281fc57b343b41af102914f1a), [`9aa5410`](https://github.com/assistant-ui/assistant-ui/commit/9aa54107fc76509830309bb5e2c74984408b97fe), [`974d15e`](https://github.com/assistant-ui/assistant-ui/commit/974d15e34675cc5a611f0297904f5cb2c1b3da8c), [`a1f84ae`](https://github.com/assistant-ui/assistant-ui/commit/a1f84ae7b7782be19a25369905171de997f327ac), [`4b19d42`](https://github.com/assistant-ui/assistant-ui/commit/4b19d42970cb98cee6ea69e2c26dc22763091568), [`b4fde97`](https://github.com/assistant-ui/assistant-ui/commit/b4fde97355b51ed7a35401eeed0e5f5943a51150), [`da0f598`](https://github.com/assistant-ui/assistant-ui/commit/da0f59818085c7b97d157da1260c5e20873c32c1), [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063), [`20f8404`](https://github.com/assistant-ui/assistant-ui/commit/20f8404b70098e4b7cbc8df5bbb47985ac81b52c), [`17958c9`](https://github.com/assistant-ui/assistant-ui/commit/17958c9234ccc42394260125df54d897c06a47fd), [`477fa8a`](https://github.com/assistant-ui/assistant-ui/commit/477fa8a4c94d8922f5639dac8888fc55926f36cd)]:
  - @assistant-ui/core@0.1.15
  - @assistant-ui/react@0.12.26
  - @assistant-ui/store@0.2.8

## 0.0.6

### Patch Changes

- c988db8: chore: update dependencies
- Updated dependencies [f20b9ca]
- Updated dependencies [c988db8]
  - @assistant-ui/core@0.1.14
  - @assistant-ui/react@0.12.25
  - @assistant-ui/store@0.2.7

## 0.0.5

### Patch Changes

- 87e7761: feat: generalize mention system into trigger popover architecture with slash command support
  - Introduce `ComposerInputPlugin` protocol to decouple ComposerInput from mention-specific code
  - Extract generic `TriggerPopoverResource` from `MentionResource` supporting multiple trigger characters
  - Add `Unstable_TriggerItem`, `Unstable_TriggerCategory`, `Unstable_TriggerAdapter` generic types
  - Add `Unstable_SlashCommandAdapter`, `Unstable_SlashCommandItem` types
  - Add `ComposerPrimitive.Unstable_TriggerPopoverRoot` and related primitives
  - Add `ComposerPrimitive.Unstable_SlashCommandRoot` and related primitives
  - Add `unstable_useSlashCommandAdapter` hook for building slash command adapters
  - Refactor `MentionResource` as thin wrapper around `TriggerPopoverResource`
  - Alias `Unstable_MentionItem`/`Unstable_MentionAdapter` to generic trigger types
  - Update `react-lexical` `KeyboardPlugin` to use plugin protocol
  - All existing `Unstable_Mention*` APIs remain unchanged

- Updated dependencies [42bc640]
- Updated dependencies [e82726c]
- Updated dependencies [376bb00]
- Updated dependencies [87e7761]
  - @assistant-ui/core@0.1.13
  - @assistant-ui/react@0.12.24
  - @assistant-ui/store@0.2.6

## 0.0.4

### Patch Changes

- bdce66f: chore: update dependencies
- 209ae81: chore: remove aui-source export condition from package.json exports
- Updated dependencies [6554892]
- Updated dependencies [9103282]
- Updated dependencies [d726499]
- Updated dependencies [876f75d]
- Updated dependencies [bdce66f]
- Updated dependencies [c362685]
- Updated dependencies [4abb898]
- Updated dependencies [209ae81]
- Updated dependencies [50b3100]
- Updated dependencies [2dd0c9f]
- Updated dependencies [af70d7f]
  - @assistant-ui/core@0.1.10
  - @assistant-ui/react@0.12.22
  - @assistant-ui/store@0.2.6

## 0.0.3

### Patch Changes

- 52403c3: chore: update dependencies
- Updated dependencies [781f28d]
- Updated dependencies [3227e71]
- Updated dependencies [0f55ce8]
- Updated dependencies [83a15f7]
- Updated dependencies [52403c3]
- Updated dependencies [ffa3a0f]
  - @assistant-ui/core@0.1.9
  - @assistant-ui/react@0.12.21
  - @assistant-ui/store@0.2.5

## 0.0.2

### Patch Changes

- 736344c: chore: update dependencies
- ff3be2a: Add @-mention system with cursor-aware trigger detection, keyboard navigation, search, and Lexical rich editor support
- c71cb58: chore: update dependencies
- Updated dependencies [1406aed]
- Updated dependencies [9480f30]
- Updated dependencies [28a987a]
- Updated dependencies [736344c]
- Updated dependencies [ff3be2a]
- Updated dependencies [70b19f3]
- Updated dependencies [70b19f3]
- Updated dependencies [c71cb58]
  - @assistant-ui/core@0.1.8
  - @assistant-ui/react@0.12.20
  - @assistant-ui/store@0.2.4
