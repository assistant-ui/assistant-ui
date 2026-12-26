# @assistant-ui/trajectory

## 0.1.5

### Patch Changes

- [#11645](https://github.com/assistant-ui/assistant-ui/pull/11645) [`586aaa3`](https://github.com/assistant-ui/assistant-ui/commit/586aaa3a902e07c2b33f2af80f9f17bcb97c7b73) - fix(trajectory): use the recorded execution start for OpenCode 2 tools so their durations exclude the wait before execution. ([@jlapenna](https://github.com/jlapenna))

## 0.1.4

### Patch Changes

- [#11532](https://github.com/assistant-ui/assistant-ui/pull/11532) [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#11582](https://github.com/assistant-ui/assistant-ui/pull/11582) [`03be013`](https://github.com/assistant-ui/assistant-ui/commit/03be013fed60aaab7c58f7f87bd16b045ac84158) - fix(trajectory): ignores non-object JSON lines in antigravity.summarize ([@nawazish2](https://github.com/nawazish2))

- [#11601](https://github.com/assistant-ui/assistant-ui/pull/11601) [`50899e8`](https://github.com/assistant-ui/assistant-ui/commit/50899e8b6ab6a594b655f6b8102337d8a324dee7) - feat(trajectory): import OpenCode session exports with `fromOpenCode`. `TREE_VERSION` is now 3 so cached transcripts pick up OpenCode file paths and edit diffs. ([@okisdev](https://github.com/okisdev))

- [#11613](https://github.com/assistant-ui/assistant-ui/pull/11613) [`21a6791`](https://github.com/assistant-ui/assistant-ui/commit/21a6791decfac35b21a8c70eb3496ce98aadf137) - fix(trajectory): render shell command content with valid button markup and show zero byte counts for stderr redirects. split transcript rendering and tree conversion into focused modules. ([@okisdev](https://github.com/okisdev))

- [#11608](https://github.com/assistant-ui/assistant-ui/pull/11608) [`7f9c311`](https://github.com/assistant-ui/assistant-ui/commit/7f9c3119eb3497b78cf47ac20de691fc9425b8dc) - fix(trajectory): update calls in a streamed transcript when a later task notification or skill message adds to them, with `createTranscriptSource` (`/tree`). `foldLines` (`/convert`) reads a growing log and replays it on rewinds, and finishing a trajectory takes one pass over its steps. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`6898117`](https://github.com/assistant-ui/assistant-ui/commit/689811732663a774653c9a552235bfe775eff2f4), [`18a7934`](https://github.com/assistant-ui/assistant-ui/commit/18a793489a12886f622a3fd47abc83891b3efa20), [`fe05461`](https://github.com/assistant-ui/assistant-ui/commit/fe05461a2eabe7a5c664c2d23d40048407b22b92)]:
  - cmdfold@0.2.3
  - unist-util-statepatch@0.1.1

## 0.1.3

### Patch Changes

- [#11505](https://github.com/assistant-ui/assistant-ui/pull/11505) [`76aca16`](https://github.com/assistant-ui/assistant-ui/commit/76aca16348b3baf7e1e0869636002754ba0140cb) - feat: `TrajectoryTreeTranscript` from `@assistant-ui/trajectory/react/tree` draws a tree without ever referencing the converter or Shiki, so a bundle that only draws trees leaves both out ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`3b5ac16`](https://github.com/assistant-ui/assistant-ui/commit/3b5ac16240951c389ca68910dff7b8293ab7c56f)]:
  - cmdfold@0.2.2

## 0.1.2

### Patch Changes

- [#11501](https://github.com/assistant-ui/assistant-ui/pull/11501) [`7eade94`](https://github.com/assistant-ui/assistant-ui/commit/7eade949f3358b2eae9d1ed2902269a1bf732d68) - fix: keep an edit's change and a written file exactly as written in the tree (no trimming), so copying one from its popover gives it byte for byte; `TREE_VERSION` is now 2, and trees from version 1 still draw ([@Yonom](https://github.com/Yonom))

## 0.1.1

### Patch Changes

- [#11493](https://github.com/assistant-ui/assistant-ui/pull/11493) [`ab25a82`](https://github.com/assistant-ui/assistant-ui/commit/ab25a8277b79d65c7b2e22adefefc500265d0d8c) - feat: export the command helpers the tree is made with from `/tree`: `piecesOf`, `attachBefore`, `writtenText`, `statementsOf` and `statementState`, with their types (`CommandPiece`, `RecordedStatement`, `RecordedCommand`, `CommandStatement`, `Role`) ([@Yonom](https://github.com/Yonom))

- [#11492](https://github.com/assistant-ui/assistant-ui/pull/11492) [`0948036`](https://github.com/assistant-ui/assistant-ui/commit/0948036781edbcea8f9c6b8e6bb81e5a615617f6) - feat: the transcript draws a `sed` that edits files in place as find → replace, the find struck and the replacement highlighted; a script it can't read for sure, or a `sed` that failed or never ran, draws as written ([@Yonom](https://github.com/Yonom))

- [#11493](https://github.com/assistant-ui/assistant-ui/pull/11493) [`ab25a82`](https://github.com/assistant-ui/assistant-ui/commit/ab25a8277b79d65c7b2e22adefefc500265d0d8c) - fix: `/stream` no longer imports `statewire`, an optional peer, so it loads without it; `writeStatepatch` moves to `@assistant-ui/trajectory/stream/statewire` ([@Yonom](https://github.com/Yonom))
  
  <!-- caret-break: intended -->

- [#11492](https://github.com/assistant-ui/assistant-ui/pull/11492) [`0948036`](https://github.com/assistant-ui/assistant-ui/commit/0948036781edbcea8f9c6b8e6bb81e5a615617f6) - feat: an edit's change and a written file's content in a response popover wrap to its width, each line hanging past its indentation, and copy as written; a line over 1,000 characters leaves the view scrolling. An inline diff copies without its deleted lines or hunk breaks ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`c6f2554`](https://github.com/assistant-ui/assistant-ui/commit/c6f2554c7af880c307ba3bb963287980f07f1e1a), [`2f820e8`](https://github.com/assistant-ui/assistant-ui/commit/2f820e83ad52f6d0740dd72bbb24d5a76c77e252), [`4d93430`](https://github.com/assistant-ui/assistant-ui/commit/4d93430197e23774607467338fd778818fc8e085)]:
  - cmdfold@0.2.1

## 0.1.0

### Minor Changes

- [#11484](https://github.com/assistant-ui/assistant-ui/pull/11484) [`5453462`](https://github.com/assistant-ui/assistant-ui/commit/545346208450cf7359a1cf15c9906f5b5fe10dac) - <!-- caret-break: intended --> ([@Yonom](https://github.com/Yonom))
  
  First release: the trajectory format with its parser (`parseTrajectory`, `readAtif`), converters from coding agents' logs (`/convert`), the transcript tree with hast content (`/tree`), its React renderer (`/react`), and streaming a growing run as statepatch (`/stream`).

### Patch Changes

- Updated dependencies [[`8e37217`](https://github.com/assistant-ui/assistant-ui/commit/8e372170b0b1dd8cbab9c824139bfd5305eb2daf), [`52b6644`](https://github.com/assistant-ui/assistant-ui/commit/52b66443136c519212b117d79b663d4eea43e4e6), [`5811642`](https://github.com/assistant-ui/assistant-ui/commit/58116427cfb3c45daf43c98d3e0f88784da70df3), [`23a09af`](https://github.com/assistant-ui/assistant-ui/commit/23a09afa77833fc64113c1a6e01efedb98755b89), [`22b10cf`](https://github.com/assistant-ui/assistant-ui/commit/22b10cfbd34b137bf026eb56f781ce57d5644a44), [`5453462`](https://github.com/assistant-ui/assistant-ui/commit/545346208450cf7359a1cf15c9906f5b5fe10dac)]:
  - cmdfold@0.2.0
  - unist-util-statepatch@0.1.0
