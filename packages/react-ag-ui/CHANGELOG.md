# @assistant-ui/react-ag-ui

## 0.1.24

### Patch Changes

- [#11947](https://github.com/assistant-ui/assistant-ui/pull/11947) [`fa1f78a`](https://github.com/assistant-ui/assistant-ui/commit/fa1f78ac4c5deb61f25fdb0d007d7477040be50b) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.1.23

### Patch Changes

- [#12061](https://github.com/assistant-ui/assistant-ui/pull/12061) [`7a27924`](https://github.com/assistant-ui/assistant-ui/commit/7a27924db7ed259afdd1980e1de103b4f98aceeb) - fix: send non-http image URLs as url sources instead of base64 data ([@greglum](https://github.com/greglum))
- Updated dependencies [[`f39f66d`](https://github.com/assistant-ui/assistant-ui/commit/f39f66de882ff170bb4d7306a0e39fa885cd61cd), [`e8af39c`](https://github.com/assistant-ui/assistant-ui/commit/e8af39c347e5ba8ae0d02e2dc22cebc54af7d2d7), [`32b1bad`](https://github.com/assistant-ui/assistant-ui/commit/32b1badbf644fda0f267c254a7702a1fa63853c2)]:
  - @assistant-ui/generative-ui@0.0.22
  - assistant-stream@0.3.67

## 0.1.22

### Patch Changes

- [#11787](https://github.com/assistant-ui/assistant-ui/pull/11787) [`12a15a8`](https://github.com/assistant-ui/assistant-ui/commit/12a15a8b2e64e093ee1c778b9e4faabf194f2627) - perf(react-ag-ui): replay A2UI activities together on each message while preserving panel order and tool results ([@okisdev](https://github.com/okisdev))

- [#11740](https://github.com/assistant-ui/assistant-ui/pull/11740) [`88497f2`](https://github.com/assistant-ui/assistant-ui/commit/88497f238909bde97880181c69bced723498d0f4) - trim declared media types before choosing attachment and data URL fallbacks so whitespace cannot hide a file's type ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11735](https://github.com/assistant-ui/assistant-ui/pull/11735) [`b572dbc`](https://github.com/assistant-ui/assistant-ui/commit/b572dbce3e9134c69d3be862719a191abb2dc49c) - fix(react-ag-ui): route A2UI activity updates and removals by messageId back to their owning assistant message ([@gentil93](https://github.com/gentil93))

- [#11734](https://github.com/assistant-ui/assistant-ui/pull/11734) [`f5c4f2a`](https://github.com/assistant-ui/assistant-ui/commit/f5c4f2ad7158ea3bdecf700a44561b85e6ccf73d) - fix: clear carried reasoning entries from retained message buffers so late reasoning events route to the inheriting message ([@gentil93](https://github.com/gentil93))

- [#11857](https://github.com/assistant-ui/assistant-ui/pull/11857) [`90c6b72`](https://github.com/assistant-ui/assistant-ui/commit/90c6b720c60c3e56da6f194999de2e7bb121f7ea) - keep the snapshot answer visible and include it in the reply when reasoning streams before an interrupt. ([@okisdev](https://github.com/okisdev))

- [#11829](https://github.com/assistant-ui/assistant-ui/pull/11829) [`0c57522`](https://github.com/assistant-ui/assistant-ui/commit/0c57522bf89417eadfb20bdff282e4d0a6a7a095) - keep interrupts available for replies and history when an assistant answer arrives in a message snapshot before any streamed text. ([@okisdev](https://github.com/okisdev))

- [#11905](https://github.com/assistant-ui/assistant-ui/pull/11905) [`4683e4b`](https://github.com/assistant-ui/assistant-ui/commit/4683e4b1909d3ce71a173cdd7b72b79f20551ad8) - fix(react-ag-ui): keep a subagent's CUSTOM events in that subagent's transcript ([@gentil93](https://github.com/gentil93))

- [#11946](https://github.com/assistant-ui/assistant-ui/pull/11946) [`338f6ba`](https://github.com/assistant-ui/assistant-ui/commit/338f6ba2294b1cdacc16e6c63b6f819bc330243e) - fix: keep stopped frontend tools from restarting the agent and preserve held ADK results when a request fails before its first event ([@1shanLi](https://github.com/1shanLi))
- Updated dependencies [[`20971e8`](https://github.com/assistant-ui/assistant-ui/commit/20971e8c12ccaa74a42169aa80ebfbc8d73b0b14), [`639dbfa`](https://github.com/assistant-ui/assistant-ui/commit/639dbfa2c205cae8f54193c6e3fd9e55b27a9544), [`88497f2`](https://github.com/assistant-ui/assistant-ui/commit/88497f238909bde97880181c69bced723498d0f4), [`8f47a2e`](https://github.com/assistant-ui/assistant-ui/commit/8f47a2e6c6bfcbda31b56d4d42864ff47be9a664), [`704dc0a`](https://github.com/assistant-ui/assistant-ui/commit/704dc0a7c85c9b373f5f49605e639a5f3d0cc584), [`70cf765`](https://github.com/assistant-ui/assistant-ui/commit/70cf7655e22dc9c4ac96a091a058c1cb02cf93ad), [`1a44e89`](https://github.com/assistant-ui/assistant-ui/commit/1a44e898326d48946d91d1ff5058a39f8807a5dd), [`9f83130`](https://github.com/assistant-ui/assistant-ui/commit/9f8313069656d5b78d0e59dc1287ae32d0d9dee5), [`5d0236c`](https://github.com/assistant-ui/assistant-ui/commit/5d0236ca038dd8c39627402c454fa4840fd52f81), [`d121e49`](https://github.com/assistant-ui/assistant-ui/commit/d121e49ad2bbd976701b459e5dd3a8139e6bc7be), [`054e434`](https://github.com/assistant-ui/assistant-ui/commit/054e43446ddaebd7a40727f94e4c534278303501), [`8660590`](https://github.com/assistant-ui/assistant-ui/commit/86605908e2cae7e2f6552904b3fe3dc7e4508d91), [`6f3d1ed`](https://github.com/assistant-ui/assistant-ui/commit/6f3d1ed51f0b1897471125a4aa166367c9f06be5), [`3850931`](https://github.com/assistant-ui/assistant-ui/commit/385093177507a8c0f68179717abeb302a4d1977c), [`09a14d6`](https://github.com/assistant-ui/assistant-ui/commit/09a14d63714ec0e1a993c066c28a18bafa62783c), [`ad65368`](https://github.com/assistant-ui/assistant-ui/commit/ad6536816f73950c3094eb2092d8f4bb0cb4c25e), [`69618b5`](https://github.com/assistant-ui/assistant-ui/commit/69618b5d1bec655df351fded8a7e063a212d596c)]:
  - @assistant-ui/generative-ui@0.0.21
  - @assistant-ui/core@0.3.48
  - assistant-stream@0.3.66

## 0.1.21

### Patch Changes

- Updated dependencies [[`3619d12`](https://github.com/assistant-ui/assistant-ui/commit/3619d1200338da0098fbd3f9c4e71c682a00478c), [`39768a3`](https://github.com/assistant-ui/assistant-ui/commit/39768a3271f49c13d2133f626d54a884878c23a5)]:
  - @assistant-ui/core@0.3.47
  - @assistant-ui/generative-ui@0.0.20

## 0.1.20

### Patch Changes

- Updated dependencies [[`5eb0e30`](https://github.com/assistant-ui/assistant-ui/commit/5eb0e309f556ce1034bb589ea9e419587a4ecd31), [`42e6d1e`](https://github.com/assistant-ui/assistant-ui/commit/42e6d1ed492e10a9c45ddd3f73959c14f6c2d4df), [`1ca2746`](https://github.com/assistant-ui/assistant-ui/commit/1ca27469a31d68bd6290ac9b3deb7cd5a36fae3b), [`d787dd1`](https://github.com/assistant-ui/assistant-ui/commit/d787dd1839904d76116067a8095ca40fbbbfa3c9), [`69bf7b0`](https://github.com/assistant-ui/assistant-ui/commit/69bf7b083fc2731289356a731cf798f4c15442fa)]:
  - @assistant-ui/generative-ui@0.0.19
  - @assistant-ui/core@0.3.46

## 0.1.19

### Patch Changes

- [#11532](https://github.com/assistant-ui/assistant-ui/pull/11532) [`c7dff07`](https://github.com/assistant-ui/assistant-ui/commit/c7dff07ad4339494f01e71bd076d85c84387843c) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`80726d5`](https://github.com/assistant-ui/assistant-ui/commit/80726d5d80c10c1231d3ad8e28db2b5605ee6cc3), [`cf47ac2`](https://github.com/assistant-ui/assistant-ui/commit/cf47ac2b34a249328a3d6155489d742babb1ef04), [`c25b82f`](https://github.com/assistant-ui/assistant-ui/commit/c25b82faaa5fa1c903cf5a45cc3d90f8ca3d73bf), [`70fab1f`](https://github.com/assistant-ui/assistant-ui/commit/70fab1f1fa367ba79b9db48cc9ca08a7b4fb0273), [`80752d7`](https://github.com/assistant-ui/assistant-ui/commit/80752d7df7dac9be1ba18726301ba5956db72f71), [`2bf979d`](https://github.com/assistant-ui/assistant-ui/commit/2bf979dbc05bbfde3d78aee33e1eba3ff0f9397a), [`f099dc6`](https://github.com/assistant-ui/assistant-ui/commit/f099dc6d7901aaae4e6c9edf89c53bf1f9176c99), [`7e3eb28`](https://github.com/assistant-ui/assistant-ui/commit/7e3eb2891ede9823375d46d91385332e20c18e7d), [`ad61ede`](https://github.com/assistant-ui/assistant-ui/commit/ad61edecc33eac5c1eb164f2f998b2fdd64c0ec7), [`ba24915`](https://github.com/assistant-ui/assistant-ui/commit/ba2491549180863812a033e52a9cea373dcb059b), [`e248e4b`](https://github.com/assistant-ui/assistant-ui/commit/e248e4b224f574fa22627a5c07c019b768fd8280), [`7be74af`](https://github.com/assistant-ui/assistant-ui/commit/7be74aff20de126bb610a81ee5fb1dbce0f5a9d2), [`cff4991`](https://github.com/assistant-ui/assistant-ui/commit/cff499122e187a2b90d567fb423e284d1de544f5), [`5f60534`](https://github.com/assistant-ui/assistant-ui/commit/5f6053401c2b8e3e2319e125945678f531b9261d), [`4d52d9e`](https://github.com/assistant-ui/assistant-ui/commit/4d52d9e7011d46a13ec3e3f44776b35bb5f401ed)]:
  - @assistant-ui/core@0.3.45
  - assistant-stream@0.3.65
  - @assistant-ui/generative-ui@0.0.18

## 0.1.18

### Patch Changes

- [#11464](https://github.com/assistant-ui/assistant-ui/pull/11464) [`290a74b`](https://github.com/assistant-ui/assistant-ui/commit/290a74b07a8274a0d0f14728637881966c23cea0) - Settle restored running assistant messages (including nested sub-agent messages) to cancelled when loaded from history or external storage without a live run. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`5845ed4`](https://github.com/assistant-ui/assistant-ui/commit/5845ed4ba0fca8c4cf881400f2e5aab9e8280f7b), [`d181a08`](https://github.com/assistant-ui/assistant-ui/commit/d181a0817685e38e0a5f52fcc780959d92af0598), [`fd31040`](https://github.com/assistant-ui/assistant-ui/commit/fd31040d7ffe7940ee329713ed87068a8a8047ea), [`ce5662e`](https://github.com/assistant-ui/assistant-ui/commit/ce5662e45be531874a5127661f52219e10ccf1e5), [`051af34`](https://github.com/assistant-ui/assistant-ui/commit/051af3400680fbbdf0aa84365359320d0f903ac3), [`b705191`](https://github.com/assistant-ui/assistant-ui/commit/b705191b58e86410d2e21e6d3f3d836d37142e5c), [`a3b824b`](https://github.com/assistant-ui/assistant-ui/commit/a3b824be1caa482115a677c461ff655c081417d5), [`86d94a1`](https://github.com/assistant-ui/assistant-ui/commit/86d94a1281386959939421642243f1e18247cec3)]:
  - @assistant-ui/generative-ui@0.0.17
  - @assistant-ui/core@0.3.44
  - assistant-stream@0.3.64

## 0.1.17

### Patch Changes

- [#11434](https://github.com/assistant-ui/assistant-ui/pull/11434) [`e3f9c10`](https://github.com/assistant-ui/assistant-ui/commit/e3f9c108c75f4d18a60656bc0cf278f299ed933b) - Runtime adapters handle agent input more defensively: ([@Yonom](https://github.com/Yonom))
  
  - `react-google-adk`: a confirmation request maps onto a tool call only when every call under that id has the quoted name and arguments; tool-result grouping no longer scans quadratically.
  - `react-ag-ui`: JSON Patch state and activity deltas that copy past a size limit are rejected, and a patch no longer writes into the received event.
  - `react-a2a`: data parts nested deeper than 16 levels are rendered as compact JSON instead of indented JSON.
  - `eve`: a stored event without `data` is skipped, and a typed answer to a free-form question is not sent as the approve option.
  - `react-opencode` and core: a permission or question request is paired with its call by message id and call id, and a tool part's approval is answered from that part when calls in one message share an id.

- [#11422](https://github.com/assistant-ui/assistant-ui/pull/11422) [`c8a93d2`](https://github.com/assistant-ui/assistant-ui/commit/c8a93d2974660f8df0f52ac5fceb43b90251435b) - Frontend tools run only for calls made live in the current session, with the arguments the thread shows: ([@Yonom](https://github.com/Yonom))
  
  - Tool calls brought in by `thread.import()`, `thread.reset(initialMessages)`, a branch switch, a thread switch (AG-UI), a chat switch (`useAISDKRuntime`), a late `messageRepository`, or a load that publishes messages in the same commit that ends loading are history and do not run.
  - Restored calls that repeat a tool call id stay history, and a call without an id gets the same fallback id on every conversion.
  - The fallback id comes from the message id and the call's position, so a host that supplies neither message ids nor tool call ids gives a regenerated message's call the id of the call it replaces, and that call does not run. Supply either id to run it.
  - A call whose arguments or tool name change before it is handed to `execute` runs with what the thread shows; a `human()` request made after the arguments changed is rejected.
  - A call is not handed to `execute` when its run ended in an error before the provider answered or gated it.
  - On the local runtime, a result added while the run is streaming stays on its call only while the call's name and arguments are unchanged.
  - `@assistant-ui/ai-sdk` skips a message part that repeats a tool call id.
- Updated dependencies [[`1eb8074`](https://github.com/assistant-ui/assistant-ui/commit/1eb80742372ece1ecd3f8fe54bf3cbe450211350), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`e3f9c10`](https://github.com/assistant-ui/assistant-ui/commit/e3f9c108c75f4d18a60656bc0cf278f299ed933b), [`741bec0`](https://github.com/assistant-ui/assistant-ui/commit/741bec0f3e66c1a1e9475e3f27a0976f27e4fa8f), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`5500a1f`](https://github.com/assistant-ui/assistant-ui/commit/5500a1fee321495a19c20ff61dfaeff85690b529), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`ed7e589`](https://github.com/assistant-ui/assistant-ui/commit/ed7e5890d5b81427e4f8f97df4595c42d1ad3cce), [`a0604e1`](https://github.com/assistant-ui/assistant-ui/commit/a0604e15224ae09088db38362cdddbc434f38dcd), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`78a2d4e`](https://github.com/assistant-ui/assistant-ui/commit/78a2d4edee4e4a81d7ccb6824630b8ae39725322), [`53a39d2`](https://github.com/assistant-ui/assistant-ui/commit/53a39d250c0e7527b65211e20b69f9aea615941d), [`c8a93d2`](https://github.com/assistant-ui/assistant-ui/commit/c8a93d2974660f8df0f52ac5fceb43b90251435b), [`618c837`](https://github.com/assistant-ui/assistant-ui/commit/618c837eee251575f995a18fbdca7585ec60b708), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e)]:
  - @assistant-ui/generative-ui@0.0.16
  - assistant-stream@0.3.62
  - @assistant-ui/core@0.3.43

## 0.1.16

### Patch Changes

- [#11322](https://github.com/assistant-ui/assistant-ui/pull/11322) [`5a103d8`](https://github.com/assistant-ui/assistant-ui/commit/5a103d80eb09a8c84c8fc9895d1c78aad1b8faf5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#11366](https://github.com/assistant-ui/assistant-ui/pull/11366) [`4d62560`](https://github.com/assistant-ui/assistant-ui/commit/4d6256039713ab2f55b3bc3506d92316f1c06a4a) - Cut per-event allocations when parsing AG-UI events, emitting run updates, and exporting the thread. ([@bnb](https://github.com/bnb))
- Updated dependencies [[`9488a5b`](https://github.com/assistant-ui/assistant-ui/commit/9488a5b4127725fb89e969e2a5bbbc174e40f4b5), [`0dd1d48`](https://github.com/assistant-ui/assistant-ui/commit/0dd1d4857af4b101ccb2578d6df50f92604af69d), [`c8c066b`](https://github.com/assistant-ui/assistant-ui/commit/c8c066b740ba6ef289e30d80e915d82e5037f4bb), [`a126b0c`](https://github.com/assistant-ui/assistant-ui/commit/a126b0c12751fb25efcfc2a9c5f0a12fd7d317af), [`3830395`](https://github.com/assistant-ui/assistant-ui/commit/383039543b1130cc2c0d16c07c39d8166c8b66ea), [`60176c2`](https://github.com/assistant-ui/assistant-ui/commit/60176c28bbc79606549f1ab75676f9df449eaef2), [`c2d87df`](https://github.com/assistant-ui/assistant-ui/commit/c2d87df206498ef6864d5502cba496e81e40af36), [`86812fc`](https://github.com/assistant-ui/assistant-ui/commit/86812fc511cbde5b20e421eb973e4c8691bc478a), [`977bad8`](https://github.com/assistant-ui/assistant-ui/commit/977bad86d3dd95eb5ec19d8d637308dab5932e54), [`1063384`](https://github.com/assistant-ui/assistant-ui/commit/1063384d52dbe1970d84205a07c7e3d5545df81d), [`1537dc8`](https://github.com/assistant-ui/assistant-ui/commit/1537dc81f8c28b81c6749da2fcb69a287f2c57a1)]:
  - assistant-stream@0.3.61
  - @assistant-ui/core@0.3.42
  - @assistant-ui/generative-ui@0.0.15

## 0.1.15

### Patch Changes

- [#11260](https://github.com/assistant-ui/assistant-ui/pull/11260) [`62e807b`](https://github.com/assistant-ui/assistant-ui/commit/62e807bb3206a613bf884cb6cb1015b8135fed71) - fix(react-ag-ui): tool calls keep their encrypted values. A `REASONING_ENCRYPTED_VALUE` for a tool call (`subtype: "tool-call"`) or for its tool result (`subtype: "message"` on the result's message id), and the `encryptedValue` of an imported `ToolCall` or tool message, are stored on the tool call part as `providerMetadata.agui.encryptedValue` and `resultEncryptedValue`, and `toAgUiMessages` sends them back on the tool call and its tool message. Pydantic AI uses them to keep a tool's kind and a failed result's outcome across requests. ([@Yonom](https://github.com/Yonom))

## 0.1.14

### Patch Changes

- [#11099](https://github.com/assistant-ui/assistant-ui/pull/11099) [`e009726`](https://github.com/assistant-ui/assistant-ui/commit/e00972600a98cb0c24eb9388f0710c3cd964d95c) - A2A and AG-UI keep history write bookkeeping and thread switch ownership through shared core helpers. ([@okisdev](https://github.com/okisdev))

- [#11030](https://github.com/assistant-ui/assistant-ui/pull/11030) [`ebf60bc`](https://github.com/assistant-ui/assistant-ui/commit/ebf60bc2daffca9360e577efff527f30533c51f1) - update `@ag-ui/client` to 1.0.5, which takes zod as a peer, so installs no longer pull in a separate zod 3 copy affected by GHSA-mrhx-c7xc-m3w5. ([@Kinfe123](https://github.com/Kinfe123))

- [#11130](https://github.com/assistant-ui/assistant-ui/pull/11130) [`5d99f58`](https://github.com/assistant-ui/assistant-ui/commit/5d99f5862d357696efafc97f65a6ef50070d8139) - The AG-UI run aggregator keeps event dispatch and run lifecycle, with message buffering, routing, text, reasoning, tool calls, activity, subagents and snapshots in their own modules. ([@okisdev](https://github.com/okisdev))

- [#11129](https://github.com/assistant-ui/assistant-ui/pull/11129) [`141ae78`](https://github.com/assistant-ui/assistant-ui/commit/141ae78d102cc79a5f2bd393f5e3919a2fce8b90) - The AG-UI message conversions are split into import, snapshot, export, tool, content and metadata modules behind the same exports. ([@okisdev](https://github.com/okisdev))

- [#11127](https://github.com/assistant-ui/assistant-ui/pull/11127) [`4371b67`](https://github.com/assistant-ui/assistant-ui/commit/4371b679772f53be9f81886cd6a66d81c9d23b0d) - Each AG-UI run owns its agent, event aggregator, tool call buffers, abort controller and drain state, so a replacement run cannot share state with the run it replaces. ([@okisdev](https://github.com/okisdev))

- [#11088](https://github.com/assistant-ui/assistant-ui/pull/11088) [`41d456a`](https://github.com/assistant-ui/assistant-ui/commit/41d456a7d15b3434d04d6f35222c0246c55cec4f) - Move the AG-UI snapshot content merges out of the thread controller into their own module. ([@okisdev](https://github.com/okisdev))

- [#11053](https://github.com/assistant-ui/assistant-ui/pull/11053) [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96) - chore: update dependencies ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`a991d26`](https://github.com/assistant-ui/assistant-ui/commit/a991d26da9eb76d5e0aa3447dc91ea478fc46937), [`5b8b174`](https://github.com/assistant-ui/assistant-ui/commit/5b8b174b22f7bac00b3b498d8e3ea3a6a5457a58), [`e009726`](https://github.com/assistant-ui/assistant-ui/commit/e00972600a98cb0c24eb9388f0710c3cd964d95c), [`2fb6dc5`](https://github.com/assistant-ui/assistant-ui/commit/2fb6dc5e3bd6136a88743e2003b6617abd10c844), [`2895c3a`](https://github.com/assistant-ui/assistant-ui/commit/2895c3a5895cc0c869b5184f8ea75e1bd9ecb915), [`d100669`](https://github.com/assistant-ui/assistant-ui/commit/d1006697e3dcea18a4757fa08923f99558a426ce), [`8451ce8`](https://github.com/assistant-ui/assistant-ui/commit/8451ce89d3586acd0ef3b0a24d95eb5c2897bcac), [`2ee1787`](https://github.com/assistant-ui/assistant-ui/commit/2ee1787105b6b162ba9afd9158e58f96819544ac), [`9b650fa`](https://github.com/assistant-ui/assistant-ui/commit/9b650fa085e95e87a6187ef7eac62bb516c9dda9), [`aa8a5f5`](https://github.com/assistant-ui/assistant-ui/commit/aa8a5f51b70a66503bda2d15b9e94d3bc5863d1a), [`1bd6fca`](https://github.com/assistant-ui/assistant-ui/commit/1bd6fcacb242bbfa3eaf73858a7f32d782941789), [`b69b22e`](https://github.com/assistant-ui/assistant-ui/commit/b69b22e4558429fedae2f97acf41ae83213d506f), [`a8f76b0`](https://github.com/assistant-ui/assistant-ui/commit/a8f76b063a6b09d05c1ba54f53779964d4df84dc), [`e4bf52f`](https://github.com/assistant-ui/assistant-ui/commit/e4bf52f2fca93fd92ee4c1790908129f228d18d0), [`42af5a1`](https://github.com/assistant-ui/assistant-ui/commit/42af5a1dc22e4730a33db3e25837757ff0fcdea8), [`2795c89`](https://github.com/assistant-ui/assistant-ui/commit/2795c8952ea97a5fbb374e34f34ef8edaea4b313), [`bf3b54f`](https://github.com/assistant-ui/assistant-ui/commit/bf3b54f5626c28521017f289499da871c3f75eda), [`47920c3`](https://github.com/assistant-ui/assistant-ui/commit/47920c33a32b867518c5e397dc1e5fb2f7b60ac1), [`eea760d`](https://github.com/assistant-ui/assistant-ui/commit/eea760d02118545f3239f8b364893a16bcd96da5), [`a7dbb80`](https://github.com/assistant-ui/assistant-ui/commit/a7dbb800ca9b676325161196627cdb9317f16746), [`ad3398f`](https://github.com/assistant-ui/assistant-ui/commit/ad3398f172d3e4ac7ca683c6d5b78c112c0729af), [`f2e6c73`](https://github.com/assistant-ui/assistant-ui/commit/f2e6c73fe9cffd922d156e1e1f0e2b22d58f62e5), [`4e44e77`](https://github.com/assistant-ui/assistant-ui/commit/4e44e77052573415c6887f6e208893aa0a5dea17), [`d5d0bdc`](https://github.com/assistant-ui/assistant-ui/commit/d5d0bdce1b30e00d5c5c85bd2ae967ee7c1802bc), [`cdcc62e`](https://github.com/assistant-ui/assistant-ui/commit/cdcc62ea5b3695d414678e20e2f4790d6c7b3676), [`289119e`](https://github.com/assistant-ui/assistant-ui/commit/289119ed2019a0f83f698be867280c9ffd69d3ff), [`bc45388`](https://github.com/assistant-ui/assistant-ui/commit/bc4538871890e2e4dc231a652c543da9e813f0af), [`be7ad7a`](https://github.com/assistant-ui/assistant-ui/commit/be7ad7a218cf59fe590daf216f670d7ba79cc999), [`a28e635`](https://github.com/assistant-ui/assistant-ui/commit/a28e635ab26423447ad9b67bd44b83934931353d), [`b691d36`](https://github.com/assistant-ui/assistant-ui/commit/b691d368a01c7874ff869a3e5e6d58557f3e88b6), [`db46e0b`](https://github.com/assistant-ui/assistant-ui/commit/db46e0b306e19e6af0567fdbcb2364368c0acc75), [`fd9a463`](https://github.com/assistant-ui/assistant-ui/commit/fd9a463981c9fcbeb08248cd4c3d81a70448ffb1), [`d530387`](https://github.com/assistant-ui/assistant-ui/commit/d530387b3f6d9b33183ca8de8254188093617500), [`bff8ee4`](https://github.com/assistant-ui/assistant-ui/commit/bff8ee492648dae73cc34f04256c5a56624a2fa1), [`4b25e17`](https://github.com/assistant-ui/assistant-ui/commit/4b25e17b213e0c0810f25e0ada5f47432a5abec0), [`91222ea`](https://github.com/assistant-ui/assistant-ui/commit/91222ea6f5e7b2e6cd947cd930a9de34e145a6fb), [`68ec75e`](https://github.com/assistant-ui/assistant-ui/commit/68ec75ea3a02cfc5452abd038cb3e15796796ff9), [`51e1678`](https://github.com/assistant-ui/assistant-ui/commit/51e1678f7d534b0d4b4934c457b194e4eb89a4cd), [`b2c76f7`](https://github.com/assistant-ui/assistant-ui/commit/b2c76f70eb60751adc528564da219ddfa05c20ba), [`4b1a02d`](https://github.com/assistant-ui/assistant-ui/commit/4b1a02d351179bea3c421a17ba358ac55180ac26), [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96), [`a8810b4`](https://github.com/assistant-ui/assistant-ui/commit/a8810b47d02a0ffb17c7fc2e6924c52fd3d373eb), [`6ab65f9`](https://github.com/assistant-ui/assistant-ui/commit/6ab65f95b0ec94cba37fb920fbf0165bf6f95017), [`355ddda`](https://github.com/assistant-ui/assistant-ui/commit/355ddda88168c73bf230d600cfd9f05a7e00d289), [`31c0330`](https://github.com/assistant-ui/assistant-ui/commit/31c03309558f9e7194d67edf1fecdb10a7427f97), [`bbf23b7`](https://github.com/assistant-ui/assistant-ui/commit/bbf23b7b76b90f461b3425bc8acc709f14f0b67e), [`d74944a`](https://github.com/assistant-ui/assistant-ui/commit/d74944a521694360c1e7109959be33283cf1ccab), [`97e3493`](https://github.com/assistant-ui/assistant-ui/commit/97e3493105486ba27a2fcfb433ba29a11d7764de), [`ec87d84`](https://github.com/assistant-ui/assistant-ui/commit/ec87d84bdb290c25904f0d1ad086cdd14e95908a), [`34763e5`](https://github.com/assistant-ui/assistant-ui/commit/34763e5a1482c2837511e2b6444b812f6fec3106), [`8dae77b`](https://github.com/assistant-ui/assistant-ui/commit/8dae77b53ae97acebf9110b6c492a9b131ab7faa), [`e53af3f`](https://github.com/assistant-ui/assistant-ui/commit/e53af3fe1bd57697556bd2344b2e57b46f9aa26a), [`2439aa3`](https://github.com/assistant-ui/assistant-ui/commit/2439aa334daf5f194fa186d034a9c7726c6e54f0), [`54f6132`](https://github.com/assistant-ui/assistant-ui/commit/54f6132b91bc723a5b18f5ad61f0fcc8ed7acdff), [`6943a46`](https://github.com/assistant-ui/assistant-ui/commit/6943a467474cfcbae1e3f8ba6efc438b5c1e79f4), [`0270612`](https://github.com/assistant-ui/assistant-ui/commit/0270612b0cf64dae32ba22d88c4c36c9cd436433), [`4dffb96`](https://github.com/assistant-ui/assistant-ui/commit/4dffb962dbd5c4f79cfb8f6c110d5d8da41a281c), [`efff6a5`](https://github.com/assistant-ui/assistant-ui/commit/efff6a5152fedabd0c1cb7d641a78d8635146c20), [`3c051c3`](https://github.com/assistant-ui/assistant-ui/commit/3c051c3a1798ea8a8918234052dff9da93fdaf65), [`d4845a6`](https://github.com/assistant-ui/assistant-ui/commit/d4845a676fa012c41810ba6b5ecde5f6de213562), [`511b5e2`](https://github.com/assistant-ui/assistant-ui/commit/511b5e25bf59a98208aaa71f84c65d768efc825f), [`abf7d6a`](https://github.com/assistant-ui/assistant-ui/commit/abf7d6ae0a98c0cf2c23ac48f12837e7b3120971), [`f386a90`](https://github.com/assistant-ui/assistant-ui/commit/f386a901795bd4d29327b5cd53e0a33f717b331f), [`a6b8b31`](https://github.com/assistant-ui/assistant-ui/commit/a6b8b31bdecb366466203f8e91ddb0453db23556), [`e266c7d`](https://github.com/assistant-ui/assistant-ui/commit/e266c7d7297f654f1bc90980150bf571254e4638), [`7c611b5`](https://github.com/assistant-ui/assistant-ui/commit/7c611b5ad84140ab3d2d81887d2ed0a8e6c39607), [`b1521b0`](https://github.com/assistant-ui/assistant-ui/commit/b1521b02f1699c9d678d618239487912335082c6), [`62c65b3`](https://github.com/assistant-ui/assistant-ui/commit/62c65b30e7385654d07f2c15130330646c1cd1e9), [`f24804a`](https://github.com/assistant-ui/assistant-ui/commit/f24804af49ed2bd91bf9f2204a8cb1bcc6f16a39), [`bff8ee4`](https://github.com/assistant-ui/assistant-ui/commit/bff8ee492648dae73cc34f04256c5a56624a2fa1), [`43dccaa`](https://github.com/assistant-ui/assistant-ui/commit/43dccaab8b0dc41623afd090d96f43df8e7133b0)]:
  - assistant-stream@0.3.60
  - @assistant-ui/core@0.3.39
  - @assistant-ui/generative-ui@0.0.14

## 0.1.13

### Patch Changes

- [#10785](https://github.com/assistant-ui/assistant-ui/pull/10785) [`88c701d`](https://github.com/assistant-ui/assistant-ui/commit/88c701d6c249fddca40769ea71e4da38ef15a59d) - Tool UIs on the AG-UI runtime now receive partially parsed `args` while a tool call's arguments are streaming, instead of an empty object until the argument JSON closes. The aggregator feeds each `TOOL_CALL_ARGS` delta into the shared incremental JSON object parser, so tool UIs that render from their arguments (generative UI, forms, long text fields) build up progressively, matching the AI SDK runtime. ([@egg119](https://github.com/egg119))
- Updated dependencies []:
  - @assistant-ui/generative-ui@0.0.13

## 0.1.12

### Patch Changes

- [#10767](https://github.com/assistant-ui/assistant-ui/pull/10767) [`c056b2c`](https://github.com/assistant-ui/assistant-ui/commit/c056b2cbb17ee454e0414915524124b7eb4594a7) - Leaving a durable run midway stores its reply as interrupted by the connection instead of cancelled, so another tab or a remount takes the run over. ([@okisdev](https://github.com/okisdev))

- [#10750](https://github.com/assistant-ui/assistant-ui/pull/10750) [`3ebd6d2`](https://github.com/assistant-ui/assistant-ui/commit/3ebd6d27281fd63d7542d79a341649368435d9ba) - A run rejoined in flight gives its assistant message the agent's id when the message has no content yet, so every client following the run stores one answer. ([@okisdev](https://github.com/okisdev))

- [#10743](https://github.com/assistant-ui/assistant-ui/pull/10743) [`667e2ee`](https://github.com/assistant-ui/assistant-ui/commit/667e2eed2613310c2f74a659426ca5c3656cfdeb) - Interrupts keep the `subagentRunId` that names the suspended subagent they belong to, so an app can render and answer a subagent's interrupt in place. ([@okisdev](https://github.com/okisdev))

- [#10704](https://github.com/assistant-ui/assistant-ui/pull/10704) [`03c0650`](https://github.com/assistant-ui/assistant-ui/commit/03c06506107f55a7bc11bed616a2fed06af8a8ba) - Adapters that install `@assistant-ui/core` declare `@assistant-ui/store` and `@assistant-ui/tap` as peers, so strict installers such as Yarn PnP resolve the single copy the app provides. `@assistant-ui/react-ag-ui` also forwards the `zod` peer that `@ag-ui/client` declares. ([@okisdev](https://github.com/okisdev))

- [#10714](https://github.com/assistant-ui/assistant-ui/pull/10714) [`ac873e5`](https://github.com/assistant-ui/assistant-ui/commit/ac873e5d3aded57180cbb8f2ec17fa109db6e4cd) - RuntimeExtras gains `useExtras`, which the React Compiler recognizes as a hook, and `use` is deprecated. ([@okisdev](https://github.com/okisdev))

- [#10734](https://github.com/assistant-ui/assistant-ui/pull/10734) [`784c085`](https://github.com/assistant-ui/assistant-ui/commit/784c085a015994fb3fde389379ac7485c7c624a1) - An assistant message that never receives a server id keeps its id when its run finishes, so its row no longer remounts at the end of the run. ([@okisdev](https://github.com/okisdev))

- [#10736](https://github.com/assistant-ui/assistant-ui/pull/10736) [`4645634`](https://github.com/assistant-ui/assistant-ui/commit/464563474a0ec7fe10327510221d471ff80cd3d3) - A locally created assistant message keeps its row mounted when the agent first names it; the agent's id moves to `metadata.custom.agui.messageId` and is still what outbound history and snapshot reconciliation use. A message created directly under the agent's id keeps it as `message.id` without `metadata.custom.agui.messageId`. History writes keep their persisted record ids and parent links, and history bookkeeping no longer carries over between threads. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`74199f8`](https://github.com/assistant-ui/assistant-ui/commit/74199f892e29cc9377eb13b515de64a0ccadaf08), [`01d3fd7`](https://github.com/assistant-ui/assistant-ui/commit/01d3fd7519f6b4e16043285c7f03658fd7e4e685), [`974347f`](https://github.com/assistant-ui/assistant-ui/commit/974347f28c8e37e7dbde8ed526ce0363fe346cb6), [`ac873e5`](https://github.com/assistant-ui/assistant-ui/commit/ac873e5d3aded57180cbb8f2ec17fa109db6e4cd), [`9906ce6`](https://github.com/assistant-ui/assistant-ui/commit/9906ce658c309e57b138c5232f2fb1b09cdb55f8), [`3c1497d`](https://github.com/assistant-ui/assistant-ui/commit/3c1497d5ed2b4821a8f2007cc0aa8361e58b24d6), [`50efa27`](https://github.com/assistant-ui/assistant-ui/commit/50efa27e67989bd3104805047e8a444fe2a18e32), [`c66dab9`](https://github.com/assistant-ui/assistant-ui/commit/c66dab996f43619fb8ed6e4e6e673726f0e70da3), [`709a0cc`](https://github.com/assistant-ui/assistant-ui/commit/709a0cc74b14b6196b9e9466ecac58b502ae70e5), [`aea6e31`](https://github.com/assistant-ui/assistant-ui/commit/aea6e313402681acd45cc23bdadcfe7d37cd2e03), [`ed4e645`](https://github.com/assistant-ui/assistant-ui/commit/ed4e64513d5e34a38488b5e77a390a7c5878b0b1), [`297420f`](https://github.com/assistant-ui/assistant-ui/commit/297420f1dcaf28965762dd4ceb3e2ae6799d352d)]:
  - @assistant-ui/core@0.3.38
  - assistant-stream@0.3.59

## 0.1.11

### Patch Changes

- [#10595](https://github.com/assistant-ui/assistant-ui/pull/10595) [`4e3eecb`](https://github.com/assistant-ui/assistant-ui/commit/4e3eecb04602a735f629b58c1bc6d639ab5a3676) - fix: never run a frontend tool's `execute` for a tool call that an interrupt names, including when the approval UI cannot show that interrupt, and project nothing when two gates share one interrupt id so one decision answers one call ([@Yonom](https://github.com/Yonom))

- [#10680](https://github.com/assistant-ui/assistant-ui/pull/10680) [`a318fd4`](https://github.com/assistant-ui/assistant-ui/commit/a318fd4c729ad36b0af41c42a867260d825c552b) - Set `isRunning` to false at `RUN_FINISHED` while the response stays open for server cleanup, unless a continuation is already owed. A send, tool result continuation, interrupt response, or `steerAway` submitted during cleanup waits for the finished response to close on its own before starting another request, with `isRunning` true while waiting. Only the latest waiting send starts a request, carrying all queued user messages. Stop still aborts the response. Unmount and a thread switch abort it too, except for an agent that implements `connect()`, which is detached while its run continues on the server. Stop leaves an interrupt whose answer was waiting on cleanup answerable. ([@gentil93](https://github.com/gentil93))
  
  Record tool approvals that leave other gates undecided immediately during cleanup, and wait for the response to close only when an approval completes the batch. Reject displaced interrupt responses, completing tool approvals, and `steerAway` calls with the busy error before changing the thread. Name the submitted method in a displaced tool approval's busy error. Carry a deferred A2UI action exactly once in a user request already waiting for cleanup. If no action is waiting and the finished run leaves an interrupt pending, drop the deferred A2UI action.
  
  Handle sequential runs in one response independently, stopping `isRunning` at each `RUN_FINISHED` unless a continuation is already owed, and settling the current run's subagent calls when the response ends without a finish event. Ignore a sequential run in full if its `RUN_STARTED` arrives after an action begins waiting for cleanup, while allowing an already accepted run to finish streaming. Clear `isRunning` when a deferred replay continuation cannot resume because its stored approval is invalid.
- Updated dependencies [[`528bfe9`](https://github.com/assistant-ui/assistant-ui/commit/528bfe964f1306f7070fd4efe034873b5f1cfe45), [`f1a812d`](https://github.com/assistant-ui/assistant-ui/commit/f1a812d2d1a6c824ea397d798a9b158f750b7804), [`8f30cfc`](https://github.com/assistant-ui/assistant-ui/commit/8f30cfc76b6e1483cc390a293eafc4d8fffb2bcd), [`11afc02`](https://github.com/assistant-ui/assistant-ui/commit/11afc0276e87cc0834342d6fdeeaaf0595fccdbe), [`7250300`](https://github.com/assistant-ui/assistant-ui/commit/7250300f918ab54bf53d92ef07de3e56ae81ac2e), [`d9a7f68`](https://github.com/assistant-ui/assistant-ui/commit/d9a7f68b5a38fcc3f68b5acf127f71dd5b8a6837), [`cba4061`](https://github.com/assistant-ui/assistant-ui/commit/cba406112b09de49e99764b51a9d90a8ca952cc7), [`51b4613`](https://github.com/assistant-ui/assistant-ui/commit/51b46137424e8b1041bf7f5b27ab6a9e6fe87d26), [`8c67589`](https://github.com/assistant-ui/assistant-ui/commit/8c67589ca1b3ffac888c19e9a2759ee7c052ce4b), [`48b920e`](https://github.com/assistant-ui/assistant-ui/commit/48b920eebdfbbe169bd408782fd7f364e84e9621), [`b43be24`](https://github.com/assistant-ui/assistant-ui/commit/b43be2420a395ec193a01a8e85bf818c76a7cc90), [`8b606de`](https://github.com/assistant-ui/assistant-ui/commit/8b606de5b53572fb3da8be799f7324031b885524), [`72080a9`](https://github.com/assistant-ui/assistant-ui/commit/72080a9af34364a2a13d61ddda3623b9893c5b13), [`334bf5c`](https://github.com/assistant-ui/assistant-ui/commit/334bf5cfc2e86756bf1d6cb2001d11926c73dba4), [`0f49172`](https://github.com/assistant-ui/assistant-ui/commit/0f49172e1d7d7152e0665ddedb10f3b7f73e2425)]:
  - @assistant-ui/core@0.3.37
  - assistant-stream@0.3.58
  - @assistant-ui/store@0.3.24
  - @assistant-ui/generative-ui@0.0.12

## 0.1.10

### Patch Changes

- [#10556](https://github.com/assistant-ui/assistant-ui/pull/10556) [`8b3bbd4`](https://github.com/assistant-ui/assistant-ui/commit/8b3bbd4b335ab814366230ac8dc86a5e46fb102f) - Send a message that joins several steps back as one step at a time: each step's reasoning, then its assistant record, then its tool results. Signed reasoning with empty text is kept, and redacted blocks go back to the step they arrived in. Backends that rebuild history from the request, like pydantic-ai on Claude with extended thinking, no longer reject follow-ups and tool continuations after `joinStrategy: "concat-content"`. ([@Yonom](https://github.com/Yonom))

- [#10559](https://github.com/assistant-ui/assistant-ui/pull/10559) [`b2311ec`](https://github.com/assistant-ui/assistant-ui/commit/b2311ec7a8a15533a20e3ff206653dd0f020ef8e) - `resumeRun` without a `stream` follows the run in flight through the history adapter's `resume()` or the agent's `connect()`, instead of starting the agent again. It starts a new run only when the agent has no `connect()` and the adapter has no `resume()`. ([@Yonom](https://github.com/Yonom))

- [#10520](https://github.com/assistant-ui/assistant-ui/pull/10520) [`53ab9cb`](https://github.com/assistant-ui/assistant-ui/commit/53ab9cbae076b569b37189795b93b71af0a40117) - Persist the answer selected by a snapshot to history when the stream ends without a terminal event. ([@okisdev](https://github.com/okisdev))

- [#10521](https://github.com/assistant-ui/assistant-ui/pull/10521) [`606035d`](https://github.com/assistant-ui/assistant-ui/commit/606035d3cb1d9367742029b874ab226837805c61) - Keep a tool call on one message when `joinAdjacentAssistantMessages` folds the active assistant during a snapshot head move. ([@okisdev](https://github.com/okisdev))

- [#10464](https://github.com/assistant-ui/assistant-ui/pull/10464) [`dd278e5`](https://github.com/assistant-ui/assistant-ui/commit/dd278e5098773ebe2d9b7dfb6ebcff4263b2b751) - Preserve event ownership across snapshot head moves and retain tool approval gates on their calls. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`7854908`](https://github.com/assistant-ui/assistant-ui/commit/7854908de003619397e9e30c578eb926246d2068), [`a62f296`](https://github.com/assistant-ui/assistant-ui/commit/a62f2969ce2d24efd405548e80c486f8409f407d)]:
  - @assistant-ui/core@0.3.36

## 0.1.9

### Patch Changes

- [#10301](https://github.com/assistant-ui/assistant-ui/pull/10301) [`49ad838`](https://github.com/assistant-ui/assistant-ui/commit/49ad838fe664d854ebff97e43ec5caeef17af216) - Add an opt-in `joinAdjacentAssistantMessages` option to `fromAgUiMessages` and `useAgUiRuntime`. It joins adjacent assistant records into one message, with a user message as the only turn boundary, for backends whose history gives each record of a turn an id of its own. ([@gentil93](https://github.com/gentil93))

- [#10465](https://github.com/assistant-ui/assistant-ui/pull/10465) [`9efb741`](https://github.com/assistant-ui/assistant-ui/commit/9efb741c79a3cc3d4250bad4b3e5572d64409998) - Batch AG-UI streaming delta notifications within a task while keeping lifecycle updates synchronous. ([@rupic-app](https://github.com/apps/rupic-app))

## 0.1.8

### Patch Changes

- [#10422](https://github.com/assistant-ui/assistant-ui/pull/10422) [`75c0162`](https://github.com/assistant-ui/assistant-ui/commit/75c0162c3426fa930a7b70b43c22a7d94796b7b1) - feat: rejoin an in-flight run through `agent.connect()` when a thread loads or is switched to with `unstable_resume` and the history adapter has no `resume()`; leaving such a thread detaches from the run instead of aborting it ([@Yonom](https://github.com/Yonom))

## 0.1.7

### Patch Changes

- Updated dependencies [[`0482b22`](https://github.com/assistant-ui/assistant-ui/commit/0482b22d08283b4aabcc2b9ec58d8a6d6dc256e2)]:
  - @assistant-ui/generative-ui@0.0.11

## 0.1.6

### Patch Changes

- [#10461](https://github.com/assistant-ui/assistant-ui/pull/10461) [`437b410`](https://github.com/assistant-ui/assistant-ui/commit/437b410726e283798ff3b61b0f4209129225e2fa) - Route AG-UI events to the assistant message they name after a messages snapshot moves the head, so later text, tool calls, results, and sub-agent output stay on the earlier answer, and an answer cut off by a disconnect settles as incomplete. ([@okisdev](https://github.com/okisdev))

- [#10429](https://github.com/assistant-ui/assistant-ui/pull/10429) [`21f88ce`](https://github.com/assistant-ui/assistant-ui/commit/21f88ceebbe09250ce27160796a92cb0f5f14f47) - Keep an assistant answer running when a later snapshot adds a tool call to the current head. ([@rupic-app](https://github.com/apps/rupic-app))

## 0.1.5

### Patch Changes

- [#10451](https://github.com/assistant-ui/assistant-ui/pull/10451) [`66a8f32`](https://github.com/assistant-ui/assistant-ui/commit/66a8f3225886bfaa9c88aff22aebd0412d2614a5) - an Assistant Cloud reply whose run went stale after it wrote content is now a regular error with Regenerate (`message.runState` is undefined for it), and only a reply that wrote nothing reads as `runState: "stale"`. For that reply, `ActionBarPrimitive.Resume` deletes it and its stored row and runs again from the user message, with no branch; a runtime that cannot delete messages starts a new branch as before. `useAgUiRuntime` now supports deleting a message, which also removes its stored history entry. Regenerate is disabled while another tab still drives the run. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`66a8f32`](https://github.com/assistant-ui/assistant-ui/commit/66a8f3225886bfaa9c88aff22aebd0412d2614a5)]:
  - @assistant-ui/core@0.3.35

## 0.1.4

### Patch Changes

- [#10444](https://github.com/assistant-ui/assistant-ui/pull/10444) [`2c298df`](https://github.com/assistant-ui/assistant-ui/commit/2c298dfa8392926f6b206cadf1c8cf0791e8030e) - Persist assistant messages that a snapshot adds during a run, including an answer the snapshot moves the run onto or delivers on its own. A run's assistants that were never written are appended first, in branch order, so the stored head ends on the thread's last message. ([@Yonom](https://github.com/Yonom))

- [#10444](https://github.com/assistant-ui/assistant-ui/pull/10444) [`2c298df`](https://github.com/assistant-ui/assistant-ui/commit/2c298dfa8392926f6b206cadf1c8cf0791e8030e) - Settle a sub-agent message that a messages snapshot left waiting on its own tool call when the run ends without RUN_FINISHED. ([@Yonom](https://github.com/Yonom))

## 0.1.3

### Patch Changes

- [#10288](https://github.com/assistant-ui/assistant-ui/pull/10288) [`ece6d9e`](https://github.com/assistant-ui/assistant-ui/commit/ece6d9ed29f9d93f71b7750b822ebc27d4a43c71) - send the agent's initialState on a thread's first request, with each thread starting from it even when threads share one agent ([@rupic-app](https://github.com/apps/rupic-app))

- [#10358](https://github.com/assistant-ui/assistant-ui/pull/10358) [`855e9fa`](https://github.com/assistant-ui/assistant-ui/commit/855e9fafc30d026c6889737c605395746e546336) - Keep moved-off assistant messages settled across repeated snapshots and attach streamed tool results to their originating message. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`8e3da5f`](https://github.com/assistant-ui/assistant-ui/commit/8e3da5fbafd9cc61b52f47cd367c7908958bbfb2), [`47b6556`](https://github.com/assistant-ui/assistant-ui/commit/47b6556da134f3f52447c6f8325523e89b3b1f4f), [`45e7b34`](https://github.com/assistant-ui/assistant-ui/commit/45e7b34f0fd632f9bd5e857fe40bcad2a50c1a17), [`9755dbd`](https://github.com/assistant-ui/assistant-ui/commit/9755dbdd77b81aa5d7deca0b0cca6264b85f5de4), [`3f91b8a`](https://github.com/assistant-ui/assistant-ui/commit/3f91b8ae271c810f65d0f60d9b6d4b655c00a423), [`27d4bb8`](https://github.com/assistant-ui/assistant-ui/commit/27d4bb82926072f80b72169548fdebf47f96e357), [`f0c5845`](https://github.com/assistant-ui/assistant-ui/commit/f0c584556f637203386830e8648e5a5231ca8340)]:
  - assistant-stream@0.3.57
  - @assistant-ui/generative-ui@0.0.10
  - @assistant-ui/core@0.3.34

## 0.1.2

### Patch Changes

- [#10326](https://github.com/assistant-ui/assistant-ui/pull/10326) [`afecce7`](https://github.com/assistant-ui/assistant-ui/commit/afecce731c3a6cdaecfc85daf423aa81efd3c9c1) - Render subagent messages that a `MESSAGES_SNAPSHOT` tags with `subagentRunId` once, nested under the tool call that `SUBAGENT_STARTED` announced for the run in the same session, instead of a second time in the parent thread. ([@gialup03](https://github.com/gialup03))

- [#10340](https://github.com/assistant-ui/assistant-ui/pull/10340) [`0cf1211`](https://github.com/assistant-ui/assistant-ui/commit/0cf12115d50d4549e214974290e16b6b8251fb8f) - Keep an answered AG-UI interrupt, and a tool result or MCP app snapshot that arrives later, after a reload. The settled message is now written through the history adapter's `update`, also while its first `append` is still pending. ([@rogiervandergeer](https://github.com/rogiervandergeer))

- [#10303](https://github.com/assistant-ui/assistant-ui/pull/10303) [`fac975b`](https://github.com/assistant-ui/assistant-ui/commit/fac975be228fa24d9ac91a1ea243117fee2d4f87) - Keep streaming a nested subagent transcript after a `MESSAGES_SNAPSHOT` instead of freezing it at its first update. ([@gialup03](https://github.com/gialup03))

- [#10352](https://github.com/assistant-ui/assistant-ui/pull/10352) [`4f8d78b`](https://github.com/assistant-ui/assistant-ui/commit/4f8d78b47a1418ab831faf0216a62ed41708bbf2) - Keep a snapshot-only AG-UI answer running while its stream is active and settle it correctly on stream completion. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10177](https://github.com/assistant-ui/assistant-ui/pull/10177) [`fd46df3`](https://github.com/assistant-ui/assistant-ui/commit/fd46df3a4f29c8b917682d97af075fda3bbafe92) - Send an empty state for AG-UI runs before a snapshot exists. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10156](https://github.com/assistant-ui/assistant-ui/pull/10156) [`2dc77cf`](https://github.com/assistant-ui/assistant-ui/commit/2dc77cf77810d7d512783323989b2f2c345e032b) - Send file parts with `sourceType: "id"` as AG-UI file sources instead of inline bytes, preserving provider handles through snapshot round trips. A file source in a `MESSAGES_SNAPSHOT` user message now also imports as an attachment, so the handle stays visible in the thread. ([@clean99](https://github.com/clean99))

- [#10336](https://github.com/assistant-ui/assistant-ui/pull/10336) [`05ca77f`](https://github.com/assistant-ui/assistant-ui/commit/05ca77fc9c568087421100a705d61151afb8dbdd) - Keep an active answer running when an AG-UI snapshot includes an unresolved tool call, so stream cleanup and snapshot head moves can settle the answer and nested assistants. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10203](https://github.com/assistant-ui/assistant-ui/pull/10203) [`4b47dcf`](https://github.com/assistant-ui/assistant-ui/commit/4b47dcf9c5f3d60f7365572524f49c5d9bf23fc2) - Settle interrupted HTTP streams as incomplete without overwriting snapshot content. Transport finalization no longer synthesizes a successful run completion. ([@stevan-borus](https://github.com/stevan-borus))

- [#10180](https://github.com/assistant-ui/assistant-ui/pull/10180) [`1f60edd`](https://github.com/assistant-ui/assistant-ui/commit/1f60edd97c50e59734001c4a00b157552d19fbe4) - Preserve AG-UI tool result metadata on the matching tool call part during streaming and cross-run completion, and send it back on export. ([@diefergil](https://github.com/diefergil))
- Updated dependencies [[`7175a10`](https://github.com/assistant-ui/assistant-ui/commit/7175a10aca4ecd8ce97939747bdfcfe7171ba8df), [`932c1c2`](https://github.com/assistant-ui/assistant-ui/commit/932c1c23995181185b4053bb6fd90b020184df12), [`7129a47`](https://github.com/assistant-ui/assistant-ui/commit/7129a47e00a0177d6dec9a62f16e1a33c2d99c9d), [`becf077`](https://github.com/assistant-ui/assistant-ui/commit/becf0772bbb53f9a1f03b23b7eee15401c6380a9), [`154299c`](https://github.com/assistant-ui/assistant-ui/commit/154299cac40d59ffa2a35f4121e2a584d6f79f5e), [`8a8d32e`](https://github.com/assistant-ui/assistant-ui/commit/8a8d32e544dfed8988fb845b13f71ea099792ae1), [`f8da439`](https://github.com/assistant-ui/assistant-ui/commit/f8da439defda5e2c10453718f4455a9a2d787af2), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`e12509b`](https://github.com/assistant-ui/assistant-ui/commit/e12509bde082f37562a5e575384b085a266a85e9), [`4e5de95`](https://github.com/assistant-ui/assistant-ui/commit/4e5de95d58b17b50ee55dba239c4628e148c2c4c), [`805176a`](https://github.com/assistant-ui/assistant-ui/commit/805176a223f9494fb607522fc9e344f63d78db35), [`a219b67`](https://github.com/assistant-ui/assistant-ui/commit/a219b67a9f95225f78b96a07d8ca47070ab4328a), [`c6388b6`](https://github.com/assistant-ui/assistant-ui/commit/c6388b6cd3ee13d18fbc9f46fcc32ed1c3014497), [`1642938`](https://github.com/assistant-ui/assistant-ui/commit/164293899db2f63ffd1d58af1c73b66390160e0a), [`d13fa6c`](https://github.com/assistant-ui/assistant-ui/commit/d13fa6cba63829f5290a01d0e12169f66fafdf9e), [`38496db`](https://github.com/assistant-ui/assistant-ui/commit/38496dba9535cd676ced498fb8e13c31dc21f1c3), [`c70a5d9`](https://github.com/assistant-ui/assistant-ui/commit/c70a5d9290a4b75fadb4d8c815586dbdcf94892b), [`aa85f00`](https://github.com/assistant-ui/assistant-ui/commit/aa85f00fae9b1db460bf2329ad188bfe152a58ed), [`ca50ff7`](https://github.com/assistant-ui/assistant-ui/commit/ca50ff7a05f976b76abf3140058f7b9027769dd5), [`73704c0`](https://github.com/assistant-ui/assistant-ui/commit/73704c0cceb31fb744a872660824eab11416b481), [`d389c28`](https://github.com/assistant-ui/assistant-ui/commit/d389c28fc6fab8d5e4d940e925d3973b5811282c), [`5829349`](https://github.com/assistant-ui/assistant-ui/commit/5829349a8cbca2b017c3af7e0b70bf90cd47a44c), [`26cde12`](https://github.com/assistant-ui/assistant-ui/commit/26cde127d6993bac8f10967b2c70f320e02213fe), [`78e2ea8`](https://github.com/assistant-ui/assistant-ui/commit/78e2ea8b02f643d1345b1444728b9484e6a333fa), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`a96e62f`](https://github.com/assistant-ui/assistant-ui/commit/a96e62f89da310602b716821dd91b9525f94cbb5), [`2dc77cf`](https://github.com/assistant-ui/assistant-ui/commit/2dc77cf77810d7d512783323989b2f2c345e032b), [`fc2572a`](https://github.com/assistant-ui/assistant-ui/commit/fc2572a90898259c3e3726e3fab1a3d61baeabc4), [`620389a`](https://github.com/assistant-ui/assistant-ui/commit/620389ad592ce9897b38b801e0e098527af6fcaf), [`4cbd354`](https://github.com/assistant-ui/assistant-ui/commit/4cbd354ad8e8eb9166af18c9d7e1cad9ee3c1b3f), [`207d06b`](https://github.com/assistant-ui/assistant-ui/commit/207d06b6be56185f232df9ffac927565f8684619)]:
  - @assistant-ui/core@0.3.33
  - assistant-stream@0.3.56
  - @assistant-ui/generative-ui@0.0.9
  - @assistant-ui/store@0.3.23

## 0.1.1

### Patch Changes

- [#10124](https://github.com/assistant-ui/assistant-ui/pull/10124) [`7beac6f`](https://github.com/assistant-ui/assistant-ui/commit/7beac6fc271435b8c60e842a8e5ba327725d25e2) - Keep frontend tool results when an AG-UI snapshot moves their assistant message to a new parent. ([@okisdev](https://github.com/okisdev))

- [#10129](https://github.com/assistant-ui/assistant-ui/pull/10129) [`f412afd`](https://github.com/assistant-ui/assistant-ui/commit/f412afd89e6415632c2d016b2eb5caf8355724e1) - Preserve files in tool `modelContent` when sending AG-UI tool results instead of reducing them to text. ([@clean99](https://github.com/clean99))

- [#10114](https://github.com/assistant-ui/assistant-ui/pull/10114) [`af8adbf`](https://github.com/assistant-ui/assistant-ui/commit/af8adbf31338aa2c19f6a5e536d6c1bbc242710c) - Preserve message identity, partial text, frontend tool results and pending approval decisions when an AG-UI run resumes by replaying its selected assistant turn. ([@diefergil](https://github.com/diefergil))

- [#10115](https://github.com/assistant-ui/assistant-ui/pull/10115) [`d39471a`](https://github.com/assistant-ui/assistant-ui/commit/d39471a5d92b576ca600c5dd5886051418471310) - Preserve deferred tool result owners across AG-UI snapshots and resume only when the current turn is ready. ([@diefergil](https://github.com/diefergil))
- Updated dependencies [[`e0b8d19`](https://github.com/assistant-ui/assistant-ui/commit/e0b8d1905ead37a913a2161e98cdf6e9a8a91d24), [`a94e703`](https://github.com/assistant-ui/assistant-ui/commit/a94e703111de0bed074f8bb71b7ba41f753fc6b4), [`24b84e5`](https://github.com/assistant-ui/assistant-ui/commit/24b84e51911a539b20c9f7000f64c09e6c9f253e), [`86040b7`](https://github.com/assistant-ui/assistant-ui/commit/86040b77b3a6c0929ac9ac6505d3012e8a9435e1), [`8a99840`](https://github.com/assistant-ui/assistant-ui/commit/8a99840fae250b92b77114128dd2105a9cfabb87), [`e4564a4`](https://github.com/assistant-ui/assistant-ui/commit/e4564a484574ac74127bc905abdcb609a7418cd5), [`3a969f2`](https://github.com/assistant-ui/assistant-ui/commit/3a969f2c7e75b3ff73213fe54d1b09b8079fe939), [`b8baa3d`](https://github.com/assistant-ui/assistant-ui/commit/b8baa3d7cefca13fbe30f57562c45ee541ac8852), [`212f4ea`](https://github.com/assistant-ui/assistant-ui/commit/212f4ea5757d5870ffb3edc6598643b9ff915d56), [`46b927d`](https://github.com/assistant-ui/assistant-ui/commit/46b927d795f45361e0c29f93a29a530e20825881), [`86eb7d4`](https://github.com/assistant-ui/assistant-ui/commit/86eb7d42c396d948e0b591eb37fee94f2a6791f5), [`4079e2a`](https://github.com/assistant-ui/assistant-ui/commit/4079e2a12677fa4dd241bc2a23963b5a817b824e), [`2a09296`](https://github.com/assistant-ui/assistant-ui/commit/2a092963635f01a92127616face31e036e268537)]:
  - @assistant-ui/core@0.3.32
  - assistant-stream@0.3.55
  - @assistant-ui/generative-ui@0.0.8

## 0.1.0

### Minor Changes

- [#9978](https://github.com/assistant-ui/assistant-ui/pull/9978) [`14c9a38`](https://github.com/assistant-ui/assistant-ui/commit/14c9a382e68bb180bebd9da170041d5d55336628) - <!-- caret-break: intended --> ([@okisdev](https://github.com/okisdev))
  
  run on `@ag-ui/client` 1.0 and drop the legacy event paths it upgrades itself (`THINKING_*`, `TEXT_MESSAGE_CHUNK`, `TOOL_CALL_CHUNK`, untyped events). a `cancelled` run outcome ends the run as cancelled, `pendingToolCallIds` decides which tool calls keep the run waiting, an expired interrupt can still be cancelled, tool results keep content parts, and file source parts survive a history round trip. apps on `@ag-ui/client` 0.0.x stay on `@assistant-ui/react-ag-ui` 0.0.x.

### Patch Changes

- [#9988](https://github.com/assistant-ui/assistant-ui/pull/9988) [`523be71`](https://github.com/assistant-ui/assistant-ui/commit/523be71253dccecefc686c86abd6899e2a1c2cea) - keep an assistant message that a run splits off with an unanswered tool call waiting for its result, so the call can still be answered and the run resumes from the turn's last message ([@okisdev](https://github.com/okisdev))

- [#9937](https://github.com/assistant-ui/assistant-ui/pull/9937) [`42a7c08`](https://github.com/assistant-ui/assistant-ui/commit/42a7c084724488e917e26abd9ba7b27145815af1) - rename the ag-ui thread runtime core to AgUiThreadController ([@okisdev](https://github.com/okisdev))

- [#9932](https://github.com/assistant-ui/assistant-ui/pull/9932) [`135ea67`](https://github.com/assistant-ui/assistant-ui/commit/135ea67dc5299d05af907087ebefc08330c69628) - extract ag-ui thread state into a reducer ([@okisdev](https://github.com/okisdev))

- [#9987](https://github.com/assistant-ui/assistant-ui/pull/9987) [`f46724b`](https://github.com/assistant-ui/assistant-ui/commit/f46724bb0b7aafe88c00c60d6c9209569c52b6d7) - keep the wire order of user text and media parts through a history round trip instead of merging the text and moving media after it ([@okisdev](https://github.com/okisdev))

- [#9927](https://github.com/assistant-ui/assistant-ui/pull/9927) [`1b62b6b`](https://github.com/assistant-ui/assistant-ui/commit/1b62b6b894e9ff73032848598f0acb99f8748c37) - share the history write chain between the ag-ui and a2a runtimes ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`be34094`](https://github.com/assistant-ui/assistant-ui/commit/be3409456350451ce46ce3988e47fc50f5a7811c), [`e553142`](https://github.com/assistant-ui/assistant-ui/commit/e55314209965381f6f9621418340425ff55a643f), [`770a07f`](https://github.com/assistant-ui/assistant-ui/commit/770a07f355641e8dbf7f75a9d3427b457258d188), [`dd1acfc`](https://github.com/assistant-ui/assistant-ui/commit/dd1acfc394dcf97befc52530d105e8344344564a), [`986fb1f`](https://github.com/assistant-ui/assistant-ui/commit/986fb1fff9c694e904b19d5d1dae6e77358c1fbe), [`5c27b22`](https://github.com/assistant-ui/assistant-ui/commit/5c27b2220dff039b2a74152ab62ab588265c6424), [`1ebb427`](https://github.com/assistant-ui/assistant-ui/commit/1ebb427a7dfe8cb83cc53eb7363ea675b771546a), [`50ef493`](https://github.com/assistant-ui/assistant-ui/commit/50ef493dec29cad91853eba68d29250a04abb018), [`4b231eb`](https://github.com/assistant-ui/assistant-ui/commit/4b231ebbaade388f049bbd174d792f992e32894b), [`957d4f6`](https://github.com/assistant-ui/assistant-ui/commit/957d4f62e9058c8f514aef264ca53153c1a68d4d), [`5d4eb88`](https://github.com/assistant-ui/assistant-ui/commit/5d4eb88b840017476e76ad36d6d556cb17d1785f), [`94d25fa`](https://github.com/assistant-ui/assistant-ui/commit/94d25fa1362cb685c688dbc1553f47dfd20b07bc), [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531), [`a107296`](https://github.com/assistant-ui/assistant-ui/commit/a107296e7fdfe4dd353e77eee86412ef291fbb48), [`847f621`](https://github.com/assistant-ui/assistant-ui/commit/847f6213f9a07f7ecc1c19924a049b6a05ff784b), [`a3654c6`](https://github.com/assistant-ui/assistant-ui/commit/a3654c639b51ab4384422f28ecb72c387eb2ff19), [`b6c3132`](https://github.com/assistant-ui/assistant-ui/commit/b6c313280a215a5e770c23ff0bf219969ddee2e7), [`a2252d0`](https://github.com/assistant-ui/assistant-ui/commit/a2252d06ddc1eaa20a9bcf961edf821aeeccc65c), [`e47249d`](https://github.com/assistant-ui/assistant-ui/commit/e47249d40720e61b87eed59ae72b6bda7d1dba63), [`9835bd9`](https://github.com/assistant-ui/assistant-ui/commit/9835bd983ea917ef37c0b21496ee0ce7abd81da3), [`1b62b6b`](https://github.com/assistant-ui/assistant-ui/commit/1b62b6b894e9ff73032848598f0acb99f8748c37), [`6ceb72f`](https://github.com/assistant-ui/assistant-ui/commit/6ceb72f9f7bf9f2d847708a89b632985312fd60e), [`1de233d`](https://github.com/assistant-ui/assistant-ui/commit/1de233d61b09f25f7f14df8a9211edb347559902), [`90c6405`](https://github.com/assistant-ui/assistant-ui/commit/90c640525422396297bb8312bc459898ab282ebb), [`38d43ff`](https://github.com/assistant-ui/assistant-ui/commit/38d43fff71a444ba935cc46577c72550a35573d2), [`0ba19fd`](https://github.com/assistant-ui/assistant-ui/commit/0ba19fdcb989979bf892676ab0a56a087ac24036)]:
  - @assistant-ui/core@0.3.31
  - assistant-stream@0.3.54
  - @assistant-ui/generative-ui@0.0.7

## 0.0.71

### Patch Changes

- [#9860](https://github.com/assistant-ui/assistant-ui/pull/9860) [`b17dd50`](https://github.com/assistant-ui/assistant-ui/commit/b17dd50f93432f49b7f2ebf874056e686f228b19) - add an opt-in `joinStrategy` to keep one assistant message per AG-UI run ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`69bf91a`](https://github.com/assistant-ui/assistant-ui/commit/69bf91a6d5eb3c652ed6f2188dc6fb6934178e9b), [`ed0d969`](https://github.com/assistant-ui/assistant-ui/commit/ed0d969c1d73347da217272e5ec42d10092a3473), [`1a3359e`](https://github.com/assistant-ui/assistant-ui/commit/1a3359e400c204d8ab12baa680799ec77bbd4128), [`2dc72a8`](https://github.com/assistant-ui/assistant-ui/commit/2dc72a8699ffe1181ecd7f6636bbb5f770de4916), [`32869e0`](https://github.com/assistant-ui/assistant-ui/commit/32869e0bbc6815908a57833f2abc107df89a9b0a), [`6966821`](https://github.com/assistant-ui/assistant-ui/commit/69668210c9476323380067307284509f707b507a), [`118dedb`](https://github.com/assistant-ui/assistant-ui/commit/118dedb0c830c09c43d683a61b0a6295937f88ca), [`79e10db`](https://github.com/assistant-ui/assistant-ui/commit/79e10dbf107d2364a968b03d99c1a8c165b6e8fd), [`32a1b79`](https://github.com/assistant-ui/assistant-ui/commit/32a1b79108ae40a87947905529fbf1f14726e395), [`d7fb0ee`](https://github.com/assistant-ui/assistant-ui/commit/d7fb0eeb78abf66c0923fd514cc3c4db3f913089), [`545836d`](https://github.com/assistant-ui/assistant-ui/commit/545836d13a0312edbdb368c7f46bf0d55cdf7e12), [`e21ce83`](https://github.com/assistant-ui/assistant-ui/commit/e21ce830298890aafa4f15b5b3e5a372bfe18a09), [`ca0a1be`](https://github.com/assistant-ui/assistant-ui/commit/ca0a1be2b65d26b7454ee0ec89b323ede1aa5651), [`d420f42`](https://github.com/assistant-ui/assistant-ui/commit/d420f4248753f44352f102f498ce2d542945af55), [`9f673a3`](https://github.com/assistant-ui/assistant-ui/commit/9f673a3f6812b77613514948a9946b88bc23df77), [`ab3454d`](https://github.com/assistant-ui/assistant-ui/commit/ab3454dbee73ef652ea81db6d0b71189ad2e0e78), [`e99250f`](https://github.com/assistant-ui/assistant-ui/commit/e99250fb58a4d31431e27dd5c6820ca3a813034a), [`1808265`](https://github.com/assistant-ui/assistant-ui/commit/1808265f30837afe77a00d8bd3081a8fa20081c0), [`506aba9`](https://github.com/assistant-ui/assistant-ui/commit/506aba9062358cdc34d13056db2fe5cd0d8e3292), [`2d17e77`](https://github.com/assistant-ui/assistant-ui/commit/2d17e774db4bf4017b36167ecc18ba9101a0fb8b), [`45e3d22`](https://github.com/assistant-ui/assistant-ui/commit/45e3d22853bfeffc2e6c8be33468351323f50318), [`a587b28`](https://github.com/assistant-ui/assistant-ui/commit/a587b2838f2d644549d216098d54cfbeedfac522), [`50fb79b`](https://github.com/assistant-ui/assistant-ui/commit/50fb79b8eeebf12132bb65e625c81a35aa545c0a), [`e6cace0`](https://github.com/assistant-ui/assistant-ui/commit/e6cace0b598a52df5a835e477dd682709c23a1fa), [`54e2e9b`](https://github.com/assistant-ui/assistant-ui/commit/54e2e9b9611f32b669e5e874a515671175645307), [`be30245`](https://github.com/assistant-ui/assistant-ui/commit/be302451ba4243f14d612fe7530c63dfe9275f6d), [`727a02d`](https://github.com/assistant-ui/assistant-ui/commit/727a02dc3fe5286ded479cb792f48acbff336cd7), [`0c049eb`](https://github.com/assistant-ui/assistant-ui/commit/0c049ebbfcfc5589288f47b6039c883b2f1c581f)]:
  - @assistant-ui/core@0.3.30
  - @assistant-ui/store@0.3.22
  - assistant-stream@0.3.53
  - @assistant-ui/generative-ui@0.0.6

## 0.0.70

### Patch Changes

- [#9762](https://github.com/assistant-ui/assistant-ui/pull/9762) [`8568e7f`](https://github.com/assistant-ui/assistant-ui/commit/8568e7fcf055d6c6223351ace19997ef722e3c54) - Add `getRunContext` to include host context entries in each AG-UI run input. ([@okisdev](https://github.com/okisdev))

- [#9746](https://github.com/assistant-ui/assistant-ui/pull/9746) [`913bcea`](https://github.com/assistant-ui/assistant-ui/commit/913bcead62a7d068a25ad20f2c712f8f83971079) - Stop after a run has finished with an interrupt keeps the interrupt answerable instead of marking the message cancelled. ([@okisdev](https://github.com/okisdev))

- [#9712](https://github.com/assistant-ui/assistant-ui/pull/9712) [`523d86e`](https://github.com/assistant-ui/assistant-ui/commit/523d86ea12300d73f8bb0859c8228f88f8cd0f80) - fix: preserve AG-UI message metadata in snapshots ([@rupic-app](https://github.com/apps/rupic-app))

- [#9630](https://github.com/assistant-ui/assistant-ui/pull/9630) [`9605ab2`](https://github.com/assistant-ui/assistant-ui/commit/9605ab2e74b6269282a1c66d6e8490286575d7ca) - fix: install the AG-UI client version the runtime uses in the README example ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`b78a043`](https://github.com/assistant-ui/assistant-ui/commit/b78a0436faf8361323cd2fbb23362aee65867e09), [`fe13206`](https://github.com/assistant-ui/assistant-ui/commit/fe132065dd8a887abe5984941aa59bd6b3449fc5), [`8289dd1`](https://github.com/assistant-ui/assistant-ui/commit/8289dd1947a74cf883f7dc9c0cc42d0ef94c3b85), [`e09563a`](https://github.com/assistant-ui/assistant-ui/commit/e09563a7fb7877b496478342d143c1c2820ee69e), [`b88d62d`](https://github.com/assistant-ui/assistant-ui/commit/b88d62d6d944efff99134508696ef51c922dc2ff), [`5588bfb`](https://github.com/assistant-ui/assistant-ui/commit/5588bfb975dca65f0304fe9af5f77f11837ad89e), [`d6e8a0c`](https://github.com/assistant-ui/assistant-ui/commit/d6e8a0c0753d3d8cef24a0c8e6657b7325b842ef), [`fe7179d`](https://github.com/assistant-ui/assistant-ui/commit/fe7179d24df32f94c11d9b2b16a6946c33f327d5), [`c71326f`](https://github.com/assistant-ui/assistant-ui/commit/c71326ff9c91fdf7c852a3094c24169b76f27cba), [`40b797d`](https://github.com/assistant-ui/assistant-ui/commit/40b797d9c2155e67b16261340f3d2be6b7d10e9a), [`55d065c`](https://github.com/assistant-ui/assistant-ui/commit/55d065c8036c948b56c328cf1f780ce2f81180b8), [`61aaccf`](https://github.com/assistant-ui/assistant-ui/commit/61aaccfe1d21aa1d5f939802713aff469c8818e6), [`846e007`](https://github.com/assistant-ui/assistant-ui/commit/846e0079be756eaacc3b357cc0352e9c7ef383c9), [`43a34f2`](https://github.com/assistant-ui/assistant-ui/commit/43a34f2ee9700b1c7c6c9bc996177c6d8795a69b), [`43c9c7c`](https://github.com/assistant-ui/assistant-ui/commit/43c9c7cc2fdbbc0f99a9fd479ed9fb24d77947f2), [`f2c2b5e`](https://github.com/assistant-ui/assistant-ui/commit/f2c2b5e4955f811f9eb6cd0a2fd0c63a6dfc6b92), [`75abfbe`](https://github.com/assistant-ui/assistant-ui/commit/75abfbe3c2b16a5b372751d40c3665402bde7172), [`12dfc85`](https://github.com/assistant-ui/assistant-ui/commit/12dfc85bf0dd991c1b023c5b4b549b7494dc646f), [`1091bbc`](https://github.com/assistant-ui/assistant-ui/commit/1091bbc273c2c7d453a3f959a56209a11c43e341), [`01225b9`](https://github.com/assistant-ui/assistant-ui/commit/01225b99661556557ca4d79f2d9c43c5db3588e5), [`b569bbd`](https://github.com/assistant-ui/assistant-ui/commit/b569bbd3c353b205acba6ef1ea17cb89575c76cf), [`d2f04ca`](https://github.com/assistant-ui/assistant-ui/commit/d2f04ca1bb8a987a2510f91ebeae7dc90847334d), [`fd9e6a0`](https://github.com/assistant-ui/assistant-ui/commit/fd9e6a055f7d1842546acf0d7d6747188dfea7c7), [`6537c5f`](https://github.com/assistant-ui/assistant-ui/commit/6537c5f02691650d8d360f92b7e5b41f55f060de), [`2217804`](https://github.com/assistant-ui/assistant-ui/commit/2217804cce3bd143689047af8ea7bee4099e9a54), [`7ba7c54`](https://github.com/assistant-ui/assistant-ui/commit/7ba7c54e66cfa58ae13a6b891b5b7a78ceacb93e), [`cd5fd6c`](https://github.com/assistant-ui/assistant-ui/commit/cd5fd6c30447fde8c8efc4b86bd2d7fb66614b9d), [`5197671`](https://github.com/assistant-ui/assistant-ui/commit/5197671ee14b965a8dd81da7f0365c31e3c4566c), [`04c5d36`](https://github.com/assistant-ui/assistant-ui/commit/04c5d36ec58f1bb5a82c414e6e7048edef88bd10)]:
  - @assistant-ui/core@0.3.29
  - assistant-stream@0.3.52
  - @assistant-ui/generative-ui@0.0.5
  - @assistant-ui/store@0.3.21

## 0.0.69

### Patch Changes

- [#9338](https://github.com/assistant-ui/assistant-ui/pull/9338) [`a12da09`](https://github.com/assistant-ui/assistant-ui/commit/a12da099497ce433823b7f7d7e4824ed720ee302) - fix: run layout effects through `useIsomorphicLayoutEffect` so React 18 server renders stop warning, while Ink keeps its layout phase ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`1f77925`](https://github.com/assistant-ui/assistant-ui/commit/1f779252a3316df218c089e413d94548a23500bb), [`a12da09`](https://github.com/assistant-ui/assistant-ui/commit/a12da099497ce433823b7f7d7e4824ed720ee302), [`dbfdd0a`](https://github.com/assistant-ui/assistant-ui/commit/dbfdd0a8a38098a179770e00932e68a7d6f0781e), [`d0c7f28`](https://github.com/assistant-ui/assistant-ui/commit/d0c7f28127dc602fc84bd55fea566fd971d7c327), [`140988a`](https://github.com/assistant-ui/assistant-ui/commit/140988ac67450c07a9ede61978d329b6205694b5), [`f2963d3`](https://github.com/assistant-ui/assistant-ui/commit/f2963d3c121a6b2d52646b490930671eb606cb05), [`7745f91`](https://github.com/assistant-ui/assistant-ui/commit/7745f91bbd9e902d6a05431e064a66230ac51f0f), [`c08f1fc`](https://github.com/assistant-ui/assistant-ui/commit/c08f1fc107a111309c38aa9b1008e649fcc94f4a), [`463644d`](https://github.com/assistant-ui/assistant-ui/commit/463644df51915717842c32c3f671d4921eca9566), [`7945f55`](https://github.com/assistant-ui/assistant-ui/commit/7945f5580cc549cfdd667e8944b9ff4ab41c1948), [`2bf54c5`](https://github.com/assistant-ui/assistant-ui/commit/2bf54c5a0b3c0c72eb391aa4eb9fcb90e219d1a8), [`1fb6eb0`](https://github.com/assistant-ui/assistant-ui/commit/1fb6eb0a3651066919d29c67498928d3482a6604), [`8cb0b97`](https://github.com/assistant-ui/assistant-ui/commit/8cb0b97c36b596bacab615e373dc1c4a25aed0ea), [`6c7c7b2`](https://github.com/assistant-ui/assistant-ui/commit/6c7c7b203f63e22c36c20f62cdb0cc49e800191c), [`de2f5a9`](https://github.com/assistant-ui/assistant-ui/commit/de2f5a9a2753c8174e4f5aa9723bf397fa7d22e5), [`890b9c8`](https://github.com/assistant-ui/assistant-ui/commit/890b9c88e44040b84cb1f48641cff1111cdcd46b), [`3227ffc`](https://github.com/assistant-ui/assistant-ui/commit/3227ffcdd901c5a06ee4c8f437f32642f49e87c7), [`c31385e`](https://github.com/assistant-ui/assistant-ui/commit/c31385ee05068eaa539d10e3f7e5d4b8b5c396ef), [`1abdaaa`](https://github.com/assistant-ui/assistant-ui/commit/1abdaaaa9f57f0ff8dba51ab7153b70d3a206339), [`d02fac2`](https://github.com/assistant-ui/assistant-ui/commit/d02fac23b0c846a35f867739b1a95fb4134c6eed), [`1f4e878`](https://github.com/assistant-ui/assistant-ui/commit/1f4e8785df34d231bdb8bb13a689165adc2c9727), [`05462a5`](https://github.com/assistant-ui/assistant-ui/commit/05462a5b9d10955f4520619f192e2378a81bfcb5), [`2627294`](https://github.com/assistant-ui/assistant-ui/commit/26272942320a4d99c070010ba8eaa46c75d3e99f), [`fdbf0a2`](https://github.com/assistant-ui/assistant-ui/commit/fdbf0a2cdaa11dcfd330db525366f2f44330060e), [`7bff761`](https://github.com/assistant-ui/assistant-ui/commit/7bff761a8d2837f05ce41ca54ef8c471af03be6c), [`8fd311d`](https://github.com/assistant-ui/assistant-ui/commit/8fd311d3b1e73d95add5d8a75ce0496470cadc2f), [`7139acd`](https://github.com/assistant-ui/assistant-ui/commit/7139acd83b9c4f6b1a05b2e845bdc24e09b8cbb4), [`2091bcf`](https://github.com/assistant-ui/assistant-ui/commit/2091bcf2222a5ea4aff9edb40ef329aaae7180b6), [`7f3d804`](https://github.com/assistant-ui/assistant-ui/commit/7f3d804db84f09c7f8309ef012d8aeaa59fb3505)]:
  - @assistant-ui/core@0.3.28
  - @assistant-ui/store@0.3.20
  - @assistant-ui/generative-ui@0.0.4
  - assistant-stream@0.3.51

## 0.0.68

### Patch Changes

- Updated dependencies [[`c157aee`](https://github.com/assistant-ui/assistant-ui/commit/c157aeeaa29af0d50dd80e48c89342caf69967ae), [`e47f4df`](https://github.com/assistant-ui/assistant-ui/commit/e47f4df79c3edd76244435cb137a145ef62b682a), [`2c1963a`](https://github.com/assistant-ui/assistant-ui/commit/2c1963a31cbb01285bd0e59bdeef1e04e28c6a9d), [`5c61b44`](https://github.com/assistant-ui/assistant-ui/commit/5c61b4458f9dbe9adea802b73beb0035b577c771), [`11aa9e0`](https://github.com/assistant-ui/assistant-ui/commit/11aa9e077123169b357acf4ab8ee60a61a21b715), [`1636929`](https://github.com/assistant-ui/assistant-ui/commit/16369291970085cec4083bd9b17274338d9bb17a), [`b5fd740`](https://github.com/assistant-ui/assistant-ui/commit/b5fd740e6ade360b072dd74869091b0226114719), [`d203be7`](https://github.com/assistant-ui/assistant-ui/commit/d203be764dce4942fbb299f7ede6342eb3df432c), [`22bbf64`](https://github.com/assistant-ui/assistant-ui/commit/22bbf64d1955367ea607cb563ffabdf465608cae), [`8fcde98`](https://github.com/assistant-ui/assistant-ui/commit/8fcde9898c26b68b1329286f47c061d8216c769c), [`5c61b44`](https://github.com/assistant-ui/assistant-ui/commit/5c61b4458f9dbe9adea802b73beb0035b577c771), [`efbf028`](https://github.com/assistant-ui/assistant-ui/commit/efbf028597dd0652bc88d0bca806a63837fb9cd6), [`8b49f28`](https://github.com/assistant-ui/assistant-ui/commit/8b49f28640bcb97f10f3e5db6334e1bac4906c43), [`8e566e3`](https://github.com/assistant-ui/assistant-ui/commit/8e566e332a9035406f9d82f52b2abfea3828cacc), [`4e86339`](https://github.com/assistant-ui/assistant-ui/commit/4e8633954af2fa5941d43ccf8d6d3bab5de2bfef)]:
  - @assistant-ui/core@0.3.27
  - @assistant-ui/generative-ui@0.0.3
  - assistant-stream@0.3.50

## 0.0.67

### Patch Changes

- Updated dependencies [[`7e40981`](https://github.com/assistant-ui/assistant-ui/commit/7e409818675f324881bcf3d0538cc33394858c7f), [`19130f0`](https://github.com/assistant-ui/assistant-ui/commit/19130f0217423e082bc89cd750e0113542b0c11f), [`4ec2945`](https://github.com/assistant-ui/assistant-ui/commit/4ec2945e53f67f01b35dc0395df1f91c0b9f5cf4), [`16afd50`](https://github.com/assistant-ui/assistant-ui/commit/16afd50322cce829ab83a32797b5c6aa21fa80c0), [`d61fd6b`](https://github.com/assistant-ui/assistant-ui/commit/d61fd6b8c8bf7b25f18c5dff4d528cde884f5239), [`a8a2f91`](https://github.com/assistant-ui/assistant-ui/commit/a8a2f91f3281b58a9061df1254a905028872c431), [`b86d6cd`](https://github.com/assistant-ui/assistant-ui/commit/b86d6cd08f06686efab8133ba1915824c638606c), [`96fd2a2`](https://github.com/assistant-ui/assistant-ui/commit/96fd2a253a2b97e5c530f3487721a39d918b57dc), [`2b3e0d3`](https://github.com/assistant-ui/assistant-ui/commit/2b3e0d36b62d21c2ffd280cfc96f4e2a127365da), [`8443db3`](https://github.com/assistant-ui/assistant-ui/commit/8443db34577d16bdbe5a468467a36c7c41ca87a4)]:
  - @assistant-ui/generative-ui@0.0.2
  - @assistant-ui/core@0.3.26
  - @assistant-ui/store@0.3.19

## 0.0.66

### Patch Changes

- [#9078](https://github.com/assistant-ui/assistant-ui/pull/9078) [`dda3567`](https://github.com/assistant-ui/assistant-ui/commit/dda35672c8f24b6932a8705d932eac703ac60355) - refactor: convert A2UI surfaces through `@assistant-ui/generative-ui/a2ui` instead of the `@assistant-ui/react-generative-ui` re-export shell. ([@okisdev](https://github.com/okisdev))

- [#8876](https://github.com/assistant-ui/assistant-ui/pull/8876) [`287b768`](https://github.com/assistant-ui/assistant-ui/commit/287b7689572522cd24c159b22d30a0e4f736e031) - build the A2UI `present` tool call in one place: `surfaceToPresentToolCall` in `@assistant-ui/generative-ui/a2ui`, used by the AG-UI and A2A adapters ([@okisdev](https://github.com/okisdev))

- [#8948](https://github.com/assistant-ui/assistant-ui/pull/8948) [`c56cc7d`](https://github.com/assistant-ui/assistant-ui/commit/c56cc7ddaa8d4cba9cb35831a2d0765c8c7e2f3d) - cancel the active run and queued messages when switching threads, and start no run until the switch finishes ([@okisdev](https://github.com/okisdev))

- [#8459](https://github.com/assistant-ui/assistant-ui/pull/8459) [`e34a481`](https://github.com/assistant-ui/assistant-ui/commit/e34a481acef598821a4c0d60acbda38ef8044f8b) - fix(react-ag-ui): keep reasoning that streams after a tool result on the text message that follows it ([@sjmatta](https://github.com/sjmatta))

- [#8468](https://github.com/assistant-ui/assistant-ui/pull/8468) [`1adac2f`](https://github.com/assistant-ui/assistant-ui/commit/1adac2fce282838f4a4ff0b4aba58c8e978226a6) - A MESSAGES_SNAPSHOT without reasoning or activity records now keeps the reasoning and activity parts already streamed for its messages instead of erasing them. ([@huang1119](https://github.com/huang1119))

- [#9146](https://github.com/assistant-ui/assistant-ui/pull/9146) [`a990835`](https://github.com/assistant-ui/assistant-ui/commit/a990835787ca91b5d706295743ac8cde72c915b6) - refactor(react-ag-ui): subscribe through useSyncExternalStore and expose the deprecated interrupt methods through an explicit facade ([@okisdev](https://github.com/okisdev))

- [#9082](https://github.com/assistant-ui/assistant-ui/pull/9082) [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20) - feat: mark every experimental API `@deprecated Experimental since <date>`, so editors strike it through as experimental rather than scheduled for removal; `@typescript-eslint/no-deprecated` reports these APIs too ([@okisdev](https://github.com/okisdev))

- [#7221](https://github.com/assistant-ui/assistant-ui/pull/7221) [`a6ca3f9`](https://github.com/assistant-ui/assistant-ui/commit/a6ca3f94389e4f60eaae4faf59af0fb289553297) - fix: parse base64 data URLs without a media type across core converters, Google ADK, A2A, and AG-UI, defaulting them to `application/octet-stream` and keeping `text/plain` for media-less percent-encoded data URLs. Outgoing base64 URL envelopes without a type are stamped with the same default so downstream adapters do not receive an empty media type. Media-less image URLs continue to use image sniffing before reaching AG-UI. ([@Kinfe123](https://github.com/Kinfe123))

- [#8303](https://github.com/assistant-ui/assistant-ui/pull/8303) [`6881c27`](https://github.com/assistant-ui/assistant-ui/commit/6881c27f09fcf566667d9eb20d7132184ae45f84) - Wait for initial history to load before sending new turns. ([@rupic-app](https://github.com/apps/rupic-app))

- [#8951](https://github.com/assistant-ui/assistant-ui/pull/8951) [`553d392`](https://github.com/assistant-ui/assistant-ui/commit/553d3927e9ffd4b52f8e477b9749c97d97370aab) - Preserve nested subagent messages and streamed reasoning/activity across message snapshots. ([@rupic-app](https://github.com/apps/rupic-app))

- [#8463](https://github.com/assistant-ui/assistant-ui/pull/8463) [`8aa7b94`](https://github.com/assistant-ui/assistant-ui/commit/8aa7b949f9af627a378ab5c41beeca446e6cf467) - Preserve prior answer branches when AG-UI regeneration snapshots echo a tool-call parent. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`3ad209c`](https://github.com/assistant-ui/assistant-ui/commit/3ad209c9b1692dcaa3fcfb4d12130b318ca566eb), [`fc73a27`](https://github.com/assistant-ui/assistant-ui/commit/fc73a27c08a7826000bd30950df9dc664a9b5d59), [`5a67c85`](https://github.com/assistant-ui/assistant-ui/commit/5a67c85eea29c83321f6c38e80015be75bb6ef83), [`e45b97b`](https://github.com/assistant-ui/assistant-ui/commit/e45b97bd542c7b32a036dc2d1814fafe6f615010), [`c2b93b1`](https://github.com/assistant-ui/assistant-ui/commit/c2b93b16138168fac7e9887fda19e917928cf10c), [`9201447`](https://github.com/assistant-ui/assistant-ui/commit/9201447608271c64a8a9ca66c69e81d27a1d9fab), [`7e78ca4`](https://github.com/assistant-ui/assistant-ui/commit/7e78ca4e54d6cd506501a891f6401975069be3ff), [`2e5432f`](https://github.com/assistant-ui/assistant-ui/commit/2e5432ff8c642619fe466a305be1ec7d505cd86c), [`840ac3a`](https://github.com/assistant-ui/assistant-ui/commit/840ac3aab6ea4cb5a2fede34361fa5c1fe2b26b3), [`d8a9b1b`](https://github.com/assistant-ui/assistant-ui/commit/d8a9b1b1a56ce5b6b7d2aded92f0911c342101ec), [`92f2ed9`](https://github.com/assistant-ui/assistant-ui/commit/92f2ed9d1b9a66b223128a0e39b50b6e4cd53477), [`287b768`](https://github.com/assistant-ui/assistant-ui/commit/287b7689572522cd24c159b22d30a0e4f736e031), [`b8b3e74`](https://github.com/assistant-ui/assistant-ui/commit/b8b3e7417165a790549f6e470f449540db99b7f1), [`20f0e5b`](https://github.com/assistant-ui/assistant-ui/commit/20f0e5bcbef2e5d6108e997356b43dca9b8b762e), [`14ceafa`](https://github.com/assistant-ui/assistant-ui/commit/14ceafa2991c3a06fa3d4bfb1598dffbfad326ee), [`3baba6f`](https://github.com/assistant-ui/assistant-ui/commit/3baba6ff90e817b465e654459fc6554af5ad9e78), [`7855706`](https://github.com/assistant-ui/assistant-ui/commit/78557063f8b70c540ca0b1e07eca5cc4fe0216d7), [`d40092c`](https://github.com/assistant-ui/assistant-ui/commit/d40092ccf71c189573833a4e6d83a15e643b8c08), [`1002313`](https://github.com/assistant-ui/assistant-ui/commit/1002313491c5d76e6d4d867da3d6d3b016e57edf), [`606bc2d`](https://github.com/assistant-ui/assistant-ui/commit/606bc2d5027ed16b1108bdee6d0908a34ff0d4cd), [`d19b547`](https://github.com/assistant-ui/assistant-ui/commit/d19b547df04e485f29b4e7bf881212e971cfbb09), [`3926f8f`](https://github.com/assistant-ui/assistant-ui/commit/3926f8fdb9367ad27240c9990e89089eb5b5eee9), [`c5a635a`](https://github.com/assistant-ui/assistant-ui/commit/c5a635a92f5d8335888714e245b09641cbeae0bd), [`4fbf441`](https://github.com/assistant-ui/assistant-ui/commit/4fbf441aa96591c1d2c20dd8a404b9aa7cef93a0), [`dc72a0e`](https://github.com/assistant-ui/assistant-ui/commit/dc72a0ea9d9bce0cfb694ce8addc2815408b1b7f), [`be19872`](https://github.com/assistant-ui/assistant-ui/commit/be198727883f9dc04dd58027451c82c0fb5128cb), [`40da737`](https://github.com/assistant-ui/assistant-ui/commit/40da737346c8cf1bd444aebfddcb6364f18129ac), [`2252059`](https://github.com/assistant-ui/assistant-ui/commit/2252059cee96c0af37934c0e16867f2de56b327c), [`2abd1e0`](https://github.com/assistant-ui/assistant-ui/commit/2abd1e03ce2a328f16422e866b97d2ce395aa129), [`2ed2043`](https://github.com/assistant-ui/assistant-ui/commit/2ed20432b5b1a13a7a8671eddc86f4d8ebfd0f68), [`987ffe1`](https://github.com/assistant-ui/assistant-ui/commit/987ffe1997d46ad458e86f496bc55892078dff6d), [`3ffa474`](https://github.com/assistant-ui/assistant-ui/commit/3ffa474aab1ac2e9d331921bbb6a27deb0a67f46), [`5bb65a3`](https://github.com/assistant-ui/assistant-ui/commit/5bb65a3efe68fafb0d3ae4a97255bc7b8f235cf6), [`836432d`](https://github.com/assistant-ui/assistant-ui/commit/836432d3d7182a9f05a506f1c5a88f8ed318f2b0), [`48b31a9`](https://github.com/assistant-ui/assistant-ui/commit/48b31a9dea59260a26d8296b3ba79e0c7faa9a55), [`93d04cb`](https://github.com/assistant-ui/assistant-ui/commit/93d04cb3b45f42038dafc3dcf950660a43cae73d), [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20), [`650942c`](https://github.com/assistant-ui/assistant-ui/commit/650942ce6da486a07dc2ab1a0f14c2a7ecc1526f), [`59d42c1`](https://github.com/assistant-ui/assistant-ui/commit/59d42c1839b114013e4b06365176b0b2536767d1), [`ca4ec1f`](https://github.com/assistant-ui/assistant-ui/commit/ca4ec1f5a48671e32db08edc5e2855542bac0080), [`184b083`](https://github.com/assistant-ui/assistant-ui/commit/184b0838d6465fc5802fd2fb90636b6acde66978), [`8a21038`](https://github.com/assistant-ui/assistant-ui/commit/8a210385ff0dfe05632e897a0c408786b0ba76ea), [`7321036`](https://github.com/assistant-ui/assistant-ui/commit/73210363d24da98eb851c622cd85adbc801ea4cd), [`bf65f81`](https://github.com/assistant-ui/assistant-ui/commit/bf65f81c17f76acfd2ab4cb6be3a1a28653602d0), [`4d5070d`](https://github.com/assistant-ui/assistant-ui/commit/4d5070de6646c8a64a20060097e2088dee860dbe), [`3ef6e7c`](https://github.com/assistant-ui/assistant-ui/commit/3ef6e7cf474865197c0c0a7ced894ff714b8ddbc), [`9125e30`](https://github.com/assistant-ui/assistant-ui/commit/9125e302f47c2cd62e4f39752f913e6bc0287abf), [`4ac25b9`](https://github.com/assistant-ui/assistant-ui/commit/4ac25b9a8cff8857b8b74667e8ff488e9faed00d), [`23a4677`](https://github.com/assistant-ui/assistant-ui/commit/23a46773dded58605188a61779011a79eb36842e), [`7aa5bdd`](https://github.com/assistant-ui/assistant-ui/commit/7aa5bdd2a6b5588f2d5610e4ddd397f975f02235), [`afe32c6`](https://github.com/assistant-ui/assistant-ui/commit/afe32c68cb9ab0e3e4360f6ff40b523ccca431ee), [`01ac83d`](https://github.com/assistant-ui/assistant-ui/commit/01ac83dff50e16959ebf16556db43464e7a82ea4), [`55af03b`](https://github.com/assistant-ui/assistant-ui/commit/55af03b6e12ff70c2d046f10539636f852655fa5), [`7ff9ec2`](https://github.com/assistant-ui/assistant-ui/commit/7ff9ec2ec5b50de5c5f39eb4bfe087b65d0c1aea), [`7a1342e`](https://github.com/assistant-ui/assistant-ui/commit/7a1342edd7849fda809161752182cc9da7c67983), [`30c2480`](https://github.com/assistant-ui/assistant-ui/commit/30c2480c3ccf3771bbcd04f89c1cc518b2794409), [`ef5a1e2`](https://github.com/assistant-ui/assistant-ui/commit/ef5a1e2d8ea46e21c73d804eaa244447e6ba2ef2), [`5a09ea3`](https://github.com/assistant-ui/assistant-ui/commit/5a09ea34f77fc68a390bdfb00f5e45ea9f306fa9), [`b578c02`](https://github.com/assistant-ui/assistant-ui/commit/b578c02b71bf4a003472fd4f9e5facd92d8e9deb), [`4709edf`](https://github.com/assistant-ui/assistant-ui/commit/4709edf67949cb8fbb7b6ca04b976625bc91b58c), [`820ab5f`](https://github.com/assistant-ui/assistant-ui/commit/820ab5f9e043e3b7dd80eb8b8ee06382eb3ad08f), [`63df0e4`](https://github.com/assistant-ui/assistant-ui/commit/63df0e4633c8025856f23fb75bff18bdbaab5432), [`2307752`](https://github.com/assistant-ui/assistant-ui/commit/230775219ecd59fdee3fe93932c2c7411c57ebee), [`5bd5de3`](https://github.com/assistant-ui/assistant-ui/commit/5bd5de312f96c0f9340e5389276af94df7e59da5), [`b03f90e`](https://github.com/assistant-ui/assistant-ui/commit/b03f90e03db52d3b3cf6a4124cb92f9892c548f7), [`8c32dea`](https://github.com/assistant-ui/assistant-ui/commit/8c32deae521d9e518146a04fea3a03f8d0c7f349), [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5), [`f6d1489`](https://github.com/assistant-ui/assistant-ui/commit/f6d1489746f63fb20e19940a01194a524776e1a6), [`b4b56fe`](https://github.com/assistant-ui/assistant-ui/commit/b4b56fecbb8b0466bcb547fb38df3978282d11ac), [`a6ca3f9`](https://github.com/assistant-ui/assistant-ui/commit/a6ca3f94389e4f60eaae4faf59af0fb289553297), [`7f7d512`](https://github.com/assistant-ui/assistant-ui/commit/7f7d512fa2ac14dcdaf97184d706b0ac7351894e), [`0d74a05`](https://github.com/assistant-ui/assistant-ui/commit/0d74a05458a9e484e5bcb8feae78b7d11f8279ce), [`1cabbbd`](https://github.com/assistant-ui/assistant-ui/commit/1cabbbdc49a32a7c148f1593a6a5183836bb0ce3), [`9121416`](https://github.com/assistant-ui/assistant-ui/commit/9121416f70e5fed68eaf7f8922a726e289e98aa5), [`429a26d`](https://github.com/assistant-ui/assistant-ui/commit/429a26dd165a3a32d98d1fb017cc3a6e6840b7e1), [`2356e80`](https://github.com/assistant-ui/assistant-ui/commit/2356e80a69a16ccb86ea6b78ca317a73e7533894), [`194c0e2`](https://github.com/assistant-ui/assistant-ui/commit/194c0e2ceb703f6ca6d74d4e9868aea3e8235dcb), [`fae89b1`](https://github.com/assistant-ui/assistant-ui/commit/fae89b10a6266afc195e94d502ef102d3fb69bce), [`708bf2c`](https://github.com/assistant-ui/assistant-ui/commit/708bf2c026bdce17b4586f8e675c2a653cbab7dd), [`4b44723`](https://github.com/assistant-ui/assistant-ui/commit/4b447235d0662bdfb44896c086dc7a06edd020c2), [`92e7ab1`](https://github.com/assistant-ui/assistant-ui/commit/92e7ab1d0a22e6a60eec8a742eec64b79107a8f6), [`a1caaa8`](https://github.com/assistant-ui/assistant-ui/commit/a1caaa8e0675b37b543ab8201ceecae31100b868), [`ee517fb`](https://github.com/assistant-ui/assistant-ui/commit/ee517fbcef3e9b37f4653ef50825e519f4faee4c), [`7842639`](https://github.com/assistant-ui/assistant-ui/commit/78426392ef7d5b4bbced8958dabdccc2e617ef1b), [`116424f`](https://github.com/assistant-ui/assistant-ui/commit/116424ff9e2b682ec4687aa3bc4e7597b611b1d8), [`399621e`](https://github.com/assistant-ui/assistant-ui/commit/399621ec993a85cf41e07970895d7305740d6394), [`79867bd`](https://github.com/assistant-ui/assistant-ui/commit/79867bdfe08cb4cf7af43167b806ad1f1a2f474b), [`f306b40`](https://github.com/assistant-ui/assistant-ui/commit/f306b40286c16253c60c68007b5cb6411ed22816), [`081a239`](https://github.com/assistant-ui/assistant-ui/commit/081a23960a018742e6b48a0742728518a49050a5), [`542d871`](https://github.com/assistant-ui/assistant-ui/commit/542d8710c360676d6ba6d96bac5474386a46e6a2), [`0967886`](https://github.com/assistant-ui/assistant-ui/commit/0967886430543d461bf34d0a226d7913229ddcef), [`e7534a2`](https://github.com/assistant-ui/assistant-ui/commit/e7534a21f8b1437790c9d17e07ffc4434cce7079), [`361d590`](https://github.com/assistant-ui/assistant-ui/commit/361d5903914034edd4639490557bc00afd846250), [`c04f09d`](https://github.com/assistant-ui/assistant-ui/commit/c04f09d7cd369464f648330f5e7c20883d0ab635), [`efb83eb`](https://github.com/assistant-ui/assistant-ui/commit/efb83eb7775770072ece4a3e72f6bf0760a994a0), [`1cd8911`](https://github.com/assistant-ui/assistant-ui/commit/1cd8911f5d0ff647b04330d5d75f6b3c1ce70fc1), [`79e9a5a`](https://github.com/assistant-ui/assistant-ui/commit/79e9a5a91970117e7130300729b71296cead63df), [`9aff121`](https://github.com/assistant-ui/assistant-ui/commit/9aff121ab1581f9213fdbb7cb87f97a2369d5e5c), [`0d72f48`](https://github.com/assistant-ui/assistant-ui/commit/0d72f4852980f8a98118753b3bcca053eca75643), [`e79cdd4`](https://github.com/assistant-ui/assistant-ui/commit/e79cdd4490ebd3909d5ce90ab08b156e05f9f722), [`01b5e06`](https://github.com/assistant-ui/assistant-ui/commit/01b5e0692ccfc20200a775dcab31fd5b8efb208e), [`06c3fef`](https://github.com/assistant-ui/assistant-ui/commit/06c3fef03d5c1cbcc5c175c7ef2b6e5752e927c5), [`41344cb`](https://github.com/assistant-ui/assistant-ui/commit/41344cba68efe187ec81c02006d50fc6bc833abb), [`cebaed5`](https://github.com/assistant-ui/assistant-ui/commit/cebaed504eee8dbddb1da185af15ebc05f772a0f), [`2a1a788`](https://github.com/assistant-ui/assistant-ui/commit/2a1a7888876a89b483732544da6cf235299183ad), [`e8620c1`](https://github.com/assistant-ui/assistant-ui/commit/e8620c1e8af8d8de20e9fa9919e64995559d9450), [`b9a5d38`](https://github.com/assistant-ui/assistant-ui/commit/b9a5d38e6e8b675e60b57a99f7095dafa48e8f5e), [`3b7b337`](https://github.com/assistant-ui/assistant-ui/commit/3b7b3379441cc883dbf15e6caa71adfdbd498472), [`cb20f13`](https://github.com/assistant-ui/assistant-ui/commit/cb20f136ab7b4af55ac90ac86f09cca566a67b36), [`1d550c0`](https://github.com/assistant-ui/assistant-ui/commit/1d550c0b1c396222890958eb005302fe28f6dadd), [`9dfd037`](https://github.com/assistant-ui/assistant-ui/commit/9dfd03721d9643cb532d29fba69b3b24d8a464f0), [`ef87d70`](https://github.com/assistant-ui/assistant-ui/commit/ef87d704fa7372c22eacb1e78fba9f742d5af8fe), [`4f2ad45`](https://github.com/assistant-ui/assistant-ui/commit/4f2ad45fb5cc48cd4158f6041edf7967664a19c0), [`dc72a0e`](https://github.com/assistant-ui/assistant-ui/commit/dc72a0ea9d9bce0cfb694ce8addc2815408b1b7f), [`df2ab0a`](https://github.com/assistant-ui/assistant-ui/commit/df2ab0a7ebac27430926d6fbb56a97eeb0206faf), [`8831c76`](https://github.com/assistant-ui/assistant-ui/commit/8831c76821cdcf0e8b5f1d4c562640a33056442d), [`2d37f82`](https://github.com/assistant-ui/assistant-ui/commit/2d37f82a1c7efaef5fef55e0897de9580fdf81e3), [`2bc6e49`](https://github.com/assistant-ui/assistant-ui/commit/2bc6e4927f494c8023daa782d979124990a65f66), [`b257f49`](https://github.com/assistant-ui/assistant-ui/commit/b257f49e051a381031218325d9203c84b215e1ff), [`7a3e496`](https://github.com/assistant-ui/assistant-ui/commit/7a3e4966ae50d181a58a73ccb138af8ebee038bf)]:
  - @assistant-ui/store@0.3.18
  - @assistant-ui/core@0.3.25
  - @assistant-ui/generative-ui@0.0.1
  - assistant-stream@0.3.49

## 0.0.65

### Patch Changes

- [#8797](https://github.com/assistant-ui/assistant-ui/pull/8797) [`ef266b4`](https://github.com/assistant-ui/assistant-ui/commit/ef266b4de9442107d459a1c79183c3457dc94e10) - opencode and ag-ui reasoning parts, and opencode tool call parts, now carry the start and end times their sources record ([@okisdev](https://github.com/okisdev))

- [#7099](https://github.com/assistant-ui/assistant-ui/pull/7099) [`2bc1edb`](https://github.com/assistant-ui/assistant-ui/commit/2bc1edb8c84c56d8dbe296c7161ca3dcb5a972b7) - fix: convert deeply nested tool calls without overflowing the stack ([@Kinfe123](https://github.com/Kinfe123))

- [#8462](https://github.com/assistant-ui/assistant-ui/pull/8462) [`19fe995`](https://github.com/assistant-ui/assistant-ui/commit/19fe995569c1e88787fa1550b2622a5e237d9d55) - Hold queued messages while sending is disabled. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`c883dc0`](https://github.com/assistant-ui/assistant-ui/commit/c883dc0a7283e9c97e2887eb49178d5d8714c10b), [`fd444e4`](https://github.com/assistant-ui/assistant-ui/commit/fd444e4e94c4b49aba0ad734e0f8a0a3cde1bb22), [`64277e2`](https://github.com/assistant-ui/assistant-ui/commit/64277e2781ac0b65eb34b45bf0fad1f371e7b2d7), [`791d240`](https://github.com/assistant-ui/assistant-ui/commit/791d240209aa5e270a785260cab127b965f0500f), [`ed84b12`](https://github.com/assistant-ui/assistant-ui/commit/ed84b12cdb12cbe3c265ecf64def460f8f7fb6fe), [`2bc1edb`](https://github.com/assistant-ui/assistant-ui/commit/2bc1edb8c84c56d8dbe296c7161ca3dcb5a972b7), [`70c9a6e`](https://github.com/assistant-ui/assistant-ui/commit/70c9a6e3cd7ab73071f0b4edf1040a035773ffe7), [`0284a07`](https://github.com/assistant-ui/assistant-ui/commit/0284a07bec29c6c8651ffb231ebda309368ef50b), [`5484ca4`](https://github.com/assistant-ui/assistant-ui/commit/5484ca42d6bb6a0202997de98da61b59b4888975), [`ec48da2`](https://github.com/assistant-ui/assistant-ui/commit/ec48da206fc4d9e7c991a06d91f7c224aa1e3089), [`46133cd`](https://github.com/assistant-ui/assistant-ui/commit/46133cdbc759c711b0d217a1aa70e65224c78386), [`3effee5`](https://github.com/assistant-ui/assistant-ui/commit/3effee567af36c5aaac45c4fb4373da3f2516811), [`48601e4`](https://github.com/assistant-ui/assistant-ui/commit/48601e40fed32f8ec469fd1f17a64ad24a3e7484), [`451a76c`](https://github.com/assistant-ui/assistant-ui/commit/451a76c08cd67311eed08102e923fa83f45c4f5e), [`16439da`](https://github.com/assistant-ui/assistant-ui/commit/16439da6329f765f62e9977da5a3b105a7a3c0ac), [`1f77d04`](https://github.com/assistant-ui/assistant-ui/commit/1f77d04435f71476172a6d1ffca871da1a0c933a), [`aecb5eb`](https://github.com/assistant-ui/assistant-ui/commit/aecb5eb749e915920682bdcffddc54668f911aab), [`77a98c1`](https://github.com/assistant-ui/assistant-ui/commit/77a98c1ff8943822b4d6dec84e927f3b85a37956)]:
  - @assistant-ui/core@0.3.24
  - assistant-stream@0.3.48
  - @assistant-ui/react-generative-ui@0.0.24

## 0.0.64

### Patch Changes

- [#8325](https://github.com/assistant-ui/assistant-ui/pull/8325) [`ded0d4d`](https://github.com/assistant-ui/assistant-ui/commit/ded0d4dc18d18faa6eff2d8e5d0f203d95768a71) - fix: report an `HttpAgent` network failure to `onError` once, and keep an answer that already finished complete when the connection drops afterwards ([@samdickson22](https://github.com/samdickson22))

- [#8326](https://github.com/assistant-ui/assistant-ui/pull/8326) [`2264f2c`](https://github.com/assistant-ui/assistant-ui/commit/2264f2c3eff7e194e13d34a81902a4bff4d191cd) - fix: keep a resumed answer complete when Stop is pressed after the resume stream delivered it but before the stream closes ([@samdickson22](https://github.com/samdickson22))

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#8702](https://github.com/assistant-ui/assistant-ui/pull/8702) [`351b8cd`](https://github.com/assistant-ui/assistant-ui/commit/351b8cd2fac54ea56f123404b2e7efa4a27f8bfd) - fix: the remaining runtime hooks keep their thread loads, runs, queued messages, subagent transcripts and event streams across a fast refresh or a StrictMode replay instead of tearing them down ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`f7eae39`](https://github.com/assistant-ui/assistant-ui/commit/f7eae391102fb59f060ff6fdfe00064f7f75d71c), [`63233dc`](https://github.com/assistant-ui/assistant-ui/commit/63233dc0b7dc53950c1bd44b3ae7d329148f3afc), [`241b5f1`](https://github.com/assistant-ui/assistant-ui/commit/241b5f19ffdad8c4f1b5904aaf7669ca51c2b98a), [`5b65868`](https://github.com/assistant-ui/assistant-ui/commit/5b65868690ca9b20b1d7b98291f71668f3a2b8cd), [`6b7df95`](https://github.com/assistant-ui/assistant-ui/commit/6b7df959b3429715b98a30374c9d1e6685c87cbd), [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9), [`c0fc010`](https://github.com/assistant-ui/assistant-ui/commit/c0fc01067497e71e74b5b24bb5f1221b0c2319be), [`351b8cd`](https://github.com/assistant-ui/assistant-ui/commit/351b8cd2fac54ea56f123404b2e7efa4a27f8bfd), [`a1ce9e0`](https://github.com/assistant-ui/assistant-ui/commit/a1ce9e0ff564d63232954aaa1c6a944324af961e), [`d33ad09`](https://github.com/assistant-ui/assistant-ui/commit/d33ad09c2c328252d94c111672356704a1515abc), [`4290eac`](https://github.com/assistant-ui/assistant-ui/commit/4290eac87d98fd96ce0a16fd078c0f72b860f0d4)]:
  - @assistant-ui/core@0.3.23
  - assistant-stream@0.3.47
  - @assistant-ui/react-generative-ui@0.0.23
  - @assistant-ui/store@0.3.17

## 0.0.63

### Patch Changes

- [#8087](https://github.com/assistant-ui/assistant-ui/pull/8087) [`430b7d3`](https://github.com/assistant-ui/assistant-ui/commit/430b7d36cc3a5af665c95fe4fd052de0defe90c4) - fix: apply ACTIVITY_DELTA to the activity part its snapshot created and log ignored step boundaries ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#8466](https://github.com/assistant-ui/assistant-ui/pull/8466) [`fec043e`](https://github.com/assistant-ui/assistant-ui/commit/fec043ec5fbca4c05d313b57fd6ee7bb106d2997) - Editing a message now creates a sibling branch and keeps the original turn reachable instead of deleting it. ([@huang1119](https://github.com/huang1119))

- [#8518](https://github.com/assistant-ui/assistant-ui/pull/8518) [`e73db99`](https://github.com/assistant-ui/assistant-ui/commit/e73db990bfb860f428da6b5979f07ef416ab3fd4) - fix: runtime hooks keep their clients, runs, streams, queued sends and pending history copies across a fast refresh or a StrictMode replay instead of rebuilding or tearing them down ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`2e066e2`](https://github.com/assistant-ui/assistant-ui/commit/2e066e20ef116f234e10aa8ae42181c8130bc595), [`3e45d71`](https://github.com/assistant-ui/assistant-ui/commit/3e45d711a301fc35e31fb34f8b5c93d93ac343d1), [`a93a078`](https://github.com/assistant-ui/assistant-ui/commit/a93a0788d0d28641467ea8453a9946aa87a7648f), [`0038ffd`](https://github.com/assistant-ui/assistant-ui/commit/0038ffd8cd04fb4df03b9623963ed68179a92db1), [`676a422`](https://github.com/assistant-ui/assistant-ui/commit/676a422b872395a131aed762f4d26ba5ab147a7d), [`328d762`](https://github.com/assistant-ui/assistant-ui/commit/328d7625005b4c1183234a408a5e479b8ebab05b), [`87e76e0`](https://github.com/assistant-ui/assistant-ui/commit/87e76e0070f1437c7f14f89bb43454e16efe0605), [`1a7c292`](https://github.com/assistant-ui/assistant-ui/commit/1a7c292cb02cd14a896f50ad770efb2fdcf4e1da), [`a83a270`](https://github.com/assistant-ui/assistant-ui/commit/a83a27025e432f72e5a508cd3949b5a98177441f), [`f72ee7a`](https://github.com/assistant-ui/assistant-ui/commit/f72ee7a27ed8b6ccbc02c4ab2cef5c5b3bce1f9a), [`4476b66`](https://github.com/assistant-ui/assistant-ui/commit/4476b661b4574681dc02b52bfca8afb2d61c7da0), [`286fef7`](https://github.com/assistant-ui/assistant-ui/commit/286fef701f3e0204d840df9819ecfecf61273867), [`f77dbea`](https://github.com/assistant-ui/assistant-ui/commit/f77dbeafd3b0dfb4aaf7c440ec35a0e46f39014d), [`98f3dbd`](https://github.com/assistant-ui/assistant-ui/commit/98f3dbd5133e6679e96f65a1b1ee6268eecf8469), [`7a41e54`](https://github.com/assistant-ui/assistant-ui/commit/7a41e5435d11bbe0d9e5b2e7c377e50091aa0a71), [`e2223e8`](https://github.com/assistant-ui/assistant-ui/commit/e2223e81aa773541b99416f7ee10530df9c18441), [`f054d07`](https://github.com/assistant-ui/assistant-ui/commit/f054d07e8ad26a5fdc339d61b946a813ec6400b4), [`b1a3211`](https://github.com/assistant-ui/assistant-ui/commit/b1a32114e94dbe60decea1590b9f4acb011fc721), [`0038ffd`](https://github.com/assistant-ui/assistant-ui/commit/0038ffd8cd04fb4df03b9623963ed68179a92db1), [`ce5b7ed`](https://github.com/assistant-ui/assistant-ui/commit/ce5b7ed5e07bd2a26c9e30e02455b9749c31ae53), [`d7d3d2e`](https://github.com/assistant-ui/assistant-ui/commit/d7d3d2e2e2f76c5f3c64f113c450894d919c70d8), [`bb6122a`](https://github.com/assistant-ui/assistant-ui/commit/bb6122a3419f3161ba24139605b6058485d513e7), [`ac91c4c`](https://github.com/assistant-ui/assistant-ui/commit/ac91c4c9a81dfb9a8fee608cdab591ea2b61842d), [`c66cc10`](https://github.com/assistant-ui/assistant-ui/commit/c66cc1048a47433fd5277a8a40cc666cad25a5f6), [`c978a22`](https://github.com/assistant-ui/assistant-ui/commit/c978a22899fe4bca2f8a899c967cc771c468d772), [`038cd9f`](https://github.com/assistant-ui/assistant-ui/commit/038cd9f82b418afe9e6d0080648738f78586fbca), [`fa460c6`](https://github.com/assistant-ui/assistant-ui/commit/fa460c6b3f541b67b84057017cc5844822770d46), [`5df393f`](https://github.com/assistant-ui/assistant-ui/commit/5df393f0bbd84cd2a73731d60d2e973d991cbd27), [`9eba158`](https://github.com/assistant-ui/assistant-ui/commit/9eba158fb89f90ea04f8d5ab50521b4995a57f9a), [`e72ac92`](https://github.com/assistant-ui/assistant-ui/commit/e72ac92e97194a40829406c64105b65a04425667), [`1e9493f`](https://github.com/assistant-ui/assistant-ui/commit/1e9493f6d2c09fe29f191a50aa51d82ec81dc925), [`f6374de`](https://github.com/assistant-ui/assistant-ui/commit/f6374de43f48623bee033674c9b2082432110269), [`cf19d4b`](https://github.com/assistant-ui/assistant-ui/commit/cf19d4b5b752a5704e9602e528bcacbd475463dd), [`a4e177f`](https://github.com/assistant-ui/assistant-ui/commit/a4e177f2875800e395e779478baf4794086e5393), [`d7d3d2e`](https://github.com/assistant-ui/assistant-ui/commit/d7d3d2e2e2f76c5f3c64f113c450894d919c70d8), [`e79b815`](https://github.com/assistant-ui/assistant-ui/commit/e79b8157d6242c690f99be4ecd8bdd8a54dea7b9), [`87e76e0`](https://github.com/assistant-ui/assistant-ui/commit/87e76e0070f1437c7f14f89bb43454e16efe0605), [`87e76e0`](https://github.com/assistant-ui/assistant-ui/commit/87e76e0070f1437c7f14f89bb43454e16efe0605), [`87e76e0`](https://github.com/assistant-ui/assistant-ui/commit/87e76e0070f1437c7f14f89bb43454e16efe0605), [`7bdb4b3`](https://github.com/assistant-ui/assistant-ui/commit/7bdb4b3e84f711e18a834d84923417b8700dce6d), [`877d3da`](https://github.com/assistant-ui/assistant-ui/commit/877d3da94c2421402bdec7e17ec17aa2d0eba487), [`2980caf`](https://github.com/assistant-ui/assistant-ui/commit/2980cafdf4f894995daa77c34f3db09e74205ff7), [`87e76e0`](https://github.com/assistant-ui/assistant-ui/commit/87e76e0070f1437c7f14f89bb43454e16efe0605), [`87e76e0`](https://github.com/assistant-ui/assistant-ui/commit/87e76e0070f1437c7f14f89bb43454e16efe0605), [`87e76e0`](https://github.com/assistant-ui/assistant-ui/commit/87e76e0070f1437c7f14f89bb43454e16efe0605), [`1b49876`](https://github.com/assistant-ui/assistant-ui/commit/1b4987679015b542ccd20460a6d8b6b3f55841a8), [`e971918`](https://github.com/assistant-ui/assistant-ui/commit/e97191896249681cf1dc599bb81f611e4ebc88cc), [`45f340d`](https://github.com/assistant-ui/assistant-ui/commit/45f340ddc3e837f9e3df958adfa56e12d74c3bcb), [`73c7de7`](https://github.com/assistant-ui/assistant-ui/commit/73c7de74a56af8ec0acb4fa304019868b077b5b0), [`fda7946`](https://github.com/assistant-ui/assistant-ui/commit/fda79463beaaccbe26d220bab2f47a1a634de699), [`17ccd3e`](https://github.com/assistant-ui/assistant-ui/commit/17ccd3eec4dd1bcb997657866399288f5f6314d3), [`2fce8c6`](https://github.com/assistant-ui/assistant-ui/commit/2fce8c61b41c901511cb98e056552703c4d40ce8), [`a5208c1`](https://github.com/assistant-ui/assistant-ui/commit/a5208c148c6a005e510f4d5051467a56ce456981), [`2b6597a`](https://github.com/assistant-ui/assistant-ui/commit/2b6597aa15f5b43978a287f9bb5f90547eca7110), [`e73db99`](https://github.com/assistant-ui/assistant-ui/commit/e73db990bfb860f428da6b5979f07ef416ab3fd4), [`a4f6ce9`](https://github.com/assistant-ui/assistant-ui/commit/a4f6ce9a642aef81fbbc965b2c5051e4ab8e903f), [`c980b36`](https://github.com/assistant-ui/assistant-ui/commit/c980b36c33a0b8c384184eded99acc46122484e3), [`fd28612`](https://github.com/assistant-ui/assistant-ui/commit/fd2861260f93695c75392764a15faaa2818e00bc), [`9946dc1`](https://github.com/assistant-ui/assistant-ui/commit/9946dc1f2bc9b8baebccf5f172a31868c5aa20f9), [`3e33ac2`](https://github.com/assistant-ui/assistant-ui/commit/3e33ac2317ec86eed9251ce133cd9d6a38ec8c22)]:
  - @assistant-ui/store@0.3.16
  - @assistant-ui/react-generative-ui@0.0.22
  - @assistant-ui/core@0.3.22
  - assistant-stream@0.3.46

## 0.0.62

### Patch Changes

- Updated dependencies [[`b20a7bc`](https://github.com/assistant-ui/assistant-ui/commit/b20a7bcb199ae6cfed9fed5951645fa3d8516071)]:
  - @assistant-ui/react-generative-ui@0.0.21

## 0.0.61

### Patch Changes

- [#7989](https://github.com/assistant-ui/assistant-ui/pull/7989) [`8403fdb`](https://github.com/assistant-ui/assistant-ui/commit/8403fdb6db0406d8e793a794c1ff68e2841ab034) - fix: clear the message repository before creating a new thread ([@Kinfe123](https://github.com/Kinfe123))

- [#7759](https://github.com/assistant-ui/assistant-ui/pull/7759) [`9ec1143`](https://github.com/assistant-ui/assistant-ui/commit/9ec1143bd892f9559251fb968d90c9d2f50f3c79) - fix: fold the prose a turn spoke before a parentless tool call onto that call's container, so a reloaded thread renders the turn as the one message the live run did ([@okisdev](https://github.com/okisdev))

- [#8139](https://github.com/assistant-ui/assistant-ui/pull/8139) [`18e1808`](https://github.com/assistant-ui/assistant-ui/commit/18e180856afd7f03e6c8f89e7d24b5c00a054abf) - fix: send an attachment whose data URL is not base64 (such as `data:text/plain,hello` or a percent-encoded SVG) as an AG-UI `url` source instead of a `data` source that claims to hold base64, so the agent receives the file intact and it is no longer wrapped in a second data URL when a snapshot is restored. ([@samdickson22](https://github.com/samdickson22))

- [#8282](https://github.com/assistant-ui/assistant-ui/pull/8282) [`03eb54c`](https://github.com/assistant-ui/assistant-ui/commit/03eb54c577978bddf51429af93cd82b2efa9460b) - fix(react-ag-ui): keep a finished answer complete when Stop lands before the response closes ([@samdickson22](https://github.com/samdickson22))

- [#7948](https://github.com/assistant-ui/assistant-ui/pull/7948) [`d6eba42`](https://github.com/assistant-ui/assistant-ui/commit/d6eba42413cd102acdccb7bdccac04bfb94ffc66) - feat(react-ag-ui): keep finalized voice transcripts in the thread, send them with the next run, and store them through a configured history adapter ([@okisdev](https://github.com/okisdev))

- [#8063](https://github.com/assistant-ui/assistant-ui/pull/8063) [`3eb6e06`](https://github.com/assistant-ui/assistant-ui/commit/3eb6e06f4cb52f7bfdfa94da363a00faa219f3ed) - fix: preserve unrendered activity snapshots as scoped `agui-activity/<type>` data parts across live runs and restored transcripts, keep a2ui surface rebuild operations in `artifact.a2ui`, and persist each run's final agent state on its settled assistant message ([@okisdev](https://github.com/okisdev))

- [#8338](https://github.com/assistant-ui/assistant-ui/pull/8338) [`d403574`](https://github.com/assistant-ui/assistant-ui/commit/d403574c2eb2223ebad560f52130461482689e4a) - feat: LangGraph, LangChain, Google ADK and custom external store runtimes under a cloud thread list now store a copy of their settled messages in Assistant Cloud by default, keyed by their backend's message ids, so the dashboard shows the transcript and feedback can rate it; tool interactions recorded in their tool UIs are kept on the copy instead of throwing. a message the cloud refuses, such as one over the size limit, is skipped with a console warning and the later messages are still copied, while a thread it refuses as a whole (deleted, its end user past the plan cap, or refused twice before any message was accepted) stops being copied with one warning. `telemetry: { messages: false }` on the `AssistantCloud` client keeps the copy out, and tool interactions then throw as before. a stored user message counts its end user toward the project's monthly active users. ([@okisdev](https://github.com/okisdev))

- [#8067](https://github.com/assistant-ui/assistant-ui/pull/8067) [`9602712`](https://github.com/assistant-ui/assistant-ui/commit/9602712ba5bf98e319ba406b19bbf06f978d0a7e) - feat: the AG-UI runtime records tool interactions on their tool call, keeps them while the run streams and A2UI surfaces are rebuilt, and writes them to history ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`b4f5153`](https://github.com/assistant-ui/assistant-ui/commit/b4f5153659c030c6660fac562e1d7d1a967d6dd1), [`aa83d87`](https://github.com/assistant-ui/assistant-ui/commit/aa83d87d860b9fa427256ca3b54367253572004b), [`d096801`](https://github.com/assistant-ui/assistant-ui/commit/d09680175b062b26c393aa274bf4068012b82a9c), [`bc3f835`](https://github.com/assistant-ui/assistant-ui/commit/bc3f835989feefc5252243602fb21948ae3a335c), [`9b902fa`](https://github.com/assistant-ui/assistant-ui/commit/9b902faaa1984c55056aebdbdbdaee2b159d834e), [`aa0f338`](https://github.com/assistant-ui/assistant-ui/commit/aa0f33854f1d054ca747710d2144ba9e77c3182e), [`d8394bc`](https://github.com/assistant-ui/assistant-ui/commit/d8394bc4de01a1d65527a8328b74f07764938f05), [`63f3236`](https://github.com/assistant-ui/assistant-ui/commit/63f3236f01f75402883ccdb4053b7def37718111), [`6b93933`](https://github.com/assistant-ui/assistant-ui/commit/6b9393385444771151ea71de02e31c50c4b35056), [`eb034f6`](https://github.com/assistant-ui/assistant-ui/commit/eb034f6251d29430c0bc1a572f265bb4fadd991a), [`5a8ff94`](https://github.com/assistant-ui/assistant-ui/commit/5a8ff94af10ddbcff518c339bcda70cb71a886fe), [`2e3fd9e`](https://github.com/assistant-ui/assistant-ui/commit/2e3fd9e58d3a1f0909dc87be3f1f515585630f37), [`9f286dc`](https://github.com/assistant-ui/assistant-ui/commit/9f286dcd7cb7fdcef8dbbbfde249247cfe0434c8), [`02043de`](https://github.com/assistant-ui/assistant-ui/commit/02043def3e48e5eac9597519807b98d4fe80dcf2), [`9cb7aa4`](https://github.com/assistant-ui/assistant-ui/commit/9cb7aa44967a73ac78b523aa9442f794353ef5fa), [`967de5d`](https://github.com/assistant-ui/assistant-ui/commit/967de5db4ca0c876bff20bffb783167651357cdd), [`a88fa97`](https://github.com/assistant-ui/assistant-ui/commit/a88fa97c9f135ee54cda6c26c2f6106e8ea8bb0a), [`96e11d9`](https://github.com/assistant-ui/assistant-ui/commit/96e11d9c025ae2d35e2b9d1a008e1b280ac06e70), [`3af3b61`](https://github.com/assistant-ui/assistant-ui/commit/3af3b61498da1dc14e7001c104721fb5d9d3aaad), [`e8fac8d`](https://github.com/assistant-ui/assistant-ui/commit/e8fac8d7e2eef1b2eee8ccb98dd9d69d03619ae3), [`d403574`](https://github.com/assistant-ui/assistant-ui/commit/d403574c2eb2223ebad560f52130461482689e4a), [`f71c285`](https://github.com/assistant-ui/assistant-ui/commit/f71c285fd81cc0f4d030af38d79fab1578d70908), [`0ad784f`](https://github.com/assistant-ui/assistant-ui/commit/0ad784f859d7191c9d5a7e996efbb162c5d5f2b1), [`bbd01b5`](https://github.com/assistant-ui/assistant-ui/commit/bbd01b51457efc61791b1f040b9354d25090a825), [`84e0cf4`](https://github.com/assistant-ui/assistant-ui/commit/84e0cf4c9b7fc92a85d1360b37e2e20b73bed650), [`fc3aa3e`](https://github.com/assistant-ui/assistant-ui/commit/fc3aa3e6d4b83c57abb447db6db50f52cb87455a), [`9eafe31`](https://github.com/assistant-ui/assistant-ui/commit/9eafe310e0855e83673aa88d2fba50bdf7f94015), [`d97af06`](https://github.com/assistant-ui/assistant-ui/commit/d97af066cda89a3fe825b64f2397aa661be64b61), [`e0b7805`](https://github.com/assistant-ui/assistant-ui/commit/e0b78057f06315054ff65638640257d8df4abed9), [`1c58865`](https://github.com/assistant-ui/assistant-ui/commit/1c5886522cd9fe5c3372d7b9d9ff2c2cb62b87cf), [`9619b42`](https://github.com/assistant-ui/assistant-ui/commit/9619b4207b96cad96ec649856454db2a937aea79), [`5496fce`](https://github.com/assistant-ui/assistant-ui/commit/5496fce3e461181bf422798bd824ac8fd338576d), [`f04c7f0`](https://github.com/assistant-ui/assistant-ui/commit/f04c7f0b5d7c0c39cd67f39f16724c0ef0044b5b), [`a4a2739`](https://github.com/assistant-ui/assistant-ui/commit/a4a273987baf5c52b13fb53f56353d306169b4e5), [`fdf5706`](https://github.com/assistant-ui/assistant-ui/commit/fdf57066a2fd7227aa552a9f985e76c8e639def0), [`443b0a5`](https://github.com/assistant-ui/assistant-ui/commit/443b0a5e7ceea8eaa26fe2530c02245e524b2d50), [`178e340`](https://github.com/assistant-ui/assistant-ui/commit/178e340840a4d7d7e0bd9b122ec2e0daf0c27386), [`1afdc46`](https://github.com/assistant-ui/assistant-ui/commit/1afdc46260be50556dd12e2668fd80ca0da796b6), [`dea2462`](https://github.com/assistant-ui/assistant-ui/commit/dea2462d97f79552d76c97cc8ad93753eccf2544), [`c45ae5a`](https://github.com/assistant-ui/assistant-ui/commit/c45ae5adc635522c993d6b3c79291a308784d3a1), [`7face86`](https://github.com/assistant-ui/assistant-ui/commit/7face86c16cf9f1c64548816cf6db8e5c463c1c1), [`0a9ed7b`](https://github.com/assistant-ui/assistant-ui/commit/0a9ed7b0ede18e76be91c95e5c4c3e031f68181b), [`6407760`](https://github.com/assistant-ui/assistant-ui/commit/64077600dd62b8283d60487372bc192ca256405d), [`4bed51f`](https://github.com/assistant-ui/assistant-ui/commit/4bed51fea1498b6d1f4e85c002c6614b74dd0d1c), [`819c065`](https://github.com/assistant-ui/assistant-ui/commit/819c065741531bbfe05fb4ddc42e33dee397ab53), [`21f8bdf`](https://github.com/assistant-ui/assistant-ui/commit/21f8bdfd8c5c0541cf6d0541eec07fb9e88c3ad3), [`8e1508a`](https://github.com/assistant-ui/assistant-ui/commit/8e1508a9cde31e3d682a3b142dcd2aca29696b11), [`e9c1ccd`](https://github.com/assistant-ui/assistant-ui/commit/e9c1ccd095bf9219774527867a87b0a042f1052c), [`4928364`](https://github.com/assistant-ui/assistant-ui/commit/49283649b9119d8fe3acbc7bd2703d3473a98e9b), [`5c5eb45`](https://github.com/assistant-ui/assistant-ui/commit/5c5eb45263914df248212de158b740d532085cca), [`11f9648`](https://github.com/assistant-ui/assistant-ui/commit/11f96489de16f3485b81a833af7e6b3257a14689), [`c5b5d3a`](https://github.com/assistant-ui/assistant-ui/commit/c5b5d3af191c60b1acb134aea2ac33847d30c021), [`7725cbd`](https://github.com/assistant-ui/assistant-ui/commit/7725cbd5f6da9c9f4d53105a60e839983b033778), [`777df32`](https://github.com/assistant-ui/assistant-ui/commit/777df32e87179b4a7b993a823fca6ded8aa95e15), [`dcd43fd`](https://github.com/assistant-ui/assistant-ui/commit/dcd43fd08ea0194425ed9148e7ae0ce64a1e67d5), [`a9a5978`](https://github.com/assistant-ui/assistant-ui/commit/a9a5978a2c9b10bf12ada704bea7fd6cf46d959c), [`a486a13`](https://github.com/assistant-ui/assistant-ui/commit/a486a13994ebd113c1593a3930d83f4827bfb4e2), [`981eec1`](https://github.com/assistant-ui/assistant-ui/commit/981eec19def73df8341cb51bc88a612858d2d544), [`36da8b7`](https://github.com/assistant-ui/assistant-ui/commit/36da8b72c88586cfc42d3ac2f21757702952a2be), [`0ee58d8`](https://github.com/assistant-ui/assistant-ui/commit/0ee58d8c74bde9d1bf772a55370651eeccb37e56), [`0252c69`](https://github.com/assistant-ui/assistant-ui/commit/0252c6966322f09eda17172bfcaab8c641529bcf), [`75bd488`](https://github.com/assistant-ui/assistant-ui/commit/75bd48844f69e61d2e8e09a20b3003cd75f6adc0), [`7260270`](https://github.com/assistant-ui/assistant-ui/commit/7260270c18ca41a3e59d4aafecdc5d2bf957e2d3), [`0cfd31e`](https://github.com/assistant-ui/assistant-ui/commit/0cfd31e60af3deffa053eed8ec534da5889fdfe0), [`c2e125e`](https://github.com/assistant-ui/assistant-ui/commit/c2e125e4cfb381259c31aa71b067e1b514a82d81), [`662b607`](https://github.com/assistant-ui/assistant-ui/commit/662b60797f99af130501b4244f1454fcbd929924), [`f270950`](https://github.com/assistant-ui/assistant-ui/commit/f270950697a3cd50af3525eb1ee5ea876960493d), [`84cdbb0`](https://github.com/assistant-ui/assistant-ui/commit/84cdbb06c8ceb5e70cd0f838c0bcf39b629194a6), [`92e991a`](https://github.com/assistant-ui/assistant-ui/commit/92e991a03d319112cf8670472c4bcaad990954fb), [`534e11f`](https://github.com/assistant-ui/assistant-ui/commit/534e11fa22102cd7c1c94ff6850742796cd37fa1), [`9da3697`](https://github.com/assistant-ui/assistant-ui/commit/9da3697fcf98b60acdb347064e533e5cd438d7ec), [`e046327`](https://github.com/assistant-ui/assistant-ui/commit/e04632746cee8bc3fbc29b58cf23df4e12b12990), [`2caacad`](https://github.com/assistant-ui/assistant-ui/commit/2caacadf195a30efe04aaff8b46679ad99e70e74), [`e525f14`](https://github.com/assistant-ui/assistant-ui/commit/e525f14b0bd7acbd1f3b4d268aa21d175afa9a94), [`c171588`](https://github.com/assistant-ui/assistant-ui/commit/c171588840f8c8a566e1e92d790e3a0a90492b1e), [`a5c9c5a`](https://github.com/assistant-ui/assistant-ui/commit/a5c9c5a2c7f8ed260708d619a39574b4c8a7387b), [`4b069f9`](https://github.com/assistant-ui/assistant-ui/commit/4b069f90fbcb58953ebc7b9c4becca0bf4607842), [`d9e4086`](https://github.com/assistant-ui/assistant-ui/commit/d9e40866d6fc5b652b7001febc7b1e73b2aee5c2), [`89c0f55`](https://github.com/assistant-ui/assistant-ui/commit/89c0f55488006f47555826f6e9832f793d8e04d4), [`c51ba8f`](https://github.com/assistant-ui/assistant-ui/commit/c51ba8fb3014375ae62784084aaefe3ecc6d72fa), [`e6aa5df`](https://github.com/assistant-ui/assistant-ui/commit/e6aa5df95ba06d11c7184fd2eb339bca90ce36d6)]:
  - @assistant-ui/core@0.3.21
  - @assistant-ui/react-generative-ui@0.0.20
  - assistant-stream@0.3.45
  - @assistant-ui/store@0.3.15

## 0.0.60

### Patch Changes

- [#7494](https://github.com/assistant-ui/assistant-ui/pull/7494) [`5afbc17`](https://github.com/assistant-ui/assistant-ui/commit/5afbc17d9e5c69248ea5013e6f4724c2be8b6d86) - fix(react-ag-ui): preserve tool result modelContent and stored artifact in addToolResult ([@Kinfe123](https://github.com/Kinfe123))
  
  `AgUiThreadRuntimeCore.addToolResult` never stored a tool result's `modelContent` and spread `artifact` unconditionally. Its outbound conversion (`emitToolResult`) already prefers `modelContent` over the UI result, so a frontend tool's model-facing content was dropped one step before the code that would have sent it to the agent, and a later result that omitted the artifact overwrote a stored one with `undefined`. It now stores `modelContent` and only overrides `artifact`/`modelContent` when supplied — matching the core `addToolResult` fix.

- [#7076](https://github.com/assistant-ui/assistant-ui/pull/7076) [`51f91d7`](https://github.com/assistant-ui/assistant-ui/commit/51f91d7257eb6d4996b6c067b06f53ae21c72e9a) - fix(react-ag-ui): fold a reasoning record onto the assistant record that follows it ([@okisdev](https://github.com/okisdev))
  
  a `reasoning` record is its own message on the AG-UI wire, so a turn that reasons before answering arrives as two records. `fromAgUiMessages` used to import each one as its own assistant message, which meant a turn that streamed as one bubble with a reasoning part came back after a `MESSAGES_SNAPSHOT` or a history reload as separate bubbles, and a folded assistant message did not survive `toAgUiMessages` followed by `fromAgUiMessages`. the import now inverts the export: the reasoning joins the assistant record that follows it, carrying its wire id on `providerMetadata.agui.reasoningId` so the export re-emits it under the id its `encryptedValue` was issued against. this is the binding the export already wrote and the one `ag-ui-langgraph` reads back. a reasoning record that no assistant record follows has nothing to join and stays a message of its own.

- [#7710](https://github.com/assistant-ui/assistant-ui/pull/7710) [`d2b9abd`](https://github.com/assistant-ui/assistant-ui/commit/d2b9abd653e2860674ea25207e05cf24848a373c) - fix(react-ag-ui): rejoin a reloaded turn whose tool call opened its own assistant record ([@okisdev](https://github.com/okisdev))

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7565](https://github.com/assistant-ui/assistant-ui/pull/7565) [`f0a61ae`](https://github.com/assistant-ui/assistant-ui/commit/f0a61aec72e533e1afae51bf82a26ba8026dc1df) - fix: accept explicitly undefined optional fields on the message-like input of `toAgUiMessages`, so the messages `fromAgUiMessages` returns can be passed straight back under `exactOptionalPropertyTypes` ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`43b587d`](https://github.com/assistant-ui/assistant-ui/commit/43b587d9bc15adf624437950c270e50b749602d0), [`5428610`](https://github.com/assistant-ui/assistant-ui/commit/5428610760ed57e90577fddd459ca9f86adc397b), [`562e495`](https://github.com/assistant-ui/assistant-ui/commit/562e495139605d5279e9bd39abc223ef52b79a94), [`ddb7201`](https://github.com/assistant-ui/assistant-ui/commit/ddb720192d22a7b97572318eb527e5e55d62c413), [`c046153`](https://github.com/assistant-ui/assistant-ui/commit/c046153b0cd5e0e6f9c3e894722b707efc559ffc), [`4788b61`](https://github.com/assistant-ui/assistant-ui/commit/4788b61eb9f6e9b8481e3b85348a95ea8ad7c4ba), [`99c9988`](https://github.com/assistant-ui/assistant-ui/commit/99c9988951b5c469b2706bc3c85116a65660836a), [`37a5a95`](https://github.com/assistant-ui/assistant-ui/commit/37a5a955d4d51a1b7013232a358e5e7461879d28), [`2caa1ce`](https://github.com/assistant-ui/assistant-ui/commit/2caa1cebe9ef7db666496e6d109813caee708ee4), [`bd77c46`](https://github.com/assistant-ui/assistant-ui/commit/bd77c46263d295d3fca6a57de37b44614189d689), [`0f6ef69`](https://github.com/assistant-ui/assistant-ui/commit/0f6ef69f38273dde77b5056985d7c198f15ac1eb), [`fd31eda`](https://github.com/assistant-ui/assistant-ui/commit/fd31eda583b94d7aec5efb48e0ba384014d34e5c), [`4e08ba6`](https://github.com/assistant-ui/assistant-ui/commit/4e08ba680a4adb66fb39043d93f46377be0f861a), [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc), [`50d65c0`](https://github.com/assistant-ui/assistant-ui/commit/50d65c04a37255111206d038b9dfb34d3e0ba6e4), [`11969a2`](https://github.com/assistant-ui/assistant-ui/commit/11969a219201f49eb42a76d05e9f3cc787c5f025), [`408d5f4`](https://github.com/assistant-ui/assistant-ui/commit/408d5f43a69baa9df723b395eaafba7a501f8884), [`bc84250`](https://github.com/assistant-ui/assistant-ui/commit/bc842502b68a0dcc4c3728e6f6ea542e5a9bcbc5), [`f513bc7`](https://github.com/assistant-ui/assistant-ui/commit/f513bc7cbdede455e81652004b8142c05e323353), [`fdca3dd`](https://github.com/assistant-ui/assistant-ui/commit/fdca3dd2fff9d383ee14c337a5cb5980670bde0f), [`b712ee8`](https://github.com/assistant-ui/assistant-ui/commit/b712ee83bde9a89fce2812968f951a5742d757b9), [`e02bf06`](https://github.com/assistant-ui/assistant-ui/commit/e02bf06e88c76e21ba3f303559d65269010c0269), [`44248e0`](https://github.com/assistant-ui/assistant-ui/commit/44248e03036ffd89c3a278041f8715dbc3f1b587), [`70b633f`](https://github.com/assistant-ui/assistant-ui/commit/70b633f378deff6c693f2720ceb9cbb5b8677d8c)]:
  - @assistant-ui/core@0.3.20
  - assistant-stream@0.3.44
  - @assistant-ui/react-generative-ui@0.0.19
  - @assistant-ui/store@0.3.14

## 0.0.59

### Patch Changes

- [#6962](https://github.com/assistant-ui/assistant-ui/pull/6962) [`c1a1e5b`](https://github.com/assistant-ui/assistant-ui/commit/c1a1e5b460c13c7ca209023bf8ed518f63e0a114) - fix: cancel the superseded run through the agent when a new run starts ([@okisdev](https://github.com/okisdev))

- [#6949](https://github.com/assistant-ui/assistant-ui/pull/6949) [`759f26b`](https://github.com/assistant-ui/assistant-ui/commit/759f26b5db946e59d98c5906f8b8d877029c6a39) - Ignore superseded thread switches so late history loads cannot overwrite the active thread's messages or state, resume a stale run, or clear a newer selection. ([@sicauzxl](https://github.com/sicauzxl))

- [#6979](https://github.com/assistant-ui/assistant-ui/pull/6979) [`a360dda`](https://github.com/assistant-ui/assistant-ui/commit/a360ddaa0b3e5806a92172cfa58e0490b81e65e3) - fix: keep an explicit null parent when a thread appends a message ([@ephraimduncan](https://github.com/ephraimduncan))
  
  An explicit `parentId: null` selects a root branch instead of the current tail. This also applies to AG-UI steering and the tap `ExternalThread` client.
  
  For AG-UI, this includes a normalized `AppendMessage` with `parentId: null` passed to `steerAway` or `useAgUiSteerAway`. Such a message starts a root branch. To continue the current branch, omit `parentId` or pass `undefined`.
  
  On a nonempty `useExternalStoreRuntime` thread, an explicit null parent calls `onEdit` instead of `onNew`. Without `onEdit`, the runtime reports that it cannot edit messages. To append at the current tail, omit `parentId` or pass `undefined`.
  
  The tap `ExternalThread` client instead passes the null parent straight to `onNew`. Its `thread.append` has no `onEdit` route, so the host owns what a root append means there.

- [#6839](https://github.com/assistant-ui/assistant-ui/pull/6839) [`f95f362`](https://github.com/assistant-ui/assistant-ui/commit/f95f3627851eb3dffb5563d74817957bf2d12640) - fix: keep replacement AG-UI runs marked as active ([@Kinfe123](https://github.com/Kinfe123))

- [#6943](https://github.com/assistant-ui/assistant-ui/pull/6943) [`7d915cc`](https://github.com/assistant-ui/assistant-ui/commit/7d915cc7f931149c03f018f7cbf3d581b3c269af) - fix: keep deferred continuations with the run that owns them ([@Kinfe123](https://github.com/Kinfe123))

- [#7021](https://github.com/assistant-ui/assistant-ui/pull/7021) [`30f3fc8`](https://github.com/assistant-ui/assistant-ui/commit/30f3fc8cfaa205b170923e0436f0c4e1ca013969) - feat(react-ag-ui): add `resumeTranscript` to control what a resume run sends ([@okisdev](https://github.com/okisdev))
  
  the AG-UI interrupt spec never says what `messages` carries on a run that also carries `resume`, so hosts disagree and both readings are conformant. the default stays `"full"`, matching `@ag-ui/client`. set `resumeTranscript: "appended"` for a host that seeds a resume request from its own stored thread snapshot (Microsoft Agent Framework is one) and would otherwise append the re-sent transcript to that snapshot, duplicating the interrupted turn.

- [#7088](https://github.com/assistant-ui/assistant-ui/pull/7088) [`a4af9cc`](https://github.com/assistant-ui/assistant-ui/commit/a4af9ccc6f0914e069ad35f442d7fb84ec3ca121) - fix: preserve queued messages across interrupted renders ([@Kinfe123](https://github.com/Kinfe123))

- [#7149](https://github.com/assistant-ui/assistant-ui/pull/7149) [`83d5156`](https://github.com/assistant-ui/assistant-ui/commit/83d5156ee3d7a585748dcc2011eee855503e4486) - fix: avoid repeatedly parsing incomplete streamed tool arguments ([@Kinfe123](https://github.com/Kinfe123))

- [#6854](https://github.com/assistant-ui/assistant-ui/pull/6854) [`1cbb95b`](https://github.com/assistant-ui/assistant-ui/commit/1cbb95b2248c7975a6e05a7ee9ed44b033bca147) - fix: keep replacement run errors scoped to their run ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`a360dda`](https://github.com/assistant-ui/assistant-ui/commit/a360ddaa0b3e5806a92172cfa58e0490b81e65e3), [`d078061`](https://github.com/assistant-ui/assistant-ui/commit/d078061491d40abc0d5089d000891420620c48db), [`bc28f59`](https://github.com/assistant-ui/assistant-ui/commit/bc28f59ae79e3ce3e12adf2bc2d0158b04c5fe5e), [`931b808`](https://github.com/assistant-ui/assistant-ui/commit/931b8084b56d02406076b15fdd87e48478218db8), [`83122bc`](https://github.com/assistant-ui/assistant-ui/commit/83122bc9054d4e78c8453860e79a2e21fe1f1fe4), [`52ee9df`](https://github.com/assistant-ui/assistant-ui/commit/52ee9df98f523e421d45c3807d6ac4d97b90ec79), [`57ce984`](https://github.com/assistant-ui/assistant-ui/commit/57ce984e029bfb131dd03bb03e4567837c520211), [`efebf22`](https://github.com/assistant-ui/assistant-ui/commit/efebf22ed3dcfb075d19d234bb5477152495ff99), [`c46251c`](https://github.com/assistant-ui/assistant-ui/commit/c46251c1d6797eda7627738a403efd3c0adb2354), [`0ab9b12`](https://github.com/assistant-ui/assistant-ui/commit/0ab9b120bc534edf1c08b1fea103798be941222c), [`3bcd6db`](https://github.com/assistant-ui/assistant-ui/commit/3bcd6dbacd4ac0d13c30cf82b974e98aaa514ad9), [`93d1526`](https://github.com/assistant-ui/assistant-ui/commit/93d1526888085b49c67ef6610dcd772e333fd2fc), [`0b1c5a1`](https://github.com/assistant-ui/assistant-ui/commit/0b1c5a12c2caa8b25b02a8cd64323e730a8bc2df), [`7f6e012`](https://github.com/assistant-ui/assistant-ui/commit/7f6e0128848410419fe610aa6b6dbfacdd00a1c7), [`4767a92`](https://github.com/assistant-ui/assistant-ui/commit/4767a923d818cc2a4a7b0e50ce12d2abbe83bccb), [`c9e03ef`](https://github.com/assistant-ui/assistant-ui/commit/c9e03ef26ac03f8300b29d5a3a562284b72794f2), [`b8c5e68`](https://github.com/assistant-ui/assistant-ui/commit/b8c5e68298a81ff6c9c99b504bc57479c5dd4f05), [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5), [`a16b990`](https://github.com/assistant-ui/assistant-ui/commit/a16b9908d0a4ee74573ee94228b4d87aa4f977f8), [`571cd7c`](https://github.com/assistant-ui/assistant-ui/commit/571cd7c673130d896692f15257037a777711df44), [`96f011a`](https://github.com/assistant-ui/assistant-ui/commit/96f011a916de97ea73e25c307d9b2cb2f4758a85), [`f044254`](https://github.com/assistant-ui/assistant-ui/commit/f04425409c270c879f86962eeb920dafe2adfe5d), [`a19db37`](https://github.com/assistant-ui/assistant-ui/commit/a19db37dd2f973e7fc481ff6c5f86c7f4b889c72), [`18c12e6`](https://github.com/assistant-ui/assistant-ui/commit/18c12e6050f23890a16fdefd808c9f42cfdca7d1), [`253c80d`](https://github.com/assistant-ui/assistant-ui/commit/253c80de81d07ee556978d99e342f8bc1b57cb0a), [`0d09f05`](https://github.com/assistant-ui/assistant-ui/commit/0d09f051c7745c27fb5e572fb7543d9689bd9ab1), [`e6158c8`](https://github.com/assistant-ui/assistant-ui/commit/e6158c8af3306f9af4af2fea8987ded698d6393e), [`623d5ff`](https://github.com/assistant-ui/assistant-ui/commit/623d5ff90ef93a892152f8f1219b0560ea124d97), [`ddb7503`](https://github.com/assistant-ui/assistant-ui/commit/ddb7503755496e1eba7511a257b72a25f83e09d7), [`73b24d5`](https://github.com/assistant-ui/assistant-ui/commit/73b24d54ee6d753682508c8e7d8911e82ddde797), [`71c5416`](https://github.com/assistant-ui/assistant-ui/commit/71c5416bca4446ff6b18fab502107abe8f89fc09), [`07eeb54`](https://github.com/assistant-ui/assistant-ui/commit/07eeb54de16fed4b7a1afc7de0b2aa264c51a299), [`2c1e65e`](https://github.com/assistant-ui/assistant-ui/commit/2c1e65eb61c8eada5431b168782ab69de0e71e36), [`d4fbb2a`](https://github.com/assistant-ui/assistant-ui/commit/d4fbb2ac71b67d635fdd8dc9eb801b9d3bfe0446), [`a9efcfa`](https://github.com/assistant-ui/assistant-ui/commit/a9efcfacf386976f7d4ef0da37708de1f7d0d4e0), [`12c5447`](https://github.com/assistant-ui/assistant-ui/commit/12c54477a18b0ebd2b9cf397da1a1427704ea0c9), [`6c85699`](https://github.com/assistant-ui/assistant-ui/commit/6c85699526007e2febe3add80515af16ae84111f), [`9b9d5e9`](https://github.com/assistant-ui/assistant-ui/commit/9b9d5e936395ce878464c9c50a75e8344aaeb067), [`4802e15`](https://github.com/assistant-ui/assistant-ui/commit/4802e150970e3f9234b47521d16a0d45881d034d), [`071a879`](https://github.com/assistant-ui/assistant-ui/commit/071a879e9b03d28e092dfa35623dcbbc4ff107e3), [`bcc621f`](https://github.com/assistant-ui/assistant-ui/commit/bcc621f3a9f633ae11f7e53882f82f996edf8af9), [`0529e2d`](https://github.com/assistant-ui/assistant-ui/commit/0529e2d53ddacca05ab722705529a0999119a6a8), [`d777777`](https://github.com/assistant-ui/assistant-ui/commit/d77777776fc33ac01154c025733bfb4288c9c920), [`5630967`](https://github.com/assistant-ui/assistant-ui/commit/563096726c1e97553699fb2bebb818bcf3d506de), [`40f0978`](https://github.com/assistant-ui/assistant-ui/commit/40f0978744647043bac9089d63ab4a777d29d5ec), [`ce22d18`](https://github.com/assistant-ui/assistant-ui/commit/ce22d18d89ba54b4b9e7b3e615a4ef86c61aca71), [`928c580`](https://github.com/assistant-ui/assistant-ui/commit/928c580f4132496ee6ae9dc5a64fe44ca4bfd1b7), [`9a882be`](https://github.com/assistant-ui/assistant-ui/commit/9a882be66285ff1b718911e2fb344e1475647d60), [`afac9e0`](https://github.com/assistant-ui/assistant-ui/commit/afac9e02911f05684309087b4e2d9e0ee9b2bc1f), [`4cdcabb`](https://github.com/assistant-ui/assistant-ui/commit/4cdcabb1a914b48af214da59896fe3c716465321), [`73a1e76`](https://github.com/assistant-ui/assistant-ui/commit/73a1e76ec248a213c35071262d4de8a12684aaab), [`5febc06`](https://github.com/assistant-ui/assistant-ui/commit/5febc06a6af98ed4aa48eea8f7737d890bd35015), [`56f13b5`](https://github.com/assistant-ui/assistant-ui/commit/56f13b550059b1371590a85310db53f14b95e2c9), [`873ca16`](https://github.com/assistant-ui/assistant-ui/commit/873ca169f6271fc247e317eb24fd5d897b96d657), [`23d2865`](https://github.com/assistant-ui/assistant-ui/commit/23d286573f68875ade98b2fd01ed3e36c0d629f4), [`08088b4`](https://github.com/assistant-ui/assistant-ui/commit/08088b4732a08ca7b1c5fd603d5d1567f5853ef6), [`b505555`](https://github.com/assistant-ui/assistant-ui/commit/b505555a7a8c98e09bdcb718dd74aaa48eb57bee), [`7ea4669`](https://github.com/assistant-ui/assistant-ui/commit/7ea4669741aa8e4c016588add137e28e3a7657b7), [`b2d12e7`](https://github.com/assistant-ui/assistant-ui/commit/b2d12e7b48e790daf085525f1f3de4e3a25c2da1), [`01fdd4b`](https://github.com/assistant-ui/assistant-ui/commit/01fdd4b204f4c3d2c151f7a0ac356706de5b923b), [`59a8251`](https://github.com/assistant-ui/assistant-ui/commit/59a825190f80f6036984650bc36c5aa260e7e332), [`a05828f`](https://github.com/assistant-ui/assistant-ui/commit/a05828f67001b3d7feceb2b94dab00b45d84ed0d), [`ef584ea`](https://github.com/assistant-ui/assistant-ui/commit/ef584ea623c851ba8a38e76b0a8929893a7d83f0), [`84b6ae2`](https://github.com/assistant-ui/assistant-ui/commit/84b6ae235e4726d252f9d6b21eedfb3290980480), [`6f0d7af`](https://github.com/assistant-ui/assistant-ui/commit/6f0d7afb1dee5fe756c4c25d4829e901fd52e81f), [`441168d`](https://github.com/assistant-ui/assistant-ui/commit/441168dd1a76b1c68e6b895d7951ed8183270ace), [`f756047`](https://github.com/assistant-ui/assistant-ui/commit/f7560475d9f9ec17d72684b5c5ff10b3f7cb0193), [`306bed1`](https://github.com/assistant-ui/assistant-ui/commit/306bed1725efd8bfbbedfce45cb07bb98c0c2a03), [`1f80dd0`](https://github.com/assistant-ui/assistant-ui/commit/1f80dd02fd40172d92d9f6de6f08ebeafa8a30a3)]:
  - @assistant-ui/core@0.3.18
  - @assistant-ui/react-generative-ui@0.0.18
  - assistant-stream@0.3.42
  - @assistant-ui/store@0.3.13

## 0.0.58

### Patch Changes

- [#6723](https://github.com/assistant-ui/assistant-ui/pull/6723) [`8cc962e`](https://github.com/assistant-ui/assistant-ui/commit/8cc962e4bb33a5d144535373deb8792edd7f6921) - fix: surface a refused tool-approval decision, and show the gate's own message ([@okisdev](https://github.com/okisdev))
  
  a rejected decision now reaches whoever rendered the controls as well as `onError`, so an expired or already-decided gate stays retryable instead of only being reported out of band. an interrupt's `message` is projected onto `approval.prompt` rather than dropped, so the renderer shows the question the gate asked.

- [#6685](https://github.com/assistant-ui/assistant-ui/pull/6685) [`205acf5`](https://github.com/assistant-ui/assistant-ui/commit/205acf51e026f13a3e9b1755c2cda9a20677f72c) - refactor: walk the nested tool-call tree through one shared traversal ([@okisdev](https://github.com/okisdev))

- [#6630](https://github.com/assistant-ui/assistant-ui/pull/6630) [`38c9611`](https://github.com/assistant-ui/assistant-ui/commit/38c96118380dcf685a535d8f641cd74ef70978b6) - fix: a subagent's frontend tool result is recorded, survives re-emits, and resumes the run ([@Kinfe123](https://github.com/Kinfe123))

- [#6580](https://github.com/assistant-ui/assistant-ui/pull/6580) [`dc2cab3`](https://github.com/assistant-ui/assistant-ui/commit/dc2cab3aecc0466c6c2274974e42b3196e0763bc) - fix: rely on the upstream client to forward resume input ([@okisdev](https://github.com/okisdev))

- [#6608](https://github.com/assistant-ui/assistant-ui/pull/6608) [`d6cd395`](https://github.com/assistant-ui/assistant-ui/commit/d6cd395f53c4ced02af96afdb7589ff4dec0a2f6) - feat: model the AG-UI subagent protocol. `SUBAGENT_STARTED` / `SUBAGENT_FINISHED` / `SUBAGENT_ERROR` are parsed instead of falling through to `RAW` and being dropped, `subagentRunId` is read off the events that carry it, and each subagent run is grouped into one nested assistant message attached to its spawning tool call as `ToolCallMessagePart.messages`. a subagent with no reachable spawning call renders in the parent thread rather than being dropped. ([@farazhassan](https://github.com/farazhassan))
  
  behavior change: a subagent's frontend-executed tool call is no longer reachable by `getPendingToolCalls()`, so it does not execute. previously these calls landed in the parent thread and ran, because subagent attribution did not exist. the run now reports `incomplete` / `tool-calls` instead of claiming it finished. see the subagents section of the react-ag-ui README and [#6612](https://github.com/assistant-ui/assistant-ui/issues/6612).

- [#6665](https://github.com/assistant-ui/assistant-ui/pull/6665) [`3083e84`](https://github.com/assistant-ui/assistant-ui/commit/3083e845bb8c099dc1e53578f539714f08abbc0b) - fix: diagnose malformed AG-UI events ([@rupic-app](https://github.com/apps/rupic-app))

- [#6670](https://github.com/assistant-ui/assistant-ui/pull/6670) [`e573efc`](https://github.com/assistant-ui/assistant-ui/commit/e573efc4e6c82ea5a9ec98fcd5d5f32a54b27130) - fix: diagnose malformed fields on accepted AG-UI events ([@rupic-app](https://github.com/apps/rupic-app))

- [#6660](https://github.com/assistant-ui/assistant-ui/pull/6660) [`be4f72b`](https://github.com/assistant-ui/assistant-ui/commit/be4f72b72fc78888beea0c2eb50314c6b22023d4) - fix: reject malformed message snapshot events ([@Kinfe123](https://github.com/Kinfe123))

- [#6501](https://github.com/assistant-ui/assistant-ui/pull/6501) [`1811972`](https://github.com/assistant-ui/assistant-ui/commit/1811972038997a8bc6941d8cac137871fc5bf90e) - fix: keep unresolved tool calls pending after successful runs ([@rupic-app](https://github.com/apps/rupic-app))

- [#6664](https://github.com/assistant-ui/assistant-ui/pull/6664) [`0dde2a4`](https://github.com/assistant-ui/assistant-ui/commit/0dde2a439cda7f4155852466d4e70e7d69899e42) - fix: reject state snapshots without a snapshot value ([@rupic-app](https://github.com/apps/rupic-app))

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6639](https://github.com/assistant-ui/assistant-ui/pull/6639) [`05e3e6d`](https://github.com/assistant-ui/assistant-ui/commit/05e3e6d3971dac4ce20fc7e2a87d187d78b0e449) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`8cc962e`](https://github.com/assistant-ui/assistant-ui/commit/8cc962e4bb33a5d144535373deb8792edd7f6921), [`d746b30`](https://github.com/assistant-ui/assistant-ui/commit/d746b30d2cf47648eb9b4db2a7776df174da3719), [`2a31285`](https://github.com/assistant-ui/assistant-ui/commit/2a3128570eb52efc30d47c5aa1d7b16fd5e84cff), [`205acf5`](https://github.com/assistant-ui/assistant-ui/commit/205acf51e026f13a3e9b1755c2cda9a20677f72c), [`56ce8cc`](https://github.com/assistant-ui/assistant-ui/commit/56ce8ccaa2fe5b2b2a7e724b7b99e99d8801c043), [`740a573`](https://github.com/assistant-ui/assistant-ui/commit/740a5739c2da1363a43b5bde74dbefec1970b060), [`65d449b`](https://github.com/assistant-ui/assistant-ui/commit/65d449bf225e190f308de00f85196420b72dc6d4), [`79283c5`](https://github.com/assistant-ui/assistant-ui/commit/79283c5ab5462d5a15d4f3ef6a079104ec74b605), [`9ec29e1`](https://github.com/assistant-ui/assistant-ui/commit/9ec29e1708564dcb9ad308f5d565ec2bef7cf6c6), [`14fc938`](https://github.com/assistant-ui/assistant-ui/commit/14fc93895e3e0c67f84b2722fa2b1180b0341cb3), [`3f7af8b`](https://github.com/assistant-ui/assistant-ui/commit/3f7af8b2df9c62fee5e2cf0cc3871753dbb2814b), [`46fad14`](https://github.com/assistant-ui/assistant-ui/commit/46fad145974a890cd18f7fc2df54e9d0bf36b0fb), [`5511057`](https://github.com/assistant-ui/assistant-ui/commit/55110570389771b4b362d3ba502da8e329f4de70), [`dc2cab3`](https://github.com/assistant-ui/assistant-ui/commit/dc2cab3aecc0466c6c2274974e42b3196e0763bc), [`d75944b`](https://github.com/assistant-ui/assistant-ui/commit/d75944b44ffb60cf853f3abdcb8620628fd35dbb), [`6bd1570`](https://github.com/assistant-ui/assistant-ui/commit/6bd157073f12006e5f8cdcb41d10735f6d93d6a7), [`60ae973`](https://github.com/assistant-ui/assistant-ui/commit/60ae973db6c53941f54bb09e02b898f607366e31), [`9f08bdc`](https://github.com/assistant-ui/assistant-ui/commit/9f08bdc9c1208951cc71e60bd762b12bdb588e4b), [`0fb5390`](https://github.com/assistant-ui/assistant-ui/commit/0fb53906fd4cc35458502c34f699a114f5c887c4), [`dc2cab3`](https://github.com/assistant-ui/assistant-ui/commit/dc2cab3aecc0466c6c2274974e42b3196e0763bc), [`f0d0aa2`](https://github.com/assistant-ui/assistant-ui/commit/f0d0aa2f87b9d881f7003bf6132bbb519509b36b), [`1fa3e09`](https://github.com/assistant-ui/assistant-ui/commit/1fa3e099eeab5c19e414da25fcae1b213da3ff10), [`0f17ba5`](https://github.com/assistant-ui/assistant-ui/commit/0f17ba5bb0c048d5b639205900bd590db5b8824b), [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794), [`0c5c574`](https://github.com/assistant-ui/assistant-ui/commit/0c5c574993328635aac8a3b954141c451f0b127a), [`ddaac94`](https://github.com/assistant-ui/assistant-ui/commit/ddaac94844317d901e4a655461c5bd928bdf8e06), [`0c68179`](https://github.com/assistant-ui/assistant-ui/commit/0c68179227da4d64d73db9c6c36cd674ccaf59e6), [`250f69c`](https://github.com/assistant-ui/assistant-ui/commit/250f69ce608cf32c4930f01e49208e70e8ff9274), [`c22a3dc`](https://github.com/assistant-ui/assistant-ui/commit/c22a3dc69e51fc719ea54595b595b892303599c5), [`aca6e30`](https://github.com/assistant-ui/assistant-ui/commit/aca6e30876f675cfd44066dca410db6191e8251e), [`5bdd416`](https://github.com/assistant-ui/assistant-ui/commit/5bdd416af4379a2cc86c12292e06a6e3ce5fcdb9), [`6fdfc23`](https://github.com/assistant-ui/assistant-ui/commit/6fdfc2352390a5e227e488ddd5ef3ab348fc1fda), [`136bbf5`](https://github.com/assistant-ui/assistant-ui/commit/136bbf5800904dd2c51a878afa55e9fa40b1dc32), [`e53299b`](https://github.com/assistant-ui/assistant-ui/commit/e53299be07fd69bd5d64a2f50bd3561d85dc47cc), [`69d8e1b`](https://github.com/assistant-ui/assistant-ui/commit/69d8e1bab2d5d6e6c4c6f4434c9f055db0f59aa8), [`dabe8f2`](https://github.com/assistant-ui/assistant-ui/commit/dabe8f21f5cea21fa7fdd1b9c1987e0ac7367c07), [`05e3e6d`](https://github.com/assistant-ui/assistant-ui/commit/05e3e6d3971dac4ce20fc7e2a87d187d78b0e449), [`8d128af`](https://github.com/assistant-ui/assistant-ui/commit/8d128afd6919e7ffe84dba365e29da44592e26a4), [`9f08bdc`](https://github.com/assistant-ui/assistant-ui/commit/9f08bdc9c1208951cc71e60bd762b12bdb588e4b), [`47a46db`](https://github.com/assistant-ui/assistant-ui/commit/47a46db1753aeb836bc1f1d0879eb84d5829eaf9), [`8135d16`](https://github.com/assistant-ui/assistant-ui/commit/8135d16dfb871e807d94a427e958d2b957b19f1e), [`07fed43`](https://github.com/assistant-ui/assistant-ui/commit/07fed430ca6b1c07782abd36f5c7f91a7bf5256c), [`fa9c0dc`](https://github.com/assistant-ui/assistant-ui/commit/fa9c0dc8e88724f3d01251e002c3f4bb4c252f4a), [`fa9c0dc`](https://github.com/assistant-ui/assistant-ui/commit/fa9c0dc8e88724f3d01251e002c3f4bb4c252f4a), [`4ca7de9`](https://github.com/assistant-ui/assistant-ui/commit/4ca7de95c90f1ce1bba45fd5e635baac2441e53a), [`65d449b`](https://github.com/assistant-ui/assistant-ui/commit/65d449bf225e190f308de00f85196420b72dc6d4), [`49e727b`](https://github.com/assistant-ui/assistant-ui/commit/49e727b440c3c395ec7c4e9530a5b460b03b8f33), [`49e727b`](https://github.com/assistant-ui/assistant-ui/commit/49e727b440c3c395ec7c4e9530a5b460b03b8f33), [`d56a66a`](https://github.com/assistant-ui/assistant-ui/commit/d56a66a6d325d6e64abbc405dae204b4ee1dfc1e), [`96a2df8`](https://github.com/assistant-ui/assistant-ui/commit/96a2df8ba189796dc1cc14a3ab66160625b1e072), [`8206d8f`](https://github.com/assistant-ui/assistant-ui/commit/8206d8f139804dcb030a0731571858db16f42bd7)]:
  - @assistant-ui/core@0.3.17
  - @assistant-ui/react-generative-ui@0.0.17
  - assistant-stream@0.3.41
  - @assistant-ui/store@0.3.12

## 0.0.57

### Patch Changes

- [#6339](https://github.com/assistant-ui/assistant-ui/pull/6339) [`a20f753`](https://github.com/assistant-ui/assistant-ui/commit/a20f7539df6958fdfdeba479aa019c32960b0744) - fix: omit empty text parts from streamed snapshots ([@rupic-app](https://github.com/apps/rupic-app))

- [#6278](https://github.com/assistant-ui/assistant-ui/pull/6278) [`f1cec13`](https://github.com/assistant-ui/assistant-ui/commit/f1cec132de362613d352dd576a614c69eb4fe8d5) - fix: load a history adapter that arrives after the first load ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6295](https://github.com/assistant-ui/assistant-ui/pull/6295) [`469554f`](https://github.com/assistant-ui/assistant-ui/commit/469554fc2aa9cefc222a622ffebc1969886e8323) - fix: keep developer messages across snapshot import ([@Kinfe123](https://github.com/Kinfe123))

- [#6290](https://github.com/assistant-ui/assistant-ui/pull/6290) [`068e16f`](https://github.com/assistant-ui/assistant-ui/commit/068e16f9f9202d1ddfd4bf96c34b016b751a63eb) - fix: keep reasoning signatures from live runs that produce no visible part ([@Kinfe123](https://github.com/Kinfe123))

- [#6342](https://github.com/assistant-ui/assistant-ui/pull/6342) [`e2f526c`](https://github.com/assistant-ui/assistant-ui/commit/e2f526c8152a24978703a35fd783526d8dbe213f) - refactor: generate ids with core generateId and drop the uuid dependency. ([@okisdev](https://github.com/okisdev))

- [#6329](https://github.com/assistant-ui/assistant-ui/pull/6329) [`8217a6e`](https://github.com/assistant-ui/assistant-ui/commit/8217a6e7105b682871211e5c93b1965f25198624) - refactor: derive executing-tool running state inside the external-store runtime; adapters now pass raw provider isRunning. ([@okisdev](https://github.com/okisdev))
  the assistant transport runtime enables tool invocations too, so it now keeps the thread running while a client tool executes instead of reporting idle.

- [#6439](https://github.com/assistant-ui/assistant-ui/pull/6439) [`7e03b66`](https://github.com/assistant-ui/assistant-ui/commit/7e03b669d08b4cadaf4b381a4d1e57c2fc22d139) - refactor: share the file part source resolution branch ([@okisdev](https://github.com/okisdev))

- [#6300](https://github.com/assistant-ui/assistant-ui/pull/6300) [`f80239b`](https://github.com/assistant-ui/assistant-ui/commit/f80239ba29e825b62cb4ae8cbc63d4e3299d7b76) - fix: keep tool follow-up text on its assistant message ([@okisdev](https://github.com/okisdev))

- [#6328](https://github.com/assistant-ui/assistant-ui/pull/6328) [`6b797ca`](https://github.com/assistant-ui/assistant-ui/commit/6b797ca09fd63ac988dc7a2e60117ca2fe231f97) - refactor: share the runtime lifecycle callback invoker from core internal. ([@okisdev](https://github.com/okisdev))
  callback errors continue to be reported and swallowed through the shared invoker.

- [#6430](https://github.com/assistant-ui/assistant-ui/pull/6430) [`a06be56`](https://github.com/assistant-ui/assistant-ui/commit/a06be56bfe75f869bb44f1d92949e35516f64686) - refactor: share the message repository session layer between a2a and ag-ui ([@okisdev](https://github.com/okisdev))

- [#6309](https://github.com/assistant-ui/assistant-ui/pull/6309) [`78324e6`](https://github.com/assistant-ui/assistant-ui/commit/78324e682f5b19efa7e7f4580b94c02e39cd3805) - fix: apply runtime options after commit ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`c70c911`](https://github.com/assistant-ui/assistant-ui/commit/c70c911d9537e6f3e87da44768e3363d65e6a19d), [`e0fa1e6`](https://github.com/assistant-ui/assistant-ui/commit/e0fa1e63d068c142ab3154eeddf6bbdb203ba463), [`b2f148e`](https://github.com/assistant-ui/assistant-ui/commit/b2f148ef81681745eeeb931a56f3c54719cb50e4), [`9dabbce`](https://github.com/assistant-ui/assistant-ui/commit/9dabbce426e284886e617f3178a7f50a2fbcbb94), [`5a3e9f7`](https://github.com/assistant-ui/assistant-ui/commit/5a3e9f7c26c85af640a806fa8174508cbf3fb031), [`43d52ad`](https://github.com/assistant-ui/assistant-ui/commit/43d52adfc7fb1b94d854454f36fedc40cb16e246), [`cdfc34d`](https://github.com/assistant-ui/assistant-ui/commit/cdfc34d57e86422666a12f4410e05bbe1c48dbdc), [`8626c1f`](https://github.com/assistant-ui/assistant-ui/commit/8626c1ffe1c6d56ec75073e795aa9fbf7493c3ed), [`4000eed`](https://github.com/assistant-ui/assistant-ui/commit/4000eed17a9bb97d854a44eb61d9d5b72634e66c), [`8217a6e`](https://github.com/assistant-ui/assistant-ui/commit/8217a6e7105b682871211e5c93b1965f25198624), [`3fcf338`](https://github.com/assistant-ui/assistant-ui/commit/3fcf3383ec002b4e43e27bd96f0b9a4148d7e6cd), [`4802d23`](https://github.com/assistant-ui/assistant-ui/commit/4802d238dd7411589a0ce40102c1c7e90fe53fc0), [`c3fd2b3`](https://github.com/assistant-ui/assistant-ui/commit/c3fd2b30443ac58019c6c22693c46e18deed18b4), [`231d148`](https://github.com/assistant-ui/assistant-ui/commit/231d14896f3a2b2bb65d7844e65eca17f9151399), [`7e03b66`](https://github.com/assistant-ui/assistant-ui/commit/7e03b669d08b4cadaf4b381a4d1e57c2fc22d139), [`fd42628`](https://github.com/assistant-ui/assistant-ui/commit/fd42628727e34723cc4f627352cc0fed70863ad7), [`1263c1f`](https://github.com/assistant-ui/assistant-ui/commit/1263c1fb8870ff1ba0a1c0e0ec3f3ea53a4c53da), [`465a7a6`](https://github.com/assistant-ui/assistant-ui/commit/465a7a68c9870e440040e70e9fe2cd062413de8e), [`531f61a`](https://github.com/assistant-ui/assistant-ui/commit/531f61a4d2f5fcee16821a6401d9d11394bf8339), [`5355528`](https://github.com/assistant-ui/assistant-ui/commit/5355528559bb575e11bbfbf6cac80203196cedaf), [`e97f7c6`](https://github.com/assistant-ui/assistant-ui/commit/e97f7c61365ef0f73686c7b596751802f1a1ddd2), [`a6d2da5`](https://github.com/assistant-ui/assistant-ui/commit/a6d2da5a0c021fbcd46ac3b56d5e4086edda1f64), [`6b797ca`](https://github.com/assistant-ui/assistant-ui/commit/6b797ca09fd63ac988dc7a2e60117ca2fe231f97), [`bea47ed`](https://github.com/assistant-ui/assistant-ui/commit/bea47edbf19aa0258506ade5d73e9096e510b858), [`dfaa94f`](https://github.com/assistant-ui/assistant-ui/commit/dfaa94fca3ecdd8b0b0ab202f08dafd03c1e2ed5), [`a4bc54a`](https://github.com/assistant-ui/assistant-ui/commit/a4bc54afa976423b6310a2d5be350df0f3b41e42), [`546dae8`](https://github.com/assistant-ui/assistant-ui/commit/546dae8c474463a0c228696e16d250bb9a3578ae), [`a06be56`](https://github.com/assistant-ui/assistant-ui/commit/a06be56bfe75f869bb44f1d92949e35516f64686), [`e3bbc32`](https://github.com/assistant-ui/assistant-ui/commit/e3bbc322286eb251c22bbc1ccf0c24136deb9e6a), [`96d4ddf`](https://github.com/assistant-ui/assistant-ui/commit/96d4ddf53398e2e952f3bc365539f2d6f6fd85e4), [`ae40ac8`](https://github.com/assistant-ui/assistant-ui/commit/ae40ac88368843034ed9ceb2b1a28451513c99e4), [`fd471e9`](https://github.com/assistant-ui/assistant-ui/commit/fd471e94babf7b6580e06bbea2b7a8cdd4882869), [`c8db434`](https://github.com/assistant-ui/assistant-ui/commit/c8db4344d5b597cec7484defc9224a65e41e38d8), [`bc55058`](https://github.com/assistant-ui/assistant-ui/commit/bc550585b16f1ae0379fb45dd01bd90ce7faf0eb), [`0221348`](https://github.com/assistant-ui/assistant-ui/commit/0221348df3770f590b34ef45e2c175e8de385e16), [`c415384`](https://github.com/assistant-ui/assistant-ui/commit/c415384e392426384c857f1ca00c69128075bf57), [`5bba723`](https://github.com/assistant-ui/assistant-ui/commit/5bba723caa79600c1c568d0deb937fca8acb0b54), [`0188899`](https://github.com/assistant-ui/assistant-ui/commit/018889996bbc9aefcfc503e12159dfe76f793b40), [`ac7ec15`](https://github.com/assistant-ui/assistant-ui/commit/ac7ec15e118a9279dd60521b839ecc38983675c5), [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d), [`027f5e2`](https://github.com/assistant-ui/assistant-ui/commit/027f5e20e927b49fac5644283bd622a9725cf346), [`563fd25`](https://github.com/assistant-ui/assistant-ui/commit/563fd2518cf64288fe0ccb71394d4ff37d5cf40a), [`ebabca4`](https://github.com/assistant-ui/assistant-ui/commit/ebabca49de57630a2040af0ed59c058da95483d7), [`4b98f3b`](https://github.com/assistant-ui/assistant-ui/commit/4b98f3b59ce55e5563e2025c54105283e5f2cc28), [`f96e22f`](https://github.com/assistant-ui/assistant-ui/commit/f96e22ffa8c85cbfc4a878db4f371c510070066d), [`fc7f72f`](https://github.com/assistant-ui/assistant-ui/commit/fc7f72f0f846848e8c88eaba2131d4ef0005feab), [`bfc8bef`](https://github.com/assistant-ui/assistant-ui/commit/bfc8bef9f1ee6cb4cb25f83488a0e4ce1a393ff3), [`2cd5cbc`](https://github.com/assistant-ui/assistant-ui/commit/2cd5cbcf78c586b7557421b00e9c996c62bd7f43), [`105af3e`](https://github.com/assistant-ui/assistant-ui/commit/105af3eaea2093df271d9c44642e1c04d5f5cf7c), [`4c3194a`](https://github.com/assistant-ui/assistant-ui/commit/4c3194aca4470753a2a37e244cb5e3fb27cbc76b), [`0064d1e`](https://github.com/assistant-ui/assistant-ui/commit/0064d1e859171e271c11cec07f4dcde7d0d023bc)]:
  - @assistant-ui/core@0.3.16
  - assistant-stream@0.3.40
  - @assistant-ui/react-generative-ui@0.0.16
  - @assistant-ui/store@0.3.11

## 0.0.56

### Patch Changes

- [#6078](https://github.com/assistant-ui/assistant-ui/pull/6078) [`179f8ca`](https://github.com/assistant-ui/assistant-ui/commit/179f8cafdf4c269a63831b2b4ea9cbb18a54228e) - feat: expose toAgUiMessages and fill a missing AG-UI message id ([@rupic-app](https://github.com/apps/rupic-app))

- [#5902](https://github.com/assistant-ui/assistant-ui/pull/5902) [`ff0aad4`](https://github.com/assistant-ui/assistant-ui/commit/ff0aad44eb3b738c47ab6105b64201e480e99920) - feat: expose AG-UI `tool_call` interrupts through the core tool-approval seam ([@samdickson22](https://github.com/samdickson22))

- [#6124](https://github.com/assistant-ui/assistant-ui/pull/6124) [`06b04a7`](https://github.com/assistant-ui/assistant-ui/commit/06b04a7976d10fac3af40ae9ca59b52385ef2ae2) - chore: update dependencies ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`fa30915`](https://github.com/assistant-ui/assistant-ui/commit/fa309156e033dc085c0d3b8fb97c27c81a3d2c6e), [`b355aef`](https://github.com/assistant-ui/assistant-ui/commit/b355aefbe2403025562f0e08494a57450bfdc049), [`f7bd2d9`](https://github.com/assistant-ui/assistant-ui/commit/f7bd2d9392e1e71750012fa87649002e8c9d1dab), [`4947ef4`](https://github.com/assistant-ui/assistant-ui/commit/4947ef4f9b0956bd4ca21c457b3cc7e79a2fc9e0), [`332f736`](https://github.com/assistant-ui/assistant-ui/commit/332f736e64bfa26f76cd60318279697ddbc0b36d), [`ef9254d`](https://github.com/assistant-ui/assistant-ui/commit/ef9254d5b2174fb4b58b4e954a8a0d60910a484c), [`9c65b51`](https://github.com/assistant-ui/assistant-ui/commit/9c65b511bc7cdc7d6699c128cac4650cae728043), [`5845ba7`](https://github.com/assistant-ui/assistant-ui/commit/5845ba7c5690af776701683fbd2d04e9ca0eaaff), [`1b30bfd`](https://github.com/assistant-ui/assistant-ui/commit/1b30bfdabadfe3613b7c98296de3d6665122136b), [`365e763`](https://github.com/assistant-ui/assistant-ui/commit/365e763928ff38d2de518efa2a7c44249afbbf83), [`d19921d`](https://github.com/assistant-ui/assistant-ui/commit/d19921d3739efb53dcbbb1ae04ffd18a94dca080), [`996aa57`](https://github.com/assistant-ui/assistant-ui/commit/996aa5723cf8d7db00cc72da08713226d90ec0e1), [`21d6e87`](https://github.com/assistant-ui/assistant-ui/commit/21d6e87dc2834af11babb93c004f7d4f3a4f9568), [`cd247e5`](https://github.com/assistant-ui/assistant-ui/commit/cd247e557b4876c49feb9b79c4f5149cc2271dad), [`1bf263b`](https://github.com/assistant-ui/assistant-ui/commit/1bf263ba208668ead7f6c0786ca0c3064e31c3ab), [`19e52c4`](https://github.com/assistant-ui/assistant-ui/commit/19e52c4012a6a8c32e514134af9ce4eee1146864), [`06b04a7`](https://github.com/assistant-ui/assistant-ui/commit/06b04a7976d10fac3af40ae9ca59b52385ef2ae2), [`a614b5e`](https://github.com/assistant-ui/assistant-ui/commit/a614b5e44df5f59d82b63b60132a41c89f82e185), [`07b51db`](https://github.com/assistant-ui/assistant-ui/commit/07b51dbbc749c94023fa25df99bb7f64dc211ff1), [`92e52bd`](https://github.com/assistant-ui/assistant-ui/commit/92e52bd2c99ee8cacd242bf723f617df64e42e2a)]:
  - @assistant-ui/core@0.3.15
  - assistant-stream@0.3.39

## 0.0.55

### Patch Changes

- [#5999](https://github.com/assistant-ui/assistant-ui/pull/5999) [`0cdf980`](https://github.com/assistant-ui/assistant-ui/commit/0cdf980cbb4bc67c26440b5c70a0a230f6380b1d) - fix(react-ag-ui): cancel active runs on runtime teardown ([@Kinfe123](https://github.com/Kinfe123))

- [#5843](https://github.com/assistant-ui/assistant-ui/pull/5843) [`d8ccd52`](https://github.com/assistant-ui/assistant-ui/commit/d8ccd52ccf7250ffc0c814f61e6e96b737585842) - feat: expose AG-UI custom events as assistant data parts ([@rupic-app](https://github.com/apps/rupic-app))

- [#5898](https://github.com/assistant-ui/assistant-ui/pull/5898) [`6ec2511`](https://github.com/assistant-ui/assistant-ui/commit/6ec2511768e2467a1838fd5d48058956f7f5b802) - fix: mark streamed AG-UI run errors as failed ([@Kinfe123](https://github.com/Kinfe123))

- [#5978](https://github.com/assistant-ui/assistant-ui/pull/5978) [`4101a7d`](https://github.com/assistant-ui/assistant-ui/commit/4101a7de128c31e6adeb9f2628a409d76ed145e1) - fix: persist snapshot assistants with append-only history adapters ([@rupic-app](https://github.com/apps/rupic-app))

- [#5313](https://github.com/assistant-ui/assistant-ui/pull/5313) [`a07a4dd`](https://github.com/assistant-ui/assistant-ui/commit/a07a4ddfb2838e509702364e5990347b3ed53277) - fix: preserve regeneration branches, visible server-id streaming, and history updates after message snapshots ([@Gujiassh](https://github.com/Gujiassh))

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`ac0c836`](https://github.com/assistant-ui/assistant-ui/commit/ac0c8364a0f25555f693e4354d07c411e65f5489), [`c3fd447`](https://github.com/assistant-ui/assistant-ui/commit/c3fd447f23cbaa36381b2f62058b420bd54cc148), [`f858321`](https://github.com/assistant-ui/assistant-ui/commit/f8583212387716e965dda0f0f6c31b8366527dbc), [`f9529bf`](https://github.com/assistant-ui/assistant-ui/commit/f9529bfdea5018505ef393fe46e93809a0012032), [`f9529bf`](https://github.com/assistant-ui/assistant-ui/commit/f9529bfdea5018505ef393fe46e93809a0012032), [`05b94bd`](https://github.com/assistant-ui/assistant-ui/commit/05b94bd5ec879fbf87165385028000eb01e47396), [`cef671d`](https://github.com/assistant-ui/assistant-ui/commit/cef671d63d173bd30fcef268b1539f1a64cf5f39), [`ef7f70d`](https://github.com/assistant-ui/assistant-ui/commit/ef7f70d4fc05195d6386f8e2d072d3deaef1e56a), [`39db2ff`](https://github.com/assistant-ui/assistant-ui/commit/39db2ff60c6392267d88bbc42d63aa32dd9be0fe), [`0e91e27`](https://github.com/assistant-ui/assistant-ui/commit/0e91e277ebe218e891d1c318a18eec230ee4f981), [`c5bc8ed`](https://github.com/assistant-ui/assistant-ui/commit/c5bc8ed0c78e8fb66a6c21c596765caeccef3aec), [`a2a753b`](https://github.com/assistant-ui/assistant-ui/commit/a2a753b71cf8e2c531a8006060eb9931a44824d8), [`2b0fec7`](https://github.com/assistant-ui/assistant-ui/commit/2b0fec76d8abff2b013aa05eb2a5d62545325da2), [`bec0753`](https://github.com/assistant-ui/assistant-ui/commit/bec075348dbdcd377c38074dd179d2751463ba35), [`4326079`](https://github.com/assistant-ui/assistant-ui/commit/4326079bfca7cdaac75497958be39e132343b26c), [`3d68b16`](https://github.com/assistant-ui/assistant-ui/commit/3d68b168e23bb0fd63853b41368d46f8199a3874), [`98795aa`](https://github.com/assistant-ui/assistant-ui/commit/98795aa266f724d512b973d791ce08fe4c21c2c5), [`9d920cc`](https://github.com/assistant-ui/assistant-ui/commit/9d920cc89c25459e602ee0c3037b5f84fd626e01), [`1b9c33d`](https://github.com/assistant-ui/assistant-ui/commit/1b9c33d114ab1589f0592fabda58ca63265265c6), [`d68918e`](https://github.com/assistant-ui/assistant-ui/commit/d68918ee5c862ca6a261a01ea0b961e7b2b66af2), [`74dca03`](https://github.com/assistant-ui/assistant-ui/commit/74dca0330e907428ec11b85fb1a33306368ddae7), [`87bf950`](https://github.com/assistant-ui/assistant-ui/commit/87bf95093f6b3f38406b5317545ce697e4979e6d), [`5a01343`](https://github.com/assistant-ui/assistant-ui/commit/5a01343f87ba3282004a08ef014dc3d51f3ce3cf), [`0f6e9e9`](https://github.com/assistant-ui/assistant-ui/commit/0f6e9e9b56c648249781cef7689f4587209948d0), [`f0d1d48`](https://github.com/assistant-ui/assistant-ui/commit/f0d1d48842b61c8f781771375e3893d189321c2d), [`b80a6be`](https://github.com/assistant-ui/assistant-ui/commit/b80a6be3db5b5558792e5e0e267db45c133d248e), [`01580e3`](https://github.com/assistant-ui/assistant-ui/commit/01580e3b8b660542743d63ed79dd02026bb649e4), [`ab7f49f`](https://github.com/assistant-ui/assistant-ui/commit/ab7f49fcb91b8a9d96408426da3259c99f619649), [`e8c53e9`](https://github.com/assistant-ui/assistant-ui/commit/e8c53e9ce2b687e0342cbb9158191300827f75e9), [`53ae80f`](https://github.com/assistant-ui/assistant-ui/commit/53ae80f67f7cd82f5af1751f1d73ade437ba7136), [`5f4dee5`](https://github.com/assistant-ui/assistant-ui/commit/5f4dee5e233c2918b61719ef1b91397bad856762), [`9ffbd99`](https://github.com/assistant-ui/assistant-ui/commit/9ffbd99ee94e2d24e006decbb40f15aa2d254343), [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e), [`2da61a3`](https://github.com/assistant-ui/assistant-ui/commit/2da61a3be3e8e3f61a4d9310b1845325c44d8ac7), [`0131fc7`](https://github.com/assistant-ui/assistant-ui/commit/0131fc741624dad2a0c2a60b4a29eb106e0511aa), [`a934d03`](https://github.com/assistant-ui/assistant-ui/commit/a934d03a14fb5e2afa6a7647b82a0018d4a66b1d), [`b6d7b2b`](https://github.com/assistant-ui/assistant-ui/commit/b6d7b2b1c553433784a5e52ac411c9c544d8d0c1), [`bc337af`](https://github.com/assistant-ui/assistant-ui/commit/bc337af975bb69c0127a7b42ae48790ab8e3440b), [`dc6eb2f`](https://github.com/assistant-ui/assistant-ui/commit/dc6eb2f9098e1fd9de112b44a5dfd46d3bcea249), [`ce57458`](https://github.com/assistant-ui/assistant-ui/commit/ce574588a32f806ebf37e9c2c4457569b1269348), [`ab7ead9`](https://github.com/assistant-ui/assistant-ui/commit/ab7ead9dae979daafd5fb423d4e636cb41b8ed26), [`067ef52`](https://github.com/assistant-ui/assistant-ui/commit/067ef528f725fb77a892049bd8d6bbc5422baaa4), [`f44163f`](https://github.com/assistant-ui/assistant-ui/commit/f44163f8030e8a12d33f1412de96ecdda4000f7c), [`e5bf0ef`](https://github.com/assistant-ui/assistant-ui/commit/e5bf0ef9739be0579bb4fb4bb175dc0cdd3143fc), [`a2ab997`](https://github.com/assistant-ui/assistant-ui/commit/a2ab997dc645923fa8ebbca5e8e050d467a69cf4), [`fc9dd90`](https://github.com/assistant-ui/assistant-ui/commit/fc9dd90e25db8635a42e8961f4e371ce09457523), [`0e2a230`](https://github.com/assistant-ui/assistant-ui/commit/0e2a23073b3b62ebd2e614858cd910c75886977c), [`d800f8b`](https://github.com/assistant-ui/assistant-ui/commit/d800f8bbee28f5fe3693f2ec2c8682f4dad2ae62), [`f5b39d4`](https://github.com/assistant-ui/assistant-ui/commit/f5b39d415b447d881bf269d08577d31a9646b0fd), [`26f40c1`](https://github.com/assistant-ui/assistant-ui/commit/26f40c1304b5b4dcd081303bd69a5ec95a37334e), [`f618ab6`](https://github.com/assistant-ui/assistant-ui/commit/f618ab692eed3662a60a15d474c1c16715edb012), [`d80e988`](https://github.com/assistant-ui/assistant-ui/commit/d80e9882c4ec0a7662df28546ddd92cc1f0b1fcd), [`7f944be`](https://github.com/assistant-ui/assistant-ui/commit/7f944be666ab4f59d35e68c721bfb93ca7551522), [`f37f595`](https://github.com/assistant-ui/assistant-ui/commit/f37f5952171240eb04c1fe3395d4c9afe4b5ccc8), [`74dca03`](https://github.com/assistant-ui/assistant-ui/commit/74dca0330e907428ec11b85fb1a33306368ddae7), [`1b9c33d`](https://github.com/assistant-ui/assistant-ui/commit/1b9c33d114ab1589f0592fabda58ca63265265c6), [`82e2bde`](https://github.com/assistant-ui/assistant-ui/commit/82e2bde62d0b3b31ec445c939c719ab72cd8ff23), [`52df42d`](https://github.com/assistant-ui/assistant-ui/commit/52df42da5d7c4e9610469f64b8e3fe8fd690d7cd), [`6c9e7dd`](https://github.com/assistant-ui/assistant-ui/commit/6c9e7ddf584394ce63c3bc5f17bafcb28face442), [`837ef1b`](https://github.com/assistant-ui/assistant-ui/commit/837ef1b21fead90a2a4176f209dbb01ed6ccae62), [`7748e15`](https://github.com/assistant-ui/assistant-ui/commit/7748e15acf9d7d16701296e9ef89e1757ec346b3), [`72705c3`](https://github.com/assistant-ui/assistant-ui/commit/72705c39b3241a5a61919baeee3996ddbfe4cf48), [`0d2e23f`](https://github.com/assistant-ui/assistant-ui/commit/0d2e23f5597c2500da03ac417bfee1defd2d808e), [`4446d45`](https://github.com/assistant-ui/assistant-ui/commit/4446d458e8fc904b66f306749d4e389cb1c46e60), [`e8997d9`](https://github.com/assistant-ui/assistant-ui/commit/e8997d922d15d0de0d20558ce0735fa3e844f27f), [`bfe47b6`](https://github.com/assistant-ui/assistant-ui/commit/bfe47b699ca1ed7e6c222ad1fc5a33b21ec8a4af), [`ceb8c16`](https://github.com/assistant-ui/assistant-ui/commit/ceb8c166fe233fa8235b3ab4cece8f636c77a164), [`7ea9de1`](https://github.com/assistant-ui/assistant-ui/commit/7ea9de1204687585297c62981183015cac0baa99), [`51886b2`](https://github.com/assistant-ui/assistant-ui/commit/51886b2ce2e023708c3a07b3241f09181e57b418), [`3053195`](https://github.com/assistant-ui/assistant-ui/commit/3053195d8b62b1338335cb5b424f15cd5dda7c83), [`44e574f`](https://github.com/assistant-ui/assistant-ui/commit/44e574f8c17dd5603933ec74821eecd08e94e371), [`14c3b5a`](https://github.com/assistant-ui/assistant-ui/commit/14c3b5a25afe2b2f37760dfe8003818b2e4f72d3)]:
  - @assistant-ui/core@0.3.14
  - @assistant-ui/store@0.3.10
  - @assistant-ui/react-generative-ui@0.0.15
  - assistant-stream@0.3.38

## 0.0.54

### Patch Changes

- [#5805](https://github.com/assistant-ui/assistant-ui/pull/5805) [`48af3c5`](https://github.com/assistant-ui/assistant-ui/commit/48af3c5c4198b9f3fe015e77580922b2e4733e7a) - feat: round-trip a part's `providerMetadata.agui` through AG-UI's content `metadata`. An image or file part, whether it sits on the message or inside an attachment, now reaches the agent with whatever the host put in that namespace, and an inbound item puts it back on the rebuilt part, so a snapshot echo resends it instead of dropping it. A file part's own `filename` still wins over a key of the same name. Text is unchanged, its AG-UI schema has no metadata field. ([@okisdev](https://github.com/okisdev))

- [#5807](https://github.com/assistant-ui/assistant-ui/pull/5807) [`84ef0df`](https://github.com/assistant-ui/assistant-ui/commit/84ef0dfca1c5b9c711dd89b85aa8fa09e5432f7b) - fix: preserve image filenames through AG-UI snapshots ([@Kinfe123](https://github.com/Kinfe123))

- [#5803](https://github.com/assistant-ui/assistant-ui/pull/5803) [`a44c953`](https://github.com/assistant-ui/assistant-ui/commit/a44c953fffb26d8310e9c1ab26b86f1c6ebf12cc) - fix: preserve queued messages when cancelling an active run ([@Kinfe123](https://github.com/Kinfe123))

- [#5755](https://github.com/assistant-ui/assistant-ui/pull/5755) [`b9d5ba3`](https://github.com/assistant-ui/assistant-ui/commit/b9d5ba358f130ef548f295ab35465ad7b61847a0) - fix: preserve encrypted-only reasoning records across the AG-UI round trip. Under zero data retention an agent sends a `ReasoningMessage` whose readable `content` is empty and whose payload is entirely in `encryptedValue`, and both the adapter and the core normalizer dropped it: the import guarded on empty text, and a reasoning part with neither text nor summary is removed by `fromThreadMessageLike`. Such a record now rides on `metadata.custom.agui.opaqueReasoning` of the neighbouring message instead of becoming an unrenderable part, and is replayed into the run input adjacent to that message. A record that sat between an assistant message and its own tool result is replayed after that result, since import folds the result into the assistant message and that boundary no longer exists at export. A runtime configured with `showThinking: false` is affected too: it previously emitted no `reasoning` records at all, and now emits `{ role: "reasoning", content: "", encryptedValue }` for each imported record that carried a value, since that option hides reasoning from the UI rather than discarding state the agent needs back. ([@okisdev](https://github.com/okisdev))

- [#5752](https://github.com/assistant-ui/assistant-ui/pull/5752) [`ee4db08`](https://github.com/assistant-ui/assistant-ui/commit/ee4db0894b636c6754dcc6fdd7edbca6d9942996) - fix: keep reasoning, and its signature, across the AG-UI round trip. `toAgUiMessages` built the run input from `extractText`, which reads text parts only, so an imported reasoning-only assistant message was discarded as a blank turn and a live assistant message silently lost its reasoning; reloading a thread and sending one more message deleted the reasoning history from what the agent received. Reasoning parts now leave as the standalone `reasoning` records they arrived as. The runtime also consumes `REASONING_ENCRYPTED_VALUE` and stores the blob at `providerMetadata.agui.encryptedValue`, so reasoning from a live run and from an imported `ReasoningMessage` are both re-emitted with their signature intact rather than replayed unsigned. ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`a90db30`](https://github.com/assistant-ui/assistant-ui/commit/a90db30dbf1c73eb2ba8cc587cf157b1a04ce541), [`cfb5fab`](https://github.com/assistant-ui/assistant-ui/commit/cfb5fab251784ce20722ec9371fd66137a9727f8), [`65e03a6`](https://github.com/assistant-ui/assistant-ui/commit/65e03a697366c62cc5295c28ae528634baaf2901), [`d3fece3`](https://github.com/assistant-ui/assistant-ui/commit/d3fece3b17487edbbeeedb903f0e8075f82b2dd7), [`63d6d34`](https://github.com/assistant-ui/assistant-ui/commit/63d6d346b5fa84910fb07b02e5b0ce0c994dc2bd), [`388a49b`](https://github.com/assistant-ui/assistant-ui/commit/388a49b42fd2c96f1072dfde51b8e1b268f51ccd), [`4b75b8f`](https://github.com/assistant-ui/assistant-ui/commit/4b75b8f96729314a369879d26d8e4cd8321eac36), [`1e98bcf`](https://github.com/assistant-ui/assistant-ui/commit/1e98bcf3f406385f3c924521b73300c12898fea6), [`82cbc15`](https://github.com/assistant-ui/assistant-ui/commit/82cbc1560b069ba1dd7e9b068585f5c647629b36), [`93ccfc2`](https://github.com/assistant-ui/assistant-ui/commit/93ccfc268b63df355da881d6009ce4900d6c8e99), [`e28a62d`](https://github.com/assistant-ui/assistant-ui/commit/e28a62d84439e93a32b64f166196cef2cb02e5db), [`48af3c5`](https://github.com/assistant-ui/assistant-ui/commit/48af3c5c4198b9f3fe015e77580922b2e4733e7a), [`22fa20f`](https://github.com/assistant-ui/assistant-ui/commit/22fa20ffd1f0d192c417b12d4512dcffeab5161b), [`00a630a`](https://github.com/assistant-ui/assistant-ui/commit/00a630aa93ce0a5e40f81fbf6ff1886275f72356), [`73fdb3a`](https://github.com/assistant-ui/assistant-ui/commit/73fdb3a415b5be71227a0bb1a84c0c6c99fcab07), [`2016d07`](https://github.com/assistant-ui/assistant-ui/commit/2016d070c10b67e09d3fe155becae6b51ee30604), [`417efee`](https://github.com/assistant-ui/assistant-ui/commit/417efee92b48f3fac057d65200f85d4df8657fa0), [`1e1d52b`](https://github.com/assistant-ui/assistant-ui/commit/1e1d52bd2f08b8712764792a9d95b608cb365b64), [`685a069`](https://github.com/assistant-ui/assistant-ui/commit/685a06939edb9478d68258cab632f389c2742a05), [`a3ef2f0`](https://github.com/assistant-ui/assistant-ui/commit/a3ef2f06abbbe595260c7f2654383a5758731134), [`1674523`](https://github.com/assistant-ui/assistant-ui/commit/167452334042fae4c5d171a5b6ad120c21fca12b), [`f59d24b`](https://github.com/assistant-ui/assistant-ui/commit/f59d24b3ee7036c94bce7bc0a38f018574f50a69), [`092585b`](https://github.com/assistant-ui/assistant-ui/commit/092585b6859eeca4d2947cbe858019f5a9d9e101)]:
  - @assistant-ui/core@0.3.13
  - @assistant-ui/react-generative-ui@0.0.14
  - @assistant-ui/store@0.3.9

## 0.0.53

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8), [`ab57969`](https://github.com/assistant-ui/assistant-ui/commit/ab5796932c97bc5bade19022e2ac8762949d2967)]:
  - assistant-stream@0.3.36
  - @assistant-ui/core@0.3.10
  - @assistant-ui/react-generative-ui@0.0.13
  - @assistant-ui/store@0.3.8

## 0.0.52

### Patch Changes

- [#5684](https://github.com/assistant-ui/assistant-ui/pull/5684) [`20bda3c`](https://github.com/assistant-ui/assistant-ui/commit/20bda3c29c879b4ae5ac385a7bed491467634a79) - fix: send `description: ""` for a tool registered without one, so `RunAgentInput` stays valid against the AG-UI schema. previously the key was dropped from the payload entirely and validating servers rejected the run. also types the `runAgent` call site against the upstream parameters. ([@samdickson22](https://github.com/samdickson22))

- [#5670](https://github.com/assistant-ui/assistant-ui/pull/5670) [`a87c192`](https://github.com/assistant-ui/assistant-ui/commit/a87c1922027dbb5698736d7541b01b06e0d41689) - fix: isolate runtime lifecycle callback failures ([@Kinfe123](https://github.com/Kinfe123))

- Updated dependencies [[`456b056`](https://github.com/assistant-ui/assistant-ui/commit/456b056b2859994bf49ed5cc4cf031f0601e2174), [`99d09c8`](https://github.com/assistant-ui/assistant-ui/commit/99d09c828c04bfca35d091e73f29c6d6643dfb01), [`a88751d`](https://github.com/assistant-ui/assistant-ui/commit/a88751d71edfd2516f266ce8889081749fba4e5a), [`79253f2`](https://github.com/assistant-ui/assistant-ui/commit/79253f2a5e0a637c8907ba30859f308ff6dcd1c4), [`4e99deb`](https://github.com/assistant-ui/assistant-ui/commit/4e99deb80dc3401480f80c7bef31acbf86a71573), [`2af514c`](https://github.com/assistant-ui/assistant-ui/commit/2af514cabbf6d7d52cb0fd20ef8d1e842294ebb3)]:
  - assistant-stream@0.3.35
  - @assistant-ui/core@0.3.8
  - @assistant-ui/store@0.3.7

## 0.0.51

### Patch Changes

- [#5622](https://github.com/assistant-ui/assistant-ui/pull/5622) [`7bd72be`](https://github.com/assistant-ui/assistant-ui/commit/7bd72be63b57ab532bb174c49617b2f520116a44) - fix: abort AG-UI HTTP requests when cancelling runs ([@rupic-app](https://github.com/apps/rupic-app))

- [#5649](https://github.com/assistant-ui/assistant-ui/pull/5649) [`baa6e2e`](https://github.com/assistant-ui/assistant-ui/commit/baa6e2e23e22089ee83ec1d9dca5262d5b91e94c) - feat: add unstable_enableMessageQueue so a send during a run is buffered instead of swallowed ([@okisdev](https://github.com/okisdev))

- [#5650](https://github.com/assistant-ui/assistant-ui/pull/5650) [`34cec64`](https://github.com/assistant-ui/assistant-ui/commit/34cec64fcfbdef0e101d731f5518e9075d989e2f) - feat: two-lane, placement-aware message queue with steer-by-default mid-run sends ([@Yonom](https://github.com/Yonom))

  `ExternalThreadQueueAdapter` is reshaped: `enqueue(message, { steer })` splits into
  `enqueue(message)` / `steer(message)`, `steer(queueItemId)` becomes
  `move(queueItemId, { lane: "steer", insertAfter: null })`, `clear(reason)` is dropped
  (queue clear policy is now host-owned), and `steerItems` / `move` / `edit` and
  `QueueItemState.parts` are required.

- Updated dependencies [[`dcacd9b`](https://github.com/assistant-ui/assistant-ui/commit/dcacd9bc45117f9beca698006fd67616d2c1ca61), [`d52928d`](https://github.com/assistant-ui/assistant-ui/commit/d52928db2c83a3ba6f25bf8c6b21934571dd4622), [`d8a59ad`](https://github.com/assistant-ui/assistant-ui/commit/d8a59ad5d75f220e76e689d4191855c244ddc20a), [`0578c16`](https://github.com/assistant-ui/assistant-ui/commit/0578c16296fa5fb6b42455195ccf5f9a681693a5), [`e70da91`](https://github.com/assistant-ui/assistant-ui/commit/e70da91866a5ac880472fbcf23039909270f7623), [`aac3a8c`](https://github.com/assistant-ui/assistant-ui/commit/aac3a8cb8824472f694226a4c53829a0a693072e), [`aa302ee`](https://github.com/assistant-ui/assistant-ui/commit/aa302eeaacd399f58b74b64eb3a1e17d9ea97e03), [`aa302ee`](https://github.com/assistant-ui/assistant-ui/commit/aa302eeaacd399f58b74b64eb3a1e17d9ea97e03), [`34cec64`](https://github.com/assistant-ui/assistant-ui/commit/34cec64fcfbdef0e101d731f5518e9075d989e2f)]:
  - @assistant-ui/store@0.3.4
  - @assistant-ui/core@0.3.6
  - assistant-stream@0.3.34
  - @assistant-ui/react-generative-ui@0.0.12

## 0.0.50

### Patch Changes

- [#5461](https://github.com/assistant-ui/assistant-ui/pull/5461) [`1fae3c6`](https://github.com/assistant-ui/assistant-ui/commit/1fae3c6439bac1875bbf0627125e534be8772934) - fix: convert file parts placed directly in message content ([@okisdev](https://github.com/okisdev))

  `buildUserContent` filtered every `file` part out of `message.content`, on the stated grounds that binary always flows through `message.attachments`. That rule was not actually implemented: `image` and `audio` content parts, equally binary, were converted from content all along, so only `file` was excluded. It also guarded nothing, because both composer paths put binary in attachments and leave content as text (the edit composer lifts non-text parts with `liftNonTextParts` and passes none through), and because content-sourced and attachment-sourced parts land in the same flat `InputContent[]` with no downstream distinction. The only way a file part reached that filter was a deliberate `append()`, where it was silently dropped.

- [#5445](https://github.com/assistant-ui/assistant-ui/pull/5445) [`2fdff87`](https://github.com/assistant-ui/assistant-ui/commit/2fdff878211979b1f24d746bf2f16d8b6254102d) - feat: honor sourceType "url" in a2a, ag-ui, and adk file converters ([@ShobhitPatra](https://github.com/ShobhitPatra))

- Updated dependencies [[`b19c2f5`](https://github.com/assistant-ui/assistant-ui/commit/b19c2f5efd37e1203502c76d92e0554b63020952), [`01140bd`](https://github.com/assistant-ui/assistant-ui/commit/01140bde14fbfa89af9bdd080bbf79b3a509b524), [`8c99934`](https://github.com/assistant-ui/assistant-ui/commit/8c99934ca7fe9a8ffea0aa972e3579ff74e18553), [`ece5a54`](https://github.com/assistant-ui/assistant-ui/commit/ece5a5422e8b45429e1681b7a845d68be2879834), [`2fdff87`](https://github.com/assistant-ui/assistant-ui/commit/2fdff878211979b1f24d746bf2f16d8b6254102d), [`90b3003`](https://github.com/assistant-ui/assistant-ui/commit/90b3003b943e083fa6cd81e30181bf5b88904361), [`4c313cf`](https://github.com/assistant-ui/assistant-ui/commit/4c313cfabe9802a7e59362c323ec926a24d089d4), [`55b2824`](https://github.com/assistant-ui/assistant-ui/commit/55b282476bf3075beff391978a72a13968b6418a), [`22b05a4`](https://github.com/assistant-ui/assistant-ui/commit/22b05a43ec921a6dd7015692a77a746656a61f5f), [`f913c21`](https://github.com/assistant-ui/assistant-ui/commit/f913c2142708d8cd1f4ac63bd801e5b6defcb74e), [`c868710`](https://github.com/assistant-ui/assistant-ui/commit/c8687104b0407f424d55dd0a369d692fe7a4c708), [`011e275`](https://github.com/assistant-ui/assistant-ui/commit/011e275c4df5cd85942b5fd545a74d9c7cf549a6), [`da32fe0`](https://github.com/assistant-ui/assistant-ui/commit/da32fe0b2f51c8a340935c5f4d2e31e747d39460), [`f913c21`](https://github.com/assistant-ui/assistant-ui/commit/f913c2142708d8cd1f4ac63bd801e5b6defcb74e), [`5bb2573`](https://github.com/assistant-ui/assistant-ui/commit/5bb25733674396d496046b7c5443366171d0e8cf), [`5ececc1`](https://github.com/assistant-ui/assistant-ui/commit/5ececc1df536e098f8ee252addd2e62be7d61a7a)]:
  - @assistant-ui/core@0.3.4
  - assistant-stream@0.3.32
  - @assistant-ui/store@0.3.3

## 0.0.49

### Patch Changes

- [#5386](https://github.com/assistant-ui/assistant-ui/pull/5386) [`d9502b2`](https://github.com/assistant-ui/assistant-ui/commit/d9502b24b86ff59f1a68b1a2d30db3491d16f2e0) - feat: send A2UI actions back to the agent as forwardedProps.a2uiAction on the next run ([@okisdev](https://github.com/okisdev))

- [#5329](https://github.com/assistant-ui/assistant-ui/pull/5329) [`f30b54c`](https://github.com/assistant-ui/assistant-ui/commit/f30b54c9856d50a18f738c4d485c02bcd039151c) - refactor: move createRuntimeExtras to the @assistant-ui/core/react entry and drop the internal re-export ([@okisdev](https://github.com/okisdev))

- [#5314](https://github.com/assistant-ui/assistant-ui/pull/5314) [`3d45df9`](https://github.com/assistant-ui/assistant-ui/commit/3d45df9626ebb8f8403e6e209329de2accdaa0a4) - feat: read the canonical nested `_meta.ui.resourceUri` MCP Apps pointer, keeping the deprecated flat `"ui/resourceUri"` key as a fallback ([@okisdev](https://github.com/okisdev))

- [#5345](https://github.com/assistant-ui/assistant-ui/pull/5345) [`ed3794c`](https://github.com/assistant-ui/assistant-ui/commit/ed3794c031d5d1eff36d0336140cf9f253e1a314) - feat: consume a2ui-surface activity snapshots and render A2UI surfaces as present tool-call parts ([@okisdev](https://github.com/okisdev))

- [#5352](https://github.com/assistant-ui/assistant-ui/pull/5352) [`4a9a765`](https://github.com/assistant-ui/assistant-ui/commit/4a9a7650503956b3397fe5a4d5e74794ba40ec07) - feat: rehydrate A2UI surfaces from restored activity history ([@rupic-app](https://github.com/apps/rupic-app))

- [#5315](https://github.com/assistant-ui/assistant-ui/pull/5315) [`676c751`](https://github.com/assistant-ui/assistant-ui/commit/676c75178c59bfd497e58b30b2fecabf66be7929) - fix: forward audio message parts and skip data parts instead of dropping or throwing ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5311](https://github.com/assistant-ui/assistant-ui/pull/5311) [`34e95a1`](https://github.com/assistant-ui/assistant-ui/commit/34e95a1c2fe39ffa1ba7521d2f983e30d2c35c1f) - fix: keep streaming across mid-run MESSAGES_SNAPSHOT imports. The active assistant is preserved and re-anchored when the snapshot omits it, and when a snapshot shape still evicts it, the placeholder is recreated under its original id on the next content-bearing emit, so neither the token stream nor the message identity is lost. ([@Gujiassh](https://github.com/Gujiassh))

- Updated dependencies [[`d2e7a4a`](https://github.com/assistant-ui/assistant-ui/commit/d2e7a4a1c71c214fd8c4363ec16e879d1122639e), [`ecd7c87`](https://github.com/assistant-ui/assistant-ui/commit/ecd7c879cace69d6371b3f673c52a80669377fc0), [`2daf2d5`](https://github.com/assistant-ui/assistant-ui/commit/2daf2d5dfcb77938f6deb63d048575540e1806a2), [`a5bdbed`](https://github.com/assistant-ui/assistant-ui/commit/a5bdbed993d8f14c919b692b40d51f5cd64467b9), [`fb993c3`](https://github.com/assistant-ui/assistant-ui/commit/fb993c34ca1623bac373137c5ab207dd79cb500c), [`3ae058c`](https://github.com/assistant-ui/assistant-ui/commit/3ae058c5d275e2444701da70a6513528439ecb3e), [`f30b54c`](https://github.com/assistant-ui/assistant-ui/commit/f30b54c9856d50a18f738c4d485c02bcd039151c), [`7f9b91f`](https://github.com/assistant-ui/assistant-ui/commit/7f9b91fc0b356286b66e7751339aa19d0d220f29), [`936c52c`](https://github.com/assistant-ui/assistant-ui/commit/936c52c4301b89242572d9890c870050f63cbe93), [`ee87dd9`](https://github.com/assistant-ui/assistant-ui/commit/ee87dd9fef1389165bbfe0019be2a6995b2cfb24), [`e41734c`](https://github.com/assistant-ui/assistant-ui/commit/e41734c102a192ab772703899d7980bb5c055d07), [`1c5266c`](https://github.com/assistant-ui/assistant-ui/commit/1c5266c1fb32bc71647fedc485372f6ffa25171f), [`cdcdbd0`](https://github.com/assistant-ui/assistant-ui/commit/cdcdbd0a9354483a72edbc01f51a850a1d6b5dc5), [`42dbc69`](https://github.com/assistant-ui/assistant-ui/commit/42dbc697642c0fa327728860f78a8ce5270bf32d), [`25f1e4f`](https://github.com/assistant-ui/assistant-ui/commit/25f1e4f9d33073216458d3c5a05e8d79845d4b3b), [`d16e62d`](https://github.com/assistant-ui/assistant-ui/commit/d16e62d25b5c1e7e2bc1504fb4a5e97c3c25b6e3), [`60d049e`](https://github.com/assistant-ui/assistant-ui/commit/60d049eeadf681f4235157c903543493c98cc258), [`8643393`](https://github.com/assistant-ui/assistant-ui/commit/8643393490ebe1aa86661f705bb9ac907bfb4eac), [`2eca438`](https://github.com/assistant-ui/assistant-ui/commit/2eca4386778618f555258855ee6612eb44d89bb2), [`23ee5db`](https://github.com/assistant-ui/assistant-ui/commit/23ee5dbb60e6ac7993b8ce4023fb63a5f7eea713), [`f4aabe9`](https://github.com/assistant-ui/assistant-ui/commit/f4aabe9ca57d14a13e60932c4cc41e8b4864a21c)]:
  - @assistant-ui/store@0.3.2
  - @assistant-ui/core@0.3.2
  - @assistant-ui/react-generative-ui@0.0.11
  - assistant-stream@0.3.31

## 0.0.48

### Patch Changes

- Updated dependencies [[`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321), [`ae5f831`](https://github.com/assistant-ui/assistant-ui/commit/ae5f83129b20edb38b7f9e7f92b6c60f3c8fe8d9), [`a196711`](https://github.com/assistant-ui/assistant-ui/commit/a1967113d52c6e5751af7ae4109c13b6a322fe23), [`f78e579`](https://github.com/assistant-ui/assistant-ui/commit/f78e5794d8d9d2f1c815485cb39a56f1072ed795), [`dcc41bb`](https://github.com/assistant-ui/assistant-ui/commit/dcc41bb50948f64744a052b22720f0f8dffa510e), [`2f5d0d4`](https://github.com/assistant-ui/assistant-ui/commit/2f5d0d441caf6a152bf4eef13566a2f9a161541c)]:
  - @assistant-ui/store@0.3.0
  - @assistant-ui/core@0.3.0
  - assistant-stream@0.3.29

## 0.0.47

### Patch Changes

- [#5225](https://github.com/assistant-ui/assistant-ui/pull/5225) [`1f8e80c`](https://github.com/assistant-ui/assistant-ui/commit/1f8e80c6f1c807be5c5bad0b9089906c1222c914) - feat: reconstruct `mcp.app` on restored tool-call parts in `fromAgUiMessages` from the `_meta["ui/resourceUri"]` MCP-UI pointer, so `getMcpAppFromToolPart` resolves the app on restored history instead of leaving `McpAppRenderer` on its fallback; effective for transports that preserve `_meta` (the standard `@ag-ui/client` HTTP transport strips it until upstream `ToolMessageSchema` gains a passthrough, agno-agi/agno#9087) ([@rupic-app](https://github.com/apps/rupic-app))

- Updated dependencies [[`f9c1b0f`](https://github.com/assistant-ui/assistant-ui/commit/f9c1b0fec5ac4cae09c1c9da77f901c0799140ad), [`235c17e`](https://github.com/assistant-ui/assistant-ui/commit/235c17e22acae8a643c583905f3bf90955651794), [`6225d6a`](https://github.com/assistant-ui/assistant-ui/commit/6225d6a6e1bc1be99983e19441e62d0bbd849ac5), [`801781c`](https://github.com/assistant-ui/assistant-ui/commit/801781c18b8097e0cd968f1421a43beaf41fdf24), [`d4bdf2c`](https://github.com/assistant-ui/assistant-ui/commit/d4bdf2c50f741912c1c165bd65441ff91bc632dc), [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a), [`cee74f1`](https://github.com/assistant-ui/assistant-ui/commit/cee74f1302299f0cf662ee7ad83ea552a1a3ac2d), [`cf839ff`](https://github.com/assistant-ui/assistant-ui/commit/cf839ff72efe8852072a1323b902e540f0a1d9d2), [`396ea1f`](https://github.com/assistant-ui/assistant-ui/commit/396ea1fda2cbee9a254daba7531a50d5ac62b961), [`e1f27d8`](https://github.com/assistant-ui/assistant-ui/commit/e1f27d8ca87443569aede02ceba0ca99e1a9e4a3), [`3e8f59e`](https://github.com/assistant-ui/assistant-ui/commit/3e8f59e1e0732f473cb190c9fcc423503ca4d32d), [`06f5266`](https://github.com/assistant-ui/assistant-ui/commit/06f5266bf8d7d347020c113c089b199b182a0099), [`d319637`](https://github.com/assistant-ui/assistant-ui/commit/d319637df1297b7aa589a77ff268467270a85386)]:
  - assistant-stream@0.3.28
  - @assistant-ui/core@0.2.23
  - @assistant-ui/store@0.2.22

## 0.0.46

### Patch Changes

- [#5025](https://github.com/assistant-ui/assistant-ui/pull/5025) [`d15791c`](https://github.com/assistant-ui/assistant-ui/commit/d15791c791536c2f72f376279440379fc6c9e19e) - refactor: share interrupt-response validation between submitInterruptResponses and steerAway ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5110](https://github.com/assistant-ui/assistant-ui/pull/5110) [`8150626`](https://github.com/assistant-ui/assistant-ui/commit/815062662b59ce9ef00dc3b3b86ba5bbaf423b59) - fix: apply mcp-apps ACTIVITY_SNAPSHOT events to tool calls from restored history ([@VihaanAgarwal](https://github.com/VihaanAgarwal))

- [#5095](https://github.com/assistant-ui/assistant-ui/pull/5095) [`1e3e195`](https://github.com/assistant-ui/assistant-ui/commit/1e3e19533856711665056ebbc19c83ad9bd4229c) - fix: preserve MCP Host fields in AG-UI tool results and restored history ([@samdickson22](https://github.com/samdickson22))

- [#5039](https://github.com/assistant-ui/assistant-ui/pull/5039) [`8faad07`](https://github.com/assistant-ui/assistant-ui/commit/8faad07801875f2877635380179a18a7fd4f3193) - refactor: share parseDataUrl and httpUrlPattern from core internal ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`8630186`](https://github.com/assistant-ui/assistant-ui/commit/8630186c86f651bd5e3db9901de14b3feff073ec), [`908ec91`](https://github.com/assistant-ui/assistant-ui/commit/908ec91a15b247b629fbcee6fd8b7af620af6632), [`0d0834d`](https://github.com/assistant-ui/assistant-ui/commit/0d0834d77967eb3f68198c48597a3bb9c6f474cb), [`3355098`](https://github.com/assistant-ui/assistant-ui/commit/33550987bbed0ffaa424218e4d415cb8a4191f72), [`79034bb`](https://github.com/assistant-ui/assistant-ui/commit/79034bbfe8da82c3739969bf7b4cc744910d203a), [`7207b19`](https://github.com/assistant-ui/assistant-ui/commit/7207b19041c4ceed31acc1b28d39836f99d4eae6), [`446a118`](https://github.com/assistant-ui/assistant-ui/commit/446a1187d38f3ca8ce12b1f0ac739400cb32d63e), [`a081656`](https://github.com/assistant-ui/assistant-ui/commit/a0816568bcb0632a67f6e09dc0c90e76cc2b50cc), [`25a5be0`](https://github.com/assistant-ui/assistant-ui/commit/25a5be0c8b7101a382ee7fc31102bdf4fb7ad114), [`b17d392`](https://github.com/assistant-ui/assistant-ui/commit/b17d3929d785cb418615d18b739fb9e3b7b53728), [`20643e2`](https://github.com/assistant-ui/assistant-ui/commit/20643e299a3d9eeb73d73dca72d4b70220f4dc0b), [`47562fd`](https://github.com/assistant-ui/assistant-ui/commit/47562fd231b35fe41c61b437ff66021f9cf0e554), [`afacb10`](https://github.com/assistant-ui/assistant-ui/commit/afacb1081447b899e6e84df969ec1ac9b6d8609f), [`af6c945`](https://github.com/assistant-ui/assistant-ui/commit/af6c9450f0242c4eee3d9e03f82f20efe8c9a89b), [`33924df`](https://github.com/assistant-ui/assistant-ui/commit/33924df40ad3463f4e589617876d2496f48936ec), [`19cfdcd`](https://github.com/assistant-ui/assistant-ui/commit/19cfdcdfdc6778a3ed3f607f694787fe1ef54612), [`044def8`](https://github.com/assistant-ui/assistant-ui/commit/044def8b0c6173dbed5a888993c55933d6a81177), [`039b75f`](https://github.com/assistant-ui/assistant-ui/commit/039b75f91f189a8cb391bb6ea75c87cddefaaebb), [`5e4dd9f`](https://github.com/assistant-ui/assistant-ui/commit/5e4dd9fd00161fd79df60821d2b9af0cd7ebcefd), [`5da0d93`](https://github.com/assistant-ui/assistant-ui/commit/5da0d93808089b9fca35667ab442dff196de46b8), [`85d4976`](https://github.com/assistant-ui/assistant-ui/commit/85d49764ca3585fc553257dafa00a47830727e36), [`5135400`](https://github.com/assistant-ui/assistant-ui/commit/5135400d054297889312b9ae03fe803443ee2fae), [`fc6b4ad`](https://github.com/assistant-ui/assistant-ui/commit/fc6b4ad0c77d195bb69148536e52759d13df2a99), [`121ee83`](https://github.com/assistant-ui/assistant-ui/commit/121ee830d7d26a7db0a8007c0394ffa86c7d56d9), [`2b2587a`](https://github.com/assistant-ui/assistant-ui/commit/2b2587ac09bfe09d552915300b8dcf5b5bb7107d), [`ca80153`](https://github.com/assistant-ui/assistant-ui/commit/ca801537e02bbab09532d0f505992778d282dddb), [`e4ce1a2`](https://github.com/assistant-ui/assistant-ui/commit/e4ce1a2a59faaa117cd8bd819a7c2a5c3bc9c6a6), [`f2f5e83`](https://github.com/assistant-ui/assistant-ui/commit/f2f5e8361fa5cee5c67ede5b5dac239416aa32ac), [`ec8ee6a`](https://github.com/assistant-ui/assistant-ui/commit/ec8ee6a84975632c2ec28f20e7d9cb8a16573495), [`9a343db`](https://github.com/assistant-ui/assistant-ui/commit/9a343db871ceab7e574bfcec9ab22af0ddaf1841), [`666aaab`](https://github.com/assistant-ui/assistant-ui/commit/666aaab6ac3a64ec0f58c3ae958186a9880d8764), [`c1b1750`](https://github.com/assistant-ui/assistant-ui/commit/c1b175040e49ecb82b43d2713536aef7a1f2300e), [`f263c9e`](https://github.com/assistant-ui/assistant-ui/commit/f263c9e827f3ed96f6773b3d8d14f573e53ee941), [`475fca3`](https://github.com/assistant-ui/assistant-ui/commit/475fca35d81a2f30909566e2b3703f5fbce76869), [`8faad07`](https://github.com/assistant-ui/assistant-ui/commit/8faad07801875f2877635380179a18a7fd4f3193), [`61518b9`](https://github.com/assistant-ui/assistant-ui/commit/61518b99c11c49f439fc9411187b1cb148777b79), [`5412099`](https://github.com/assistant-ui/assistant-ui/commit/541209975bdc380edf7b34ecc270c201abd14788), [`1eb7275`](https://github.com/assistant-ui/assistant-ui/commit/1eb72757257d1919b2c198c8700deb79ff280253), [`c47bdf4`](https://github.com/assistant-ui/assistant-ui/commit/c47bdf475381d2b79abed6201157984afa1e22c4), [`ba948d8`](https://github.com/assistant-ui/assistant-ui/commit/ba948d8192b8c4bf12cbe60ece4d0f2d11506aa6), [`de54334`](https://github.com/assistant-ui/assistant-ui/commit/de54334ab8416be1a5ec9ebcebc58258bb80cbd5), [`44aac58`](https://github.com/assistant-ui/assistant-ui/commit/44aac5834cff3a4f985b3b0aefe31c8b7951732f), [`9402648`](https://github.com/assistant-ui/assistant-ui/commit/94026488709d1fcc4ed446f39e2dcb78f9eb1daf), [`4651ea5`](https://github.com/assistant-ui/assistant-ui/commit/4651ea5b003bcd56d82e0bb3de16f918d6722906), [`2f69f68`](https://github.com/assistant-ui/assistant-ui/commit/2f69f682d2490c945acb378cdf33052e69d40790), [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328), [`2bc6798`](https://github.com/assistant-ui/assistant-ui/commit/2bc6798346378fd6c1f8b7e8423fda162d7f3a27)]:
  - assistant-stream@0.3.27
  - @assistant-ui/core@0.2.22
  - @assistant-ui/store@0.2.21

## 0.0.45

### Patch Changes

- [#4828](https://github.com/assistant-ui/assistant-ui/pull/4828) [`9e23265`](https://github.com/assistant-ui/assistant-ui/commit/9e232652fb423c621fb27bf4113520879d14d4dd) - feat: useAgUiState and useAgUiSetState hooks exposing shared agent state with optimistic updates that ride the next run ([@okisdev](https://github.com/okisdev))

- [#4760](https://github.com/assistant-ui/assistant-ui/pull/4760) [`15b9ac2`](https://github.com/assistant-ui/assistant-ui/commit/15b9ac24d7309768f70ed1e66526e4f7c1112bb6) - feat: auto-cancel pending client-side tool calls on send, edit, and reload (opt out with autoCancelPendingToolCalls: false) ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4776](https://github.com/assistant-ui/assistant-ui/pull/4776) [`a5ce81a`](https://github.com/assistant-ui/assistant-ui/commit/a5ce81a662a71aecbb4cad711695df131d9ee4a7) - fix: preserve branchable history loaded by the AG-UI runtime ([@Kinfe123](https://github.com/Kinfe123))

- [#4938](https://github.com/assistant-ui/assistant-ui/pull/4938) [`477d08e`](https://github.com/assistant-ui/assistant-ui/commit/477d08e357e7fe908c385f3d3214f5a3ac302b50) - refactor: back AG-UI thread state with a MessageRepository source of truth ([@okisdev](https://github.com/okisdev))

- [#4976](https://github.com/assistant-ui/assistant-ui/pull/4976) [`f1dcd8b`](https://github.com/assistant-ui/assistant-ui/commit/f1dcd8bf4e8ad77243f70dc6bb2706971f743135) - chore: reformat with oxfmt 0.59 ([@okisdev](https://github.com/okisdev))

- [#4898](https://github.com/assistant-ui/assistant-ui/pull/4898) [`a84cf6d`](https://github.com/assistant-ui/assistant-ui/commit/a84cf6ddc37ba7a7ea7244eb73e5d40a00ea5e24) - feat: plumb an optional serverId through MCP Apps metadata and host calls for multi-MCP routing ([@okisdev](https://github.com/okisdev))

- [#4674](https://github.com/assistant-ui/assistant-ui/pull/4674) [`16d5ec4`](https://github.com/assistant-ui/assistant-ui/commit/16d5ec4f1485fae0ae610c3064ec3cd2c99d97a0) - feat: steer-away cancels pending client-side tool calls ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4895](https://github.com/assistant-ui/assistant-ui/pull/4895) [`139f7c5`](https://github.com/assistant-ui/assistant-ui/commit/139f7c5b67caf01e38a07a08b34883d1cd19eb79) - feat: surface the mcp-apps ACTIVITY_SNAPSHOT CallToolResult on the tool part result while preserving the model-facing text for subsequent runs ([@okisdev](https://github.com/okisdev))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`43b8ce8`](https://github.com/assistant-ui/assistant-ui/commit/43b8ce862520e1f53d837407c5fcd7106c9ffd7c), [`1e926b6`](https://github.com/assistant-ui/assistant-ui/commit/1e926b68a8f61d5d099a53c89ad25b168872b853), [`d6c7571`](https://github.com/assistant-ui/assistant-ui/commit/d6c757149df4cc66aa3261a3bd3beb041cac6c49), [`4d7a447`](https://github.com/assistant-ui/assistant-ui/commit/4d7a4479b2dd673e3f5a356c4dd763f3aa72053d), [`ca751f4`](https://github.com/assistant-ui/assistant-ui/commit/ca751f41905a82e9b1622d100af62b8b31314a5c), [`2aca5e0`](https://github.com/assistant-ui/assistant-ui/commit/2aca5e09337b5b867562e6280b8cc6d49763e845), [`908af6d`](https://github.com/assistant-ui/assistant-ui/commit/908af6d6104b355c3097fcf77367bed1bf5541b8), [`1b46551`](https://github.com/assistant-ui/assistant-ui/commit/1b465515f38be1d7d4e844ab5d95c90537745d15), [`7865f67`](https://github.com/assistant-ui/assistant-ui/commit/7865f6730d0a98e43bc27d5a0482bc43f2678de5), [`438ecd3`](https://github.com/assistant-ui/assistant-ui/commit/438ecd350d5f14e5c5d329d6f4c0689b491c0845), [`5a34e8c`](https://github.com/assistant-ui/assistant-ui/commit/5a34e8c2721b02e7a115d085bc09a447e0d3caa9), [`5dbbac4`](https://github.com/assistant-ui/assistant-ui/commit/5dbbac4f49b6269c1017f11c9bf6da2909fa6c96), [`d3bd0ed`](https://github.com/assistant-ui/assistant-ui/commit/d3bd0ede457f50043ff59f8987f59b16c675ef01), [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d), [`8282269`](https://github.com/assistant-ui/assistant-ui/commit/8282269f0864bc43c999cd209fbbee035ee53641), [`03ffe44`](https://github.com/assistant-ui/assistant-ui/commit/03ffe44808f4898a2862e608db7258682cf12383), [`38bf104`](https://github.com/assistant-ui/assistant-ui/commit/38bf1045406da7eff1b9c5847e4e7db96d327c2c), [`19b2a00`](https://github.com/assistant-ui/assistant-ui/commit/19b2a00add7f1900bc3fed579759400fc241747c), [`77c7b26`](https://github.com/assistant-ui/assistant-ui/commit/77c7b269795c7aad03ce83e7e574425c3e0f26c8), [`026a7ae`](https://github.com/assistant-ui/assistant-ui/commit/026a7aeabc8134d3ecb26127225ebf0070267261), [`160b0af`](https://github.com/assistant-ui/assistant-ui/commit/160b0afa773b13a5e0f462cf05b7661baa1627f5), [`c814c9c`](https://github.com/assistant-ui/assistant-ui/commit/c814c9cf562a66ab3864ca0472d667902ebc131b), [`6be3b67`](https://github.com/assistant-ui/assistant-ui/commit/6be3b6781b3ddd178208bc9de15326ab35d496d4), [`c590a21`](https://github.com/assistant-ui/assistant-ui/commit/c590a21a63405f5a52a6d372e003afca06cf4a1e), [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98), [`a84cf6d`](https://github.com/assistant-ui/assistant-ui/commit/a84cf6ddc37ba7a7ea7244eb73e5d40a00ea5e24), [`9f99c46`](https://github.com/assistant-ui/assistant-ui/commit/9f99c46ca1ca724081466f97c7e17eda316e8fb3), [`c2d2271`](https://github.com/assistant-ui/assistant-ui/commit/c2d2271b9709c235da18036a0edd5283ce279916), [`e3aba86`](https://github.com/assistant-ui/assistant-ui/commit/e3aba86b7a788261d25921e4a58cebbe7a59fb44), [`25f9eb2`](https://github.com/assistant-ui/assistant-ui/commit/25f9eb2caacade2e5522f92e3221ee8173da0608), [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d), [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a), [`ef81c86`](https://github.com/assistant-ui/assistant-ui/commit/ef81c869a3292175a32f0d924e911564a07d439b), [`5ade3a5`](https://github.com/assistant-ui/assistant-ui/commit/5ade3a500498b59a4449f46d443ced8a1e3136be), [`1f284ac`](https://github.com/assistant-ui/assistant-ui/commit/1f284ac2f4e20b0daebfdb6829a44ba0a56033b3), [`65ba32a`](https://github.com/assistant-ui/assistant-ui/commit/65ba32a956661804203450cfb9a2b0285450da9d), [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac)]:
  - assistant-stream@0.3.26
  - @assistant-ui/core@0.2.21
  - @assistant-ui/store@0.2.20

## 0.0.44

### Patch Changes

- [#4615](https://github.com/assistant-ui/assistant-ui/pull/4615) [`c4fcb07`](https://github.com/assistant-ui/assistant-ui/commit/c4fcb073016aa1177307c089c57e96e502ba8a0a) - feat(react-ag-ui): restore interrupt status in fromAgUiMessages from persisted metadata ([@ShobhitPatra](https://github.com/ShobhitPatra))

- Updated dependencies [[`523e0b5`](https://github.com/assistant-ui/assistant-ui/commit/523e0b563a71a656f050473c42c414b26c2d5ab4), [`f833bc1`](https://github.com/assistant-ui/assistant-ui/commit/f833bc118b49641f3f6e0ab22bcfc63bf0a04408)]:
  - @assistant-ui/core@0.2.20
  - assistant-stream@0.3.25

## 0.0.43

### Patch Changes

- [#4538](https://github.com/assistant-ui/assistant-ui/pull/4538) [`13df77b`](https://github.com/assistant-ui/assistant-ui/commit/13df77b146e7b17fa95e2094d09b78e9bd88257b) - feat(react-ag-ui): restore requires-action status for pending tool calls in fromAgUiMessages so reloaded human-in-the-loop calls are actionable ([@okisdev](https://github.com/okisdev))

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#4533](https://github.com/assistant-ui/assistant-ui/pull/4533) [`fa4c23d`](https://github.com/assistant-ui/assistant-ui/commit/fa4c23d961a6758f8f39feffc5afe1c823132ca5) - fix: order tool-call parts by parentMessageId ([@dkachur1](https://github.com/dkachur1))

  The run aggregator appended tool-call parts in wire-arrival order. Because the messages and tool-call channels are not ordered relative to each other on the wire, a tool whose `TOOL_CALL_START` arrived after a later message's text was rendered below that text instead of under the message that spawned it. Tool-call parts are now placed adjacent to their `parentMessageId` text part (falling back to append when the parent is unknown), matching the message association the canonical `@ag-ui/client` already performs.

- [#4485](https://github.com/assistant-ui/assistant-ui/pull/4485) [`3a405b4`](https://github.com/assistant-ui/assistant-ui/commit/3a405b47e2dc965a5571ac7a33901cc7b826fff0) - feat(react-ag-ui): expose pending interrupts through the shared createRuntimeExtras + hooks.ts surface (`useAgUiInterrupts`, `useAgUiSubmitInterruptResponses`); the equivalent `unstable_getPendingInterrupts` / `unstable_submitInterruptResponses` runtime methods are now deprecated but keep working ([@okisdev](https://github.com/okisdev))

- [#4493](https://github.com/assistant-ui/assistant-ui/pull/4493) [`2303d0f`](https://github.com/assistant-ui/assistant-ui/commit/2303d0f4cbad1f2c483ae78967c6bb84352888ea) - feat(react-ag-ui): add `useAgUiSteerAway` to send a new message while an AG-UI interrupt is pending; it accepts a string or partial message (the parent defaults to the head), cancels every open interrupt as `{status:"cancelled"}` on the wire (honoring the AG-UI interrupts spec), and resumes the run instead of throwing. pass `responses` to resolve specific interrupts while cancelling the rest ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`ddc40b7`](https://github.com/assistant-ui/assistant-ui/commit/ddc40b7791563057749ecf1121e15d19574479ff), [`ea52de0`](https://github.com/assistant-ui/assistant-ui/commit/ea52de06368853b7af7ac6755b157ec5305a8494), [`29c6fdb`](https://github.com/assistant-ui/assistant-ui/commit/29c6fdbc8ede04fb2647b0a47184003ee3c2f090), [`d0987a3`](https://github.com/assistant-ui/assistant-ui/commit/d0987a32540880e5058ee529fd52a3efb4298706), [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff), [`0c51b90`](https://github.com/assistant-ui/assistant-ui/commit/0c51b905d22418b93532636b1028c080ecc819e0), [`3a8f685`](https://github.com/assistant-ui/assistant-ui/commit/3a8f685e23a3e7ad76ac41e3ce6fff05714e04d3), [`ec6adf4`](https://github.com/assistant-ui/assistant-ui/commit/ec6adf4adc91fe12c7de47fc93adcc347ece8245), [`4acd4c0`](https://github.com/assistant-ui/assistant-ui/commit/4acd4c0f608da1c62bf23a666bc0fec870a27dca)]:
  - @assistant-ui/core@0.2.19
  - assistant-stream@0.3.24
  - @assistant-ui/store@0.2.19

## 0.0.42

### Patch Changes

- [#4420](https://github.com/assistant-ui/assistant-ui/pull/4420) [`fe24ad6`](https://github.com/assistant-ui/assistant-ui/commit/fe24ad645e292cc77d9bdda6b0c18ccd8be23096) - feat(react-ag-ui): apply external state from `ThreadHistoryAdapter.load()` ([@dkachur1](https://github.com/dkachur1))

  `onSwitchToThread` already applies returned `state` via `loadExternalState`, but the history `load()` path did not, so state restored on a fresh page load was dropped. `ThreadHistoryAdapter.load()` may now return an optional `state`, and `AgUiThreadRuntimeCore` applies it — making both load paths symmetric.

- Updated dependencies [[`68dfbaa`](https://github.com/assistant-ui/assistant-ui/commit/68dfbaa348fba7ccec251c63d0c5cc8765e42a64), [`fe24ad6`](https://github.com/assistant-ui/assistant-ui/commit/fe24ad645e292cc77d9bdda6b0c18ccd8be23096)]:
  - @assistant-ui/core@0.2.18

## 0.0.41

### Patch Changes

- [#4414](https://github.com/assistant-ui/assistant-ui/pull/4414) [`344f737`](https://github.com/assistant-ui/assistant-ui/commit/344f7370511f7238db17e1982f2a43a10829604c) - chore: import `generateId` and `fromThreadMessageLike` from the public `@assistant-ui/core` entry instead of `/internal` ([@okisdev](https://github.com/okisdev))

  no behavior change; these utilities are now part of the public API.

- Updated dependencies [[`344f737`](https://github.com/assistant-ui/assistant-ui/commit/344f7370511f7238db17e1982f2a43a10829604c), [`a2e21ee`](https://github.com/assistant-ui/assistant-ui/commit/a2e21ee797761907db9b7e4559da2a41afd00fc9)]:
  - @assistant-ui/core@0.2.17

## 0.0.40

### Patch Changes

- [#4390](https://github.com/assistant-ui/assistant-ui/pull/4390) [`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`434bba5`](https://github.com/assistant-ui/assistant-ui/commit/434bba5f7c59ab7cf6f1c78a8898fd4d3addb12d), [`4cc7eaa`](https://github.com/assistant-ui/assistant-ui/commit/4cc7eaac61d68ae970b998465bb7e5c722cc9dda)]:
  - assistant-stream@0.3.23
  - @assistant-ui/core@0.2.16

## 0.0.39

### Patch Changes

- [#4381](https://github.com/assistant-ui/assistant-ui/pull/4381) [`f9db6ca`](https://github.com/assistant-ui/assistant-ui/commit/f9db6cac4dd69131c4b6668da170e742302d48cd) - feat: accept any AbstractAgent in useAgUiRuntime instead of requiring HttpAgent ([@dkachur1](https://github.com/dkachur1))

- [#4380](https://github.com/assistant-ui/assistant-ui/pull/4380) [`6f2f687`](https://github.com/assistant-ui/assistant-ui/commit/6f2f68761088b857334e005b01d835ffc10d1f05) - feat: forward the full ExternalStoreThreadListAdapter (threads, archivedThreads, onRename, onArchive, ...) through adapters.threadList so server-persisted threads can be registered and switched to; clear messages before onSwitchToThread so the previous thread's messages no longer merge in as a phantom sibling branch; onSwitchToThread can return unstable_resume to reattach to an in-flight run after switching (resumes in the background and requires a ThreadHistoryAdapter with resume(), otherwise it reports through onError instead of re-running the agent) ([@dkachur1](https://github.com/dkachur1))

- [#4362](https://github.com/assistant-ui/assistant-ui/pull/4362) [`64a6566`](https://github.com/assistant-ui/assistant-ui/commit/64a6566eea3b97735194c04b61724bd1a6b7f2dc) - fix: attach a TOOL_CALL_RESULT for a prior run's tool call to its owning message instead of synthesizing a duplicate empty-args part ([@dkachur1](https://github.com/dkachur1))

- [#4382](https://github.com/assistant-ui/assistant-ui/pull/4382) [`fa89168`](https://github.com/assistant-ui/assistant-ui/commit/fa89168083cb87e9044d8683625723bc6e629b9e) - fix: keep failed and aborted runs visible. the synthetic RUN_FINISHED from onRunFinalized used to overwrite RUN_ERROR with a successful status, so failed runs rendered as complete and MessagePrimitive.Error never showed. aborts (which @ag-ui/client routes through onRunFailed) now map to RUN_CANCELLED instead of RUN_ERROR, so the run lands as incomplete/cancelled. ([@dkachur1](https://github.com/dkachur1))

- Updated dependencies [[`c207bcd`](https://github.com/assistant-ui/assistant-ui/commit/c207bcda24468c1ae6e5adb61054a3682d3ff1d8), [`ae59baf`](https://github.com/assistant-ui/assistant-ui/commit/ae59baf3bb9b1779f403d378aca19bb3d83781ff), [`4583ca7`](https://github.com/assistant-ui/assistant-ui/commit/4583ca7477c834ef0906e7268005b469c7300cbe), [`94cc028`](https://github.com/assistant-ui/assistant-ui/commit/94cc02875b4e813e1af7020709511bb5f61e6067)]:
  - @assistant-ui/core@0.2.15
  - assistant-stream@0.3.22

## 0.0.38

### Patch Changes

- [#4321](https://github.com/assistant-ui/assistant-ui/pull/4321) [`f5e183b`](https://github.com/assistant-ui/assistant-ui/commit/f5e183bde86b96d5c0a885f59ed9d449c56e40e7) - feat: restore multimodal user input (`image`, `audio`, `video`, `document`, and legacy `binary` parts) as attachments in `fromAgUiMessages`, so persisted conversations reload attachments instead of dropping them and re-send them on the next run ([@dkachur1](https://github.com/dkachur1))

- Updated dependencies [[`ab8e5bc`](https://github.com/assistant-ui/assistant-ui/commit/ab8e5bc8650b1e39c8f01ab6c0efb80aa8baf723), [`59d252f`](https://github.com/assistant-ui/assistant-ui/commit/59d252fa09c1511acd7e31c9d8178514c5a5cb77), [`feecac3`](https://github.com/assistant-ui/assistant-ui/commit/feecac38c6ba0f8f30ec356376d1d6b19188e08f), [`5a4f20e`](https://github.com/assistant-ui/assistant-ui/commit/5a4f20e75dcd93aeb70a4a5582a0a5a1f870b4f2), [`f10b8ae`](https://github.com/assistant-ui/assistant-ui/commit/f10b8ae6659ed8df8b0c25b5bb2bb8cfa7d7a718), [`1fb5862`](https://github.com/assistant-ui/assistant-ui/commit/1fb586241534064fa48e3498f422bdaa7f382139)]:
  - @assistant-ui/core@0.2.14

## 0.0.37

### Patch Changes

- [#4317](https://github.com/assistant-ui/assistant-ui/pull/4317) [`89e603e`](https://github.com/assistant-ui/assistant-ui/commit/89e603e4ec93bb22085e7b9c0127615d97341e3e) - fix: mark the streaming assistant placeholder with `metadata.isOptimistic` so the message repository evicts it after the client→server id swap, instead of leaving a phantom empty sibling branch on every run ([@dkachur1](https://github.com/dkachur1))

- Updated dependencies [[`60ef0e9`](https://github.com/assistant-ui/assistant-ui/commit/60ef0e9ed26ceab722468332ff93c4751cc631fb), [`1b6a0d6`](https://github.com/assistant-ui/assistant-ui/commit/1b6a0d6ae40b343b233c8c12ab119b13c43cb69b), [`1b6a0d6`](https://github.com/assistant-ui/assistant-ui/commit/1b6a0d6ae40b343b233c8c12ab119b13c43cb69b)]:
  - @assistant-ui/core@0.2.13

## 0.0.36

### Patch Changes

- [#4278](https://github.com/assistant-ui/assistant-ui/pull/4278) [`a4d9836`](https://github.com/assistant-ui/assistant-ui/commit/a4d9836d0ef6839b5ebe3255cd91a762ce8492d2) - feat: consume ACTIVITY_SNAPSHOT events to support MCP Apps on the AG-UI runtime ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4264](https://github.com/assistant-ui/assistant-ui/pull/4264) [`11f2321`](https://github.com/assistant-ui/assistant-ui/commit/11f23214b00541fa0ff15434f19c4130b0e94df1) - feat: export `fromAgUiMessages` from the package root ([@serhiizghama](https://github.com/serhiizghama))

  Converting persisted AG-UI messages to assistant-ui messages (e.g. when
  restoring a conversation from a `GET /agents/state` endpoint on page load)
  previously required reaching into package internals. `fromAgUiMessages` is now
  a public export, typed to return `ThreadMessageLike[]` so its output plugs
  directly into `ExportedMessageRepository.fromArray` inside a history adapter.

- [#4233](https://github.com/assistant-ui/assistant-ui/pull/4233) [`465f264`](https://github.com/assistant-ui/assistant-ui/commit/465f264322acedb61e5a5ea386383eb68accd097) - fix: import AG-UI `reasoning` messages from `MESSAGES_SNAPSHOT` ([@dkachur1](https://github.com/dkachur1))

  `fromAgUiMessages` only branched on `tool`/`assistant`/`user`/`system`, so
  `reasoning` messages in a `MESSAGES_SNAPSHOT` were silently dropped on cold
  reload even though the live `REASONING_*` (and deprecated `THINKING_*`) path
  already surfaces them. They are now converted faithfully to a `reasoning`
  assistant part. `activity` messages carry a structured payload with no
  assistant-ui message-part equivalent and remain intentionally unmapped.

- [#4232](https://github.com/assistant-ui/assistant-ui/pull/4232) [`a16baa8`](https://github.com/assistant-ui/assistant-ui/commit/a16baa8020930b149159d6c7f24ed3f5426195a5) - feat: emit AG-UI multimodal input parts (image/audio/video/document with typed data/url sources) for file attachments instead of the legacy `binary` input content ([@dkachur1](https://github.com/dkachur1))

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`2a84174`](https://github.com/assistant-ui/assistant-ui/commit/2a8417422996920c4a58be80eddc1c1740158518), [`a0a0769`](https://github.com/assistant-ui/assistant-ui/commit/a0a076915dafdb7152c9fde75b40cfddebcb2676), [`19c5b5f`](https://github.com/assistant-ui/assistant-ui/commit/19c5b5f3b1616a82ddfa928325c5e02c5786e867), [`dbdfb15`](https://github.com/assistant-ui/assistant-ui/commit/dbdfb15e8b609d3886c71fedb25a9d8345e5fc3c), [`ca191dc`](https://github.com/assistant-ui/assistant-ui/commit/ca191dc63f4a63c7d3f98566e9febd7d7f857aec), [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc), [`44ff4bf`](https://github.com/assistant-ui/assistant-ui/commit/44ff4bf5765ec2675454362a00214cd9de5cfb60), [`26a365b`](https://github.com/assistant-ui/assistant-ui/commit/26a365bb2b5bf840e21cd0caf1870627fb57c045)]:
  - @assistant-ui/core@0.2.11
  - assistant-stream@0.3.21

## 0.0.35

### Patch Changes

- [#4241](https://github.com/assistant-ui/assistant-ui/pull/4241) [`b94f545`](https://github.com/assistant-ui/assistant-ui/commit/b94f545e688ae97ead230c75b82bc1b977487ffd) - fix: preserve frontend tool results and auto-continue when they resolve before RUN_FINISHED ([@Yonom](https://github.com/Yonom))

- [#4224](https://github.com/assistant-ui/assistant-ui/pull/4224) [`f086497`](https://github.com/assistant-ui/assistant-ui/commit/f08649741273e9eb5a09d144feb3fccd8ec2aa71) - feat(react-ag-ui): honor `CreateResumeRunConfig.stream` in `AgUiThreadRuntimeCore` ([@dkachur1](https://github.com/dkachur1))

  `resume()` previously logged `resume stream is not supported` and fell back to a fresh `agent.runAgent(...)`, re-running the agent on every resume. It now passes the resume generator into `startRun`, which replays each `ChatModelRunResult` into the existing assistant message (no new `runId`, no replayed `agent.runAgent`). On history `load()` with `unstable_resume`, the adapter now feeds `history.resume()` when present (falling back to a fresh run otherwise), and `ResumeRunConfig.stream` is typed as the real `(options: ChatModelRunOptions) => AsyncGenerator<ChatModelRunResult, void, unknown>` instead of `unknown`. This lets apps that persist their own AG-UI event stream re-attach and continue consuming on reload.

- [#4198](https://github.com/assistant-ui/assistant-ui/pull/4198) [`78ff336`](https://github.com/assistant-ui/assistant-ui/commit/78ff336028ce125608a4b716a93a2519ad6d9eab) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4210](https://github.com/assistant-ui/assistant-ui/pull/4210) [`8dc2e0d`](https://github.com/assistant-ui/assistant-ui/commit/8dc2e0d295118f2b37bd14c854aeb4f092e59c60) - feat(react-ag-ui): apply AG-UI STATE_DELTA events ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`cba2b42`](https://github.com/assistant-ui/assistant-ui/commit/cba2b42c26083e730ae07194186ab4473f9f4cf3), [`4145caa`](https://github.com/assistant-ui/assistant-ui/commit/4145caaa23452f38c71366b55c03f8ec4da3fd54), [`58f80e0`](https://github.com/assistant-ui/assistant-ui/commit/58f80e09b51a9d025403f8692c3f41adc6d403e0), [`5fe118d`](https://github.com/assistant-ui/assistant-ui/commit/5fe118d6e61fd661859ee0d6b5ef10a370992a84), [`dcd5897`](https://github.com/assistant-ui/assistant-ui/commit/dcd5897f6dd6ca6bfe6978c3c03371e070965eab), [`0558db2`](https://github.com/assistant-ui/assistant-ui/commit/0558db28952fcd1c05a2ea3f15020cf50ca52489), [`69540af`](https://github.com/assistant-ui/assistant-ui/commit/69540af906f4301af0fd453b0ab425fd62703a46), [`d9b3119`](https://github.com/assistant-ui/assistant-ui/commit/d9b311977759818fcdcea6037c938e7070276f47), [`ae54c55`](https://github.com/assistant-ui/assistant-ui/commit/ae54c55c8c8b0f9e9ef455ced1498f37d998c6cb), [`7640b31`](https://github.com/assistant-ui/assistant-ui/commit/7640b319f704414bd5eb197f34e11ae0b2324a1d)]:
  - assistant-stream@0.3.20
  - @assistant-ui/core@0.2.10

## 0.0.34

### Patch Changes

- [#4136](https://github.com/assistant-ui/assistant-ui/pull/4136) [`4429aa3`](https://github.com/assistant-ui/assistant-ui/commit/4429aa32f6bd4fd50a7a8ddbad1e19f6ccad192b) - centralize thread-level shared options forwarding across runtime wrapper hooks. follow-up to [#4135](https://github.com/assistant-ui/assistant-ui/issues/4135). ([@okisdev](https://github.com/okisdev))

  new public exports from `@assistant-ui/core` (re-exported from `@assistant-ui/react`):
  - `ExternalStoreSharedOptions`, a typed `Pick` over `ExternalStoreAdapter` covering the four thread-level optional fields every wrapper forwards: `isDisabled`, `isSendDisabled`, `unstable_capabilities`, `suggestions`.
  - `pickExternalStoreSharedOptions(options)`, plucks those four fields from a wider options object. the body uses `satisfies Required<...>` so adding a key to the type without copying it in the function is a compile error rather than a silent missing-field bug.
  - `useExternalStoreSharedOptions(options)` (from `@assistant-ui/core/react`), a memoized variant for wrappers that wrap their store in `useMemo`. lets the wrapper list a single stable `shared` reference as a dep instead of enumerating the four fields. same `satisfies` guard internally so the destructure stays in sync with the type.

  internal: every runtime wrapper hook (`useChatRuntime`, `useAISDKRuntime`, `useLangGraphRuntime`, `useA2ARuntime`, `useAgUiRuntime`, `useAdkRuntime`, `useStreamRuntime`, `useOpenCodeRuntime`) now uses these helpers instead of inlining the conditional spreads added in [#4135](https://github.com/assistant-ui/assistant-ui/issues/4135). each wrapper sheds 20 to 40 lines of duplicated declarations and conditional spreads; future additions to the shared option set propagate through a single edit in `pickExternalStoreSharedOptions` instead of touching every wrapper. no user-facing behavior change.

- [#4175](https://github.com/assistant-ui/assistant-ui/pull/4175) [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4135](https://github.com/assistant-ui/assistant-ui/pull/4135) [`e7c2396`](https://github.com/assistant-ui/assistant-ui/commit/e7c2396a6a212404657e9b537add0b5534fe807c) - align the runtime wrapper hooks so every distribution forwards the same set of optional adapter-level fields to `useExternalStoreRuntime`. closes [#4134](https://github.com/assistant-ui/assistant-ui/issues/4134). ([@okisdev](https://github.com/okisdev))

  `useChatRuntime` and `useAISDKRuntime` (which already accepted `suggestions`) gain three new options:
  - `isDisabled`, disables the composer input entirely.
  - `isSendDisabled`, keeps the input usable but makes `send()` a no-op (paired with `composer.canSend`).
  - `unstable_capabilities`, per-thread capability overrides (currently `{ copy?: boolean }`).

  `useLangGraphRuntime`, `useA2ARuntime`, `useAgUiRuntime`, `useAdkRuntime`, `useStreamRuntime`, `useOpenCodeRuntime` gain all four (the three above plus `suggestions`).

  adapter-level additions, where missing:
  - `useChatRuntime` / `useAISDKRuntime` already accepted `dictation` and `voice` through the `ExternalStoreAdapter` adapter shape; this just confirms the typing.
  - `useLangGraphRuntime`, `useA2ARuntime`, `useAgUiRuntime`, `useAdkRuntime`, `useStreamRuntime`, `useOpenCodeRuntime` now accept `dictation` and `voice` in their `adapters` object and forward them through.
  - `useOpenCodeRuntime` gains an `adapters` option for the first time (attachments / speech / dictation / voice / feedback).

  every new field is optional and defaults to the prior behavior, so existing call sites need no changes.

- [#4133](https://github.com/assistant-ui/assistant-ui/pull/4133) [`c4d3eea`](https://github.com/assistant-ui/assistant-ui/commit/c4d3eeac6907a2fc15718f3c710d73d24eaeb652) - forward per-tool `providerOptions` from `useAssistantTool` through `toToolsJSONSchema` and `frontendTools` into the AI SDK request body, and emit tool entries in alphabetical order so identical tool sets produce byte-identical request bodies for stable prompt caching. `react-ag-ui` inherits the sort via `toAgUiTools`, so identical tool sets reach the AG-UI runtime in a stable order regardless of mount order. ([@okisdev](https://github.com/okisdev))

  this lets you opt into provider-specific tool features (e.g. Anthropic's `defer_loading`, Anthropic Tool Search Tool) without any provider-aware code in assistant-ui:

  ```ts
  useAssistantTool({
    toolName: "get_weather",
    parameters: schema,
    providerOptions: { anthropic: { deferLoading: true } },
    execute: async ({ city }) => fetchWeather(city),
  });
  ```

  the value is passed through verbatim; the AI SDK provider (`@ai-sdk/anthropic`, `@ai-sdk/openai`, ...) interprets it.

- [#4128](https://github.com/assistant-ui/assistant-ui/pull/4128) [`331f2f7`](https://github.com/assistant-ui/assistant-ui/commit/331f2f7f432285fd0cdc14e0862b550e5d15769e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92), [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3), [`4429aa3`](https://github.com/assistant-ui/assistant-ui/commit/4429aa32f6bd4fd50a7a8ddbad1e19f6ccad192b), [`e76611f`](https://github.com/assistant-ui/assistant-ui/commit/e76611fcb80a39d7b6071d82bcfaf1bb7345110b), [`76f7d16`](https://github.com/assistant-ui/assistant-ui/commit/76f7d161c2d802b72e07a12f67595f94c9ad7e4d), [`eef724e`](https://github.com/assistant-ui/assistant-ui/commit/eef724efe4a9075337577c626d7ea7aead45cfbe), [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba), [`fcb6baf`](https://github.com/assistant-ui/assistant-ui/commit/fcb6baf161a9ee7dda65191e0b42de12b368724d), [`c4d3eea`](https://github.com/assistant-ui/assistant-ui/commit/c4d3eeac6907a2fc15718f3c710d73d24eaeb652)]:
  - assistant-stream@0.3.18
  - @assistant-ui/core@0.2.8

## 0.0.33

### Patch Changes

- [#4125](https://github.com/assistant-ui/assistant-ui/pull/4125) [`e639a11`](https://github.com/assistant-ui/assistant-ui/commit/e639a11838642aa111644077ba51acf6277051f2) - chore: drop tracker-behaviour explainer comments left behind in satellite runtimes ([@Yonom](https://github.com/Yonom))

## 0.0.32

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`13a12c4`](https://github.com/assistant-ui/assistant-ui/commit/13a12c46c94f7e5e62af02692cf3479fff48bd02), [`0a0c306`](https://github.com/assistant-ui/assistant-ui/commit/0a0c306286598ea885b046a1dfb85016f720051c), [`6a0ecb2`](https://github.com/assistant-ui/assistant-ui/commit/6a0ecb2e49f24c5f066052018db5a9f1411dcc59), [`e4634a5`](https://github.com/assistant-ui/assistant-ui/commit/e4634a59b7a926d158e929d559326f243efe438b), [`325de4c`](https://github.com/assistant-ui/assistant-ui/commit/325de4c73b348d4c20dafa4a2ac6d436c69dbf28), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154), [`f2ec01c`](https://github.com/assistant-ui/assistant-ui/commit/f2ec01ce0f01317a8444b779d88f9b6a26d691c5)]:
  - assistant-stream@0.3.16
  - @assistant-ui/core@0.2.5

## 0.0.31

### Patch Changes

- [#4066](https://github.com/assistant-ui/assistant-ui/pull/4066) [`3bc6dc0`](https://github.com/assistant-ui/assistant-ui/commit/3bc6dc0c407dfc19d7654c75efa22c45cf11d6d0) - fix(react-ag-ui): preserve arrival order of parts in RunAggregator ([@tlecomte](https://github.com/tlecomte))

  The aggregator now strictly preserves the order events arrive from the upstream stream. Each `REASONING_START`, `TOOL_CALL_START`, and `TEXT_MESSAGE_END` acts as a boundary that closes the current active part, so consecutive events of the same type are grouped into one part while interleaved events of a different type produce separate parts in chronological order.

  Previously, the first reasoning block was always moved before the first text part regardless of arrival order, and multiple reasoning cycles were merged into a single block. Both behaviours have been removed.

- [#3925](https://github.com/assistant-ui/assistant-ui/pull/3925) [`53cdc51`](https://github.com/assistant-ui/assistant-ui/commit/53cdc51665a48dfeb0220455f6c32a34981e0b0e) - feat(react-ag-ui): track streaming timing on the run aggregator so `useMessageTiming()` works on AG-UI assistant messages ([@shashank-100](https://github.com/shashank-100))

- Updated dependencies [[`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33), [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33), [`8b6fc88`](https://github.com/assistant-ui/assistant-ui/commit/8b6fc8836871e62efc2fd8c131c6783e12c5fc47), [`179895f`](https://github.com/assistant-ui/assistant-ui/commit/179895fdcb56edee2e8d9efb4b38cd3859eeecdd), [`7a8bf26`](https://github.com/assistant-ui/assistant-ui/commit/7a8bf26eda76f5f8490f96b3ff9dce1ccd072917), [`3b2bbce`](https://github.com/assistant-ui/assistant-ui/commit/3b2bbce1589b44a13b8b7a570c19bf35a2266fbd)]:
  - assistant-stream@0.3.15
  - @assistant-ui/core@0.2.3

## 0.0.30

### Patch Changes

- [#3974](https://github.com/assistant-ui/assistant-ui/pull/3974) [`1959f3a`](https://github.com/assistant-ui/assistant-ui/commit/1959f3ad9ac5da430e1882439cc64f0853a39d6a) - feat(react-ag-ui): surface AG-UI interrupt-aware run lifecycle ([@okisdev](https://github.com/okisdev))

  `event-parser` reads the optional `outcome` on `RUN_FINISHED` and forwards both `success` and `interrupt` variants; the subscriber subscribes to `onRunFinishedEvent` (with `onRunFinalized` as a fallback for older servers). `RunAggregator` maps `outcome.type === "interrupt"` to `requires-action` with `reason: "interrupt"` and writes the interrupts to `metadata.custom.agui.interrupts`. `useAgUiRuntime` returns an `AgUiAssistantRuntime` augmented with `unstable_getPendingInterrupts` and `unstable_submitInterruptResponses`; the latter validates coverage and expiry on the client, then issues a fresh run with `RunAgentInput.resume` populated. the runtime state snapshot is also synced onto the agent before each run so `state` actually reaches the protocol layer.

- [#3977](https://github.com/assistant-ui/assistant-ui/pull/3977) [`876abd1`](https://github.com/assistant-ui/assistant-ui/commit/876abd124854b864ef0ba4ea6b9e67a82bc743c0) - feat(react-ag-ui): tighten interrupt lifecycle ([@okisdev](https://github.com/okisdev))

  `append`, `reload`, and `resume` now refuse to start a new run while interrupts are still pending on the thread; the call throws with a message pointing at `submitInterruptResponses` instead of letting the request hit the wire and rely on the agent to reject it (AG-UI interrupts spec rule 4).

  `AgUiInterrupt.reason` is typed as `AgUiInterruptReason` (`"tool_call" | "input_required" | "confirmation" | (string & {})`), so the spec values autocomplete while string extension stays open.

  `onRunFinishedEvent` now ignores payloads that parse as a different event type, so a misrouted callback can no longer suppress the `onRunFinalized` fallback.

- [#4017](https://github.com/assistant-ui/assistant-ui/pull/4017) [`1802e08`](https://github.com/assistant-ui/assistant-ui/commit/1802e08fe86567125d8ef013d7bc9a5c10e0b022) - fix(react-ag-ui): adopt `TEXT_MESSAGE_START.messageId` as the assistant `ThreadMessage.id` ([@okisdev](https://github.com/okisdev))

  `AgUiThreadRuntimeCore` now inserts the assistant placeholder under an optimistic id (`generateOptimisticId`), then atomically reassigns the message id to the server-supplied `messageId` the first time `RunAggregator` observes one (on `TEXT_MESSAGE_START`, `TEXT_MESSAGE_CONTENT`, `TEXT_MESSAGE_END`, or `TOOL_CALL_START.parentMessageId`). `assistantHistoryParents` and `recordedHistoryIds` migrate with the id, so `persistAssistantHistory`, `addToolResult`, and downstream lookups keep working and resolve to the canonical AG-UI id. This brings the streaming path in line with `MESSAGES_SNAPSHOT` imports, which were already keyed on the server id.

  `TOOL_CALL_RESULT.messageId` is now surfaced as `unstable_toolMessageId` on the tool-call part, so tool messages round-trip back to AG-UI with their original id instead of a synthetic `${toolCallId}:tool` value.

- Updated dependencies [[`9ecda1d`](https://github.com/assistant-ui/assistant-ui/commit/9ecda1dfdd96f2c638e7b51cc951319ccacd06c9), [`35d0146`](https://github.com/assistant-ui/assistant-ui/commit/35d014628a69b0003799666895c2552b46ac7198), [`fa4510a`](https://github.com/assistant-ui/assistant-ui/commit/fa4510a3f3a23e0458ce8f3a397c352e3b0cde07), [`c9dd16c`](https://github.com/assistant-ui/assistant-ui/commit/c9dd16c4b1edc52f6a2529a9a07ebb7964aee9a1), [`dea8bc7`](https://github.com/assistant-ui/assistant-ui/commit/dea8bc7e122ad6ff53e48e6b0ffc6fcc2abaadd3), [`9c3d24d`](https://github.com/assistant-ui/assistant-ui/commit/9c3d24d8a358bcf5f683f85473b82524ea018930)]:
  - assistant-stream@0.3.14
  - @assistant-ui/core@0.2.1

## 0.0.29

### Patch Changes

- Updated dependencies [[`040d469`](https://github.com/assistant-ui/assistant-ui/commit/040d469acfcf782de6fc188c646dfd8732d27088)]:
  - @assistant-ui/core@0.2.0

## 0.0.28

### Patch Changes

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`7098bab`](https://github.com/assistant-ui/assistant-ui/commit/7098bab4c67fbd507c3fad746ef130daa01b3fd6), [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94)]:
  - @assistant-ui/core@0.1.18
  - assistant-stream@0.3.13

## 0.0.27

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`c7a274e`](https://github.com/assistant-ui/assistant-ui/commit/c7a274e968f8e081ded4c29cc37986392f04130e), [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6), [`ca8f526`](https://github.com/assistant-ui/assistant-ui/commit/ca8f526944968036d47849a7659353765072a836), [`c56f98f`](https://github.com/assistant-ui/assistant-ui/commit/c56f98f5759e710281fc57b343b41af102914f1a), [`974d15e`](https://github.com/assistant-ui/assistant-ui/commit/974d15e34675cc5a611f0297904f5cb2c1b3da8c), [`4b19d42`](https://github.com/assistant-ui/assistant-ui/commit/4b19d42970cb98cee6ea69e2c26dc22763091568), [`da0f598`](https://github.com/assistant-ui/assistant-ui/commit/da0f59818085c7b97d157da1260c5e20873c32c1), [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063), [`20f8404`](https://github.com/assistant-ui/assistant-ui/commit/20f8404b70098e4b7cbc8df5bbb47985ac81b52c), [`17958c9`](https://github.com/assistant-ui/assistant-ui/commit/17958c9234ccc42394260125df54d897c06a47fd)]:
  - @assistant-ui/core@0.1.15
  - assistant-stream@0.3.12

## 0.0.26

### Patch Changes

- 43fb4f7: fix(react-ag-ui): preserve user message attachments when converting to AG-UI format
  - `toAgUiMessages()` previously called `extractText()` for user messages, silently dropping image and file attachments
  - User messages with attachments now emit AG-UI `InputContent[]`: images map to the `image` variant with a `data` or `url` source, files map to the `binary` variant preserving `filename`
  - Falls back to plain string `content` when no binary parts are present, preserving backward compatibility

- c988db8: chore: update dependencies
- Updated dependencies [f20b9ca]
- Updated dependencies [c988db8]
  - @assistant-ui/core@0.1.14
  - assistant-stream@0.3.11

## 0.0.25

### Patch Changes

- 376bb00: chore: update dependencies
- Updated dependencies [42bc640]
- Updated dependencies [87e7761]
  - @assistant-ui/core@0.1.13

## 0.0.24

### Patch Changes

- bdce66f: chore: update dependencies
- 209ae81: chore: remove aui-source export condition from package.json exports
- Updated dependencies [dffb6b4]
- Updated dependencies [6554892]
- Updated dependencies [9103282]
- Updated dependencies [876f75d]
- Updated dependencies [bdce66f]
- Updated dependencies [4abb898]
- Updated dependencies [209ae81]
- Updated dependencies [af70d7f]
  - assistant-stream@0.3.9
  - @assistant-ui/core@0.1.10

## 0.0.23

### Patch Changes

- 52403c3: chore: update dependencies
- Updated dependencies [781f28d]
- Updated dependencies [3227e71]
- Updated dependencies [3227e71]
- Updated dependencies [0f55ce8]
- Updated dependencies [83a15f7]
- Updated dependencies [52403c3]
- Updated dependencies [ffa3a0f]
  - @assistant-ui/core@0.1.9
  - assistant-stream@0.3.8

## 0.0.22

### Patch Changes

- 736344c: chore: update dependencies
- Updated dependencies [1406aed]
- Updated dependencies [9480f30]
- Updated dependencies [28a987a]
- Updated dependencies [736344c]
- Updated dependencies [ff3be2a]
- Updated dependencies [70b19f3]
  - @assistant-ui/core@0.1.8
  - assistant-stream@0.3.7

## 0.0.21

### Patch Changes

- 349f3c7: chore: update deps
- 619d923: Depend on @assistant-ui/core instead of @assistant-ui/react
- Updated dependencies [1ed9867]
- Updated dependencies [427ffaa]
- Updated dependencies [349f3c7]
- Updated dependencies [02614aa]
- Updated dependencies [6cc4122]
- Updated dependencies [642bcda]
  - @assistant-ui/core@0.1.6
  - assistant-stream@0.3.6

## 0.0.20

### Patch Changes

- 164ff4e: fix(react-ag-ui): preserve tool message id through AgUiMessage conversion round-trip
- Updated dependencies [5ae74fe]
- Updated dependencies [8ed9d6f]
  - @assistant-ui/react@0.12.16

## 0.0.19

### Patch Changes

- a845911: chore: update dependencies
- a8983ae: fix(react-ag-ui): add REASONING\_\* event support to match @ag-ui/client v0.0.45
- c482ca2: fix(react-ag-ui): correctly import `MESSAGES_SNAPSHOT` events that include `role: "tool"` messages by normalizing them into assistant tool-call results before core conversion.
- Updated dependencies [07dcce0]
- Updated dependencies [a845911]
- Updated dependencies [bc40eaf]
- Updated dependencies [be23d74]
- Updated dependencies [1eb059c]
  - @assistant-ui/react@0.12.15

## 0.0.18

### Patch Changes

- 36ef3a2: chore: update dependencies
- 8c29377: fix(react-ag-ui): route tool results to the latest pending tool call and avoid false auto-resume triggers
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
  - assistant-stream@0.3.4
  - @assistant-ui/react@0.12.12

## 0.0.17

### Patch Changes

- 88ec552: fix(react-ag-ui): auto-resume run after frontend tool execution completes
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
  - assistant-stream@0.3.3

## 0.0.16

### Patch Changes

- afaaf3b: feat(react-ag-ui): support frontend tool execution in AG-UI runtime
- Updated dependencies [afaaf3b]
- Updated dependencies [afaaf3b]
- Updated dependencies [afaaf3b]
- Updated dependencies [afaaf3b]
- Updated dependencies [51d24be]
- Updated dependencies [afaaf3b]
  - @assistant-ui/react@0.12.10

## 0.0.15

### Patch Changes

- a088518: chore: update dependencies
- Updated dependencies [a088518]
- Updated dependencies [d8122cc]
  - assistant-stream@0.3.2
  - @assistant-ui/react@0.12.9

## 0.0.14

### Patch Changes

- d45b893: chore: update dependencies
- Updated dependencies [d45b893]
- Updated dependencies [fe71bfc]
  - assistant-stream@0.3.1
  - @assistant-ui/react@0.12.5

## 0.0.13

### Patch Changes

- a888c9b: feat(react-ag-ui): add experimental switch new thread

## 0.0.12

### Patch Changes

- acbaf07: feat: add framework-agnostic `toToolsJSONSchema` and `toGenericMessages` utilities to `assistant-stream`
- Updated dependencies [07d1c65]
- Updated dependencies [b591d72]
- Updated dependencies [59a338a]
- Updated dependencies [acbaf07]
- Updated dependencies [c665612]
- Updated dependencies [0371d72]
- Updated dependencies [e8b3f34]
  - @assistant-ui/react@0.12.3
  - assistant-stream@0.3.0

## 0.0.11

### Patch Changes

- 605d825: chore: update dependencies
- Updated dependencies [1ea3e28]
- Updated dependencies [8cbf686]
- Updated dependencies [a8be364]
- Updated dependencies [605d825]
  - @assistant-ui/react@0.12.2
  - assistant-stream@0.2.48

## 0.0.10

### Patch Changes

- c7b7897: fix(react-ag-ui): load history on runtime initialization
- 7073ccc: fix(react-ag-ui): use `threadId` instead of hardcoded `main`
- Updated dependencies [6eab31e]
- Updated dependencies [9314b36]
- Updated dependencies [083ed83]
- Updated dependencies [6511990]
- Updated dependencies [a526e63]
  - @assistant-ui/react@0.11.60

## 0.0.9

### Patch Changes

- 3719567: chore: update deps
- Updated dependencies [3719567]
  - assistant-stream@0.2.47
  - @assistant-ui/react@0.11.58

## 0.0.8

### Patch Changes

- bb1b4c2: fix(react-ag-ui): add missing DictationAdapter to UseAgUiRuntimeAdapters
- Updated dependencies [ebd41c7]
- Updated dependencies [9a110ea]
- Updated dependencies [caee095]
- Updated dependencies [9883125]
  - @assistant-ui/react@0.11.57

## 0.0.7

### Patch Changes

- 57bd207: chore: update dependencies
- cce009d: chore: use tsc for building packages
- Updated dependencies [57bd207]
- Updated dependencies [cce009d]
  - assistant-stream@0.2.46
  - @assistant-ui/react@0.11.53

## 0.0.6

### Patch Changes

- e8ea57b: chore: update deps
- Updated dependencies [bae3aa2]
- Updated dependencies [e8ea57b]
  - @assistant-ui/react@0.11.50
  - assistant-stream@0.2.45

## 0.0.5

### Patch Changes

- Updated dependencies [89aec17]
- Updated dependencies [ee7040f]
- Updated dependencies [bd27465]
- Updated dependencies [a3e9549]
- Updated dependencies [206616b]
- Updated dependencies [7aa77b5]
  - assistant-stream@0.2.44
  - @assistant-ui/react@0.11.49

## 0.0.4

### Patch Changes

- 01c31fe: chore: update dependencies
- Updated dependencies [ba26b22]
- Updated dependencies [d169e4f]
- Updated dependencies [da9f8a6]
- Updated dependencies [01c31fe]
  - @assistant-ui/react@0.11.48
  - assistant-stream@0.2.43

## 0.0.3

### Patch Changes

- ec662cd: chore: update dependencies
- Updated dependencies [ec662cd]
  - assistant-stream@0.2.42
  - @assistant-ui/react@0.11.45

## 0.0.2

### Patch Changes

- 2c33091: chore: update deps
- Updated dependencies [2c33091]
  - assistant-stream@0.2.41
  - @assistant-ui/react@0.11.40

## 0.0.1

### Patch Changes

- Updated dependencies [ef58020]
  - assistant-stream@0.2.40
