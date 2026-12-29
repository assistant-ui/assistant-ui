# @assistant-ui/trajectory

## 0.1.5

### Patch Changes

- [#11950](https://github.com/assistant-ui/assistant-ui/pull/11950) [`721c5bc`](https://github.com/assistant-ui/assistant-ui/commit/721c5bcf8795ce6c9e216bedae99eddea79ede07) - fix(trajectory): show the commands, patches and MCP calls Codex runs from an `exec` script instead of an unknown tool. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11860](https://github.com/assistant-ui/assistant-ui/pull/11860) [`c4e0355`](https://github.com/assistant-ui/assistant-ui/commit/c4e035567f1cc2f7fd6deca5f5256af6648147d3) - fix(trajectory): read the exit code from Codex's text command results so failed commands no longer show as successful. ([@ReservedSnow673](https://github.com/ReservedSnow673))

- [#12000](https://github.com/assistant-ui/assistant-ui/pull/12000) [`bd93bee`](https://github.com/assistant-ui/assistant-ui/commit/bd93bee979fd94507889cdd91c1724fe601fc07f) - feat: say who a message came from, and keep the id a person's words were sent under ([@Yonom](https://github.com/Yonom))

- [#11940](https://github.com/assistant-ui/assistant-ui/pull/11940) [`df6a74b`](https://github.com/assistant-ui/assistant-ui/commit/df6a74b8f950b5445699a7c62da8ca9dd408acd0) - perf(trajectory): a step arriving in a growing run no longer redraws every earlier call, about 10 times faster at 2,000 steps ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11971](https://github.com/assistant-ui/assistant-ui/pull/11971) [`7126e1a`](https://github.com/assistant-ui/assistant-ui/commit/7126e1ab5d43b3ddf47d323f5ea32839be15bd71) - fix: keep expanded tool calls and thoughts open when earlier steps load in a transcript ([@okisdev](https://github.com/okisdev))

- [#11645](https://github.com/assistant-ui/assistant-ui/pull/11645) [`586aaa3`](https://github.com/assistant-ui/assistant-ui/commit/586aaa3a902e07c2b33f2af80f9f17bcb97c7b73) - fix(trajectory): use the recorded execution start for OpenCode 2 tools so their durations exclude the wait before execution. ([@jlapenna](https://github.com/jlapenna))

- [#11998](https://github.com/assistant-ui/assistant-ui/pull/11998) [`a10bcfd`](https://github.com/assistant-ui/assistant-ui/commit/a10bcfd2678a0c702cd305712243470ce1e7e816) - fix: a page of messages never cuts one in two, and logs with values nested thousands of levels deep can be read ([@Yonom](https://github.com/Yonom))

- [#11955](https://github.com/assistant-ui/assistant-ui/pull/11955) [`cf2a7c4`](https://github.com/assistant-ui/assistant-ui/commit/cf2a7c4dcf11e516dac188459fb99879cd843279) - fix(trajectory): show PowerShell calls from Claude Code on Windows as shell commands instead of an unknown tool. `TREE_VERSION` is now 5 so cached transcripts pick up the change. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11997](https://github.com/assistant-ui/assistant-ui/pull/11997) [`540e2c0`](https://github.com/assistant-ui/assistant-ui/commit/540e2c0bd79526f2beaf1ca010048dca939d677d) - feat: read the last messages of a Claude Code log without reading the whole file ([@Yonom](https://github.com/Yonom))

- [#12001](https://github.com/assistant-ui/assistant-ui/pull/12001) [`3c5d183`](https://github.com/assistant-ui/assistant-ui/commit/3c5d1831920d6e80366545f1d0b7ea46ce6dd0b3) - fix(trajectory): reads no further than a page of T3 Code messages needs, and keeps the note of a stop that was followed by a steering message ([@Yonom](https://github.com/Yonom))

- [#11999](https://github.com/assistant-ui/assistant-ui/pull/11999) [`d91b0e5`](https://github.com/assistant-ui/assistant-ui/commit/d91b0e5a745a575823774613fc084f0b5f22e9e6) - fix(trajectory): keeps a stopped turn's note on a page of T3 Code messages, and looks for its request no further than needed ([@Yonom](https://github.com/Yonom))

- [#11996](https://github.com/assistant-ui/assistant-ui/pull/11996) [`a94c100`](https://github.com/assistant-ui/assistant-ui/commit/a94c10037778f75832e09f46f9264807caa2bd13) - feat(trajectory): reads T3 Code threads, whichever provider runs them, whole or as pages of messages ([@Yonom](https://github.com/Yonom))

- [#11889](https://github.com/assistant-ui/assistant-ui/pull/11889) [`76a7d17`](https://github.com/assistant-ui/assistant-ui/commit/76a7d17818d1815772a8f1d2d16a94d5afe5fc39) - fix(trajectory): shorten Windows file paths under the working directory in transcripts and highlight a Windows Dockerfile. `TREE_VERSION` is now 4 so cached transcripts pick up the change. ([@ReservedSnow673](https://github.com/ReservedSnow673))
- Updated dependencies [[`cee2d86`](https://github.com/assistant-ui/assistant-ui/commit/cee2d8656e77cb5a6c0bfe5a417fa8d177c9dcc2)]:
  - unist-util-statepatch@0.1.2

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
