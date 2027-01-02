# @assistant-ui/react-langgraph

## 0.14.49

### Patch Changes

- [#12028](https://github.com/assistant-ui/assistant-ui/pull/12028) [`a70fb9d`](https://github.com/assistant-ui/assistant-ui/commit/a70fb9d5436b1fa7b97d874a64595960617404a1) - fix(react-langchain, react-langgraph): show reasoning from DeepSeek, xAI, Groq and Ollama models ([@mahmadmanzoor](https://github.com/mahmadmanzoor))

- [#12038](https://github.com/assistant-ui/assistant-ui/pull/12038) [`4f94b27`](https://github.com/assistant-ui/assistant-ui/commit/4f94b272d72a87cc0a25bacc57923bdbb4ab2c83) - fix(react-langgraph): show a spoken reply's transcript while it streams, and keep it when the run is stopped ([@maksimgm](https://github.com/maksimgm))
- Updated dependencies [[`a70fb9d`](https://github.com/assistant-ui/assistant-ui/commit/a70fb9d5436b1fa7b97d874a64595960617404a1), [`32b1bad`](https://github.com/assistant-ui/assistant-ui/commit/32b1badbf644fda0f267c254a7702a1fa63853c2)]:
  - @assistant-ui/react-langchain@0.1.6
  - assistant-stream@0.3.67

## 0.14.48

### Patch Changes

- [#11794](https://github.com/assistant-ui/assistant-ui/pull/11794) [`234b70c`](https://github.com/assistant-ui/assistant-ui/commit/234b70c1c5d588f65983e4f6761b0dee6140f758) - skip a second pass over LangGraph values snapshots when the stream has not sent any message tuples. ([@okisdev](https://github.com/okisdev))

- [#11936](https://github.com/assistant-ui/assistant-ui/pull/11936) [`0964cf8`](https://github.com/assistant-ui/assistant-ui/commit/0964cf82eee34192a6224bdb71b435561786d85c) - fix: a tool result that waits for a parallel call is sent with the next user message instead of being reported as cancelled ([@1shanLi](https://github.com/1shanLi))

- [#11632](https://github.com/assistant-ui/assistant-ui/pull/11632) [`08c4371`](https://github.com/assistant-ui/assistant-ui/commit/08c4371e6602138d910227854bef2268eb11976d) - apply message removals in snapshots and history reloads without carrying old metadata or streamed tool arguments into a reused message ID. ([@embrace897](https://github.com/embrace897))
- Updated dependencies [[`b050149`](https://github.com/assistant-ui/assistant-ui/commit/b0501499882d4032325837e85860872451d3f55b), [`8e8aedc`](https://github.com/assistant-ui/assistant-ui/commit/8e8aedc2aa40462ed8af2b0b721b70d07315df52), [`2aa4262`](https://github.com/assistant-ui/assistant-ui/commit/2aa4262994edf0cffe0d8653419361ceafb90494), [`3ca87b4`](https://github.com/assistant-ui/assistant-ui/commit/3ca87b4bacc90d45f69a1a1550aced7999d0ae9e), [`027cf59`](https://github.com/assistant-ui/assistant-ui/commit/027cf59049f6efb857f1b8bd4852e4b3289a85f3), [`1f0e77c`](https://github.com/assistant-ui/assistant-ui/commit/1f0e77cee28dec0a8427fa05724a76b249c05e44), [`639dbfa`](https://github.com/assistant-ui/assistant-ui/commit/639dbfa2c205cae8f54193c6e3fd9e55b27a9544), [`88497f2`](https://github.com/assistant-ui/assistant-ui/commit/88497f238909bde97880181c69bced723498d0f4), [`8f47a2e`](https://github.com/assistant-ui/assistant-ui/commit/8f47a2e6c6bfcbda31b56d4d42864ff47be9a664), [`704dc0a`](https://github.com/assistant-ui/assistant-ui/commit/704dc0a7c85c9b373f5f49605e639a5f3d0cc584), [`70cf765`](https://github.com/assistant-ui/assistant-ui/commit/70cf7655e22dc9c4ac96a091a058c1cb02cf93ad), [`1a44e89`](https://github.com/assistant-ui/assistant-ui/commit/1a44e898326d48946d91d1ff5058a39f8807a5dd), [`5d0236c`](https://github.com/assistant-ui/assistant-ui/commit/5d0236ca038dd8c39627402c454fa4840fd52f81), [`60cc42a`](https://github.com/assistant-ui/assistant-ui/commit/60cc42ae74d43cc635ecfb67f6f3816b407415dc), [`d121e49`](https://github.com/assistant-ui/assistant-ui/commit/d121e49ad2bbd976701b459e5dd3a8139e6bc7be), [`8660590`](https://github.com/assistant-ui/assistant-ui/commit/86605908e2cae7e2f6552904b3fe3dc7e4508d91), [`09a14d6`](https://github.com/assistant-ui/assistant-ui/commit/09a14d63714ec0e1a993c066c28a18bafa62783c), [`ad65368`](https://github.com/assistant-ui/assistant-ui/commit/ad6536816f73950c3094eb2092d8f4bb0cb4c25e), [`69618b5`](https://github.com/assistant-ui/assistant-ui/commit/69618b5d1bec655df351fded8a7e063a212d596c)]:
  - assistant-cloud@0.3.5
  - @assistant-ui/core@0.3.48
  - @assistant-ui/react-langchain@0.1.5
  - assistant-stream@0.3.66

## 0.14.47

### Patch Changes

- [#11575](https://github.com/assistant-ui/assistant-ui/pull/11575) [`d20d814`](https://github.com/assistant-ui/assistant-ui/commit/d20d814c1b53a084fdb1d4ce183634aa6505f7a3) - fix(react-langgraph): skips null and primitive entries in LangChain chunk content ([@nawazish2](https://github.com/nawazish2))

- [#11595](https://github.com/assistant-ui/assistant-ui/pull/11595) [`9791a87`](https://github.com/assistant-ui/assistant-ui/commit/9791a8735d99974b4f8a5e62506dcfd0d1378ec1) - fix(react-langgraph): ignores non-array tool_call_chunks and tool_calls instead of throwing ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11636](https://github.com/assistant-ui/assistant-ui/pull/11636) [`66b5438`](https://github.com/assistant-ui/assistant-ui/commit/66b5438586dd97abda3dc2b9a007ba4defd1d63a) - fix(react-langgraph): keep messages added, changed or removed after a values snapshot when the stream finishes. ([@okisdev](https://github.com/okisdev))

- [#11614](https://github.com/assistant-ui/assistant-ui/pull/11614) [`1052a55`](https://github.com/assistant-ui/assistant-ui/commit/1052a55137548105f0cad7e21362af7afff50f57) - fix(react-langgraph): report the merged message for streamed tuples with generated ids and clear metadata when a message is removed. keep earlier messages’ metadata across tuple and update-only turns, clear it on complete history loads and reuse unchanged snapshots between chunks. ([@okisdev](https://github.com/okisdev))

- [#11641](https://github.com/assistant-ui/assistant-ui/pull/11641) [`0a89637`](https://github.com/assistant-ui/assistant-ui/commit/0a8963776303d310b7af01ccfbfca4c60330b0b4) - fix(react-langgraph): keep live card updates and removals received after the last UI snapshot when a stream ends. ([@okisdev](https://github.com/okisdev))

- [#11610](https://github.com/assistant-ui/assistant-ui/pull/11610) [`fdaac1b`](https://github.com/assistant-ui/assistant-ui/commit/fdaac1b3b2fa02deca8a4447b650bf92826d5e44) - fix(react-langgraph): keep valid UI intact when malformed updates reuse its id and forward the rejected payloads to `onCustomEvent`. empty batches and batches containing any invalid entry follow the same path, with a warning when no handler is installed. the LangChain converter exports the shared validators, ordered reducer and `UIUpdate` type. ([@okisdev](https://github.com/okisdev))

- [#11591](https://github.com/assistant-ui/assistant-ui/pull/11591) [`bddf000`](https://github.com/assistant-ui/assistant-ui/commit/bddf00059432c3d20ccce9ed83f7aa46bc0bcb30) - fix(react-langgraph): skips non-object entries in a values snapshot's UI state instead of crashing the thread ([@sameerkali](https://github.com/sameerkali))

- [#11615](https://github.com/assistant-ui/assistant-ui/pull/11615) [`f099dc6`](https://github.com/assistant-ui/assistant-ui/commit/f099dc6d7901aaae4e6c9edf89c53bf1f9176c99) - share pending approval decisions between the LangChain and LangGraph runtimes. each review keeps its own answers until submission completes. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`80726d5`](https://github.com/assistant-ui/assistant-ui/commit/80726d5d80c10c1231d3ad8e28db2b5605ee6cc3), [`cf47ac2`](https://github.com/assistant-ui/assistant-ui/commit/cf47ac2b34a249328a3d6155489d742babb1ef04), [`c25b82f`](https://github.com/assistant-ui/assistant-ui/commit/c25b82faaa5fa1c903cf5a45cc3d90f8ca3d73bf), [`70fab1f`](https://github.com/assistant-ui/assistant-ui/commit/70fab1f1fa367ba79b9db48cc9ca08a7b4fb0273), [`80752d7`](https://github.com/assistant-ui/assistant-ui/commit/80752d7df7dac9be1ba18726301ba5956db72f71), [`0d6283c`](https://github.com/assistant-ui/assistant-ui/commit/0d6283c3d3f4726d96b722f94ec40c65064ce287), [`2bf979d`](https://github.com/assistant-ui/assistant-ui/commit/2bf979dbc05bbfde3d78aee33e1eba3ff0f9397a), [`2f8bd5c`](https://github.com/assistant-ui/assistant-ui/commit/2f8bd5cdf5e0f3f40e9f506ac2be75ff74a0b856), [`1c801a4`](https://github.com/assistant-ui/assistant-ui/commit/1c801a4fb3fae45a525b862ec241a99ff0046fa9), [`fdaac1b`](https://github.com/assistant-ui/assistant-ui/commit/fdaac1b3b2fa02deca8a4447b650bf92826d5e44), [`f099dc6`](https://github.com/assistant-ui/assistant-ui/commit/f099dc6d7901aaae4e6c9edf89c53bf1f9176c99), [`7e3eb28`](https://github.com/assistant-ui/assistant-ui/commit/7e3eb2891ede9823375d46d91385332e20c18e7d), [`ad61ede`](https://github.com/assistant-ui/assistant-ui/commit/ad61edecc33eac5c1eb164f2f998b2fdd64c0ec7), [`cff4991`](https://github.com/assistant-ui/assistant-ui/commit/cff499122e187a2b90d567fb423e284d1de544f5), [`5f60534`](https://github.com/assistant-ui/assistant-ui/commit/5f6053401c2b8e3e2319e125945678f531b9261d), [`4d52d9e`](https://github.com/assistant-ui/assistant-ui/commit/4d52d9e7011d46a13ec3e3f44776b35bb5f401ed)]:
  - @assistant-ui/core@0.3.45
  - assistant-stream@0.3.65
  - assistant-cloud@0.3.4
  - @assistant-ui/react-langchain@0.1.3

## 0.14.46

### Patch Changes

- [#11522](https://github.com/assistant-ui/assistant-ui/pull/11522) [`051af34`](https://github.com/assistant-ui/assistant-ui/commit/051af3400680fbbdf0aa84365359320d0f903ac3) - keep Allow and Deny on the reviewed tool calls when a stream adds or replaces messages. discard earlier decisions if the tool or its arguments change. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`fd31040`](https://github.com/assistant-ui/assistant-ui/commit/fd31040d7ffe7940ee329713ed87068a8a8047ea), [`ce5662e`](https://github.com/assistant-ui/assistant-ui/commit/ce5662e45be531874a5127661f52219e10ccf1e5), [`051af34`](https://github.com/assistant-ui/assistant-ui/commit/051af3400680fbbdf0aa84365359320d0f903ac3), [`86d94a1`](https://github.com/assistant-ui/assistant-ui/commit/86d94a1281386959939421642243f1e18247cec3)]:
  - @assistant-ui/core@0.3.44
  - @assistant-ui/react-langchain@0.1.2
  - assistant-stream@0.3.64

## 0.14.45

### Patch Changes

- [#11429](https://github.com/assistant-ui/assistant-ui/pull/11429) [`9ac7245`](https://github.com/assistant-ui/assistant-ui/commit/9ac7245a94e064b4716ef071f8a5097cf5c24d94) - LangGraph interrupts and tool approvals: ([@Yonom](https://github.com/Yonom))
  
  - When exactly one interrupt is pending and its `id` is a LangGraph interrupt id (32 hex characters), a non-null resume sent through a tool approval or `useLangGraphSendCommand` is keyed by that id (`{ [id]: value }`), so it only answers that interrupt (LangGraph still resolves a node's second `interrupt()` call through the task's first id, so a resume keyed to the first answers both); otherwise the resume is sent as given. A command already keyed by interrupt id is sent unchanged. `LangGraphInterruptState` declares the optional `id`.
  - An interrupt stays pending when another task of the same run reports after it; interrupts raised in separate `updates` events are collected by `id`, and a frontend tool call a parallel task makes after the pause is held until the resume.
  - A `humanInTheLoopMiddleware` review applies only to the calls of the message it gates; when a gated call shares its id with another call of that message, the review goes to the interrupt hooks instead of the approval card.
  - Handling a frontend tool result no longer rescans the thread for each parallel call.
- Updated dependencies [[`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`e3f9c10`](https://github.com/assistant-ui/assistant-ui/commit/e3f9c108c75f4d18a60656bc0cf278f299ed933b), [`741bec0`](https://github.com/assistant-ui/assistant-ui/commit/741bec0f3e66c1a1e9475e3f27a0976f27e4fa8f), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`5500a1f`](https://github.com/assistant-ui/assistant-ui/commit/5500a1fee321495a19c20ff61dfaeff85690b529), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`ed7e589`](https://github.com/assistant-ui/assistant-ui/commit/ed7e5890d5b81427e4f8f97df4595c42d1ad3cce), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`9ac7245`](https://github.com/assistant-ui/assistant-ui/commit/9ac7245a94e064b4716ef071f8a5097cf5c24d94), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`78a2d4e`](https://github.com/assistant-ui/assistant-ui/commit/78a2d4edee4e4a81d7ccb6824630b8ae39725322), [`53a39d2`](https://github.com/assistant-ui/assistant-ui/commit/53a39d250c0e7527b65211e20b69f9aea615941d), [`c8a93d2`](https://github.com/assistant-ui/assistant-ui/commit/c8a93d2974660f8df0f52ac5fceb43b90251435b), [`618c837`](https://github.com/assistant-ui/assistant-ui/commit/618c837eee251575f995a18fbdca7585ec60b708), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e)]:
  - assistant-stream@0.3.62
  - @assistant-ui/core@0.3.43
  - @assistant-ui/react-langchain@0.1.1

## 0.14.44

### Patch Changes

- [#11369](https://github.com/assistant-ui/assistant-ui/pull/11369) [`e74bdaf`](https://github.com/assistant-ui/assistant-ui/commit/e74bdaf4a88ab0e82773c8603ea77942fc23d9ba) - Give messages that are not streaming and have no queued tool reply the shared empty converter key, and find the streaming message for timing from the end of the thread, so a streamed token no longer rescans every message in the thread. ([@bnb](https://github.com/bnb))
- Updated dependencies [[`9488a5b`](https://github.com/assistant-ui/assistant-ui/commit/9488a5b4127725fb89e969e2a5bbbc174e40f4b5), [`0dd1d48`](https://github.com/assistant-ui/assistant-ui/commit/0dd1d4857af4b101ccb2578d6df50f92604af69d), [`e8bea9c`](https://github.com/assistant-ui/assistant-ui/commit/e8bea9c6ce779c98f02de1c19d505400b6de8088), [`c8c066b`](https://github.com/assistant-ui/assistant-ui/commit/c8c066b740ba6ef289e30d80e915d82e5037f4bb), [`a126b0c`](https://github.com/assistant-ui/assistant-ui/commit/a126b0c12751fb25efcfc2a9c5f0a12fd7d317af), [`3830395`](https://github.com/assistant-ui/assistant-ui/commit/383039543b1130cc2c0d16c07c39d8166c8b66ea), [`e74bdaf`](https://github.com/assistant-ui/assistant-ui/commit/e74bdaf4a88ab0e82773c8603ea77942fc23d9ba), [`59fa30b`](https://github.com/assistant-ui/assistant-ui/commit/59fa30b3c04d0930f2de8b2da5bb439e870a3c55), [`c2d87df`](https://github.com/assistant-ui/assistant-ui/commit/c2d87df206498ef6864d5502cba496e81e40af36), [`86812fc`](https://github.com/assistant-ui/assistant-ui/commit/86812fc511cbde5b20e421eb973e4c8691bc478a), [`4c7bd6a`](https://github.com/assistant-ui/assistant-ui/commit/4c7bd6aa0211580c7dc979aa81fdd7d772587e46), [`977bad8`](https://github.com/assistant-ui/assistant-ui/commit/977bad86d3dd95eb5ec19d8d637308dab5932e54), [`1063384`](https://github.com/assistant-ui/assistant-ui/commit/1063384d52dbe1970d84205a07c7e3d5545df81d), [`1537dc8`](https://github.com/assistant-ui/assistant-ui/commit/1537dc81f8c28b81c6749da2fcb69a287f2c57a1)]:
  - assistant-stream@0.3.61
  - @assistant-ui/core@0.3.42
  - assistant-cloud@0.3.3
  - @assistant-ui/react-langchain@0.1.0

## 0.14.43

### Patch Changes

- [#11104](https://github.com/assistant-ui/assistant-ui/pull/11104) [`2fb6dc5`](https://github.com/assistant-ui/assistant-ui/commit/2fb6dc5e3bd6136a88743e2003b6617abd10c844) - ADK, LangGraph and LangChain share tool result batching and staged run collection from core. ([@okisdev](https://github.com/okisdev))

- [#10811](https://github.com/assistant-ui/assistant-ui/pull/10811) [`bf2ba64`](https://github.com/assistant-ui/assistant-ui/commit/bf2ba640db60e4bd1730409e5c62ac3093db27a9) - A LangGraph run that fails with an `error` event before streaming any AI output no longer marks the previous turn's finished reply as errored. The error status now goes only to an AI message after the latest human message, so a failing follow-up (a 400 or rate-limit error, for example) leaves the earlier answer as it was. ([@micheal0034](https://github.com/micheal0034))

- [#11038](https://github.com/assistant-ui/assistant-ui/pull/11038) [`d893f6e`](https://github.com/assistant-ui/assistant-ui/commit/d893f6e49a1a1a1a8db31e22b25a84a5a64bb580) - `useStreamRuntime` and `useLangGraphRuntime` show a `humanInTheLoopMiddleware` review as a tool approval on each gated tool call, so the stock tool fallback's Allow and Deny buttons answer it. Allow resumes the call with `{ type: "approve" }` and Deny with `{ type: "reject", message }`, carrying the deny reason. When one turn gates several calls, the run resumes once every call has an answer. `LangGraphCommand.resume` now accepts any value, not only a string, so `useLangGraphSendCommand` can send the object an interrupt expects. `@assistant-ui/react-langchain/converter` gains `getHitlToolApprovalGates`, `projectHitlToolApprovals` and `decideHitlToolApproval`, which both runtimes share. ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`a991d26`](https://github.com/assistant-ui/assistant-ui/commit/a991d26da9eb76d5e0aa3447dc91ea478fc46937), [`5b8b174`](https://github.com/assistant-ui/assistant-ui/commit/5b8b174b22f7bac00b3b498d8e3ea3a6a5457a58), [`e009726`](https://github.com/assistant-ui/assistant-ui/commit/e00972600a98cb0c24eb9388f0710c3cd964d95c), [`2fb6dc5`](https://github.com/assistant-ui/assistant-ui/commit/2fb6dc5e3bd6136a88743e2003b6617abd10c844), [`2895c3a`](https://github.com/assistant-ui/assistant-ui/commit/2895c3a5895cc0c869b5184f8ea75e1bd9ecb915), [`d100669`](https://github.com/assistant-ui/assistant-ui/commit/d1006697e3dcea18a4757fa08923f99558a426ce), [`8451ce8`](https://github.com/assistant-ui/assistant-ui/commit/8451ce89d3586acd0ef3b0a24d95eb5c2897bcac), [`2ee1787`](https://github.com/assistant-ui/assistant-ui/commit/2ee1787105b6b162ba9afd9158e58f96819544ac), [`9b650fa`](https://github.com/assistant-ui/assistant-ui/commit/9b650fa085e95e87a6187ef7eac62bb516c9dda9), [`aa8a5f5`](https://github.com/assistant-ui/assistant-ui/commit/aa8a5f51b70a66503bda2d15b9e94d3bc5863d1a), [`1bd6fca`](https://github.com/assistant-ui/assistant-ui/commit/1bd6fcacb242bbfa3eaf73858a7f32d782941789), [`b69b22e`](https://github.com/assistant-ui/assistant-ui/commit/b69b22e4558429fedae2f97acf41ae83213d506f), [`a8f76b0`](https://github.com/assistant-ui/assistant-ui/commit/a8f76b063a6b09d05c1ba54f53779964d4df84dc), [`7996b78`](https://github.com/assistant-ui/assistant-ui/commit/7996b782b6e67aecd786416b9fcd0d82ad749751), [`e4bf52f`](https://github.com/assistant-ui/assistant-ui/commit/e4bf52f2fca93fd92ee4c1790908129f228d18d0), [`2795c89`](https://github.com/assistant-ui/assistant-ui/commit/2795c8952ea97a5fbb374e34f34ef8edaea4b313), [`42af5a1`](https://github.com/assistant-ui/assistant-ui/commit/42af5a1dc22e4730a33db3e25837757ff0fcdea8), [`2795c89`](https://github.com/assistant-ui/assistant-ui/commit/2795c8952ea97a5fbb374e34f34ef8edaea4b313), [`cf1a5a5`](https://github.com/assistant-ui/assistant-ui/commit/cf1a5a5626baaa5d2468ccbe2f57ba2a94c49088), [`bf3b54f`](https://github.com/assistant-ui/assistant-ui/commit/bf3b54f5626c28521017f289499da871c3f75eda), [`08bcc02`](https://github.com/assistant-ui/assistant-ui/commit/08bcc02665047c7ecd2a793e1296211cd563299a), [`47920c3`](https://github.com/assistant-ui/assistant-ui/commit/47920c33a32b867518c5e397dc1e5fb2f7b60ac1), [`eea760d`](https://github.com/assistant-ui/assistant-ui/commit/eea760d02118545f3239f8b364893a16bcd96da5), [`a7dbb80`](https://github.com/assistant-ui/assistant-ui/commit/a7dbb800ca9b676325161196627cdb9317f16746), [`ad3398f`](https://github.com/assistant-ui/assistant-ui/commit/ad3398f172d3e4ac7ca683c6d5b78c112c0729af), [`f2e6c73`](https://github.com/assistant-ui/assistant-ui/commit/f2e6c73fe9cffd922d156e1e1f0e2b22d58f62e5), [`4e44e77`](https://github.com/assistant-ui/assistant-ui/commit/4e44e77052573415c6887f6e208893aa0a5dea17), [`d5d0bdc`](https://github.com/assistant-ui/assistant-ui/commit/d5d0bdce1b30e00d5c5c85bd2ae967ee7c1802bc), [`cdcc62e`](https://github.com/assistant-ui/assistant-ui/commit/cdcc62ea5b3695d414678e20e2f4790d6c7b3676), [`289119e`](https://github.com/assistant-ui/assistant-ui/commit/289119ed2019a0f83f698be867280c9ffd69d3ff), [`bc45388`](https://github.com/assistant-ui/assistant-ui/commit/bc4538871890e2e4dc231a652c543da9e813f0af), [`be7ad7a`](https://github.com/assistant-ui/assistant-ui/commit/be7ad7a218cf59fe590daf216f670d7ba79cc999), [`a28e635`](https://github.com/assistant-ui/assistant-ui/commit/a28e635ab26423447ad9b67bd44b83934931353d), [`b691d36`](https://github.com/assistant-ui/assistant-ui/commit/b691d368a01c7874ff869a3e5e6d58557f3e88b6), [`db46e0b`](https://github.com/assistant-ui/assistant-ui/commit/db46e0b306e19e6af0567fdbcb2364368c0acc75), [`fd9a463`](https://github.com/assistant-ui/assistant-ui/commit/fd9a463981c9fcbeb08248cd4c3d81a70448ffb1), [`d530387`](https://github.com/assistant-ui/assistant-ui/commit/d530387b3f6d9b33183ca8de8254188093617500), [`bff8ee4`](https://github.com/assistant-ui/assistant-ui/commit/bff8ee492648dae73cc34f04256c5a56624a2fa1), [`d893f6e`](https://github.com/assistant-ui/assistant-ui/commit/d893f6e49a1a1a1a8db31e22b25a84a5a64bb580), [`91222ea`](https://github.com/assistant-ui/assistant-ui/commit/91222ea6f5e7b2e6cd947cd930a9de34e145a6fb), [`68ec75e`](https://github.com/assistant-ui/assistant-ui/commit/68ec75ea3a02cfc5452abd038cb3e15796796ff9), [`51e1678`](https://github.com/assistant-ui/assistant-ui/commit/51e1678f7d534b0d4b4934c457b194e4eb89a4cd), [`b2c76f7`](https://github.com/assistant-ui/assistant-ui/commit/b2c76f70eb60751adc528564da219ddfa05c20ba), [`4b1a02d`](https://github.com/assistant-ui/assistant-ui/commit/4b1a02d351179bea3c421a17ba358ac55180ac26), [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96), [`a8810b4`](https://github.com/assistant-ui/assistant-ui/commit/a8810b47d02a0ffb17c7fc2e6924c52fd3d373eb), [`6ab65f9`](https://github.com/assistant-ui/assistant-ui/commit/6ab65f95b0ec94cba37fb920fbf0165bf6f95017), [`355ddda`](https://github.com/assistant-ui/assistant-ui/commit/355ddda88168c73bf230d600cfd9f05a7e00d289), [`31c0330`](https://github.com/assistant-ui/assistant-ui/commit/31c03309558f9e7194d67edf1fecdb10a7427f97), [`bbf23b7`](https://github.com/assistant-ui/assistant-ui/commit/bbf23b7b76b90f461b3425bc8acc709f14f0b67e), [`d74944a`](https://github.com/assistant-ui/assistant-ui/commit/d74944a521694360c1e7109959be33283cf1ccab), [`97e3493`](https://github.com/assistant-ui/assistant-ui/commit/97e3493105486ba27a2fcfb433ba29a11d7764de), [`ec87d84`](https://github.com/assistant-ui/assistant-ui/commit/ec87d84bdb290c25904f0d1ad086cdd14e95908a), [`34763e5`](https://github.com/assistant-ui/assistant-ui/commit/34763e5a1482c2837511e2b6444b812f6fec3106), [`8dae77b`](https://github.com/assistant-ui/assistant-ui/commit/8dae77b53ae97acebf9110b6c492a9b131ab7faa), [`e53af3f`](https://github.com/assistant-ui/assistant-ui/commit/e53af3fe1bd57697556bd2344b2e57b46f9aa26a), [`2439aa3`](https://github.com/assistant-ui/assistant-ui/commit/2439aa334daf5f194fa186d034a9c7726c6e54f0), [`54f6132`](https://github.com/assistant-ui/assistant-ui/commit/54f6132b91bc723a5b18f5ad61f0fcc8ed7acdff), [`6943a46`](https://github.com/assistant-ui/assistant-ui/commit/6943a467474cfcbae1e3f8ba6efc438b5c1e79f4), [`0270612`](https://github.com/assistant-ui/assistant-ui/commit/0270612b0cf64dae32ba22d88c4c36c9cd436433), [`4dffb96`](https://github.com/assistant-ui/assistant-ui/commit/4dffb962dbd5c4f79cfb8f6c110d5d8da41a281c), [`efff6a5`](https://github.com/assistant-ui/assistant-ui/commit/efff6a5152fedabd0c1cb7d641a78d8635146c20), [`3c051c3`](https://github.com/assistant-ui/assistant-ui/commit/3c051c3a1798ea8a8918234052dff9da93fdaf65), [`d4845a6`](https://github.com/assistant-ui/assistant-ui/commit/d4845a676fa012c41810ba6b5ecde5f6de213562), [`511b5e2`](https://github.com/assistant-ui/assistant-ui/commit/511b5e25bf59a98208aaa71f84c65d768efc825f), [`abf7d6a`](https://github.com/assistant-ui/assistant-ui/commit/abf7d6ae0a98c0cf2c23ac48f12837e7b3120971), [`f386a90`](https://github.com/assistant-ui/assistant-ui/commit/f386a901795bd4d29327b5cd53e0a33f717b331f), [`a6b8b31`](https://github.com/assistant-ui/assistant-ui/commit/a6b8b31bdecb366466203f8e91ddb0453db23556), [`e266c7d`](https://github.com/assistant-ui/assistant-ui/commit/e266c7d7297f654f1bc90980150bf571254e4638), [`7c611b5`](https://github.com/assistant-ui/assistant-ui/commit/7c611b5ad84140ab3d2d81887d2ed0a8e6c39607), [`b1521b0`](https://github.com/assistant-ui/assistant-ui/commit/b1521b02f1699c9d678d618239487912335082c6), [`62c65b3`](https://github.com/assistant-ui/assistant-ui/commit/62c65b30e7385654d07f2c15130330646c1cd1e9), [`f24804a`](https://github.com/assistant-ui/assistant-ui/commit/f24804af49ed2bd91bf9f2204a8cb1bcc6f16a39), [`bff8ee4`](https://github.com/assistant-ui/assistant-ui/commit/bff8ee492648dae73cc34f04256c5a56624a2fa1), [`43dccaa`](https://github.com/assistant-ui/assistant-ui/commit/43dccaab8b0dc41623afd090d96f43df8e7133b0)]:
  - assistant-stream@0.3.60
  - @assistant-ui/core@0.3.39
  - @assistant-ui/react-langchain@0.0.43
  - assistant-cloud@0.3.0

## 0.14.42

### Patch Changes

- [#10759](https://github.com/assistant-ui/assistant-ui/pull/10759) [`9b9eeae`](https://github.com/assistant-ui/assistant-ui/commit/9b9eeae3910247fc85ca40b5d7ced3ccb6dbc694) - `AssistantRuntimeProvider` registers with the devtools, and the LangChain and LangGraph converters print their development warnings, in browser builds where the bundler replaces `process.env.NODE_ENV` without defining a `process` global. ([@okisdev](https://github.com/okisdev))

- [#10704](https://github.com/assistant-ui/assistant-ui/pull/10704) [`03c0650`](https://github.com/assistant-ui/assistant-ui/commit/03c06506107f55a7bc11bed616a2fed06af8a8ba) - Adapters that install `@assistant-ui/core` declare `@assistant-ui/store` and `@assistant-ui/tap` as peers, so strict installers such as Yarn PnP resolve the single copy the app provides. `@assistant-ui/react-ag-ui` also forwards the `zod` peer that `@ag-ui/client` declares. ([@okisdev](https://github.com/okisdev))

- [#10714](https://github.com/assistant-ui/assistant-ui/pull/10714) [`ac873e5`](https://github.com/assistant-ui/assistant-ui/commit/ac873e5d3aded57180cbb8f2ec17fa109db6e4cd) - RuntimeExtras gains `useExtras`, which the React Compiler recognizes as a hook, and `use` is deprecated. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`74199f8`](https://github.com/assistant-ui/assistant-ui/commit/74199f892e29cc9377eb13b515de64a0ccadaf08), [`9b9eeae`](https://github.com/assistant-ui/assistant-ui/commit/9b9eeae3910247fc85ca40b5d7ced3ccb6dbc694), [`03c0650`](https://github.com/assistant-ui/assistant-ui/commit/03c06506107f55a7bc11bed616a2fed06af8a8ba), [`01d3fd7`](https://github.com/assistant-ui/assistant-ui/commit/01d3fd7519f6b4e16043285c7f03658fd7e4e685), [`974347f`](https://github.com/assistant-ui/assistant-ui/commit/974347f28c8e37e7dbde8ed526ce0363fe346cb6), [`ac873e5`](https://github.com/assistant-ui/assistant-ui/commit/ac873e5d3aded57180cbb8f2ec17fa109db6e4cd), [`9906ce6`](https://github.com/assistant-ui/assistant-ui/commit/9906ce658c309e57b138c5232f2fb1b09cdb55f8), [`3c1497d`](https://github.com/assistant-ui/assistant-ui/commit/3c1497d5ed2b4821a8f2007cc0aa8361e58b24d6), [`50efa27`](https://github.com/assistant-ui/assistant-ui/commit/50efa27e67989bd3104805047e8a444fe2a18e32), [`c66dab9`](https://github.com/assistant-ui/assistant-ui/commit/c66dab996f43619fb8ed6e4e6e673726f0e70da3), [`709a0cc`](https://github.com/assistant-ui/assistant-ui/commit/709a0cc74b14b6196b9e9466ecac58b502ae70e5), [`aea6e31`](https://github.com/assistant-ui/assistant-ui/commit/aea6e313402681acd45cc23bdadcfe7d37cd2e03), [`ed4e645`](https://github.com/assistant-ui/assistant-ui/commit/ed4e64513d5e34a38488b5e77a390a7c5878b0b1), [`297420f`](https://github.com/assistant-ui/assistant-ui/commit/297420f1dcaf28965762dd4ceb3e2ae6799d352d), [`bf54144`](https://github.com/assistant-ui/assistant-ui/commit/bf541446c512dde599b7f36151c9b35e0453fadf)]:
  - @assistant-ui/core@0.3.38
  - @assistant-ui/react-langchain@0.0.42
  - assistant-stream@0.3.59

## 0.14.41

### Patch Changes

- Updated dependencies [[`528bfe9`](https://github.com/assistant-ui/assistant-ui/commit/528bfe964f1306f7070fd4efe034873b5f1cfe45), [`f1a812d`](https://github.com/assistant-ui/assistant-ui/commit/f1a812d2d1a6c824ea397d798a9b158f750b7804), [`8f30cfc`](https://github.com/assistant-ui/assistant-ui/commit/8f30cfc76b6e1483cc390a293eafc4d8fffb2bcd), [`11afc02`](https://github.com/assistant-ui/assistant-ui/commit/11afc0276e87cc0834342d6fdeeaaf0595fccdbe), [`7250300`](https://github.com/assistant-ui/assistant-ui/commit/7250300f918ab54bf53d92ef07de3e56ae81ac2e), [`d9a7f68`](https://github.com/assistant-ui/assistant-ui/commit/d9a7f68b5a38fcc3f68b5acf127f71dd5b8a6837), [`cba4061`](https://github.com/assistant-ui/assistant-ui/commit/cba406112b09de49e99764b51a9d90a8ca952cc7), [`8c67589`](https://github.com/assistant-ui/assistant-ui/commit/8c67589ca1b3ffac888c19e9a2759ee7c052ce4b), [`48b920e`](https://github.com/assistant-ui/assistant-ui/commit/48b920eebdfbbe169bd408782fd7f364e84e9621), [`b43be24`](https://github.com/assistant-ui/assistant-ui/commit/b43be2420a395ec193a01a8e85bf818c76a7cc90), [`8b606de`](https://github.com/assistant-ui/assistant-ui/commit/8b606de5b53572fb3da8be799f7324031b885524), [`334bf5c`](https://github.com/assistant-ui/assistant-ui/commit/334bf5cfc2e86756bf1d6cb2001d11926c73dba4), [`0f49172`](https://github.com/assistant-ui/assistant-ui/commit/0f49172e1d7d7152e0665ddedb10f3b7f73e2425)]:
  - @assistant-ui/core@0.3.37
  - assistant-stream@0.3.58
  - @assistant-ui/react-langchain@0.0.41
  - assistant-cloud@0.2.13
  - @assistant-ui/store@0.3.24

## 0.14.40

### Patch Changes

- [#10300](https://github.com/assistant-ui/assistant-ui/pull/10300) [`45e7b34`](https://github.com/assistant-ui/assistant-ui/commit/45e7b34f0fd632f9bd5e857fe40bcad2a50c1a17) - leave the tool calls a paused LangGraph interrupt holds to the graph, and run them once the graph resumes and hands them back. in core, `unstable_isClientToolCall` may return `undefined` for a call an adapter can't classify, and a `false` answer on a settled snapshot now holds the call (no skip, no warning) and asks again on every later settled snapshot instead of skipping it for good. a `false` on a running snapshot still marks the call provider-owned. fixes [#10295](https://github.com/assistant-ui/assistant-ui/issues/10295). ([@lhy-dcf](https://github.com/lhy-dcf))
- Updated dependencies [[`8e3da5f`](https://github.com/assistant-ui/assistant-ui/commit/8e3da5fbafd9cc61b52f47cd367c7908958bbfb2), [`f70872a`](https://github.com/assistant-ui/assistant-ui/commit/f70872a43574d311322c0b5071b4581e0a71bdff), [`f9e57a5`](https://github.com/assistant-ui/assistant-ui/commit/f9e57a56cd6d4dc1a6eed6788565016d7cffffaa), [`45e7b34`](https://github.com/assistant-ui/assistant-ui/commit/45e7b34f0fd632f9bd5e857fe40bcad2a50c1a17), [`9755dbd`](https://github.com/assistant-ui/assistant-ui/commit/9755dbdd77b81aa5d7deca0b0cca6264b85f5de4), [`3f91b8a`](https://github.com/assistant-ui/assistant-ui/commit/3f91b8ae271c810f65d0f60d9b6d4b655c00a423), [`27d4bb8`](https://github.com/assistant-ui/assistant-ui/commit/27d4bb82926072f80b72169548fdebf47f96e357), [`f0c5845`](https://github.com/assistant-ui/assistant-ui/commit/f0c584556f637203386830e8648e5a5231ca8340)]:
  - assistant-stream@0.3.57
  - assistant-cloud@0.2.11
  - @assistant-ui/core@0.3.34

## 0.14.39

### Patch Changes

- [#10286](https://github.com/assistant-ui/assistant-ui/pull/10286) [`ef56dcd`](https://github.com/assistant-ui/assistant-ui/commit/ef56dcd7ef826be4d5efd5fe97a3553c339d37d1) - Show OpenAI reasoning once when `@langchain/openai` puts it in both the message content and `additional_kwargs.reasoning`. ([@clean99](https://github.com/clean99))
- Updated dependencies [[`7175a10`](https://github.com/assistant-ui/assistant-ui/commit/7175a10aca4ecd8ce97939747bdfcfe7171ba8df), [`932c1c2`](https://github.com/assistant-ui/assistant-ui/commit/932c1c23995181185b4053bb6fd90b020184df12), [`7129a47`](https://github.com/assistant-ui/assistant-ui/commit/7129a47e00a0177d6dec9a62f16e1a33c2d99c9d), [`becf077`](https://github.com/assistant-ui/assistant-ui/commit/becf0772bbb53f9a1f03b23b7eee15401c6380a9), [`154299c`](https://github.com/assistant-ui/assistant-ui/commit/154299cac40d59ffa2a35f4121e2a584d6f79f5e), [`8a8d32e`](https://github.com/assistant-ui/assistant-ui/commit/8a8d32e544dfed8988fb845b13f71ea099792ae1), [`f8da439`](https://github.com/assistant-ui/assistant-ui/commit/f8da439defda5e2c10453718f4455a9a2d787af2), [`0188f05`](https://github.com/assistant-ui/assistant-ui/commit/0188f0597a0ff7e0d65a63472efc98197dd46736), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`e12509b`](https://github.com/assistant-ui/assistant-ui/commit/e12509bde082f37562a5e575384b085a266a85e9), [`4e5de95`](https://github.com/assistant-ui/assistant-ui/commit/4e5de95d58b17b50ee55dba239c4628e148c2c4c), [`805176a`](https://github.com/assistant-ui/assistant-ui/commit/805176a223f9494fb607522fc9e344f63d78db35), [`c6388b6`](https://github.com/assistant-ui/assistant-ui/commit/c6388b6cd3ee13d18fbc9f46fcc32ed1c3014497), [`d13fa6c`](https://github.com/assistant-ui/assistant-ui/commit/d13fa6cba63829f5290a01d0e12169f66fafdf9e), [`c70a5d9`](https://github.com/assistant-ui/assistant-ui/commit/c70a5d9290a4b75fadb4d8c815586dbdcf94892b), [`aa85f00`](https://github.com/assistant-ui/assistant-ui/commit/aa85f00fae9b1db460bf2329ad188bfe152a58ed), [`ca50ff7`](https://github.com/assistant-ui/assistant-ui/commit/ca50ff7a05f976b76abf3140058f7b9027769dd5), [`73704c0`](https://github.com/assistant-ui/assistant-ui/commit/73704c0cceb31fb744a872660824eab11416b481), [`d389c28`](https://github.com/assistant-ui/assistant-ui/commit/d389c28fc6fab8d5e4d940e925d3973b5811282c), [`5829349`](https://github.com/assistant-ui/assistant-ui/commit/5829349a8cbca2b017c3af7e0b70bf90cd47a44c), [`26cde12`](https://github.com/assistant-ui/assistant-ui/commit/26cde127d6993bac8f10967b2c70f320e02213fe), [`78e2ea8`](https://github.com/assistant-ui/assistant-ui/commit/78e2ea8b02f643d1345b1444728b9484e6a333fa), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`a96e62f`](https://github.com/assistant-ui/assistant-ui/commit/a96e62f89da310602b716821dd91b9525f94cbb5), [`2dc77cf`](https://github.com/assistant-ui/assistant-ui/commit/2dc77cf77810d7d512783323989b2f2c345e032b), [`fc2572a`](https://github.com/assistant-ui/assistant-ui/commit/fc2572a90898259c3e3726e3fab1a3d61baeabc4), [`620389a`](https://github.com/assistant-ui/assistant-ui/commit/620389ad592ce9897b38b801e0e098527af6fcaf), [`4cbd354`](https://github.com/assistant-ui/assistant-ui/commit/4cbd354ad8e8eb9166af18c9d7e1cad9ee3c1b3f)]:
  - @assistant-ui/core@0.3.33
  - assistant-stream@0.3.56
  - assistant-cloud@0.2.10
  - @assistant-ui/react-langchain@0.0.40
  - @assistant-ui/store@0.3.23

## 0.14.38

### Patch Changes

- Updated dependencies [[`e0b8d19`](https://github.com/assistant-ui/assistant-ui/commit/e0b8d1905ead37a913a2161e98cdf6e9a8a91d24), [`a94e703`](https://github.com/assistant-ui/assistant-ui/commit/a94e703111de0bed074f8bb71b7ba41f753fc6b4), [`9ae7c5c`](https://github.com/assistant-ui/assistant-ui/commit/9ae7c5c6e78e1ad63eeedb6621945eee0f2651c9), [`24b84e5`](https://github.com/assistant-ui/assistant-ui/commit/24b84e51911a539b20c9f7000f64c09e6c9f253e), [`86040b7`](https://github.com/assistant-ui/assistant-ui/commit/86040b77b3a6c0929ac9ac6505d3012e8a9435e1), [`3a969f2`](https://github.com/assistant-ui/assistant-ui/commit/3a969f2c7e75b3ff73213fe54d1b09b8079fe939), [`2cbb9fb`](https://github.com/assistant-ui/assistant-ui/commit/2cbb9fbb4c620c12fa12da250c2ccbc83cee2bf9), [`b8baa3d`](https://github.com/assistant-ui/assistant-ui/commit/b8baa3d7cefca13fbe30f57562c45ee541ac8852), [`212f4ea`](https://github.com/assistant-ui/assistant-ui/commit/212f4ea5757d5870ffb3edc6598643b9ff915d56), [`46b927d`](https://github.com/assistant-ui/assistant-ui/commit/46b927d795f45361e0c29f93a29a530e20825881), [`86eb7d4`](https://github.com/assistant-ui/assistant-ui/commit/86eb7d42c396d948e0b591eb37fee94f2a6791f5), [`4079e2a`](https://github.com/assistant-ui/assistant-ui/commit/4079e2a12677fa4dd241bc2a23963b5a817b824e), [`2a09296`](https://github.com/assistant-ui/assistant-ui/commit/2a092963635f01a92127616face31e036e268537)]:
  - @assistant-ui/core@0.3.32
  - assistant-cloud@0.2.9
  - assistant-stream@0.3.55
  - @assistant-ui/react-langchain@0.0.39

## 0.14.37

### Patch Changes

- [#9928](https://github.com/assistant-ui/assistant-ui/pull/9928) [`bbbc190`](https://github.com/assistant-ui/assistant-ui/commit/bbbc1905d43dd1c2b00d8077417f097761c66ce3) - move staged messages, transcript ids, and attachments into thread state ([@okisdev](https://github.com/okisdev))

- [#10010](https://github.com/assistant-ui/assistant-ui/pull/10010) [`413b430`](https://github.com/assistant-ui/assistant-ui/commit/413b430b06979a861d1a7ce67c34ab47b900c0f7) - fix: preserve string entries in Python LangChain message content arrays, accept them during LangGraph streaming, and include them in text timing counts ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`be34094`](https://github.com/assistant-ui/assistant-ui/commit/be3409456350451ce46ce3988e47fc50f5a7811c), [`e553142`](https://github.com/assistant-ui/assistant-ui/commit/e55314209965381f6f9621418340425ff55a643f), [`770a07f`](https://github.com/assistant-ui/assistant-ui/commit/770a07f355641e8dbf7f75a9d3427b457258d188), [`dd1acfc`](https://github.com/assistant-ui/assistant-ui/commit/dd1acfc394dcf97befc52530d105e8344344564a), [`986fb1f`](https://github.com/assistant-ui/assistant-ui/commit/986fb1fff9c694e904b19d5d1dae6e77358c1fbe), [`5c27b22`](https://github.com/assistant-ui/assistant-ui/commit/5c27b2220dff039b2a74152ab62ab588265c6424), [`1ebb427`](https://github.com/assistant-ui/assistant-ui/commit/1ebb427a7dfe8cb83cc53eb7363ea675b771546a), [`50ef493`](https://github.com/assistant-ui/assistant-ui/commit/50ef493dec29cad91853eba68d29250a04abb018), [`4b231eb`](https://github.com/assistant-ui/assistant-ui/commit/4b231ebbaade388f049bbd174d792f992e32894b), [`957d4f6`](https://github.com/assistant-ui/assistant-ui/commit/957d4f62e9058c8f514aef264ca53153c1a68d4d), [`5d4eb88`](https://github.com/assistant-ui/assistant-ui/commit/5d4eb88b840017476e76ad36d6d556cb17d1785f), [`94d25fa`](https://github.com/assistant-ui/assistant-ui/commit/94d25fa1362cb685c688dbc1553f47dfd20b07bc), [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531), [`a107296`](https://github.com/assistant-ui/assistant-ui/commit/a107296e7fdfe4dd353e77eee86412ef291fbb48), [`847f621`](https://github.com/assistant-ui/assistant-ui/commit/847f6213f9a07f7ecc1c19924a049b6a05ff784b), [`a3654c6`](https://github.com/assistant-ui/assistant-ui/commit/a3654c639b51ab4384422f28ecb72c387eb2ff19), [`b6c3132`](https://github.com/assistant-ui/assistant-ui/commit/b6c313280a215a5e770c23ff0bf219969ddee2e7), [`413b430`](https://github.com/assistant-ui/assistant-ui/commit/413b430b06979a861d1a7ce67c34ab47b900c0f7), [`a2252d0`](https://github.com/assistant-ui/assistant-ui/commit/a2252d06ddc1eaa20a9bcf961edf821aeeccc65c), [`e47249d`](https://github.com/assistant-ui/assistant-ui/commit/e47249d40720e61b87eed59ae72b6bda7d1dba63), [`9835bd9`](https://github.com/assistant-ui/assistant-ui/commit/9835bd983ea917ef37c0b21496ee0ce7abd81da3), [`1b62b6b`](https://github.com/assistant-ui/assistant-ui/commit/1b62b6b894e9ff73032848598f0acb99f8748c37), [`1de233d`](https://github.com/assistant-ui/assistant-ui/commit/1de233d61b09f25f7f14df8a9211edb347559902), [`90c6405`](https://github.com/assistant-ui/assistant-ui/commit/90c640525422396297bb8312bc459898ab282ebb), [`38d43ff`](https://github.com/assistant-ui/assistant-ui/commit/38d43fff71a444ba935cc46577c72550a35573d2), [`0ba19fd`](https://github.com/assistant-ui/assistant-ui/commit/0ba19fdcb989979bf892676ab0a56a087ac24036)]:
  - @assistant-ui/core@0.3.31
  - @assistant-ui/react-langchain@0.0.38
  - assistant-cloud@0.2.8
  - assistant-stream@0.3.54

## 0.14.36

### Patch Changes

- [#9748](https://github.com/assistant-ui/assistant-ui/pull/9748) [`3326a68`](https://github.com/assistant-ui/assistant-ui/commit/3326a6864c75da7310cf69255c9b0c194941ae79) - A tool call that arrives without an id is shown as failed once its message is final, and no result is ever submitted under an id the provider did not issue. ([@okisdev](https://github.com/okisdev))

- [#9769](https://github.com/assistant-ui/assistant-ui/pull/9769) [`cd5fd6c`](https://github.com/assistant-ui/assistant-ui/commit/cd5fd6c30447fde8c8efc4b86bd2d7fb66614b9d) - A tool-call part carries `responseDeliveryStatus: "queued"` while the runtime holds its reply and has not sent it. The ADK runtime sets it on interrupt replies and tool answers held for the next turn, and LangGraph sets it on buffered tool replies, so the tool UI no longer shows them as sent. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`b78a043`](https://github.com/assistant-ui/assistant-ui/commit/b78a0436faf8361323cd2fbb23362aee65867e09), [`fe13206`](https://github.com/assistant-ui/assistant-ui/commit/fe132065dd8a887abe5984941aa59bd6b3449fc5), [`8289dd1`](https://github.com/assistant-ui/assistant-ui/commit/8289dd1947a74cf883f7dc9c0cc42d0ef94c3b85), [`e09563a`](https://github.com/assistant-ui/assistant-ui/commit/e09563a7fb7877b496478342d143c1c2820ee69e), [`b88d62d`](https://github.com/assistant-ui/assistant-ui/commit/b88d62d6d944efff99134508696ef51c922dc2ff), [`5588bfb`](https://github.com/assistant-ui/assistant-ui/commit/5588bfb975dca65f0304fe9af5f77f11837ad89e), [`d6e8a0c`](https://github.com/assistant-ui/assistant-ui/commit/d6e8a0c0753d3d8cef24a0c8e6657b7325b842ef), [`fe7179d`](https://github.com/assistant-ui/assistant-ui/commit/fe7179d24df32f94c11d9b2b16a6946c33f327d5), [`c71326f`](https://github.com/assistant-ui/assistant-ui/commit/c71326ff9c91fdf7c852a3094c24169b76f27cba), [`55d065c`](https://github.com/assistant-ui/assistant-ui/commit/55d065c8036c948b56c328cf1f780ce2f81180b8), [`61aaccf`](https://github.com/assistant-ui/assistant-ui/commit/61aaccfe1d21aa1d5f939802713aff469c8818e6), [`3326a68`](https://github.com/assistant-ui/assistant-ui/commit/3326a6864c75da7310cf69255c9b0c194941ae79), [`43c9c7c`](https://github.com/assistant-ui/assistant-ui/commit/43c9c7cc2fdbbc0f99a9fd479ed9fb24d77947f2), [`75abfbe`](https://github.com/assistant-ui/assistant-ui/commit/75abfbe3c2b16a5b372751d40c3665402bde7172), [`12dfc85`](https://github.com/assistant-ui/assistant-ui/commit/12dfc85bf0dd991c1b023c5b4b549b7494dc646f), [`1091bbc`](https://github.com/assistant-ui/assistant-ui/commit/1091bbc273c2c7d453a3f959a56209a11c43e341), [`01225b9`](https://github.com/assistant-ui/assistant-ui/commit/01225b99661556557ca4d79f2d9c43c5db3588e5), [`d2f04ca`](https://github.com/assistant-ui/assistant-ui/commit/d2f04ca1bb8a987a2510f91ebeae7dc90847334d), [`6537c5f`](https://github.com/assistant-ui/assistant-ui/commit/6537c5f02691650d8d360f92b7e5b41f55f060de), [`2217804`](https://github.com/assistant-ui/assistant-ui/commit/2217804cce3bd143689047af8ea7bee4099e9a54), [`7ba7c54`](https://github.com/assistant-ui/assistant-ui/commit/7ba7c54e66cfa58ae13a6b891b5b7a78ceacb93e), [`cd5fd6c`](https://github.com/assistant-ui/assistant-ui/commit/cd5fd6c30447fde8c8efc4b86bd2d7fb66614b9d), [`5197671`](https://github.com/assistant-ui/assistant-ui/commit/5197671ee14b965a8dd81da7f0365c31e3c4566c), [`04c5d36`](https://github.com/assistant-ui/assistant-ui/commit/04c5d36ec58f1bb5a82c414e6e7048edef88bd10)]:
  - @assistant-ui/core@0.3.29
  - assistant-stream@0.3.52
  - @assistant-ui/react-langchain@0.0.37
  - @assistant-ui/store@0.3.21

## 0.14.35

### Patch Changes

- [#9399](https://github.com/assistant-ui/assistant-ui/pull/9399) [`5860856`](https://github.com/assistant-ui/assistant-ui/commit/5860856b1f8d5cc331b880b0d83e5ee4a62dd755) - Remove optimistic messages when a stream fails before its first event. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9444](https://github.com/assistant-ui/assistant-ui/pull/9444) [`bd1b197`](https://github.com/assistant-ui/assistant-ui/commit/bd1b197c3799cbd594c3a157fe9fc781d56516b4) - fix(react-langgraph): restore chained operations and plain sends that fail before their first chunk ([@okisdev](https://github.com/okisdev))

- [#9415](https://github.com/assistant-ui/assistant-ui/pull/9415) [`ad8aa2a`](https://github.com/assistant-ui/assistant-ui/commit/ad8aa2a29b12570026c3980f33d47b94983335fb) - Restore the original thread state when an edit or reload fails before its first event. ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`1f77925`](https://github.com/assistant-ui/assistant-ui/commit/1f779252a3316df218c089e413d94548a23500bb), [`a12da09`](https://github.com/assistant-ui/assistant-ui/commit/a12da099497ce433823b7f7d7e4824ed720ee302), [`dbfdd0a`](https://github.com/assistant-ui/assistant-ui/commit/dbfdd0a8a38098a179770e00932e68a7d6f0781e), [`140988a`](https://github.com/assistant-ui/assistant-ui/commit/140988ac67450c07a9ede61978d329b6205694b5), [`f2963d3`](https://github.com/assistant-ui/assistant-ui/commit/f2963d3c121a6b2d52646b490930671eb606cb05), [`7745f91`](https://github.com/assistant-ui/assistant-ui/commit/7745f91bbd9e902d6a05431e064a66230ac51f0f), [`2bf54c5`](https://github.com/assistant-ui/assistant-ui/commit/2bf54c5a0b3c0c72eb391aa4eb9fcb90e219d1a8), [`1fb6eb0`](https://github.com/assistant-ui/assistant-ui/commit/1fb6eb0a3651066919d29c67498928d3482a6604), [`8cb0b97`](https://github.com/assistant-ui/assistant-ui/commit/8cb0b97c36b596bacab615e373dc1c4a25aed0ea), [`6c7c7b2`](https://github.com/assistant-ui/assistant-ui/commit/6c7c7b203f63e22c36c20f62cdb0cc49e800191c), [`de2f5a9`](https://github.com/assistant-ui/assistant-ui/commit/de2f5a9a2753c8174e4f5aa9723bf397fa7d22e5), [`c31385e`](https://github.com/assistant-ui/assistant-ui/commit/c31385ee05068eaa539d10e3f7e5d4b8b5c396ef), [`d02fac2`](https://github.com/assistant-ui/assistant-ui/commit/d02fac23b0c846a35f867739b1a95fb4134c6eed), [`05462a5`](https://github.com/assistant-ui/assistant-ui/commit/05462a5b9d10955f4520619f192e2378a81bfcb5), [`2627294`](https://github.com/assistant-ui/assistant-ui/commit/26272942320a4d99c070010ba8eaa46c75d3e99f), [`fdbf0a2`](https://github.com/assistant-ui/assistant-ui/commit/fdbf0a2cdaa11dcfd330db525366f2f44330060e), [`7bff761`](https://github.com/assistant-ui/assistant-ui/commit/7bff761a8d2837f05ce41ca54ef8c471af03be6c), [`7139acd`](https://github.com/assistant-ui/assistant-ui/commit/7139acd83b9c4f6b1a05b2e845bdc24e09b8cbb4), [`2091bcf`](https://github.com/assistant-ui/assistant-ui/commit/2091bcf2222a5ea4aff9edb40ef329aaae7180b6), [`7f3d804`](https://github.com/assistant-ui/assistant-ui/commit/7f3d804db84f09c7f8309ef012d8aeaa59fb3505)]:
  - @assistant-ui/core@0.3.28
  - @assistant-ui/store@0.3.20
  - assistant-stream@0.3.51

## 0.14.34

### Patch Changes

- [#8294](https://github.com/assistant-ui/assistant-ui/pull/8294) [`c419c1e`](https://github.com/assistant-ui/assistant-ui/commit/c419c1eececb991f601b55acf95daee18fe131ca) - Ignore client tool results for calls already cancelled by a queued user turn. ([@rupic-app](https://github.com/apps/rupic-app))

- [#7275](https://github.com/assistant-ui/assistant-ui/pull/7275) [`d19b547`](https://github.com/assistant-ui/assistant-ui/commit/d19b547df04e485f29b4e7bf881212e971cfbb09) - fix: isolate Cloud attachment URLs and message mappings by account or workspace scope. ([@Kinfe123](https://github.com/Kinfe123))

- [#9082](https://github.com/assistant-ui/assistant-ui/pull/9082) [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20) - feat: mark every experimental API `@deprecated Experimental since <date>`, so editors strike it through as experimental rather than scheduled for removal; `@typescript-eslint/no-deprecated` reports these APIs too ([@okisdev](https://github.com/okisdev))

- [#7909](https://github.com/assistant-ui/assistant-ui/pull/7909) [`9d4df8b`](https://github.com/assistant-ui/assistant-ui/commit/9d4df8b967c936e53877e6b2398af5047afe9199) - fix(react-langchain): convert LangChain standard multimodal content blocks ([@Kinfe123](https://github.com/Kinfe123))
  
  `convertLangChainContentBlock` only understood the legacy data content blocks
  (`mime_type` plus a `source_type` discriminator), so a message carrying the
  standard `image`, `video`, `audio`, `file` or `text-plain` blocks that
  `@langchain/core` v1 emits lost its payload: an `image` block was dropped
  entirely, a `file` block reported `application/octet-stream` because `mimeType`
  was never read, and a url-referenced block converted to a file part with no
  data. Both vocabularies now resolve through one media block arm, and a block
  that carries no representable payload is reported as an unrepresentable
  message part in development instead of vanishing.

- [#8284](https://github.com/assistant-ui/assistant-ui/pull/8284) [`49d6ad9`](https://github.com/assistant-ui/assistant-ui/commit/49d6ad95ce2607b3d57d2462d1b18cf67d30aef7) - fix(react-langgraph): stop the active run when a message is edited or reloaded, keep the thread running while the checkpoint is looked up, show the edited message during the lookup, and restore the previous thread if Stop cancels an edit or reload before it is sent ([@samdickson22](https://github.com/samdickson22))

- [#8598](https://github.com/assistant-ui/assistant-ui/pull/8598) [`f60aeb4`](https://github.com/assistant-ui/assistant-ui/commit/f60aeb4166ce6f00a1b5bfc32134ecd3659ec1cf) - fix(react-langgraph): hold frontend tool results until the run that emitted their calls ends, so the graph resumes once with every result in call order ([@KaiyiQuan](https://github.com/KaiyiQuan))

- [#8880](https://github.com/assistant-ui/assistant-ui/pull/8880) [`5a63b97`](https://github.com/assistant-ui/assistant-ui/commit/5a63b970c08d167e80e403af8a642c70d3448fd4) - share `normalizeToolCallArgs` through the langchain converter seam instead of a langgraph copy ([@okisdev](https://github.com/okisdev))

- [#8141](https://github.com/assistant-ui/assistant-ui/pull/8141) [`9639fd2`](https://github.com/assistant-ui/assistant-ui/commit/9639fd2b097e41b6db00733930b126a6ca119aff) - fix: skip null and unnamed tool call entries instead of crashing the thread ([@samdickson22](https://github.com/samdickson22))

- [#9152](https://github.com/assistant-ui/assistant-ui/pull/9152) [`b051632`](https://github.com/assistant-ui/assistant-ui/commit/b0516326fb6ac09a300f674b3bf77a4000323c73) - refactor(react-langgraph): hold run ownership in a thread controller with a pure reducer ([@okisdev](https://github.com/okisdev))

- [#8853](https://github.com/assistant-ui/assistant-ui/pull/8853) [`ee517fb`](https://github.com/assistant-ui/assistant-ui/commit/ee517fbcef3e9b37f4653ef50825e519f4faee4c) - Share resumable partial-JSON parsing across stream runtimes. ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`3ad209c`](https://github.com/assistant-ui/assistant-ui/commit/3ad209c9b1692dcaa3fcfb4d12130b318ca566eb), [`fc73a27`](https://github.com/assistant-ui/assistant-ui/commit/fc73a27c08a7826000bd30950df9dc664a9b5d59), [`5a67c85`](https://github.com/assistant-ui/assistant-ui/commit/5a67c85eea29c83321f6c38e80015be75bb6ef83), [`e45b97b`](https://github.com/assistant-ui/assistant-ui/commit/e45b97bd542c7b32a036dc2d1814fafe6f615010), [`c2b93b1`](https://github.com/assistant-ui/assistant-ui/commit/c2b93b16138168fac7e9887fda19e917928cf10c), [`9201447`](https://github.com/assistant-ui/assistant-ui/commit/9201447608271c64a8a9ca66c69e81d27a1d9fab), [`7e78ca4`](https://github.com/assistant-ui/assistant-ui/commit/7e78ca4e54d6cd506501a891f6401975069be3ff), [`2e5432f`](https://github.com/assistant-ui/assistant-ui/commit/2e5432ff8c642619fe466a305be1ec7d505cd86c), [`840ac3a`](https://github.com/assistant-ui/assistant-ui/commit/840ac3aab6ea4cb5a2fede34361fa5c1fe2b26b3), [`20f0e5b`](https://github.com/assistant-ui/assistant-ui/commit/20f0e5bcbef2e5d6108e997356b43dca9b8b762e), [`14ceafa`](https://github.com/assistant-ui/assistant-ui/commit/14ceafa2991c3a06fa3d4bfb1598dffbfad326ee), [`3baba6f`](https://github.com/assistant-ui/assistant-ui/commit/3baba6ff90e817b465e654459fc6554af5ad9e78), [`7855706`](https://github.com/assistant-ui/assistant-ui/commit/78557063f8b70c540ca0b1e07eca5cc4fe0216d7), [`d40092c`](https://github.com/assistant-ui/assistant-ui/commit/d40092ccf71c189573833a4e6d83a15e643b8c08), [`a32e7a8`](https://github.com/assistant-ui/assistant-ui/commit/a32e7a8d41a3f089e76a0daea1c3942c8d3436a5), [`1002313`](https://github.com/assistant-ui/assistant-ui/commit/1002313491c5d76e6d4d867da3d6d3b016e57edf), [`606bc2d`](https://github.com/assistant-ui/assistant-ui/commit/606bc2d5027ed16b1108bdee6d0908a34ff0d4cd), [`7886e77`](https://github.com/assistant-ui/assistant-ui/commit/7886e7773c08cf2ab25f910a5204989e9a742de3), [`34fa2b6`](https://github.com/assistant-ui/assistant-ui/commit/34fa2b6bd34637b2c9e0c5d5c5c2c1abeee2652c), [`d19b547`](https://github.com/assistant-ui/assistant-ui/commit/d19b547df04e485f29b4e7bf881212e971cfbb09), [`3926f8f`](https://github.com/assistant-ui/assistant-ui/commit/3926f8fdb9367ad27240c9990e89089eb5b5eee9), [`c5a635a`](https://github.com/assistant-ui/assistant-ui/commit/c5a635a92f5d8335888714e245b09641cbeae0bd), [`4fbf441`](https://github.com/assistant-ui/assistant-ui/commit/4fbf441aa96591c1d2c20dd8a404b9aa7cef93a0), [`dc72a0e`](https://github.com/assistant-ui/assistant-ui/commit/dc72a0ea9d9bce0cfb694ce8addc2815408b1b7f), [`be19872`](https://github.com/assistant-ui/assistant-ui/commit/be198727883f9dc04dd58027451c82c0fb5128cb), [`40da737`](https://github.com/assistant-ui/assistant-ui/commit/40da737346c8cf1bd444aebfddcb6364f18129ac), [`2252059`](https://github.com/assistant-ui/assistant-ui/commit/2252059cee96c0af37934c0e16867f2de56b327c), [`2abd1e0`](https://github.com/assistant-ui/assistant-ui/commit/2abd1e03ce2a328f16422e866b97d2ce395aa129), [`2ed2043`](https://github.com/assistant-ui/assistant-ui/commit/2ed20432b5b1a13a7a8671eddc86f4d8ebfd0f68), [`987ffe1`](https://github.com/assistant-ui/assistant-ui/commit/987ffe1997d46ad458e86f496bc55892078dff6d), [`3ffa474`](https://github.com/assistant-ui/assistant-ui/commit/3ffa474aab1ac2e9d331921bbb6a27deb0a67f46), [`5bb65a3`](https://github.com/assistant-ui/assistant-ui/commit/5bb65a3efe68fafb0d3ae4a97255bc7b8f235cf6), [`836432d`](https://github.com/assistant-ui/assistant-ui/commit/836432d3d7182a9f05a506f1c5a88f8ed318f2b0), [`93d04cb`](https://github.com/assistant-ui/assistant-ui/commit/93d04cb3b45f42038dafc3dcf950660a43cae73d), [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20), [`59d42c1`](https://github.com/assistant-ui/assistant-ui/commit/59d42c1839b114013e4b06365176b0b2536767d1), [`ca4ec1f`](https://github.com/assistant-ui/assistant-ui/commit/ca4ec1f5a48671e32db08edc5e2855542bac0080), [`184b083`](https://github.com/assistant-ui/assistant-ui/commit/184b0838d6465fc5802fd2fb90636b6acde66978), [`8a21038`](https://github.com/assistant-ui/assistant-ui/commit/8a210385ff0dfe05632e897a0c408786b0ba76ea), [`7321036`](https://github.com/assistant-ui/assistant-ui/commit/73210363d24da98eb851c622cd85adbc801ea4cd), [`bf65f81`](https://github.com/assistant-ui/assistant-ui/commit/bf65f81c17f76acfd2ab4cb6be3a1a28653602d0), [`4d5070d`](https://github.com/assistant-ui/assistant-ui/commit/4d5070de6646c8a64a20060097e2088dee860dbe), [`3ef6e7c`](https://github.com/assistant-ui/assistant-ui/commit/3ef6e7cf474865197c0c0a7ced894ff714b8ddbc), [`9125e30`](https://github.com/assistant-ui/assistant-ui/commit/9125e302f47c2cd62e4f39752f913e6bc0287abf), [`4ac25b9`](https://github.com/assistant-ui/assistant-ui/commit/4ac25b9a8cff8857b8b74667e8ff488e9faed00d), [`23a4677`](https://github.com/assistant-ui/assistant-ui/commit/23a46773dded58605188a61779011a79eb36842e), [`7aa5bdd`](https://github.com/assistant-ui/assistant-ui/commit/7aa5bdd2a6b5588f2d5610e4ddd397f975f02235), [`afe32c6`](https://github.com/assistant-ui/assistant-ui/commit/afe32c68cb9ab0e3e4360f6ff40b523ccca431ee), [`01ac83d`](https://github.com/assistant-ui/assistant-ui/commit/01ac83dff50e16959ebf16556db43464e7a82ea4), [`30c2480`](https://github.com/assistant-ui/assistant-ui/commit/30c2480c3ccf3771bbcd04f89c1cc518b2794409), [`ef5a1e2`](https://github.com/assistant-ui/assistant-ui/commit/ef5a1e2d8ea46e21c73d804eaa244447e6ba2ef2), [`5a09ea3`](https://github.com/assistant-ui/assistant-ui/commit/5a09ea34f77fc68a390bdfb00f5e45ea9f306fa9), [`b578c02`](https://github.com/assistant-ui/assistant-ui/commit/b578c02b71bf4a003472fd4f9e5facd92d8e9deb), [`2987ae7`](https://github.com/assistant-ui/assistant-ui/commit/2987ae7968e7392ecc718857a6c2c06bbcf49103), [`fa4953c`](https://github.com/assistant-ui/assistant-ui/commit/fa4953c1f12831c491bbeaaac3a1dfa7e3bc2bbb), [`1f79263`](https://github.com/assistant-ui/assistant-ui/commit/1f79263d569551ab36ac429af21522109575cc97), [`9d4df8b`](https://github.com/assistant-ui/assistant-ui/commit/9d4df8b967c936e53877e6b2398af5047afe9199), [`5a63b97`](https://github.com/assistant-ui/assistant-ui/commit/5a63b970c08d167e80e403af8a642c70d3448fd4), [`4709edf`](https://github.com/assistant-ui/assistant-ui/commit/4709edf67949cb8fbb7b6ca04b976625bc91b58c), [`820ab5f`](https://github.com/assistant-ui/assistant-ui/commit/820ab5f9e043e3b7dd80eb8b8ee06382eb3ad08f), [`63df0e4`](https://github.com/assistant-ui/assistant-ui/commit/63df0e4633c8025856f23fb75bff18bdbaab5432), [`2307752`](https://github.com/assistant-ui/assistant-ui/commit/230775219ecd59fdee3fe93932c2c7411c57ebee), [`5bd5de3`](https://github.com/assistant-ui/assistant-ui/commit/5bd5de312f96c0f9340e5389276af94df7e59da5), [`b03f90e`](https://github.com/assistant-ui/assistant-ui/commit/b03f90e03db52d3b3cf6a4124cb92f9892c548f7), [`8c32dea`](https://github.com/assistant-ui/assistant-ui/commit/8c32deae521d9e518146a04fea3a03f8d0c7f349), [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5), [`f6d1489`](https://github.com/assistant-ui/assistant-ui/commit/f6d1489746f63fb20e19940a01194a524776e1a6), [`b4b56fe`](https://github.com/assistant-ui/assistant-ui/commit/b4b56fecbb8b0466bcb547fb38df3978282d11ac), [`a6ca3f9`](https://github.com/assistant-ui/assistant-ui/commit/a6ca3f94389e4f60eaae4faf59af0fb289553297), [`7f7d512`](https://github.com/assistant-ui/assistant-ui/commit/7f7d512fa2ac14dcdaf97184d706b0ac7351894e), [`0d74a05`](https://github.com/assistant-ui/assistant-ui/commit/0d74a05458a9e484e5bcb8feae78b7d11f8279ce), [`1cabbbd`](https://github.com/assistant-ui/assistant-ui/commit/1cabbbdc49a32a7c148f1593a6a5183836bb0ce3), [`9121416`](https://github.com/assistant-ui/assistant-ui/commit/9121416f70e5fed68eaf7f8922a726e289e98aa5), [`429a26d`](https://github.com/assistant-ui/assistant-ui/commit/429a26dd165a3a32d98d1fb017cc3a6e6840b7e1), [`2356e80`](https://github.com/assistant-ui/assistant-ui/commit/2356e80a69a16ccb86ea6b78ca317a73e7533894), [`194c0e2`](https://github.com/assistant-ui/assistant-ui/commit/194c0e2ceb703f6ca6d74d4e9868aea3e8235dcb), [`fae89b1`](https://github.com/assistant-ui/assistant-ui/commit/fae89b10a6266afc195e94d502ef102d3fb69bce), [`708bf2c`](https://github.com/assistant-ui/assistant-ui/commit/708bf2c026bdce17b4586f8e675c2a653cbab7dd), [`4b44723`](https://github.com/assistant-ui/assistant-ui/commit/4b447235d0662bdfb44896c086dc7a06edd020c2), [`92e7ab1`](https://github.com/assistant-ui/assistant-ui/commit/92e7ab1d0a22e6a60eec8a742eec64b79107a8f6), [`a1caaa8`](https://github.com/assistant-ui/assistant-ui/commit/a1caaa8e0675b37b543ab8201ceecae31100b868), [`ee517fb`](https://github.com/assistant-ui/assistant-ui/commit/ee517fbcef3e9b37f4653ef50825e519f4faee4c), [`7842639`](https://github.com/assistant-ui/assistant-ui/commit/78426392ef7d5b4bbced8958dabdccc2e617ef1b), [`116424f`](https://github.com/assistant-ui/assistant-ui/commit/116424ff9e2b682ec4687aa3bc4e7597b611b1d8), [`399621e`](https://github.com/assistant-ui/assistant-ui/commit/399621ec993a85cf41e07970895d7305740d6394), [`79867bd`](https://github.com/assistant-ui/assistant-ui/commit/79867bdfe08cb4cf7af43167b806ad1f1a2f474b), [`f306b40`](https://github.com/assistant-ui/assistant-ui/commit/f306b40286c16253c60c68007b5cb6411ed22816), [`081a239`](https://github.com/assistant-ui/assistant-ui/commit/081a23960a018742e6b48a0742728518a49050a5), [`542d871`](https://github.com/assistant-ui/assistant-ui/commit/542d8710c360676d6ba6d96bac5474386a46e6a2), [`0967886`](https://github.com/assistant-ui/assistant-ui/commit/0967886430543d461bf34d0a226d7913229ddcef), [`e7534a2`](https://github.com/assistant-ui/assistant-ui/commit/e7534a21f8b1437790c9d17e07ffc4434cce7079), [`361d590`](https://github.com/assistant-ui/assistant-ui/commit/361d5903914034edd4639490557bc00afd846250), [`c04f09d`](https://github.com/assistant-ui/assistant-ui/commit/c04f09d7cd369464f648330f5e7c20883d0ab635), [`efb83eb`](https://github.com/assistant-ui/assistant-ui/commit/efb83eb7775770072ece4a3e72f6bf0760a994a0), [`1cd8911`](https://github.com/assistant-ui/assistant-ui/commit/1cd8911f5d0ff647b04330d5d75f6b3c1ce70fc1), [`79e9a5a`](https://github.com/assistant-ui/assistant-ui/commit/79e9a5a91970117e7130300729b71296cead63df), [`9aff121`](https://github.com/assistant-ui/assistant-ui/commit/9aff121ab1581f9213fdbb7cb87f97a2369d5e5c), [`0d72f48`](https://github.com/assistant-ui/assistant-ui/commit/0d72f4852980f8a98118753b3bcca053eca75643), [`e79cdd4`](https://github.com/assistant-ui/assistant-ui/commit/e79cdd4490ebd3909d5ce90ab08b156e05f9f722), [`01b5e06`](https://github.com/assistant-ui/assistant-ui/commit/01b5e0692ccfc20200a775dcab31fd5b8efb208e), [`06c3fef`](https://github.com/assistant-ui/assistant-ui/commit/06c3fef03d5c1cbcc5c175c7ef2b6e5752e927c5), [`41344cb`](https://github.com/assistant-ui/assistant-ui/commit/41344cba68efe187ec81c02006d50fc6bc833abb), [`cebaed5`](https://github.com/assistant-ui/assistant-ui/commit/cebaed504eee8dbddb1da185af15ebc05f772a0f), [`2a1a788`](https://github.com/assistant-ui/assistant-ui/commit/2a1a7888876a89b483732544da6cf235299183ad), [`e8620c1`](https://github.com/assistant-ui/assistant-ui/commit/e8620c1e8af8d8de20e9fa9919e64995559d9450), [`b9a5d38`](https://github.com/assistant-ui/assistant-ui/commit/b9a5d38e6e8b675e60b57a99f7095dafa48e8f5e), [`3b7b337`](https://github.com/assistant-ui/assistant-ui/commit/3b7b3379441cc883dbf15e6caa71adfdbd498472), [`cb20f13`](https://github.com/assistant-ui/assistant-ui/commit/cb20f136ab7b4af55ac90ac86f09cca566a67b36), [`1d550c0`](https://github.com/assistant-ui/assistant-ui/commit/1d550c0b1c396222890958eb005302fe28f6dadd), [`9dfd037`](https://github.com/assistant-ui/assistant-ui/commit/9dfd03721d9643cb532d29fba69b3b24d8a464f0), [`ef87d70`](https://github.com/assistant-ui/assistant-ui/commit/ef87d704fa7372c22eacb1e78fba9f742d5af8fe), [`4f2ad45`](https://github.com/assistant-ui/assistant-ui/commit/4f2ad45fb5cc48cd4158f6041edf7967664a19c0), [`dc72a0e`](https://github.com/assistant-ui/assistant-ui/commit/dc72a0ea9d9bce0cfb694ce8addc2815408b1b7f), [`df2ab0a`](https://github.com/assistant-ui/assistant-ui/commit/df2ab0a7ebac27430926d6fbb56a97eeb0206faf), [`8831c76`](https://github.com/assistant-ui/assistant-ui/commit/8831c76821cdcf0e8b5f1d4c562640a33056442d), [`2d37f82`](https://github.com/assistant-ui/assistant-ui/commit/2d37f82a1c7efaef5fef55e0897de9580fdf81e3), [`2bc6e49`](https://github.com/assistant-ui/assistant-ui/commit/2bc6e4927f494c8023daa782d979124990a65f66), [`b257f49`](https://github.com/assistant-ui/assistant-ui/commit/b257f49e051a381031218325d9203c84b215e1ff), [`7a3e496`](https://github.com/assistant-ui/assistant-ui/commit/7a3e4966ae50d181a58a73ccb138af8ebee038bf)]:
  - @assistant-ui/store@0.3.18
  - @assistant-ui/core@0.3.25
  - assistant-cloud@0.2.6
  - assistant-stream@0.3.49
  - @assistant-ui/react-langchain@0.0.36

## 0.14.33

### Patch Changes

- [#7166](https://github.com/assistant-ui/assistant-ui/pull/7166) [`e06ee66`](https://github.com/assistant-ui/assistant-ui/commit/e06ee66081faa29368f2699cfad70d1d9a5859a6) - fix: parse streamed LangGraph tool arguments incrementally instead of reparsing the complete prefix for every delta ([@Kinfe123](https://github.com/Kinfe123))

- [#7155](https://github.com/assistant-ui/assistant-ui/pull/7155) [`5484ca4`](https://github.com/assistant-ui/assistant-ui/commit/5484ca42d6bb6a0202997de98da61b59b4888975) - feat: support message-scoped converter metadata invalidation ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`c883dc0`](https://github.com/assistant-ui/assistant-ui/commit/c883dc0a7283e9c97e2887eb49178d5d8714c10b), [`fd444e4`](https://github.com/assistant-ui/assistant-ui/commit/fd444e4e94c4b49aba0ad734e0f8a0a3cde1bb22), [`64277e2`](https://github.com/assistant-ui/assistant-ui/commit/64277e2781ac0b65eb34b45bf0fad1f371e7b2d7), [`791d240`](https://github.com/assistant-ui/assistant-ui/commit/791d240209aa5e270a785260cab127b965f0500f), [`ed84b12`](https://github.com/assistant-ui/assistant-ui/commit/ed84b12cdb12cbe3c265ecf64def460f8f7fb6fe), [`2bc1edb`](https://github.com/assistant-ui/assistant-ui/commit/2bc1edb8c84c56d8dbe296c7161ca3dcb5a972b7), [`0284a07`](https://github.com/assistant-ui/assistant-ui/commit/0284a07bec29c6c8651ffb231ebda309368ef50b), [`5484ca4`](https://github.com/assistant-ui/assistant-ui/commit/5484ca42d6bb6a0202997de98da61b59b4888975), [`ec48da2`](https://github.com/assistant-ui/assistant-ui/commit/ec48da206fc4d9e7c991a06d91f7c224aa1e3089), [`46133cd`](https://github.com/assistant-ui/assistant-ui/commit/46133cdbc759c711b0d217a1aa70e65224c78386), [`3effee5`](https://github.com/assistant-ui/assistant-ui/commit/3effee567af36c5aaac45c4fb4373da3f2516811), [`451a76c`](https://github.com/assistant-ui/assistant-ui/commit/451a76c08cd67311eed08102e923fa83f45c4f5e), [`16439da`](https://github.com/assistant-ui/assistant-ui/commit/16439da6329f765f62e9977da5a3b105a7a3c0ac), [`1f77d04`](https://github.com/assistant-ui/assistant-ui/commit/1f77d04435f71476172a6d1ffca871da1a0c933a), [`aecb5eb`](https://github.com/assistant-ui/assistant-ui/commit/aecb5eb749e915920682bdcffddc54668f911aab), [`77a98c1`](https://github.com/assistant-ui/assistant-ui/commit/77a98c1ff8943822b4d6dec84e927f3b85a37956)]:
  - @assistant-ui/core@0.3.24
  - assistant-stream@0.3.48
  - @assistant-ui/react-langchain@0.0.35

## 0.14.32

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#8334](https://github.com/assistant-ui/assistant-ui/pull/8334) [`2f763cd`](https://github.com/assistant-ui/assistant-ui/commit/2f763cd170f9ee3c520384b37e0d48574f95b6ad) - fix: stop sending a cancellation without a `tool_call_id` for a pending tool call that has no id, which the graph rejects ([@samdickson22](https://github.com/samdickson22))

- [#8335](https://github.com/assistant-ui/assistant-ui/pull/8335) [`30b6fc8`](https://github.com/assistant-ui/assistant-ui/commit/30b6fc8c1a885db7430693ea4e8debe38e6e43c1) - fix: skip a null entry in an AI message's `tool_call_chunks` instead of throwing and dropping the reply, both while a chunk streams and when the message is converted ([@samdickson22](https://github.com/samdickson22))

- [#8702](https://github.com/assistant-ui/assistant-ui/pull/8702) [`351b8cd`](https://github.com/assistant-ui/assistant-ui/commit/351b8cd2fac54ea56f123404b2e7efa4a27f8bfd) - fix: the remaining runtime hooks keep their thread loads, runs, queued messages, subagent transcripts and event streams across a fast refresh or a StrictMode replay instead of tearing them down ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`f7eae39`](https://github.com/assistant-ui/assistant-ui/commit/f7eae391102fb59f060ff6fdfe00064f7f75d71c), [`63233dc`](https://github.com/assistant-ui/assistant-ui/commit/63233dc0b7dc53950c1bd44b3ae7d329148f3afc), [`241b5f1`](https://github.com/assistant-ui/assistant-ui/commit/241b5f19ffdad8c4f1b5904aaf7669ca51c2b98a), [`5b65868`](https://github.com/assistant-ui/assistant-ui/commit/5b65868690ca9b20b1d7b98291f71668f3a2b8cd), [`6b7df95`](https://github.com/assistant-ui/assistant-ui/commit/6b7df959b3429715b98a30374c9d1e6685c87cbd), [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9), [`c8b823c`](https://github.com/assistant-ui/assistant-ui/commit/c8b823c56648747b47bedafe7742011d06c3a91f), [`2f763cd`](https://github.com/assistant-ui/assistant-ui/commit/2f763cd170f9ee3c520384b37e0d48574f95b6ad), [`351b8cd`](https://github.com/assistant-ui/assistant-ui/commit/351b8cd2fac54ea56f123404b2e7efa4a27f8bfd), [`d33ad09`](https://github.com/assistant-ui/assistant-ui/commit/d33ad09c2c328252d94c111672356704a1515abc), [`4290eac`](https://github.com/assistant-ui/assistant-ui/commit/4290eac87d98fd96ce0a16fd078c0f72b860f0d4)]:
  - @assistant-ui/core@0.3.23
  - assistant-stream@0.3.47
  - assistant-cloud@0.2.5
  - @assistant-ui/react-langchain@0.0.34
  - @assistant-ui/store@0.3.17

## 0.14.31

### Patch Changes

- [#8396](https://github.com/assistant-ui/assistant-ui/pull/8396) [`f33116d`](https://github.com/assistant-ui/assistant-ui/commit/f33116d822a7b7679a9b2b2371e412dbea48de4d) - fix: reload LangGraph threads with the latest committed load callback ([@Kinfe123](https://github.com/Kinfe123))

- [#8370](https://github.com/assistant-ui/assistant-ui/pull/8370) [`3069887`](https://github.com/assistant-ui/assistant-ui/commit/3069887d63bf5eef897f3284e917f0c86f846efe) - fix: resume the graph after a frontend tool result when the same AI message also has a tool call without an id, which used to hold the result back forever ([@samdickson22](https://github.com/samdickson22))

- [#8370](https://github.com/assistant-ui/assistant-ui/pull/8370) [`3069887`](https://github.com/assistant-ui/assistant-ui/commit/3069887d63bf5eef897f3284e917f0c86f846efe) - fix: skip null `tool_calls` entries in the runtime's run bookkeeping, its pending tool call scan and `appendLangChainChunk`'s message merging instead of throwing on them ([@samdickson22](https://github.com/samdickson22))

- [#8518](https://github.com/assistant-ui/assistant-ui/pull/8518) [`e73db99`](https://github.com/assistant-ui/assistant-ui/commit/e73db990bfb860f428da6b5979f07ef416ab3fd4) - fix: runtime hooks keep their clients, runs, streams, queued sends and pending history copies across a fast refresh or a StrictMode replay instead of rebuilding or tearing them down ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`2e066e2`](https://github.com/assistant-ui/assistant-ui/commit/2e066e20ef116f234e10aa8ae42181c8130bc595), [`f77dbea`](https://github.com/assistant-ui/assistant-ui/commit/f77dbeafd3b0dfb4aaf7c440ec35a0e46f39014d), [`98f3dbd`](https://github.com/assistant-ui/assistant-ui/commit/98f3dbd5133e6679e96f65a1b1ee6268eecf8469), [`7a41e54`](https://github.com/assistant-ui/assistant-ui/commit/7a41e5435d11bbe0d9e5b2e7c377e50091aa0a71), [`f054d07`](https://github.com/assistant-ui/assistant-ui/commit/f054d07e8ad26a5fdc339d61b946a813ec6400b4), [`b1a3211`](https://github.com/assistant-ui/assistant-ui/commit/b1a32114e94dbe60decea1590b9f4acb011fc721), [`ce5b7ed`](https://github.com/assistant-ui/assistant-ui/commit/ce5b7ed5e07bd2a26c9e30e02455b9749c31ae53), [`d7d3d2e`](https://github.com/assistant-ui/assistant-ui/commit/d7d3d2e2e2f76c5f3c64f113c450894d919c70d8), [`bb6122a`](https://github.com/assistant-ui/assistant-ui/commit/bb6122a3419f3161ba24139605b6058485d513e7), [`cec9fd4`](https://github.com/assistant-ui/assistant-ui/commit/cec9fd4bf1d17aeff969f5ff57e4c5b34ea3ea61), [`ac91c4c`](https://github.com/assistant-ui/assistant-ui/commit/ac91c4c9a81dfb9a8fee608cdab591ea2b61842d), [`f0a0488`](https://github.com/assistant-ui/assistant-ui/commit/f0a0488b859f946c75aea6a11b601ea0d57db6a9), [`c66cc10`](https://github.com/assistant-ui/assistant-ui/commit/c66cc1048a47433fd5277a8a40cc666cad25a5f6), [`c978a22`](https://github.com/assistant-ui/assistant-ui/commit/c978a22899fe4bca2f8a899c967cc771c468d772), [`038cd9f`](https://github.com/assistant-ui/assistant-ui/commit/038cd9f82b418afe9e6d0080648738f78586fbca), [`fa460c6`](https://github.com/assistant-ui/assistant-ui/commit/fa460c6b3f541b67b84057017cc5844822770d46), [`5df393f`](https://github.com/assistant-ui/assistant-ui/commit/5df393f0bbd84cd2a73731d60d2e973d991cbd27), [`9eba158`](https://github.com/assistant-ui/assistant-ui/commit/9eba158fb89f90ea04f8d5ab50521b4995a57f9a), [`e72ac92`](https://github.com/assistant-ui/assistant-ui/commit/e72ac92e97194a40829406c64105b65a04425667), [`1e9493f`](https://github.com/assistant-ui/assistant-ui/commit/1e9493f6d2c09fe29f191a50aa51d82ec81dc925), [`f6374de`](https://github.com/assistant-ui/assistant-ui/commit/f6374de43f48623bee033674c9b2082432110269), [`cf19d4b`](https://github.com/assistant-ui/assistant-ui/commit/cf19d4b5b752a5704e9602e528bcacbd475463dd), [`d7d3d2e`](https://github.com/assistant-ui/assistant-ui/commit/d7d3d2e2e2f76c5f3c64f113c450894d919c70d8), [`e79b815`](https://github.com/assistant-ui/assistant-ui/commit/e79b8157d6242c690f99be4ecd8bdd8a54dea7b9), [`1b49876`](https://github.com/assistant-ui/assistant-ui/commit/1b4987679015b542ccd20460a6d8b6b3f55841a8), [`e971918`](https://github.com/assistant-ui/assistant-ui/commit/e97191896249681cf1dc599bb81f611e4ebc88cc), [`73c7de7`](https://github.com/assistant-ui/assistant-ui/commit/73c7de74a56af8ec0acb4fa304019868b077b5b0), [`fda7946`](https://github.com/assistant-ui/assistant-ui/commit/fda79463beaaccbe26d220bab2f47a1a634de699), [`a5208c1`](https://github.com/assistant-ui/assistant-ui/commit/a5208c148c6a005e510f4d5051467a56ce456981), [`2b6597a`](https://github.com/assistant-ui/assistant-ui/commit/2b6597aa15f5b43978a287f9bb5f90547eca7110), [`e73db99`](https://github.com/assistant-ui/assistant-ui/commit/e73db990bfb860f428da6b5979f07ef416ab3fd4), [`a4f6ce9`](https://github.com/assistant-ui/assistant-ui/commit/a4f6ce9a642aef81fbbc965b2c5051e4ab8e903f), [`c980b36`](https://github.com/assistant-ui/assistant-ui/commit/c980b36c33a0b8c384184eded99acc46122484e3), [`fd28612`](https://github.com/assistant-ui/assistant-ui/commit/fd2861260f93695c75392764a15faaa2818e00bc), [`9946dc1`](https://github.com/assistant-ui/assistant-ui/commit/9946dc1f2bc9b8baebccf5f172a31868c5aa20f9), [`3e33ac2`](https://github.com/assistant-ui/assistant-ui/commit/3e33ac2317ec86eed9251ce133cd9d6a38ec8c22)]:
  - @assistant-ui/store@0.3.16
  - @assistant-ui/core@0.3.22
  - assistant-stream@0.3.46
  - assistant-cloud@0.2.4

## 0.14.30

### Patch Changes

- [#7715](https://github.com/assistant-ui/assistant-ui/pull/7715) [`cb94bbc`](https://github.com/assistant-ui/assistant-ui/commit/cb94bbc36ae582a68c1d1798e538ec0ff0e98662) - fix: normalize malformed LangGraph tool arguments during conversion ([@Kinfe123](https://github.com/Kinfe123))

- [#7993](https://github.com/assistant-ui/assistant-ui/pull/7993) [`a0990ea`](https://github.com/assistant-ui/assistant-ui/commit/a0990eaf1cd6464e53534cbbb1e6605fa6c1f04d) - fix: coerce malformed LangChain tool-call args to an empty object ([@Kinfe123](https://github.com/Kinfe123))

- [#7990](https://github.com/assistant-ui/assistant-ui/pull/7990) [`e35f4af`](https://github.com/assistant-ui/assistant-ui/commit/e35f4af2912c5a982bbc24dde0598c9c12fbea06) - fix: synthesize a computer_call id when the provider omits call_id ([@Kinfe123](https://github.com/Kinfe123))

- [#7951](https://github.com/assistant-ui/assistant-ui/pull/7951) [`955fa94`](https://github.com/assistant-ui/assistant-ui/commit/955fa9449d8f03639c372d1bdfdfffd9ff197b83) - feat(react-langgraph): keep finalized voice transcripts in the thread and send them to the graph with the next run, which writes them to the thread state; `@assistant-ui/react-langchain/converter` gains `getMessageModality`, which reads the `additional_kwargs.modality` a transcript carries ([@okisdev](https://github.com/okisdev))

- [#7718](https://github.com/assistant-ui/assistant-ui/pull/7718) [`6ce113a`](https://github.com/assistant-ui/assistant-ui/commit/6ce113a15ca6154aca7737543c59aab860be5a7f) - fix: discard cached attachments when editing or reloading removes their messages ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`b4f5153`](https://github.com/assistant-ui/assistant-ui/commit/b4f5153659c030c6660fac562e1d7d1a967d6dd1), [`aa83d87`](https://github.com/assistant-ui/assistant-ui/commit/aa83d87d860b9fa427256ca3b54367253572004b), [`d096801`](https://github.com/assistant-ui/assistant-ui/commit/d09680175b062b26c393aa274bf4068012b82a9c), [`9b902fa`](https://github.com/assistant-ui/assistant-ui/commit/9b902faaa1984c55056aebdbdbdaee2b159d834e), [`aa0f338`](https://github.com/assistant-ui/assistant-ui/commit/aa0f33854f1d054ca747710d2144ba9e77c3182e), [`d8394bc`](https://github.com/assistant-ui/assistant-ui/commit/d8394bc4de01a1d65527a8328b74f07764938f05), [`63f3236`](https://github.com/assistant-ui/assistant-ui/commit/63f3236f01f75402883ccdb4053b7def37718111), [`6b93933`](https://github.com/assistant-ui/assistant-ui/commit/6b9393385444771151ea71de02e31c50c4b35056), [`546bf4c`](https://github.com/assistant-ui/assistant-ui/commit/546bf4cadcea6b40c5516a84c7db53782cceac55), [`eb034f6`](https://github.com/assistant-ui/assistant-ui/commit/eb034f6251d29430c0bc1a572f265bb4fadd991a), [`5a8ff94`](https://github.com/assistant-ui/assistant-ui/commit/5a8ff94af10ddbcff518c339bcda70cb71a886fe), [`2e3fd9e`](https://github.com/assistant-ui/assistant-ui/commit/2e3fd9e58d3a1f0909dc87be3f1f515585630f37), [`9f286dc`](https://github.com/assistant-ui/assistant-ui/commit/9f286dcd7cb7fdcef8dbbbfde249247cfe0434c8), [`920422c`](https://github.com/assistant-ui/assistant-ui/commit/920422c2d4325e8c19e1d1db9d7ff652ac09ea21), [`02043de`](https://github.com/assistant-ui/assistant-ui/commit/02043def3e48e5eac9597519807b98d4fe80dcf2), [`9cb7aa4`](https://github.com/assistant-ui/assistant-ui/commit/9cb7aa44967a73ac78b523aa9442f794353ef5fa), [`40ba7f0`](https://github.com/assistant-ui/assistant-ui/commit/40ba7f073d2fa2e38da1fac40682c57db30d84dd), [`967de5d`](https://github.com/assistant-ui/assistant-ui/commit/967de5db4ca0c876bff20bffb783167651357cdd), [`b649669`](https://github.com/assistant-ui/assistant-ui/commit/b6496690edd3754842ab23b5f2f7b3396652495f), [`0ce62a8`](https://github.com/assistant-ui/assistant-ui/commit/0ce62a880fb07726b5e787fd59377bfa8dc9d66b), [`5d33fca`](https://github.com/assistant-ui/assistant-ui/commit/5d33fca404099d0cc8cbab098e36011629b0c2aa), [`92d16d7`](https://github.com/assistant-ui/assistant-ui/commit/92d16d77a684cff61e6812c0803ea698a8db8b2f), [`a88fa97`](https://github.com/assistant-ui/assistant-ui/commit/a88fa97c9f135ee54cda6c26c2f6106e8ea8bb0a), [`96e11d9`](https://github.com/assistant-ui/assistant-ui/commit/96e11d9c025ae2d35e2b9d1a008e1b280ac06e70), [`3af3b61`](https://github.com/assistant-ui/assistant-ui/commit/3af3b61498da1dc14e7001c104721fb5d9d3aaad), [`e8fac8d`](https://github.com/assistant-ui/assistant-ui/commit/e8fac8d7e2eef1b2eee8ccb98dd9d69d03619ae3), [`d403574`](https://github.com/assistant-ui/assistant-ui/commit/d403574c2eb2223ebad560f52130461482689e4a), [`f71c285`](https://github.com/assistant-ui/assistant-ui/commit/f71c285fd81cc0f4d030af38d79fab1578d70908), [`0ad784f`](https://github.com/assistant-ui/assistant-ui/commit/0ad784f859d7191c9d5a7e996efbb162c5d5f2b1), [`bbd01b5`](https://github.com/assistant-ui/assistant-ui/commit/bbd01b51457efc61791b1f040b9354d25090a825), [`84e0cf4`](https://github.com/assistant-ui/assistant-ui/commit/84e0cf4c9b7fc92a85d1360b37e2e20b73bed650), [`fc3aa3e`](https://github.com/assistant-ui/assistant-ui/commit/fc3aa3e6d4b83c57abb447db6db50f52cb87455a), [`9eafe31`](https://github.com/assistant-ui/assistant-ui/commit/9eafe310e0855e83673aa88d2fba50bdf7f94015), [`d97af06`](https://github.com/assistant-ui/assistant-ui/commit/d97af066cda89a3fe825b64f2397aa661be64b61), [`e0b7805`](https://github.com/assistant-ui/assistant-ui/commit/e0b78057f06315054ff65638640257d8df4abed9), [`1c58865`](https://github.com/assistant-ui/assistant-ui/commit/1c5886522cd9fe5c3372d7b9d9ff2c2cb62b87cf), [`9619b42`](https://github.com/assistant-ui/assistant-ui/commit/9619b4207b96cad96ec649856454db2a937aea79), [`5496fce`](https://github.com/assistant-ui/assistant-ui/commit/5496fce3e461181bf422798bd824ac8fd338576d), [`f04c7f0`](https://github.com/assistant-ui/assistant-ui/commit/f04c7f0b5d7c0c39cd67f39f16724c0ef0044b5b), [`a4a2739`](https://github.com/assistant-ui/assistant-ui/commit/a4a273987baf5c52b13fb53f56353d306169b4e5), [`fdf5706`](https://github.com/assistant-ui/assistant-ui/commit/fdf57066a2fd7227aa552a9f985e76c8e639def0), [`443b0a5`](https://github.com/assistant-ui/assistant-ui/commit/443b0a5e7ceea8eaa26fe2530c02245e524b2d50), [`178e340`](https://github.com/assistant-ui/assistant-ui/commit/178e340840a4d7d7e0bd9b122ec2e0daf0c27386), [`1afdc46`](https://github.com/assistant-ui/assistant-ui/commit/1afdc46260be50556dd12e2668fd80ca0da796b6), [`dea2462`](https://github.com/assistant-ui/assistant-ui/commit/dea2462d97f79552d76c97cc8ad93753eccf2544), [`c45ae5a`](https://github.com/assistant-ui/assistant-ui/commit/c45ae5adc635522c993d6b3c79291a308784d3a1), [`3f6c335`](https://github.com/assistant-ui/assistant-ui/commit/3f6c3351f426e82f45b6f1c0d8d49f3428982eca), [`a0990ea`](https://github.com/assistant-ui/assistant-ui/commit/a0990eaf1cd6464e53534cbbb1e6605fa6c1f04d), [`7face86`](https://github.com/assistant-ui/assistant-ui/commit/7face86c16cf9f1c64548816cf6db8e5c463c1c1), [`cef68c5`](https://github.com/assistant-ui/assistant-ui/commit/cef68c5d90d05dbfe864b3f54012fd646c3595a7), [`955fa94`](https://github.com/assistant-ui/assistant-ui/commit/955fa9449d8f03639c372d1bdfdfffd9ff197b83), [`0a9ed7b`](https://github.com/assistant-ui/assistant-ui/commit/0a9ed7b0ede18e76be91c95e5c4c3e031f68181b), [`6407760`](https://github.com/assistant-ui/assistant-ui/commit/64077600dd62b8283d60487372bc192ca256405d), [`4bed51f`](https://github.com/assistant-ui/assistant-ui/commit/4bed51fea1498b6d1f4e85c002c6614b74dd0d1c), [`819c065`](https://github.com/assistant-ui/assistant-ui/commit/819c065741531bbfe05fb4ddc42e33dee397ab53), [`21f8bdf`](https://github.com/assistant-ui/assistant-ui/commit/21f8bdfd8c5c0541cf6d0541eec07fb9e88c3ad3), [`8e1508a`](https://github.com/assistant-ui/assistant-ui/commit/8e1508a9cde31e3d682a3b142dcd2aca29696b11), [`e9c1ccd`](https://github.com/assistant-ui/assistant-ui/commit/e9c1ccd095bf9219774527867a87b0a042f1052c), [`4928364`](https://github.com/assistant-ui/assistant-ui/commit/49283649b9119d8fe3acbc7bd2703d3473a98e9b), [`5c5eb45`](https://github.com/assistant-ui/assistant-ui/commit/5c5eb45263914df248212de158b740d532085cca), [`11f9648`](https://github.com/assistant-ui/assistant-ui/commit/11f96489de16f3485b81a833af7e6b3257a14689), [`c5b5d3a`](https://github.com/assistant-ui/assistant-ui/commit/c5b5d3af191c60b1acb134aea2ac33847d30c021), [`7725cbd`](https://github.com/assistant-ui/assistant-ui/commit/7725cbd5f6da9c9f4d53105a60e839983b033778), [`777df32`](https://github.com/assistant-ui/assistant-ui/commit/777df32e87179b4a7b993a823fca6ded8aa95e15), [`dcd43fd`](https://github.com/assistant-ui/assistant-ui/commit/dcd43fd08ea0194425ed9148e7ae0ce64a1e67d5), [`a486a13`](https://github.com/assistant-ui/assistant-ui/commit/a486a13994ebd113c1593a3930d83f4827bfb4e2), [`0ee58d8`](https://github.com/assistant-ui/assistant-ui/commit/0ee58d8c74bde9d1bf772a55370651eeccb37e56), [`0252c69`](https://github.com/assistant-ui/assistant-ui/commit/0252c6966322f09eda17172bfcaab8c641529bcf), [`75bd488`](https://github.com/assistant-ui/assistant-ui/commit/75bd48844f69e61d2e8e09a20b3003cd75f6adc0), [`7260270`](https://github.com/assistant-ui/assistant-ui/commit/7260270c18ca41a3e59d4aafecdc5d2bf957e2d3), [`0cfd31e`](https://github.com/assistant-ui/assistant-ui/commit/0cfd31e60af3deffa053eed8ec534da5889fdfe0), [`c2e125e`](https://github.com/assistant-ui/assistant-ui/commit/c2e125e4cfb381259c31aa71b067e1b514a82d81), [`662b607`](https://github.com/assistant-ui/assistant-ui/commit/662b60797f99af130501b4244f1454fcbd929924), [`f270950`](https://github.com/assistant-ui/assistant-ui/commit/f270950697a3cd50af3525eb1ee5ea876960493d), [`84cdbb0`](https://github.com/assistant-ui/assistant-ui/commit/84cdbb06c8ceb5e70cd0f838c0bcf39b629194a6), [`92e991a`](https://github.com/assistant-ui/assistant-ui/commit/92e991a03d319112cf8670472c4bcaad990954fb), [`534e11f`](https://github.com/assistant-ui/assistant-ui/commit/534e11fa22102cd7c1c94ff6850742796cd37fa1), [`9da3697`](https://github.com/assistant-ui/assistant-ui/commit/9da3697fcf98b60acdb347064e533e5cd438d7ec), [`e046327`](https://github.com/assistant-ui/assistant-ui/commit/e04632746cee8bc3fbc29b58cf23df4e12b12990), [`2caacad`](https://github.com/assistant-ui/assistant-ui/commit/2caacadf195a30efe04aaff8b46679ad99e70e74), [`e525f14`](https://github.com/assistant-ui/assistant-ui/commit/e525f14b0bd7acbd1f3b4d268aa21d175afa9a94), [`c171588`](https://github.com/assistant-ui/assistant-ui/commit/c171588840f8c8a566e1e92d790e3a0a90492b1e), [`a5c9c5a`](https://github.com/assistant-ui/assistant-ui/commit/a5c9c5a2c7f8ed260708d619a39574b4c8a7387b), [`4b069f9`](https://github.com/assistant-ui/assistant-ui/commit/4b069f90fbcb58953ebc7b9c4becca0bf4607842), [`d9e4086`](https://github.com/assistant-ui/assistant-ui/commit/d9e40866d6fc5b652b7001febc7b1e73b2aee5c2), [`89c0f55`](https://github.com/assistant-ui/assistant-ui/commit/89c0f55488006f47555826f6e9832f793d8e04d4), [`c51ba8f`](https://github.com/assistant-ui/assistant-ui/commit/c51ba8fb3014375ae62784084aaefe3ecc6d72fa), [`e6aa5df`](https://github.com/assistant-ui/assistant-ui/commit/e6aa5df95ba06d11c7184fd2eb339bca90ce36d6)]:
  - @assistant-ui/core@0.3.21
  - assistant-cloud@0.2.3
  - @assistant-ui/react-langchain@0.0.33
  - assistant-stream@0.3.45
  - @assistant-ui/store@0.3.15

## 0.14.29

### Patch Changes

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7523](https://github.com/assistant-ui/assistant-ui/pull/7523) [`ea43855`](https://github.com/assistant-ui/assistant-ui/commit/ea438553f10ba95ad94cab6ae1fb1260b980bfa3) - fix(react-langgraph): keep a turn appended between loads at the bottom of the thread instead of the top ([@Kinfe123](https://github.com/Kinfe123))

- [#7475](https://github.com/assistant-ui/assistant-ui/pull/7475) [`cd6a0e2`](https://github.com/assistant-ui/assistant-ui/commit/cd6a0e2715d9d3c2a8854c6288b0a646937db4a5) - feat: unstable_createLangGraphStream forwards streamSubgraphs so subgraph events arrive through the helper ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`43b587d`](https://github.com/assistant-ui/assistant-ui/commit/43b587d9bc15adf624437950c270e50b749602d0), [`5428610`](https://github.com/assistant-ui/assistant-ui/commit/5428610760ed57e90577fddd459ca9f86adc397b), [`562e495`](https://github.com/assistant-ui/assistant-ui/commit/562e495139605d5279e9bd39abc223ef52b79a94), [`ddb7201`](https://github.com/assistant-ui/assistant-ui/commit/ddb720192d22a7b97572318eb527e5e55d62c413), [`69c3d0f`](https://github.com/assistant-ui/assistant-ui/commit/69c3d0f171e5bb61fd3d45db093cf69ba224eb5e), [`c046153`](https://github.com/assistant-ui/assistant-ui/commit/c046153b0cd5e0e6f9c3e894722b707efc559ffc), [`4788b61`](https://github.com/assistant-ui/assistant-ui/commit/4788b61eb9f6e9b8481e3b85348a95ea8ad7c4ba), [`99c9988`](https://github.com/assistant-ui/assistant-ui/commit/99c9988951b5c469b2706bc3c85116a65660836a), [`37a5a95`](https://github.com/assistant-ui/assistant-ui/commit/37a5a955d4d51a1b7013232a358e5e7461879d28), [`2caa1ce`](https://github.com/assistant-ui/assistant-ui/commit/2caa1cebe9ef7db666496e6d109813caee708ee4), [`bd77c46`](https://github.com/assistant-ui/assistant-ui/commit/bd77c46263d295d3fca6a57de37b44614189d689), [`0e7459e`](https://github.com/assistant-ui/assistant-ui/commit/0e7459e1fae5c7859128e8d310d2e9b969766bb2), [`4e08ba6`](https://github.com/assistant-ui/assistant-ui/commit/4e08ba680a4adb66fb39043d93f46377be0f861a), [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc), [`50d65c0`](https://github.com/assistant-ui/assistant-ui/commit/50d65c04a37255111206d038b9dfb34d3e0ba6e4), [`11969a2`](https://github.com/assistant-ui/assistant-ui/commit/11969a219201f49eb42a76d05e9f3cc787c5f025), [`db81791`](https://github.com/assistant-ui/assistant-ui/commit/db8179191b3c4e18ab06bbee56cc0102e05a2b20), [`f8c3204`](https://github.com/assistant-ui/assistant-ui/commit/f8c32040736918b6df55648f9f89a353d25122a6), [`408d5f4`](https://github.com/assistant-ui/assistant-ui/commit/408d5f43a69baa9df723b395eaafba7a501f8884), [`bc84250`](https://github.com/assistant-ui/assistant-ui/commit/bc842502b68a0dcc4c3728e6f6ea542e5a9bcbc5), [`f513bc7`](https://github.com/assistant-ui/assistant-ui/commit/f513bc7cbdede455e81652004b8142c05e323353), [`b712ee8`](https://github.com/assistant-ui/assistant-ui/commit/b712ee83bde9a89fce2812968f951a5742d757b9), [`e02bf06`](https://github.com/assistant-ui/assistant-ui/commit/e02bf06e88c76e21ba3f303559d65269010c0269), [`d814e02`](https://github.com/assistant-ui/assistant-ui/commit/d814e0280a9a030337bc8aa804f5f44705fe423b), [`5c55222`](https://github.com/assistant-ui/assistant-ui/commit/5c5522271e67eade40482a555c836b9bf7301429), [`479d6a3`](https://github.com/assistant-ui/assistant-ui/commit/479d6a3a363bcf9362421e44a834865c0c152808), [`44248e0`](https://github.com/assistant-ui/assistant-ui/commit/44248e03036ffd89c3a278041f8715dbc3f1b587), [`70b633f`](https://github.com/assistant-ui/assistant-ui/commit/70b633f378deff6c693f2720ceb9cbb5b8677d8c)]:
  - @assistant-ui/core@0.3.20
  - assistant-stream@0.3.44
  - assistant-cloud@0.2.2
  - @assistant-ui/react-langchain@0.0.32
  - @assistant-ui/store@0.3.14

## 0.14.28

### Patch Changes

- [#7202](https://github.com/assistant-ui/assistant-ui/pull/7202) [`b99e582`](https://github.com/assistant-ui/assistant-ui/commit/b99e582b6c1550ee7edde80fedadf220e3558936) - fix: ignore malformed non-array message content and normalize system content blocks ([@Kinfe123](https://github.com/Kinfe123))

- [#7399](https://github.com/assistant-ui/assistant-ui/pull/7399) [`0670880`](https://github.com/assistant-ui/assistant-ui/commit/0670880443c0a1dd674803749ce30d30f2c851ee) - feat: task subagent transcripts ride on ToolCallMessagePart.messages so MessagePartPrimitive.Messages renders them and thread.tasks lists them; the peer floors move to @langchain/react ^1.0.20 and @langchain/langgraph-sdk ^1.9.20, and react-langgraph follows the sdk floor because it depends on react-langchain ([@okisdev](https://github.com/okisdev))

- [#7236](https://github.com/assistant-ui/assistant-ui/pull/7236) [`063b9ec`](https://github.com/assistant-ui/assistant-ui/commit/063b9ec8c92098c51b6924d49b1a6c3cc80eec45) - feat: register the package as an integration on the `assistant-cloud` client so the cloud can tell which packages talk to a project ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`628df88`](https://github.com/assistant-ui/assistant-ui/commit/628df887b9cfc9e0381cf53139a32dd0e75bbc67), [`ed77e95`](https://github.com/assistant-ui/assistant-ui/commit/ed77e956811a161243e6c9faf13320846db30a8a), [`00cff0b`](https://github.com/assistant-ui/assistant-ui/commit/00cff0bc9c475e2acc6cb258b5f96c28eb3292a2), [`b821506`](https://github.com/assistant-ui/assistant-ui/commit/b82150660dcf2ca6902b3b987c34440a2ff0af46), [`79c2219`](https://github.com/assistant-ui/assistant-ui/commit/79c221977f9c2fe9da4374bd45132ed28d02cae4), [`f0bbcec`](https://github.com/assistant-ui/assistant-ui/commit/f0bbcecdee210c5d73ca4ec39ce31abd5c139cf3), [`c41d93a`](https://github.com/assistant-ui/assistant-ui/commit/c41d93a84231a54256e0e1fe6f64951603a039d7), [`4cc817d`](https://github.com/assistant-ui/assistant-ui/commit/4cc817d4cb0d49c1704352845731b82f8591b623), [`4619335`](https://github.com/assistant-ui/assistant-ui/commit/46193357fb581d8440c40b6e2fbf3e79560d6870), [`4e5fde6`](https://github.com/assistant-ui/assistant-ui/commit/4e5fde6c2d09909c5b286fee098c9950615a26d3), [`e54bf9a`](https://github.com/assistant-ui/assistant-ui/commit/e54bf9aacd73a2431e3194aaced86dfdff67ed2d), [`e54bf9a`](https://github.com/assistant-ui/assistant-ui/commit/e54bf9aacd73a2431e3194aaced86dfdff67ed2d), [`c083236`](https://github.com/assistant-ui/assistant-ui/commit/c083236df07705cae1109e4342c08f6c8bcd7c3b), [`3cd7700`](https://github.com/assistant-ui/assistant-ui/commit/3cd77005ede1d8e3a30345991e6567e28bd8e75f), [`617bbf9`](https://github.com/assistant-ui/assistant-ui/commit/617bbf9277dac2bda46e3cf526c54dd64cbccc79), [`5fb3235`](https://github.com/assistant-ui/assistant-ui/commit/5fb3235b68a96dc02695aeb28f7d5720ec893302), [`83ede73`](https://github.com/assistant-ui/assistant-ui/commit/83ede73e8d3f0eadcb3969fae62d41fb7f253f1b), [`49ee689`](https://github.com/assistant-ui/assistant-ui/commit/49ee689f7ec5540aabc38f293090901f246978a9), [`49ee689`](https://github.com/assistant-ui/assistant-ui/commit/49ee689f7ec5540aabc38f293090901f246978a9), [`a8e0ff7`](https://github.com/assistant-ui/assistant-ui/commit/a8e0ff741611714aa56b9917439b4f603715723f), [`050d915`](https://github.com/assistant-ui/assistant-ui/commit/050d915daa2caf4d791f7254a8e42d31fc59e6da), [`d49ff90`](https://github.com/assistant-ui/assistant-ui/commit/d49ff906869981c4d2f3f2443089bf0b2f4a3c42), [`e7bdef5`](https://github.com/assistant-ui/assistant-ui/commit/e7bdef5df7201663f2d5c269d035ab3643cacde7), [`69cbf47`](https://github.com/assistant-ui/assistant-ui/commit/69cbf47bfa24d1d588cdb7461c42b2f9887075e3), [`37bd676`](https://github.com/assistant-ui/assistant-ui/commit/37bd6763d2e2a1799f8f52ae62afc9bf026f6984), [`0670880`](https://github.com/assistant-ui/assistant-ui/commit/0670880443c0a1dd674803749ce30d30f2c851ee), [`be818db`](https://github.com/assistant-ui/assistant-ui/commit/be818db8e1cc97c3398948e5b4ae5ae8e70c672f), [`ff1c692`](https://github.com/assistant-ui/assistant-ui/commit/ff1c692d67eda7e07878b2a8d7cc2bf1b3d90476), [`33e7388`](https://github.com/assistant-ui/assistant-ui/commit/33e73885c8b7f4283b9ee1216a2934eddf625666), [`b4b0081`](https://github.com/assistant-ui/assistant-ui/commit/b4b00813ef30a37c36df3fd8acf3be0a5cbd498c), [`6b29e7d`](https://github.com/assistant-ui/assistant-ui/commit/6b29e7de829bef7e51297d3d66cd9e97175f3fc5), [`de6d6b7`](https://github.com/assistant-ui/assistant-ui/commit/de6d6b7667ca5c778409fc9a81b8d2b6ca07ca48), [`f6f52cd`](https://github.com/assistant-ui/assistant-ui/commit/f6f52cde1814bac7bca41c5da163bb50021921ff), [`ab97a41`](https://github.com/assistant-ui/assistant-ui/commit/ab97a410a4f67e097ddcb186e12fd4a637790876), [`790217b`](https://github.com/assistant-ui/assistant-ui/commit/790217b85d9130116ac1a06c46a7902a2552ed07), [`8530b17`](https://github.com/assistant-ui/assistant-ui/commit/8530b17b8aee50413c5cbbe628832ad039a6d584), [`063b9ec`](https://github.com/assistant-ui/assistant-ui/commit/063b9ec8c92098c51b6924d49b1a6c3cc80eec45), [`063b9ec`](https://github.com/assistant-ui/assistant-ui/commit/063b9ec8c92098c51b6924d49b1a6c3cc80eec45), [`2c22f5d`](https://github.com/assistant-ui/assistant-ui/commit/2c22f5d7fdeb45f10891a0ab2457d046ace668fa), [`d7aa090`](https://github.com/assistant-ui/assistant-ui/commit/d7aa090819e7f36c04e9fe5ecdc60651b52c83a5), [`dacfcec`](https://github.com/assistant-ui/assistant-ui/commit/dacfcecf633340250e38f6055eeea3c9e01a978d), [`7af9101`](https://github.com/assistant-ui/assistant-ui/commit/7af910126ecf03c68a9870917363f264c3ac14fa), [`63ae5b8`](https://github.com/assistant-ui/assistant-ui/commit/63ae5b8917898f7403bee81b439f2dc9c574976d), [`97bd4b3`](https://github.com/assistant-ui/assistant-ui/commit/97bd4b39fce83163354c9ec8d9d4fb2c9bd1aac7), [`c0d6150`](https://github.com/assistant-ui/assistant-ui/commit/c0d615046cbbbdfee1a183428f51e9c547564a8c), [`275eeb9`](https://github.com/assistant-ui/assistant-ui/commit/275eeb91d0be1d43e98b7b48a53a9609e87419c4), [`e57c33f`](https://github.com/assistant-ui/assistant-ui/commit/e57c33f956b28d1c504ea6a1eadbc9e3092e4931), [`e63d2e4`](https://github.com/assistant-ui/assistant-ui/commit/e63d2e440239a8b9add59c74cfa2044567f0b362), [`75b3bd3`](https://github.com/assistant-ui/assistant-ui/commit/75b3bd36e0d580a32d35e15a54ef2c42fb6ba61a), [`f03be0c`](https://github.com/assistant-ui/assistant-ui/commit/f03be0ced78dc2b60b7c698919592005a0ce7532), [`06bdf1f`](https://github.com/assistant-ui/assistant-ui/commit/06bdf1f9e4d8796ff12b91379a4175625f3a75e8), [`e533f6b`](https://github.com/assistant-ui/assistant-ui/commit/e533f6b2790d4f8ffcc75c256d3753c95f801a9e), [`28691a5`](https://github.com/assistant-ui/assistant-ui/commit/28691a5ef6f7f0a333fa910220f29b0b2a0fae8c), [`3cfddfd`](https://github.com/assistant-ui/assistant-ui/commit/3cfddfdc9282a87186a3a26b74558d6cf8cdc204), [`f6b7ba9`](https://github.com/assistant-ui/assistant-ui/commit/f6b7ba98cbd88154e5e7b8e51de5729d2b950c4e)]:
  - assistant-stream@0.3.43
  - @assistant-ui/core@0.3.19
  - @assistant-ui/react-langchain@0.0.31
  - assistant-cloud@0.2.1

## 0.14.27

### Patch Changes

- [#6914](https://github.com/assistant-ui/assistant-ui/pull/6914) [`49bf893`](https://github.com/assistant-ui/assistant-ui/commit/49bf893d4e0a2c0fd581baa58e5eee09c4f0da49) - fix: merge indexed text blocks by content index and skip empty text openers ([@rupic-app](https://github.com/apps/rupic-app))

- [#6933](https://github.com/assistant-ui/assistant-ui/pull/6933) [`931b808`](https://github.com/assistant-ui/assistant-ui/commit/931b8084b56d02406076b15fdd87e48478218db8) - fix: abort superseded Google ADK streams even when interactive cancellation is disabled. ([@Kinfe123](https://github.com/Kinfe123))

- [#6993](https://github.com/assistant-ui/assistant-ui/pull/6993) [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7150](https://github.com/assistant-ui/assistant-ui/pull/7150) [`18f40a9`](https://github.com/assistant-ui/assistant-ui/commit/18f40a91028b7699646f31a164fe6a88a5479525) - fix: index streamed tool-call chunks before matching completed calls ([@Kinfe123](https://github.com/Kinfe123))

- [#6975](https://github.com/assistant-ui/assistant-ui/pull/6975) [`3a5cf41`](https://github.com/assistant-ui/assistant-ui/commit/3a5cf41bbfabf885cdeefa62407d26f42322be08) - fix: harden the shared content block converter against non-spec blocks ([@Kinfe123](https://github.com/Kinfe123))

- [#6896](https://github.com/assistant-ui/assistant-ui/pull/6896) [`4775f93`](https://github.com/assistant-ui/assistant-ui/commit/4775f93ba0ddf3ebf5a2c6aef34cf8bd7adb23b6) - fix: keep supported content blocks from continuation chunks ([@ephraimduncan](https://github.com/ephraimduncan))
  
  Accumulate reasoning, thinking, files, audio and computer calls across AIMessageChunks by block index, the way `@langchain/core` merges chunk content, so provider signatures survive and a repeated indexed block updates its slot instead of appending a duplicate. Reasoning parts that carry only provider metadata no longer render as empty parts.

- [#7064](https://github.com/assistant-ui/assistant-ui/pull/7064) [`4d4c2e9`](https://github.com/assistant-ui/assistant-ui/commit/4d4c2e95f6d3e08f2fccb73d9fa4c64668c8fdf3) - fix: accept tool results with empty names when the tool call IDs match ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7063](https://github.com/assistant-ui/assistant-ui/pull/7063) [`9b02b79`](https://github.com/assistant-ui/assistant-ui/commit/9b02b791a9cec8843dacfb6da5153248bd40d710) - fix: accept a tool name that arrives after the first tool-call chunk. ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6905](https://github.com/assistant-ui/assistant-ui/pull/6905) [`e5577dd`](https://github.com/assistant-ui/assistant-ui/commit/e5577dd133904351f856837dbc70de932658a755) - fix: merge anthropic citation deltas instead of appending "undefined" ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`a360dda`](https://github.com/assistant-ui/assistant-ui/commit/a360ddaa0b3e5806a92172cfa58e0490b81e65e3), [`931b808`](https://github.com/assistant-ui/assistant-ui/commit/931b8084b56d02406076b15fdd87e48478218db8), [`57ce984`](https://github.com/assistant-ui/assistant-ui/commit/57ce984e029bfb131dd03bb03e4567837c520211), [`0ab9b12`](https://github.com/assistant-ui/assistant-ui/commit/0ab9b120bc534edf1c08b1fea103798be941222c), [`3bcd6db`](https://github.com/assistant-ui/assistant-ui/commit/3bcd6dbacd4ac0d13c30cf82b974e98aaa514ad9), [`93d1526`](https://github.com/assistant-ui/assistant-ui/commit/93d1526888085b49c67ef6610dcd772e333fd2fc), [`0b1c5a1`](https://github.com/assistant-ui/assistant-ui/commit/0b1c5a12c2caa8b25b02a8cd64323e730a8bc2df), [`7f6e012`](https://github.com/assistant-ui/assistant-ui/commit/7f6e0128848410419fe610aa6b6dbfacdd00a1c7), [`4767a92`](https://github.com/assistant-ui/assistant-ui/commit/4767a923d818cc2a4a7b0e50ce12d2abbe83bccb), [`c9e03ef`](https://github.com/assistant-ui/assistant-ui/commit/c9e03ef26ac03f8300b29d5a3a562284b72794f2), [`71cc3ff`](https://github.com/assistant-ui/assistant-ui/commit/71cc3ffa294d9fe6026a23c478e8983fe5048dd0), [`b8c5e68`](https://github.com/assistant-ui/assistant-ui/commit/b8c5e68298a81ff6c9c99b504bc57479c5dd4f05), [`24a288e`](https://github.com/assistant-ui/assistant-ui/commit/24a288eeafb263dc6a91bec263aecf551852de0e), [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5), [`a16b990`](https://github.com/assistant-ui/assistant-ui/commit/a16b9908d0a4ee74573ee94228b4d87aa4f977f8), [`571cd7c`](https://github.com/assistant-ui/assistant-ui/commit/571cd7c673130d896692f15257037a777711df44), [`96f011a`](https://github.com/assistant-ui/assistant-ui/commit/96f011a916de97ea73e25c307d9b2cb2f4758a85), [`f044254`](https://github.com/assistant-ui/assistant-ui/commit/f04425409c270c879f86962eeb920dafe2adfe5d), [`a19db37`](https://github.com/assistant-ui/assistant-ui/commit/a19db37dd2f973e7fc481ff6c5f86c7f4b889c72), [`18c12e6`](https://github.com/assistant-ui/assistant-ui/commit/18c12e6050f23890a16fdefd808c9f42cfdca7d1), [`253c80d`](https://github.com/assistant-ui/assistant-ui/commit/253c80de81d07ee556978d99e342f8bc1b57cb0a), [`0d09f05`](https://github.com/assistant-ui/assistant-ui/commit/0d09f051c7745c27fb5e572fb7543d9689bd9ab1), [`e6158c8`](https://github.com/assistant-ui/assistant-ui/commit/e6158c8af3306f9af4af2fea8987ded698d6393e), [`623d5ff`](https://github.com/assistant-ui/assistant-ui/commit/623d5ff90ef93a892152f8f1219b0560ea124d97), [`ddb7503`](https://github.com/assistant-ui/assistant-ui/commit/ddb7503755496e1eba7511a257b72a25f83e09d7), [`73b24d5`](https://github.com/assistant-ui/assistant-ui/commit/73b24d54ee6d753682508c8e7d8911e82ddde797), [`3a5cf41`](https://github.com/assistant-ui/assistant-ui/commit/3a5cf41bbfabf885cdeefa62407d26f42322be08), [`4775f93`](https://github.com/assistant-ui/assistant-ui/commit/4775f93ba0ddf3ebf5a2c6aef34cf8bd7adb23b6), [`71c5416`](https://github.com/assistant-ui/assistant-ui/commit/71c5416bca4446ff6b18fab502107abe8f89fc09), [`07eeb54`](https://github.com/assistant-ui/assistant-ui/commit/07eeb54de16fed4b7a1afc7de0b2aa264c51a299), [`2c1e65e`](https://github.com/assistant-ui/assistant-ui/commit/2c1e65eb61c8eada5431b168782ab69de0e71e36), [`d4fbb2a`](https://github.com/assistant-ui/assistant-ui/commit/d4fbb2ac71b67d635fdd8dc9eb801b9d3bfe0446), [`a9efcfa`](https://github.com/assistant-ui/assistant-ui/commit/a9efcfacf386976f7d4ef0da37708de1f7d0d4e0), [`12c5447`](https://github.com/assistant-ui/assistant-ui/commit/12c54477a18b0ebd2b9cf397da1a1427704ea0c9), [`6c85699`](https://github.com/assistant-ui/assistant-ui/commit/6c85699526007e2febe3add80515af16ae84111f), [`9b9d5e9`](https://github.com/assistant-ui/assistant-ui/commit/9b9d5e936395ce878464c9c50a75e8344aaeb067), [`4802e15`](https://github.com/assistant-ui/assistant-ui/commit/4802e150970e3f9234b47521d16a0d45881d034d), [`071a879`](https://github.com/assistant-ui/assistant-ui/commit/071a879e9b03d28e092dfa35623dcbbc4ff107e3), [`0529e2d`](https://github.com/assistant-ui/assistant-ui/commit/0529e2d53ddacca05ab722705529a0999119a6a8), [`27a3442`](https://github.com/assistant-ui/assistant-ui/commit/27a34422a5f580acc01a2a52e297c617b4633b24), [`d777777`](https://github.com/assistant-ui/assistant-ui/commit/d77777776fc33ac01154c025733bfb4288c9c920), [`5630967`](https://github.com/assistant-ui/assistant-ui/commit/563096726c1e97553699fb2bebb818bcf3d506de), [`40f0978`](https://github.com/assistant-ui/assistant-ui/commit/40f0978744647043bac9089d63ab4a777d29d5ec), [`ce22d18`](https://github.com/assistant-ui/assistant-ui/commit/ce22d18d89ba54b4b9e7b3e615a4ef86c61aca71), [`928c580`](https://github.com/assistant-ui/assistant-ui/commit/928c580f4132496ee6ae9dc5a64fe44ca4bfd1b7), [`9a882be`](https://github.com/assistant-ui/assistant-ui/commit/9a882be66285ff1b718911e2fb344e1475647d60), [`afac9e0`](https://github.com/assistant-ui/assistant-ui/commit/afac9e02911f05684309087b4e2d9e0ee9b2bc1f), [`4cdcabb`](https://github.com/assistant-ui/assistant-ui/commit/4cdcabb1a914b48af214da59896fe3c716465321), [`73a1e76`](https://github.com/assistant-ui/assistant-ui/commit/73a1e76ec248a213c35071262d4de8a12684aaab), [`5febc06`](https://github.com/assistant-ui/assistant-ui/commit/5febc06a6af98ed4aa48eea8f7737d890bd35015), [`56f13b5`](https://github.com/assistant-ui/assistant-ui/commit/56f13b550059b1371590a85310db53f14b95e2c9), [`23d2865`](https://github.com/assistant-ui/assistant-ui/commit/23d286573f68875ade98b2fd01ed3e36c0d629f4), [`08088b4`](https://github.com/assistant-ui/assistant-ui/commit/08088b4732a08ca7b1c5fd603d5d1567f5853ef6), [`b505555`](https://github.com/assistant-ui/assistant-ui/commit/b505555a7a8c98e09bdcb718dd74aaa48eb57bee), [`7ea4669`](https://github.com/assistant-ui/assistant-ui/commit/7ea4669741aa8e4c016588add137e28e3a7657b7), [`b2d12e7`](https://github.com/assistant-ui/assistant-ui/commit/b2d12e7b48e790daf085525f1f3de4e3a25c2da1), [`01fdd4b`](https://github.com/assistant-ui/assistant-ui/commit/01fdd4b204f4c3d2c151f7a0ac356706de5b923b), [`59a8251`](https://github.com/assistant-ui/assistant-ui/commit/59a825190f80f6036984650bc36c5aa260e7e332), [`a05828f`](https://github.com/assistant-ui/assistant-ui/commit/a05828f67001b3d7feceb2b94dab00b45d84ed0d), [`ef584ea`](https://github.com/assistant-ui/assistant-ui/commit/ef584ea623c851ba8a38e76b0a8929893a7d83f0), [`84b6ae2`](https://github.com/assistant-ui/assistant-ui/commit/84b6ae235e4726d252f9d6b21eedfb3290980480), [`6f0d7af`](https://github.com/assistant-ui/assistant-ui/commit/6f0d7afb1dee5fe756c4c25d4829e901fd52e81f), [`441168d`](https://github.com/assistant-ui/assistant-ui/commit/441168dd1a76b1c68e6b895d7951ed8183270ace), [`f756047`](https://github.com/assistant-ui/assistant-ui/commit/f7560475d9f9ec17d72684b5c5ff10b3f7cb0193), [`306bed1`](https://github.com/assistant-ui/assistant-ui/commit/306bed1725efd8bfbbedfce45cb07bb98c0c2a03), [`1f80dd0`](https://github.com/assistant-ui/assistant-ui/commit/1f80dd02fd40172d92d9f6de6f08ebeafa8a30a3)]:
  - @assistant-ui/core@0.3.18
  - assistant-stream@0.3.42
  - assistant-cloud@0.2.0
  - @assistant-ui/react-langchain@0.0.30
  - @assistant-ui/store@0.3.13

## 0.14.26

### Patch Changes

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6605](https://github.com/assistant-ui/assistant-ui/pull/6605) [`1c7e271`](https://github.com/assistant-ui/assistant-ui/commit/1c7e2718f958cbe89dc523c2238aca72105a06dc) - fix: keep runtime refs scoped to committed renders ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`8cc962e`](https://github.com/assistant-ui/assistant-ui/commit/8cc962e4bb33a5d144535373deb8792edd7f6921), [`2a31285`](https://github.com/assistant-ui/assistant-ui/commit/2a3128570eb52efc30d47c5aa1d7b16fd5e84cff), [`205acf5`](https://github.com/assistant-ui/assistant-ui/commit/205acf51e026f13a3e9b1755c2cda9a20677f72c), [`740a573`](https://github.com/assistant-ui/assistant-ui/commit/740a5739c2da1363a43b5bde74dbefec1970b060), [`65d449b`](https://github.com/assistant-ui/assistant-ui/commit/65d449bf225e190f308de00f85196420b72dc6d4), [`79283c5`](https://github.com/assistant-ui/assistant-ui/commit/79283c5ab5462d5a15d4f3ef6a079104ec74b605), [`9ec29e1`](https://github.com/assistant-ui/assistant-ui/commit/9ec29e1708564dcb9ad308f5d565ec2bef7cf6c6), [`14fc938`](https://github.com/assistant-ui/assistant-ui/commit/14fc93895e3e0c67f84b2722fa2b1180b0341cb3), [`3f7af8b`](https://github.com/assistant-ui/assistant-ui/commit/3f7af8b2df9c62fee5e2cf0cc3871753dbb2814b), [`46fad14`](https://github.com/assistant-ui/assistant-ui/commit/46fad145974a890cd18f7fc2df54e9d0bf36b0fb), [`5511057`](https://github.com/assistant-ui/assistant-ui/commit/55110570389771b4b362d3ba502da8e329f4de70), [`dc2cab3`](https://github.com/assistant-ui/assistant-ui/commit/dc2cab3aecc0466c6c2274974e42b3196e0763bc), [`d75944b`](https://github.com/assistant-ui/assistant-ui/commit/d75944b44ffb60cf853f3abdcb8620628fd35dbb), [`99fd86e`](https://github.com/assistant-ui/assistant-ui/commit/99fd86ec6d8a94e7723ed738a086620bd9c5a38b), [`6bd1570`](https://github.com/assistant-ui/assistant-ui/commit/6bd157073f12006e5f8cdcb41d10735f6d93d6a7), [`7f7bd54`](https://github.com/assistant-ui/assistant-ui/commit/7f7bd54a2b707d2d1e9bc663f7cd8862dcfca50e), [`60ae973`](https://github.com/assistant-ui/assistant-ui/commit/60ae973db6c53941f54bb09e02b898f607366e31), [`9f08bdc`](https://github.com/assistant-ui/assistant-ui/commit/9f08bdc9c1208951cc71e60bd762b12bdb588e4b), [`0fb5390`](https://github.com/assistant-ui/assistant-ui/commit/0fb53906fd4cc35458502c34f699a114f5c887c4), [`dc2cab3`](https://github.com/assistant-ui/assistant-ui/commit/dc2cab3aecc0466c6c2274974e42b3196e0763bc), [`f0d0aa2`](https://github.com/assistant-ui/assistant-ui/commit/f0d0aa2f87b9d881f7003bf6132bbb519509b36b), [`1fa3e09`](https://github.com/assistant-ui/assistant-ui/commit/1fa3e099eeab5c19e414da25fcae1b213da3ff10), [`5972a5e`](https://github.com/assistant-ui/assistant-ui/commit/5972a5ea8e9c4bf188196f2aacd019b78639575e), [`0f17ba5`](https://github.com/assistant-ui/assistant-ui/commit/0f17ba5bb0c048d5b639205900bd590db5b8824b), [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794), [`0c5c574`](https://github.com/assistant-ui/assistant-ui/commit/0c5c574993328635aac8a3b954141c451f0b127a), [`0010bcd`](https://github.com/assistant-ui/assistant-ui/commit/0010bcd1768882995d9dd6b92ce805f70dc6182c), [`1c7e271`](https://github.com/assistant-ui/assistant-ui/commit/1c7e2718f958cbe89dc523c2238aca72105a06dc), [`ddaac94`](https://github.com/assistant-ui/assistant-ui/commit/ddaac94844317d901e4a655461c5bd928bdf8e06), [`0c68179`](https://github.com/assistant-ui/assistant-ui/commit/0c68179227da4d64d73db9c6c36cd674ccaf59e6), [`250f69c`](https://github.com/assistant-ui/assistant-ui/commit/250f69ce608cf32c4930f01e49208e70e8ff9274), [`c22a3dc`](https://github.com/assistant-ui/assistant-ui/commit/c22a3dc69e51fc719ea54595b595b892303599c5), [`aca6e30`](https://github.com/assistant-ui/assistant-ui/commit/aca6e30876f675cfd44066dca410db6191e8251e), [`5bdd416`](https://github.com/assistant-ui/assistant-ui/commit/5bdd416af4379a2cc86c12292e06a6e3ce5fcdb9), [`6fdfc23`](https://github.com/assistant-ui/assistant-ui/commit/6fdfc2352390a5e227e488ddd5ef3ab348fc1fda), [`136bbf5`](https://github.com/assistant-ui/assistant-ui/commit/136bbf5800904dd2c51a878afa55e9fa40b1dc32), [`e53299b`](https://github.com/assistant-ui/assistant-ui/commit/e53299be07fd69bd5d64a2f50bd3561d85dc47cc), [`69d8e1b`](https://github.com/assistant-ui/assistant-ui/commit/69d8e1bab2d5d6e6c4c6f4434c9f055db0f59aa8), [`dabe8f2`](https://github.com/assistant-ui/assistant-ui/commit/dabe8f21f5cea21fa7fdd1b9c1987e0ac7367c07), [`8d128af`](https://github.com/assistant-ui/assistant-ui/commit/8d128afd6919e7ffe84dba365e29da44592e26a4), [`9f08bdc`](https://github.com/assistant-ui/assistant-ui/commit/9f08bdc9c1208951cc71e60bd762b12bdb588e4b), [`47a46db`](https://github.com/assistant-ui/assistant-ui/commit/47a46db1753aeb836bc1f1d0879eb84d5829eaf9), [`8135d16`](https://github.com/assistant-ui/assistant-ui/commit/8135d16dfb871e807d94a427e958d2b957b19f1e), [`07fed43`](https://github.com/assistant-ui/assistant-ui/commit/07fed430ca6b1c07782abd36f5c7f91a7bf5256c), [`fa9c0dc`](https://github.com/assistant-ui/assistant-ui/commit/fa9c0dc8e88724f3d01251e002c3f4bb4c252f4a), [`fa9c0dc`](https://github.com/assistant-ui/assistant-ui/commit/fa9c0dc8e88724f3d01251e002c3f4bb4c252f4a), [`4ca7de9`](https://github.com/assistant-ui/assistant-ui/commit/4ca7de95c90f1ce1bba45fd5e635baac2441e53a), [`65d449b`](https://github.com/assistant-ui/assistant-ui/commit/65d449bf225e190f308de00f85196420b72dc6d4), [`49e727b`](https://github.com/assistant-ui/assistant-ui/commit/49e727b440c3c395ec7c4e9530a5b460b03b8f33), [`49e727b`](https://github.com/assistant-ui/assistant-ui/commit/49e727b440c3c395ec7c4e9530a5b460b03b8f33), [`d9eae73`](https://github.com/assistant-ui/assistant-ui/commit/d9eae7321e61b93486d57aa8e172d043bfb1d8c6), [`d56a66a`](https://github.com/assistant-ui/assistant-ui/commit/d56a66a6d325d6e64abbc405dae204b4ee1dfc1e), [`96a2df8`](https://github.com/assistant-ui/assistant-ui/commit/96a2df8ba189796dc1cc14a3ab66160625b1e072), [`8206d8f`](https://github.com/assistant-ui/assistant-ui/commit/8206d8f139804dcb030a0731571858db16f42bd7)]:
  - @assistant-ui/core@0.3.17
  - assistant-stream@0.3.41
  - assistant-cloud@0.1.43
  - @assistant-ui/store@0.3.12
  - @assistant-ui/react-langchain@0.0.29

## 0.14.25

### Patch Changes

- [#6342](https://github.com/assistant-ui/assistant-ui/pull/6342) [`e2f526c`](https://github.com/assistant-ui/assistant-ui/commit/e2f526c8152a24978703a35fd783526d8dbe213f) - refactor: generate ids with core generateId and drop the uuid dependency. ([@okisdev](https://github.com/okisdev))

- [#6329](https://github.com/assistant-ui/assistant-ui/pull/6329) [`8217a6e`](https://github.com/assistant-ui/assistant-ui/commit/8217a6e7105b682871211e5c93b1965f25198624) - refactor: derive executing-tool running state inside the external-store runtime; adapters now pass raw provider isRunning. ([@okisdev](https://github.com/okisdev))
  the assistant transport runtime enables tool invocations too, so it now keeps the thread running while a client tool executes instead of reporting idle.

- [#6328](https://github.com/assistant-ui/assistant-ui/pull/6328) [`6b797ca`](https://github.com/assistant-ui/assistant-ui/commit/6b797ca09fd63ac988dc7a2e60117ca2fe231f97) - refactor: share the runtime lifecycle callback invoker from core internal. ([@okisdev](https://github.com/okisdev))
  callback errors continue to be reported and swallowed through the shared invoker.

- [#6432](https://github.com/assistant-ui/assistant-ui/pull/6432) [`8a35fc8`](https://github.com/assistant-ui/assistant-ui/commit/8a35fc8bdd39dd57ec77b63a847c4e61ec5a21dc) - refactor: share the langchain converter layer with react-langgraph via the new @assistant-ui/react-langchain/converter subpath. @langchain/react becomes an optional peer of react-langchain. ([@okisdev](https://github.com/okisdev))

- [#6435](https://github.com/assistant-ui/assistant-ui/pull/6435) [`a2bda62`](https://github.com/assistant-ui/assistant-ui/commit/a2bda62f8f1bf1f4aa3d41f55b4a93fdf8f9c1ea) - fix: preserve reasoning fallback text when summary is empty ([@rupic-app](https://github.com/apps/rupic-app))

- [#6320](https://github.com/assistant-ui/assistant-ui/pull/6320) [`78d3137`](https://github.com/assistant-ui/assistant-ui/commit/78d3137352dbcae5552fbbd02039fb30672f6e87) - fix: tolerate messages without content in the converter and accumulator ([@Kinfe123](https://github.com/Kinfe123))

- [#6359](https://github.com/assistant-ui/assistant-ui/pull/6359) [`74ecdec`](https://github.com/assistant-ui/assistant-ui/commit/74ecdec49b74609dc82b65e1eb55b25d4a9645fd) - fix: skip malformed stream payloads instead of throwing ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6438](https://github.com/assistant-ui/assistant-ui/pull/6438) [`51e67ce`](https://github.com/assistant-ui/assistant-ui/commit/51e67ce8ebec663957117c85d4dd47cab4af13c6) - refactor: move shared pure converters to the converter seam. langgraph ui messages carrying the js sdk metadata.id parent field now attach to their assistant message. ([@okisdev](https://github.com/okisdev))

- [#6409](https://github.com/assistant-ui/assistant-ui/pull/6409) [`027f5e2`](https://github.com/assistant-ui/assistant-ui/commit/027f5e20e927b49fac5644283bd622a9725cf346) - refactor: share the pending tool-call scan, abortable thread load, and cloud create fallback via core. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`c70c911`](https://github.com/assistant-ui/assistant-ui/commit/c70c911d9537e6f3e87da44768e3363d65e6a19d), [`e0fa1e6`](https://github.com/assistant-ui/assistant-ui/commit/e0fa1e63d068c142ab3154eeddf6bbdb203ba463), [`b2f148e`](https://github.com/assistant-ui/assistant-ui/commit/b2f148ef81681745eeeb931a56f3c54719cb50e4), [`9dabbce`](https://github.com/assistant-ui/assistant-ui/commit/9dabbce426e284886e617f3178a7f50a2fbcbb94), [`0f0ebb6`](https://github.com/assistant-ui/assistant-ui/commit/0f0ebb6eb56a15d4976336839d2d74780e3bad4c), [`5a3e9f7`](https://github.com/assistant-ui/assistant-ui/commit/5a3e9f7c26c85af640a806fa8174508cbf3fb031), [`d24bcb2`](https://github.com/assistant-ui/assistant-ui/commit/d24bcb27a92701f614b10fd113941591d609ab1f), [`7adf047`](https://github.com/assistant-ui/assistant-ui/commit/7adf047d12e56d1e8faab67364b99fa0f3f38e39), [`43d52ad`](https://github.com/assistant-ui/assistant-ui/commit/43d52adfc7fb1b94d854454f36fedc40cb16e246), [`cdfc34d`](https://github.com/assistant-ui/assistant-ui/commit/cdfc34d57e86422666a12f4410e05bbe1c48dbdc), [`8626c1f`](https://github.com/assistant-ui/assistant-ui/commit/8626c1ffe1c6d56ec75073e795aa9fbf7493c3ed), [`4000eed`](https://github.com/assistant-ui/assistant-ui/commit/4000eed17a9bb97d854a44eb61d9d5b72634e66c), [`8217a6e`](https://github.com/assistant-ui/assistant-ui/commit/8217a6e7105b682871211e5c93b1965f25198624), [`3fcf338`](https://github.com/assistant-ui/assistant-ui/commit/3fcf3383ec002b4e43e27bd96f0b9a4148d7e6cd), [`4802d23`](https://github.com/assistant-ui/assistant-ui/commit/4802d238dd7411589a0ce40102c1c7e90fe53fc0), [`c3fd2b3`](https://github.com/assistant-ui/assistant-ui/commit/c3fd2b30443ac58019c6c22693c46e18deed18b4), [`231d148`](https://github.com/assistant-ui/assistant-ui/commit/231d14896f3a2b2bb65d7844e65eca17f9151399), [`7e03b66`](https://github.com/assistant-ui/assistant-ui/commit/7e03b669d08b4cadaf4b381a4d1e57c2fc22d139), [`1743d19`](https://github.com/assistant-ui/assistant-ui/commit/1743d1996e87421bba7f559f47673d695d3ecf30), [`1263c1f`](https://github.com/assistant-ui/assistant-ui/commit/1263c1fb8870ff1ba0a1c0e0ec3f3ea53a4c53da), [`465a7a6`](https://github.com/assistant-ui/assistant-ui/commit/465a7a68c9870e440040e70e9fe2cd062413de8e), [`531f61a`](https://github.com/assistant-ui/assistant-ui/commit/531f61a4d2f5fcee16821a6401d9d11394bf8339), [`5355528`](https://github.com/assistant-ui/assistant-ui/commit/5355528559bb575e11bbfbf6cac80203196cedaf), [`e97f7c6`](https://github.com/assistant-ui/assistant-ui/commit/e97f7c61365ef0f73686c7b596751802f1a1ddd2), [`a6d2da5`](https://github.com/assistant-ui/assistant-ui/commit/a6d2da5a0c021fbcd46ac3b56d5e4086edda1f64), [`6b797ca`](https://github.com/assistant-ui/assistant-ui/commit/6b797ca09fd63ac988dc7a2e60117ca2fe231f97), [`8a35fc8`](https://github.com/assistant-ui/assistant-ui/commit/8a35fc8bdd39dd57ec77b63a847c4e61ec5a21dc), [`a2bda62`](https://github.com/assistant-ui/assistant-ui/commit/a2bda62f8f1bf1f4aa3d41f55b4a93fdf8f9c1ea), [`16aa6c4`](https://github.com/assistant-ui/assistant-ui/commit/16aa6c4dae256c1106495c78c7411a02d5aa3949), [`bea47ed`](https://github.com/assistant-ui/assistant-ui/commit/bea47edbf19aa0258506ade5d73e9096e510b858), [`dfaa94f`](https://github.com/assistant-ui/assistant-ui/commit/dfaa94fca3ecdd8b0b0ab202f08dafd03c1e2ed5), [`a4bc54a`](https://github.com/assistant-ui/assistant-ui/commit/a4bc54afa976423b6310a2d5be350df0f3b41e42), [`546dae8`](https://github.com/assistant-ui/assistant-ui/commit/546dae8c474463a0c228696e16d250bb9a3578ae), [`a06be56`](https://github.com/assistant-ui/assistant-ui/commit/a06be56bfe75f869bb44f1d92949e35516f64686), [`96d4ddf`](https://github.com/assistant-ui/assistant-ui/commit/96d4ddf53398e2e952f3bc365539f2d6f6fd85e4), [`fd471e9`](https://github.com/assistant-ui/assistant-ui/commit/fd471e94babf7b6580e06bbea2b7a8cdd4882869), [`c8db434`](https://github.com/assistant-ui/assistant-ui/commit/c8db4344d5b597cec7484defc9224a65e41e38d8), [`bc55058`](https://github.com/assistant-ui/assistant-ui/commit/bc550585b16f1ae0379fb45dd01bd90ce7faf0eb), [`0221348`](https://github.com/assistant-ui/assistant-ui/commit/0221348df3770f590b34ef45e2c175e8de385e16), [`c415384`](https://github.com/assistant-ui/assistant-ui/commit/c415384e392426384c857f1ca00c69128075bf57), [`5bba723`](https://github.com/assistant-ui/assistant-ui/commit/5bba723caa79600c1c568d0deb937fca8acb0b54), [`0188899`](https://github.com/assistant-ui/assistant-ui/commit/018889996bbc9aefcfc503e12159dfe76f793b40), [`ac7ec15`](https://github.com/assistant-ui/assistant-ui/commit/ac7ec15e118a9279dd60521b839ecc38983675c5), [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d), [`51e67ce`](https://github.com/assistant-ui/assistant-ui/commit/51e67ce8ebec663957117c85d4dd47cab4af13c6), [`027f5e2`](https://github.com/assistant-ui/assistant-ui/commit/027f5e20e927b49fac5644283bd622a9725cf346), [`ebabca4`](https://github.com/assistant-ui/assistant-ui/commit/ebabca49de57630a2040af0ed59c058da95483d7), [`f96e22f`](https://github.com/assistant-ui/assistant-ui/commit/f96e22ffa8c85cbfc4a878db4f371c510070066d), [`fc7f72f`](https://github.com/assistant-ui/assistant-ui/commit/fc7f72f0f846848e8c88eaba2131d4ef0005feab), [`bfc8bef`](https://github.com/assistant-ui/assistant-ui/commit/bfc8bef9f1ee6cb4cb25f83488a0e4ce1a393ff3), [`2cd5cbc`](https://github.com/assistant-ui/assistant-ui/commit/2cd5cbcf78c586b7557421b00e9c996c62bd7f43), [`105af3e`](https://github.com/assistant-ui/assistant-ui/commit/105af3eaea2093df271d9c44642e1c04d5f5cf7c), [`4c3194a`](https://github.com/assistant-ui/assistant-ui/commit/4c3194aca4470753a2a37e244cb5e3fb27cbc76b), [`0064d1e`](https://github.com/assistant-ui/assistant-ui/commit/0064d1e859171e271c11cec07f4dcde7d0d023bc)]:
  - @assistant-ui/core@0.3.16
  - assistant-cloud@0.1.42
  - assistant-stream@0.3.40
  - @assistant-ui/react-langchain@0.0.28
  - @assistant-ui/store@0.3.11

## 0.14.24

### Patch Changes

- [#6004](https://github.com/assistant-ui/assistant-ui/pull/6004) [`749df6f`](https://github.com/assistant-ui/assistant-ui/commit/749df6f9d6bab99b13ed04556fa11b86bb2ffeb0) - fix: drop queued runs when the runtime unmounts ([@rupic-app](https://github.com/apps/rupic-app))

- [#6024](https://github.com/assistant-ui/assistant-ui/pull/6024) [`2b4d40b`](https://github.com/assistant-ui/assistant-ui/commit/2b4d40be24d18aa6906a6b109a199853f0ac9cc9) - fix: preserve runConfig across LangGraph tool and interrupt resumes ([@rupic-app](https://github.com/apps/rupic-app))

- [#6069](https://github.com/assistant-ui/assistant-ui/pull/6069) [`c677e65`](https://github.com/assistant-ui/assistant-ui/commit/c677e65a5e6edb68e5b2da4e879a67573d264d49) - fix: keep frontend tool resumes separated by LangGraph run ([@okisdev](https://github.com/okisdev))

- [#5929](https://github.com/assistant-ui/assistant-ui/pull/5929) [`0f6e9e9`](https://github.com/assistant-ui/assistant-ui/commit/0f6e9e9b56c648249781cef7689f4587209948d0) - chore: replace stale example model ids with gpt-5.6-luna ([@okisdev](https://github.com/okisdev))

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#6002](https://github.com/assistant-ui/assistant-ui/pull/6002) [`1dbe4d9`](https://github.com/assistant-ui/assistant-ui/commit/1dbe4d959947653864de7b10c189d703e443d5e2) - fix(react-langgraph): cancel active streams on hook unmount ([@rupic-app](https://github.com/apps/rupic-app))

- [#5550](https://github.com/assistant-ui/assistant-ui/pull/5550) [`4e47c7f`](https://github.com/assistant-ui/assistant-ui/commit/4e47c7fe72f876f31196971399835564ba505f34) - fix: drop in-session attachment duplicates from converted message content ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`ac0c836`](https://github.com/assistant-ui/assistant-ui/commit/ac0c8364a0f25555f693e4354d07c411e65f5489), [`c3fd447`](https://github.com/assistant-ui/assistant-ui/commit/c3fd447f23cbaa36381b2f62058b420bd54cc148), [`f9529bf`](https://github.com/assistant-ui/assistant-ui/commit/f9529bfdea5018505ef393fe46e93809a0012032), [`f9529bf`](https://github.com/assistant-ui/assistant-ui/commit/f9529bfdea5018505ef393fe46e93809a0012032), [`bd01e8b`](https://github.com/assistant-ui/assistant-ui/commit/bd01e8bd38493565727644326997e1dd0c817d90), [`05b94bd`](https://github.com/assistant-ui/assistant-ui/commit/05b94bd5ec879fbf87165385028000eb01e47396), [`cef671d`](https://github.com/assistant-ui/assistant-ui/commit/cef671d63d173bd30fcef268b1539f1a64cf5f39), [`ef7f70d`](https://github.com/assistant-ui/assistant-ui/commit/ef7f70d4fc05195d6386f8e2d072d3deaef1e56a), [`4a2a76f`](https://github.com/assistant-ui/assistant-ui/commit/4a2a76f8ef3a9bb4d61e84e834bf22868c54b200), [`04e967c`](https://github.com/assistant-ui/assistant-ui/commit/04e967cb32eaea5c265533d3616845639dfcf3a2), [`39db2ff`](https://github.com/assistant-ui/assistant-ui/commit/39db2ff60c6392267d88bbc42d63aa32dd9be0fe), [`0e91e27`](https://github.com/assistant-ui/assistant-ui/commit/0e91e277ebe218e891d1c318a18eec230ee4f981), [`c5bc8ed`](https://github.com/assistant-ui/assistant-ui/commit/c5bc8ed0c78e8fb66a6c21c596765caeccef3aec), [`a2a753b`](https://github.com/assistant-ui/assistant-ui/commit/a2a753b71cf8e2c531a8006060eb9931a44824d8), [`2b0fec7`](https://github.com/assistant-ui/assistant-ui/commit/2b0fec76d8abff2b013aa05eb2a5d62545325da2), [`bec0753`](https://github.com/assistant-ui/assistant-ui/commit/bec075348dbdcd377c38074dd179d2751463ba35), [`4326079`](https://github.com/assistant-ui/assistant-ui/commit/4326079bfca7cdaac75497958be39e132343b26c), [`3d68b16`](https://github.com/assistant-ui/assistant-ui/commit/3d68b168e23bb0fd63853b41368d46f8199a3874), [`98795aa`](https://github.com/assistant-ui/assistant-ui/commit/98795aa266f724d512b973d791ce08fe4c21c2c5), [`9d920cc`](https://github.com/assistant-ui/assistant-ui/commit/9d920cc89c25459e602ee0c3037b5f84fd626e01), [`1b9c33d`](https://github.com/assistant-ui/assistant-ui/commit/1b9c33d114ab1589f0592fabda58ca63265265c6), [`d68918e`](https://github.com/assistant-ui/assistant-ui/commit/d68918ee5c862ca6a261a01ea0b961e7b2b66af2), [`74dca03`](https://github.com/assistant-ui/assistant-ui/commit/74dca0330e907428ec11b85fb1a33306368ddae7), [`87bf950`](https://github.com/assistant-ui/assistant-ui/commit/87bf95093f6b3f38406b5317545ce697e4979e6d), [`5a01343`](https://github.com/assistant-ui/assistant-ui/commit/5a01343f87ba3282004a08ef014dc3d51f3ce3cf), [`0f6e9e9`](https://github.com/assistant-ui/assistant-ui/commit/0f6e9e9b56c648249781cef7689f4587209948d0), [`f0d1d48`](https://github.com/assistant-ui/assistant-ui/commit/f0d1d48842b61c8f781771375e3893d189321c2d), [`b80a6be`](https://github.com/assistant-ui/assistant-ui/commit/b80a6be3db5b5558792e5e0e267db45c133d248e), [`01580e3`](https://github.com/assistant-ui/assistant-ui/commit/01580e3b8b660542743d63ed79dd02026bb649e4), [`ab7f49f`](https://github.com/assistant-ui/assistant-ui/commit/ab7f49fcb91b8a9d96408426da3259c99f619649), [`e8c53e9`](https://github.com/assistant-ui/assistant-ui/commit/e8c53e9ce2b687e0342cbb9158191300827f75e9), [`53ae80f`](https://github.com/assistant-ui/assistant-ui/commit/53ae80f67f7cd82f5af1751f1d73ade437ba7136), [`5f4dee5`](https://github.com/assistant-ui/assistant-ui/commit/5f4dee5e233c2918b61719ef1b91397bad856762), [`d79b87d`](https://github.com/assistant-ui/assistant-ui/commit/d79b87df08d4a7684831e1fa4a2ba8acea3938ff), [`645c56b`](https://github.com/assistant-ui/assistant-ui/commit/645c56bedafc493c022b782724e44872f9b6e4a9), [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e), [`2da61a3`](https://github.com/assistant-ui/assistant-ui/commit/2da61a3be3e8e3f61a4d9310b1845325c44d8ac7), [`0131fc7`](https://github.com/assistant-ui/assistant-ui/commit/0131fc741624dad2a0c2a60b4a29eb106e0511aa), [`a934d03`](https://github.com/assistant-ui/assistant-ui/commit/a934d03a14fb5e2afa6a7647b82a0018d4a66b1d), [`b6d7b2b`](https://github.com/assistant-ui/assistant-ui/commit/b6d7b2b1c553433784a5e52ac411c9c544d8d0c1), [`bc337af`](https://github.com/assistant-ui/assistant-ui/commit/bc337af975bb69c0127a7b42ae48790ab8e3440b), [`dc6eb2f`](https://github.com/assistant-ui/assistant-ui/commit/dc6eb2f9098e1fd9de112b44a5dfd46d3bcea249), [`ce57458`](https://github.com/assistant-ui/assistant-ui/commit/ce574588a32f806ebf37e9c2c4457569b1269348), [`ab7ead9`](https://github.com/assistant-ui/assistant-ui/commit/ab7ead9dae979daafd5fb423d4e636cb41b8ed26), [`067ef52`](https://github.com/assistant-ui/assistant-ui/commit/067ef528f725fb77a892049bd8d6bbc5422baaa4), [`f44163f`](https://github.com/assistant-ui/assistant-ui/commit/f44163f8030e8a12d33f1412de96ecdda4000f7c), [`e5bf0ef`](https://github.com/assistant-ui/assistant-ui/commit/e5bf0ef9739be0579bb4fb4bb175dc0cdd3143fc), [`a2ab997`](https://github.com/assistant-ui/assistant-ui/commit/a2ab997dc645923fa8ebbca5e8e050d467a69cf4), [`fc9dd90`](https://github.com/assistant-ui/assistant-ui/commit/fc9dd90e25db8635a42e8961f4e371ce09457523), [`0e2a230`](https://github.com/assistant-ui/assistant-ui/commit/0e2a23073b3b62ebd2e614858cd910c75886977c), [`d800f8b`](https://github.com/assistant-ui/assistant-ui/commit/d800f8bbee28f5fe3693f2ec2c8682f4dad2ae62), [`f5b39d4`](https://github.com/assistant-ui/assistant-ui/commit/f5b39d415b447d881bf269d08577d31a9646b0fd), [`26f40c1`](https://github.com/assistant-ui/assistant-ui/commit/26f40c1304b5b4dcd081303bd69a5ec95a37334e), [`f618ab6`](https://github.com/assistant-ui/assistant-ui/commit/f618ab692eed3662a60a15d474c1c16715edb012), [`d80e988`](https://github.com/assistant-ui/assistant-ui/commit/d80e9882c4ec0a7662df28546ddd92cc1f0b1fcd), [`7f944be`](https://github.com/assistant-ui/assistant-ui/commit/7f944be666ab4f59d35e68c721bfb93ca7551522), [`f37f595`](https://github.com/assistant-ui/assistant-ui/commit/f37f5952171240eb04c1fe3395d4c9afe4b5ccc8), [`74dca03`](https://github.com/assistant-ui/assistant-ui/commit/74dca0330e907428ec11b85fb1a33306368ddae7), [`1b9c33d`](https://github.com/assistant-ui/assistant-ui/commit/1b9c33d114ab1589f0592fabda58ca63265265c6), [`82e2bde`](https://github.com/assistant-ui/assistant-ui/commit/82e2bde62d0b3b31ec445c939c719ab72cd8ff23), [`52df42d`](https://github.com/assistant-ui/assistant-ui/commit/52df42da5d7c4e9610469f64b8e3fe8fd690d7cd), [`6c9e7dd`](https://github.com/assistant-ui/assistant-ui/commit/6c9e7ddf584394ce63c3bc5f17bafcb28face442), [`837ef1b`](https://github.com/assistant-ui/assistant-ui/commit/837ef1b21fead90a2a4176f209dbb01ed6ccae62), [`7748e15`](https://github.com/assistant-ui/assistant-ui/commit/7748e15acf9d7d16701296e9ef89e1757ec346b3), [`72705c3`](https://github.com/assistant-ui/assistant-ui/commit/72705c39b3241a5a61919baeee3996ddbfe4cf48), [`0d2e23f`](https://github.com/assistant-ui/assistant-ui/commit/0d2e23f5597c2500da03ac417bfee1defd2d808e), [`4446d45`](https://github.com/assistant-ui/assistant-ui/commit/4446d458e8fc904b66f306749d4e389cb1c46e60), [`e8997d9`](https://github.com/assistant-ui/assistant-ui/commit/e8997d922d15d0de0d20558ce0735fa3e844f27f), [`bfe47b6`](https://github.com/assistant-ui/assistant-ui/commit/bfe47b699ca1ed7e6c222ad1fc5a33b21ec8a4af), [`ceb8c16`](https://github.com/assistant-ui/assistant-ui/commit/ceb8c166fe233fa8235b3ab4cece8f636c77a164), [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e), [`7ea9de1`](https://github.com/assistant-ui/assistant-ui/commit/7ea9de1204687585297c62981183015cac0baa99), [`72a6272`](https://github.com/assistant-ui/assistant-ui/commit/72a6272434a1e5964047c7158c49db37295e5f4e), [`51886b2`](https://github.com/assistant-ui/assistant-ui/commit/51886b2ce2e023708c3a07b3241f09181e57b418), [`3053195`](https://github.com/assistant-ui/assistant-ui/commit/3053195d8b62b1338335cb5b424f15cd5dda7c83), [`44e574f`](https://github.com/assistant-ui/assistant-ui/commit/44e574f8c17dd5603933ec74821eecd08e94e371), [`14c3b5a`](https://github.com/assistant-ui/assistant-ui/commit/14c3b5a25afe2b2f37760dfe8003818b2e4f72d3)]:
  - @assistant-ui/core@0.3.14
  - @assistant-ui/store@0.3.10
  - assistant-cloud@0.1.41
  - assistant-stream@0.3.38

## 0.14.23

### Patch Changes

- [#5730](https://github.com/assistant-ui/assistant-ui/pull/5730) [`6c9560d`](https://github.com/assistant-ui/assistant-ui/commit/6c9560d145d8cd4699002ad305005e8b83a94342) - chore: drop dependencies that are never imported ([@okisdev](https://github.com/okisdev))

- [#5742](https://github.com/assistant-ui/assistant-ui/pull/5742) [`f551562`](https://github.com/assistant-ui/assistant-ui/commit/f551562162f43b2bbeb2bb46d39b68243ca1d35a) - fix: skip RemoveMessage explicitly in convertLangChainMessages ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`f551562`](https://github.com/assistant-ui/assistant-ui/commit/f551562162f43b2bbeb2bb46d39b68243ca1d35a), [`dc7b77d`](https://github.com/assistant-ui/assistant-ui/commit/dc7b77dca65ad8d0384e8aec268a4141dc8bd0da), [`0ae51a8`](https://github.com/assistant-ui/assistant-ui/commit/0ae51a8e8c4c49c4b8810b9c64845eeeded8b9bc), [`d1b7097`](https://github.com/assistant-ui/assistant-ui/commit/d1b7097ca86e84698fcfaabd1b310e30612dd32c), [`e319574`](https://github.com/assistant-ui/assistant-ui/commit/e319574df10df2dbf2d57fc2bcf7cb92d3c6a2e6)]:
  - @assistant-ui/core@0.3.11
  - assistant-stream@0.3.37

## 0.14.22

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8), [`ab57969`](https://github.com/assistant-ui/assistant-ui/commit/ab5796932c97bc5bade19022e2ac8762949d2967)]:
  - assistant-stream@0.3.36
  - assistant-cloud@0.1.39
  - @assistant-ui/core@0.3.10
  - @assistant-ui/store@0.3.8

## 0.14.21

### Patch Changes

- [#5681](https://github.com/assistant-ui/assistant-ui/pull/5681) [`159b707`](https://github.com/assistant-ui/assistant-ui/commit/159b707794939b31777d4fd515d22303f0925c41) - fix: isolate stream event callback errors ([@Kinfe123](https://github.com/Kinfe123))

- Updated dependencies [[`456b056`](https://github.com/assistant-ui/assistant-ui/commit/456b056b2859994bf49ed5cc4cf031f0601e2174), [`99d09c8`](https://github.com/assistant-ui/assistant-ui/commit/99d09c828c04bfca35d091e73f29c6d6643dfb01), [`a88751d`](https://github.com/assistant-ui/assistant-ui/commit/a88751d71edfd2516f266ce8889081749fba4e5a), [`79253f2`](https://github.com/assistant-ui/assistant-ui/commit/79253f2a5e0a637c8907ba30859f308ff6dcd1c4), [`4e99deb`](https://github.com/assistant-ui/assistant-ui/commit/4e99deb80dc3401480f80c7bef31acbf86a71573), [`2af514c`](https://github.com/assistant-ui/assistant-ui/commit/2af514cabbf6d7d52cb0fd20ef8d1e842294ebb3)]:
  - assistant-stream@0.3.35
  - @assistant-ui/core@0.3.8
  - @assistant-ui/store@0.3.7

## 0.14.20

### Patch Changes

- [#5650](https://github.com/assistant-ui/assistant-ui/pull/5650) [`34cec64`](https://github.com/assistant-ui/assistant-ui/commit/34cec64fcfbdef0e101d731f5518e9075d989e2f) - feat: two-lane, placement-aware message queue with steer-by-default mid-run sends ([@Yonom](https://github.com/Yonom))

  `ExternalThreadQueueAdapter` is reshaped: `enqueue(message, { steer })` splits into
  `enqueue(message)` / `steer(message)`, `steer(queueItemId)` becomes
  `move(queueItemId, { lane: "steer", insertAfter: null })`, `clear(reason)` is dropped
  (queue clear policy is now host-owned), and `steerItems` / `move` / `edit` and
  `QueueItemState.parts` are required.

- Updated dependencies [[`dcacd9b`](https://github.com/assistant-ui/assistant-ui/commit/dcacd9bc45117f9beca698006fd67616d2c1ca61), [`d52928d`](https://github.com/assistant-ui/assistant-ui/commit/d52928db2c83a3ba6f25bf8c6b21934571dd4622), [`d8a59ad`](https://github.com/assistant-ui/assistant-ui/commit/d8a59ad5d75f220e76e689d4191855c244ddc20a), [`e70da91`](https://github.com/assistant-ui/assistant-ui/commit/e70da91866a5ac880472fbcf23039909270f7623), [`aac3a8c`](https://github.com/assistant-ui/assistant-ui/commit/aac3a8cb8824472f694226a4c53829a0a693072e), [`aa302ee`](https://github.com/assistant-ui/assistant-ui/commit/aa302eeaacd399f58b74b64eb3a1e17d9ea97e03), [`aa302ee`](https://github.com/assistant-ui/assistant-ui/commit/aa302eeaacd399f58b74b64eb3a1e17d9ea97e03), [`34cec64`](https://github.com/assistant-ui/assistant-ui/commit/34cec64fcfbdef0e101d731f5518e9075d989e2f)]:
  - @assistant-ui/store@0.3.4
  - @assistant-ui/core@0.3.6
  - assistant-stream@0.3.34

## 0.14.19

### Patch Changes

- [#5428](https://github.com/assistant-ui/assistant-ui/pull/5428) [`b7fb621`](https://github.com/assistant-ui/assistant-ui/commit/b7fb621400beed9e70c0b25f8198497c576b0fc1) - fix: report thread loading on the first render frame ([@Kinfe123](https://github.com/Kinfe123))

- [#5543](https://github.com/assistant-ui/assistant-ui/pull/5543) [`571fbef`](https://github.com/assistant-ui/assistant-ui/commit/571fbefe85158f009a27de7cf374e56613a46675) - fix: `cancelRun` now settles a run whose stream hangs instead of yielding ([@okisdev](https://github.com/okisdev))

  `sendMessage` consumed the caller's stream with `for await`, so a stream that ignores its `abortSignal` and then parks awaiting its own work left the loop waiting on `next()` with nothing to wake it. The run never settled, `isRunning` stayed on, and anything serialized behind it never started. [#5525](https://github.com/assistant-ui/assistant-ui/issues/5525) stopped such a stream from being applied after cancellation, but only once it yielded again.

  The stream is now consumed through a wrapper that reports it as exhausted at cancellation, and finalizes it without waiting for a source that would not settle either. The await that opens the stream is raced against cancellation too, since a stream that parks before handing the iterable over stranded the run the same way.

- [#5439](https://github.com/assistant-ui/assistant-ui/pull/5439) [`ece5a54`](https://github.com/assistant-ui/assistant-ui/commit/ece5a5422e8b45429e1681b7a845d68be2879834) - feat: sourceType opt-in on file message parts so attachment adapters can send url/id file references ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5530](https://github.com/assistant-ui/assistant-ui/pull/5530) [`6393874`](https://github.com/assistant-ui/assistant-ui/commit/6393874740527dc74e3c58c8068b6283e3c4e7b8) - fix(react-langgraph): preserve sends racing thread load and cancellation ([@rupic-app](https://github.com/apps/rupic-app))

- [#5503](https://github.com/assistant-ui/assistant-ui/pull/5503) [`130da9a`](https://github.com/assistant-ui/assistant-ui/commit/130da9a041f279b5e8a38e9d710f8b5f022b2c18) - fix: surface an audio response transcript instead of rendering a blank message ([@okisdev](https://github.com/okisdev))

- [#5444](https://github.com/assistant-ui/assistant-ui/pull/5444) [`edb60a4`](https://github.com/assistant-ui/assistant-ui/commit/edb60a47ea6c84692e7d15f191f55109d505d734) - fix: carry audio through file message parts in both converter directions ([@okisdev](https://github.com/okisdev))

  A `file` part with an audio media type now goes out as a LangChain `audio` block, so it reaches a provider's audio input instead of the document path. Inbound, an `audio` block now converts to a `file` part rather than `Unstable_AudioMessagePart`, which keeps the round trip stable, stops dropping audio on assistant messages, and stops dropping audio whose media type is neither mp3 nor wav. Code reading `Unstable_AudioMessagePart` from these converters should read `file` parts with an `audio/*` mime type instead.

- [#5525](https://github.com/assistant-ui/assistant-ui/pull/5525) [`73ea858`](https://github.com/assistant-ui/assistant-ui/commit/73ea858144f35de54dd79b9d1ef15301fa52bcca) - fix: make `cancelRun` a hard stop. the abort signal is handed to the caller's `stream`, so a callback that does not check it kept feeding chunks into the thread after cancellation; the consume loop now stops on its own. ([@okisdev](https://github.com/okisdev))

- [#5531](https://github.com/assistant-ui/assistant-ui/pull/5531) [`3f43946`](https://github.com/assistant-ui/assistant-ui/commit/3f43946bb83386603afe81feca55e1296781837f) - feat: register `onRefetchThread`, so `threads.reloadMainThread()` refetches in place instead of remounting the runtime hook. The load effect body moves into a shared `runLoad(purpose)` with one `AbortController` per in-flight load, and a refetch goes through the same load boundary the initial load already uses, so it merges into whatever a run has produced since rather than replacing it. A run in progress is left alone: it is neither cancelled nor reset, because the merge already decides what each side keeps. A refetch that arrives while the initial load is still in flight defers to it, a new run supersedes an in-flight refetch, and one still in flight at unmount is aborted. ([@okisdev](https://github.com/okisdev))

- [#5504](https://github.com/assistant-ui/assistant-ui/pull/5504) [`f434ebd`](https://github.com/assistant-ui/assistant-ui/commit/f434ebd0ceb0f62845444b57d480d106501e196a) - fix: preserve file attachment filenames in LangChain blocks ([@Gujiassh](https://github.com/Gujiassh))

  Add filenames at the top level of outbound file blocks so LangChain v0-to-v1 normalization keeps them available to provider translators. Keep the existing metadata field for consumers that read it.

- Updated dependencies [[`b19c2f5`](https://github.com/assistant-ui/assistant-ui/commit/b19c2f5efd37e1203502c76d92e0554b63020952), [`01140bd`](https://github.com/assistant-ui/assistant-ui/commit/01140bde14fbfa89af9bdd080bbf79b3a509b524), [`8c99934`](https://github.com/assistant-ui/assistant-ui/commit/8c99934ca7fe9a8ffea0aa972e3579ff74e18553), [`ece5a54`](https://github.com/assistant-ui/assistant-ui/commit/ece5a5422e8b45429e1681b7a845d68be2879834), [`2fdff87`](https://github.com/assistant-ui/assistant-ui/commit/2fdff878211979b1f24d746bf2f16d8b6254102d), [`90b3003`](https://github.com/assistant-ui/assistant-ui/commit/90b3003b943e083fa6cd81e30181bf5b88904361), [`4c313cf`](https://github.com/assistant-ui/assistant-ui/commit/4c313cfabe9802a7e59362c323ec926a24d089d4), [`55b2824`](https://github.com/assistant-ui/assistant-ui/commit/55b282476bf3075beff391978a72a13968b6418a), [`22b05a4`](https://github.com/assistant-ui/assistant-ui/commit/22b05a43ec921a6dd7015692a77a746656a61f5f), [`f913c21`](https://github.com/assistant-ui/assistant-ui/commit/f913c2142708d8cd1f4ac63bd801e5b6defcb74e), [`c868710`](https://github.com/assistant-ui/assistant-ui/commit/c8687104b0407f424d55dd0a369d692fe7a4c708), [`011e275`](https://github.com/assistant-ui/assistant-ui/commit/011e275c4df5cd85942b5fd545a74d9c7cf549a6), [`da32fe0`](https://github.com/assistant-ui/assistant-ui/commit/da32fe0b2f51c8a340935c5f4d2e31e747d39460), [`f913c21`](https://github.com/assistant-ui/assistant-ui/commit/f913c2142708d8cd1f4ac63bd801e5b6defcb74e), [`5bb2573`](https://github.com/assistant-ui/assistant-ui/commit/5bb25733674396d496046b7c5443366171d0e8cf), [`5ececc1`](https://github.com/assistant-ui/assistant-ui/commit/5ececc1df536e098f8ee252addd2e62be7d61a7a)]:
  - @assistant-ui/core@0.3.4
  - assistant-stream@0.3.32
  - @assistant-ui/store@0.3.3

## 0.14.18

### Patch Changes

- [#5390](https://github.com/assistant-ui/assistant-ui/pull/5390) [`c0ec779`](https://github.com/assistant-ui/assistant-ui/commit/c0ec7797b92c51ea6748ee9e1103cebcb5223c68) - fix: route the values-path message reconcile through appendMessage ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`aa74b0d`](https://github.com/assistant-ui/assistant-ui/commit/aa74b0d7c5e334385fabbe48ed79e90b36f63029), [`6e5c450`](https://github.com/assistant-ui/assistant-ui/commit/6e5c450d71242acda30b41c8601b7edb6ed5c701), [`59ec21b`](https://github.com/assistant-ui/assistant-ui/commit/59ec21b5f610aaf7c0082508b3a6cbf950ffc1db), [`4fd698b`](https://github.com/assistant-ui/assistant-ui/commit/4fd698ba5a3b23ea57b667a02c6f784147f5c42d)]:
  - @assistant-ui/core@0.3.3

## 0.14.17

### Patch Changes

- [#5329](https://github.com/assistant-ui/assistant-ui/pull/5329) [`f30b54c`](https://github.com/assistant-ui/assistant-ui/commit/f30b54c9856d50a18f738c4d485c02bcd039151c) - refactor: move createRuntimeExtras to the @assistant-ui/core/react entry and drop the internal re-export ([@okisdev](https://github.com/okisdev))

- [#5223](https://github.com/assistant-ui/assistant-ui/pull/5223) [`faea45d`](https://github.com/assistant-ui/assistant-ui/commit/faea45dfc84de78c449f13073d88cf617dd90521) - fix: forward audio parts as base64 audio blocks and skip data parts instead of throwing ([@ShobhitPatra](https://github.com/ShobhitPatra))

- Updated dependencies [[`d2e7a4a`](https://github.com/assistant-ui/assistant-ui/commit/d2e7a4a1c71c214fd8c4363ec16e879d1122639e), [`ecd7c87`](https://github.com/assistant-ui/assistant-ui/commit/ecd7c879cace69d6371b3f673c52a80669377fc0), [`2daf2d5`](https://github.com/assistant-ui/assistant-ui/commit/2daf2d5dfcb77938f6deb63d048575540e1806a2), [`a5bdbed`](https://github.com/assistant-ui/assistant-ui/commit/a5bdbed993d8f14c919b692b40d51f5cd64467b9), [`fb993c3`](https://github.com/assistant-ui/assistant-ui/commit/fb993c34ca1623bac373137c5ab207dd79cb500c), [`3ae058c`](https://github.com/assistant-ui/assistant-ui/commit/3ae058c5d275e2444701da70a6513528439ecb3e), [`f30b54c`](https://github.com/assistant-ui/assistant-ui/commit/f30b54c9856d50a18f738c4d485c02bcd039151c), [`936c52c`](https://github.com/assistant-ui/assistant-ui/commit/936c52c4301b89242572d9890c870050f63cbe93), [`ee87dd9`](https://github.com/assistant-ui/assistant-ui/commit/ee87dd9fef1389165bbfe0019be2a6995b2cfb24), [`e41734c`](https://github.com/assistant-ui/assistant-ui/commit/e41734c102a192ab772703899d7980bb5c055d07), [`1c5266c`](https://github.com/assistant-ui/assistant-ui/commit/1c5266c1fb32bc71647fedc485372f6ffa25171f), [`cdcdbd0`](https://github.com/assistant-ui/assistant-ui/commit/cdcdbd0a9354483a72edbc01f51a850a1d6b5dc5), [`42dbc69`](https://github.com/assistant-ui/assistant-ui/commit/42dbc697642c0fa327728860f78a8ce5270bf32d), [`25f1e4f`](https://github.com/assistant-ui/assistant-ui/commit/25f1e4f9d33073216458d3c5a05e8d79845d4b3b), [`d16e62d`](https://github.com/assistant-ui/assistant-ui/commit/d16e62d25b5c1e7e2bc1504fb4a5e97c3c25b6e3), [`60d049e`](https://github.com/assistant-ui/assistant-ui/commit/60d049eeadf681f4235157c903543493c98cc258), [`8643393`](https://github.com/assistant-ui/assistant-ui/commit/8643393490ebe1aa86661f705bb9ac907bfb4eac), [`2eca438`](https://github.com/assistant-ui/assistant-ui/commit/2eca4386778618f555258855ee6612eb44d89bb2), [`23ee5db`](https://github.com/assistant-ui/assistant-ui/commit/23ee5dbb60e6ac7993b8ce4023fb63a5f7eea713)]:
  - @assistant-ui/store@0.3.2
  - @assistant-ui/core@0.3.2
  - assistant-stream@0.3.31

## 0.14.16

### Patch Changes

- [#5293](https://github.com/assistant-ui/assistant-ui/pull/5293) [`371ce37`](https://github.com/assistant-ui/assistant-ui/commit/371ce3724abf284779bdca8c048315869a05cbfa) - fix: honor LangChain RemoveMessage (type: "remove") in `updates` events instead of crashing ([@rupic-app](https://github.com/apps/rupic-app))

  A LangGraph `updates` stream event carrying a `RemoveMessage` (history pruning,
  `SummarizationMiddleware`, etc.) crashed the thread view with
  `TypeError: Cannot read properties of undefined (reading 'role')`.
  `extractMessagesFromUpdates` fed the remove message to the accumulator,
  `convertLangChainMessages` returned `undefined` for the unknown `type`, and
  `chunkExternalMessages` then read `.role` on that `undefined`.

  `LangGraphMessageAccumulator.addMessages`/`addMessageWithMetadata` now delete
  the message with the matching `id` (mirroring server-side `messagesStateReducer`
  and the existing `remove-ui` handling in `applyUIUpdate`), and
  `convertLangChainMessages` gains a `default` branch that returns `[]` for
  unknown message types so the converter never returns `undefined` into a
  `.role` read.

  The `REMOVE_ALL_MESSAGES` sentinel (`id: "__remove_all__"`, emitted by e.g.
  LangChain's `SummarizationMiddleware`) clears every accumulated message
  immediately, matching the server-side reducer's clear-all semantics.

- Updated dependencies [[`1bbaa46`](https://github.com/assistant-ui/assistant-ui/commit/1bbaa467b209986be5dff004be7bc83b27424e2c), [`3a762ed`](https://github.com/assistant-ui/assistant-ui/commit/3a762edd7e4645ea4aa50691bab680af73e5cff6), [`9aac054`](https://github.com/assistant-ui/assistant-ui/commit/9aac05421576813847c4bb0a9d9e864727725800), [`a8cd1c9`](https://github.com/assistant-ui/assistant-ui/commit/a8cd1c9ff95bae0921cbd7f7930c05be6d6192a0)]:
  - @assistant-ui/core@0.3.1
  - @assistant-ui/store@0.3.1
  - assistant-stream@0.3.30

## 0.14.15

### Patch Changes

- [#5285](https://github.com/assistant-ui/assistant-ui/pull/5285) [`d72c2b6`](https://github.com/assistant-ui/assistant-ui/commit/d72c2b6b5fd0e0158b07ecf00bfe4c8ac5b3e861) - refactor: migrate to aui property accessors ([@Yonom](https://github.com/Yonom))

- [#5270](https://github.com/assistant-ui/assistant-ui/pull/5270) [`dcc41bb`](https://github.com/assistant-ui/assistant-ui/commit/dcc41bb50948f64744a052b22720f0f8dffa510e) - feat: render-bound immutable aui instances — derived scopes resolve to client instances during render and are frozen into the returned client; structural swaps produce a new client through React while value updates never change client identity. Removes the PartByIndexProvider lastPartRef guards and the useClientLookup stale-index clamp. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321), [`ae5f831`](https://github.com/assistant-ui/assistant-ui/commit/ae5f83129b20edb38b7f9e7f92b6c60f3c8fe8d9), [`a196711`](https://github.com/assistant-ui/assistant-ui/commit/a1967113d52c6e5751af7ae4109c13b6a322fe23), [`f78e579`](https://github.com/assistant-ui/assistant-ui/commit/f78e5794d8d9d2f1c815485cb39a56f1072ed795), [`dcc41bb`](https://github.com/assistant-ui/assistant-ui/commit/dcc41bb50948f64744a052b22720f0f8dffa510e), [`2f5d0d4`](https://github.com/assistant-ui/assistant-ui/commit/2f5d0d441caf6a152bf4eef13566a2f9a161541c)]:
  - @assistant-ui/store@0.3.0
  - @assistant-ui/core@0.3.0
  - assistant-stream@0.3.29

## 0.14.14

### Patch Changes

- [#5208](https://github.com/assistant-ui/assistant-ui/pull/5208) [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a) - Adopt `erasableSyntaxOnly`; public enums are now `as const` objects. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`f9c1b0f`](https://github.com/assistant-ui/assistant-ui/commit/f9c1b0fec5ac4cae09c1c9da77f901c0799140ad), [`235c17e`](https://github.com/assistant-ui/assistant-ui/commit/235c17e22acae8a643c583905f3bf90955651794), [`6225d6a`](https://github.com/assistant-ui/assistant-ui/commit/6225d6a6e1bc1be99983e19441e62d0bbd849ac5), [`801781c`](https://github.com/assistant-ui/assistant-ui/commit/801781c18b8097e0cd968f1421a43beaf41fdf24), [`d4bdf2c`](https://github.com/assistant-ui/assistant-ui/commit/d4bdf2c50f741912c1c165bd65441ff91bc632dc), [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a), [`cee74f1`](https://github.com/assistant-ui/assistant-ui/commit/cee74f1302299f0cf662ee7ad83ea552a1a3ac2d), [`cf839ff`](https://github.com/assistant-ui/assistant-ui/commit/cf839ff72efe8852072a1323b902e540f0a1d9d2), [`396ea1f`](https://github.com/assistant-ui/assistant-ui/commit/396ea1fda2cbee9a254daba7531a50d5ac62b961), [`e1f27d8`](https://github.com/assistant-ui/assistant-ui/commit/e1f27d8ca87443569aede02ceba0ca99e1a9e4a3), [`3e8f59e`](https://github.com/assistant-ui/assistant-ui/commit/3e8f59e1e0732f473cb190c9fcc423503ca4d32d), [`06f5266`](https://github.com/assistant-ui/assistant-ui/commit/06f5266bf8d7d347020c113c089b199b182a0099), [`d319637`](https://github.com/assistant-ui/assistant-ui/commit/d319637df1297b7aa589a77ff268467270a85386)]:
  - assistant-stream@0.3.28
  - @assistant-ui/core@0.2.23
  - @assistant-ui/store@0.2.22
  - assistant-cloud@0.1.37

## 0.14.13

### Patch Changes

- [#5108](https://github.com/assistant-ui/assistant-ui/pull/5108) [`fdf4d83`](https://github.com/assistant-ui/assistant-ui/commit/fdf4d8311faa0e30ce5e06c0525fd3f33777cf42) - fix: handle queued run failures without unhandled promise rejections ([@Kinfe123](https://github.com/Kinfe123))

- [#5099](https://github.com/assistant-ui/assistant-ui/pull/5099) [`f577ba5`](https://github.com/assistant-ui/assistant-ui/commit/f577ba574de604ae9509a1cc35cb54364a726241) - fix: carry streamed tool-call `partial_json` onto the full `AIMessage` delivered by LangGraph `updates` events so the converter keeps deriving `argsText` from the streamed text instead of re-stringifying parsed args. ([@rupic-app](https://github.com/apps/rupic-app))

- [#5039](https://github.com/assistant-ui/assistant-ui/pull/5039) [`8faad07`](https://github.com/assistant-ui/assistant-ui/commit/8faad07801875f2877635380179a18a7fd4f3193) - refactor: share parseDataUrl and httpUrlPattern from core internal ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5080](https://github.com/assistant-ui/assistant-ui/pull/5080) [`b41ee01`](https://github.com/assistant-ui/assistant-ui/commit/b41ee011ea3e02a68eaafcbd5e20670625cf9043) - fix: preserve streamed Bedrock tool call arguments ([@Kinfe123](https://github.com/Kinfe123))

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`8630186`](https://github.com/assistant-ui/assistant-ui/commit/8630186c86f651bd5e3db9901de14b3feff073ec), [`908ec91`](https://github.com/assistant-ui/assistant-ui/commit/908ec91a15b247b629fbcee6fd8b7af620af6632), [`0d0834d`](https://github.com/assistant-ui/assistant-ui/commit/0d0834d77967eb3f68198c48597a3bb9c6f474cb), [`3355098`](https://github.com/assistant-ui/assistant-ui/commit/33550987bbed0ffaa424218e4d415cb8a4191f72), [`3f90440`](https://github.com/assistant-ui/assistant-ui/commit/3f90440a45d8b7bc11745a1d3cf242d4f40934ed), [`79034bb`](https://github.com/assistant-ui/assistant-ui/commit/79034bbfe8da82c3739969bf7b4cc744910d203a), [`7207b19`](https://github.com/assistant-ui/assistant-ui/commit/7207b19041c4ceed31acc1b28d39836f99d4eae6), [`446a118`](https://github.com/assistant-ui/assistant-ui/commit/446a1187d38f3ca8ce12b1f0ac739400cb32d63e), [`a081656`](https://github.com/assistant-ui/assistant-ui/commit/a0816568bcb0632a67f6e09dc0c90e76cc2b50cc), [`25a5be0`](https://github.com/assistant-ui/assistant-ui/commit/25a5be0c8b7101a382ee7fc31102bdf4fb7ad114), [`b17d392`](https://github.com/assistant-ui/assistant-ui/commit/b17d3929d785cb418615d18b739fb9e3b7b53728), [`20643e2`](https://github.com/assistant-ui/assistant-ui/commit/20643e299a3d9eeb73d73dca72d4b70220f4dc0b), [`47562fd`](https://github.com/assistant-ui/assistant-ui/commit/47562fd231b35fe41c61b437ff66021f9cf0e554), [`ccebbf9`](https://github.com/assistant-ui/assistant-ui/commit/ccebbf9317c04e1f93dd6141544e8811b42a0154), [`85d7c25`](https://github.com/assistant-ui/assistant-ui/commit/85d7c251a9846422f693dcd9ac7c727ed22e6d09), [`23a9925`](https://github.com/assistant-ui/assistant-ui/commit/23a9925415b92e9138e6f5e07755b89a0f17468f), [`7fde141`](https://github.com/assistant-ui/assistant-ui/commit/7fde141c094d122034804f9b9e19b4f17fb516ba), [`afacb10`](https://github.com/assistant-ui/assistant-ui/commit/afacb1081447b899e6e84df969ec1ac9b6d8609f), [`af6c945`](https://github.com/assistant-ui/assistant-ui/commit/af6c9450f0242c4eee3d9e03f82f20efe8c9a89b), [`33924df`](https://github.com/assistant-ui/assistant-ui/commit/33924df40ad3463f4e589617876d2496f48936ec), [`19cfdcd`](https://github.com/assistant-ui/assistant-ui/commit/19cfdcdfdc6778a3ed3f607f694787fe1ef54612), [`044def8`](https://github.com/assistant-ui/assistant-ui/commit/044def8b0c6173dbed5a888993c55933d6a81177), [`039b75f`](https://github.com/assistant-ui/assistant-ui/commit/039b75f91f189a8cb391bb6ea75c87cddefaaebb), [`5e4dd9f`](https://github.com/assistant-ui/assistant-ui/commit/5e4dd9fd00161fd79df60821d2b9af0cd7ebcefd), [`5da0d93`](https://github.com/assistant-ui/assistant-ui/commit/5da0d93808089b9fca35667ab442dff196de46b8), [`85d4976`](https://github.com/assistant-ui/assistant-ui/commit/85d49764ca3585fc553257dafa00a47830727e36), [`5135400`](https://github.com/assistant-ui/assistant-ui/commit/5135400d054297889312b9ae03fe803443ee2fae), [`fc6b4ad`](https://github.com/assistant-ui/assistant-ui/commit/fc6b4ad0c77d195bb69148536e52759d13df2a99), [`121ee83`](https://github.com/assistant-ui/assistant-ui/commit/121ee830d7d26a7db0a8007c0394ffa86c7d56d9), [`2b2587a`](https://github.com/assistant-ui/assistant-ui/commit/2b2587ac09bfe09d552915300b8dcf5b5bb7107d), [`ca80153`](https://github.com/assistant-ui/assistant-ui/commit/ca801537e02bbab09532d0f505992778d282dddb), [`e4ce1a2`](https://github.com/assistant-ui/assistant-ui/commit/e4ce1a2a59faaa117cd8bd819a7c2a5c3bc9c6a6), [`f2f5e83`](https://github.com/assistant-ui/assistant-ui/commit/f2f5e8361fa5cee5c67ede5b5dac239416aa32ac), [`ec8ee6a`](https://github.com/assistant-ui/assistant-ui/commit/ec8ee6a84975632c2ec28f20e7d9cb8a16573495), [`9a343db`](https://github.com/assistant-ui/assistant-ui/commit/9a343db871ceab7e574bfcec9ab22af0ddaf1841), [`666aaab`](https://github.com/assistant-ui/assistant-ui/commit/666aaab6ac3a64ec0f58c3ae958186a9880d8764), [`c1b1750`](https://github.com/assistant-ui/assistant-ui/commit/c1b175040e49ecb82b43d2713536aef7a1f2300e), [`f263c9e`](https://github.com/assistant-ui/assistant-ui/commit/f263c9e827f3ed96f6773b3d8d14f573e53ee941), [`475fca3`](https://github.com/assistant-ui/assistant-ui/commit/475fca35d81a2f30909566e2b3703f5fbce76869), [`8faad07`](https://github.com/assistant-ui/assistant-ui/commit/8faad07801875f2877635380179a18a7fd4f3193), [`61518b9`](https://github.com/assistant-ui/assistant-ui/commit/61518b99c11c49f439fc9411187b1cb148777b79), [`5412099`](https://github.com/assistant-ui/assistant-ui/commit/541209975bdc380edf7b34ecc270c201abd14788), [`1eb7275`](https://github.com/assistant-ui/assistant-ui/commit/1eb72757257d1919b2c198c8700deb79ff280253), [`c47bdf4`](https://github.com/assistant-ui/assistant-ui/commit/c47bdf475381d2b79abed6201157984afa1e22c4), [`ba948d8`](https://github.com/assistant-ui/assistant-ui/commit/ba948d8192b8c4bf12cbe60ece4d0f2d11506aa6), [`de54334`](https://github.com/assistant-ui/assistant-ui/commit/de54334ab8416be1a5ec9ebcebc58258bb80cbd5), [`44aac58`](https://github.com/assistant-ui/assistant-ui/commit/44aac5834cff3a4f985b3b0aefe31c8b7951732f), [`9402648`](https://github.com/assistant-ui/assistant-ui/commit/94026488709d1fcc4ed446f39e2dcb78f9eb1daf), [`4651ea5`](https://github.com/assistant-ui/assistant-ui/commit/4651ea5b003bcd56d82e0bb3de16f918d6722906), [`2f69f68`](https://github.com/assistant-ui/assistant-ui/commit/2f69f682d2490c945acb378cdf33052e69d40790), [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328), [`2bc6798`](https://github.com/assistant-ui/assistant-ui/commit/2bc6798346378fd6c1f8b7e8423fda162d7f3a27)]:
  - assistant-stream@0.3.27
  - @assistant-ui/core@0.2.22
  - assistant-cloud@0.1.36
  - @assistant-ui/store@0.2.21

## 0.14.12

### Patch Changes

- [#4800](https://github.com/assistant-ui/assistant-ui/pull/4800) [`72c1e9c`](https://github.com/assistant-ui/assistant-ui/commit/72c1e9c303fb2f9bd0bf0c5e88cbde3d93552715) - fix: emit url source blocks for http(s) file attachment data instead of mislabeling it base64 ([@okisdev](https://github.com/okisdev))

- [#4828](https://github.com/assistant-ui/assistant-ui/pull/4828) [`9e23265`](https://github.com/assistant-ui/assistant-ui/commit/9e232652fb423c621fb27bf4113520879d14d4dd) - feat: useLangGraphState and useLangGraphSetState hooks exposing graph values as shared agent state with optimistic updates that ride the next run input ([@okisdev](https://github.com/okisdev))

- [#4892](https://github.com/assistant-ui/assistant-ui/pull/4892) [`c10dfbc`](https://github.com/assistant-ui/assistant-ui/commit/c10dfbc4adede4220ae4141e42181d3450e0640e) - fix: forward `threadId` and `initialThreadId` from `useLangGraphRuntime` to the underlying thread list runtime, so URL-based thread routing (`threadId` in, `onThreadIdChange` out) works with LangGraph the same way it does with the base runtime ([@serhiizghama](https://github.com/serhiizghama))

- [#4765](https://github.com/assistant-ui/assistant-ui/pull/4765) [`fe5b7d0`](https://github.com/assistant-ui/assistant-ui/commit/fe5b7d0e2ef024ee8acb45bfbf517a217c9a2fd1) - fix: serialize runs in useLangGraphRuntime so a frontend tool result resume never overlaps the run that emitted the tool call. isRunning stays true across the seam, cancel stops the whole turn and drops the queued resume, and a run that aborts or errors drops the sends queued behind it. ([@okisdev](https://github.com/okisdev))

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4768](https://github.com/assistant-ui/assistant-ui/pull/4768) [`48aa351`](https://github.com/assistant-ui/assistant-ui/commit/48aa351175b31b9630ef2f17cfb6b439bfa6fea3) - fix: drop a frontend tool result for a call that was already answered instead of releasing it as a resume run. A slow frontend tool resolving after a new turn auto-cancelled its dangling call no longer sends a second tool message to the graph. ([@rupic-app](https://github.com/apps/rupic-app))

- [#4791](https://github.com/assistant-ui/assistant-ui/pull/4791) [`94ec68b`](https://github.com/assistant-ui/assistant-ui/commit/94ec68b4ac21cde1f957374f588aa9bd5b3b0d69) - fix: preserve attachments on the user message state in useLangGraphRuntime ([@rupic-app](https://github.com/apps/rupic-app))

- [#4901](https://github.com/assistant-ui/assistant-ui/pull/4901) [`25f9eb2`](https://github.com/assistant-ui/assistant-ui/commit/25f9eb2caacade2e5522f92e3221ee8173da0608) - refactor: host the streaming-stable tool-args stringifier in @assistant-ui/core/internal ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`43b8ce8`](https://github.com/assistant-ui/assistant-ui/commit/43b8ce862520e1f53d837407c5fcd7106c9ffd7c), [`1e926b6`](https://github.com/assistant-ui/assistant-ui/commit/1e926b68a8f61d5d099a53c89ad25b168872b853), [`d6c7571`](https://github.com/assistant-ui/assistant-ui/commit/d6c757149df4cc66aa3261a3bd3beb041cac6c49), [`4d7a447`](https://github.com/assistant-ui/assistant-ui/commit/4d7a4479b2dd673e3f5a356c4dd763f3aa72053d), [`ca751f4`](https://github.com/assistant-ui/assistant-ui/commit/ca751f41905a82e9b1622d100af62b8b31314a5c), [`2aca5e0`](https://github.com/assistant-ui/assistant-ui/commit/2aca5e09337b5b867562e6280b8cc6d49763e845), [`908af6d`](https://github.com/assistant-ui/assistant-ui/commit/908af6d6104b355c3097fcf77367bed1bf5541b8), [`0ea628f`](https://github.com/assistant-ui/assistant-ui/commit/0ea628fedba37d2e95195e250c60129d43af213c), [`1b46551`](https://github.com/assistant-ui/assistant-ui/commit/1b465515f38be1d7d4e844ab5d95c90537745d15), [`7865f67`](https://github.com/assistant-ui/assistant-ui/commit/7865f6730d0a98e43bc27d5a0482bc43f2678de5), [`7cf5acc`](https://github.com/assistant-ui/assistant-ui/commit/7cf5acc8ae31bc01102d170b854aaaf7c260eff9), [`7a85307`](https://github.com/assistant-ui/assistant-ui/commit/7a85307390287a341618ac58b8967395df38a56b), [`438ecd3`](https://github.com/assistant-ui/assistant-ui/commit/438ecd350d5f14e5c5d329d6f4c0689b491c0845), [`e4da8c5`](https://github.com/assistant-ui/assistant-ui/commit/e4da8c57e259e7276570ff05ea605e59321b1a3f), [`5a34e8c`](https://github.com/assistant-ui/assistant-ui/commit/5a34e8c2721b02e7a115d085bc09a447e0d3caa9), [`5dbbac4`](https://github.com/assistant-ui/assistant-ui/commit/5dbbac4f49b6269c1017f11c9bf6da2909fa6c96), [`d3bd0ed`](https://github.com/assistant-ui/assistant-ui/commit/d3bd0ede457f50043ff59f8987f59b16c675ef01), [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d), [`8282269`](https://github.com/assistant-ui/assistant-ui/commit/8282269f0864bc43c999cd209fbbee035ee53641), [`03ffe44`](https://github.com/assistant-ui/assistant-ui/commit/03ffe44808f4898a2862e608db7258682cf12383), [`38bf104`](https://github.com/assistant-ui/assistant-ui/commit/38bf1045406da7eff1b9c5847e4e7db96d327c2c), [`19b2a00`](https://github.com/assistant-ui/assistant-ui/commit/19b2a00add7f1900bc3fed579759400fc241747c), [`77c7b26`](https://github.com/assistant-ui/assistant-ui/commit/77c7b269795c7aad03ce83e7e574425c3e0f26c8), [`026a7ae`](https://github.com/assistant-ui/assistant-ui/commit/026a7aeabc8134d3ecb26127225ebf0070267261), [`160b0af`](https://github.com/assistant-ui/assistant-ui/commit/160b0afa773b13a5e0f462cf05b7661baa1627f5), [`c814c9c`](https://github.com/assistant-ui/assistant-ui/commit/c814c9cf562a66ab3864ca0472d667902ebc131b), [`6be3b67`](https://github.com/assistant-ui/assistant-ui/commit/6be3b6781b3ddd178208bc9de15326ab35d496d4), [`c590a21`](https://github.com/assistant-ui/assistant-ui/commit/c590a21a63405f5a52a6d372e003afca06cf4a1e), [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98), [`a84cf6d`](https://github.com/assistant-ui/assistant-ui/commit/a84cf6ddc37ba7a7ea7244eb73e5d40a00ea5e24), [`9f99c46`](https://github.com/assistant-ui/assistant-ui/commit/9f99c46ca1ca724081466f97c7e17eda316e8fb3), [`c2d2271`](https://github.com/assistant-ui/assistant-ui/commit/c2d2271b9709c235da18036a0edd5283ce279916), [`e3aba86`](https://github.com/assistant-ui/assistant-ui/commit/e3aba86b7a788261d25921e4a58cebbe7a59fb44), [`25f9eb2`](https://github.com/assistant-ui/assistant-ui/commit/25f9eb2caacade2e5522f92e3221ee8173da0608), [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d), [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a), [`ef81c86`](https://github.com/assistant-ui/assistant-ui/commit/ef81c869a3292175a32f0d924e911564a07d439b), [`5ade3a5`](https://github.com/assistant-ui/assistant-ui/commit/5ade3a500498b59a4449f46d443ced8a1e3136be), [`1f284ac`](https://github.com/assistant-ui/assistant-ui/commit/1f284ac2f4e20b0daebfdb6829a44ba0a56033b3), [`65ba32a`](https://github.com/assistant-ui/assistant-ui/commit/65ba32a956661804203450cfb9a2b0285450da9d), [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac)]:
  - assistant-stream@0.3.26
  - @assistant-ui/core@0.2.21
  - assistant-cloud@0.1.35
  - @assistant-ui/store@0.2.20

## 0.14.11

### Patch Changes

- [#4608](https://github.com/assistant-ui/assistant-ui/pull/4608) [`a7b06f7`](https://github.com/assistant-ui/assistant-ui/commit/a7b06f76876078fc2fcbb92a86fa0e1530fde782) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.14.10

### Patch Changes

- [#4497](https://github.com/assistant-ui/assistant-ui/pull/4497) [`ddc40b7`](https://github.com/assistant-ui/assistant-ui/commit/ddc40b7791563057749ecf1121e15d19574479ff) - fix: tolerate reasoning and image content blocks that omit their declared fields ([@okisdev](https://github.com/okisdev))

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#4515](https://github.com/assistant-ui/assistant-ui/pull/4515) [`f5e94b7`](https://github.com/assistant-ui/assistant-ui/commit/f5e94b767ab23fdae4739fbf73cf4d75c6ce4778) - feat: forward `onThreadIdChange` through the adapter entry hooks (`useLangGraphRuntime`, `useStreamRuntime`, `useChatRuntime`, `useAdkRuntime`, `useOpenCodeRuntime`, `usePiRuntime`). the option already existed on `useRemoteThreadListRuntime` but every wrapper dropped it, so routing/persistence built on the settled remote thread id never fired from these hooks. only the settled remote id is emitted; the transient `__LOCALID_*` placeholder is never surfaced. ([@okisdev](https://github.com/okisdev))

- [#4554](https://github.com/assistant-ui/assistant-ui/pull/4554) [`140b5c4`](https://github.com/assistant-ui/assistant-ui/commit/140b5c4d15b177dc884d36fe4d09c4473b4b7531) - fix(react-langgraph): count reasoning content blocks in the streaming timing text length ([@okisdev](https://github.com/okisdev))

- [#4471](https://github.com/assistant-ui/assistant-ui/pull/4471) [`f806f73`](https://github.com/assistant-ui/assistant-ui/commit/f806f7338adefd395ddab6717e73f5004e7b90e8) - refactor: adopt the shared createRuntimeExtras helper and split useLangGraphRuntime.ts into hooks/types/converter/helper modules, with no public API or behavior change ([@okisdev](https://github.com/okisdev))

- [#4549](https://github.com/assistant-ui/assistant-ui/pull/4549) [`0e94445`](https://github.com/assistant-ui/assistant-ui/commit/0e94445c63c05fcc88ea73a03b986ae17759c314) - refactor: delegate useLangGraphStreamingTiming to the shared useStreamingTiming primitive in core, with no public API change ([@okisdev](https://github.com/okisdev))

- [#4569](https://github.com/assistant-ui/assistant-ui/pull/4569) [`86adce1`](https://github.com/assistant-ui/assistant-ui/commit/86adce18177b0dffdc538a96065e25f931dc7f45) - fix: surface tool-call messages and interrupts raised inside a subgraph ([@serhiizghama](https://github.com/serhiizghama))

  A subgraph `interrupt()` emits both the tool-call `AIMessage` and the `__interrupt__` payload under a namespaced `updates` event, which the runtime dropped early. The toolkit therefore never rendered the tool UI and `useLangGraphInterruptState` stayed `undefined`. Namespaced `updates` now extract messages and set the interrupt (never clearing an active interrupt from a later subgraph update), so subgraph HITL flows behave like top-level ones.

- [#4591](https://github.com/assistant-ui/assistant-ui/pull/4591) [`f582f09`](https://github.com/assistant-ui/assistant-ui/commit/f582f0991258c96a15d542fc9e55a93866340eca) - feat: honor startRun false across staged-message-capable runtimes ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`ddc40b7`](https://github.com/assistant-ui/assistant-ui/commit/ddc40b7791563057749ecf1121e15d19574479ff), [`ea52de0`](https://github.com/assistant-ui/assistant-ui/commit/ea52de06368853b7af7ac6755b157ec5305a8494), [`29c6fdb`](https://github.com/assistant-ui/assistant-ui/commit/29c6fdbc8ede04fb2647b0a47184003ee3c2f090), [`d0987a3`](https://github.com/assistant-ui/assistant-ui/commit/d0987a32540880e5058ee529fd52a3efb4298706), [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff), [`0c51b90`](https://github.com/assistant-ui/assistant-ui/commit/0c51b905d22418b93532636b1028c080ecc819e0), [`3a8f685`](https://github.com/assistant-ui/assistant-ui/commit/3a8f685e23a3e7ad76ac41e3ce6fff05714e04d3), [`ec6adf4`](https://github.com/assistant-ui/assistant-ui/commit/ec6adf4adc91fe12c7de47fc93adcc347ece8245), [`4acd4c0`](https://github.com/assistant-ui/assistant-ui/commit/4acd4c0f608da1c62bf23a666bc0fec870a27dca)]:
  - @assistant-ui/core@0.2.19
  - assistant-stream@0.3.24
  - assistant-cloud@0.1.34
  - @assistant-ui/store@0.2.19

## 0.14.9

### Patch Changes

- [#4445](https://github.com/assistant-ui/assistant-ui/pull/4445) [`15b1738`](https://github.com/assistant-ui/assistant-ui/commit/15b173835d988dbbfe9e5c4e0a9779f08e460891) - refactor(react-langgraph): collapse file content conversion to the single flat block langgraph emits, dropping the nested and top-level base64 shapes that no upstream produces ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`68dfbaa`](https://github.com/assistant-ui/assistant-ui/commit/68dfbaa348fba7ccec251c63d0c5cc8765e42a64), [`fe24ad6`](https://github.com/assistant-ui/assistant-ui/commit/fe24ad645e292cc77d9bdda6b0c18ccd8be23096)]:
  - @assistant-ui/core@0.2.18

## 0.14.8

### Patch Changes

- [#4390](https://github.com/assistant-ui/assistant-ui/pull/4390) [`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`434bba5`](https://github.com/assistant-ui/assistant-ui/commit/434bba5f7c59ab7cf6f1c78a8898fd4d3addb12d), [`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668), [`4cc7eaa`](https://github.com/assistant-ui/assistant-ui/commit/4cc7eaac61d68ae970b998465bb7e5c722cc9dda), [`4cc7eaa`](https://github.com/assistant-ui/assistant-ui/commit/4cc7eaac61d68ae970b998465bb7e5c722cc9dda)]:
  - assistant-stream@0.3.23
  - @assistant-ui/core@0.2.16
  - assistant-cloud@0.1.33
  - @assistant-ui/store@0.2.18

## 0.14.7

### Patch Changes

- [#4246](https://github.com/assistant-ui/assistant-ui/pull/4246) [`dbdfb15`](https://github.com/assistant-ui/assistant-ui/commit/dbdfb15e8b609d3886c71fedb25a9d8345e5fc3c) - feat: message queuing for external-store, langgraph, and local runtimes ([@okisdev](https://github.com/okisdev))

  the composer can now stay usable while a run is in progress: a message sent during a run is held in `composer.queue` (rendered via `ComposerPrimitive.Queue` / `QueueItemPrimitive.*`) and processed once the run settles. external-store adapters opt in by providing a `queue` adapter (typically built with the new `createMessageQueue` helper); `useLangGraphRuntime` and `useLocalRuntime` opt in via `unstable_enableMessageQueue`. `ExternalThreadQueueAdapter` now lives in `@assistant-ui/core` (still re-exported from `@assistant-ui/react`).

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4250](https://github.com/assistant-ui/assistant-ui/pull/4250) [`307a5fe`](https://github.com/assistant-ui/assistant-ui/commit/307a5fe8186cd84f44ee3b907c8ddc07fcb456aa) - fix: batch parallel tool results so a turn with multiple tool calls resumes in a single run ([@Yonom](https://github.com/Yonom))

- [#4259](https://github.com/assistant-ui/assistant-ui/pull/4259) [`a3f6df8`](https://github.com/assistant-ui/assistant-ui/commit/a3f6df817c1b0112692ecedd4970859518aee088) - fix: preserve LangChain reasoning content when `summary` is absent ([@puneetdixit200](https://github.com/puneetdixit200))

- Updated dependencies [[`2a84174`](https://github.com/assistant-ui/assistant-ui/commit/2a8417422996920c4a58be80eddc1c1740158518), [`a0a0769`](https://github.com/assistant-ui/assistant-ui/commit/a0a076915dafdb7152c9fde75b40cfddebcb2676), [`19c5b5f`](https://github.com/assistant-ui/assistant-ui/commit/19c5b5f3b1616a82ddfa928325c5e02c5786e867), [`dbdfb15`](https://github.com/assistant-ui/assistant-ui/commit/dbdfb15e8b609d3886c71fedb25a9d8345e5fc3c), [`ca191dc`](https://github.com/assistant-ui/assistant-ui/commit/ca191dc63f4a63c7d3f98566e9febd7d7f857aec), [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc), [`44ff4bf`](https://github.com/assistant-ui/assistant-ui/commit/44ff4bf5765ec2675454362a00214cd9de5cfb60), [`01cf957`](https://github.com/assistant-ui/assistant-ui/commit/01cf957c209b1a58c69f5621565397de6d1eb794), [`26a365b`](https://github.com/assistant-ui/assistant-ui/commit/26a365bb2b5bf840e21cd0caf1870627fb57c045)]:
  - @assistant-ui/core@0.2.11
  - assistant-stream@0.3.21
  - assistant-cloud@0.1.32
  - @assistant-ui/store@0.2.14

## 0.14.6

### Patch Changes

- [#4178](https://github.com/assistant-ui/assistant-ui/pull/4178) [`70de5eb`](https://github.com/assistant-ui/assistant-ui/commit/70de5eb83a0543acd2f95d2a24f8d2f3a4f1e130) - fix: resolve type-check errors — `@assistant-ui/next` now extends the Node tsconfig so `node:path` resolves, and drop an unused import in `react-langgraph` ([@Yonom](https://github.com/Yonom))

- [#4198](https://github.com/assistant-ui/assistant-ui/pull/4198) [`78ff336`](https://github.com/assistant-ui/assistant-ui/commit/78ff336028ce125608a4b716a93a2519ad6d9eab) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`cba2b42`](https://github.com/assistant-ui/assistant-ui/commit/cba2b42c26083e730ae07194186ab4473f9f4cf3), [`4145caa`](https://github.com/assistant-ui/assistant-ui/commit/4145caaa23452f38c71366b55c03f8ec4da3fd54), [`58f80e0`](https://github.com/assistant-ui/assistant-ui/commit/58f80e09b51a9d025403f8692c3f41adc6d403e0), [`78ff336`](https://github.com/assistant-ui/assistant-ui/commit/78ff336028ce125608a4b716a93a2519ad6d9eab), [`5fe118d`](https://github.com/assistant-ui/assistant-ui/commit/5fe118d6e61fd661859ee0d6b5ef10a370992a84), [`dcd5897`](https://github.com/assistant-ui/assistant-ui/commit/dcd5897f6dd6ca6bfe6978c3c03371e070965eab), [`0558db2`](https://github.com/assistant-ui/assistant-ui/commit/0558db28952fcd1c05a2ea3f15020cf50ca52489), [`69540af`](https://github.com/assistant-ui/assistant-ui/commit/69540af906f4301af0fd453b0ab425fd62703a46), [`d9b3119`](https://github.com/assistant-ui/assistant-ui/commit/d9b311977759818fcdcea6037c938e7070276f47), [`ae54c55`](https://github.com/assistant-ui/assistant-ui/commit/ae54c55c8c8b0f9e9ef455ced1498f37d998c6cb), [`7640b31`](https://github.com/assistant-ui/assistant-ui/commit/7640b319f704414bd5eb197f34e11ae0b2324a1d)]:
  - assistant-stream@0.3.20
  - @assistant-ui/core@0.2.10
  - assistant-cloud@0.1.31

## 0.14.5

### Patch Changes

- [#4151](https://github.com/assistant-ui/assistant-ui/pull/4151) [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3) - chore: drop stale `biome-ignore` pragmas now that the repo lints with oxlint ([@okisdev](https://github.com/okisdev))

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

- [#4128](https://github.com/assistant-ui/assistant-ui/pull/4128) [`331f2f7`](https://github.com/assistant-ui/assistant-ui/commit/331f2f7f432285fd0cdc14e0862b550e5d15769e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92), [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3), [`4429aa3`](https://github.com/assistant-ui/assistant-ui/commit/4429aa32f6bd4fd50a7a8ddbad1e19f6ccad192b), [`e76611f`](https://github.com/assistant-ui/assistant-ui/commit/e76611fcb80a39d7b6071d82bcfaf1bb7345110b), [`76f7d16`](https://github.com/assistant-ui/assistant-ui/commit/76f7d161c2d802b72e07a12f67595f94c9ad7e4d), [`eef724e`](https://github.com/assistant-ui/assistant-ui/commit/eef724efe4a9075337577c626d7ea7aead45cfbe), [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba), [`fcb6baf`](https://github.com/assistant-ui/assistant-ui/commit/fcb6baf161a9ee7dda65191e0b42de12b368724d), [`c4d3eea`](https://github.com/assistant-ui/assistant-ui/commit/c4d3eeac6907a2fc15718f3c710d73d24eaeb652), [`331f2f7`](https://github.com/assistant-ui/assistant-ui/commit/331f2f7f432285fd0cdc14e0862b550e5d15769e)]:
  - assistant-stream@0.3.18
  - @assistant-ui/core@0.2.8
  - @assistant-ui/store@0.2.13
  - assistant-cloud@0.1.30

## 0.14.4

### Patch Changes

- [#4125](https://github.com/assistant-ui/assistant-ui/pull/4125) [`e639a11`](https://github.com/assistant-ui/assistant-ui/commit/e639a11838642aa111644077ba51acf6277051f2) - chore: drop tracker-behaviour explainer comments left behind in satellite runtimes ([@Yonom](https://github.com/Yonom))

## 0.14.3

### Patch Changes

- [#4123](https://github.com/assistant-ui/assistant-ui/pull/4123) [`4b95d4c`](https://github.com/assistant-ui/assistant-ui/commit/4b95d4c9510febbd5175f30884a87afa69f5adf8) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`7395092`](https://github.com/assistant-ui/assistant-ui/commit/73950929dbebadb275e3bdee23331f65f2635a33), [`a6e0653`](https://github.com/assistant-ui/assistant-ui/commit/a6e0653bad29fb93627646a77c3383000c57ee33)]:
  - @assistant-ui/core@0.2.7

## 0.14.2

### Patch Changes

- [#3967](https://github.com/assistant-ui/assistant-ui/pull/3967) [`0a0c306`](https://github.com/assistant-ui/assistant-ui/commit/0a0c306286598ea885b046a1dfb85016f720051c) - feat(core, react): add `MessagePrimitive.GenerativeUI` primitive ([@samdickson22](https://github.com/samdickson22))

  A new first-class primitive for rendering agent-described React UI from a JSON
  spec, with a consumer-provided component allowlist as the security boundary.

  The agent emits a new `generative-ui` message part containing a tree of
  components by name; `MessagePrimitive.GenerativeUI` walks the spec and resolves
  each name against the registry you pass in. Unknown names throw a typed
  `GenerativeUIRenderError` (or invoke the optional `Fallback`). Composes with
  `MessagePrimitive.Parts` via the new `components.generativeUI` option, and
  supports streaming partial specs.

  ```tsx
  <MessagePrimitive.Parts
    components={{
      generativeUI: { components: { Card, Button } },
    }}
  />
  ```

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`13a12c4`](https://github.com/assistant-ui/assistant-ui/commit/13a12c46c94f7e5e62af02692cf3479fff48bd02), [`0a0c306`](https://github.com/assistant-ui/assistant-ui/commit/0a0c306286598ea885b046a1dfb85016f720051c), [`6a0ecb2`](https://github.com/assistant-ui/assistant-ui/commit/6a0ecb2e49f24c5f066052018db5a9f1411dcc59), [`e4634a5`](https://github.com/assistant-ui/assistant-ui/commit/e4634a59b7a926d158e929d559326f243efe438b), [`325de4c`](https://github.com/assistant-ui/assistant-ui/commit/325de4c73b348d4c20dafa4a2ac6d436c69dbf28), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154), [`f2ec01c`](https://github.com/assistant-ui/assistant-ui/commit/f2ec01ce0f01317a8444b779d88f9b6a26d691c5), [`1e21076`](https://github.com/assistant-ui/assistant-ui/commit/1e2107648bc281f1673f4ad053fd019b28a602d0)]:
  - assistant-stream@0.3.16
  - @assistant-ui/core@0.2.5
  - assistant-cloud@0.1.29
  - @assistant-ui/store@0.2.12

## 0.14.1

### Patch Changes

- [#3925](https://github.com/assistant-ui/assistant-ui/pull/3925) [`53cdc51`](https://github.com/assistant-ui/assistant-ui/commit/53cdc51665a48dfeb0220455f6c32a34981e0b0e) - feat(react-langgraph): track streaming timing via `useLangGraphStreamingTiming` so `useMessageTiming()` works on LangGraph assistant messages ([@shashank-100](https://github.com/shashank-100))

- Updated dependencies [[`845c7c1`](https://github.com/assistant-ui/assistant-ui/commit/845c7c12fecbb448da7f1135c33163b653a50710), [`db721df`](https://github.com/assistant-ui/assistant-ui/commit/db721df32434296ac14eab27030628107975b71c), [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33), [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33), [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33), [`8b6fc88`](https://github.com/assistant-ui/assistant-ui/commit/8b6fc8836871e62efc2fd8c131c6783e12c5fc47), [`179895f`](https://github.com/assistant-ui/assistant-ui/commit/179895fdcb56edee2e8d9efb4b38cd3859eeecdd), [`7a8bf26`](https://github.com/assistant-ui/assistant-ui/commit/7a8bf26eda76f5f8490f96b3ff9dce1ccd072917), [`3b2bbce`](https://github.com/assistant-ui/assistant-ui/commit/3b2bbce1589b44a13b8b7a570c19bf35a2266fbd)]:
  - assistant-cloud@0.1.28
  - @assistant-ui/store@0.2.11
  - assistant-stream@0.3.15
  - @assistant-ui/core@0.2.3

## 0.14.0

### Minor Changes

- [#3970](https://github.com/assistant-ui/assistant-ui/pull/3970) [`040d469`](https://github.com/assistant-ui/assistant-ui/commit/040d469acfcf782de6fc188c646dfd8732d27088) - chore: drop APIs deprecated in v0.11/v0.12 ([@Yonom](https://github.com/Yonom))

  See the [v0.14 migration guide](https://assistant-ui.com/docs/migrations/v0-14) for the full removal list and replacements.
  - `useAssistantApi` / `useAssistantState` / `useAssistantEvent` / `AssistantIf` removed (use `useAui` / `useAuiState` / `useAuiEvent` / `AuiIf`).
  - `getExternalStoreMessage` (singular) removed (use `getExternalStoreMessages`).
  - `MessageState.submittedFeedback` removed (use `message.metadata.submittedFeedback`).
  - `ThreadRuntime.startRun(parentId)` positional overload removed (pass `{ parentId }`).
  - `ThreadRuntime.unstable_loadExternalState` removed (use `importExternalState`).
  - `ThreadRuntime.unstable_resumeRun` removed (use `resumeRun`).
  - `ThreadRuntime.getModelConfig` removed (use `getModelContext`).
  - `AssistantRuntime.threadList` / `switchToNewThread` / `switchToThread` / `registerModelConfigProvider` / `reset` removed (use `threads` / `threads.switchToNewThread` / `threads.switchToThread` / `registerModelContextProvider` / `thread.reset`).
  - `ChatModelRunOptions.config` removed (use `context`).
  - `useLocalThreadRuntime` alias removed (use `useLocalRuntime`).
  - `unstable_useRemoteThreadListRuntime` / `unstable_useCloudThreadListAdapter` / `unstable_RemoteThreadListAdapter` / `unstable_InMemoryThreadListAdapter` aliases removed (drop the `unstable_` prefix).
  - `react-langgraph` `onSwitchToThread` removed (use `load`).
  - `toAISDKTools` / `getEnabledTools` removed (use `toToolsJSONSchema` from `assistant-stream`).

### Patch Changes

- Updated dependencies [[`040d469`](https://github.com/assistant-ui/assistant-ui/commit/040d469acfcf782de6fc188c646dfd8732d27088)]:
  - @assistant-ui/core@0.2.0

## 0.13.13

### Patch Changes

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`7098bab`](https://github.com/assistant-ui/assistant-ui/commit/7098bab4c67fbd507c3fad746ef130daa01b3fd6), [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94), [`5fdf17e`](https://github.com/assistant-ui/assistant-ui/commit/5fdf17e019c91b000c6f4cf9e3e56c89d764a435)]:
  - @assistant-ui/core@0.1.18
  - assistant-stream@0.3.13
  - @assistant-ui/store@0.2.10

## 0.13.12

### Patch Changes

- [#3909](https://github.com/assistant-ui/assistant-ui/pull/3909) [`005f83f`](https://github.com/assistant-ui/assistant-ui/commit/005f83f3ebfb94b3a9d7c34bc7d2a71bbaf63a9e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`549037a`](https://github.com/assistant-ui/assistant-ui/commit/549037ac77aed8736823cfb82baf9645e3364adf), [`005f83f`](https://github.com/assistant-ui/assistant-ui/commit/005f83f3ebfb94b3a9d7c34bc7d2a71bbaf63a9e), [`976aec5`](https://github.com/assistant-ui/assistant-ui/commit/976aec566330bee3c607cfb356f3358eefe28ac1), [`25b97d5`](https://github.com/assistant-ui/assistant-ui/commit/25b97d5c62fb038471b06eaa784ad4b7e23ef533), [`2008fc9`](https://github.com/assistant-ui/assistant-ui/commit/2008fc9af3d6fe05604d6b08275c2e9cec099bd9), [`88fcd35`](https://github.com/assistant-ui/assistant-ui/commit/88fcd352ecffd12f124abe988cc5499f784f81d6)]:
  - @assistant-ui/core@0.1.16
  - @assistant-ui/store@0.2.9

## 0.13.11

### Patch Changes

- [#3572](https://github.com/assistant-ui/assistant-ui/pull/3572) [`0ba98dc`](https://github.com/assistant-ui/assistant-ui/commit/0ba98dc070f913c1492b2cf7bbe4e1bb82fe33c6) - fix: set thread.isLoading during load handler in useLangGraphRuntime ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#3796](https://github.com/assistant-ui/assistant-ui/pull/3796) [`ca8f526`](https://github.com/assistant-ui/assistant-ui/commit/ca8f526944968036d47849a7659353765072a836) - feat(react-langgraph): add uiComponents option for static and dynamic data renderers ([@ShobhitPatra](https://github.com/ShobhitPatra))

  Add `uiComponents` option to `useLangGraphRuntime` for registering static data renderers by name and a `fallback` renderer for dynamic loading (e.g. LangSmith's `LoadExternalComponent`), directly from the runtime hook.

  Core `DataRenderers` scope also gains a `fallbacks` stack (plus `setFallbackDataUI` method) that the adapter registers into; resolution is `renderers[name][0]` → `fallbacks[0]` → inline `Fallback`.

- [#3861](https://github.com/assistant-ui/assistant-ui/pull/3861) [`9211d3d`](https://github.com/assistant-ui/assistant-ui/commit/9211d3dca917c25cce480fa26248e886bb5e0736) - fix: prevent duplicate "Used tool" cards when LangGraph emits `tool_call_chunks` with an empty `id` followed by a chunk with the real `id` at the same index. `appendLangChainChunk` now also merges by `index` when either side has an empty `id`, and the resulting entry keeps whichever `id` is non-empty. As a defense-in-depth, `convertLangChainMessages` also synthesizes a stable `lc-toolcall-${messageId}-${index}` id when a `tool_call` still arrives at the converter with an empty `id`. ([@okisdev](https://github.com/okisdev))

- [#3836](https://github.com/assistant-ui/assistant-ui/pull/3836) [`00a359d`](https://github.com/assistant-ui/assistant-ui/commit/00a359d6581c2f73708a1b4b2e3fe5f82c02ab55) - fix: tool call status briefly flickers `requires-action` (error icon) before settling on `complete` during LangGraph streaming with subgraphs. The final reconcile now merges the values snapshot with tuple-accumulated state instead of replacing it, so tool results and subgraph-internal messages aren't dropped; metadata survives reconcile; `isRunning` flips to `false` atomically with the final message update (via new `onComplete` callback); and subgraph-level `error` events (pipe-namespaced) no longer mark parent AI messages as incomplete. Pipe-separated subgraph event names (e.g. `messages|tools:call_abc`) are now handled by stripping the namespace before matching. ([@okisdev](https://github.com/okisdev))

- [#3848](https://github.com/assistant-ui/assistant-ui/pull/3848) [`f4762e7`](https://github.com/assistant-ui/assistant-ui/commit/f4762e70f0270f6e6466b1c6fb735e7423c885ab) - feat: add `unstable_createLangGraphStream` helper that builds a `stream` callback for `useLangGraphRuntime` with `config.abortSignal` and `onDisconnect: "cancel"` wired to `client.runs.stream`. ([@okisdev](https://github.com/okisdev))

- [#3842](https://github.com/assistant-ui/assistant-ui/pull/3842) [`3e8a67d`](https://github.com/assistant-ui/assistant-ui/commit/3e8a67dc4632f0e4e2a6e496f16637bfb1a81df9) - feat: add `unstable_threadListAdapter` option to `useLangGraphRuntime` for backing the thread list with a custom `RemoteThreadListAdapter` (e.g. one backed by `client.threads.search()`) without requiring assistant-cloud ([@okisdev](https://github.com/okisdev))

- [#3844](https://github.com/assistant-ui/assistant-ui/pull/3844) [`aa0d509`](https://github.com/assistant-ui/assistant-ui/commit/aa0d50986eaf034789843574f25367a73039b56f) - feat: expose subgraph (namespaced) events to `useLangGraphRuntime` / `useLangGraphMessages` callers. `onMessageChunk` now receives a `namespace` field in `tupleMetadata` for pipe-namespaced `messages|<subgraph>` events, and three new `eventHandlers` are available: `onSubgraphValues(namespace, values)`, `onSubgraphUpdates(namespace, updates)`, and `onSubgraphError(namespace, error)`. Previously `values|<ns>` and `updates|<ns>` events were silently dropped, and `error|<ns>` events could not be attributed to a specific subgraph. Fully additive: top-level `onValues` / `onUpdates` / `onError` behaviour is unchanged (including the existing guarantee that subgraph errors do not mark the parent message as incomplete). ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`c7a274e`](https://github.com/assistant-ui/assistant-ui/commit/c7a274e968f8e081ded4c29cc37986392f04130e), [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6), [`ca8f526`](https://github.com/assistant-ui/assistant-ui/commit/ca8f526944968036d47849a7659353765072a836), [`c56f98f`](https://github.com/assistant-ui/assistant-ui/commit/c56f98f5759e710281fc57b343b41af102914f1a), [`974d15e`](https://github.com/assistant-ui/assistant-ui/commit/974d15e34675cc5a611f0297904f5cb2c1b3da8c), [`4b19d42`](https://github.com/assistant-ui/assistant-ui/commit/4b19d42970cb98cee6ea69e2c26dc22763091568), [`da0f598`](https://github.com/assistant-ui/assistant-ui/commit/da0f59818085c7b97d157da1260c5e20873c32c1), [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063), [`20f8404`](https://github.com/assistant-ui/assistant-ui/commit/20f8404b70098e4b7cbc8df5bbb47985ac81b52c), [`17958c9`](https://github.com/assistant-ui/assistant-ui/commit/17958c9234ccc42394260125df54d897c06a47fd)]:
  - @assistant-ui/core@0.1.15
  - assistant-stream@0.3.12
  - assistant-cloud@0.1.27
  - @assistant-ui/store@0.2.8

## 0.13.10

### Patch Changes

- 01d0dbe: feat(react-langgraph): support LangSmith Generative UI `ui_message`
  - Translate UI messages into `DataMessagePart`s on the associated assistant message, rendered via the existing `makeAssistantDataUI({ name, render })` API
  - Accumulate UI messages from both `custom` stream events (raw `{type:"ui"}` / `{type:"remove-ui"}`) and the `values.ui` state snapshot
  - Key UI entries by `ui.id`, shallow-merge props when `metadata.merge === true`, delete on `type:"remove-ui"`
  - Expose `uiStateKey` config option for graphs that customize the `typedUi` state key
  - Extend the `load` callback return type with `uiMessages` so persisted UI state can be restored on thread switch
  - Expose `useLangGraphUIMessages()` for accessing the raw UI message list
  - Export `UIMessage`, `RemoveUIMessage`, and `UseLangGraphRuntimeOptions` types

  **Behavior change:** `{type:"ui"}` / `{type:"remove-ui"}` payloads received on the `custom` stream channel are now intercepted by the adapter before reaching `eventHandlers.onCustomEvent`. Other custom events still reach the handler unchanged.

- c988db8: chore: update dependencies
- 8b51ffa: fix(react-langgraph): handle Bedrock tool_call_chunks with null id/name
- Updated dependencies [f20b9ca]
- Updated dependencies [c988db8]
  - @assistant-ui/core@0.1.14
  - assistant-stream@0.3.11
  - assistant-cloud@0.1.26
  - @assistant-ui/store@0.2.7

## 0.13.9

### Patch Changes

- 376bb00: chore: update dependencies
- Updated dependencies [42bc640]
- Updated dependencies [376bb00]
- Updated dependencies [87e7761]
  - @assistant-ui/core@0.1.13
  - assistant-cloud@0.1.25

## 0.13.8

### Patch Changes

- 327e2ce: fix(react-langgraph): inject text part for attachment-only human messages
- bdce66f: chore: update dependencies
- 209ae81: chore: remove aui-source export condition from package.json exports
- Updated dependencies [dffb6b4]
- Updated dependencies [6554892]
- Updated dependencies [9103282]
- Updated dependencies [876f75d]
- Updated dependencies [bdce66f]
- Updated dependencies [4abb898]
- Updated dependencies [209ae81]
- Updated dependencies [2dd0c9f]
- Updated dependencies [af70d7f]
  - assistant-stream@0.3.9
  - @assistant-ui/core@0.1.10
  - assistant-cloud@0.1.24
  - @assistant-ui/store@0.2.6

## 0.13.7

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
  - assistant-cloud@0.1.23
  - @assistant-ui/store@0.2.5

## 0.13.6

### Patch Changes

- 736344c: chore: update dependencies
- c71cb58: chore: update dependencies
- Updated dependencies [1406aed]
- Updated dependencies [9480f30]
- Updated dependencies [28a987a]
- Updated dependencies [736344c]
- Updated dependencies [ff3be2a]
- Updated dependencies [70b19f3]
- Updated dependencies [c71cb58]
  - @assistant-ui/core@0.1.8
  - @assistant-ui/store@0.2.4
  - assistant-stream@0.3.7

## 0.13.5

### Patch Changes

- e4bc32e: fix(react-langgraph): support messages from non-LLM LangGraph nodes via `updates` and `values` events
- Updated dependencies [7ecc497]
  - @assistant-ui/core@0.1.7

## 0.13.4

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
  - assistant-cloud@0.1.22
  - @assistant-ui/store@0.2.3

## 0.13.3

### Patch Changes

- cbdc786: fix(react-langgraph): stabilize tool args serialization to avoid argsText rewrites
- a845911: chore: update dependencies
- e9ba6ab: fix(react-langgraph): handle tool_call_chunks with index 0
- 5232826: fix(react-langgraph): treat stream cancellation `AbortError` as a normal exit condition in `useLangGraphMessages` to avoid unhandled promise rejections when runs are cancelled.
- 3c58d63: fix(react-langgraph): send file attachments as flat LangGraph file blocks and accept both flat/legacy file formats
- 1eb059c: fix(react-langgraph): preserve tuple-stream accumulated messages by skipping updates snapshot replacement after tuple message events.
- Updated dependencies [07dcce0]
- Updated dependencies [a845911]
- Updated dependencies [bc40eaf]
- Updated dependencies [be23d74]
- Updated dependencies [1eb059c]
  - @assistant-ui/react@0.12.15

## 0.13.2

### Patch Changes

- 3892994: fix(react-langgraph): normalize messages-tuple events for Python LangGraph compatibility
- Updated dependencies [17cf9a8]
  - @assistant-ui/react@0.12.13

## 0.13.1

### Patch Changes

- 36ef3a2: chore: update dependencies
- 02c6f44: feat(react-langgraph): add `onEdit` and `onReload` support via `getCheckpointId` option

  Added `getCheckpointId` callback to `useLangGraphRuntime`. When provided, enables message editing (branching) and regeneration by resolving the appropriate LangGraph checkpoint ID for server-side forking. The checkpoint ID flows through to the `stream` callback via `LangGraphSendMessageConfig.checkpointId`.

  Also fixed a stale closure bug in `useLangGraphMessages` where the message accumulator could initialize with outdated messages when `setMessages` and `sendMessage` were called in the same React frame.

- e1d839e: feat(react-langgraph): support `additional_kwargs.metadata` in LangGraph message converter, mapping it to `ThreadMessage.metadata.custom`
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

## 0.13.0

### Minor Changes

- 292eeda: feat(react-langgraph): support messages-tuple streaming metadata

  Add `onMessageChunk`, `onValues`, `onUpdates` callbacks and `useLangGraphMessageMetadata` hook for accessing tuple metadata from messages-tuple stream mode.

### Patch Changes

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

## 0.12.5

### Patch Changes

- afaaf3b: feat(react-langgraph): support frontend tool execution in LangGraph runtime
- Updated dependencies [afaaf3b]
- Updated dependencies [afaaf3b]
- Updated dependencies [afaaf3b]
- Updated dependencies [afaaf3b]
- Updated dependencies [51d24be]
- Updated dependencies [afaaf3b]
  - @assistant-ui/react@0.12.10

## 0.12.4

### Patch Changes

- a088518: chore: update dependencies
- Updated dependencies [a088518]
- Updated dependencies [d8122cc]
  - assistant-stream@0.3.2
  - @assistant-ui/react@0.12.9

## 0.12.3

### Patch Changes

- d45b893: chore: update dependencies
- Updated dependencies [d45b893]
- Updated dependencies [fe71bfc]
  - assistant-stream@0.3.1
  - @assistant-ui/react@0.12.5

## 0.12.2

### Patch Changes

- Updated dependencies [07d1c65]
- Updated dependencies [b591d72]
- Updated dependencies [59a338a]
- Updated dependencies [acbaf07]
- Updated dependencies [c665612]
- Updated dependencies [0371d72]
- Updated dependencies [e8b3f34]
  - @assistant-ui/react@0.12.3
  - assistant-stream@0.3.0

## 0.12.1

### Patch Changes

- 605d825: chore: update dependencies
- Updated dependencies [1ea3e28]
- Updated dependencies [8cbf686]
- Updated dependencies [a8be364]
- Updated dependencies [605d825]
  - @assistant-ui/react@0.12.2
  - assistant-stream@0.2.48

## 0.7.15

### Patch Changes

- 3719567: chore: update deps
- Updated dependencies [3719567]
  - assistant-stream@0.2.47
  - @assistant-ui/react@0.11.58

## 0.7.14

### Patch Changes

- 07ff0d7: fix(react-langgraph): trigger `loadThread` when switching threads
- Updated dependencies [ebd41c7]
- Updated dependencies [9a110ea]
- Updated dependencies [caee095]
- Updated dependencies [9883125]
  - @assistant-ui/react@0.11.57

## 0.7.13

### Patch Changes

- 57bd207: chore: update dependencies
- cce009d: chore: use tsc for building packages
- Updated dependencies [57bd207]
- Updated dependencies [cce009d]
  - assistant-stream@0.2.46
  - @assistant-ui/react@0.11.53

## 0.7.12

### Patch Changes

- e8ea57b: chore: update deps
- Updated dependencies [bae3aa2]
- Updated dependencies [e8ea57b]
  - @assistant-ui/react@0.11.50
  - assistant-stream@0.2.45

## 0.7.11

### Patch Changes

- 01c31fe: chore: update dependencies
- Updated dependencies [ba26b22]
- Updated dependencies [d169e4f]
- Updated dependencies [da9f8a6]
- Updated dependencies [01c31fe]
  - @assistant-ui/react@0.11.48
  - assistant-stream@0.2.43

## 0.7.10

### Patch Changes

- ab8953b: feat(react): add `allowNesting` option to allow wrapping runtimes with custom thread list adapters
- Updated dependencies [ab8953b]
  - @assistant-ui/react@0.11.46

## 0.7.9

### Patch Changes

- ec662cd: chore: update dependencies
- Updated dependencies [ec662cd]
  - assistant-stream@0.2.42
  - @assistant-ui/react@0.11.45

## 0.7.8

### Patch Changes

- 2c33091: chore: update deps
- Updated dependencies [2c33091]
  - assistant-stream@0.2.41
  - @assistant-ui/react@0.11.40

## 0.7.7

### Patch Changes

- b408005: feat(react-ai-sdk): Integrate AI SDK v5 data parts in message content
- Updated dependencies [b408005]
- Updated dependencies [7a6d9ca]
- Updated dependencies [70d5966]
- Updated dependencies [3754bdd]
- Updated dependencies [0a4bdc1]
  - @assistant-ui/react@0.11.39

## 0.7.6

### Patch Changes

- 2fc7e99: chore: update deps
- Updated dependencies [3ab9484]
- Updated dependencies [7a88ead]
- Updated dependencies [81b581f]
- Updated dependencies [2fc7e99]
  - @assistant-ui/react@0.11.36
  - assistant-stream@0.2.39

## 0.7.5

### Patch Changes

- bcb4636: feat(react-langgraph): add "file" content type (filename, file_data) with round-trip mapping
- Updated dependencies [2fc5c3d]
- Updated dependencies [04144dd]
  - assistant-stream@0.2.38
  - @assistant-ui/react@0.11.35

## 0.7.4

### Patch Changes

- 953db24: chore: update deps
- Updated dependencies [953db24]
- Updated dependencies
  - assistant-stream@0.2.37
  - @assistant-ui/react@0.11.34

## 0.7.3

### Patch Changes

- chore: update deps
- Updated dependencies
  - assistant-stream@0.2.36
  - @assistant-ui/react@0.11.31

## 0.7.2

### Patch Changes

- 5798f66: fix: handle full message arrays in Updates event
- Updated dependencies [92dfb0f]
  - @assistant-ui/react@0.11.29

## 0.7.1

### Patch Changes

- e6a46e4: chore: update deps
- Updated dependencies [e6a46e4]
  - assistant-stream@0.2.34
  - @assistant-ui/react@0.11.27

## 0.7.0

### Minor Changes

- c5188d9: feat: revamp langgraph thread management integration

### Patch Changes

- Updated dependencies [7a020fa]
- Updated dependencies [7a020fa]
- Updated dependencies [c5188d9]
  - @assistant-ui/react@0.11.21

## 0.6.11

### Patch Changes

- 8812f86: chore: update deps
- Updated dependencies [8812f86]
  - assistant-stream@0.2.30

## 0.6.10

### Patch Changes

- 9e03f7a: fix: Handle undefined extras in useLangGraphInterruptState

  Fixed an issue where useLangGraphInterruptState would throw errors when thread extras are undefined (e.g., with EMPTY_THREAD_CORE). The hook now safely returns undefined when extras are not available, and uses useAui for imperative operations in useLangGraphSend to avoid similar issues.

- Updated dependencies [94fcc39]
  - @assistant-ui/react@0.11.20

## 0.6.9

### Patch Changes

- 3ce485f: feat: add cancel handling and extend message types
- Updated dependencies [3ce485f]
  - @assistant-ui/react@0.11.13

## 0.6.8

### Patch Changes

- 0f21c70: fix: do not throw an error for unknown message part types
- 0f21c70: fix: merge multiple reasoning summaries
- Updated dependencies [0f21c70]
- Updated dependencies [0f21c70]
  - assistant-stream@0.2.26
  - @assistant-ui/react@0.11.8

## 0.6.7

### Patch Changes

- 3742def: feat: langgraph converter computer_call support
- Updated dependencies [8f6fb59]
- Updated dependencies [d318c83]
  - @assistant-ui/react@0.11.7

## 0.6.6

### Patch Changes

- 633ca4e: fix: argsText parsing

## 0.6.5

### Patch Changes

- 650865c: feat: rename argsText to partial_json in LangChainToolCall

## 0.6.4

### Patch Changes

- 7919352: fix: better partial tool call args parsing
- Updated dependencies [2e7a10f]
  - assistant-stream@0.2.25

## 0.6.3

### Patch Changes

- 287cd53: feat: LangChain reasoning support

## 0.6.2

### Patch Changes

- 072de1d: fix: incorrect use of aui.threadListItem()
- Updated dependencies [2e1815e]
  - @assistant-ui/react@0.11.3

## 0.6.1

### Patch Changes

- 2d46069: chore: drop deprecated renamed fields
- Updated dependencies [2d46069]
  - @assistant-ui/react@0.11.2

## 0.6.0

### Patch Changes

- 5437dbe: feat: runtime rearchitecture (unified state API)
- Updated dependencies [39ac2f3]
- Updated dependencies [5437dbe]
  - @assistant-ui/react@0.11.0

## 0.5.12

### Patch Changes

- 12e0a77: chore: update deps
- Updated dependencies [12e0a77]
  - assistant-stream@0.2.23
  - @assistant-ui/react@0.10.42

## 0.5.11

### Patch Changes

- 0f063e0: chore: update dependencies
- Updated dependencies [0f063e0]
- Updated dependencies [5d8b074]
  - assistant-stream@0.2.22
  - @assistant-ui/react@0.10.34

## 0.5.10

### Patch Changes

- 5582547: fix: support for langgraph error events
- Updated dependencies [e359ffc]
- Updated dependencies [20a4649]
- Updated dependencies [2561cc0]
- Updated dependencies [9793e64]
  - @assistant-ui/react@0.10.26
  - assistant-stream@0.2.19

## 0.5.9

### Patch Changes

- 65b3ff1: chore: update deps
- 67611d8: fix: reset interrupt state in useLangGraphRuntime hook
- Updated dependencies [65b3ff1]
- Updated dependencies [2731323]
- Updated dependencies [308afff]
- Updated dependencies [cc9f567]
- Updated dependencies [c380f37]
  - assistant-stream@0.2.18
  - @assistant-ui/react@0.10.25

## 0.5.8

### Patch Changes

- 644abb8: chore: update deps
- Updated dependencies [b65e354]
- Updated dependencies [8eda24b]
- Updated dependencies [644abb8]
  - @assistant-ui/react@0.10.24
  - assistant-stream@0.2.17

## 0.5.7

### Patch Changes

- 39261db: fix: langchain-community bedrock anthropic support
- 1556c03: feat: Add support for event handlers for metadata, info, error, and custom events to useLangGraphMessages and useLangGraphRuntime
- Updated dependencies [57b5735]
  - @assistant-ui/react@0.10.21

## 0.5.6

### Patch Changes

- a6821cc: feat: LangGraph AIMessageChunk support
- Updated dependencies [8aa3020]
- Updated dependencies [f69ca69]
  - @assistant-ui/react@0.10.20

## 0.5.5

### Patch Changes

- 52e18bc: feat: langgraph human tool call artifact/isError support
- 52e18bc: fix: add support for artifact and isError for langgraph tool calls
- Updated dependencies [d0867eb]
- Updated dependencies [52e18bc]
- Updated dependencies [52e18bc]
- Updated dependencies [52e18bc]
  - @assistant-ui/react@0.10.19
  - assistant-stream@0.2.14

## 0.5.4

### Patch Changes

- chore: update deps
- Updated dependencies
  - assistant-stream@0.2.10
  - @assistant-ui/react@0.10.12

## 0.5.3

### Patch Changes

- 98a680e: chore: update deps
- Updated dependencies [98a680e]
- Updated dependencies [98a680e]
  - @assistant-ui/react@0.10.4
  - assistant-stream@0.2.4

## 0.5.2

### Patch Changes

- fix: ESM without bundler compat
- Updated dependencies
  - @assistant-ui/react@0.10.2

## 0.5.1

### Patch Changes

- fix: correctly include Typescript declarations
- Updated dependencies
  - @assistant-ui/react@0.10.1

## 0.5.0

### Patch Changes

- 557c3f7: build: drop CJS builds
- Updated dependencies [557c3f7]
  - @assistant-ui/react@0.9.7

## 0.4.5

### Patch Changes

- chore: update deps
- Updated dependencies
  - @assistant-ui/react@0.9.6

## 0.4.4

### Patch Changes

- chore: bump assistant-stream dependency
- Updated dependencies
- Updated dependencies [1ad0696]
  - @assistant-ui/react@0.9.5

## 0.4.3

### Patch Changes

- b9c731a: chore: update dependencies
- Updated dependencies [62c2af7]
- Updated dependencies [b9c731a]
  - @assistant-ui/react@0.9.3

## 0.4.2

### Patch Changes

- c0c9422: feat: useToolArgsFieldStatus
- Updated dependencies [553bdff]
- Updated dependencies [c0c9422]
- Updated dependencies [675fb20]
- Updated dependencies [4e86ab4]
- Updated dependencies [e893985]
- Updated dependencies [0500584]
  - @assistant-ui/react@0.9.2

## 0.4.1

### Patch Changes

- chore: update deps
- Updated dependencies
  - @assistant-ui/react@0.9.1

## 0.4.0

### Patch Changes

- afae5c9: refactor!: drop deprecated unstable_allowImageAttachments

## 0.3.2

### Patch Changes

- 4065dae: feat: artifact support

## 0.3.1

### Patch Changes

- 39aecd7: chore: update dependencies
- Updated dependencies [a22bc7a]
- Updated dependencies [39aecd7]
  - @assistant-ui/react@0.8.18

## 0.3.0

### Minor Changes

- a513099: chore: update langgraph package

### Patch Changes

- Updated dependencies
  - @assistant-ui/react@0.8.5

## 0.2.6

### Patch Changes

- feat: LangGraphMessageAccumulator

## 0.2.5

### Patch Changes

- a787c39: feat: LangGraph interrupt persistence support

## 0.2.4

### Patch Changes

- 72e66db: chore: update dependencies
- Updated dependencies [72e66db]
  - @assistant-ui/react@0.7.71

## 0.2.3

### Patch Changes

- 4f5d77f: feat: ToolCallMessagePart.args should be JSONObject
- Updated dependencies [8ec1f07]
- Updated dependencies [4f5d77f]
- Updated dependencies [8ec1f07]
  - @assistant-ui/react@0.7.59

## 0.2.2

### Patch Changes

- fix: improved interrupt+Command support
- Updated dependencies
- Updated dependencies
- Updated dependencies [2713487]
  - @assistant-ui/react@0.7.46

## 0.2.1

### Patch Changes

- 177bcce: feat: interrupt state stream support
- Updated dependencies [9934aef]
- Updated dependencies [3a8b55a]
  - @assistant-ui/react@0.7.45

## 0.1.18

### Patch Changes

- 22272e6: chore: update dependencies
- Updated dependencies [0979334]
- Updated dependencies [22272e6]
  - @assistant-ui/react@0.7.39

## 0.1.17

### Patch Changes

- 9dfa127: refactor: rewrite message stream parser
- Updated dependencies [5794b1b]
  - @assistant-ui/react@0.7.38

## 0.1.16

### Patch Changes

- 345f3d5: chore: update dependencies
- Updated dependencies [345f3d5]
- Updated dependencies [345f3d5]
- Updated dependencies [2846559]
  - @assistant-ui/react@0.7.35

## 0.1.15

### Patch Changes

- feat: Feedback and Speech adapter support

## 0.1.14

### Patch Changes

- 4c2bf58: chore: update dependencies
- Updated dependencies [9a3dc93]
- Updated dependencies [4c2bf58]
  - @assistant-ui/react@0.7.34

## 0.1.13

### Patch Changes

- fix: missing type for abortSignal

## 0.1.12

### Patch Changes

- 982a6a2: chore: update dependencies
- Updated dependencies [982a6a2]
  - @assistant-ui/react@0.7.30

## 0.1.11

### Patch Changes

- 392188c: fix: wrong import path causing crash
- Updated dependencies [a8ac203]
  - @assistant-ui/react@0.7.28

## 0.1.10

### Patch Changes

- 18c21b2: feat: cancellation support
- Updated dependencies [528cfd3]
- Updated dependencies [3c70ea1]
  - @assistant-ui/react@0.7.27

## 0.1.9

### Patch Changes

- 738ef3c: feat: manually trigger langgraph sends via useLangGraphRuntimeSend
- 738ef3c: feat: support for Command
- 738ef3c: feat: interrupt+Command support via useLangGraphRuntimeSendCommand
- Updated dependencies [6a17ec2]
  - @assistant-ui/react@0.7.26

## 0.1.8

### Patch Changes

- ec3b8cc: chore: update dependencies
- Updated dependencies [ec3b8cc]
  - @assistant-ui/react@0.7.19

## 0.1.7

### Patch Changes

- 4c54273: chore: update dependencies
- Updated dependencies [4c54273]
- Updated dependencies [4c54273]
  - @assistant-ui/react@0.7.12

## 0.1.6

### Patch Changes

- 2112ce8: chore: update dependencies
- Updated dependencies [589d37b]
- Updated dependencies [2112ce8]
  - @assistant-ui/react@0.7.8

## 0.1.5

### Patch Changes

- 933b8c0: chore: update deps
- Updated dependencies [933b8c0]
- Updated dependencies [09a2a38]
  - @assistant-ui/react@0.7.6

## 0.1.4

### Patch Changes

- c59d8b5: chore: update dependencies
- Updated dependencies [c59d8b5]
  - @assistant-ui/react@0.7.5

## 0.1.3

### Patch Changes

- b63fff1: feat: pass a string instead of an array content for text-only messages
- Updated dependencies [5462390]
- Updated dependencies [0fb80c1]
  - @assistant-ui/react@0.7.4

## 0.1.2

### Patch Changes

- 147a8a2: fix: types for adapters
- Updated dependencies [0dcd9cf]
  - @assistant-ui/react@0.7.3

## 0.1.1

### Patch Changes

- ba3ea31: feat: AttachmentAdapter support

## 0.1.0

### Patch Changes

- Updated dependencies [c6e886b]
- Updated dependencies [2912fda]
  - @assistant-ui/react@0.7.0

## 0.0.25

### Patch Changes

- 1ada091: chore: update deps
- Updated dependencies [cdcfe1e]
- Updated dependencies [cdcfe1e]
- Updated dependencies [94feab2]
- Updated dependencies [472c548]
- Updated dependencies [14da684]
- Updated dependencies [1ada091]
  - @assistant-ui/react@0.5.99

## 0.0.24

### Patch Changes

- ff5b86c: chore: update deps
- Updated dependencies [ff5b86c]
- Updated dependencies [ff5b86c]
- Updated dependencies [ff5b86c]
  - @assistant-ui/react@0.5.98

## 0.0.23

### Patch Changes

- d2375cd: build: disable bundling in UI package releases
- Updated dependencies [d2375cd]
  - @assistant-ui/react@0.5.93

## 0.0.22

### Patch Changes

- fb32e61: chore: update deps
- fb32e61: feat: react-19 support
- Updated dependencies [2090544]
- Updated dependencies [be04b5b]
- Updated dependencies [2090544]
- Updated dependencies [fb32e61]
- Updated dependencies [fb32e61]
  - @assistant-ui/react@0.5.90

## 0.0.21

### Patch Changes

- 359db5c: fix: hook dependency array inside useLangGraphMessages

## 0.0.20

### Patch Changes

- fix(langgraph): use correct image_url format

## 0.0.19

### Patch Changes

- feat(langgraph): image attachment support

## 0.0.18

### Patch Changes

- fix(langgraph): ignore tool_use message parts

## 0.0.17

### Patch Changes

- 851c10a: fix(langgraph): message part type check should output the content type

## 0.0.16

### Patch Changes

- ea90b84: fix(langgraph): allow complex content in ai messages
- Updated dependencies [0a3bd06]
  - @assistant-ui/react@0.5.77

## 0.0.15

### Patch Changes

- c3806f8: fix: do not export internal Runtime types
- Updated dependencies [c3806f8]
- Updated dependencies [899b963]
- Updated dependencies [899b963]
- Updated dependencies [899b963]
- Updated dependencies [8c80f2a]
- Updated dependencies [809c5c1]
  - @assistant-ui/react@0.5.76

## 0.0.14

### Patch Changes

- ce93e73: feat: handle MessageContentComplex types
- Updated dependencies [3d31f10]
- Updated dependencies [cf872da]
  - @assistant-ui/react@0.5.74

## 0.0.13

### Patch Changes

- fb46305: chore: update dependencies
- Updated dependencies [fb46305]
- Updated dependencies [e225116]
- Updated dependencies [0ff22a7]
- Updated dependencies [378ee99]
- Updated dependencies [378ee99]
  - @assistant-ui/react@0.5.73

## 0.0.12

### Patch Changes

- ff1f478: chore: update

## 0.0.11

### Patch Changes

- 0a8202e: fix: tool UI result can arrive before assistant message is marked as complete

## 0.0.10

### Patch Changes

- 51c5dff: fix: LangGraph python compatibility

## 0.0.9

### Patch Changes

- 88957ac: feat: New unified Runtime API (part 1/n)
- Updated dependencies [88957ac]
- Updated dependencies [1a99132]
- Updated dependencies [3187013]
  - @assistant-ui/react@0.5.61

## 0.0.8

### Patch Changes

- 155d6e7: chore: update dependencies
- Updated dependencies [926dce5]
- Updated dependencies [155d6e7]
- Updated dependencies [f80226f]
  - @assistant-ui/react@0.5.60

## 0.0.7

### Patch Changes

- e4863bb: feat(langgraph): add support for switching threads
- Updated dependencies [e4863bb]
- Updated dependencies [e4863bb]
  - @assistant-ui/react@0.5.56

## 0.0.6

### Patch Changes

- c348553: chore: update dependencies
- Updated dependencies [0f99aa6]
- Updated dependencies [c348553]
  - @assistant-ui/react@0.5.54

## 0.0.5

### Patch Changes

- 934758b: feat: automatically cancel tool calls if user sends a new message

## 0.0.4

### Patch Changes

- 184d836: feat: allow multiple message sends to support pending tool call cancellations

## 0.0.3

### Patch Changes

- c1c0440: refactor: rename to useLangGraphRuntime
- Updated dependencies [164e46c]
- Updated dependencies [5eccae7]
  - @assistant-ui/react@0.5.51

## 0.0.2

### Patch Changes

- 04f6fc8: chore: update deps
- Updated dependencies [04f6fc8]
  - @assistant-ui/react@0.5.50

## 0.0.1

### Patch Changes

- 5c1ca35: feat: initial release
- Updated dependencies [fb8e58f]
  - @assistant-ui/react@0.5.45
