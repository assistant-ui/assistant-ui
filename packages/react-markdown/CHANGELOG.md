# @assistant-ui/react-markdown

## 0.14.32

### Patch Changes

- [#11947](https://github.com/assistant-ui/assistant-ui/pull/11947) [`fa1f78a`](https://github.com/assistant-ui/assistant-ui/commit/fa1f78ac4c5deb61f25fdb0d007d7477040be50b) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.14.31

### Patch Changes

- [#11655](https://github.com/assistant-ui/assistant-ui/pull/11655) [`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31) - support both the 0.15 and 0.16 lines of `@assistant-ui/react`, keeping the existing minimum version for each integration. ([@okisdev](https://github.com/okisdev))

## 0.14.30

### Patch Changes

- [#11630](https://github.com/assistant-ui/assistant-ui/pull/11630) [`2292834`](https://github.com/assistant-ui/assistant-ui/commit/2292834df39db7e24debc707fbfecac61ba047e1) - refactor(react-markdown): keep Markdown line recognition separate from math preprocessing. ([@okisdev](https://github.com/okisdev))

- [#11532](https://github.com/assistant-ui/assistant-ui/pull/11532) [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#11633](https://github.com/assistant-ui/assistant-ui/pull/11633) [`921094b`](https://github.com/assistant-ui/assistant-ui/commit/921094b3e9f4c5f6af07db2f65230b0b2b22b7e2) - share the internal Markdown line scanner across the math preprocessor and streaming renderer. ([@okisdev](https://github.com/okisdev))

## 0.14.29

### Patch Changes

- [#11430](https://github.com/assistant-ui/assistant-ui/pull/11430) [`ce11019`](https://github.com/assistant-ui/assistant-ui/commit/ce110196519b668949b5d829839278cfdbb52d4e) - `MarkdownTextPrimitive` shows markdown nested deeper than 100 levels as its source text, so a message made of a few thousand `>` or list markers no longer overflows the stack while rendering and takes the whole chat down with it. ([@Yonom](https://github.com/Yonom))

- [#11430](https://github.com/assistant-ui/assistant-ui/pull/11430) [`ce11019`](https://github.com/assistant-ui/assistant-ui/commit/ce110196519b668949b5d829839278cfdbb52d4e) - Keep preprocessing linear for lines that open `\[` display math and never close it ([@Yonom](https://github.com/Yonom))

- [#11430](https://github.com/assistant-ui/assistant-ui/pull/11430) [`ce11019`](https://github.com/assistant-ui/assistant-ui/commit/ce110196519b668949b5d829839278cfdbb52d4e) - Keep the inline bracket rewrite linear on a line with many unclosed `\(` openers ([@Yonom](https://github.com/Yonom))

## 0.14.28

### Patch Changes

- [#11364](https://github.com/assistant-ui/assistant-ui/pull/11364) [`e0962a0`](https://github.com/assistant-ui/assistant-ui/commit/e0962a04f909781b8327dd6313acb72dd9fdf92b) - Speed up the `preprocess` helpers on streamed text: `escapeCurrencyDollars` copies unchanged runs in one slice instead of one character at a time, and the block scanner no longer reads index -1 of an empty array. ([@bnb](https://github.com/bnb))

- [#11322](https://github.com/assistant-ui/assistant-ui/pull/11322) [`5a103d8`](https://github.com/assistant-ui/assistant-ui/commit/5a103d80eb09a8c84c8fc9895d1c78aad1b8faf5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.14.27

### Patch Changes

- [#11199](https://github.com/assistant-ui/assistant-ui/pull/11199) [`8d723de`](https://github.com/assistant-ui/assistant-ui/commit/8d723defa469d079d663c59bff58bb5d703b8f82) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.14.26

### Patch Changes

- [#10434](https://github.com/assistant-ui/assistant-ui/pull/10434) [`78f8ddd`](https://github.com/assistant-ui/assistant-ui/commit/78f8dddb72ba71e56aab1bba66845cb907eae75d) - render a one-equation `\[...\]` or `[/math]...[/math]` display whose delimiters sit on lines of their own as display math, in every block context, instead of collapsing it to a one-line `$$...$$` that remark-math parses as inline math; a display whose delimiter shares its line with prose or a code span stays on one span ([@SiKreuz](https://github.com/SiKreuz))

## 0.14.25

### Patch Changes

- [#10317](https://github.com/assistant-ui/assistant-ui/pull/10317) [`b78c1c1`](https://github.com/assistant-ui/assistant-ui/commit/b78c1c146f91adc0cc90c6c1ed97af588fa8f99b) - Only treat a standalone `language-*` class token as the code language, so a class such as `my-language-js` no longer selects the wrong syntax highlighter. ([@lhy-dcf](https://github.com/lhy-dcf))

## 0.14.24

### Patch Changes

- [#9869](https://github.com/assistant-ui/assistant-ui/pull/9869) [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.14.23

### Patch Changes

- [#9628](https://github.com/assistant-ui/assistant-ui/pull/9628) [`7ec1c32`](https://github.com/assistant-ui/assistant-ui/commit/7ec1c32f33937629aab4ac8dab8199ebc87e3269) - fix: refresh fenced code blocks when `components.pre` or `components.code` changes ([@rupic-app](https://github.com/apps/rupic-app))

- [#9603](https://github.com/assistant-ui/assistant-ui/pull/9603) [`1dfdbcc`](https://github.com/assistant-ui/assistant-ui/commit/1dfdbccbaeced5885b10c346f638e5546f34182e) - Refresh existing fenced code blocks when their renderer overrides change. ([@rupic-app](https://github.com/apps/rupic-app))

## 0.14.22

### Patch Changes

- [#9381](https://github.com/assistant-ui/assistant-ui/pull/9381) [`deb2e77`](https://github.com/assistant-ui/assistant-ui/commit/deb2e77488b048f26d299ffda2bf7f8d9203bbc8) - fix(react-markdown): keep multiline display math in nested blockquotes and list items, preserve math after an opener-line `>`, and keep prose after a closing `\]` or `[/math]` inside its quoted list item ([@okisdev](https://github.com/okisdev))

- [#9414](https://github.com/assistant-ui/assistant-ui/pull/9414) [`1e804fc`](https://github.com/assistant-ui/assistant-ui/commit/1e804fc98f9895c855de6360bf008681e96a3d0b) - Keep multiline display math inside same-line nested list items. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9391](https://github.com/assistant-ui/assistant-ui/pull/9391) [`99c5bb2`](https://github.com/assistant-ui/assistant-ui/commit/99c5bb23bb0c4c95eaf4fffb40d5ee69aacb46e9) - fix(react-markdown): preserve repeated list and quote prefixes for display math ([@rupic-app](https://github.com/apps/rupic-app))

- [#9407](https://github.com/assistant-ui/assistant-ui/pull/9407) [`fb2b1dc`](https://github.com/assistant-ui/assistant-ui/commit/fb2b1dc1cf7b1dc64c774e46693eb47ff0390941) - fix(react-markdown): keep a second display opened on a closer's line inside its quoted list item ([@okisdev](https://github.com/okisdev))

- [#9379](https://github.com/assistant-ui/assistant-ui/pull/9379) [`bebcdf8`](https://github.com/assistant-ui/assistant-ui/commit/bebcdf843283beb01c734572113b68b8a3ff82bb) - perf(react-markdown): keep preprocessing linear for lines with many triple-backtick or tilde runs ([@okisdev](https://github.com/okisdev))

- [#9435](https://github.com/assistant-ui/assistant-ui/pull/9435) [`4a9a803`](https://github.com/assistant-ui/assistant-ui/commit/4a9a803d605516e0707a65b3bdfb08b6aac0ad09) - fix(react-markdown): keep multiline display math inside marker-only list items ([@rupic-app](https://github.com/apps/rupic-app))

- [#9417](https://github.com/assistant-ui/assistant-ui/pull/9417) [`c7dc306`](https://github.com/assistant-ui/assistant-ui/commit/c7dc3063f614b78d05b53588ee958f1343037dcb) - fix(react-markdown): keep a math tag display opened on a bracket closer's line inside its quoted list item ([@rupic-app](https://github.com/apps/rupic-app))

- [#9402](https://github.com/assistant-ui/assistant-ui/pull/9402) [`714f554`](https://github.com/assistant-ui/assistant-ui/commit/714f554c16e796edf274fd936fe96481c6d4712f) - fix(react-markdown): avoid quadratic scans on long tilde runs and display bodies ([@rupic-app](https://github.com/apps/rupic-app))

## 0.14.21

### Patch Changes

- [#9291](https://github.com/assistant-ui/assistant-ui/pull/9291) [`c925241`](https://github.com/assistant-ui/assistant-ui/commit/c92524165066e98986fe08fd865cc553cb6a5209) - fix(react-markdown): `normalizeMathDelimiters` also keeps a `$$` fence opened on a list item's marker line inside that item when a formula line starts with `+` or `-`, when the item sits in a blockquote, and when the body holds a code span ([@rupic-app](https://github.com/apps/rupic-app))

- [#9267](https://github.com/assistant-ui/assistant-ui/pull/9267) [`55fb0cb`](https://github.com/assistant-ui/assistant-ui/commit/55fb0cbda237605b2af43f934abec00c79493182) - fix(react-markdown): `normalizeMathDelimiters` keeps a `$$` fence opened on a list item's marker line, and the paragraph after it, inside that item instead of letting the body fall out of the list ([@Mohamed3nan](https://github.com/Mohamed3nan))

- [#9351](https://github.com/assistant-ui/assistant-ui/pull/9351) [`b664784`](https://github.com/assistant-ui/assistant-ui/commit/b6647843760d322574aff8cca7d5cc8e1e6e51a0) - perf(react-markdown): stop rescanning to the paragraph end for every inline code span while preprocessing ([@okisdev](https://github.com/okisdev))

- [#9331](https://github.com/assistant-ui/assistant-ui/pull/9331) [`d8251f4`](https://github.com/assistant-ui/assistant-ui/commit/d8251f4934b78a1e9cc0d82b268193b78bd53dd6) - fix(react-markdown): keep display math inside a quoted list item, rewrite a `\[...\]` display whose body holds a code span, and stop reading a list marker line inside an open `$$` block as an opener ([@okisdev](https://github.com/okisdev))

## 0.14.20

### Patch Changes

- [#8920](https://github.com/assistant-ui/assistant-ui/pull/8920) [`9ea0271`](https://github.com/assistant-ui/assistant-ui/commit/9ea02712b3e16a06dcf44e060fc0212fbd113b6a) - fix `escapeCurrencyDollars`, `normalizeMathDelimiters`, `rewriteLatexBracketDelimiters` and `rewriteCustomMathTags` rewriting text inside indented code blocks. ([@akhil9tiet](https://github.com/akhil9tiet))

- [#8771](https://github.com/assistant-ui/assistant-ui/pull/8771) [`c306b56`](https://github.com/assistant-ui/assistant-ui/commit/c306b56a1f2957d201ea9d3e6ce14287849963b3) - avoid serializing unchanged Markdown nodes during streaming comparisons. ([@Arthur031221](https://github.com/Arthur031221))

- [#8875](https://github.com/assistant-ui/assistant-ui/pull/8875) [`3aff80b`](https://github.com/assistant-ui/assistant-ui/commit/3aff80bcd2b0579ba4bc0deee0e8998c96b0c216) - serve the preprocess helpers from one source: `@assistant-ui/react-markdown/preprocess` is a new subpath, and `@assistant-ui/react-streamdown` re-exports the same functions instead of carrying a copy ([@okisdev](https://github.com/okisdev))

- [#8833](https://github.com/assistant-ui/assistant-ui/pull/8833) [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#9089](https://github.com/assistant-ui/assistant-ui/pull/9089) [`ce74db7`](https://github.com/assistant-ui/assistant-ui/commit/ce74db795727b1d68c7cc3b0ccdec40a22f15bd2) - feat(react-markdown): export `memoizeMarkdownComponents` as a stable API, keeping `unstable_memoizeMarkdownComponents` as a deprecated alias ([@okisdev](https://github.com/okisdev))

- [#9025](https://github.com/assistant-ui/assistant-ui/pull/9025) [`c46e1a2`](https://github.com/assistant-ui/assistant-ui/commit/c46e1a2a321f5839403d9045dffc1867d5c7cb81) - fix: a lone backtick no longer pairs with a code span in a later list item, heading or blockquote, so the preprocess helpers leave that code span's `$` and `\(...\)` as written; headings, thematic breaks and HTML blocks inside nested list items are recognized the same way ([@Tunaycel](https://github.com/Tunaycel))

## 0.14.19

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.14.18

### Patch Changes

- [#8562](https://github.com/assistant-ui/assistant-ui/pull/8562) [`b48b05d`](https://github.com/assistant-ui/assistant-ui/commit/b48b05d05b9714e71453435712552eac40ed76f3) - preserve currency and math delimiters inside html blocks during preprocessing. ([@okisdev](https://github.com/okisdev))

## 0.14.17

### Patch Changes

- [#8039](https://github.com/assistant-ui/assistant-ui/pull/8039) [`41ec387`](https://github.com/assistant-ui/assistant-ui/commit/41ec38783a0a1ed60bf60faae7bf466ac37475e0) - fix(markdown): end quoted code fences and `$$` blocks where their own blockquote ends, so a deeper `>` line no longer closes one early and a blank or shallower line no longer leaves one open ([@rupic-app](https://github.com/apps/rupic-app))

## 0.14.16

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7522](https://github.com/assistant-ui/assistant-ui/pull/7522) [`5f6b4a8`](https://github.com/assistant-ui/assistant-ui/commit/5f6b4a8a62a9ed693ac83f58ce364809c8dfba92) - fix(react-markdown): stop `preprocess` from restarting smooth streaming when a rewrite changes already-revealed text ([@Kinfe123](https://github.com/Kinfe123))

## 0.14.15

### Patch Changes

- [#6987](https://github.com/assistant-ui/assistant-ui/pull/6987) [`b8c5e68`](https://github.com/assistant-ui/assistant-ui/commit/b8c5e68298a81ff6c9c99b504bc57479c5dd4f05) - fix: compare arrays with indexed loops so sparse-array holes cannot read as equal; a sparse suggestions list now compacts to a dense one before it reaches the per-suggestion lookup ([@Kinfe123](https://github.com/Kinfe123))

- [#6873](https://github.com/assistant-ui/assistant-ui/pull/6873) [`2590b3f`](https://github.com/assistant-ui/assistant-ui/commit/2590b3f7691656f8044c765b0c9eb286d27a755c) - fix: read tilde fences in the currency walker, and end an unclosed fence with its blockquote instead of the rest of the input ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6807](https://github.com/assistant-ui/assistant-ui/pull/6807) [`9d218b3`](https://github.com/assistant-ui/assistant-ui/commit/9d218b33513eb0b71f9854604bda72a833bc071e) - fix: keep a fenced display body inside the list item or blockquote it was written in ([@okisdev](https://github.com/okisdev))
  
  giving the `$$` markers their own lines put them at the root column, which ends the container the math was written inside: an equation in a list item rendered as a sibling of the list. the markers now carry the prefix of the line the match opened on and the body is aligned to it, and that line is read from the original text so a code span earlier on it cannot truncate it.

- [#6807](https://github.com/assistant-ui/assistant-ui/pull/6807) [`9d218b3`](https://github.com/assistant-ui/assistant-ui/commit/9d218b33513eb0b71f9854604bda72a833bc071e) - perf: parse once per token with `defer` on ([@okisdev](https://github.com/okisdev))
  
  the deferred path rendered the previous text at normal priority and the new text in the deferred pass, and react-markdown parses the whole accumulated text on every render, so a token cost two full parses. the renderer is memoized, which turns the urgent pass into a bail-out because that text was parsed on the previous commit. a caller's inline `remarkPlugins` array no longer defeats the memo.

- [#6810](https://github.com/assistant-ui/assistant-ui/pull/6810) [`910bab3`](https://github.com/assistant-ui/assistant-ui/commit/910bab3c33f9052e69868626f239fa7e8f721498) - fix: read a backtick run as a fence only when it starts a line, so an info string no longer closes a fenced block ([@rupic-app](https://github.com/apps/rupic-app))

- [#6897](https://github.com/assistant-ui/assistant-ui/pull/6897) [`11678cb`](https://github.com/assistant-ui/assistant-ui/commit/11678cbfc809078ca0c3e86f76e185f57df320e1) - fix: preserve rehype plugin markup in code blocks and pass the complete code text to code headers in both Markdown renderers. ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6919](https://github.com/assistant-ui/assistant-ui/pull/6919) [`caa643f`](https://github.com/assistant-ui/assistant-ui/commit/caa643f88ab34c860abc76bff863c638664f08f1) - fix: preserve currency and math inside indented tilde fences ([@rupic-app](https://github.com/apps/rupic-app))

## 0.14.14

### Patch Changes

- [#6732](https://github.com/assistant-ui/assistant-ui/pull/6732) [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59) - fix: stop bracket-delimited math from swallowing the rest of the message ([@okisdev](https://github.com/okisdev))

- [#6732](https://github.com/assistant-ui/assistant-ui/pull/6732) [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59) - fix: keep code spans and fences inert when normalizing math delimiters ([@okisdev](https://github.com/okisdev))

- [#6732](https://github.com/assistant-ui/assistant-ui/pull/6732) [`8c33c29`](https://github.com/assistant-ui/assistant-ui/commit/8c33c29b87b16af91d4eb0c7804a8e03c70f6d59) - fix: stop charging every streamed token a second render pass when `defer` is off ([@okisdev](https://github.com/okisdev))

## 0.14.13

### Patch Changes

- [#6214](https://github.com/assistant-ui/assistant-ui/pull/6214) [`6dcd69f`](https://github.com/assistant-ui/assistant-ui/commit/6dcd69f8f743b156e4733dcc2d4819c6f7891804) - fix: compare componentsByLanguage structurally so inline objects keep code-block memoization ([@Kinfe123](https://github.com/Kinfe123))

- [#6212](https://github.com/assistant-ui/assistant-ui/pull/6212) [`0fa835c`](https://github.com/assistant-ui/assistant-ui/commit/0fa835cf4abc38eddcb2e6fa998a8c14b3299f50) - fix: keep the pre element for raw pre blocks without a code child ([@Kinfe123](https://github.com/Kinfe123))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6449](https://github.com/assistant-ui/assistant-ui/pull/6449) [`e818d4a`](https://github.com/assistant-ui/assistant-ui/commit/e818d4a8e84d671172545cc03048a3c4f5c9cd64) - refactor: single-source the code-fence contract on a react-markdown subpath. the CodeHeader/SyntaxHighlighter prop types, the by-language override entry, and the language-class parser now live in @assistant-ui/react-markdown/code-fence; react-streamdown re-exports the types from there instead of keeping structurally compatible copies. @types/hast moves to dependencies in both packages so the published declarations reference hast by name instead of a broken store-relative path. ([@okisdev](https://github.com/okisdev))

## 0.14.12

### Patch Changes

- [#6160](https://github.com/assistant-ui/assistant-ui/pull/6160) [`235fa59`](https://github.com/assistant-ui/assistant-ui/commit/235fa598a99f33170bb1e69c99c96fdb2bd643fc) - fix: preserve currency inside one- and two-backtick code spans that contain longer backtick runs ([@okisdev](https://github.com/okisdev))

## 0.14.11

### Patch Changes

- [#5674](https://github.com/assistant-ui/assistant-ui/pull/5674) [`3461ab3`](https://github.com/assistant-ui/assistant-ui/commit/3461ab3a81285c3142a83b5c9fa5fcb61abb3333) - fix: pass the raw fence language to custom highlighters instead of "unknown" ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.14.10

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.14.9

### Patch Changes

- [#5673](https://github.com/assistant-ui/assistant-ui/pull/5673) [`db419ca`](https://github.com/assistant-ui/assistant-ui/commit/db419ca2d8fe24e63e668c78ede5cf1c6791208d) - fix: extract full fence language for ids with non-word characters (c++, objective-c, f#) ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.14.8

### Patch Changes

- Updated dependencies [[`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321), [`2f5d0d4`](https://github.com/assistant-ui/assistant-ui/commit/2f5d0d441caf6a152bf4eef13566a2f9a161541c)]:
  - @assistant-ui/react@0.15.0

## 0.14.7

### Patch Changes

- [#5160](https://github.com/assistant-ui/assistant-ui/pull/5160) [`1999b21`](https://github.com/assistant-ui/assistant-ui/commit/1999b218dfcab245f14549ca7d39f6756f51ee6b) - fix: keep inline math that opens with a digit out of currency escaping ([@SiKreuz](https://github.com/SiKreuz))

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.14.6

### Patch Changes

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4887](https://github.com/assistant-ui/assistant-ui/pull/4887) [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.14.5

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.14.4

### Patch Changes

- [#4408](https://github.com/assistant-ui/assistant-ui/pull/4408) [`b6016d1`](https://github.com/assistant-ui/assistant-ui/commit/b6016d1d3dd98ee9c3d3e7ee6ff1fa818a225abb) - feat: export math-delimiter preprocess helpers for the markdown text primitives ([@okisdev](https://github.com/okisdev))

  adds `normalizeMathDelimiters`, `rewriteLatexBracketDelimiters`, `rewriteCustomMathTags`, and `escapeCurrencyDollars` so you can pass them to the `preprocess` prop instead of copy-pasting a regex blob. they rewrite the `\(...\)` / `\[...\]` brackets and `[/math]` / `[/inline]` tags that models emit to the `$...$` / `$$...$$` form remark-math parses, and escape `$5`-style currency so single-dollar math doesn't eat it.

## 0.14.3

### Patch Changes

- [#4348](https://github.com/assistant-ui/assistant-ui/pull/4348) [`5ca6558`](https://github.com/assistant-ui/assistant-ui/commit/5ca655858351dc7ad852ef4bc8292aa74d90e174) - feat: opt-in `defer` prop on the markdown text primitives ([@okisdev](https://github.com/okisdev))

  `StreamdownTextPrimitive` and `MarkdownTextPrimitive` accept a `defer` flag that routes the streamed text through `useDeferredValue`, so re-parsing the growing message runs at a lower priority and typing/scrolling stay responsive while a long message streams in. intermediate streaming states may be skipped under load; the final text always renders. default off; the shadcn kit's markdown-text turns it on.

- [#4350](https://github.com/assistant-ui/assistant-ui/pull/4350) [`42fd04f`](https://github.com/assistant-ui/assistant-ui/commit/42fd04f0b1012a1bee153a50639f1286ca9a4fbe) - feat: public, tunable `useSmooth` ([@okisdev](https://github.com/okisdev))

  `useSmooth` and a new `SmoothOptions` type are now exported from `@assistant-ui/react` (previously internal-only with a hard-coded reveal rate). the `smooth` prop on `MessagePartPrimitive.Text` and `MarkdownTextPrimitive` widens to `boolean | SmoothOptions`, with `drainMs` (backlog drain target, default 250), `maxCharIntervalMs` (slowest reveal interval, default 5), and `maxCharsPerFrame` (per-frame cap, default unlimited). the hook also now preserves the part type for reasoning parts instead of always returning `type: "text"`. react-markdown's `@assistant-ui/react` peer floor moves to the release that ships `SmoothOptions`.

## 0.14.2

### Patch Changes

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.14.1

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`b02b701`](https://github.com/assistant-ui/assistant-ui/commit/b02b7012cff158b4e73b82503b9ea90638b7398d), [`0a0c306`](https://github.com/assistant-ui/assistant-ui/commit/0a0c306286598ea885b046a1dfb85016f720051c), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154), [`f2ec01c`](https://github.com/assistant-ui/assistant-ui/commit/f2ec01ce0f01317a8444b779d88f9b6a26d691c5)]:
  - @assistant-ui/react@0.14.8

## 0.14.0

### Patch Changes

- Updated dependencies [[`040d469`](https://github.com/assistant-ui/assistant-ui/commit/040d469acfcf782de6fc188c646dfd8732d27088)]:
  - @assistant-ui/react@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [[`801b9a6`](https://github.com/assistant-ui/assistant-ui/commit/801b9a68d9c7c70ab15ca53842d0df6adacb7b86), [`7098bab`](https://github.com/assistant-ui/assistant-ui/commit/7098bab4c67fbd507c3fad746ef130daa01b3fd6), [`aa6e071`](https://github.com/assistant-ui/assistant-ui/commit/aa6e071fdd6ea832c5aff3f6cf817b2e3eb6ceb0), [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94), [`df7eb3e`](https://github.com/assistant-ui/assistant-ui/commit/df7eb3eee6beeac72d3220707cf4660adf932586), [`f4a693e`](https://github.com/assistant-ui/assistant-ui/commit/f4a693ec1898f6ed0b81be47512fe51fd93a2de8), [`d864d07`](https://github.com/assistant-ui/assistant-ui/commit/d864d0709d9db5f8e042e62cf1f40669f087ba68)]:
  - @assistant-ui/react@0.13.0

## 0.12.11

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6), [`c56f98f`](https://github.com/assistant-ui/assistant-ui/commit/c56f98f5759e710281fc57b343b41af102914f1a), [`9aa5410`](https://github.com/assistant-ui/assistant-ui/commit/9aa54107fc76509830309bb5e2c74984408b97fe), [`a1f84ae`](https://github.com/assistant-ui/assistant-ui/commit/a1f84ae7b7782be19a25369905171de997f327ac), [`b4fde97`](https://github.com/assistant-ui/assistant-ui/commit/b4fde97355b51ed7a35401eeed0e5f5943a51150), [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063), [`17958c9`](https://github.com/assistant-ui/assistant-ui/commit/17958c9234ccc42394260125df54d897c06a47fd), [`477fa8a`](https://github.com/assistant-ui/assistant-ui/commit/477fa8a4c94d8922f5639dac8888fc55926f36cd)]:
  - @assistant-ui/react@0.12.26

## 0.12.10

### Patch Changes

- 1083599: fix: add "style" export condition for CSS entries so Tailwind CSS v4 `@import` can resolve packages

## 0.12.9

### Patch Changes

- c988db8: chore: update dependencies
- Updated dependencies [c988db8]
  - @assistant-ui/react@0.12.25

## 0.12.8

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

## 0.12.7

### Patch Changes

- 52403c3: chore: update dependencies
- Updated dependencies [3227e71]
- Updated dependencies [52403c3]
  - @assistant-ui/react@0.12.21

## 0.12.6

### Patch Changes

- 349f3c7: chore: update deps
- Updated dependencies [1ed9867]
- Updated dependencies [427ffaa]
- Updated dependencies [349f3c7]
- Updated dependencies [02614aa]
- Updated dependencies [642bcda]
  - @assistant-ui/react@0.12.18

## 0.12.5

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

## 0.12.4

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

## 0.12.3

### Patch Changes

- a088518: chore: update dependencies
- Updated dependencies [a088518]
- Updated dependencies [d8122cc]
  - @assistant-ui/react@0.12.9

## 0.12.2

### Patch Changes

- d45b893: chore: update dependencies
- Updated dependencies [d45b893]
- Updated dependencies [fe71bfc]
  - @assistant-ui/react@0.12.5

## 0.12.1

### Patch Changes

- 605d825: chore: update dependencies
- Updated dependencies [1ea3e28]
- Updated dependencies [8cbf686]
- Updated dependencies [a8be364]
- Updated dependencies [605d825]
  - @assistant-ui/react@0.12.2

## 0.11.10

### Patch Changes

- 3719567: chore: update deps
- Updated dependencies [3719567]
  - @assistant-ui/react@0.11.58

## 0.11.9

### Patch Changes

- 57bd207: chore: update dependencies
- cce009d: chore: use tsc for building packages
- Updated dependencies [57bd207]
- Updated dependencies [cce009d]
  - @assistant-ui/react@0.11.53

## 0.11.8

### Patch Changes

- e8ea57b: chore: update deps
- Updated dependencies [bae3aa2]
- Updated dependencies [e8ea57b]
  - @assistant-ui/react@0.11.50

## 0.11.7

### Patch Changes

- 01c31fe: chore: update dependencies
- Updated dependencies [ba26b22]
- Updated dependencies [d169e4f]
- Updated dependencies [da9f8a6]
- Updated dependencies [01c31fe]
  - @assistant-ui/react@0.11.48

## 0.11.6

### Patch Changes

- ec662cd: chore: update dependencies
- Updated dependencies [ec662cd]
  - @assistant-ui/react@0.11.45

## 0.11.5

### Patch Changes

- 2c33091: chore: update deps
- Updated dependencies [2c33091]
  - @assistant-ui/react@0.11.40

## 0.11.4

### Patch Changes

- 2fc7e99: chore: update deps
- Updated dependencies [3ab9484]
- Updated dependencies [7a88ead]
- Updated dependencies [81b581f]
- Updated dependencies [2fc7e99]
  - @assistant-ui/react@0.11.36

## 0.11.3

### Patch Changes

- 953db24: chore: update deps
- Updated dependencies [953db24]
- Updated dependencies
  - @assistant-ui/react@0.11.34

## 0.11.2

### Patch Changes

- chore: update deps
- Updated dependencies
  - @assistant-ui/react@0.11.31

## 0.11.1

### Patch Changes

- e6a46e4: chore: update deps
- Updated dependencies [e6a46e4]
  - @assistant-ui/react@0.11.27

## 0.11.0

### Patch Changes

- Updated dependencies [39ac2f3]
- Updated dependencies [5437dbe]
  - @assistant-ui/react@0.11.0

## 0.10.9

### Patch Changes

- 12e0a77: chore: update deps
- Updated dependencies [12e0a77]
  - @assistant-ui/react@0.10.42

## 0.10.8

### Patch Changes

- 1d57e30: Add `preprocess` prop to allow processing raw text before markdown processing
- Updated dependencies [ed78407]
- Updated dependencies [77ce337]
- Updated dependencies [f59959e]
  - @assistant-ui/react@0.10.36

## 0.10.7

### Patch Changes

- 0f063e0: chore: update dependencies
- Updated dependencies [0f063e0]
- Updated dependencies [5d8b074]
  - @assistant-ui/react@0.10.34

## 0.10.6

### Patch Changes

- 65b3ff1: chore: update deps
- bc9f0c5: fix: improve memoization for markdown components
- Updated dependencies [65b3ff1]
- Updated dependencies [2731323]
- Updated dependencies [308afff]
- Updated dependencies [cc9f567]
- Updated dependencies [c380f37]
  - @assistant-ui/react@0.10.25

## 0.10.5

### Patch Changes

- 644abb8: chore: update deps
- Updated dependencies [b65e354]
- Updated dependencies [8eda24b]
- Updated dependencies [644abb8]
  - @assistant-ui/react@0.10.24

## 0.10.4

### Patch Changes

- chore: update deps
- Updated dependencies
  - @assistant-ui/react@0.10.12

## 0.10.3

### Patch Changes

- 98a680e: chore: update deps
- Updated dependencies [98a680e]
- Updated dependencies [98a680e]
  - @assistant-ui/react@0.10.4

## 0.10.2

### Patch Changes

- fix: ESM without bundler compat
- Updated dependencies
  - @assistant-ui/react@0.10.2

## 0.10.1

### Patch Changes

- fix: correctly include Typescript declarations
- Updated dependencies
  - @assistant-ui/react@0.10.1

## 0.10.0

### Patch Changes

- 557c3f7: build: drop CJS builds
- Updated dependencies [557c3f7]
  - @assistant-ui/react@0.9.7

## 0.9.3

### Patch Changes

- chore: update deps
- Updated dependencies
  - @assistant-ui/react@0.9.6

## 0.9.2

### Patch Changes

- b9c731a: chore: update dependencies
- Updated dependencies [62c2af7]
- Updated dependencies [b9c731a]
  - @assistant-ui/react@0.9.3

## 0.9.1

### Patch Changes

- chore: update deps
- Updated dependencies
  - @assistant-ui/react@0.9.1

## 0.9.0

### Patch Changes

- afae5c9: refactor!: drop deprecated by_language option
- Updated dependencies [afae5c9]
  - @assistant-ui/react@0.8.21

## 0.8.1

### Patch Changes

- 39aecd7: chore: update dependencies
- Updated dependencies [a22bc7a]
- Updated dependencies [39aecd7]
  - @assistant-ui/react@0.8.18

## 0.7.21

### Patch Changes

- 7df4eef: fix: code block memoization
- Updated dependencies [a36fd9e]
  - @assistant-ui/react@0.7.88

## 0.7.20

### Patch Changes

- 87fa024: fix: remove tailwind from peerdeps
- Updated dependencies [87fa024]
  - @assistant-ui/react@0.7.75

## 0.7.19

### Patch Changes

- df35010: feat: use aui-md and data-status for dot animation
- Updated dependencies [61f278b]
  - @assistant-ui/react@0.7.74

## 0.7.18

### Patch Changes

- 72e66db: chore: update dependencies
- Updated dependencies [72e66db]
  - @assistant-ui/react@0.7.71

## 0.7.17

### Patch Changes

- d35e72a: fix: missing "use client" directives

## 0.7.16

### Patch Changes

- 6703842: feat: codemod to migrate to @assistant-ui/react-ui
- Updated dependencies [6703842]
- Updated dependencies [79f7120]
  - @assistant-ui/react@0.7.64

## 0.7.15

### Patch Changes

- 7e5f127: fix: useSmooth unnecessary re-renders
- Updated dependencies [7e5f127]
  - @assistant-ui/react@0.7.62

## 0.7.14

### Patch Changes

- 4506653: feat: memoizeMarkdownComponents

## 0.7.13

### Patch Changes

- 90f6fee: fix: styles/dot.css import support

## 0.7.12

### Patch Changes

- 7345713: feat: add /styles/dot.css
- Updated dependencies [bd78a70]
- Updated dependencies [9ea8100]
  - @assistant-ui/react@0.7.61

## 0.7.11

### Patch Changes

- 22272e6: chore: update dependencies
- Updated dependencies [0979334]
- Updated dependencies [22272e6]
  - @assistant-ui/react@0.7.39

## 0.7.10

### Patch Changes

- 345f3d5: chore: update dependencies
- Updated dependencies [345f3d5]
- Updated dependencies [345f3d5]
- Updated dependencies [2846559]
  - @assistant-ui/react@0.7.35

## 0.7.9

### Patch Changes

- 4c2bf58: chore: update dependencies
- Updated dependencies [9a3dc93]
- Updated dependencies [4c2bf58]
  - @assistant-ui/react@0.7.34

## 0.7.8

### Patch Changes

- 982a6a2: chore: update dependencies
- Updated dependencies [982a6a2]
  - @assistant-ui/react@0.7.30

## 0.7.7

### Patch Changes

- ec3b8cc: chore: update dependencies
- Updated dependencies [ec3b8cc]
  - @assistant-ui/react@0.7.19

## 0.7.6

### Patch Changes

- ee77267: fix: react warning about unsupported prop
- 3214b18: fix: MarkdownText smooth prop not working
- Updated dependencies [1b16dce]
- Updated dependencies [b0f309a]
  - @assistant-ui/react@0.7.18

## 0.7.5

### Patch Changes

- 4c54273: chore: update dependencies
- 4c54273: refactor: rename components.by_language to componentsByLanguage for react 19 types compat
- Updated dependencies [4c54273]
- Updated dependencies [4c54273]
  - @assistant-ui/react@0.7.12

## 0.7.4

### Patch Changes

- 2276e57: fix: cjs builds
- Updated dependencies [2276e57]
- Updated dependencies [e8752ac]
  - @assistant-ui/react@0.7.9

## 0.7.3

### Patch Changes

- 2112ce8: chore: update dependencies
- Updated dependencies [589d37b]
- Updated dependencies [2112ce8]
  - @assistant-ui/react@0.7.8

## 0.7.2

### Patch Changes

- 933b8c0: chore: update deps
- Updated dependencies [933b8c0]
- Updated dependencies [09a2a38]
  - @assistant-ui/react@0.7.6

## 0.7.1

### Patch Changes

- c59d8b5: chore: update dependencies
- Updated dependencies [c59d8b5]
  - @assistant-ui/react@0.7.5

## 0.7.0

### Patch Changes

- Updated dependencies [c6e886b]
- Updated dependencies [2912fda]
  - @assistant-ui/react@0.7.0

## 0.2.27

### Patch Changes

- 1ada091: chore: update deps
- Updated dependencies [cdcfe1e]
- Updated dependencies [cdcfe1e]
- Updated dependencies [94feab2]
- Updated dependencies [472c548]
- Updated dependencies [14da684]
- Updated dependencies [1ada091]
  - @assistant-ui/react@0.5.99

## 0.2.26

### Patch Changes

- ff5b86c: build: refactor build script into @assistant-ui/tsbuildutils
- ff5b86c: fix: better ESM compatibility
- ff5b86c: chore: update deps
- Updated dependencies [ff5b86c]
- Updated dependencies [ff5b86c]
- Updated dependencies [ff5b86c]
  - @assistant-ui/react@0.5.98

## 0.2.25

### Patch Changes

- fix: include generated css files in bundle
- Updated dependencies
  - @assistant-ui/react@0.5.95

## 0.2.24

### Patch Changes

- fix: correctly include types

## 0.2.23

### Patch Changes

- d2375cd: build: disable bundling in UI package releases
- Updated dependencies [d2375cd]
  - @assistant-ui/react@0.5.93

## 0.2.22

### Patch Changes

- feat: use separate classes for markdown elements, drop aui-md-root class

## 0.2.21

### Patch Changes

- 56f80fa: fix: tailwind plugin turbopack interop
- Updated dependencies [56f80fa]
  - @assistant-ui/react@0.5.91

## 0.2.20

### Patch Changes

- fb32e61: chore: update deps
- fb32e61: feat: react-19 support
- Updated dependencies [2090544]
- Updated dependencies [be04b5b]
- Updated dependencies [2090544]
- Updated dependencies [fb32e61]
- Updated dependencies [fb32e61]
  - @assistant-ui/react@0.5.90

## 0.2.19

### Patch Changes

- fb46305: chore: update dependencies
- Updated dependencies [fb46305]
- Updated dependencies [e225116]
- Updated dependencies [0ff22a7]
- Updated dependencies [378ee99]
- Updated dependencies [378ee99]
  - @assistant-ui/react@0.5.73

## 0.2.18

### Patch Changes

- d8bd40b: chore: update dependencies
- Updated dependencies [96b9d1f]
- Updated dependencies [9fd85da]
- Updated dependencies [d8bd40b]
- Updated dependencies [42156cf]
  - @assistant-ui/react@0.5.68

## 0.2.17

### Patch Changes

- 27208fb: fix: only include "use client" banner in ESM builds
- Updated dependencies [27208fb]
  - @assistant-ui/react@0.5.65

## 0.2.16

### Patch Changes

- ed24305: fix: add newline after "use client" for .js builds
- Updated dependencies [ed24305]
  - @assistant-ui/react@0.5.64

## 0.2.15

### Patch Changes

- c438773: feat: allow disabling ComposerInput keyboard shortcuts
- e1ae3d0: chore: update dependencies
- Updated dependencies [c438773]
- Updated dependencies [e1ae3d0]
  - @assistant-ui/react@0.5.63

## 0.2.14

### Patch Changes

- 155d6e7: chore: update dependencies
- Updated dependencies [926dce5]
- Updated dependencies [155d6e7]
- Updated dependencies [f80226f]
  - @assistant-ui/react@0.5.60

## 0.2.13

### Patch Changes

- c348553: chore: update dependencies
- Updated dependencies [0f99aa6]
- Updated dependencies [c348553]
  - @assistant-ui/react@0.5.54

## 0.2.12

### Patch Changes

- 04f6fc8: chore: update deps
- Updated dependencies [04f6fc8]
  - @assistant-ui/react@0.5.50

## 0.2.11

### Patch Changes

- 554a423: chore: update deps
- Updated dependencies [554a423]
  - @assistant-ui/react@0.5.38

## 0.2.10

### Patch Changes

- 556001f: chore: update deps
- Updated dependencies [556001f]
- Updated dependencies [556001f]
  - @assistant-ui/react@0.5.29

## 0.2.9

### Patch Changes

- 9a55735: chore: update deps
- Updated dependencies [915b5b7]
- Updated dependencies [9a55735]
  - @assistant-ui/react@0.5.28

## 0.2.8

### Patch Changes

- dbf1042: chore: update deps
- Updated dependencies [dbf1042]
- Updated dependencies [dbf1042]
  - @assistant-ui/react@0.5.27

## 0.2.7

### Patch Changes

- 134d39e: fix: undo moving internal utilities to /react/internal
- Updated dependencies [134d39e]
  - @assistant-ui/react@0.5.22

## 0.2.6

### Patch Changes

- de04d92: feat: loading status & smooth streaming interop
- 3cc67f2: refactor: move internal utilities to @assistant-ui/react/internal
- Updated dependencies [de04d92]
- Updated dependencies [3cc67f2]
  - @assistant-ui/react@0.5.20

## 0.2.5

### Patch Changes

- 5114a8f: feat: useIsMarkdownCodeBlock hook

## 0.2.4

### Patch Changes

- 6fdbf47: feat: by_language API
- 6fdbf47: fix: handle non-string code content

## 0.2.3

### Patch Changes

- a216fbf: chore: update deps
- Updated dependencies [a216fbf]
  - @assistant-ui/react@0.5.9

## 0.2.2

### Patch Changes

- 2d7a8bd: fix: markdown loading indicator
- Updated dependencies [2d7a8bd]
- Updated dependencies [2d7a8bd]
- Updated dependencies [2d7a8bd]
  - @assistant-ui/react@0.5.2

## 0.2.1

### Patch Changes

- ee38c0c: feat: message status v2
- 2baa898: chore: v5
- Updated dependencies [ee38c0c]
- Updated dependencies [ee38c0c]
- Updated dependencies [2baa898]
  - @assistant-ui/react@0.5.1

## 0.1.2

### Patch Changes

- 0bc5d9f: feat(markdown): usage without tailwindcss
- Updated dependencies [bc77b4f]
- Updated dependencies [e220617]
  - @assistant-ui/react@0.4.6

## 0.1.1

### Patch Changes

- 998081b: fix: reduce specificity of built-in CSS styles
- Updated dependencies [998081b]
  - @assistant-ui/react@0.4.4

## 0.1.0

### Patch Changes

- e0e51cf: feat: add styled UI components
- Updated dependencies [e0e51cf]
- Updated dependencies [c7ba6a2]
- Updated dependencies [e0e51cf]
- Updated dependencies [e0e51cf]
- Updated dependencies [679cd54]
  - @assistant-ui/react@0.4.0

## 0.0.5

### Patch Changes

- ef25706: feat: Code Header and Syntax Highlighter support
- Updated dependencies [ef25706]
  - @assistant-ui/react@0.3.5

## 0.0.4

### Patch Changes

- 1a8919b: feat: smooth text streaming
- Updated dependencies [1a8919b]
  - @assistant-ui/react@0.3.2

## 0.0.3

### Patch Changes

- export `MarkdownTextPrimitiveProps`

## 0.0.2

### Patch Changes

- Updated dependencies [3dd7384]
- Updated dependencies [23f474e]
- Updated dependencies [5b68f4a]
  - @assistant-ui/react@0.3.0

## 0.0.1

### Patch Changes

- Updated dependencies [de20b1c]
- Updated dependencies [2ab2cab]
  - @assistant-ui/react@0.2.0
