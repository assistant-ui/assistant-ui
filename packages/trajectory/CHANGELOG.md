# @assistant-ui/trajectory

## 0.2.5

### Patch Changes

- [#12147](https://github.com/assistant-ui/assistant-ui/pull/12147) [`ba24d69`](https://github.com/assistant-ui/assistant-ui/commit/ba24d69886e75d5dc0305849c2f02a2a040408ae) - A web address in a transcript that ends in a bracket of its own, as in `https://example.com/x[a]`, keeps it in its link. ([@Yonom](https://github.com/Yonom))

- [#12145](https://github.com/assistant-ui/assistant-ui/pull/12145) [`c5b0a29`](https://github.com/assistant-ui/assistant-ui/commit/c5b0a29322d345dd884437d27b962cc9e299eda8) - A web address in a transcript ends before the closing quote or bracket around it, also where a Chinese, Japanese or Korean word follows without a space. `TREE_VERSION` is now 11, so a cache of converted steps converts them again once. ([@Yonom](https://github.com/Yonom))

- [#12146](https://github.com/assistant-ui/assistant-ui/pull/12146) [`0a6b46a`](https://github.com/assistant-ui/assistant-ui/commit/0a6b46a1641e0794c3a85c61b32a52323e14428f) - Screen readers say which calls in a transcript failed and which commands are done; until now only their color said it. ([@Yonom](https://github.com/Yonom))

## 0.2.4

### Patch Changes

- [#12143](https://github.com/assistant-ui/assistant-ui/pull/12143) [`11ffeca`](https://github.com/assistant-ui/assistant-ui/commit/11ffeca0484a9319913fb900363f4ed5c978f0bf) - A command Claude Code left running in the background shows how it ended: done, failed with its exit code, or killed. Until the log says so it reads "in the background" instead of done. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12137](https://github.com/assistant-ui/assistant-ui/pull/12137) [`49c482d`](https://github.com/assistant-ui/assistant-ui/commit/49c482d9ead3c13c2064ca0e99ff7ec16f4fb0fa) - Code in messages and call details reads left to right on right-to-left pages, so its punctuation stays in place. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12139](https://github.com/assistant-ui/assistant-ui/pull/12139) [`dadb9ac`](https://github.com/assistant-ui/assistant-ui/commit/dadb9ac52836e58678b10e04b189c7231b07d04f) - A Codex turn that ended in an error reads as failed, with the error Codex recorded, instead of as completed or interrupted. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12140](https://github.com/assistant-ui/assistant-ui/pull/12140) [`e0df291`](https://github.com/assistant-ui/assistant-ui/commit/e0df291cf40db7cb542c9304f1bdd677e74a4b59) - A folded thought or message shows its first lines again once the keyboard has moved past the links and code inside it. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12141](https://github.com/assistant-ui/assistant-ui/pull/12141) [`77b7c26`](https://github.com/assistant-ui/assistant-ui/commit/77b7c2645a5e68d085b99d4a66f4e47af99f8223) - Code on a static page made with `toHast` reads left to right on right-to-left pages, as it does in the transcript. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12135](https://github.com/assistant-ui/assistant-ui/pull/12135) [`25d992f`](https://github.com/assistant-ui/assistant-ui/commit/25d992ffb6dbb846961043173303a33cc5672df6) - Keep text selected at the start of a streamed answer when Markdown later in the paragraph finishes rendering. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12136](https://github.com/assistant-ui/assistant-ui/pull/12136) [`5167438`](https://github.com/assistant-ui/assistant-ui/commit/51674387827b2555161cd68b2b1f23c837fafd4e) - A table wider than its box can be reached and scrolled with the keyboard in WebKit too. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12142](https://github.com/assistant-ui/assistant-ui/pull/12142) [`017b098`](https://github.com/assistant-ui/assistant-ui/commit/017b09813be37077e628c933d2171d06738b54f8) - A table that scrolls sideways has a name for screen readers when the keyboard reaches it. ([@PohTeyToe](https://github.com/PohTeyToe))

## 0.2.3

### Patch Changes

- [#11947](https://github.com/assistant-ui/assistant-ui/pull/11947) [`fa1f78a`](https://github.com/assistant-ui/assistant-ui/commit/fa1f78ac4c5deb61f25fdb0d007d7477040be50b) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#12068](https://github.com/assistant-ui/assistant-ui/pull/12068) [`3d28026`](https://github.com/assistant-ui/assistant-ui/commit/3d28026536b6e6992f8e3e9f54216aa382a337c4) - fix(trajectory): a Codex run's token totals include the answers that called tools ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12070](https://github.com/assistant-ui/assistant-ui/pull/12070) [`5a4f00c`](https://github.com/assistant-ui/assistant-ui/commit/5a4f00c4d1f730a9ea6e102688915137e3210987) - Codex runs no longer show an extra `exec` row under a command whose whole result its script printed. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12112](https://github.com/assistant-ui/assistant-ui/pull/12112) [`7f282a3`](https://github.com/assistant-ui/assistant-ui/commit/7f282a32db5c1c3ab0c3ddf79eac6cc3d69818cf) - fix(trajectory): an error in a run's transcript stands out from its notes ([@PohTeyToe](https://github.com/PohTeyToe))

- [#12133](https://github.com/assistant-ui/assistant-ui/pull/12133) [`bd59b85`](https://github.com/assistant-ui/assistant-ui/commit/bd59b85eceb461409fe09e87caf2ec84f774d4a6) - fix(trajectory): on narrow screens, a wide table scrolls without squeezing its columns, a path beside a call wraps at its slashes, and thoughts and calls that only read are easier to see where there is no hover ([@Yonom](https://github.com/Yonom))

- [#12132](https://github.com/assistant-ui/assistant-ui/pull/12132) [`0618f3c`](https://github.com/assistant-ui/assistant-ui/commit/0618f3c094cd7cc129b8b0b894791864ef6b3949) - A stopped Claude Code run, or a Codex run stopped before any answer, reads as cancelled instead of running, and Claude Code's "[Request interrupted by user]" is no longer shown as something the person wrote. ([@PohTeyToe](https://github.com/PohTeyToe))

## 0.2.2

### Patch Changes

- [#12126](https://github.com/assistant-ui/assistant-ui/pull/12126) [`33e51c2`](https://github.com/assistant-ui/assistant-ui/commit/33e51c215a8cd0bca246353b8d31fa423bded45b) - fix(trajectory): keep OpenCode reasoning and file parts when converting a session export ([@hardikguptaofficialgit](https://github.com/hardikguptaofficialgit))

- [#12129](https://github.com/assistant-ui/assistant-ui/pull/12129) [`b13f92e`](https://github.com/assistant-ui/assistant-ui/commit/b13f92e7f697d5e5e12f9ea2d48fa8d921070308) - fix(trajectory): preserve user attachments in OpenCode 2.x session exports, including messages with only files ([@Yonom](https://github.com/Yonom))

- [#12083](https://github.com/assistant-ui/assistant-ui/pull/12083) [`7e76664`](https://github.com/assistant-ui/assistant-ui/commit/7e7666410b6654393f0ee25875af8b37aa286796) - Label media in the transcript tree with its media type, so a step that returned or carried an image no longer reads as empty. `TREE_VERSION` is now 9 so cached transcripts pick up the change. ([@jimmyallinai](https://github.com/jimmyallinai))

## 0.2.1

### Patch Changes

- [#12122](https://github.com/assistant-ui/assistant-ui/pull/12122) [`e526596`](https://github.com/assistant-ui/assistant-ui/commit/e526596bf60211d63a1a28d79dc4820bb9aeba5c) - fix(trajectory): a question Claude Code asks shows its words instead of the tool's name ([@Yonom](https://github.com/Yonom))

- [#12124](https://github.com/assistant-ui/assistant-ui/pull/12124) [`2f310f6`](https://github.com/assistant-ui/assistant-ui/commit/2f310f64ffa91e684a0ee9d5c69fc41e8be5302c) - perf(trajectory): a document that grows in `TrajectoryTranscript` keeps its colors, and only what is new is colored and drawn ([@Yonom](https://github.com/Yonom))

- [#12121](https://github.com/assistant-ui/assistant-ui/pull/12121) [`5338fd9`](https://github.com/assistant-ui/assistant-ui/commit/5338fd9b6c7e38ca01ed69ba49cbb074f87f6245) - fix(trajectory): a folded system message shows two lines instead of one, and the detail beside a call no longer breaks inside a word in Safari ([@Yonom](https://github.com/Yonom))

- [#12123](https://github.com/assistant-ui/assistant-ui/pull/12123) [`90d70dc`](https://github.com/assistant-ui/assistant-ui/commit/90d70dc804b3c89671dd06d2050cd41176a97740) - fix(trajectory): the optional peer `statewire` can be 0.39 as well as 0.38 ([@Yonom](https://github.com/Yonom))

## 0.2.0

### Minor Changes

- [#12102](https://github.com/assistant-ui/assistant-ui/pull/12102) [`2528328`](https://github.com/assistant-ui/assistant-ui/commit/2528328feedffd30519f3b566cfc4f86f102ccad) - feat!: the entry point `@assistant-ui/trajectory/safe-hast-element` is gone, and with it the type names `SafeHast`, `SafeNode`, `SafeElement` and `SafeCode`. To draw a message, await `messageTree` from `/tree` and give the result to `TrajectoryMessage` from `/react/tree`. To draw a `Prose` or `Plain` root from `/tree` alone, use any hast renderer, such as `hast-util-to-dom`. It leaves out the colors in `data.tokens`, and a root with `data.written` needs `white-space: pre-wrap`. ([@Yonom](https://github.com/Yonom))
  
  <!-- caret-break: intended -->

### Patch Changes

- [#12060](https://github.com/assistant-ui/assistant-ui/pull/12060) [`485d147`](https://github.com/assistant-ui/assistant-ui/commit/485d147a91860a707db81ea15cf8b2a77f4b6a48) - fix(trajectory): wraps the detail beside a call, such as a long path, inside narrow rows ([@Yonom](https://github.com/Yonom))

- [#12101](https://github.com/assistant-ui/assistant-ui/pull/12101) [`a08ab7c`](https://github.com/assistant-ui/assistant-ui/commit/a08ab7c7915412eeda8c89a1bf8d0a335b1b5a18) - refactor: the converters and readMessages share one reading of a log's line and of a page ([@Yonom](https://github.com/Yonom))

- [#12062](https://github.com/assistant-ui/assistant-ui/pull/12062) [`4b7e0db`](https://github.com/assistant-ui/assistant-ui/commit/4b7e0db7661e8e1d22d09aaf461cd8c8401f5c0a) - perf(trajectory): lays out long transcripts in less time ([@Yonom](https://github.com/Yonom))

- [#12071](https://github.com/assistant-ui/assistant-ui/pull/12071) [`15acf09`](https://github.com/assistant-ui/assistant-ui/commit/15acf09e34133f183f5fb26470d2204e9cd04de3) - fix(trajectory): a run's transcript shows where its context was compacted and what error it hit ([@PohTeyToe](https://github.com/PohTeyToe))
  
  A T3 Code retry that got through no longer counts as an error, and a T3 Code compaction isn't reported as done while it still runs.

## 0.1.9

### Patch Changes

- [#12089](https://github.com/assistant-ui/assistant-ui/pull/12089) [`5ff940a`](https://github.com/assistant-ui/assistant-ui/commit/5ff940ad3688642ab6da10139b05a0cc09d4a8ca) - feat: claudeCodeStream gives the answer Claude Code is writing, from its JSON stream or the Agent SDK's messages ([@Yonom](https://github.com/Yonom))

- [#12091](https://github.com/assistant-ui/assistant-ui/pull/12091) [`4f0892e`](https://github.com/assistant-ui/assistant-ui/commit/4f0892ec2365b4f8220f58cc22491741b48f929c) - feat: aheadOfLog joins a log with its live stream; readMedia, denied and stopped calls, answers, and tidier Claude Code messages ([@Yonom](https://github.com/Yonom))

## 0.1.8

### Patch Changes

- [#12052](https://github.com/assistant-ui/assistant-ui/pull/12052) [`e5a793f`](https://github.com/assistant-ui/assistant-ui/commit/e5a793fc34fac1dbc9fe55cd9d41358e11e78a27) - fix(trajectory): show the command Codex ran through PowerShell or cmd instead of its last argument, and MCP results that are only structured. ([@PohTeyToe](https://github.com/PohTeyToe))

- [#11987](https://github.com/assistant-ui/assistant-ui/pull/11987) [`048dddf`](https://github.com/assistant-ui/assistant-ui/commit/048dddf76581dc58bd675ca6a69b0f9e08e4e894) - fix(trajectory): reset transcript turn state when switching runs ([@greglum](https://github.com/greglum))

## 0.1.7

### Patch Changes

- [#12037](https://github.com/assistant-ui/assistant-ui/pull/12037) [`994c5ad`](https://github.com/assistant-ui/assistant-ui/commit/994c5ad768b4f163dd318b829402c29ec90b3cd0) - feat(trajectory): what another Codex agent wrote to this one is a message of its own, from that agent, in readMessages and in a converted document ([@Yonom](https://github.com/Yonom))

- [#12026](https://github.com/assistant-ui/assistant-ui/pull/12026) [`1e694b0`](https://github.com/assistant-ui/assistant-ui/commit/1e694b0e5c03ba8067e6708e24263f9808cf5cad) - fix: a command's deep indentation, its wrapped rows and its guides stay inside a narrow row, so its text shows on a phone ([@Yonom](https://github.com/Yonom))

- [#12025](https://github.com/assistant-ui/assistant-ui/pull/12025) [`8373374`](https://github.com/assistant-ui/assistant-ui/commit/8373374e266516a435cab0eb7aafade649df236c) - feat(trajectory): readOutput gives the whole output of a call that a message has only the start of, and a page of readMessages that ends at a message has the result that stands in one line with a person's words under it ([@Yonom](https://github.com/Yonom))

- [#12031](https://github.com/assistant-ui/assistant-ui/pull/12031) [`72e671b`](https://github.com/assistant-ui/assistant-ui/commit/72e671b49ede669dff14f7fb767747f3e77c36f4) - feat(trajectory): readOutput takes `saved` and gives the whole of an output that Claude Code keeps in a file of its own; such a file is always one of the session's own tool-results folder ([@Yonom](https://github.com/Yonom))

- [#12036](https://github.com/assistant-ui/assistant-ui/pull/12036) [`155fcba`](https://github.com/assistant-ui/assistant-ui/commit/155fcba67e3f3898ccdb22c61f7e24ae7bd6c8c0) - feat(trajectory): codexStart finds where a Codex sub-agent's own lines begin, and logFormats.codex takes it as `start`, so the copy of the parent's history is no longer shown as the sub-agent's conversation ([@Yonom](https://github.com/Yonom))

## 0.1.6

### Patch Changes

- [#12011](https://github.com/assistant-ui/assistant-ui/pull/12011) [`3a6b70f`](https://github.com/assistant-ui/assistant-ui/commit/3a6b70faf0eb52a140904885eb1b097ffe5e1329) - feat(trajectory): the events harness-launcher gives Codex are messages of their own, signed words the person's; what Codex tells only the model is left out of readMessages ([@Yonom](https://github.com/Yonom))

- [#12020](https://github.com/assistant-ui/assistant-ui/pull/12020) [`302f220`](https://github.com/assistant-ui/assistant-ui/commit/302f220042930c65c91bb82e0fe26705e8540886) - feat: follow the answer Codex is writing from its app-server notifications ([@Yonom](https://github.com/Yonom))

- [#12010](https://github.com/assistant-ui/assistant-ui/pull/12010) [`6c33a49`](https://github.com/assistant-ui/assistant-ui/commit/6c33a4917333b76e2d984ebd25cec45e17c6ded3) - feat: `TrajectoryMessages` and `TrajectoryMessage` draw single messages in a page's own list ([@Yonom](https://github.com/Yonom))

- [#12022](https://github.com/assistant-ui/assistant-ui/pull/12022) [`80d07eb`](https://github.com/assistant-ui/assistant-ui/commit/80d07eb0f577380a99a845e9dc0f2de42490e6fd) - fix: a call without a command or children opens, a command that outgrew its statements stays drawn, and a subagent launched in the background says "in the background" (`taskState`'s new `background`) until a notification says how it ended; a command drawn as written lists what each recorded command printed; a subagent's call shows its notification's usage, and a notification that can't be drawn no longer breaks its call's message; text that wasn't read as Markdown keeps its spaces in `<safe-hast>` itself, a copy leaves out the marks that set text's direction, and a cut part, error or summary says its size beside itself ([@Yonom](https://github.com/Yonom))

- [#12017](https://github.com/assistant-ui/assistant-ui/pull/12017) [`340ce4a`](https://github.com/assistant-ui/assistant-ui/commit/340ce4aede2af45edf469ba4f2c23f81602149db) - feat: `TrajectoryMessages` ties a subagent's call to the notifications in later messages ([@Yonom](https://github.com/Yonom))

- [#12009](https://github.com/assistant-ui/assistant-ui/pull/12009) [`72ad4cc`](https://github.com/assistant-ui/assistant-ui/commit/72ad4cc9334dcf00d4ffac05f3b22b9e03d40567) - feat(trajectory): messageTree gives one message as the transcript's own nodes, never larger than asked, and plainMessageTree the same at once, as written ([@Yonom](https://github.com/Yonom))

- [#12015](https://github.com/assistant-ui/assistant-ui/pull/12015) [`45bf5e6`](https://github.com/assistant-ui/assistant-ui/commit/45bf5e6c5f28f7975ce5333cd90abd1a2fa3b583) - feat: the transcript draws its prose with `<safe-hast>`; a growing answer keeps what is drawn, and a server renders prose as its text ([@Yonom](https://github.com/Yonom))

- [#12003](https://github.com/assistant-ui/assistant-ui/pull/12003) [`38b5f60`](https://github.com/assistant-ui/assistant-ui/commit/38b5f60c682c58ee38ca60263ec0937ed9a83961) - feat: read the last messages of a Codex rollout without reading the whole file ([@Yonom](https://github.com/Yonom))

- [#12005](https://github.com/assistant-ui/assistant-ui/pull/12005) [`b1cbcea`](https://github.com/assistant-ui/assistant-ui/commit/b1cbcea25af656e1270066f491469343dade7b7d) - feat: `<safe-hast>`, a custom element that draws prose and code from `SafeHast`, a closed part of hast, and changes only what differs as it grows ([@Yonom](https://github.com/Yonom))

- [#12008](https://github.com/assistant-ui/assistant-ui/pull/12008) [`385fc00`](https://github.com/assistant-ui/assistant-ui/commit/385fc006595a8537cea63f8cd1dbe75791164d37) - feat(trajectory): transcript prose is safe hast: raw HTML stays text, pictures are links, only http, https and mailto links are kept; long text, commands and code are drawn as written ([@Yonom](https://github.com/Yonom))

- [#12016](https://github.com/assistant-ui/assistant-ui/pull/12016) [`782836c`](https://github.com/assistant-ui/assistant-ui/commit/782836ce5c1e93c26958daf885f7e79d36871697) - fix: a tree of a newer or wrong shape no longer takes the transcript down, a call says that it runs and how large a cut output was, very long command lines draw fast, and copied commands leave out control characters ([@Yonom](https://github.com/Yonom))

- [#12012](https://github.com/assistant-ui/assistant-ui/pull/12012) [`14368c8`](https://github.com/assistant-ui/assistant-ui/commit/14368c85a5f10f5203979be1d9eae638ac421169) - fix: a command's indent guides run straight through a heredoc's or an inline script's body ([@Yonom](https://github.com/Yonom))

- [#12021](https://github.com/assistant-ui/assistant-ui/pull/12021) [`80533cd`](https://github.com/assistant-ui/assistant-ui/commit/80533cdc15ecc81928dda82902acd6e28714ace5) - fix(trajectory): messageTree keeps a command whole beside inputs the tree never draws, and colors a finished code block that fitting made a streaming message's last ([@Yonom](https://github.com/Yonom))

- [#12019](https://github.com/assistant-ui/assistant-ui/pull/12019) [`f23c244`](https://github.com/assistant-ui/assistant-ui/commit/f23c2448075f7547c1d7444a76bacefa69732021) - fix(trajectory): keeps recorded results of a command shown as written, reads a call's notices as the context says, and keeps the formatting of the parts of a large message that fit; a call from a document says how large its cut input and output were ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`59d119e`](https://github.com/assistant-ui/assistant-ui/commit/59d119e3186e9052d718a58e24e5d2084c3ba8bd)]:
  - cmdfold@0.2.4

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
