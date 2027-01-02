# @assistant-ui/generative-ui

## 0.0.22

### Patch Changes

- [#12045](https://github.com/assistant-ui/assistant-ui/pull/12045) [`f39f66d`](https://github.com/assistant-ui/assistant-ui/commit/f39f66de882ff170bb4d7306a0e39fa885cd61cd) - A2UI `formatDate` now warns about impossible calendar dates in timestamps instead of displaying a date in the following month. ([@daTuzzo](https://github.com/daTuzzo))

- [#11981](https://github.com/assistant-ui/assistant-ui/pull/11981) [`e8af39c`](https://github.com/assistant-ui/assistant-ui/commit/e8af39c347e5ba8ae0d02e2dc22cebc54af7d2d7) - fix: drop Slack images whose URL does not parse as `http` or `https`, use `"Image"` for blank Slack alt text, and drop Teams images with a missing or blank URL ([@greglum](https://github.com/greglum))
- Updated dependencies [[`32b1bad`](https://github.com/assistant-ui/assistant-ui/commit/32b1badbf644fda0f267c254a7702a1fa63853c2)]:
  - assistant-stream@0.3.67
  - generative-frame@0.0.19

## 0.0.21

### Patch Changes

- [#11973](https://github.com/assistant-ui/assistant-ui/pull/11973) [`20971e8`](https://github.com/assistant-ui/assistant-ui/commit/20971e8c12ccaa74a42169aa80ebfbc8d73b0b14) - Delete the key or clear the root data model when `updateDataModel` omits `value` in A2UI v0.9 and v0.9.1. ([@greglum](https://github.com/greglum))

- [#11912](https://github.com/assistant-ui/assistant-ui/pull/11912) [`9f83130`](https://github.com/assistant-ui/assistant-ui/commit/9f8313069656d5b78d0e59dc1287ae32d0d9dee5) - fix(generative-ui): auto-vivify nested arrays for A2UI JSON Pointer updates ([@daTuzzo](https://github.com/daTuzzo))

- [#11703](https://github.com/assistant-ui/assistant-ui/pull/11703) [`054e434`](https://github.com/assistant-ui/assistant-ui/commit/054e43446ddaebd7a40727f94e4c534278303501) - avoid splitting surrogate pairs when shortening chart labels, table labels and accessible names for native table rows. ([@egg119](https://github.com/egg119))

- [#11958](https://github.com/assistant-ui/assistant-ui/pull/11958) [`6f3d1ed`](https://github.com/assistant-ui/assistant-ui/commit/6f3d1ed51f0b1897471125a4aa166367c9f06be5) - fix(generative-ui): omit empty Slack alerts and list rows while keeping buttons on rows without text ([@greglum](https://github.com/greglum))

- [#11949](https://github.com/assistant-ui/assistant-ui/pull/11949) [`3850931`](https://github.com/assistant-ui/assistant-ui/commit/385093177507a8c0f68179717abeb302a4d1977c) - fix(generative-ui): emit Slack `number_input` bounds as strings with required `is_decimal_allowed` ([@greglum](https://github.com/greglum))
- Updated dependencies [[`054e434`](https://github.com/assistant-ui/assistant-ui/commit/054e43446ddaebd7a40727f94e4c534278303501), [`d121e49`](https://github.com/assistant-ui/assistant-ui/commit/d121e49ad2bbd976701b459e5dd3a8139e6bc7be), [`09a14d6`](https://github.com/assistant-ui/assistant-ui/commit/09a14d63714ec0e1a993c066c28a18bafa62783c), [`ad65368`](https://github.com/assistant-ui/assistant-ui/commit/ad6536816f73950c3094eb2092d8f4bb0cb4c25e), [`69618b5`](https://github.com/assistant-ui/assistant-ui/commit/69618b5d1bec655df351fded8a7e063a212d596c)]:
  - generative-frame@0.0.18
  - assistant-stream@0.3.66

## 0.0.20

### Patch Changes

- [#11669](https://github.com/assistant-ui/assistant-ui/pull/11669) [`39768a3`](https://github.com/assistant-ui/assistant-ui/commit/39768a3271f49c13d2133f626d54a884878c23a5) - give a Slack `Input` or `Slider` without a `label` its placeholder, name, or component name as the label, since Slack requires at least one character ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`b2b2d5a`](https://github.com/assistant-ui/assistant-ui/commit/b2b2d5a7bfb134e4fa5416b84f784a963e5ca116)]:
  - generative-frame@0.0.17

## 0.0.19

### Patch Changes

- [#11655](https://github.com/assistant-ui/assistant-ui/pull/11655) [`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31) - support `@assistant-ui/react` 0.15 and 0.16 and accept `generative-frame` 0.0.15 and 0.0.16. `generative-frame` 0.0.16 supports the web 0.16 integration. ([@okisdev](https://github.com/okisdev))

## 0.0.18

### Patch Changes

- [#11611](https://github.com/assistant-ui/assistant-ui/pull/11611) [`ba24915`](https://github.com/assistant-ui/assistant-ui/commit/ba2491549180863812a033e52a9cea373dcb059b) - refactor(generative-ui): share Slack and Teams conversion helpers and split the Slack converter into focused modules ([@okisdev](https://github.com/okisdev))

- [#11563](https://github.com/assistant-ui/assistant-ui/pull/11563) [`e248e4b`](https://github.com/assistant-ui/assistant-ui/commit/e248e4b224f574fa22627a5c07c019b768fd8280) - fix(generative-ui): keep Slack image URLs and alt text within Slack's limits ([@partik03](https://github.com/partik03))

- [#11559](https://github.com/assistant-ui/assistant-ui/pull/11559) [`7be74af`](https://github.com/assistant-ui/assistant-ui/commit/7be74aff20de126bb610a81ee5fb1dbce0f5a9d2) - fix(generative-ui): drop Slack options whose value is longer than 150 characters ([@partik03](https://github.com/partik03))
- Updated dependencies [[`cf47ac2`](https://github.com/assistant-ui/assistant-ui/commit/cf47ac2b34a249328a3d6155489d742babb1ef04), [`2c860d2`](https://github.com/assistant-ui/assistant-ui/commit/2c860d22b0b7df7068f8feb7e7a98be496ce67b0), [`cff4991`](https://github.com/assistant-ui/assistant-ui/commit/cff499122e187a2b90d567fb423e284d1de544f5), [`4d52d9e`](https://github.com/assistant-ui/assistant-ui/commit/4d52d9e7011d46a13ec3e3f44776b35bb5f401ed)]:
  - assistant-stream@0.3.65
  - generative-frame@0.0.15

## 0.0.17

### Patch Changes

- [#11379](https://github.com/assistant-ui/assistant-ui/pull/11379) [`5845ed4`](https://github.com/assistant-ui/assistant-ui/commit/5845ed4ba0fca8c4cf881400f2e5aab9e8280f7b) - Apply A2UI 1.0 operations that carry the bare `"1.0"` version, which the A2UI 1.0 schema requires, instead of dropping them as unsupported. ([@michal90r](https://github.com/michal90r))

- [#11380](https://github.com/assistant-ui/assistant-ui/pull/11380) [`d181a08`](https://github.com/assistant-ui/assistant-ui/commit/d181a0817685e38e0a5f52fcc780959d92af0598) - fix(generative-ui): resolve A2UI v1.0 `@path` bindings and child templates in `convertSurfaceToUISpec` ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11398](https://github.com/assistant-ui/assistant-ui/pull/11398) [`b705191`](https://github.com/assistant-ui/assistant-ui/commit/b705191b58e86410d2e21e6d3f3d836d37142e5c) - Keep Slack text clamps and Teams Diagram source and input ID clamps from splitting a surrogate pair, which left a lone surrogate (rendered as U+FFFD) at the end of the clamped text. ([@lhy-dcf](https://github.com/lhy-dcf))

- [#11527](https://github.com/assistant-ui/assistant-ui/pull/11527) [`a3b824b`](https://github.com/assistant-ui/assistant-ui/commit/a3b824be1caa482115a677c461ff655c081417d5) - fix(generative-ui): split runs of five or more backticks in Slack Diagram fences ([@nawazish2](https://github.com/nawazish2))
- Updated dependencies [[`86d94a1`](https://github.com/assistant-ui/assistant-ui/commit/86d94a1281386959939421642243f1e18247cec3)]:
  - assistant-stream@0.3.64

## 0.0.16

### Patch Changes

- [#11432](https://github.com/assistant-ui/assistant-ui/pull/11432) [`1eb8074`](https://github.com/assistant-ui/assistant-ui/commit/1eb80742372ece1ecd3f8fe54bf3cbe450211350) - fix(generative-ui): bound the work an A2UI surface can cost, and keep unsubmitted input out of what it reads ([@Yonom](https://github.com/Yonom))
  
  - Applying a list of A2UI operations copies each container once per list; the 10,000 empty-slot ceiling covers a surface's writes and a conversion's field references together.
  - Conversion limits how much content a surface can expand to, charges child references that produce no node, keys its cache by component record, and skips data paths over 1,000 characters.
  - `$field` references are written once per bound object, up to a step budget; an object shaped like a `$field` reference in the data model or spec state no longer reads an input.
  - Value functions refuse oversized arguments, and number formats are built once per conversion.
  - Comparing deeply nested data no longer overflows the stack.
  - A live `Image` reads the data the agent sent, not the user's unsubmitted edits.

- [#11437](https://github.com/assistant-ui/assistant-ui/pull/11437) [`a0604e1`](https://github.com/assistant-ui/assistant-ui/commit/a0604e15224ae09088db38362cdddbc434f38dcd) - fix(generative-ui): keep model-written trees, specs and Slack/Teams conversions bounded ([@Yonom](https://github.com/Yonom))
  
  - Rendering: a long or repeated `$key` keys siblings in linear time; `props.children` on a legacy node is normalized under the same depth and node limits; image `alt` and slider labels accept only text.
  - `specToUISpec`: bound reads are shared and resolved in linear time, state-path and name lookups skip keys over 1,000 characters, and copying through params is capped.
  - Slack: discarded `Markdown` doesn't spend the escape budget again, shared payloads are measured once per object, a clamp can't leave a broadcast mention, and a cleared input decodes as empty.
  - Teams: repeated input ids are deduplicated in linear time.
  - Table cells share formatters; React Native tables and list rows no longer repeat long labels per cell; the React Native slider tolerates very fine steps.
  - `imageOrigins` rejects a backslash after a listed origin; Vue `toSpecCatalog` reads props declared through `extends` and `mixins`.
- Updated dependencies [[`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`741bec0`](https://github.com/assistant-ui/assistant-ui/commit/741bec0f3e66c1a1e9475e3f27a0976f27e4fa8f), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`b378509`](https://github.com/assistant-ui/assistant-ui/commit/b3785095a33bc3054f2029c31fad62d42d7c9843), [`07fffeb`](https://github.com/assistant-ui/assistant-ui/commit/07fffeb9031f2954d64a87db5ea020ea20d049c6), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`618c837`](https://github.com/assistant-ui/assistant-ui/commit/618c837eee251575f995a18fbdca7585ec60b708), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e)]:
  - assistant-stream@0.3.62
  - generative-frame@0.0.14

## 0.0.15

### Patch Changes

- [#11365](https://github.com/assistant-ui/assistant-ui/pull/11365) [`60176c2`](https://github.com/assistant-ui/assistant-ui/commit/60176c28bbc79606549f1ab75676f9df449eaef2) - Speed up normalizing and rendering streamed generative UI trees by building each element's props in one pass. ([@bnb](https://github.com/bnb))
- Updated dependencies [[`9488a5b`](https://github.com/assistant-ui/assistant-ui/commit/9488a5b4127725fb89e969e2a5bbbc174e40f4b5), [`86812fc`](https://github.com/assistant-ui/assistant-ui/commit/86812fc511cbde5b20e421eb973e4c8691bc478a), [`1063384`](https://github.com/assistant-ui/assistant-ui/commit/1063384d52dbe1970d84205a07c7e3d5545df81d)]:
  - assistant-stream@0.3.61

## 0.0.14

### Patch Changes

- [#11180](https://github.com/assistant-ui/assistant-ui/pull/11180) [`4b25e17`](https://github.com/assistant-ui/assistant-ui/commit/4b25e17b213e0c0810f25e0ada5f47432a5abec0) - The Vue DatePicker no longer throws on a keydown event that carries no key, which Chrome fires when autofill picks a saved value. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`a991d26`](https://github.com/assistant-ui/assistant-ui/commit/a991d26da9eb76d5e0aa3447dc91ea478fc46937), [`d100669`](https://github.com/assistant-ui/assistant-ui/commit/d1006697e3dcea18a4757fa08923f99558a426ce), [`a7dbb80`](https://github.com/assistant-ui/assistant-ui/commit/a7dbb800ca9b676325161196627cdb9317f16746), [`ad3398f`](https://github.com/assistant-ui/assistant-ui/commit/ad3398f172d3e4ac7ca683c6d5b78c112c0729af), [`4e44e77`](https://github.com/assistant-ui/assistant-ui/commit/4e44e77052573415c6887f6e208893aa0a5dea17), [`b2c76f7`](https://github.com/assistant-ui/assistant-ui/commit/b2c76f70eb60751adc528564da219ddfa05c20ba), [`355ddda`](https://github.com/assistant-ui/assistant-ui/commit/355ddda88168c73bf230d600cfd9f05a7e00d289), [`8dae77b`](https://github.com/assistant-ui/assistant-ui/commit/8dae77b53ae97acebf9110b6c492a9b131ab7faa), [`4dffb96`](https://github.com/assistant-ui/assistant-ui/commit/4dffb962dbd5c4f79cfb8f6c110d5d8da41a281c)]:
  - assistant-stream@0.3.60
  - generative-frame@0.0.13

## 0.0.13

### Patch Changes

- Updated dependencies [[`7a89603`](https://github.com/assistant-ui/assistant-ui/commit/7a89603ccf7ab5e36c0a91fac49bb1818ca5b8d5)]:
  - generative-frame@0.0.12

## 0.0.12

### Patch Changes

- [#10605](https://github.com/assistant-ui/assistant-ui/pull/10605) [`51b4613`](https://github.com/assistant-ui/assistant-ui/commit/51b46137424e8b1041bf7f5b27ab6a9e6fe87d26) - fix: `Box` keeps a `width` or `height` only when it is a number, a CSS length, a sizing keyword or a `calc`/`min`/`max`/`clamp` of those, and `Box` and `Card` drop a `background` that holds `;`, `{`, `}`, a quote, a bracket, an unclosed parenthesis or a comment, and the same goes for a size, so server-rendered styles hold one value per property. ([@Yonom](https://github.com/Yonom))

- [#10586](https://github.com/assistant-ui/assistant-ui/pull/10586) [`72080a9`](https://github.com/assistant-ui/assistant-ui/commit/72080a9af34364a2a13d61ddda3623b9893c5b13) - The Teams converter keeps markdown links written in plain text props (Header, Text, Caption, Badge, Fact, Tabs, Steps, Timeline, table cells, card titles and an unlinked Citation title) as literal text, as it already did for Citation sources and snippets. Links the converter builds itself, and the Markdown component, still render as links. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`f1a812d`](https://github.com/assistant-ui/assistant-ui/commit/f1a812d2d1a6c824ea397d798a9b158f750b7804), [`7250300`](https://github.com/assistant-ui/assistant-ui/commit/7250300f918ab54bf53d92ef07de3e56ae81ac2e), [`709309d`](https://github.com/assistant-ui/assistant-ui/commit/709309dac48b7fe059bda7fbc8533de0ac4b0f03)]:
  - assistant-stream@0.3.58
  - generative-frame@0.0.11

## 0.0.11

### Patch Changes

- [#10418](https://github.com/assistant-ui/assistant-ui/pull/10418) [`0482b22`](https://github.com/assistant-ui/assistant-ui/commit/0482b22d08283b4aabcc2b9ec58d8a6d6dc256e2) - Preserve explicitly optional inputs when converting forms to Slack blocks. ([@mahshid](https://github.com/mahshid))

## 0.0.10

### Patch Changes

- [#10380](https://github.com/assistant-ui/assistant-ui/pull/10380) [`47b6556`](https://github.com/assistant-ui/assistant-ui/commit/47b6556da134f3f52447c6f8325523e89b3b1f4f) - Reveal inactive tab panels when native form validation rejects their first invalid control. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`8e3da5f`](https://github.com/assistant-ui/assistant-ui/commit/8e3da5fbafd9cc61b52f47cd367c7908958bbfb2), [`27d4bb8`](https://github.com/assistant-ui/assistant-ui/commit/27d4bb82926072f80b72169548fdebf47f96e357), [`f0c5845`](https://github.com/assistant-ui/assistant-ui/commit/f0c584556f637203386830e8648e5a5231ca8340)]:
  - assistant-stream@0.3.57

## 0.0.9

### Patch Changes

- [#10363](https://github.com/assistant-ui/assistant-ui/pull/10363) [`a219b67`](https://github.com/assistant-ui/assistant-ui/commit/a219b67a9f95225f78b96a07d8ca47070ab4328a) - Prevent vocabulary images from sending the page address as a referrer. ([@okisdev](https://github.com/okisdev))

- [#10362](https://github.com/assistant-ui/assistant-ui/pull/10362) [`1642938`](https://github.com/assistant-ui/assistant-ui/commit/164293899db2f63ffd1d58af1c73b66390160e0a) - Omit invalid JSX tag and attribute names when serializing escaped generative UI. ([@okisdev](https://github.com/okisdev))

- [#10361](https://github.com/assistant-ui/assistant-ui/pull/10361) [`38496db`](https://github.com/assistant-ui/assistant-ui/commit/38496dba9535cd676ced498fb8e13c31dc21f1c3) - Keep sibling elements mounted when a present component throws during rendering. ([@okisdev](https://github.com/okisdev))

- [#10376](https://github.com/assistant-ui/assistant-ui/pull/10376) [`207d06b`](https://github.com/assistant-ui/assistant-ui/commit/207d06b6be56185f232df9ffac927565f8684619) - Add declarative form constraints across vocabulary renderers and platform converters. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`932c1c2`](https://github.com/assistant-ui/assistant-ui/commit/932c1c23995181185b4053bb6fd90b020184df12), [`7129a47`](https://github.com/assistant-ui/assistant-ui/commit/7129a47e00a0177d6dec9a62f16e1a33c2d99c9d), [`8a8d32e`](https://github.com/assistant-ui/assistant-ui/commit/8a8d32e544dfed8988fb845b13f71ea099792ae1), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`4e5de95`](https://github.com/assistant-ui/assistant-ui/commit/4e5de95d58b17b50ee55dba239c4628e148c2c4c), [`805176a`](https://github.com/assistant-ui/assistant-ui/commit/805176a223f9494fb607522fc9e344f63d78db35), [`d13fa6c`](https://github.com/assistant-ui/assistant-ui/commit/d13fa6cba63829f5290a01d0e12169f66fafdf9e), [`aa85f00`](https://github.com/assistant-ui/assistant-ui/commit/aa85f00fae9b1db460bf2329ad188bfe152a58ed), [`d389c28`](https://github.com/assistant-ui/assistant-ui/commit/d389c28fc6fab8d5e4d940e925d3973b5811282c), [`7876fe5`](https://github.com/assistant-ui/assistant-ui/commit/7876fe551aa5d1b569651aa9c6eb37e1db9bd1b9), [`9a53f43`](https://github.com/assistant-ui/assistant-ui/commit/9a53f439dbea1ec6d4ad79d91113c5f8f1f29f44), [`4dc3fdd`](https://github.com/assistant-ui/assistant-ui/commit/4dc3fdda0191463b0c9ecf3bdbbeeb2863089d75), [`f9dbafa`](https://github.com/assistant-ui/assistant-ui/commit/f9dbafab250c8ac315bfc010a30dfff62320a423), [`6a9b475`](https://github.com/assistant-ui/assistant-ui/commit/6a9b475fc0efe5cdae0140a842e09bb62d6fe635), [`fc2ae03`](https://github.com/assistant-ui/assistant-ui/commit/fc2ae0392c8a0bba3774070accfdb56fce288503), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`fc2572a`](https://github.com/assistant-ui/assistant-ui/commit/fc2572a90898259c3e3726e3fab1a3d61baeabc4), [`4cbd354`](https://github.com/assistant-ui/assistant-ui/commit/4cbd354ad8e8eb9166af18c9d7e1cad9ee3c1b3f)]:
  - assistant-stream@0.3.56
  - generative-frame@0.0.10

## 0.0.8

### Patch Changes

- [#10061](https://github.com/assistant-ui/assistant-ui/pull/10061) [`8a99840`](https://github.com/assistant-ui/assistant-ui/commit/8a99840fae250b92b77114128dd2105a9cfabb87) - fix: restrict generative ui image origins and resource backgrounds ([@okisdev](https://github.com/okisdev))

- [#10048](https://github.com/assistant-ui/assistant-ui/pull/10048) [`e4564a4`](https://github.com/assistant-ui/assistant-ui/commit/e4564a484574ac74127bc905abdcb609a7418cd5) - fix: cap formatted A2UI text and normalized generative UI nodes. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`86040b7`](https://github.com/assistant-ui/assistant-ui/commit/86040b77b3a6c0929ac9ac6505d3012e8a9435e1), [`b8baa3d`](https://github.com/assistant-ui/assistant-ui/commit/b8baa3d7cefca13fbe30f57562c45ee541ac8852), [`f40d53f`](https://github.com/assistant-ui/assistant-ui/commit/f40d53fcb081cd4564803eadb884147e05ea017b)]:
  - assistant-stream@0.3.55
  - generative-frame@0.0.9

## 0.0.7

### Patch Changes

- [#10025](https://github.com/assistant-ui/assistant-ui/pull/10025) [`6ceb72f`](https://github.com/assistant-ui/assistant-ui/commit/6ceb72f9f7bf9f2d847708a89b632985312fd60e) - keep model text in Slack output from notifying a channel: plain @here, @channel and @everyone in mrkdwn gain a word joiner, and Slack mention and labeled link syntax in markdown blocks is escaped outside code ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531)]:
  - assistant-stream@0.3.54
  - generative-frame@0.0.8

## 0.0.6

### Patch Changes

- Updated dependencies [[`6966821`](https://github.com/assistant-ui/assistant-ui/commit/69668210c9476323380067307284509f707b507a), [`e99250f`](https://github.com/assistant-ui/assistant-ui/commit/e99250fb58a4d31431e27dd5c6820ca3a813034a), [`54e2e9b`](https://github.com/assistant-ui/assistant-ui/commit/54e2e9b9611f32b669e5e874a515671175645307), [`be30245`](https://github.com/assistant-ui/assistant-ui/commit/be302451ba4243f14d612fe7530c63dfe9275f6d)]:
  - assistant-stream@0.3.53
  - generative-frame@0.0.7

## 0.0.5

### Patch Changes

- [#9539](https://github.com/assistant-ui/assistant-ui/pull/9539) [`40b797d`](https://github.com/assistant-ui/assistant-ui/commit/40b797d9c2155e67b16261340f3d2be6b7d10e9a) - chore(generative-ui): declare the actions the shipped Vue test helper's catalogs bind, so their handlers run ([@okisdev](https://github.com/okisdev))

- [#9655](https://github.com/assistant-ui/assistant-ui/pull/9655) [`846e007`](https://github.com/assistant-ui/assistant-ui/commit/846e0079be756eaacc3b357cc0352e9c7ef383c9) - fix(generative-ui): name a React Native list row made only of a Table from its cells, and export `useListViewItemText` from the React Native `@assistant-ui/generative-ui/spec` build so a custom component's text names the row too ([@okisdev](https://github.com/okisdev))

- [#9654](https://github.com/assistant-ui/assistant-ui/pull/9654) [`43a34f2`](https://github.com/assistant-ui/assistant-ui/commit/43a34f2ee9700b1c7c6c9bc996177c6d8795a69b) - fix(generative-ui): name a React Native list row in tree order when its text mounts late, such as a sibling that a `visible` condition shows again or a Timeline time that clears and returns ([@okisdev](https://github.com/okisdev))

- [#9651](https://github.com/assistant-ui/assistant-ui/pull/9651) [`f2c2b5e`](https://github.com/assistant-ui/assistant-ui/commit/f2c2b5e4955f811f9eb6cd0a2fd0c63a6dfc6b92) - fix: Badges stay readable inside a tinted Card on React Native: default and info Badges use an opaque theme pair there, and tone text in Badges and Fact chips mixes 55% tone with the ink instead of 60%, which keeps it above 4.5:1 on a dark tint. ([@okisdev](https://github.com/okisdev))

- [#9543](https://github.com/assistant-ui/assistant-ui/pull/9543) [`b569bbd`](https://github.com/assistant-ui/assistant-ui/commit/b569bbd3c353b205acba6ef1ea17cb89575c76cf) - feat: `specToUISpec` from the new React-free `@assistant-ui/generative-ui/spec/tree` converts a generative-frame spec into the tree the Slack and Teams converters and `generativeUIToJSX` take, so a spec mode answer can go to Slack and Teams. event bindings become `$action`, bound controls get a `name`, and an action param that reads a bound control's state becomes a `$field` reference to it. ([@okisdev](https://github.com/okisdev))

- [#9656](https://github.com/assistant-ui/assistant-ui/pull/9656) [`fd9e6a0`](https://github.com/assistant-ui/assistant-ui/commit/fd9e6a055f7d1842546acf0d7d6747188dfea7c7) - fix(generative-ui): keep a streamed child's state when its `_key` arrives after its `_type`, in the `present` and `prompt_user` tools and A2UI surfaces ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`bb61b74`](https://github.com/assistant-ui/assistant-ui/commit/bb61b743f002b42626afac3d05b278d54904f87f), [`e09563a`](https://github.com/assistant-ui/assistant-ui/commit/e09563a7fb7877b496478342d143c1c2820ee69e), [`b88d62d`](https://github.com/assistant-ui/assistant-ui/commit/b88d62d6d944efff99134508696ef51c922dc2ff), [`22d2688`](https://github.com/assistant-ui/assistant-ui/commit/22d268852dbf23fed3aa30a7d59c5930d5a0d360), [`18f03fe`](https://github.com/assistant-ui/assistant-ui/commit/18f03fec45d406b0285ccc4165f6db143ba87c7d), [`b569bbd`](https://github.com/assistant-ui/assistant-ui/commit/b569bbd3c353b205acba6ef1ea17cb89575c76cf), [`93e4166`](https://github.com/assistant-ui/assistant-ui/commit/93e41666fca7c81e0a2d3269be4273d52e056a4f), [`01225b9`](https://github.com/assistant-ui/assistant-ui/commit/01225b99661556557ca4d79f2d9c43c5db3588e5), [`1371e4f`](https://github.com/assistant-ui/assistant-ui/commit/1371e4f22f2bd018b6fb74c177595f63f7ae9f57), [`40b797d`](https://github.com/assistant-ui/assistant-ui/commit/40b797d9c2155e67b16261340f3d2be6b7d10e9a), [`5fb68df`](https://github.com/assistant-ui/assistant-ui/commit/5fb68dfa355d97e33059a47cbc3e68e258814a58), [`1109afa`](https://github.com/assistant-ui/assistant-ui/commit/1109afabb2f9465ea93f152fb344fbd9da3ac125), [`dfa78f1`](https://github.com/assistant-ui/assistant-ui/commit/dfa78f1f0c8bbc7e6ba6b44983273b06a37ccde4), [`f9e5643`](https://github.com/assistant-ui/assistant-ui/commit/f9e56437a067df208216d9dd57cf421c5f2a5f21), [`60cdf31`](https://github.com/assistant-ui/assistant-ui/commit/60cdf317a1da31983fc5bf69adbfa28eb63860a8), [`d768285`](https://github.com/assistant-ui/assistant-ui/commit/d768285690d79c0235ba78871376b520e6601ffc), [`8a3c0d3`](https://github.com/assistant-ui/assistant-ui/commit/8a3c0d371fafe0ec442b8039ba2d3e607738d363), [`d62f1bc`](https://github.com/assistant-ui/assistant-ui/commit/d62f1bcb05a5f633e42003b39673bb27d9f4f3b7), [`f2ff864`](https://github.com/assistant-ui/assistant-ui/commit/f2ff864c8d0c27f5dc0a51529180b8d4aecc440d), [`d247e90`](https://github.com/assistant-ui/assistant-ui/commit/d247e90914847bd7e50af3acc309c835c97d53f3), [`c67c117`](https://github.com/assistant-ui/assistant-ui/commit/c67c11792a896adc64c90b14f29e63e3274562f3), [`2ecb249`](https://github.com/assistant-ui/assistant-ui/commit/2ecb2494ed04fbd73b8af8bea7e42ce64c4313af), [`4984e19`](https://github.com/assistant-ui/assistant-ui/commit/4984e19bb66341c3d06d12ff3e95552b5060ace6), [`8dfb9d5`](https://github.com/assistant-ui/assistant-ui/commit/8dfb9d54221f340fbaf6774224a38c55f670d7e3), [`087a4af`](https://github.com/assistant-ui/assistant-ui/commit/087a4af22e6a47b693f741c846afe5ec29b511a9), [`00a590f`](https://github.com/assistant-ui/assistant-ui/commit/00a590fb2cea45128f44cb13b5c7b9286b09cf91), [`d7ba4e6`](https://github.com/assistant-ui/assistant-ui/commit/d7ba4e673622c3afbf064dc9c33583af81258548), [`b30bd7d`](https://github.com/assistant-ui/assistant-ui/commit/b30bd7d904e02720ba9653a0262b257fa8506336), [`6e03eee`](https://github.com/assistant-ui/assistant-ui/commit/6e03eee28097258712f3b58d71dec4e96858ceeb), [`c0e47c5`](https://github.com/assistant-ui/assistant-ui/commit/c0e47c53a25f1307a398e1afb4b1ab80556e0ab9), [`5402b93`](https://github.com/assistant-ui/assistant-ui/commit/5402b93a1e991d0a3e44e253d7bd67880931c835), [`60c7dc0`](https://github.com/assistant-ui/assistant-ui/commit/60c7dc0ac73d95e3855c4e6205e58ba1db49be15), [`d068bea`](https://github.com/assistant-ui/assistant-ui/commit/d068bea422365fe93d4a2fbb4ba2295eab75fbff), [`1e1da15`](https://github.com/assistant-ui/assistant-ui/commit/1e1da15c4376b24dede07755d24958b58a965a3b), [`7b341a2`](https://github.com/assistant-ui/assistant-ui/commit/7b341a2aaa7e0e66b23a18f2249017af65075f0f), [`b05c885`](https://github.com/assistant-ui/assistant-ui/commit/b05c8858495566319bbf7521652f41f73bb2a5ad), [`7358d7f`](https://github.com/assistant-ui/assistant-ui/commit/7358d7f2a072410b6dc990b0f0df31d6ecc0207d), [`5bccbf4`](https://github.com/assistant-ui/assistant-ui/commit/5bccbf4b6e173548a9eec630bc9b41cea5cdd7ce), [`4522748`](https://github.com/assistant-ui/assistant-ui/commit/45227481692aaca8c93a537cf635e5fc018bba97)]:
  - generative-frame@0.0.6
  - assistant-stream@0.3.52

## 0.0.4

### Patch Changes

- [#9441](https://github.com/assistant-ui/assistant-ui/pull/9441) [`d0c7f28`](https://github.com/assistant-ui/assistant-ui/commit/d0c7f28127dc602fc84bd55fea566fd971d7c327) - feat: render a card as a panel on react native, keep a pixel-sized image at its size in a row, and tell the model a card is a module, with key figures in a row and image urls taken from tool results ([@okisdev](https://github.com/okisdev))

- [#9385](https://github.com/assistant-ui/assistant-ui/pull/9385) [`c08f1fc`](https://github.com/assistant-ui/assistant-ui/commit/c08f1fc107a111309c38aa9b1008e649fcc94f4a) - feat: add `Diagram` and `Map` to the vocabulary, which render their Mermaid source and a list of linked places until a host draws them ([@okisdev](https://github.com/okisdev))

- [#9374](https://github.com/assistant-ui/assistant-ui/pull/9374) [`463644d`](https://github.com/assistant-ui/assistant-ui/commit/463644df51915717842c32c3f671d4921eca9566) - feat: add `Tabs`, `Steps`, `Timeline`, and `Citation` to the vocabulary, and a `progress` checklist mode to `CheckboxGroup` ([@okisdev](https://github.com/okisdev))

- [#9349](https://github.com/assistant-ui/assistant-ui/pull/9349) [`7945f55`](https://github.com/assistant-ui/assistant-ui/commit/7945f5580cc549cfdd667e8944b9ff4ab41c1948) - fix(generative-ui): remount a node renderer when its type changes ([@rupic-app](https://github.com/apps/rupic-app))

- [#9378](https://github.com/assistant-ui/assistant-ui/pull/9378) [`890b9c8`](https://github.com/assistant-ui/assistant-ui/commit/890b9c88e44040b84cb1f48641cff1111cdcd46b) - fix(generative-ui): keep nested controls in pressable native list rows reachable with VoiceOver and TalkBack ([@okisdev](https://github.com/okisdev))

- [#9341](https://github.com/assistant-ui/assistant-ui/pull/9341) [`3227ffc`](https://github.com/assistant-ui/assistant-ui/commit/3227ffcdd901c5a06ee4c8f437f32642f49e87c7) - Improve native Fact and Badge text contrast across themes. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9405](https://github.com/assistant-ui/assistant-ui/pull/9405) [`1abdaaa`](https://github.com/assistant-ui/assistant-ui/commit/1abdaaaa9f57f0ff8dba51ab7153b70d3a206339) - fix: accept numeric text in tabs, steps, timeline, and citations, and leave an empty citation source out of slack messages ([@okisdev](https://github.com/okisdev))

- [#9380](https://github.com/assistant-ui/assistant-ui/pull/9380) [`1f4e878`](https://github.com/assistant-ui/assistant-ui/commit/1f4e8785df34d231bdb8bb13a689165adc2c9727) - fix(generative-ui): escape model text before it reaches slack mrkdwn, so `<!channel>`, `<@user>` and `<url|label>` in model output render as plain text; caps count the escaped length and `fromSlackBlocks` decodes the entities ([@rupic-app](https://github.com/apps/rupic-app))

- [#9354](https://github.com/assistant-ui/assistant-ui/pull/9354) [`8fd311d`](https://github.com/assistant-ui/assistant-ui/commit/8fd311d3b1e73d95add5d8a75ce0496470cadc2f) - fix(generative-ui): allow numeric text props in generative UI and convert them to text in Slack and Teams output. A numeric 0 now renders in Alert, Card, and Select text, native Checkbox and Switch labels are announced, and the Teams converter now ignores built-in property names such as `constructor` in `Text.size` and `Alert.tone`. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`5113baa`](https://github.com/assistant-ui/assistant-ui/commit/5113baa64eb50e2b7be167323161bb173a19c610), [`05462a5`](https://github.com/assistant-ui/assistant-ui/commit/05462a5b9d10955f4520619f192e2378a81bfcb5), [`c5c4fdd`](https://github.com/assistant-ui/assistant-ui/commit/c5c4fddfb57aafc7ad3043d11fe1bb3cd773656b), [`7bff761`](https://github.com/assistant-ui/assistant-ui/commit/7bff761a8d2837f05ce41ca54ef8c471af03be6c), [`d30dae6`](https://github.com/assistant-ui/assistant-ui/commit/d30dae602477a50ace87710e27b06c3faf2a6e59), [`986d7cf`](https://github.com/assistant-ui/assistant-ui/commit/986d7cffa2e9cde3c262e5798de62e4b6618479c), [`1de1657`](https://github.com/assistant-ui/assistant-ui/commit/1de16572935587752628401d7928ba7bf9932010)]:
  - generative-frame@0.0.5
  - assistant-stream@0.3.51

## 0.0.3

### Patch Changes

- [#9271](https://github.com/assistant-ui/assistant-ui/pull/9271) [`e47f4df`](https://github.com/assistant-ui/assistant-ui/commit/e47f4df79c3edd76244435cb137a145ef62b682a) - fix: submit an `asForm` card through its own action in the Slack and Teams converters when its confirm footer has none ([@okisdev](https://github.com/okisdev))

- [#9301](https://github.com/assistant-ui/assistant-ui/pull/9301) [`5c61b44`](https://github.com/assistant-ui/assistant-ui/commit/5c61b4458f9dbe9adea802b73beb0035b577c771) - fix: keep a library component named `__proto__` in `toSpecCatalog`, render an `Icon` with an unknown `size` at the medium size, and page a `Carousel` where `Element.scrollBy` is missing ([@okisdev](https://github.com/okisdev))

- [#9344](https://github.com/assistant-ui/assistant-ui/pull/9344) [`11aa9e0`](https://github.com/assistant-ui/assistant-ui/commit/11aa9e077123169b357acf4ab8ee60a61a21b715) - fix(generative-ui): give a React or Vue ListViewItem row action its own button instead of wrapping nested controls in `role="button"` ([@okisdev](https://github.com/okisdev))

- [#9332](https://github.com/assistant-ui/assistant-ui/pull/9332) [`1636929`](https://github.com/assistant-ui/assistant-ui/commit/16369291970085cec4083bd9b17274338d9bb17a) - fix(generative-ui): declare the number values Text, Caption, Fact and Badge already render, and keep them in the Slack and Teams converters ([@okisdev](https://github.com/okisdev))

- [#9314](https://github.com/assistant-ui/assistant-ui/pull/9314) [`b5fd740`](https://github.com/assistant-ui/assistant-ui/commit/b5fd740e6ade360b072dd74869091b0226114719) - feat: draw the spec vocabulary with React Native components, where `@assistant-ui/generative-ui/spec` resolves to a React Native build through the `react-native` condition with `react-native` as an optional peer, and export `defaultGenerativeUILibrary` from `@assistant-ui/generative-ui/spec` ([@okisdev](https://github.com/okisdev))

- [#9272](https://github.com/assistant-ui/assistant-ui/pull/9272) [`d203be7`](https://github.com/assistant-ui/assistant-ui/commit/d203be764dce4942fbb299f7ede6342eb3df432c) - feat: let a library entry declare its spec mode `events` and `slots`, and give spec components `$slots` and a `$bindings` setter for each prop bound to state ([@okisdev](https://github.com/okisdev))

- [#9297](https://github.com/assistant-ui/assistant-ui/pull/9297) [`22bbf64`](https://github.com/assistant-ui/assistant-ui/commit/22bbf64d1955367ea607cb563ffabdf465608cae) - refactor: keep each vocabulary component's description and schema, the spec catalog shapes, and the render helpers in React-free modules, so renderers for other frameworks can share them ([@okisdev](https://github.com/okisdev))

- [#9329](https://github.com/assistant-ui/assistant-ui/pull/9329) [`8fcde98`](https://github.com/assistant-ui/assistant-ui/commit/8fcde9898c26b68b1329286f47c061d8216c769c) - chore(generative-ui): compare the shipped Vue test helper's markup without React 18's empty input value ([@okisdev](https://github.com/okisdev))

- [#9301](https://github.com/assistant-ui/assistant-ui/pull/9301) [`5c61b44`](https://github.com/assistant-ui/assistant-ui/commit/5c61b4458f9dbe9adea802b73beb0035b577c771) - feat: add `@assistant-ui/generative-ui/vue`, the vocabulary as Vue components for generative-frame's Vue spec renderer, with `vue` as an optional peer ([@okisdev](https://github.com/okisdev))

- [#9273](https://github.com/assistant-ui/assistant-ui/pull/9273) [`8e566e3`](https://github.com/assistant-ui/assistant-ui/commit/8e566e332a9035406f9d82f52b2abfea3828cacc) - fix: keep a `present` call editable on React 18 instead of locking it as an answered prompt ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`1a76908`](https://github.com/assistant-ui/assistant-ui/commit/1a76908402c56b9783f2a6b3eeff8081b94f3d78), [`afb9ad2`](https://github.com/assistant-ui/assistant-ui/commit/afb9ad2d42e4178a51eadf1ef15ad9f25be9df57), [`8b49f28`](https://github.com/assistant-ui/assistant-ui/commit/8b49f28640bcb97f10f3e5db6334e1bac4906c43), [`2b1e1f5`](https://github.com/assistant-ui/assistant-ui/commit/2b1e1f5f95cb4cca9a2d8001e1e3b1ac68e46a0f), [`409b896`](https://github.com/assistant-ui/assistant-ui/commit/409b896bcc11d5b0420cd3bc83b5463046a43558), [`984674e`](https://github.com/assistant-ui/assistant-ui/commit/984674e2e0ab454c166712900e2d225cc8bc1803), [`1881261`](https://github.com/assistant-ui/assistant-ui/commit/1881261fd5d6605cbd1256af4f7c3547d9075d48), [`a151d03`](https://github.com/assistant-ui/assistant-ui/commit/a151d031ca07b9441dcccbc9ad2b3f05970a648b)]:
  - generative-frame@0.0.4
  - assistant-stream@0.3.50

## 0.0.2

### Patch Changes

- [#9183](https://github.com/assistant-ui/assistant-ui/pull/9183) [`7e40981`](https://github.com/assistant-ui/assistant-ui/commit/7e409818675f324881bcf3d0538cc33394858c7f) - Avoid development warnings for property collisions within the shipped generative UI vocabulary. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9236](https://github.com/assistant-ui/assistant-ui/pull/9236) [`19130f0`](https://github.com/assistant-ui/assistant-ui/commit/19130f0217423e082bc89cd750e0113542b0c11f) - feat(generative-ui): add the `./spec` entry with `toSpecCatalog`, which builds generative-frame spec mode's catalog and React components from a generative UI library; it needs `generative-frame` installed ([@okisdev](https://github.com/okisdev))

- [#9180](https://github.com/assistant-ui/assistant-ui/pull/9180) [`4ec2945`](https://github.com/assistant-ui/assistant-ui/commit/4ec2945e53f67f01b35dc0395df1f91c0b9f5cf4) - fix(generative-ui): prefix console warnings with the package's own name instead of `@assistant-ui/react-generative-ui` ([@okisdev](https://github.com/okisdev))

- [#9231](https://github.com/assistant-ui/assistant-ui/pull/9231) [`d61fd6b`](https://github.com/assistant-ui/assistant-ui/commit/d61fd6b8c8bf7b25f18c5dff4d528cde884f5239) - fix(generative-ui): name the `present` schema's reserved keys `_type`, `_key`, and `_action` so Anthropic models accept the tool. Models are told the root node needs `_type` too, a complete root without a type renders the `children` it wraps, trees in either spelling render, and development builds warn about prop names Anthropic rejects. ([@okisdev](https://github.com/okisdev))

- [#9216](https://github.com/assistant-ui/assistant-ui/pull/9216) [`a8a2f91`](https://github.com/assistant-ui/assistant-ui/commit/a8a2f91f3281b58a9061df1254a905028872c431) - fix(generative-ui): offer every distinct schema of a shared present prop and drop a value for it that only another component's schema accepts ([@rupic-app](https://github.com/apps/rupic-app))

- [#9242](https://github.com/assistant-ui/assistant-ui/pull/9242) [`8443db3`](https://github.com/assistant-ui/assistant-ui/commit/8443db34577d16bdbe5a468467a36c7c41ca87a4) - fix(generative-ui): submit an `asForm` card through its own `_action` when its `confirm` footer has none ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`52e6257`](https://github.com/assistant-ui/assistant-ui/commit/52e625796b7f1cfe20f23a854c471d761c4d95e6)]:
  - generative-frame@0.0.3

## 0.0.1

### Patch Changes

- [#8446](https://github.com/assistant-ui/assistant-ui/pull/8446) [`d8a9b1b`](https://github.com/assistant-ui/assistant-ui/commit/d8a9b1b1a56ce5b6b7d2aded92f0911c342101ec) - fix: read current input values for A2UI action bindings nested in objects and arrays. ([@Kinfe123](https://github.com/Kinfe123))

- [#8937](https://github.com/assistant-ui/assistant-ui/pull/8937) [`92f2ed9`](https://github.com/assistant-ui/assistant-ui/commit/92f2ed9d1b9a66b223128a0e39b50b6e4cd53477) - fix: resolve nested A2UI action paths without losing empty property names ([@Kinfe123](https://github.com/Kinfe123))

- [#8876](https://github.com/assistant-ui/assistant-ui/pull/8876) [`287b768`](https://github.com/assistant-ui/assistant-ui/commit/287b7689572522cd24c159b22d30a0e4f736e031) - build the A2UI `present` tool call in one place: `surfaceToPresentToolCall` in `@assistant-ui/generative-ui/a2ui`, used by the AG-UI and A2A adapters ([@okisdev](https://github.com/okisdev))

- [#8916](https://github.com/assistant-ui/assistant-ui/pull/8916) [`b8b3e74`](https://github.com/assistant-ui/assistant-ui/commit/b8b3e7417165a790549f6e470f449540db99b7f1) - decode A2UI JSON pointers through one shared decoder with explicit absolute and scope-relative entry points ([@okisdev](https://github.com/okisdev))

- [#8437](https://github.com/assistant-ui/assistant-ui/pull/8437) [`48b31a9`](https://github.com/assistant-ui/assistant-ui/commit/48b31a9dea59260a26d8296b3ba79e0c7faa9a55) - fix: enable Slack single-line input action events on Enter outside forms when the input declares an action, and decode passive single-line inputs from `fromSlackBlocks` without an `$action`. ([@Kinfe123](https://github.com/Kinfe123))

- [#9082](https://github.com/assistant-ui/assistant-ui/pull/9082) [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20) - feat: mark every experimental API `@deprecated Experimental since <date>`, so editors strike it through as experimental rather than scheduled for removal; `@typescript-eslint/no-deprecated` reports these APIs too ([@okisdev](https://github.com/okisdev))

- [#9087](https://github.com/assistant-ui/assistant-ui/pull/9087) [`650942c`](https://github.com/assistant-ui/assistant-ui/commit/650942ce6da486a07dc2ab1a0f14c2a7ecc1526f) - feat: export `resolveFieldReferences` and `hasFieldReference`, so a custom component that dispatches its own `$action` can resolve `{ "$field": name }` references against its own values. `resolveFieldReferences` now keeps a reference nested deeper than 64 levels as is, matching `hasFieldReference`. ([@okisdev](https://github.com/okisdev))

- [#9127](https://github.com/assistant-ui/assistant-ui/pull/9127) [`55af03b`](https://github.com/assistant-ui/assistant-ui/commit/55af03b6e12ff70c2d046f10539636f852655fa5) - refactor(generative-ui): keep the generic vocabulary independent of A2UI internals ([@okisdev](https://github.com/okisdev))

- [#9155](https://github.com/assistant-ui/assistant-ui/pull/9155) [`7ff9ec2`](https://github.com/assistant-ui/assistant-ui/commit/7ff9ec2ec5b50de5c5f39eb4bfe087b65d0c1aea) - fix(generative-ui): ignore Safari's IME confirmation Enter in vocabulary inputs ([@okisdev](https://github.com/okisdev))

- [#9071](https://github.com/assistant-ui/assistant-ui/pull/9071) [`7a1342e`](https://github.com/assistant-ui/assistant-ui/commit/7a1342edd7849fda809161752182cc9da7c67983) - feat: initial release. the framework-neutral home of generative UI, previously published as `@assistant-ui/react-generative-ui`. the root entry is the React-free UI tree (formerly `./ir`), `./react` holds the React renderer and tools (formerly the root entry), and `./a2ui`, `./slack`, and `./teams` keep their names. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`606bc2d`](https://github.com/assistant-ui/assistant-ui/commit/606bc2d5027ed16b1108bdee6d0908a34ff0d4cd), [`c5a635a`](https://github.com/assistant-ui/assistant-ui/commit/c5a635a92f5d8335888714e245b09641cbeae0bd), [`2252059`](https://github.com/assistant-ui/assistant-ui/commit/2252059cee96c0af37934c0e16867f2de56b327c), [`2abd1e0`](https://github.com/assistant-ui/assistant-ui/commit/2abd1e03ce2a328f16422e866b97d2ce395aa129), [`2ed2043`](https://github.com/assistant-ui/assistant-ui/commit/2ed20432b5b1a13a7a8671eddc86f4d8ebfd0f68), [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20), [`01ac83d`](https://github.com/assistant-ui/assistant-ui/commit/01ac83dff50e16959ebf16556db43464e7a82ea4), [`8c32dea`](https://github.com/assistant-ui/assistant-ui/commit/8c32deae521d9e518146a04fea3a03f8d0c7f349), [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5), [`ee517fb`](https://github.com/assistant-ui/assistant-ui/commit/ee517fbcef3e9b37f4653ef50825e519f4faee4c), [`081a239`](https://github.com/assistant-ui/assistant-ui/commit/081a23960a018742e6b48a0742728518a49050a5), [`542d871`](https://github.com/assistant-ui/assistant-ui/commit/542d8710c360676d6ba6d96bac5474386a46e6a2), [`e79cdd4`](https://github.com/assistant-ui/assistant-ui/commit/e79cdd4490ebd3909d5ce90ab08b156e05f9f722), [`41344cb`](https://github.com/assistant-ui/assistant-ui/commit/41344cba68efe187ec81c02006d50fc6bc833abb), [`e8620c1`](https://github.com/assistant-ui/assistant-ui/commit/e8620c1e8af8d8de20e9fa9919e64995559d9450), [`3b7b337`](https://github.com/assistant-ui/assistant-ui/commit/3b7b3379441cc883dbf15e6caa71adfdbd498472)]:
  - assistant-stream@0.3.49
