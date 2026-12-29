# @assistant-ui/core

## 0.3.48

### Patch Changes

- [#11647](https://github.com/assistant-ui/assistant-ui/pull/11647) [`639dbfa`](https://github.com/assistant-ui/assistant-ui/commit/639dbfa2c205cae8f54193c6e3fd9e55b27a9544) - Release initial render state in `ComposerClient`'s `queueItem` accessor across subsequent renders so prior queued-message snapshots are not kept in memory while the composer is mounted. ([@clean99](https://github.com/clean99))

- [#11740](https://github.com/assistant-ui/assistant-ui/pull/11740) [`88497f2`](https://github.com/assistant-ui/assistant-ui/commit/88497f238909bde97880181c69bced723498d0f4) - trim declared media types before choosing attachment and data URL fallbacks so whitespace cannot hide a file's type ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11733](https://github.com/assistant-ui/assistant-ui/pull/11733) [`8f47a2e`](https://github.com/assistant-ui/assistant-ui/commit/8f47a2e6c6bfcbda31b56d4d42864ff47be9a664) - keep removed instructions inactive and skip redundant notifications when disabling instructions or removing tools and instructions ([@nawazish2](https://github.com/nawazish2))

- [#11799](https://github.com/assistant-ui/assistant-ui/pull/11799) [`704dc0a`](https://github.com/assistant-ui/assistant-ui/commit/704dc0a7c85c9b373f5f49605e639a5f3d0cc584) - refactor(core): share default thread and renderer scopes across runtime adapters and thread lists ([@okisdev](https://github.com/okisdev))

- [#11795](https://github.com/assistant-ui/assistant-ui/pull/11795) [`70cf765`](https://github.com/assistant-ui/assistant-ui/commit/70cf7655e22dc9c4ac96a091a058c1cb02cf93ad) - keep emoji intact at the length limit in message conversion errors and run lease warnings. ([@okisdev](https://github.com/okisdev))

- [#11731](https://github.com/assistant-ui/assistant-ui/pull/11731) [`1a44e89`](https://github.com/assistant-ui/assistant-ui/commit/1a44e898326d48946d91d1ff5058a39f8807a5dd) - detect the media type of bare Base64 images across whitespace and reject invalid characters in the sampled prefix in both Node.js and browsers. ([@zyw-981204](https://github.com/zyw-981204))

- [#11725](https://github.com/assistant-ui/assistant-ui/pull/11725) [`5d0236c`](https://github.com/assistant-ui/assistant-ui/commit/5d0236ca038dd8c39627402c454fa4840fd52f81) - fix: keep unchanged messages when `fromBranchableArray` runs again, so a streamed reply no longer re-renders the whole chat ([@Yonom](https://github.com/Yonom))

- [#11726](https://github.com/assistant-ui/assistant-ui/pull/11726) [`8660590`](https://github.com/assistant-ui/assistant-ui/commit/86605908e2cae7e2f6552904b3fe3dc7e4508d91) - fix: keep the last message instead of crashing when `messageRepository` repeats a message id ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`b050149`](https://github.com/assistant-ui/assistant-ui/commit/b0501499882d4032325837e85860872451d3f55b), [`8e8aedc`](https://github.com/assistant-ui/assistant-ui/commit/8e8aedc2aa40462ed8af2b0b721b70d07315df52), [`2aa4262`](https://github.com/assistant-ui/assistant-ui/commit/2aa4262994edf0cffe0d8653419361ceafb90494), [`3ca87b4`](https://github.com/assistant-ui/assistant-ui/commit/3ca87b4bacc90d45f69a1a1550aced7999d0ae9e), [`027cf59`](https://github.com/assistant-ui/assistant-ui/commit/027cf59049f6efb857f1b8bd4852e4b3289a85f3), [`1f0e77c`](https://github.com/assistant-ui/assistant-ui/commit/1f0e77cee28dec0a8427fa05724a76b249c05e44), [`70cf765`](https://github.com/assistant-ui/assistant-ui/commit/70cf7655e22dc9c4ac96a091a058c1cb02cf93ad), [`d121e49`](https://github.com/assistant-ui/assistant-ui/commit/d121e49ad2bbd976701b459e5dd3a8139e6bc7be), [`09a14d6`](https://github.com/assistant-ui/assistant-ui/commit/09a14d63714ec0e1a993c066c28a18bafa62783c), [`ad65368`](https://github.com/assistant-ui/assistant-ui/commit/ad6536816f73950c3094eb2092d8f4bb0cb4c25e), [`69618b5`](https://github.com/assistant-ui/assistant-ui/commit/69618b5d1bec655df351fded8a7e063a212d596c)]:
  - assistant-cloud@0.3.5
  - assistant-stream@0.3.66

## 0.3.47

### Patch Changes

- [#11678](https://github.com/assistant-ui/assistant-ui/pull/11678) [`3619d12`](https://github.com/assistant-ui/assistant-ui/commit/3619d1200338da0098fbd3f9c4e71c682a00478c) - document that `generateTitle` has to store the title itself, and stream replies in the `createAdkApiRoute` example. ([@okisdev](https://github.com/okisdev))

## 0.3.46

### Patch Changes

- [#11652](https://github.com/assistant-ui/assistant-ui/pull/11652) [`42e6d1e`](https://github.com/assistant-ui/assistant-ui/commit/42e6d1ed492e10a9c45ddd3f73959c14f6c2d4df) - clarify that the deprecated message `runState` stays available in `@assistant-ui/react` 0.16 for consumers that need the state of an individual reply. ([@okisdev](https://github.com/okisdev))

- [#11658](https://github.com/assistant-ui/assistant-ui/pull/11658) [`1ca2746`](https://github.com/assistant-ui/assistant-ui/commit/1ca27469a31d68bd6290ac9b3deb7cd5a36fae3b) - keep tool approvals, results, resumptions and recorded interactions on their original thread when a subscriber responds during a thread switch. ([@okisdev](https://github.com/okisdev))

- [#11651](https://github.com/assistant-ui/assistant-ui/pull/11651) [`d787dd1`](https://github.com/assistant-ui/assistant-ui/commit/d787dd1839904d76116067a8095ca40fbbbfa3c9) - read the thread ID for a pending tool response from its own thread list item, including after the user switches threads. ([@okisdev](https://github.com/okisdev))

- [#11650](https://github.com/assistant-ui/assistant-ui/pull/11650) [`69bf7b0`](https://github.com/assistant-ui/assistant-ui/commit/69bf7b083fc2731289356a731cf798f4c15442fa) - point the deprecated thread ID and metadata fields to the corresponding thread list item. ([@okisdev](https://github.com/okisdev))

## 0.3.45

### Patch Changes

- [#11578](https://github.com/assistant-ui/assistant-ui/pull/11578) [`80726d5`](https://github.com/assistant-ui/assistant-ui/commit/80726d5d80c10c1231d3ad8e28db2b5605ee6cc3) - fix: attachment adapters with `accept: "*/*"` accept every file ([@baggelisp](https://github.com/baggelisp))

- [#11612](https://github.com/assistant-ui/assistant-ui/pull/11612) [`c25b82f`](https://github.com/assistant-ui/assistant-ui/commit/c25b82faaa5fa1c903cf5a45cc3d90f8ca3d73bf) - fix(core): avoid serializing invalid data in Cloud warnings. messages and attachments now share an aui/v0 encoder for their common parts. ([@okisdev](https://github.com/okisdev))

- [#11604](https://github.com/assistant-ui/assistant-ui/pull/11604) [`70fab1f`](https://github.com/assistant-ui/assistant-ui/commit/70fab1f1fa367ba79b9db48cc9ca08a7b4fb0273) - fix(core): keep a single Cloud poll on the selected branch when an earlier read finishes after a switch. formatted history reloads can check that the branch is still current before importing it. ([@okisdev](https://github.com/okisdev))

- [#11616](https://github.com/assistant-ui/assistant-ui/pull/11616) [`80752d7`](https://github.com/assistant-ui/assistant-ui/commit/80752d7df7dac9be1ba18726301ba5956db72f71) - skip repeated checks of unchanged message run states while Cloud polls or a reply streams ([@okisdev](https://github.com/okisdev))

- [#11624](https://github.com/assistant-ui/assistant-ui/pull/11624) [`2bf979d`](https://github.com/assistant-ui/assistant-ui/commit/2bf979dbc05bbfde3d78aee33e1eba3ff0f9397a) - refactor(core): reuse thread list and message submission handlers without changing commit timing. ([@okisdev](https://github.com/okisdev))

- [#11615](https://github.com/assistant-ui/assistant-ui/pull/11615) [`f099dc6`](https://github.com/assistant-ui/assistant-ui/commit/f099dc6d7901aaae4e6c9edf89c53bf1f9176c99) - share pending approval decisions between the LangChain and LangGraph runtimes. each review keeps its own answers until submission completes. ([@okisdev](https://github.com/okisdev))

- [#11625](https://github.com/assistant-ui/assistant-ui/pull/11625) [`7e3eb28`](https://github.com/assistant-ui/assistant-ui/commit/7e3eb2891ede9823375d46d91385332e20c18e7d) - refactor(core): share attachment component selection and rendering between the composer and message primitives ([@okisdev](https://github.com/okisdev))

- [#11628](https://github.com/assistant-ui/assistant-ui/pull/11628) [`ad61ede`](https://github.com/assistant-ui/assistant-ui/commit/ad61edecc33eac5c1eb164f2f998b2fdd64c0ec7) - share terminal control filtering between Ink primitives and Markdown rendering. ([@okisdev](https://github.com/okisdev))

- [#11619](https://github.com/assistant-ui/assistant-ui/pull/11619) [`5f60534`](https://github.com/assistant-ui/assistant-ui/commit/5f6053401c2b8e3e2319e125945678f531b9261d) - refactor(core): use the shared tool call scan for background status checks. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`cf47ac2`](https://github.com/assistant-ui/assistant-ui/commit/cf47ac2b34a249328a3d6155489d742babb1ef04), [`70fab1f`](https://github.com/assistant-ui/assistant-ui/commit/70fab1f1fa367ba79b9db48cc9ca08a7b4fb0273), [`0d6283c`](https://github.com/assistant-ui/assistant-ui/commit/0d6283c3d3f4726d96b722f94ec40c65064ce287), [`cff4991`](https://github.com/assistant-ui/assistant-ui/commit/cff499122e187a2b90d567fb423e284d1de544f5), [`4d52d9e`](https://github.com/assistant-ui/assistant-ui/commit/4d52d9e7011d46a13ec3e3f44776b35bb5f401ed)]:
  - assistant-stream@0.3.65
  - assistant-cloud@0.3.4

## 0.3.44

### Patch Changes

- [#11370](https://github.com/assistant-ui/assistant-ui/pull/11370) [`fd31040`](https://github.com/assistant-ui/assistant-ui/commit/fd31040d7ffe7940ee329713ed87068a8a8047ea) - Compute external message converter keys in plain loops instead of allocating callbacks for every message on every update. ([@bnb](https://github.com/bnb))

- [#11442](https://github.com/assistant-ui/assistant-ui/pull/11442) [`ce5662e`](https://github.com/assistant-ui/assistant-ui/commit/ce5662e45be531874a5127661f52219e10ccf1e5) - without `cloud`, deleting a thread calls the `delete` callback with the external id that `create` returned, and keeps the thread if that call fails. ([@MiirzaBaig](https://github.com/MiirzaBaig))

- [#11522](https://github.com/assistant-ui/assistant-ui/pull/11522) [`051af34`](https://github.com/assistant-ui/assistant-ui/commit/051af3400680fbbdf0aa84365359320d0f903ac3) - keep Allow and Deny on the reviewed tool calls when a stream adds or replaces messages. discard earlier decisions if the tool or its arguments change. ([@okisdev](https://github.com/okisdev))

- [#11545](https://github.com/assistant-ui/assistant-ui/pull/11545) [`86d94a1`](https://github.com/assistant-ui/assistant-ui/commit/86d94a1281386959939421642243f1e18247cec3) - reject streamed tool arguments nested beyond 512 objects and arrays before parsing or executing them. a failed tool call reports its error without interrupting other client tools. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`86d94a1`](https://github.com/assistant-ui/assistant-ui/commit/86d94a1281386959939421642243f1e18247cec3)]:
  - assistant-stream@0.3.64

## 0.3.43

### Patch Changes

- [#11434](https://github.com/assistant-ui/assistant-ui/pull/11434) [`e3f9c10`](https://github.com/assistant-ui/assistant-ui/commit/e3f9c108c75f4d18a60656bc0cf278f299ed933b) - Runtime adapters handle agent input more defensively: ([@Yonom](https://github.com/Yonom))
  
  - `react-google-adk`: a confirmation request maps onto a tool call only when every call under that id has the quoted name and arguments; tool-result grouping no longer scans quadratically.
  - `react-ag-ui`: JSON Patch state and activity deltas that copy past a size limit are rejected, and a patch no longer writes into the received event.
  - `react-a2a`: data parts nested deeper than 16 levels are rendered as compact JSON instead of indented JSON.
  - `eve`: a stored event without `data` is skipped, and a typed answer to a free-form question is not sent as the approve option.
  - `react-opencode` and core: a permission or question request is paired with its call by message id and call id, and a tool part's approval is answered from that part when calls in one message share an id.

- [#11426](https://github.com/assistant-ui/assistant-ui/pull/11426) [`5500a1f`](https://github.com/assistant-ui/assistant-ui/commit/5500a1fee321495a19c20ff61dfaeff85690b529) - Changing the Cloud `scopeId` (or replacing the thread list adapter with one that declares a different `storeKey`) drops the open new-thread draft on the next thread list reload (the Cloud thread list runtimes reload automatically), including its typed text, attachments and a first message still waiting for its thread to be created, and opens an empty draft in the new scope. A replacement within the same scope keeps the draft as before. ([@Yonom](https://github.com/Yonom))

- [#11423](https://github.com/assistant-ui/assistant-ui/pull/11423) [`ed7e589`](https://github.com/assistant-ui/assistant-ui/commit/ed7e5890d5b81427e4f8f97df4595c42d1ad3cce) - Assistant frames: a frame tool whose name the page already uses, or that another frame tool also claims, is not registered (the page's tool stays unchanged and a warning is logged), and `AssistantFrameProvider` validates tool call arguments against the tool's Standard Schema before `execute`, like page tools. ([@Yonom](https://github.com/Yonom))

- [#11433](https://github.com/assistant-ui/assistant-ui/pull/11433) [`78a2d4e`](https://github.com/assistant-ui/assistant-ui/commit/78a2d4edee4e4a81d7ccb6824630b8ae39725322) - Messages from hosts, backends and storage no longer crash rendering when a field has an unexpected shape: ([@Yonom](https://github.com/Yonom))
  
  - A message status with an unknown `type`, a missing, empty or non-string message id, or a non-object entry in an external message list falls back or is skipped.
  - A tool result whose `toolName` differs from its call is joined by `toolCallId` and keeps the call's name.
  - A tool call whose `approval` cannot be read (from storage or from a host's converted messages) is dropped instead of shown ungated, and malformed `mcp` metadata is removed.
  - Malformed interactable snapshot entries in message metadata are skipped.
  - `stableStringifyToolArgs` keys nested values by short ids, so long keys no longer slow it quadratically.

- [#11438](https://github.com/assistant-ui/assistant-ui/pull/11438) [`53a39d2`](https://github.com/assistant-ui/assistant-ui/commit/53a39d250c0e7527b65211e20b69f9aea615941d) - Small runtime fixes: ([@Yonom](https://github.com/Yonom))
  
  - Generative UI: a node `key` that is not a string or number falls back to its position, and a very long `children` list no longer overflows the stack.
  - `defaultDirectiveFormatter.serialize` quotes labels and ids that contain line breaks or other control characters.
  - `respondToToolApproval` rejects an `optionId` that the request declares more than once.
  - The local runtime waits for a final result before resuming after a human tool or undecided approval receives a preliminary one.
  - `RemoteThreadList` gives the first new thread a per-process local id where there is no `document` (Ink, React Native).
  - Image media type checks read only the data URL header, and replaying an interactable update with many added items is linear.
  - `@assistant-ui/ai-sdk`: a tool result's `_meta.ui.resourceUri` opens an MCP App only for calls marked as MCP calls, and a timed-out MCP connection attempt is cancelled.
  - `@assistant-ui/react-a2a`: artifacts with non-string `artifactId`, `name` or `description` are refused as malformed.
  - `@assistant-ui/react-opencode`: a tool attachment without a url is omitted instead of throwing.

- [#11422](https://github.com/assistant-ui/assistant-ui/pull/11422) [`c8a93d2`](https://github.com/assistant-ui/assistant-ui/commit/c8a93d2974660f8df0f52ac5fceb43b90251435b) - Frontend tools run only for calls made live in the current session, with the arguments the thread shows: ([@Yonom](https://github.com/Yonom))
  
  - Tool calls brought in by `thread.import()`, `thread.reset(initialMessages)`, a branch switch, a thread switch (AG-UI), a chat switch (`useAISDKRuntime`), a late `messageRepository`, or a load that publishes messages in the same commit that ends loading are history and do not run.
  - Restored calls that repeat a tool call id stay history, and a call without an id gets the same fallback id on every conversion.
  - The fallback id comes from the message id and the call's position, so a host that supplies neither message ids nor tool call ids gives a regenerated message's call the id of the call it replaces, and that call does not run. Supply either id to run it.
  - A call whose arguments or tool name change before it is handed to `execute` runs with what the thread shows; a `human()` request made after the arguments changed is rejected.
  - A call is not handed to `execute` when its run ended in an error before the provider answered or gated it.
  - On the local runtime, a result added while the run is streaming stays on its call only while the call's name and arguments are unchanged.
  - `@assistant-ui/ai-sdk` skips a message part that repeats a tool call id.
- Updated dependencies [[`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`741bec0`](https://github.com/assistant-ui/assistant-ui/commit/741bec0f3e66c1a1e9475e3f27a0976f27e4fa8f), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`618c837`](https://github.com/assistant-ui/assistant-ui/commit/618c837eee251575f995a18fbdca7585ec60b708), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e), [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e)]:
  - assistant-stream@0.3.62

## 0.3.42

### Patch Changes

- [#11333](https://github.com/assistant-ui/assistant-ui/pull/11333) [`0dd1d48`](https://github.com/assistant-ui/assistant-ui/commit/0dd1d4857af4b101ccb2578d6df50f92604af69d) - `AssistantCloudThreadHistoryAdapter.load` and `FormattedCloudHistory.load` now account for elapsed time since the thread run's `readAt` timestamp when judging whether a loaded run is still in progress. ([@embrace897](https://github.com/embrace897))

- [#11325](https://github.com/assistant-ui/assistant-ui/pull/11325) [`c8c066b`](https://github.com/assistant-ui/assistant-ui/commit/c8c066b740ba6ef289e30d80e915d82e5037f4bb) - With `unstable_serverRuns`, the cloud running-threads store now prunes expired `settledAt` suppression entries once they age past the polling window and logs a warning once per thread-list poll failure streak and for non-404 off-page thread reads via `console.warn`. ([@embrace897](https://github.com/embrace897))

- [#11360](https://github.com/assistant-ui/assistant-ui/pull/11360) [`a126b0c`](https://github.com/assistant-ui/assistant-ui/commit/a126b0c12751fb25efcfc2a9c5f0a12fd7d317af) - Remove type cast when reading `isRunning` from remote thread list items in `ClientThreadListRuntimeCore.unstable_isThreadRunning`. ([@okisdev](https://github.com/okisdev))

- [#11367](https://github.com/assistant-ui/assistant-ui/pull/11367) [`3830395`](https://github.com/assistant-ui/assistant-ui/commit/383039543b1130cc2c0d16c07c39d8166c8b66ea) - Reuse a message's runtime state object while the message is unchanged, and derive a message's tool-call status in one pass over its parts, so a streaming token no longer rebuilds and rescans every mounted message. ([@bnb](https://github.com/bnb))

- [#11156](https://github.com/assistant-ui/assistant-ui/pull/11156) [`c2d87df`](https://github.com/assistant-ui/assistant-ui/commit/c2d87df206498ef6864d5502cba496e81e40af36) - Deleting the head message with a replacement on another branch now selects that branch, so deleting the new head afterwards falls back to the right sibling. ([@Kinfe123](https://github.com/Kinfe123))

- [#11317](https://github.com/assistant-ui/assistant-ui/pull/11317) [`977bad8`](https://github.com/assistant-ui/assistant-ui/commit/977bad86d3dd95eb5ec19d8d637308dab5932e54) - A `RemoteThreadListRunningStore` kept as a class instance no longer breaks the thread list: `unstable_runningThreads` is subscribed and read through the store object instead of through detached method references, so a store whose methods use `this` reports its running threads instead of throwing inside `useSyncExternalStore`. ([@egg119](https://github.com/egg119))

- [#11321](https://github.com/assistant-ui/assistant-ui/pull/11321) [`1537dc8`](https://github.com/assistant-ui/assistant-ui/commit/1537dc81f8c28b81c6749da2fcb69a287f2c57a1) - Suggestions now always write to the thread composer. A suggestion rendered inside a message (such as a follow-up suggestion) no longer throws "Composer is not available" when clicked. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`9488a5b`](https://github.com/assistant-ui/assistant-ui/commit/9488a5b4127725fb89e969e2a5bbbc174e40f4b5), [`e8bea9c`](https://github.com/assistant-ui/assistant-ui/commit/e8bea9c6ce779c98f02de1c19d505400b6de8088), [`86812fc`](https://github.com/assistant-ui/assistant-ui/commit/86812fc511cbde5b20e421eb973e4c8691bc478a), [`4c7bd6a`](https://github.com/assistant-ui/assistant-ui/commit/4c7bd6aa0211580c7dc979aa81fdd7d772587e46), [`1063384`](https://github.com/assistant-ui/assistant-ui/commit/1063384d52dbe1970d84205a07c7e3d5545df81d)]:
  - assistant-stream@0.3.61
  - assistant-cloud@0.3.3

## 0.3.41

### Patch Changes

- [#11288](https://github.com/assistant-ui/assistant-ui/pull/11288) [`4a09df0`](https://github.com/assistant-ui/assistant-ui/commit/4a09df0aad8cdd06857f049edfcee65a48b50ec2) - With `unstable_serverRuns`, the off-page reads of the cloud running-threads store are bounded: one tick reads a slice of the running threads that fell off the first page instead of reading all of them on every 3 s tick, a read that failed waits 15 s before it is tried again, and a thread whose read keeps failing stops reading as running instead of spinning forever. ([@egg119](https://github.com/egg119))

- [#11262](https://github.com/assistant-ui/assistant-ui/pull/11262) [`a326651`](https://github.com/assistant-ui/assistant-ui/commit/a3266512587b6cfcb199856060c43591436688dc) - The cloud running-threads store stops reading where nothing shows its state: a store switched off with `unstable_serverRuns` drops the threads it held instead of reporting them as running forever, and a hidden page holds no timer, so the tab no longer wakes every interval to skip the request — the visible edge reads again at once. ([@egg119](https://github.com/egg119))

- [#11175](https://github.com/assistant-ui/assistant-ui/pull/11175) [`183e0e7`](https://github.com/assistant-ui/assistant-ui/commit/183e0e7d89ba0466367e9bc91226f79c74996a99) - When a newer run takes over an Assistant Cloud thread, the older run's reply is kept as a branch beside the newer one instead of being dropped. The older run stops its heartbeats, still stores its reply with its lease, and never ends or opens a run. While a run is in progress, a cloud thread now opens on that run's reply, or on the message it answers until the reply is stored, so the newer run stays current. Keeping the reply needs Assistant Cloud v0.2.14 or newer; an older server still refuses the write, and the reply is dropped as before. ([@Yonom](https://github.com/Yonom))

- [#11263](https://github.com/assistant-ui/assistant-ui/pull/11263) [`7008f68`](https://github.com/assistant-ui/assistant-ui/commit/7008f6899575a3bc15c1f3b39035ecde78b3a6bf) - With `unstable_serverRuns`, the Cloud history no longer reports a run for a reply it stores itself: the durable server reports every run it holds, so each run is reported once. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`183e0e7`](https://github.com/assistant-ui/assistant-ui/commit/183e0e7d89ba0466367e9bc91226f79c74996a99)]:
  - assistant-cloud@0.3.2

## 0.3.40

### Patch Changes

- [#11251](https://github.com/assistant-ui/assistant-ui/pull/11251) [`a993453`](https://github.com/assistant-ui/assistant-ui/commit/a993453d5e0b7863521851e1b56d14c25aa3114d) - Cloud thread lists take `unstable_serverRuns` for a backend that holds the run leases and stores the replies, such as a durable AG-UI server: the tab opens no lease and stores no reply, a thread opened mid-run loads with `unstable_resume` in place of its stored partial reply, and a thread whose lease is fresh reads as `isRunning` in the list also when it is not open. A settled reply is stored only when the backend did not settle it, under `replyId(message)`, so it is one row whoever writes it. A run reads as stale after two and a half of the heartbeat intervals the server reports, so one missed beat no longer shows a reply as interrupted. `CloudThread` has the thread's `run` when the server reports it, `CloudThreadRun` has `heartbeat_interval_ms`, and `RemoteThreadListAdapter` takes `unstable_runningThreads`. The backend-held lease needs Assistant Cloud v0.2.12 or newer, and the running state in the list v0.2.13 or newer. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`a993453`](https://github.com/assistant-ui/assistant-ui/commit/a993453d5e0b7863521851e1b56d14c25aa3114d)]:
  - assistant-cloud@0.3.1

## 0.3.39

### Patch Changes

- [#11103](https://github.com/assistant-ui/assistant-ui/pull/11103) [`5b8b174`](https://github.com/assistant-ui/assistant-ui/commit/5b8b174b22f7bac00b3b498d8e3ea3a6a5457a58) - Eve, Flue, AI SDK, ACP and data stream share received attachment, audio source, tool call input and error conversion helpers from core. ([@okisdev](https://github.com/okisdev))

- [#11099](https://github.com/assistant-ui/assistant-ui/pull/11099) [`e009726`](https://github.com/assistant-ui/assistant-ui/commit/e00972600a98cb0c24eb9388f0710c3cd964d95c) - A2A and AG-UI keep history write bookkeeping and thread switch ownership through shared core helpers. ([@okisdev](https://github.com/okisdev))

- [#11104](https://github.com/assistant-ui/assistant-ui/pull/11104) [`2fb6dc5`](https://github.com/assistant-ui/assistant-ui/commit/2fb6dc5e3bd6136a88743e2003b6617abd10c844) - ADK, LangGraph and LangChain share tool result batching and staged run collection from core. ([@okisdev](https://github.com/okisdev))

- [#11069](https://github.com/assistant-ui/assistant-ui/pull/11069) [`2895c3a`](https://github.com/assistant-ui/assistant-ui/commit/2895c3a5895cc0c869b5184f8ea75e1bd9ecb915) - disable the web `AddAttachment` file picker when the runtime reports no attachment support. `ExternalThread` reports attachment support with or without an adapter because its composer accepts raw files. React Native and Ink `AddAttachment` stay enabled without an adapter, since they hand the composer a finished attachment. ([@Kinfe123](https://github.com/Kinfe123))

- [#10997](https://github.com/assistant-ui/assistant-ui/pull/10997) [`8451ce8`](https://github.com/assistant-ui/assistant-ui/commit/8451ce89d3586acd0ef3b0a24d95eb5c2897bcac) - Select already mounted controlled threads before paint so route changes do not briefly render the previous thread. ([@rupic-app](https://github.com/apps/rupic-app))

- [#11115](https://github.com/assistant-ui/assistant-ui/pull/11115) [`2ee1787`](https://github.com/assistant-ui/assistant-ui/commit/2ee1787105b6b162ba9afd9158e58f96819544ac) - React and Vue share the composer file picker and attachment drop handling from core. The picker now always removes its hidden input on change or cancel and checks for a thread switch before adding each file. ([@okisdev](https://github.com/okisdev))

- [#11097](https://github.com/assistant-ui/assistant-ui/pull/11097) [`9b650fa`](https://github.com/assistant-ui/assistant-ui/commit/9b650fa085e95e87a6187ef7eac62bb516c9dda9) - Attachments that share an id no longer crash store runtimes or make React attachment rows show the wrong attachment; lists key them through `getAttachmentKeys`. ([@okisdev](https://github.com/okisdev))

- [#11114](https://github.com/assistant-ui/assistant-ui/pull/11114) [`aa8a5f5`](https://github.com/assistant-ui/assistant-ui/commit/aa8a5f51b70a66503bda2d15b9e94d3bc5863d1a) - Action bar float status, React Native and Ink `MessageIf` / `ThreadIf`, and thread list arrow navigation come from shared core helpers. ([@okisdev](https://github.com/okisdev))

- [#11242](https://github.com/assistant-ui/assistant-ui/pull/11242) [`1bd6fca`](https://github.com/assistant-ui/assistant-ui/commit/1bd6fcacb242bbfa3eaf73858a7f32d782941789) - Depends on the `assistant-cloud` npm package 0.3.0. The Assistant Cloud runtime calls its `CloudMessagePersistence.beginRun` and `threadRunOf`, which `assistant-cloud` 0.2.x does not have. Run leases need an Assistant Cloud server at v0.2.12 or newer. If your app depends on `assistant-cloud` directly, upgrade it to 0.3.0 together with this release. ([@Yonom](https://github.com/Yonom))

- [#11252](https://github.com/assistant-ui/assistant-ui/pull/11252) [`b69b22e`](https://github.com/assistant-ui/assistant-ui/commit/b69b22e4558429fedae2f97acf41ae83213d506f) - `assistant-cloud` exports `listThreadMessagePages(cloud.threads.messages, threadId, format?)`, the paging loop behind `threads.messages.listPages`, which needs only the client's `list`. Assistant Cloud branch copies in `@assistant-ui/core` page with it, so an `AssistantCloud` from `assistant-cloud` 0.2.x still copies branches. ([@Yonom](https://github.com/Yonom))
  
  `instanceof CloudAPIError` matches a `CloudAPIError` thrown by any copy of `assistant-cloud`, by its `name` and numeric `status`, so the runtime treats an error from an app's own `assistant-cloud` 0.2.x client as the cloud error it is: a refused branch copy is skipped, and a rate-limited run report can be sent again.

- [#11110](https://github.com/assistant-ui/assistant-ui/pull/11110) [`a8f76b0`](https://github.com/assistant-ui/assistant-ui/commit/a8f76b063a6b09d05c1ba54f53779964d4df84dc) - Split the Assistant Cloud history adapter into formatted history, branch copy, scope and run status modules. ([@okisdev](https://github.com/okisdev))

- [#11092](https://github.com/assistant-ui/assistant-ui/pull/11092) [`e4bf52f`](https://github.com/assistant-ui/assistant-ui/commit/e4bf52f2fca93fd92ee4c1790908129f228d18d0) - Add `threads.messages.listPages` to page through a thread's messages. Message persistence and Assistant Cloud branch copies page with the same loop, `listThreadMessagePages`. `assistant-ui agent` installs the agent skills that document it. ([@okisdev](https://github.com/okisdev))

- [#11073](https://github.com/assistant-ui/assistant-ui/pull/11073) [`42af5a1`](https://github.com/assistant-ui/assistant-ui/commit/42af5a1dc22e4730a33db3e25837757ff0fcdea8) - Refresh reaches the runtime that renders the message when two runtimes show the same cloud thread, including after the other runtime unmounts. ([@okisdev](https://github.com/okisdev))

- [#10822](https://github.com/assistant-ui/assistant-ui/pull/10822) [`2795c89`](https://github.com/assistant-ui/assistant-ui/commit/2795c8952ea97a5fbb374e34f34ef8edaea4b313) - The Assistant Cloud run tracker opens the thread's run lease when a run starts and stores nothing yet. Its checkpoints (every 20 seconds) store the reply once it has content and update it after, and the runtime's settled write ends the lease, so a run that dies before writing leaves no message. Needs Assistant Cloud v0.2.12 or newer. On an older server, messages still send, replies stream and finished replies are saved, but runs get no lease and no checkpoints, other tabs and devices show the reply as interrupted until it finishes and is saved, and the runtime logs a console warning for each run. ([@Yonom](https://github.com/Yonom))

- [#11084](https://github.com/assistant-ui/assistant-ui/pull/11084) [`bf3b54f`](https://github.com/assistant-ui/assistant-ui/commit/bf3b54f5626c28521017f289499da871c3f75eda) - Break the runtime import cycle between the cloud history adapter and its run lease tracker. ([@okisdev](https://github.com/okisdev))

- [#11082](https://github.com/assistant-ui/assistant-ui/pull/11082) [`47920c3`](https://github.com/assistant-ui/assistant-ui/commit/47920c33a32b867518c5e397dc1e5fb2f7b60ac1) - Class and store composers settle send-time attachment uploads and restore a failed submission's draft through one shared implementation. ([@okisdev](https://github.com/okisdev))

- [#11126](https://github.com/assistant-ui/assistant-ui/pull/11126) [`eea760d`](https://github.com/assistant-ui/assistant-ui/commit/eea760d02118545f3239f8b364893a16bcd96da5) - The thread and external edit composers decode their edit draft through one helper, and every composer event path builds its payload through shared helpers. ([@okisdev](https://github.com/okisdev))

- [#10906](https://github.com/assistant-ui/assistant-ui/pull/10906) [`f2e6c73`](https://github.com/assistant-ui/assistant-ui/commit/f2e6c73fe9cffd922d156e1e1f0e2b22d58f62e5) - The error a thread method throws before the thread's runtime has mounted now points at the call that came too early: it is created at each throw, so its stack includes the frame of your code that made the call. Its message says when the placeholder thread is in place (while the thread list loads, while an opened thread mounts, and for a listed thread that is not open) and what to do instead: call the method from an event handler, or wait until `useAuiState((s) => s.thread.isLoading)` is false, or switch to a thread that is not open. The readonly thread's error is also created where it is thrown. ([@Yonom](https://github.com/Yonom))

- [#11149](https://github.com/assistant-ui/assistant-ui/pull/11149) [`4e44e77`](https://github.com/assistant-ui/assistant-ui/commit/4e44e77052573415c6887f6e208893aa0a5dea17) - A client tool call stays `executing` until its enqueued result chunk has been delivered, while dropped executions (such as `step-reset`, `Promise<undefined>`, or a closed stream) clear immediately so hosts holding work on executing calls neither release early nor stall. ([@ali1rathore](https://github.com/ali1rathore))

- [#11165](https://github.com/assistant-ui/assistant-ui/pull/11165) [`d5d0bdc`](https://github.com/assistant-ui/assistant-ui/commit/d5d0bdce1b30e00d5c5c85bd2ae967ee7c1802bc) - Export `GroupPartType`, the key type of the map `groupPartByType` takes. ([@okisdev](https://github.com/okisdev))

- [#11019](https://github.com/assistant-ui/assistant-ui/pull/11019) [`cdcc62e`](https://github.com/assistant-ui/assistant-ui/commit/cdcc62ea5b3695d414678e20e2f4790d6c7b3676) - document how converted part indices and stored part IDs work in `ThreadMessageLike.content`. ([@okisdev](https://github.com/okisdev))

- [#10881](https://github.com/assistant-ui/assistant-ui/pull/10881) [`289119e`](https://github.com/assistant-ui/assistant-ui/commit/289119ed2019a0f83f698be867280c9ffd69d3ff) - fix: `useExternalStoreRuntime` hands the host's new messages to the thread before the browser paints, so the thread no longer shows the previous messages for a frame (or an empty-state greeting after a load). `initialize`, `runStart` and `runEnd` still reach listeners mounted by the same update. ([@Yonom](https://github.com/Yonom))

- [#11112](https://github.com/assistant-ui/assistant-ui/pull/11112) [`bc45388`](https://github.com/assistant-ui/assistant-ui/commit/bc4538871890e2e4dc231a652c543da9e813f0af) - The external store runtime reconciles host messages in its own module, sharing one internal head selection helper with the message repository session. ([@okisdev](https://github.com/okisdev))

- [#10960](https://github.com/assistant-ui/assistant-ui/pull/10960) [`be7ad7a`](https://github.com/assistant-ui/assistant-ui/commit/be7ad7a218cf59fe590daf216f670d7ba79cc999) - Pressing Stop on a message sent or edited after a failed reload no longer brings back the answer the reload replaced. The thread returns to the view from before that message, and `setMessages` no longer writes the discarded answer back to the host. ([@okisdev](https://github.com/okisdev))

- [#10989](https://github.com/assistant-ui/assistant-ui/pull/10989) [`a28e635`](https://github.com/assistant-ui/assistant-ui/commit/a28e635ab26423447ad9b67bd44b83934931353d) - In the external store thread runtime, evict a trailing user message when the host republishes it under a new id mid-run, so Stop does not write the stale client copy back beside the composer draft. ([@Gujiassh](https://github.com/Gujiassh))

- [#10879](https://github.com/assistant-ui/assistant-ui/pull/10879) [`b691d36`](https://github.com/assistant-ui/assistant-ui/commit/b691d368a01c7874ff869a3e5e6d58557f3e88b6) - In `ExternalThread`, keep an in-transit send on screen when `loadEarlier()` prepends earlier same-role history. ([@pratik340](https://github.com/pratik340))

- [#10847](https://github.com/assistant-ui/assistant-ui/pull/10847) [`db46e0b`](https://github.com/assistant-ui/assistant-ui/commit/db46e0b306e19e6af0567fdbcb2364368c0acc75) - `MessagePrimitive.GroupedParts` keeps a group mounted when a part without an identity, such as reasoning, lands ahead of the tool calls it already holds. The group keeps its earlier key while one of those tool calls stays in it, so state inside it, like an open tool group, survives. ([@samdickson22](https://github.com/samdickson22))

- [#11215](https://github.com/assistant-ui/assistant-ui/pull/11215) [`fd9a463`](https://github.com/assistant-ui/assistant-ui/commit/fd9a463981c9fcbeb08248cd4c3d81a70448ffb1) - Internal: `RemoteThreadListHookInstanceManager.__internal_hasThreadRuntime` is now `__internal_hasThreadInstance`, since it reports that a hook instance exists, not that its runtime does. No public API changes. ([@Yonom](https://github.com/Yonom))

- [#10962](https://github.com/assistant-ui/assistant-ui/pull/10962) [`d530387`](https://github.com/assistant-ui/assistant-ui/commit/d530387b3f6d9b33183ca8de8254188093617500) - fix: keep an in-transit send on screen when `loadEarlier()` prepends earlier history while only an assistant message is visible. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#10924](https://github.com/assistant-ui/assistant-ui/pull/10924) [`bff8ee4`](https://github.com/assistant-ui/assistant-ui/commit/bff8ee492648dae73cc34f04256c5a56624a2fa1) - Document in the JSDoc what `unstable_Interactables` registers and persists, how `unstable_interactableTool` entries are identified and compiled, and the `persistence` option of `Unstable_InteractablesConfig`. ([@Yonom](https://github.com/Yonom))

- [#11210](https://github.com/assistant-ui/assistant-ui/pull/11210) [`91222ea`](https://github.com/assistant-ui/assistant-ui/commit/91222ea6f5e7b2e6cd947cd930a9de34e145a6fb) - On a remote thread list whose adapter sets `unstable_Provider`, the thread list now tells its subscribers whenever a thread's runtime mounts, stops or fails to mount, as the default path already did. Before, detaching a thread stopped its runtime without telling them, so state they derive from a thread's runtime stayed stale until the next list change. ([@Yonom](https://github.com/Yonom))

- [#11143](https://github.com/assistant-ui/assistant-ui/pull/11143) [`68ec75e`](https://github.com/assistant-ui/assistant-ui/commit/68ec75ea3a02cfc5452abd038cb3e15796796ff9) - Prevent pending local-thread appends from running or rolling back after a reset or import replaces their message repository. ([@pratik340](https://github.com/pratik340))

- [#10810](https://github.com/assistant-ui/assistant-ui/pull/10810) [`51e1678`](https://github.com/assistant-ui/assistant-ui/commit/51e1678f7d534b0d4b4934c457b194e4eb89a4cd) - `addToolResult` on the local runtime now stores the result on the open tool call when a settled call earlier in the same assistant message has the same `toolCallId`, as providers that number calls per step produce. Before, it overwrote every call with that id, so the earlier call showed and sent the new result, and the history adapter persisted it. ([@micheal0034](https://github.com/micheal0034))

- [#11239](https://github.com/assistant-ui/assistant-ui/pull/11239) [`4b1a02d`](https://github.com/assistant-ui/assistant-ui/commit/4b1a02d351179bea3c421a17ba358ac55180ac26) - Release initial render state in `MessagePartClient`, `AttachmentRuntimeClient`, `ThreadListItemClient`, and `MessageClient` across subsequent renders so prior message and tool-output snapshots are not kept in memory while mounted. ([@talmar-island](https://github.com/talmar-island))

- [#11053](https://github.com/assistant-ui/assistant-ui/pull/11053) [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96) - chore: format sources with oxfmt 0.81 ([@okisdev](https://github.com/okisdev))

- [#11024](https://github.com/assistant-ui/assistant-ui/pull/11024) [`a8810b4`](https://github.com/assistant-ui/assistant-ui/commit/a8810b47d02a0ffb17c7fc2e6924c52fd3d373eb) - Preserve stored external messages in part-scoped original-message lookups. ([@rupic-app](https://github.com/apps/rupic-app))

- [#11164](https://github.com/assistant-ui/assistant-ui/pull/11164) [`6ab65f9`](https://github.com/assistant-ui/assistant-ui/commit/6ab65f95b0ec94cba37fb920fbf0165bf6f95017) - A local append waiting on initialization keeps sending under its new parent when that parent is deleted, instead of being dropped while it stays on screen. ([@okisdev](https://github.com/okisdev))

- [#11233](https://github.com/assistant-ui/assistant-ui/pull/11233) [`355ddda`](https://github.com/assistant-ui/assistant-ui/commit/355ddda88168c73bf230d600cfd9f05a7e00d289) - Reject top-level arrays in `parsePartialJsonObject` and align live `fromThreadMessageLike` conversion with stored-history part validation. ([@rupic-app](https://github.com/apps/rupic-app))

- [#11161](https://github.com/assistant-ui/assistant-ui/pull/11161) [`31c0330`](https://github.com/assistant-ui/assistant-ui/commit/31c03309558f9e7194d67edf1fecdb10a7427f97) - The React scoped providers no longer throw through to the nearest error ([@serevnt](https://github.com/serevnt))
  boundary when a list briefly shrinks under them.
  
  `MessageByIdProvider`, `MessageByIndexProvider`, `PartByIndexProvider` and the
  two attachment providers used to resolve their entry directly. A collection
  shrink — a streaming placeholder swapping for its persisted row, an attachment
  being removed, `parts` rebuilt mid-stream — leaves the scope pointing at an
  entry that no longer exists until the owning list re-renders, so the lookup
  threw from inside the store notification and surfaced as a blank subtree.
  
  A stale resolution now serves the last valid entry for that window instead. If
  the entry is genuinely gone afterwards, behaviour is unchanged: the next
  resolution throws, and the misuse is logged once.

- [#11109](https://github.com/assistant-ui/assistant-ui/pull/11109) [`bbf23b7`](https://github.com/assistant-ui/assistant-ui/commit/bbf23b7b76b90f461b3425bc8acc709f14f0b67e) - Archive and delete in the remote thread list client run through one shared mutation sequence. ([@okisdev](https://github.com/okisdev))

- [#11162](https://github.com/assistant-ui/assistant-ui/pull/11162) [`d74944a`](https://github.com/assistant-ui/assistant-ui/commit/d74944a521694360c1e7109959be33283cf1ccab) - Assistant Cloud run leases: re-reads of a thread run one at a time, so an older read can no longer replace a newer one. A lease stops heartbeating when its reply's final write fails (a retry still stores the reply and ends it), and it ends when its reply is deleted, also before the reply's first write. A store that lands after `reset()` no longer closes a newer run that reuses the message id, and `beginRun` warns when a message id cannot be an external id (1 to 255 characters) and so gets no lease. ([@Yonom](https://github.com/Yonom))

- [#11223](https://github.com/assistant-ui/assistant-ui/pull/11223) [`97e3493`](https://github.com/assistant-ui/assistant-ui/commit/97e3493105486ba27a2fcfb433ba29a11d7764de) - `ThreadListItemRuntime.detach()` logs a failure to the console, as the store's thread list actions do, instead of leaving an unhandled promise rejection. This covers detaching the new thread on a thread list adapter with `unstable_Provider`, which refuses it, and a failed switch away from the main thread on any thread list. ([@Yonom](https://github.com/Yonom))

- [#11095](https://github.com/assistant-ui/assistant-ui/pull/11095) [`ec87d84`](https://github.com/assistant-ui/assistant-ui/commit/ec87d84bdb290c25904f0d1ad086cdd14e95908a) - React, Vue and Svelte share an action bar copy session in core, so an overlapping copy that finishes after a newer copy has succeeded no longer extends feedback in any of the three bindings. Vue now also catches a clipboard writer that throws synchronously, as React and Svelte already did. ([@okisdev](https://github.com/okisdev))

- [#11087](https://github.com/assistant-ui/assistant-ui/pull/11087) [`34763e5`](https://github.com/assistant-ui/assistant-ui/commit/34763e5a1482c2837511e2b6444b812f6fec3106) - React and Vue reasoning scroll locks run on one shared DOM implementation in core. When React and Vue lock the same scroller, it stays locked until both release it. ([@okisdev](https://github.com/okisdev))

- [#11091](https://github.com/assistant-ui/assistant-ui/pull/11091) [`e53af3f`](https://github.com/assistant-ui/assistant-ui/commit/e53af3fe1bd57697556bd2344b2e57b46f9aa26a) - React Native and React Ink thread messages pick each message's renderer through core's shared selector. ([@okisdev](https://github.com/okisdev))

- [#11079](https://github.com/assistant-ui/assistant-ui/pull/11079) [`2439aa3`](https://github.com/assistant-ui/assistant-ui/commit/2439aa334daf5f194fa186d034a9c7726c6e54f0) - Attachment thumbnail labels and suggestion triggers in React, React Native, React Ink and Vue come from one shared implementation in core. ([@okisdev](https://github.com/okisdev))

- [#11085](https://github.com/assistant-ui/assistant-ui/pull/11085) [`54f6132`](https://github.com/assistant-ui/assistant-ui/commit/54f6132b91bc723a5b18f5ad61f0fcc8ed7acdff) - AI SDK history and Assistant Cloud history merge persisted tool interaction logs through one shared function in core. ([@okisdev](https://github.com/okisdev))

- [#11076](https://github.com/assistant-ui/assistant-ui/pull/11076) [`6943a46`](https://github.com/assistant-ui/assistant-ui/commit/6943a467474cfcbae1e3f8ba6efc438b5c1e79f4) - Cancel the utterance when a speech adapter's `subscribe` throws on store runtimes, as class runtimes already did, so playback never continues without a stop handle. ([@okisdev](https://github.com/okisdev))

- [#11113](https://github.com/assistant-ui/assistant-ui/pull/11113) [`0270612`](https://github.com/assistant-ui/assistant-ui/commit/0270612b0cf64dae32ba22d88c4c36c9cd436433) - Vue and Svelte resolve their parent client and rebind event listeners through shared core helpers. ([@okisdev](https://github.com/okisdev))

- [#10852](https://github.com/assistant-ui/assistant-ui/pull/10852) [`efff6a5`](https://github.com/assistant-ui/assistant-ui/commit/efff6a5152fedabd0c1cb7d641a78d8635146c20) - feat: suggestions take an optional `custom`, sent as `metadata.custom` on the message the suggestion sends ([@samdickson22](https://github.com/samdickson22))

- [#11190](https://github.com/assistant-ui/assistant-ui/pull/11190) [`3c051c3`](https://github.com/assistant-ui/assistant-ui/commit/3c051c3a1798ea8a8918234052dff9da93fdaf65) - A thread runtime from `threads.getById(id)` keeps the runtime it had once its thread is detached. Detaching stops the thread's runtime and keeps it in the list. With a remote thread list adapter that sets `unstable_Provider`, anything still subscribed to the handle then threw `Runtime for thread "…" not found while getting its runtime.` on the next change to the list, such as a run starting on another thread. Without `unstable_Provider`, the handle switched to an empty thread, and the Assistant Cloud run tracker read an empty branch and settled its run before its effect cleaned up. A handle now keeps its last runtime whenever its thread has none, as it already does when its thread leaves the list, and the run tracker reads through one handle for its whole life. A fresh `getById` for a listed thread that has no runtime resolves to an empty thread, now with `unstable_Provider` too, where it threw. `getById` for the main thread of a local or external store runtime resolves to that thread, where it threw. A thread list core's `getThreadRuntimeCore(id)` returns undefined for an unknown thread or one without a runtime, where it threw or returned an empty thread, and `getById` decides what a handle shows then. `getById` and `getItemById` for an unknown thread throw `Thread "…" not found.`, where they threw `Entry not available in the store`, or `Method not implemented` on a local runtime, whose core's `getItemById` now returns undefined for an unknown thread. ([@Yonom](https://github.com/Yonom))

- [#11189](https://github.com/assistant-ui/assistant-ui/pull/11189) [`d4845a6`](https://github.com/assistant-ui/assistant-ui/commit/d4845a676fa012c41810ba6b5ecde5f6de213562) - A thread runtime from `threads.getById(id)` no longer throws once its thread leaves the list. While anything was still subscribed to it, every later change to the list, such as a run starting or ending on another thread, threw `Thread "…" not found while getting its runtime.` from inside that change and crashed the page. The Assistant Cloud run tracker holds such a subscription for each thread until its effect cleans up. The runtime now keeps the thread it had, as `threads.getItemById(id)` already does. ([@Yonom](https://github.com/Yonom))

- [#11206](https://github.com/assistant-ui/assistant-ui/pull/11206) [`511b5e2`](https://github.com/assistant-ui/assistant-ui/commit/511b5e25bf59a98208aaa71f84c65d768efc825f) - Adds `isMounted` to the thread list item state (`s.threads.threadItems`, `s.threadListItem` and `ThreadListItemRuntime.getState()`): whether the thread list keeps the thread mounted, so its messages are in memory and it can run. The main thread is mounted once its runtime starts, and so is every thread a thread list keeps mounted in the background; a new `threads.getById(id)` handle for a listed thread that is not mounted resolves to the empty thread until you switch to it. DevTools reads `isMounted` to leave unmounted threads out of its thread snapshots; next to an `@assistant-ui/react` that predates the field, it reads every listed thread as before. ([@Yonom](https://github.com/Yonom))
  
  <!-- caret-break: intended -->

- [#11213](https://github.com/assistant-ui/assistant-ui/pull/11213) [`abf7d6a`](https://github.com/assistant-ui/assistant-ui/commit/abf7d6ae0a98c0cf2c23ac48f12837e7b3120971) - Adds `unmount()` as the name for `detach()` on thread list items: `ThreadListItemRuntime.unmount()`, `aui.threadListItem().unmount()` and `aui.threads.item(...).unmount()`. It stops the thread's runtime and keeps it listed. `detach()` still works and is deprecated. ([@Yonom](https://github.com/Yonom))
  
  On a thread list that mounts several threads (`useLocalRuntime`, `useRemoteThreadListRuntime`, `RemoteThreadList`, and `AISDKThreads` with `cloud`), unmounting the main thread first switches to a new thread, and the new thread stays mounted. A thread list that keeps only its main thread mounted (`useExternalStoreRuntime`, a single thread such as `AISDKChat`, and `AISDKThreads` without `cloud`) does nothing here, as `detach()` did. `ThreadListItemRuntime.unmount()` returns a promise, like `archive()` and `delete()`, and the store's `unmount()` and `detach()` report a failure like theirs instead of leaving it unhandled. A custom `ThreadListRuntimeCore` keeps implementing `detach(threadId)`, which `unmount()` calls.

- [#11116](https://github.com/assistant-ui/assistant-ui/pull/11116) [`f386a90`](https://github.com/assistant-ui/assistant-ui/commit/f386a901795bd4d29327b5cd53e0a33f717b331f) - Escape in a nested React thread stops speech only in the innermost thread. React and Vue share Escape handling and message hover tracking. React, Vue and Svelte share viewport footer measurement. ([@okisdev](https://github.com/okisdev))

- [#11060](https://github.com/assistant-ui/assistant-ui/pull/11060) [`a6b8b31`](https://github.com/assistant-ui/assistant-ui/commit/a6b8b31bdecb366466203f8e91ddb0453db23556) - `useShikiHighlighter` clears its highlighter when it disposes the Shiki instance, so a subtree that reappears from a hidden `<Activity>` never renders with a disposed highlighter. Hosted remote thread lists reload on an adapter change without setting state in the effect body; the reload itself is unchanged. ([@okisdev](https://github.com/okisdev))

- [#10823](https://github.com/assistant-ui/assistant-ui/pull/10823) [`e266c7d`](https://github.com/assistant-ui/assistant-ui/commit/e266c7d7297f654f1bc90980150bf571254e4638) - Adds `ThreadPrimitive.Resume`, which answers a thread whose last message is the user's once `s.thread.runState` reads `"interrupted"`: it runs from that message, so the answer is its first reply and no branch is left. `ActionBarPrimitive.Resume` and `useActionBarResume` are deprecated; they stay enabled only for an empty stale reply that an earlier client stored. The default `Thread` shows "Generating in another tab" or an interrupted bar with Resume at its end, and a stale reply with content shows Regenerate instead of Resume. ([@Yonom](https://github.com/Yonom))

- [#11172](https://github.com/assistant-ui/assistant-ui/pull/11172) [`7c611b5`](https://github.com/assistant-ui/assistant-ui/commit/7c611b5ad84140ab3d2d81887d2ed0a8e6c39607) - Adds `s.thread.runState`, where the reply to the thread's last message stands: `"in-progress"` while this tab runs it or another tab or session drives it, `"interrupted"` once a run another tab or session drove stopped before it stored anything, and undefined otherwise. `ThreadRuntime.getState()` carries the same `runState`. Assistant Cloud reports runs in other tabs and sessions, also before their reply is stored, and keeps that state per runtime, so two providers showing one thread do not share it. `s.thread.isRunning` is unchanged and still says whether this tab can stop the run. ([@Yonom](https://github.com/Yonom))
  
  `s.message.runState` is deprecated in favour of `s.thread.runState`, which reads `"interrupted"` where it reads `"stale"`. It keeps its values until it is removed in the next minor release.
  
  <!-- caret-break: intended -->

- [#11186](https://github.com/assistant-ui/assistant-ui/pull/11186) [`b1521b0`](https://github.com/assistant-ui/assistant-ui/commit/b1521b02f1699c9d678d618239487912335082c6) - A generated thread title no longer ends in half of an emoji when the 47-character cut lands inside a surrogate pair. ([@egg119](https://github.com/egg119))

- [#11160](https://github.com/assistant-ui/assistant-ui/pull/11160) [`62c65b3`](https://github.com/assistant-ui/assistant-ui/commit/62c65b30e7385654d07f2c15130330646c1cd1e9) - While a speech adapter is still creating an utterance, the latest speak or stop issued from inside it is held and applied once the adapter returns, so no utterance keeps playing without a stop handle. ([@sakaintp](https://github.com/sakaintp))

- [#11106](https://github.com/assistant-ui/assistant-ui/pull/11106) [`f24804a`](https://github.com/assistant-ui/assistant-ui/commit/f24804af49ed2bd91bf9f2204a8cb1bcc6f16a39) - The tool invocation tracker and the local runtime decide whether a tool result is final through one shared predicate. ([@okisdev](https://github.com/okisdev))

- [#10924](https://github.com/assistant-ui/assistant-ui/pull/10924) [`bff8ee4`](https://github.com/assistant-ui/assistant-ui/commit/bff8ee492648dae73cc34f04256c5a56624a2fa1) - Document what `Tools` registers and where, the toolkit helpers (`defineToolkit`, `externalTool`, `stubTool`, `providerTool`, `defineMcpToolkit`), and `useAuiToolOverrides`, and correct the `mcpApp` option description in the JSDoc. Move the `setRunConfig` example into an `@example` tag. ([@Yonom](https://github.com/Yonom))

- [#11100](https://github.com/assistant-ui/assistant-ui/pull/11100) [`43dccaa`](https://github.com/assistant-ui/assistant-ui/commit/43dccaab8b0dc41623afd090d96f43df8e7133b0) - Vue `MessagePrimitiveParts` groups consecutive tool calls and reasoning like React, through `components.ToolGroup`, `components.ReasoningGroup` and `components.ChainOfThought`, using the same grouping from core. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`a991d26`](https://github.com/assistant-ui/assistant-ui/commit/a991d26da9eb76d5e0aa3447dc91ea478fc46937), [`d100669`](https://github.com/assistant-ui/assistant-ui/commit/d1006697e3dcea18a4757fa08923f99558a426ce), [`b69b22e`](https://github.com/assistant-ui/assistant-ui/commit/b69b22e4558429fedae2f97acf41ae83213d506f), [`7996b78`](https://github.com/assistant-ui/assistant-ui/commit/7996b782b6e67aecd786416b9fcd0d82ad749751), [`e4bf52f`](https://github.com/assistant-ui/assistant-ui/commit/e4bf52f2fca93fd92ee4c1790908129f228d18d0), [`2795c89`](https://github.com/assistant-ui/assistant-ui/commit/2795c8952ea97a5fbb374e34f34ef8edaea4b313), [`cf1a5a5`](https://github.com/assistant-ui/assistant-ui/commit/cf1a5a5626baaa5d2468ccbe2f57ba2a94c49088), [`08bcc02`](https://github.com/assistant-ui/assistant-ui/commit/08bcc02665047c7ecd2a793e1296211cd563299a), [`a7dbb80`](https://github.com/assistant-ui/assistant-ui/commit/a7dbb800ca9b676325161196627cdb9317f16746), [`ad3398f`](https://github.com/assistant-ui/assistant-ui/commit/ad3398f172d3e4ac7ca683c6d5b78c112c0729af), [`4e44e77`](https://github.com/assistant-ui/assistant-ui/commit/4e44e77052573415c6887f6e208893aa0a5dea17), [`b2c76f7`](https://github.com/assistant-ui/assistant-ui/commit/b2c76f70eb60751adc528564da219ddfa05c20ba), [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96), [`355ddda`](https://github.com/assistant-ui/assistant-ui/commit/355ddda88168c73bf230d600cfd9f05a7e00d289), [`d74944a`](https://github.com/assistant-ui/assistant-ui/commit/d74944a521694360c1e7109959be33283cf1ccab), [`8dae77b`](https://github.com/assistant-ui/assistant-ui/commit/8dae77b53ae97acebf9110b6c492a9b131ab7faa), [`4dffb96`](https://github.com/assistant-ui/assistant-ui/commit/4dffb962dbd5c4f79cfb8f6c110d5d8da41a281c)]:
  - assistant-stream@0.3.60
  - assistant-cloud@0.3.0

## 0.3.38

### Patch Changes

- [#10742](https://github.com/assistant-ui/assistant-ui/pull/10742) [`74199f8`](https://github.com/assistant-ui/assistant-ui/commit/74199f892e29cc9377eb13b515de64a0ccadaf08) - Development warnings and tap checks now work in browser builds where the bundler replaces `process.env.NODE_ENV` without defining a `process` global. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10726](https://github.com/assistant-ui/assistant-ui/pull/10726) [`01d3fd7`](https://github.com/assistant-ui/assistant-ui/commit/01d3fd7519f6b4e16043285c7f03658fd7e4e685) - A runtime core created over a message repository that another core already wrote to now also drops that core's error message once the host stops sending it. ([@lhy-dcf](https://github.com/lhy-dcf))

- [#10716](https://github.com/assistant-ui/assistant-ui/pull/10716) [`974347f`](https://github.com/assistant-ui/assistant-ui/commit/974347f28c8e37e7dbde8ed526ce0363fe346cb6) - fix: drop a synthesized error message from the thread once the host's messages no longer carry it, so a reload or a new message after a failed request no longer leaves the error behind as a sibling branch ([@gentil93](https://github.com/gentil93))

- [#10714](https://github.com/assistant-ui/assistant-ui/pull/10714) [`ac873e5`](https://github.com/assistant-ui/assistant-ui/commit/ac873e5d3aded57180cbb8f2ec17fa109db6e4cd) - RuntimeExtras gains `useExtras`, which the React Compiler recognizes as a hook, and `use` is deprecated. ([@okisdev](https://github.com/okisdev))

- [#10578](https://github.com/assistant-ui/assistant-ui/pull/10578) [`9906ce6`](https://github.com/assistant-ui/assistant-ui/commit/9906ce658c309e57b138c5232f2fb1b09cdb55f8) - Honor `disabled: true` when a frontend tool is called. Until now `disabled` only kept the tool's schema from the model. A call that names a disabled tool now gets the error result `Tool "<name>" is disabled.` and `execute` and `streamCall` do not run, including for tools that only define `streamCall`. Frame tools behave the same way. Set `disabled: false` to run the tool again. ([@Yonom](https://github.com/Yonom))

- [#10769](https://github.com/assistant-ui/assistant-ui/pull/10769) [`3c1497d`](https://github.com/assistant-ui/assistant-ui/commit/3c1497d5ed2b4821a8f2007cc0aa8361e58b24d6) - Update hosted runtime callbacks and effects on Fast Refresh while preserving thread state and in-flight runs, and keep an external store reply placeholder's `createdAt` across snapshots. ([@okisdev](https://github.com/okisdev))

- [#10711](https://github.com/assistant-ui/assistant-ui/pull/10711) [`50efa27`](https://github.com/assistant-ui/assistant-ui/commit/50efa27e67989bd3104805047e8a444fe2a18e32) - fix: validate top-level user audio and data message parts during conversion ([@rupic-app](https://github.com/apps/rupic-app))

- [#10724](https://github.com/assistant-ui/assistant-ui/pull/10724) [`c66dab9`](https://github.com/assistant-ui/assistant-ui/commit/c66dab996f43619fb8ed6e4e6e673726f0e70da3) - fix: validate top-level assistant data message parts during conversion ([@rupic-app](https://github.com/apps/rupic-app))

- [#10419](https://github.com/assistant-ui/assistant-ui/pull/10419) [`aea6e31`](https://github.com/assistant-ui/assistant-ui/commit/aea6e313402681acd45cc23bdadcfe7d37cd2e03) - Ignore non-streaming adapter results that resolve after cancellation so late content and approval pauses are not added to the message or its history. ([@peterolkhov](https://github.com/peterolkhov))

- [#10515](https://github.com/assistant-ui/assistant-ui/pull/10515) [`ed4e645`](https://github.com/assistant-ui/assistant-ui/commit/ed4e64513d5e34a38488b5e77a390a7c5878b0b1) - Preserve reasoning parts marked with `unstable_redacted: true` from external stores and across Cloud history reloads so custom renderers can show a marker in the original message position. ([@Johnx-w](https://github.com/Johnx-w))
- Updated dependencies [[`9906ce6`](https://github.com/assistant-ui/assistant-ui/commit/9906ce658c309e57b138c5232f2fb1b09cdb55f8), [`709a0cc`](https://github.com/assistant-ui/assistant-ui/commit/709a0cc74b14b6196b9e9466ecac58b502ae70e5), [`297420f`](https://github.com/assistant-ui/assistant-ui/commit/297420f1dcaf28965762dd4ceb3e2ae6799d352d)]:
  - assistant-stream@0.3.59

## 0.3.37

### Patch Changes

- [#10593](https://github.com/assistant-ui/assistant-ui/pull/10593) [`528bfe9`](https://github.com/assistant-ui/assistant-ui/commit/528bfe964f1306f7070fd4efe034873b5f1cfe45) - `MessageRepository.import` now leaves the repository unchanged when it throws, for example when a message's parent or the head is missing. Thread `import` and `reset`, and loading history in the local runtime, check the data before clearing the current messages, so a history that cannot be placed no longer empties the thread. ([@Yonom](https://github.com/Yonom))

- [#10597](https://github.com/assistant-ui/assistant-ui/pull/10597) [`f1a812d`](https://github.com/assistant-ui/assistant-ui/commit/f1a812d2d1a6c824ea397d798a9b158f750b7804) - never run a frontend tool's `execute` for a tool call the backend owns. Tool-call parts gain `providerExecuted`: the tool invocation tracker, `ToolExecutionStream` and `unstable_runPendingTools` skip a call that carries it, even when the run ends before the backend's result arrives. UI message streams set it for provider-executed calls, the data stream format carries it from `addToolCallPart({ providerExecuted: true })` to the client, and `@assistant-ui/ai-sdk` sets it from the AI SDK part's `providerExecuted`. A dynamic tool call is marked only when its part carries `providerExecuted: true`, so otherwise it stays client-runnable as it is in the AI SDK. `@assistant-ui/react-langchain` holds a call while the graph is paused on an interrupt, and `@assistant-ui/eve` never hands a call to a frontend tool. ([@Yonom](https://github.com/Yonom))

- [#10641](https://github.com/assistant-ui/assistant-ui/pull/10641) [`8f30cfc`](https://github.com/assistant-ui/assistant-ui/commit/8f30cfc76b6e1483cc390a293eafc4d8fffb2bcd) - Keep Cloud message ID mappings available when a thread history moves from its live item to the listed item, so edits to loaded messages reach Cloud. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10601](https://github.com/assistant-ui/assistant-ui/pull/10601) [`11afc02`](https://github.com/assistant-ui/assistant-ui/commit/11afc0276e87cc0834342d6fdeeaaf0595fccdbe) - fix(cloud): loading a thread follows `has_more` from the message list, so a page that ends before its limit no longer ends the thread early ([@Yonom](https://github.com/Yonom))

- [#10666](https://github.com/assistant-ui/assistant-ui/pull/10666) [`d9a7f68`](https://github.com/assistant-ui/assistant-ui/commit/d9a7f68b5a38fcc3f68b5acf127f71dd5b8a6837) - keep how a dictation session ended. Composer state gains `lastDictationEnd` (`{ reason, error?: AssistantError }`), set when a session ends and cleared before the next adapter listen attempt, so a UI can explain a failed dictation after `dictation` returns to `undefined`. The ended `DictationAdapter.Status` gains `error?: unknown`, which the composer normalizes to `AssistantError`, and `WebSpeechDictationAdapter` fills it with the browser's `{ code, message }` (for example `not-allowed` for a blocked microphone). `DictationEnd` is exported. ([@vidiyala99](https://github.com/vidiyala99))

- [#10594](https://github.com/assistant-ui/assistant-ui/pull/10594) [`8c67589`](https://github.com/assistant-ui/assistant-ui/commit/8c67589ca1b3ffac888c19e9a2759ee7c052ce4b) - `fromThreadMessageLike` (used for `convertMessage` and `initialMessages`) now checks file, image and source parts with the same rules as the local storage and cloud history readers, so a malformed part is handled the same way on every runtime. A part is dropped when a field it needs to render has the wrong type: a file's `data` or `mimeType`, an image's `image`, a url source's `id` or `url`, a document source's `id`, `title` or `mediaType`. An optional field that is `null` or of the wrong type is removed and the part is kept: a file's `filename`, a file's `sourceType` when it is not `"url"` or `"id"`, an image's `filename`, a url source's `title`, a document source's `filename`. This applies in `fromThreadMessageLike` and when local storage history and stored attachments are read, so history saved with such a field still loads in full. Text parts whose `text` is not a string are dropped, and a system message whose text is not a string gets an empty text. A reasoning part whose `text` is not a string gets an empty `text`, and a `unstable_summary` that is not a string is removed. ([@Yonom](https://github.com/Yonom))

- [#10625](https://github.com/assistant-ui/assistant-ui/pull/10625) [`48b920e`](https://github.com/assistant-ui/assistant-ui/commit/48b920eebdfbbe169bd408782fd7f364e84e9621) - An archived thread stays archived, and a renamed thread keeps the newer title, when initializing a draft merges its queued mutations with those of a listed copy. The list applies them in the same order as the server. ([@rome-xi](https://github.com/rome-xi))

- [#10532](https://github.com/assistant-ui/assistant-ui/pull/10532) [`b43be24`](https://github.com/assistant-ui/assistant-ui/commit/b43be2420a395ec193a01a8e85bf818c76a7cc90) - Add an optional `storeKey` on `RemoteThreadListAdapter` so a recreated adapter for the same store keeps in-flight thread-list mutations and their optimistic updates on the `RemoteThreadList` client. `useRemoteThreadListRuntime` with an adapter that has `unstable_Provider` runs on the deprecated class core, which ignores `storeKey`. ([@gentil93](https://github.com/gentil93))

- [#10649](https://github.com/assistant-ui/assistant-ui/pull/10649) [`8b606de`](https://github.com/assistant-ui/assistant-ui/commit/8b606de5b53572fb3da8be799f7324031b885524) - share composition, attachment key, and message id helpers across bindings without changing their behavior. ([@okisdev](https://github.com/okisdev))

- [#10623](https://github.com/assistant-ui/assistant-ui/pull/10623) [`334bf5c`](https://github.com/assistant-ui/assistant-ui/commit/334bf5cfc2e86756bf1d6cb2001d11926c73dba4) - Filter malformed attachment parts when converting thread messages. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10710](https://github.com/assistant-ui/assistant-ui/pull/10710) [`0f49172`](https://github.com/assistant-ui/assistant-ui/commit/0f49172e1d7d7152e0665ddedb10f3b7f73e2425) - fix: reject a pending `human()` request when the tool call's arguments change after they completed, so an answer never applies to arguments the user was not shown ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`f1a812d`](https://github.com/assistant-ui/assistant-ui/commit/f1a812d2d1a6c824ea397d798a9b158f750b7804), [`11afc02`](https://github.com/assistant-ui/assistant-ui/commit/11afc0276e87cc0834342d6fdeeaaf0595fccdbe), [`7250300`](https://github.com/assistant-ui/assistant-ui/commit/7250300f918ab54bf53d92ef07de3e56ae81ac2e)]:
  - assistant-stream@0.3.58
  - assistant-cloud@0.2.13

## 0.3.36

### Patch Changes

- [#10544](https://github.com/assistant-ui/assistant-ui/pull/10544) [`7854908`](https://github.com/assistant-ui/assistant-ui/commit/7854908de003619397e9e30c578eb926246d2068) - Declare `MessagePrimitiveGroupedParts` and `MarkdownTextPrimitive` as functions so their doc comments reach the emitted declarations. ([@Kinfe123](https://github.com/Kinfe123))

- [#10513](https://github.com/assistant-ui/assistant-ui/pull/10513) [`a62f296`](https://github.com/assistant-ui/assistant-ui/commit/a62f2969ce2d24efd405548e80c486f8409f407d) - Release replaced external-store messages while their runtime remains mounted by narrowing the capture scopes of stable lifecycle callbacks, subscriptions, and client methods. ([@LeoLB-Wang](https://github.com/LeoLB-Wang))
- Updated dependencies [[`11f1d88`](https://github.com/assistant-ui/assistant-ui/commit/11f1d88dad34eefcd60d20a28238e9e3bb0f9814)]:
  - assistant-cloud@0.2.12

## 0.3.35

### Patch Changes

- [#10451](https://github.com/assistant-ui/assistant-ui/pull/10451) [`66a8f32`](https://github.com/assistant-ui/assistant-ui/commit/66a8f3225886bfaa9c88aff22aebd0412d2614a5) - an Assistant Cloud reply whose run went stale after it wrote content is now a regular error with Regenerate (`message.runState` is undefined for it), and only a reply that wrote nothing reads as `runState: "stale"`. For that reply, `ActionBarPrimitive.Resume` deletes it and its stored row and runs again from the user message, with no branch; a runtime that cannot delete messages starts a new branch as before. `useAgUiRuntime` now supports deleting a message, which also removes its stored history entry. Regenerate is disabled while another tab still drives the run. ([@Yonom](https://github.com/Yonom))

## 0.3.34

### Patch Changes

- [#10300](https://github.com/assistant-ui/assistant-ui/pull/10300) [`45e7b34`](https://github.com/assistant-ui/assistant-ui/commit/45e7b34f0fd632f9bd5e857fe40bcad2a50c1a17) - leave the tool calls a paused LangGraph interrupt holds to the graph, and run them once the graph resumes and hands them back. in core, `unstable_isClientToolCall` may return `undefined` for a call an adapter can't classify, and a `false` answer on a settled snapshot now holds the call (no skip, no warning) and asks again on every later settled snapshot instead of skipping it for good. a `false` on a running snapshot still marks the call provider-owned. fixes [#10295](https://github.com/assistant-ui/assistant-ui/issues/10295). ([@lhy-dcf](https://github.com/lhy-dcf))

- [#10390](https://github.com/assistant-ui/assistant-ui/pull/10390) [`9755dbd`](https://github.com/assistant-ui/assistant-ui/commit/9755dbdd77b81aa5d7deca0b0cca6264b85f5de4) - Ignore title renames queued for a deleted thread after the same ID is listed again. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10424](https://github.com/assistant-ui/assistant-ui/pull/10424) [`3f91b8a`](https://github.com/assistant-ui/assistant-ui/commit/3f91b8ae271c810f65d0f60d9b6d4b655c00a423) - store a running assistant message in Assistant Cloud as soon as its run starts, so its run lease is heartbeated while the tab streams it, also in the background; a reply whose run went `staleAfter` (default 30 seconds, an option on `useCloudThreadListAdapter`) without a heartbeat now loads as an interrupted error instead of disappearing, and the new `ActionBarPrimitive.Resume` starts a new branch beside it, the same way Regenerate does, with its own lease. A reply another tab is still writing shows as in progress and follows the run live until it finishes or goes quiet; the new `ActionBarPrimitive.RefreshRun` re-reads it on demand, and a late run that beats again shows as in progress again. The AI SDK runtime (`withFormat` history) holds run leases too when each thread message maps to one AI SDK message, and shows the same states on load; `MessageFormatItem` gains `unstable_status` and `GenericThreadHistoryAdapter` gains `unstable_onReload` for this. Messages carry `runState` (`"stale"` or `"in-progress"`), `ErrorPrimitive.Root` exposes it as `data-run-state` (with `role="status"` while in progress), and `ActionBarPrimitive.Root` with `hideWhenRunning` also hides while another tab writes the reply. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`8e3da5f`](https://github.com/assistant-ui/assistant-ui/commit/8e3da5fbafd9cc61b52f47cd367c7908958bbfb2), [`f70872a`](https://github.com/assistant-ui/assistant-ui/commit/f70872a43574d311322c0b5071b4581e0a71bdff), [`f9e57a5`](https://github.com/assistant-ui/assistant-ui/commit/f9e57a56cd6d4dc1a6eed6788565016d7cffffaa), [`27d4bb8`](https://github.com/assistant-ui/assistant-ui/commit/27d4bb82926072f80b72169548fdebf47f96e357), [`f0c5845`](https://github.com/assistant-ui/assistant-ui/commit/f0c584556f637203386830e8648e5a5231ca8340)]:
  - assistant-stream@0.3.57
  - assistant-cloud@0.2.11

## 0.3.33

### Patch Changes

- [#10298](https://github.com/assistant-ui/assistant-ui/pull/10298) [`7175a10`](https://github.com/assistant-ui/assistant-ui/commit/7175a10aca4ecd8ce97939747bdfcfe7171ba8df) - Preserve media returned by ADK tools as model content on the tool call, including after a session reload. ([@clean99](https://github.com/clean99))

- [#10165](https://github.com/assistant-ui/assistant-ui/pull/10165) [`becf077`](https://github.com/assistant-ui/assistant-ui/commit/becf0772bbb53f9a1f03b23b7eee15401c6380a9) - Wait for the initialized thread state to commit before resolving `initialize()`. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10219](https://github.com/assistant-ui/assistant-ui/pull/10219) [`154299c`](https://github.com/assistant-ui/assistant-ui/commit/154299cac40d59ffa2a35f4121e2a584d6f79f5e) - A committed thread runtime takes back the tool tracker that a discarded render claimed, so Stop aborts pending frontend tools after switching back to a thread. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10192](https://github.com/assistant-ui/assistant-ui/pull/10192) [`f8da439`](https://github.com/assistant-ui/assistant-ui/commit/f8da439defda5e2c10453718f4455a9a2d787af2) - Initialize a thread on the replacement adapter when the thread list adapter changes while its first message is being sent, instead of failing the reply with "Thread list adapter changed while an operation was pending." ([@okisdev](https://github.com/okisdev))

- [#10167](https://github.com/assistant-ui/assistant-ui/pull/10167) [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c) - an approved AI SDK tool call now shows the result the server streams after the approval. `UIMessageStreamDecoder` passes on a `tool-output-available` or `tool-output-error` for a call an earlier response opened, and a `LocalRuntime` resume that yields a tool call the message holds without a result fills in that call instead of appending a second one. ([@bnb](https://github.com/bnb))
  
  when a continuation replaces a preliminary result, its model-facing content is replaced too, so later turns use the final result instead of stale progress text.

- [#10199](https://github.com/assistant-ui/assistant-ui/pull/10199) [`e12509b`](https://github.com/assistant-ui/assistant-ui/commit/e12509bde082f37562a5e575384b085a266a85e9) - Keep remote thread archive and delete updates in mutation order. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10279](https://github.com/assistant-ui/assistant-ui/pull/10279) [`c6388b6`](https://github.com/assistant-ui/assistant-ui/commit/c6388b6cd3ee13d18fbc9f46fcc32ed1c3014497) - send bare base64 images as inline data while preserving URLs and relative image references that are not base64 once whitespace is removed, such as a path with a file extension. a reference made only of base64 characters and whitespace, such as `/uploads/cat`, is sent as inline data. share base64 classification across adapters, including line-wrapped payloads and formats without a known image signature. additionally, LangChain and LangGraph normalize base64 data URLs through the image MIME resolver, correcting omitted or generic media types and decoding percent-escaped base64 bytes. ([@tkr109](https://github.com/tkr109))

- [#10309](https://github.com/assistant-ui/assistant-ui/pull/10309) [`c70a5d9`](https://github.com/assistant-ui/assistant-ui/commit/c70a5d9290a4b75fadb4d8c815586dbdcf94892b) - Accept a line-wrapped base64 payload in `parseDataUrl` instead of dropping the image part. ([@lhy-dcf](https://github.com/lhy-dcf))

- [#10207](https://github.com/assistant-ui/assistant-ui/pull/10207) [`73704c0`](https://github.com/assistant-ui/assistant-ui/commit/73704c0cceb31fb744a872660824eab11416b481) - Retry unanswered frame load requests when the same document republishes its tools, so a re-registered cross-origin provider can recover without another iframe load. Ignore late load responses after a replacement document takes over. ([@akim136](https://github.com/akim136))

- [#10201](https://github.com/assistant-ui/assistant-ui/pull/10201) [`26cde12`](https://github.com/assistant-ui/assistant-ui/commit/26cde127d6993bac8f10967b2c70f320e02213fe) - Restore a successful rename when a newer explicit title generation fails. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10175](https://github.com/assistant-ui/assistant-ui/pull/10175) [`78e2ea8`](https://github.com/assistant-ui/assistant-ui/commit/78e2ea8b02f643d1345b1444728b9484e6a333fa) - Publish imported external-store messages before notifying thread subscribers. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10156](https://github.com/assistant-ui/assistant-ui/pull/10156) [`2dc77cf`](https://github.com/assistant-ui/assistant-ui/commit/2dc77cf77810d7d512783323989b2f2c345e032b) - Send file parts with `sourceType: "id"` as AG-UI file sources instead of inline bytes, preserving provider handles through snapshot round trips. A file source in a `MESSAGES_SNAPSHOT` user message now also imports as an attachment, so the handle stays visible in the thread. ([@clean99](https://github.com/clean99))

- [#10311](https://github.com/assistant-ui/assistant-ui/pull/10311) [`620389a`](https://github.com/assistant-ui/assistant-ui/commit/620389ad592ce9897b38b801e0e098527af6fcaf) - Reject a remote thread mutation that was cancelled or already run, so it cannot overlap the next queued mutation. ([@lhy-dcf](https://github.com/lhy-dcf))
- Updated dependencies [[`932c1c2`](https://github.com/assistant-ui/assistant-ui/commit/932c1c23995181185b4053bb6fd90b020184df12), [`7129a47`](https://github.com/assistant-ui/assistant-ui/commit/7129a47e00a0177d6dec9a62f16e1a33c2d99c9d), [`8a8d32e`](https://github.com/assistant-ui/assistant-ui/commit/8a8d32e544dfed8988fb845b13f71ea099792ae1), [`0188f05`](https://github.com/assistant-ui/assistant-ui/commit/0188f0597a0ff7e0d65a63472efc98197dd46736), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`4e5de95`](https://github.com/assistant-ui/assistant-ui/commit/4e5de95d58b17b50ee55dba239c4628e148c2c4c), [`805176a`](https://github.com/assistant-ui/assistant-ui/commit/805176a223f9494fb607522fc9e344f63d78db35), [`d13fa6c`](https://github.com/assistant-ui/assistant-ui/commit/d13fa6cba63829f5290a01d0e12169f66fafdf9e), [`aa85f00`](https://github.com/assistant-ui/assistant-ui/commit/aa85f00fae9b1db460bf2329ad188bfe152a58ed), [`d389c28`](https://github.com/assistant-ui/assistant-ui/commit/d389c28fc6fab8d5e4d940e925d3973b5811282c), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`fc2572a`](https://github.com/assistant-ui/assistant-ui/commit/fc2572a90898259c3e3726e3fab1a3d61baeabc4), [`4cbd354`](https://github.com/assistant-ui/assistant-ui/commit/4cbd354ad8e8eb9166af18c9d7e1cad9ee3c1b3f)]:
  - assistant-stream@0.3.56
  - assistant-cloud@0.2.10

## 0.3.32

### Patch Changes

- [#10101](https://github.com/assistant-ui/assistant-ui/pull/10101) [`e0b8d19`](https://github.com/assistant-ui/assistant-ui/commit/e0b8d1905ead37a913a2161e98cdf6e9a8a91d24) - fix: reopen rejected edits for retry without replacing newer drafts ([@Kinfe123](https://github.com/Kinfe123))

- [#10104](https://github.com/assistant-ui/assistant-ui/pull/10104) [`a94e703`](https://github.com/assistant-ui/assistant-ui/commit/a94e703111de0bed074f8bb71b7ba41f753fc6b4) - fix: cancel dictation when a message edit is cancelled so its microphone stops and late speech cannot update the discarded composer ([@Kinfe123](https://github.com/Kinfe123))

- [#10023](https://github.com/assistant-ui/assistant-ui/pull/10023) [`24b84e5`](https://github.com/assistant-ui/assistant-ui/commit/24b84e51911a539b20c9f7000f64c09e6c9f253e) - delete stored cloud messages, and remove a prompt a stop moved back into the composer from any history adapter that implements `delete` ([@okisdev](https://github.com/okisdev))

- [#10105](https://github.com/assistant-ui/assistant-ui/pull/10105) [`3a969f2`](https://github.com/assistant-ui/assistant-ui/commit/3a969f2c7e75b3ff73213fe54d1b09b8079fe939) - fix: keep steering actions queued while a cancellable message queue is held ([@Kinfe123](https://github.com/Kinfe123))

- [#10111](https://github.com/assistant-ui/assistant-ui/pull/10111) [`212f4ea`](https://github.com/assistant-ui/assistant-ui/commit/212f4ea5757d5870ffb3edc6598643b9ff915d56) - Preserve uploaded image filenames in SimpleImageAttachmentAdapter content so AG-UI snapshots retain attachment names. ([@clean99](https://github.com/clean99))

- [#10095](https://github.com/assistant-ui/assistant-ui/pull/10095) [`46b927d`](https://github.com/assistant-ui/assistant-ui/commit/46b927d795f45361e0c29f93a29a530e20825881) - fix: let replacement history adapters copy messages while a previous adapter's write is pending, and keep late completions from releasing the current adapter's write lock. ([@Kinfe123](https://github.com/Kinfe123))

- [#10052](https://github.com/assistant-ui/assistant-ui/pull/10052) [`86eb7d4`](https://github.com/assistant-ui/assistant-ui/commit/86eb7d42c396d948e0b591eb37fee94f2a6791f5) - link cloud run reports to the user message that started the turn ([@okisdev](https://github.com/okisdev))

- [#10116](https://github.com/assistant-ui/assistant-ui/pull/10116) [`4079e2a`](https://github.com/assistant-ui/assistant-ui/commit/4079e2a12677fa4dd241bc2a23963b5a817b824e) - fix: select an existing message as head without pruning the retained thread ([@diefergil](https://github.com/diefergil))

- [#10126](https://github.com/assistant-ui/assistant-ui/pull/10126) [`2a09296`](https://github.com/assistant-ui/assistant-ui/commit/2a092963635f01a92127616face31e036e268537) - fix: on the client thread list path, `reloadMainThread()` waits until the main item reports the remote ID the thread list announced for it, and a thread list item runtime's `updateCustom()` resolves once the item reports the new custom metadata, so a remount right after `initialize()` (from any entry point) or `updateCustom()` comes up on them. `initialize()` still resolves as soon as the adapter answers. ([@Mohamed3nan](https://github.com/Mohamed3nan))
- Updated dependencies [[`9ae7c5c`](https://github.com/assistant-ui/assistant-ui/commit/9ae7c5c6e78e1ad63eeedb6621945eee0f2651c9), [`24b84e5`](https://github.com/assistant-ui/assistant-ui/commit/24b84e51911a539b20c9f7000f64c09e6c9f253e), [`86040b7`](https://github.com/assistant-ui/assistant-ui/commit/86040b77b3a6c0929ac9ac6505d3012e8a9435e1), [`b8baa3d`](https://github.com/assistant-ui/assistant-ui/commit/b8baa3d7cefca13fbe30f57562c45ee541ac8852), [`86eb7d4`](https://github.com/assistant-ui/assistant-ui/commit/86eb7d42c396d948e0b591eb37fee94f2a6791f5)]:
  - assistant-cloud@0.2.9
  - assistant-stream@0.3.55

## 0.3.31

### Patch Changes

- [#9998](https://github.com/assistant-ui/assistant-ui/pull/9998) [`be34094`](https://github.com/assistant-ui/assistant-ui/commit/be3409456350451ce46ce3988e47fc50f5a7811c) - fix: preserve earlier answers' streaming timing when a later run ends without new output. ([@Kinfe123](https://github.com/Kinfe123))

- [#10018](https://github.com/assistant-ui/assistant-ui/pull/10018) [`e553142`](https://github.com/assistant-ui/assistant-ui/commit/e55314209965381f6f9621418340425ff55a643f) - report failed and stopped turns with an outcome: an HTTP failure becomes `rate_limited`, `validation_failed`, or `server_error` with its status as `error_code`, a run stopped before its first token reports `aborted`, and a run that ends without output reports `incomplete` ([@okisdev](https://github.com/okisdev))

- [#10022](https://github.com/assistant-ui/assistant-ui/pull/10022) [`770a07f`](https://github.com/assistant-ui/assistant-ui/commit/770a07f355641e8dbf7f75a9d3427b457258d188) - report a completed turn whose thread history failed to store as a `persistence_error` run ([@okisdev](https://github.com/okisdev))

- [#9990](https://github.com/assistant-ui/assistant-ui/pull/9990) [`dd1acfc`](https://github.com/assistant-ui/assistant-ui/commit/dd1acfc394dcf97befc52530d105e8344344564a) - feat: report every composer text write as a `textChange` event (`composer.textChange` in the store) with the text it left and its origin, so a user clearing the draft can be told apart from a send, a returned send, a reset, or input history recall; `setText` accepts `{ origin }` ([@okisdev](https://github.com/okisdev))

- [#10012](https://github.com/assistant-ui/assistant-ui/pull/10012) [`986fb1f`](https://github.com/assistant-ui/assistant-ui/commit/986fb1fff9c694e904b19d5d1dae6e77358c1fbe) - perf(core): a streaming token through `useExternalMessageConverter`, or through `convertExternalMessages` with a conversion cache, no longer rejoins every finished message in the thread ([@samdickson22](https://github.com/samdickson22))

- [#9907](https://github.com/assistant-ui/assistant-ui/pull/9907) [`5c27b22`](https://github.com/assistant-ui/assistant-ui/commit/5c27b2220dff039b2a74152ab62ab588265c6424) - refactor(core): remove the unused `src/adapters/index.ts` barrel; the package exports are unchanged ([@okisdev](https://github.com/okisdev))

- [#9915](https://github.com/assistant-ui/assistant-ui/pull/9915) [`1ebb427`](https://github.com/assistant-ui/assistant-ui/commit/1ebb427a7dfe8cb83cc53eb7363ea675b771546a) - refactor(core): split cloud engagement events and the local storage thread codec into their own modules; the package exports are unchanged ([@okisdev](https://github.com/okisdev))

- [#9914](https://github.com/assistant-ui/assistant-ui/pull/9914) [`50ef493`](https://github.com/assistant-ui/assistant-ui/commit/50ef493dec29cad91853eba68d29250a04abb018) - refactor(core): move the external composer resource into its own module; the package exports are unchanged ([@okisdev](https://github.com/okisdev))

- [#9911](https://github.com/assistant-ui/assistant-ui/pull/9911) [`4b231eb`](https://github.com/assistant-ui/assistant-ui/commit/4b231ebbaade388f049bbd174d792f992e32894b) - fix(core): mark `useLocalRuntime`, `useRemoteThreadListRuntime`, `useCloudThreadListAdapter` and `CloudFileAttachmentAdapter` as client modules, like `useExternalStoreRuntime` and `useCloudThreadListRuntime` ([@okisdev](https://github.com/okisdev))

- [#9925](https://github.com/assistant-ui/assistant-ui/pull/9925) [`957d4f6`](https://github.com/assistant-ui/assistant-ui/commit/957d4f62e9058c8f514aef264ca53153c1a68d4d) - refactor(core): share six runtime algorithms between the legacy runtime and the store client; behavior and exports are unchanged ([@okisdev](https://github.com/okisdev))

- [#10004](https://github.com/assistant-ui/assistant-ui/pull/10004) [`5d4eb88`](https://github.com/assistant-ui/assistant-ui/commit/5d4eb88b840017476e76ad36d6d556cb17d1785f) - deprecate `RemoteThreadListAdapter.unstable_Provider` for removal in a future minor release; `useRemoteThreadListRuntime` now warns in development when an adapter with it keeps the runtime on the class core. return the same adapters from `unstable_useAdapters` instead. ([@okisdev](https://github.com/okisdev))

- [#10005](https://github.com/assistant-ui/assistant-ui/pull/10005) [`94d25fa`](https://github.com/assistant-ui/assistant-ui/commit/94d25fa1362cb685c688dbc1553f47dfd20b07bc) - fix: forward composer store events from ExternalThread ([@okisdev](https://github.com/okisdev))

- [#9967](https://github.com/assistant-ui/assistant-ui/pull/9967) [`a107296`](https://github.com/assistant-ui/assistant-ui/commit/a107296e7fdfe4dd353e77eee86412ef291fbb48) - fix: read interactable update results that LangGraph and LangChain return as JSON text, so id-less updates stay attributed to the instance they resolved to ([@okisdev](https://github.com/okisdev))

- [#9938](https://github.com/assistant-ui/assistant-ui/pull/9938) [`847f621`](https://github.com/assistant-ui/assistant-ui/commit/847f6213f9a07f7ecc1c19924a049b6a05ff784b) - feat(core): `unstable_interactableTool` takes an optional `name` for its interactable, so the creating tool can be named apart from it (`create_notepad` beside `update_notepad`) ([@Mohamed3nan](https://github.com/Mohamed3nan))

- [#9982](https://github.com/assistant-ui/assistant-ui/pull/9982) [`a3654c6`](https://github.com/assistant-ui/assistant-ui/commit/a3654c639b51ab4384422f28ecb72c387eb2ff19) - document that `createLocalStorageAdapter` and `createFileStorageAdapter` support one writer per storage at a time ([@okisdev](https://github.com/okisdev))

- [#10002](https://github.com/assistant-ui/assistant-ui/pull/10002) [`b6c3132`](https://github.com/assistant-ui/assistant-ui/commit/b6c313280a215a5e770c23ff0bf219969ddee2e7) - docs: clarify voice adapter text acceptance ordering and interrupted reply delivery ([@Kinfe123](https://github.com/Kinfe123))

- [#10001](https://github.com/assistant-ui/assistant-ui/pull/10001) [`a2252d0`](https://github.com/assistant-ui/assistant-ui/commit/a2252d06ddc1eaa20a9bcf961edf821aeeccc65c) - fix: keep replacement ExternalThread speech stoppable when an old utterance callback arrives after cleanup ([@Kinfe123](https://github.com/Kinfe123))

- [#10011](https://github.com/assistant-ui/assistant-ui/pull/10011) [`e47249d`](https://github.com/assistant-ui/assistant-ui/commit/e47249d40720e61b87eed59ae72b6bda7d1dba63) - fix(core): supersede a speak started from inside the replaced utterance's cancel ([@okisdev](https://github.com/okisdev))

- [#9969](https://github.com/assistant-ui/assistant-ui/pull/9969) [`9835bd9`](https://github.com/assistant-ui/assistant-ui/commit/9835bd983ea917ef37c0b21496ee0ce7abd81da3) - skip unchanged remote thread resources when the thread list host re-renders ([@okisdev](https://github.com/okisdev))

- [#9927](https://github.com/assistant-ui/assistant-ui/pull/9927) [`1b62b6b`](https://github.com/assistant-ui/assistant-ui/commit/1b62b6b894e9ff73032848598f0acb99f8748c37) - share the history write chain between the ag-ui and a2a runtimes ([@okisdev](https://github.com/okisdev))

- [#10007](https://github.com/assistant-ui/assistant-ui/pull/10007) [`1de233d`](https://github.com/assistant-ui/assistant-ui/commit/1de233d61b09f25f7f14df8a9211edb347559902) - fix(core): clear ExternalThread speech state when an adapter's cancel throws ([@okisdev](https://github.com/okisdev))

- [#9974](https://github.com/assistant-ui/assistant-ui/pull/9974) [`90c6405`](https://github.com/assistant-ui/assistant-ui/commit/90c640525422396297bb8312bc459898ab282ebb) - Keep generated external message timestamps stable across conversion cache invalidations. ([@rajnish-verma-22172](https://github.com/rajnish-verma-22172))

- [#9975](https://github.com/assistant-ui/assistant-ui/pull/9975) [`38d43ff`](https://github.com/assistant-ui/assistant-ui/commit/38d43fff71a444ba935cc46577c72550a35573d2) - keep convertMessage timestamps stable in the external store runtime ([@okisdev](https://github.com/okisdev))

- [#9867](https://github.com/assistant-ui/assistant-ui/pull/9867) [`0ba19fd`](https://github.com/assistant-ui/assistant-ui/commit/0ba19fdcb989979bf892676ab0a56a087ac24036) - Expose thread-list unarchive support and disable unarchive controls when the adapter cannot restore archived threads. ([@dhanushkumarsivaji](https://github.com/dhanushkumarsivaji))
- Updated dependencies [[`e553142`](https://github.com/assistant-ui/assistant-ui/commit/e55314209965381f6f9621418340425ff55a643f), [`770a07f`](https://github.com/assistant-ui/assistant-ui/commit/770a07f355641e8dbf7f75a9d3427b457258d188), [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531)]:
  - assistant-cloud@0.2.8
  - assistant-stream@0.3.54

## 0.3.30

### Patch Changes

- [#9811](https://github.com/assistant-ui/assistant-ui/pull/9811) [`69bf91a`](https://github.com/assistant-ui/assistant-ui/commit/69bf91a6d5eb3c652ed6f2188dc6fb6934178e9b) - fix: preserve AI SDK history messages listed before their parents by sharing core's parent-first ordering helper. Keep the selected head and sibling branches while continuing to skip malformed messages and orphaned descendants. ([@Kinfe123](https://github.com/Kinfe123))

- [#9108](https://github.com/assistant-ui/assistant-ui/pull/9108) [`ed0d969`](https://github.com/assistant-ui/assistant-ui/commit/ed0d969c1d73347da217272e5ec42d10092a3473) - Track selectors that read through a forwarding client when its target changes. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9862](https://github.com/assistant-ui/assistant-ui/pull/9862) [`1a3359e`](https://github.com/assistant-ui/assistant-ui/commit/1a3359e400c204d8ab12baa680799ec77bbd4128) - Add a Resume control for interrupted runs. `useComposerResume` from `@assistant-ui/core/react` and `ComposerPrimitive.Resume` resume a run whose adapter reports `canResume`; the control is disabled while the draft is not empty or the thread is busy. ([@okisdev](https://github.com/okisdev))

- [#9861](https://github.com/assistant-ui/assistant-ui/pull/9861) [`2dc72a8`](https://github.com/assistant-ui/assistant-ui/commit/2dc72a8699ffe1181ecd7f6636bbb5f770de4916) - Add an opt-in `canResume` flag for interrupted runs. An adapter that keeps an exact checkpoint sets `canResume`, and `resumeRun` resumes it; concurrent resumes share one attempt. `canResume` is optional on thread state, so existing custom thread clients remain compatible. The AI SDK runtime offers it only while resumable storage holds a pending stream, and the server must replay the interrupted message with its original ID. ([@okisdev](https://github.com/okisdev))

- [#9815](https://github.com/assistant-ui/assistant-ui/pull/9815) [`32869e0`](https://github.com/assistant-ui/assistant-ui/commit/32869e0bbc6815908a57833f2abc107df89a9b0a) - fix: preserve mention labels and IDs containing directive delimiters without changing existing bracket-form directives. ([@Kinfe123](https://github.com/Kinfe123))

- [#9851](https://github.com/assistant-ui/assistant-ui/pull/9851) [`118dedb`](https://github.com/assistant-ui/assistant-ui/commit/118dedb0c830c09c43d683a61b0a6295937f88ca) - fix: isolate adapter hooks so swapping thread list adapters preserves the hosted runtime's hook order ([@okisdev](https://github.com/okisdev))

- [#9538](https://github.com/assistant-ui/assistant-ui/pull/9538) [`79e10db`](https://github.com/assistant-ui/assistant-ui/commit/79e10dbf107d2364a968b03d99c1a8c165b6e8fd) - fix: restore unsent drafts using the latest attachment cleanup state. ([@okisdev](https://github.com/okisdev))

- [#9776](https://github.com/assistant-ui/assistant-ui/pull/9776) [`32a1b79`](https://github.com/assistant-ui/assistant-ui/commit/32a1b79108ae40a87947905529fbf1f14726e395) - `useAuiState` and `aui.composer.getState()` now see composer text as soon as `setText` returns, so an input that keeps its own state, such as react-mentions, no longer moves the caret to the end. ([@okisdev](https://github.com/okisdev))

- [#9804](https://github.com/assistant-ui/assistant-ui/pull/9804) [`d7fb0ee`](https://github.com/assistant-ui/assistant-ui/commit/d7fb0eeb78abf66c0923fd514cc3c4db3f913089) - refactor: `createLocalStorageAdapter` (and so `createFileStorageAdapter` in `@assistant-ui/react-ink`) no longer sets `unstable_Provider`, which only wrapped the adapters its `unstable_useAdapters` already returns, so `useRemoteThreadListRuntime` runs it on the `RemoteThreadList` store client like the cloud adapter. a `useRemoteThreadListRuntime` that mounts with it now ignores `unstable_Provider` on any later adapter, so give that adapter `unstable_useAdapters` to keep its per-thread history ([@okisdev](https://github.com/okisdev))

- [#9891](https://github.com/assistant-ui/assistant-ui/pull/9891) [`545836d`](https://github.com/assistant-ui/assistant-ui/commit/545836d13a0312edbdb368c7f46bf0d55cdf7e12) - feat: `ModelContext()` takes `maxSystemLength` to cap the merged system prompt, trimming the lowest-priority parts first, or `mergeSystem` to combine the prioritized `SystemPart`s yourself ([@Yonom](https://github.com/Yonom))

- [#9449](https://github.com/assistant-ui/assistant-ui/pull/9449) [`e21ce83`](https://github.com/assistant-ui/assistant-ui/commit/e21ce830298890aafa4f15b5b3e5a372bfe18a09) - adapters may omit unarchive; archived threads then open without unarchiving and explicit unarchive rejects. the OpenCode adapter omits it because OpenCode cannot unarchive a session. ([@okisdev](https://github.com/okisdev))

- [#9652](https://github.com/assistant-ui/assistant-ui/pull/9652) [`ca0a1be`](https://github.com/assistant-ui/assistant-ui/commit/ca0a1be2b65d26b7454ee0ec89b323ede1aa5651) - feat: add the internal thread list runtime core that runs on a `RemoteThreadList` client, and let `RemoteThreadListHookInstanceManager` publish hosted thread runtimes during commit ([@okisdev](https://github.com/okisdev))

- [#9649](https://github.com/assistant-ui/assistant-ui/pull/9649) [`d420f42`](https://github.com/assistant-ui/assistant-ui/commit/d420f4248753f44352f102f498ce2d542945af55) - feat: add the internal `RemoteThreadList` seams that `useRemoteThreadListRuntime` needs to run on the store client. a plain `RemoteThreadList` now aborts a thread's pending send when that thread is deleted, detached or dropped by an adapter-replacing reload, as `InMemoryThreadList` and `useRemoteThreadListRuntime` already do, and logs a failed automatic title the way `useRemoteThreadListRuntime` does ([@okisdev](https://github.com/okisdev))

- [#9650](https://github.com/assistant-ui/assistant-ui/pull/9650) [`9f673a3`](https://github.com/assistant-ui/assistant-ui/commit/9f673a3f6812b77613514948a9946b88bc23df77) - feat: run `useRemoteThreadListRuntime` on the `RemoteThreadList` store client unless the adapter it mounts with sets `unstable_Provider`, so both thread list paths share one implementation. a runtime that mounts without `unstable_Provider` serves later adapters through `unstable_useAdapters` and warns in development when one only has `unstable_Provider`. The thread list still lives as long as the returned runtime. After a failed first load, a controlled `threadId` change no longer reloads the list; call `reload()` to retry. `RemoteThreadListThreadListRuntimeCore` is deprecated for direct use. ([@okisdev](https://github.com/okisdev))

- [#9653](https://github.com/assistant-ui/assistant-ui/pull/9653) [`ab3454d`](https://github.com/assistant-ui/assistant-ui/commit/ab3454dbee73ef652ea81db6d0b71189ad2e0e78) - refactor: add the internal per-thread hosts that run a `useRemoteThreadListRuntime` runtime hook inside a `RemoteThreadList` client ([@okisdev](https://github.com/okisdev))

- [#9766](https://github.com/assistant-ui/assistant-ui/pull/9766) [`506aba9`](https://github.com/assistant-ui/assistant-ui/commit/506aba9062358cdc34d13056db2fe5cd0d8e3292) - Pass draft thread custom metadata to remote thread initialization. ([@okisdev](https://github.com/okisdev))

- [#9764](https://github.com/assistant-ui/assistant-ui/pull/9764) [`2d17e77`](https://github.com/assistant-ui/assistant-ui/commit/2d17e774db4bf4017b36167ecc18ba9101a0fb8b) - fix: keep a controlled new-thread request selected when the previous draft initializes during the switch ([@okisdev](https://github.com/okisdev))

- [#9767](https://github.com/assistant-ui/assistant-ui/pull/9767) [`45e3d22`](https://github.com/assistant-ui/assistant-ui/commit/45e3d22853bfeffc2e6c8be33468351323f50318) - fix: send mutations for each remote thread to its adapter in call order ([@okisdev](https://github.com/okisdev))

- [#9765](https://github.com/assistant-ui/assistant-ui/pull/9765) [`a587b28`](https://github.com/assistant-ui/assistant-ui/commit/a587b2838f2d644549d216098d54cfbeedfac522) - Wait for a replacement thread runtime to attach before a thread switch settles. A switch still pending when the thread list is destroyed now rejects with a silent `ThreadListDestroyedError`, and a switch whose replacement runtime fails to mount rejects with the mount error. ([@okisdev](https://github.com/okisdev))

- [#9864](https://github.com/assistant-ui/assistant-ui/pull/9864) [`50fb79b`](https://github.com/assistant-ui/assistant-ui/commit/50fb79b8eeebf12132bb65e625c81a35aa545c0a) - retry automatic title generation after a thread's first run ends if it still has no title, including threads created outside the runtime. ([@okisdev](https://github.com/okisdev))

- [#9552](https://github.com/assistant-ui/assistant-ui/pull/9552) [`e6cace0`](https://github.com/assistant-ui/assistant-ui/commit/e6cace0b598a52df5a835e477dd682709c23a1fa) - fix(core): re-read the server title after a failed title write-back instead of leaving the list on a title the server never received ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`6966821`](https://github.com/assistant-ui/assistant-ui/commit/69668210c9476323380067307284509f707b507a), [`e99250f`](https://github.com/assistant-ui/assistant-ui/commit/e99250fb58a4d31431e27dd5c6820ca3a813034a), [`54e2e9b`](https://github.com/assistant-ui/assistant-ui/commit/54e2e9b9611f32b669e5e874a515671175645307), [`be30245`](https://github.com/assistant-ui/assistant-ui/commit/be302451ba4243f14d612fe7530c63dfe9275f6d)]:
  - assistant-stream@0.3.53

## 0.3.29

### Patch Changes

- [#9670](https://github.com/assistant-ui/assistant-ui/pull/9670) [`b78a043`](https://github.com/assistant-ui/assistant-ui/commit/b78a0436faf8361323cd2fbb23362aee65867e09) - fix: keep copy feedback when unrelated assistant scopes change ([@okisdev](https://github.com/okisdev))

- [#9750](https://github.com/assistant-ui/assistant-ui/pull/9750) [`fe13206`](https://github.com/assistant-ui/assistant-ui/commit/fe132065dd8a887abe5984941aa59bd6b3449fc5) - `assistant-cloud` is a dependency of `@assistant-ui/core` instead of an optional peer, so `@assistant-ui/core/react` loads in Node and Vitest without installing it separately. ([@okisdev](https://github.com/okisdev))

- [#9738](https://github.com/assistant-ui/assistant-ui/pull/9738) [`8289dd1`](https://github.com/assistant-ui/assistant-ui/commit/8289dd1947a74cf883f7dc9c0cc42d0ef94c3b85) - Project legacy audio parts as file parts with an `audio/<format>` media type when building a queued message's item, instead of dropping them. ([@tunglambk](https://github.com/tunglambk))

- [#9615](https://github.com/assistant-ui/assistant-ui/pull/9615) [`5588bfb`](https://github.com/assistant-ui/assistant-ui/commit/5588bfb975dca65f0304fe9af5f77f11837ad89e) - fix: prevent dictation from starting on a disabled thread ([@Kinfe123](https://github.com/Kinfe123))

- [#9754](https://github.com/assistant-ui/assistant-ui/pull/9754) [`d6e8a0c`](https://github.com/assistant-ui/assistant-ui/commit/d6e8a0c0753d3d8cef24a0c8e6657b7325b842ef) - A message an external-store host drops from the middle of its `messages` array is removed from the thread, with its feedback, instead of staying behind as a sibling branch. ([@okisdev](https://github.com/okisdev))

- [#9763](https://github.com/assistant-ui/assistant-ui/pull/9763) [`fe7179d`](https://github.com/assistant-ui/assistant-ui/commit/fe7179d24df32f94c11d9b2b16a6946c33f327d5) - Discard late client tool calls from cancelled external-store runs using host-provided run ids. ([@okisdev](https://github.com/okisdev))

- [#9768](https://github.com/assistant-ui/assistant-ui/pull/9768) [`c71326f`](https://github.com/assistant-ui/assistant-ui/commit/c71326ff9c91fdf7c852a3094c24169b76f27cba) - Clear frame tools and pending calls when the iframe document changes or reloads. ([@okisdev](https://github.com/okisdev))

- [#9702](https://github.com/assistant-ui/assistant-ui/pull/9702) [`55d065c`](https://github.com/assistant-ui/assistant-ui/commit/55d065c8036c948b56c328cf1f780ce2f81180b8) - Keep external-store history copies up to date when an existing user message's attachments are added, removed, or changed. ([@Kinfe123](https://github.com/Kinfe123))

- [#9537](https://github.com/assistant-ui/assistant-ui/pull/9537) [`61aaccf`](https://github.com/assistant-ui/assistant-ui/commit/61aaccfe1d21aa1d5f939802713aff469c8818e6) - fix: settle pending deletes after reloads, branch switches, and edits ([@okisdev](https://github.com/okisdev))

- [#9555](https://github.com/assistant-ui/assistant-ui/pull/9555) [`43c9c7c`](https://github.com/assistant-ui/assistant-ui/commit/43c9c7cc2fdbbc0f99a9fd479ed9fb24d77947f2) - Percent-decode base64 data URL payloads before forwarding them to model adapters, so escaped padding and alphabet characters are sent as bare base64. ([@Jun516](https://github.com/Jun516))

- [#9745](https://github.com/assistant-ui/assistant-ui/pull/9745) [`75abfbe`](https://github.com/assistant-ui/assistant-ui/commit/75abfbe3c2b16a5b372751d40c3665402bde7172) - Selecting the thread that is already displayed no longer cancels an in-flight controlled switch in the `RemoteThreadList` client. ([@okisdev](https://github.com/okisdev))

- [#9744](https://github.com/assistant-ui/assistant-ui/pull/9744) [`12dfc85`](https://github.com/assistant-ui/assistant-ui/commit/12dfc85bf0dd991c1b023c5b4b549b7494dc646f) - Selecting the thread that is already displayed no longer cancels a pending thread switch in `useRemoteThreadListRuntime`. ([@okisdev](https://github.com/okisdev))

- [#9639](https://github.com/assistant-ui/assistant-ui/pull/9639) [`1091bbc`](https://github.com/assistant-ui/assistant-ui/commit/1091bbc273c2c7d453a3f959a56209a11c43e341) - fix: report a still-initializing thread through `onThreadIdChange` once its remote id settles, instead of as `undefined` ([@okisdev](https://github.com/okisdev))

- [#9642](https://github.com/assistant-ui/assistant-ui/pull/9642) [`6537c5f`](https://github.com/assistant-ui/assistant-ui/commit/6537c5f02691650d8d360f92b7e5b41f55f060de) - feat: report a failed thread switch, such as a URL-controlled `threadId` whose `fetch()` rejects, as `switchError` on the threads state, and retry a controlled switch when the browser comes back online or the tab becomes visible ([@okisdev](https://github.com/okisdev))

- [#9551](https://github.com/assistant-ui/assistant-ui/pull/9551) [`2217804`](https://github.com/assistant-ui/assistant-ui/commit/2217804cce3bd143689047af8ea7bee4099e9a54) - fix(core): make an automatic title wait for an explicit title generation in flight and run only if that produced no title, so the thread list and the server end on the same title ([@okisdev](https://github.com/okisdev))

- [#9556](https://github.com/assistant-ui/assistant-ui/pull/9556) [`7ba7c54`](https://github.com/assistant-ui/assistant-ui/commit/7ba7c54e66cfa58ae13a6b891b5b7a78ceacb93e) - fix(core): show the automatic title the server already saved when an explicit title generation fails or returns no title, and settle overlapping automatic titles on the newest one ([@okisdev](https://github.com/okisdev))

- [#9769](https://github.com/assistant-ui/assistant-ui/pull/9769) [`cd5fd6c`](https://github.com/assistant-ui/assistant-ui/commit/cd5fd6c30447fde8c8efc4b86bd2d7fb66614b9d) - A tool-call part carries `responseDeliveryStatus: "queued"` while the runtime holds its reply and has not sent it. The ADK runtime sets it on interrupt replies and tool answers held for the next turn, and LangGraph sets it on buffered tool replies, so the tool UI no longer shows them as sent. ([@okisdev](https://github.com/okisdev))

- [#9575](https://github.com/assistant-ui/assistant-ui/pull/9575) [`5197671`](https://github.com/assistant-ui/assistant-ui/commit/5197671ee14b965a8dd81da7f0365c31e3c4566c) - fix: keep text sending available when voice setup ends synchronously ([@Kinfe123](https://github.com/Kinfe123))

- [#9751](https://github.com/assistant-ui/assistant-ui/pull/9751) [`04c5d36`](https://github.com/assistant-ui/assistant-ui/commit/04c5d36ec58f1bb5a82c414e6e7048edef88bd10) - A base64 data URL whose payload is percent-encoded is sent to providers with the decoded payload, even when its media type already matches. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`e09563a`](https://github.com/assistant-ui/assistant-ui/commit/e09563a7fb7877b496478342d143c1c2820ee69e), [`b88d62d`](https://github.com/assistant-ui/assistant-ui/commit/b88d62d6d944efff99134508696ef51c922dc2ff), [`01225b9`](https://github.com/assistant-ui/assistant-ui/commit/01225b99661556557ca4d79f2d9c43c5db3588e5)]:
  - assistant-stream@0.3.52

## 0.3.28

### Patch Changes

- [#9503](https://github.com/assistant-ui/assistant-ui/pull/9503) [`1f77925`](https://github.com/assistant-ui/assistant-ui/commit/1f779252a3316df218c089e413d94548a23500bb) - fix(core): leave an interactable that is still on its `initialState` out of persistence saves and `exportState()`, so a changed `initialState` reaches users who never edited it ([@okisdev](https://github.com/okisdev))

- [#9338](https://github.com/assistant-ui/assistant-ui/pull/9338) [`a12da09`](https://github.com/assistant-ui/assistant-ui/commit/a12da099497ce433823b7f7d7e4824ed720ee302) - fix: run layout effects through `useIsomorphicLayoutEffect` so React 18 server renders stop warning, while Ink keeps its layout phase ([@okisdev](https://github.com/okisdev))

- [#9532](https://github.com/assistant-ui/assistant-ui/pull/9532) [`dbfdd0a`](https://github.com/assistant-ui/assistant-ui/commit/dbfdd0a8a38098a179770e00932e68a7d6f0781e) - Preserve imported descendants through messages-array synchronization. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9508](https://github.com/assistant-ui/assistant-ui/pull/9508) [`140988a`](https://github.com/assistant-ui/assistant-ui/commit/140988ac67450c07a9ede61978d329b6205694b5) - fix(core): skip a client tool whose call first appears after its turn was cancelled ([@okisdev](https://github.com/okisdev))

- [#9518](https://github.com/assistant-ui/assistant-ui/pull/9518) [`f2963d3`](https://github.com/assistant-ui/assistant-ui/commit/f2963d3c121a6b2d52646b490930671eb606cb05) - fix(core): preserve runtime routing when a queued item is edited ([@rupic-app](https://github.com/apps/rupic-app))

- [#9509](https://github.com/assistant-ui/assistant-ui/pull/9509) [`7745f91`](https://github.com/assistant-ui/assistant-ui/commit/7745f91bbd9e902d6a05431e064a66230ac51f0f) - fix: cancelling an idle external-store thread no longer takes its last user message back into the composer, and a message sent right after a stop that took the unanswered message back is no longer lost; if a host re-adds the stopped message from a captured snapshot, its draft is removed from the composer ([@okisdev](https://github.com/okisdev))

- [#9440](https://github.com/assistant-ui/assistant-ui/pull/9440) [`2bf54c5`](https://github.com/assistant-ui/assistant-ui/commit/2bf54c5a0b3c0c72eb391aa4eb9fcb90e219d1a8) - fix(core): hand running tool executions to a runtime remounted over the same message repository ([@okisdev](https://github.com/okisdev))

- [#9506](https://github.com/assistant-ui/assistant-ui/pull/9506) [`1fb6eb0`](https://github.com/assistant-ui/assistant-ui/commit/1fb6eb0a3651066919d29c67498928d3482a6604) - fix(core): keep the messages below an imported head instead of deleting them ([@okisdev](https://github.com/okisdev))

- [#9504](https://github.com/assistant-ui/assistant-ui/pull/9504) [`8cb0b97`](https://github.com/assistant-ui/assistant-ui/commit/8cb0b97c36b596bacab615e373dc1c4a25aed0ea) - fix(core): a message deleted through an external store's `onDelete` while an earlier reply regenerates stays deleted when the old reply's branch is restored ([@okisdev](https://github.com/okisdev))

- [#9438](https://github.com/assistant-ui/assistant-ui/pull/9438) [`6c7c7b2`](https://github.com/assistant-ui/assistant-ui/commit/6c7c7b203f63e22c36c20f62cdb0cc49e800191c) - fix(core): keep a thread created in the page when a replacement adapter lists it ([@okisdev](https://github.com/okisdev))

- [#9516](https://github.com/assistant-ui/assistant-ui/pull/9516) [`de2f5a9`](https://github.com/assistant-ui/assistant-ui/commit/de2f5a9a2753c8174e4f5aa9723bf397fa7d22e5) - Keep a local runtime thread running, with Stop available, while its run streams on a branch you switched away from. ([@okisdev](https://github.com/okisdev))

- [#9400](https://github.com/assistant-ui/assistant-ui/pull/9400) [`c31385e`](https://github.com/assistant-ui/assistant-ui/commit/c31385ee05068eaa539d10e3f7e5d4b8b5c396ef) - fix(core): keep a rating on an off-branch message after switching branches in an external-store runtime ([@rupic-app](https://github.com/apps/rupic-app))

- [#9502](https://github.com/assistant-ui/assistant-ui/pull/9502) [`d02fac2`](https://github.com/assistant-ui/assistant-ui/commit/d02fac23b0c846a35f867739b1a95fb4134c6eed) - fix(core): a queued external store message is dispatched under the thread tail and metadata of the runtime that queued it when several runtimes share one message queue ([@okisdev](https://github.com/okisdev))

- [#9396](https://github.com/assistant-ui/assistant-ui/pull/9396) [`2627294`](https://github.com/assistant-ui/assistant-ui/commit/26272942320a4d99c070010ba8eaa46c75d3e99f) - Keep retained tool actions bound to their original message and tool call. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9510](https://github.com/assistant-ui/assistant-ui/pull/9510) [`fdbf0a2`](https://github.com/assistant-ui/assistant-ui/commit/fdbf0a2cdaa11dcfd330db525366f2f44330060e) - fix(core): retry the cleanup of a file removed from a sending message when its removal fails and the message still goes out ([@okisdev](https://github.com/okisdev))

- [#9340](https://github.com/assistant-ui/assistant-ui/pull/9340) [`7139acd`](https://github.com/assistant-ui/assistant-ui/commit/7139acd83b9c4f6b1a05b2e845bdc24e09b8cbb4) - Keep tool interaction recorders bound to the thread, message, and tool call that created them. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9536](https://github.com/assistant-ui/assistant-ui/pull/9536) [`2091bcf`](https://github.com/assistant-ui/assistant-ui/commit/2091bcf2222a5ea4aff9edb40ef329aaae7180b6) - fix: keep a stopped user message in the host when its run restarts ([@okisdev](https://github.com/okisdev))

- [#9370](https://github.com/assistant-ui/assistant-ui/pull/9370) [`7f3d804`](https://github.com/assistant-ui/assistant-ui/commit/7f3d804db84f09c7f8309ef012d8aeaa59fb3505) - fix(core): keep a submitted rating visible when the host refreshes its messages ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`05462a5`](https://github.com/assistant-ui/assistant-ui/commit/05462a5b9d10955f4520619f192e2378a81bfcb5), [`7bff761`](https://github.com/assistant-ui/assistant-ui/commit/7bff761a8d2837f05ce41ca54ef8c471af03be6c)]:
  - assistant-stream@0.3.51

## 0.3.27

### Patch Changes

- [#9284](https://github.com/assistant-ui/assistant-ui/pull/9284) [`c157aee`](https://github.com/assistant-ui/assistant-ui/commit/c157aeeaa29af0d50dd80e48c89342caf69967ae) - A thread created while a replacement thread list loads now gets its automatic title once the list lands. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9312](https://github.com/assistant-ui/assistant-ui/pull/9312) [`2c1963a`](https://github.com/assistant-ui/assistant-ui/commit/2c1963a31cbb01285bd0e59bdeef1e04e28c6a9d) - fix(core): clear the adapter-change gate before a failed replacement thread list load reports `isLoading: false`, so a thread action started from that notification is not rejected ([@okisdev](https://github.com/okisdev))

- [#9306](https://github.com/assistant-ui/assistant-ui/pull/9306) [`efbf028`](https://github.com/assistant-ui/assistant-ui/commit/efbf028597dd0652bc88d0bca806a63837fb9cd6) - fix(core): keep `unstable_useInteractableState` readers updating once the React Compiler optimizes the interactables resource ([@okisdev](https://github.com/okisdev))

- [#9337](https://github.com/assistant-ui/assistant-ui/pull/9337) [`4e86339`](https://github.com/assistant-ui/assistant-ui/commit/4e8633954af2fa5941d43ccf8d6d3bab5de2bfef) - fix(core): drop the previous adapter's threads when a replacement thread list response cannot be applied, keeping threads created under the replacement ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`8b49f28`](https://github.com/assistant-ui/assistant-ui/commit/8b49f28640bcb97f10f3e5db6334e1bac4906c43)]:
  - assistant-stream@0.3.50

## 0.3.26

### Patch Changes

- [#9209](https://github.com/assistant-ui/assistant-ui/pull/9209) [`16afd50`](https://github.com/assistant-ui/assistant-ui/commit/16afd50322cce829ab83a32797b5c6aa21fa80c0) - fix(core): preserve initial messages after an empty history load and persist them before the first new message ([@okisdev](https://github.com/okisdev))

- [#9166](https://github.com/assistant-ui/assistant-ui/pull/9166) [`b86d6cd`](https://github.com/assistant-ui/assistant-ui/commit/b86d6cd08f06686efab8133ba1915824c638606c) - Block typing, attachments, sends, and message editing while a thread is disabled. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9224](https://github.com/assistant-ui/assistant-ui/pull/9224) [`2b3e0d3`](https://github.com/assistant-ui/assistant-ui/commit/2b3e0d36b62d21c2ffd280cfc96f4e2a127365da) - fix(core): treat each attachment add as a single attachment ([@okisdev](https://github.com/okisdev))

## 0.3.25

### Patch Changes

- [#9026](https://github.com/assistant-ui/assistant-ui/pull/9026) [`fc73a27`](https://github.com/assistant-ui/assistant-ui/commit/fc73a27c08a7826000bd30950df9dc664a9b5d59) - fix(core): retry a failed interactable save on the next requested save or `flush()` and clear its error once any later snapshot saves it ([@kr1shna-exe](https://github.com/kr1shna-exe))

- [#9021](https://github.com/assistant-ui/assistant-ui/pull/9021) [`5a67c85`](https://github.com/assistant-ui/assistant-ui/commit/5a67c85eea29c83321f6c38e80015be75bb6ef83) - fix(core): wait for in-flight saves to an interactables persistence adapter before loading it again ([@kr1shna-exe](https://github.com/kr1shna-exe))

- [#8262](https://github.com/assistant-ui/assistant-ui/pull/8262) [`e45b97b`](https://github.com/assistant-ui/assistant-ui/commit/e45b97bd542c7b32a036dc2d1814fafe6f615010) - fix(core): retry the current controlled thread after a failed delete restores it ([@rupic-app](https://github.com/apps/rupic-app))

- [#8264](https://github.com/assistant-ui/assistant-ui/pull/8264) [`c2b93b1`](https://github.com/assistant-ui/assistant-ui/commit/c2b93b16138168fac7e9887fda19e917928cf10c) - fix(core): retire thread runtimes when the runtime hook changes ([@rupic-app](https://github.com/apps/rupic-app))

- [#9046](https://github.com/assistant-ui/assistant-ui/pull/9046) [`9201447`](https://github.com/assistant-ui/assistant-ui/commit/9201447608271c64a8a9ca66c69e81d27a1d9fab) - fix(core): stop applying an assistant transport run's snapshots once it is cancelled, even when its response body had fully arrived ([@kr1shna-exe](https://github.com/kr1shna-exe))

- [#9014](https://github.com/assistant-ui/assistant-ui/pull/9014) [`7e78ca4`](https://github.com/assistant-ui/assistant-ui/commit/7e78ca4e54d6cd506501a891f6401975069be3ff) - ignore the deferred cancel resync once the thread is reset ([@rupic-app](https://github.com/apps/rupic-app))

- [#9031](https://github.com/assistant-ui/assistant-ui/pull/9031) [`2e5432f`](https://github.com/assistant-ui/assistant-ui/commit/2e5432ff8c642619fe466a305be1ec7d505cd86c) - fix(core): retain interactable edits when persistence saves fail or time out ([@rupic-app](https://github.com/apps/rupic-app))

- [#9036](https://github.com/assistant-ui/assistant-ui/pull/9036) [`840ac3a`](https://github.com/assistant-ui/assistant-ui/commit/840ac3aab6ea4cb5a2fede34361fa5c1fe2b26b3) - `thread.import()` on an external store without an `onImport` handler now throws instead of changing the runtime repository without updating the store. To load a branch tree, pass it as `messageRepository` or implement `onImport` to write imported messages back to your store. ([@rupic-app](https://github.com/apps/rupic-app))

- [#8955](https://github.com/assistant-ui/assistant-ui/pull/8955) [`20f0e5b`](https://github.com/assistant-ui/assistant-ui/commit/20f0e5bcbef2e5d6108e997356b43dca9b8b762e) - Reload Cloud threads when AISDKThreads changes Cloud client or workspace scope. Preserve a new controlled thread selection requested with the replacement adapter without overriding a later manual switch. Unchanged selections from the previous scope still reset. ([@jz-krono](https://github.com/jz-krono))

- [#8879](https://github.com/assistant-ui/assistant-ui/pull/8879) [`14ceafa`](https://github.com/assistant-ui/assistant-ui/commit/14ceafa2991c3a06fa3d4bfb1598dffbfad326ee) - assistant transport hooks used outside `useAssistantTransportRuntime` now throw the shared wrong-runtime error ("The current thread is not backed by the useAssistantTransportRuntime runtime.") instead of their own message, as the adapter runtimes do ([@okisdev](https://github.com/okisdev))

- [#9053](https://github.com/assistant-ui/assistant-ui/pull/9053) [`3baba6f`](https://github.com/assistant-ui/assistant-ui/commit/3baba6ff90e817b465e654459fc6554af5ad9e78) - fix: restore and pause queued messages when an asynchronous dispatch fails before its run starts. ([@Kinfe123](https://github.com/Kinfe123))

- [#8926](https://github.com/assistant-ui/assistant-ui/pull/8926) [`7855706`](https://github.com/assistant-ui/assistant-ui/commit/78557063f8b70c540ca0b1e07eca5cc4fe0216d7) - fix: retain a new thread's first title source through runtime restarts and retry automatic title generation after a detach ([@kr1shna-exe](https://github.com/kr1shna-exe))

- [#8988](https://github.com/assistant-ui/assistant-ui/pull/8988) [`d40092c`](https://github.com/assistant-ui/assistant-ui/commit/d40092ccf71c189573833a4e6d83a15e643b8c08) - keep completed thread-list updates, such as a deletion, applied when a reload starts from their final state notification ([@rupic-app](https://github.com/apps/rupic-app))

- [#8930](https://github.com/assistant-ui/assistant-ui/pull/8930) [`1002313`](https://github.com/assistant-ui/assistant-ui/commit/1002313491c5d76e6d4d867da3d6d3b016e57edf) - fix: ignore attempts to switch an in-memory thread list to an unknown thread id ([@Kinfe123](https://github.com/Kinfe123))

- [#7275](https://github.com/assistant-ui/assistant-ui/pull/7275) [`d19b547`](https://github.com/assistant-ui/assistant-ui/commit/d19b547df04e485f29b4e7bf881212e971cfbb09) - fix: isolate Cloud attachment URLs and message mappings by account or workspace scope. ([@Kinfe123](https://github.com/Kinfe123))

- [#9143](https://github.com/assistant-ui/assistant-ui/pull/9143) [`3926f8f`](https://github.com/assistant-ui/assistant-ui/commit/3926f8fdb9367ad27240c9990e89089eb5b5eee9) - refactor(core): move cloud run telemetry decoding out of the thread history adapter ([@okisdev](https://github.com/okisdev))

- [#8115](https://github.com/assistant-ui/assistant-ui/pull/8115) [`4fbf441`](https://github.com/assistant-ui/assistant-ui/commit/4fbf441aa96591c1d2c20dd8a404b9aa7cef93a0) - fix(core): keep uploading the attachments of a message being sent when the composer's draft attachments are cleared ([@samdickson22](https://github.com/samdickson22))

- [#8330](https://github.com/assistant-ui/assistant-ui/pull/8330) [`dc72a0e`](https://github.com/assistant-ui/assistant-ui/commit/dc72a0ea9d9bce0cfb694ce8addc2815408b1b7f) - fix(core): keep an attachment removed while its message was being sent out of the composer when the send fails, and keep one whose removal failed in the composer with the reason ([@samdickson22](https://github.com/samdickson22))

- [#8152](https://github.com/assistant-ui/assistant-ui/pull/8152) [`be19872`](https://github.com/assistant-ui/assistant-ui/commit/be198727883f9dc04dd58027451c82c0fb5128cb) - fix: keep external-store messages with missing fields from crashing the thread or showing "undefined" reasoning text ([@samdickson22](https://github.com/samdickson22))

- [#9173](https://github.com/assistant-ui/assistant-ui/pull/9173) [`40da737`](https://github.com/assistant-ui/assistant-ui/commit/40da737346c8cf1bd444aebfddcb6364f18129ac) - refactor: fence late run work with one RunLeases primitive instead of per-adapter counters ([@okisdev](https://github.com/okisdev))

- [#8928](https://github.com/assistant-ui/assistant-ui/pull/8928) [`987ffe1`](https://github.com/assistant-ui/assistant-ui/commit/987ffe1997d46ad458e86f496bc55892078dff6d) - fix: avoid starting suggestion requests after a local runtime detaches while preserving cancelled answer persistence. ([@Kinfe123](https://github.com/Kinfe123))

- [#9147](https://github.com/assistant-ui/assistant-ui/pull/9147) [`3ffa474`](https://github.com/assistant-ui/assistant-ui/commit/3ffa474aab1ac2e9d331921bbb6a27deb0a67f46) - refactor(core): move the dictation session out of BaseComposerRuntimeCore into its own controller ([@okisdev](https://github.com/okisdev))

- [#8125](https://github.com/assistant-ui/assistant-ui/pull/8125) [`5bb65a3`](https://github.com/assistant-ui/assistant-ui/commit/5bb65a3efe68fafb0d3ae4a97255bc7b8f235cf6) - fix(core): stop dictation and speech when a thread runtime is disposed or superseded, as a realtime voice session already is ([@samdickson22](https://github.com/samdickson22))

- [#8944](https://github.com/assistant-ui/assistant-ui/pull/8944) [`836432d`](https://github.com/assistant-ui/assistant-ui/commit/836432d3d7182a9f05a506f1c5a88f8ed318f2b0) - fix: editing a message that carries a quote keeps the quote, so the edited message still shows it and still sends it to the model ([@Tunaycel](https://github.com/Tunaycel))

- [#7273](https://github.com/assistant-ui/assistant-ui/pull/7273) [`93d04cb`](https://github.com/assistant-ui/assistant-ui/commit/93d04cb3b45f42038dafc3dcf950660a43cae73d) - fix: fetch and encode URL-based image attachments before sending them to Pi; inaccessible or invalid URLs now fail the send ([@Kinfe123](https://github.com/Kinfe123))

- [#9082](https://github.com/assistant-ui/assistant-ui/pull/9082) [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20) - feat: mark every experimental API `@deprecated Experimental since <date>`, so editors strike it through as experimental rather than scheduled for removal; `@typescript-eslint/no-deprecated` reports these APIs too ([@okisdev](https://github.com/okisdev))

- [#8116](https://github.com/assistant-ui/assistant-ui/pull/8116) [`59d42c1`](https://github.com/assistant-ui/assistant-ui/commit/59d42c1839b114013e4b06365176b0b2536767d1) - fix(core): when a stop does not move the last user message back into the composer, the external store runtime's cancel resync no longer overwrites a host update it has not received yet (a message sent right after stopping); it also no longer writes back a stopped message the composer already holds, and it keeps the running placeholder of a run that started before the resync ([@samdickson22](https://github.com/samdickson22))

- [#8327](https://github.com/assistant-ui/assistant-ui/pull/8327) [`ca4ec1f`](https://github.com/assistant-ui/assistant-ui/commit/ca4ec1f5a48671e32db08edc5e2855542bac0080) - fix: stop a message deleted through `onDelete` from coming back as a branch when a frontend tool finishes before the host's next render ([@samdickson22](https://github.com/samdickson22))

- [#9111](https://github.com/assistant-ui/assistant-ui/pull/9111) [`184b083`](https://github.com/assistant-ui/assistant-ui/commit/184b0838d6465fc5802fd2fb90636b6acde66978) - fix(core): stop an external store reload from dispatching when Stop lands while client tool executions abort ([@okisdev](https://github.com/okisdev))

- [#8095](https://github.com/assistant-ui/assistant-ui/pull/8095) [`8a21038`](https://github.com/assistant-ui/assistant-ui/commit/8a210385ff0dfe05632e897a0c408786b0ba76ea) - fix(core): an external store runtime recomputes its messages when client tools stop running, so no reply stays marked running after `unstable_notifySessionReset` or a conversation swap during a tool call ([@samdickson22](https://github.com/samdickson22))

- [#8107](https://github.com/assistant-ui/assistant-ui/pull/8107) [`7321036`](https://github.com/assistant-ui/assistant-ui/commit/73210363d24da98eb851c622cd85adbc801ea4cd) - fix(core): an external store send that waited for thread initialization is delivered when the host drops or replaces its message queue in the meantime, instead of being lost ([@samdickson22](https://github.com/samdickson22))

- [#8113](https://github.com/assistant-ui/assistant-ui/pull/8113) [`bf65f81`](https://github.com/assistant-ui/assistant-ui/commit/bf65f81c17f76acfd2ab4cb6be3a1a28653602d0) - fix(core): a queued external store send is dispatched after its own thread's last message when another runtime shares the queue, as React StrictMode's second runtime instance does in development ([@samdickson22](https://github.com/samdickson22))

- [#9038](https://github.com/assistant-ui/assistant-ui/pull/9038) [`4d5070d`](https://github.com/assistant-ui/assistant-ui/commit/4d5070de6646c8a64a20060097e2088dee860dbe) - fix(core): drop the phantom default thread item from the external-store thread list ([@cpruijsen](https://github.com/cpruijsen))

- [#8949](https://github.com/assistant-ui/assistant-ui/pull/8949) [`3ef6e7c`](https://github.com/assistant-ui/assistant-ui/commit/3ef6e7cf474865197c0c0a7ced894ff714b8ddbc) - fix: editing a message in `ExternalThread` keeps its image, file and other non-text parts, as the default edit composer already does, instead of sending only the text ([@Tunaycel](https://github.com/Tunaycel))

- [#8869](https://github.com/assistant-ui/assistant-ui/pull/8869) [`9125e30`](https://github.com/assistant-ui/assistant-ui/commit/9125e302f47c2cd62e4f39752f913e6bc0287abf) - Forward `ExternalThread` model-context changes through `thread.modelContextUpdate`. ([@rupic-app](https://github.com/apps/rupic-app))

- [#8865](https://github.com/assistant-ui/assistant-ui/pull/8865) [`4ac25b9`](https://github.com/assistant-ui/assistant-ui/commit/4ac25b9a8cff8857b8b74667e8ff488e9faed00d) - return the registered model context from `ExternalThread`'s `getModelContext` instead of an empty one ([@okisdev](https://github.com/okisdev))

- [#8924](https://github.com/assistant-ui/assistant-ui/pull/8924) [`23a4677`](https://github.com/assistant-ui/assistant-ui/commit/23a46773dded58605188a61779011a79eb36842e) - fix: `AssistantFrameProvider.dispose()` now tells the parent it is gone, so `AssistantFrameHost` rejects tool calls still waiting on the frame right away instead of after the 30 s timeout ([@kr1shna-exe](https://github.com/kr1shna-exe))

- [#8922](https://github.com/assistant-ui/assistant-ui/pull/8922) [`7aa5bdd`](https://github.com/assistant-ui/assistant-ui/commit/7aa5bdd2a6b5588f2d5610e4ddd397f975f02235) - fix: send the update that withdraws a frame's last cross-origin provider to the parent's origin, so the parent drops its tools instead of waiting out the 30 s call timeout ([@kr1shna-exe](https://github.com/kr1shna-exe))

- [#8380](https://github.com/assistant-ui/assistant-ui/pull/8380) [`afe32c6`](https://github.com/assistant-ui/assistant-ui/commit/afe32c68cb9ab0e3e4360f6ff40b523ccca431ee) - fix: isolate LocalRuntime thread state across history scope changes ([@Kinfe123](https://github.com/Kinfe123))

- [#9005](https://github.com/assistant-ui/assistant-ui/pull/9005) [`30c2480`](https://github.com/assistant-ui/assistant-ui/commit/30c2480c3ccf3771bbcd04f89c1cc518b2794409) - Preserve the no-argument mutation methods on InMemoryThreadListAdapter while retaining thread metadata updates when arguments are provided. ([@Kinfe123](https://github.com/Kinfe123))

- [#8261](https://github.com/assistant-ui/assistant-ui/pull/8261) [`ef5a1e2`](https://github.com/assistant-ui/assistant-ui/commit/ef5a1e2d8ea46e21c73d804eaa244447e6ba2ef2) - fix: show a pending save, and its failure, on an interactable that unmounts and mounts again while the save is in flight ([@samdickson22](https://github.com/samdickson22))

- [#8121](https://github.com/assistant-ui/assistant-ui/pull/8121) [`5a09ea3`](https://github.com/assistant-ui/assistant-ui/commit/5a09ea34f77fc68a390bdfb00f5e45ea9f306fa9) - fix(core): let a persistence load replace the detached state of an interactable that unmounted before the load resolved without a local edit ([@samdickson22](https://github.com/samdickson22))

- [#8119](https://github.com/assistant-ui/assistant-ui/pull/8119) [`b578c02`](https://github.com/assistant-ui/assistant-ui/commit/b578c02b71bf4a003472fd4f9e5facd92d8e9deb) - fix(core): keep a tool-created interactable's unsent edit with the thread it was made in when switching threads ([@samdickson22](https://github.com/samdickson22))

- [#9157](https://github.com/assistant-ui/assistant-ui/pull/9157) [`4709edf`](https://github.com/assistant-ui/assistant-ui/commit/4709edf67949cb8fbb7b6ca04b976625bc91b58c) - fix(core): let a mounted thread keep initializing after a reload unlists it in useRemoteThreadListRuntime ([@okisdev](https://github.com/okisdev))

- [#8100](https://github.com/assistant-ui/assistant-ui/pull/8100) [`820ab5f`](https://github.com/assistant-ui/assistant-ui/commit/820ab5f9e043e3b7dd80eb8b8ee06382eb3ad08f) - fix(core): keep the local message queue to one send at a time when a regenerate, a cancel or a follow-up run overlaps a queued send, or the queue is turned on during a run or while a message waits to be sent, and keep it sending after a cancel while a queued send waits to start. Once a regenerate replaces a cancelled run whose model adapter ignores the abort, the queue now moves on when the regenerate ends instead of waiting for the cancelled run as well. ([@samdickson22](https://github.com/samdickson22))

- [#8604](https://github.com/assistant-ui/assistant-ui/pull/8604) [`63df0e4`](https://github.com/assistant-ui/assistant-ui/commit/63df0e4633c8025856f23fb75bff18bdbaab5432) - fix: support `withFormat` in the local storage history adapter so `useChatRuntime` persists AI SDK messages with `createLocalStorageAdapter` ([@bnb](https://github.com/bnb))

- [#8938](https://github.com/assistant-ui/assistant-ui/pull/8938) [`2307752`](https://github.com/assistant-ui/assistant-ui/commit/230775219ecd59fdee3fe93932c2c7411c57ebee) - fix: retry local storage thread deletion across adapter reloads ([@rupic-app](https://github.com/apps/rupic-app))

- [#8142](https://github.com/assistant-ui/assistant-ui/pull/8142) [`5bd5de3`](https://github.com/assistant-ui/assistant-ui/commit/5bd5de312f96c0f9340e5389276af94df7e59da5) - fix(core): keep every saved branch when a thread is exported while a placeholder message is its head ([@samdickson22](https://github.com/samdickson22))

- [#8351](https://github.com/assistant-ui/assistant-ui/pull/8351) [`b03f90e`](https://github.com/assistant-ui/assistant-ui/commit/b03f90e03db52d3b3cf6a4124cb92f9892c548f7) - fix: a send with no text no longer adds an empty user message when its only attachment is removed while the attachment is being prepared ([@samdickson22](https://github.com/samdickson22))

- [#8833](https://github.com/assistant-ui/assistant-ui/pull/8833) [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7673](https://github.com/assistant-ui/assistant-ui/pull/7673) [`f6d1489`](https://github.com/assistant-ui/assistant-ui/commit/f6d1489746f63fb20e19940a01194a524776e1a6) - fix: let cancellation interrupt asynchronous request preparation, keep later resolver failures out of `onError`, and reuse the shared abort-race behavior in the A2A and Google ADK adapters ([@Kinfe123](https://github.com/Kinfe123))

- [#8981](https://github.com/assistant-ui/assistant-ui/pull/8981) [`b4b56fe`](https://github.com/assistant-ui/assistant-ui/commit/b4b56fecbb8b0466bcb547fb38df3978282d11ac) - chore: maintenance update with no changes to runtime behavior. ([@Kinfe123](https://github.com/Kinfe123))

- [#7221](https://github.com/assistant-ui/assistant-ui/pull/7221) [`a6ca3f9`](https://github.com/assistant-ui/assistant-ui/commit/a6ca3f94389e4f60eaae4faf59af0fb289553297) - fix: parse base64 data URLs without a media type across core converters, Google ADK, A2A, and AG-UI, defaulting them to `application/octet-stream` and keeping `text/plain` for media-less percent-encoded data URLs. Outgoing base64 URL envelopes without a type are stamped with the same default so downstream adapters do not receive an empty media type. Media-less image URLs continue to use image sniffing before reaching AG-UI. ([@Kinfe123](https://github.com/Kinfe123))

- [#8990](https://github.com/assistant-ui/assistant-ui/pull/8990) [`7f7d512`](https://github.com/assistant-ui/assistant-ui/commit/7f7d512fa2ac14dcdaf97184d706b0ac7351894e) - Keep deleted local drafts hidden during remote thread-list adapter replacement. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9001](https://github.com/assistant-ui/assistant-ui/pull/9001) [`0d74a05`](https://github.com/assistant-ui/assistant-ui/commit/0d74a05458a9e484e5bcb8feae78b7d11f8279ce) - keep a stale draft initialization from promoting after a replacement adapter list lands ([@rupic-app](https://github.com/apps/rupic-app))

- [#8941](https://github.com/assistant-ui/assistant-ui/pull/8941) [`1cabbbd`](https://github.com/assistant-ui/assistant-ui/commit/1cabbbdc49a32a7c148f1593a6a5183836bb0ce3) - Respect the runtime send policy for send-enabled suggestion triggers. ([@rupic-app](https://github.com/apps/rupic-app))

- [#8640](https://github.com/assistant-ui/assistant-ui/pull/8640) [`9121416`](https://github.com/assistant-ui/assistant-ui/commit/9121416f70e5fed68eaf7f8922a726e289e98aa5) - fix: preserve behavior on the advertised React 18 peer range ([@rupic-app](https://github.com/apps/rupic-app))

- [#8878](https://github.com/assistant-ui/assistant-ui/pull/8878) [`429a26d`](https://github.com/assistant-ui/assistant-ui/commit/429a26dd165a3a32d98d1fb017cc3a6e6840b7e1) - share the remote thread list's page merge between the store client and the legacy runtime core ([@okisdev](https://github.com/okisdev))

- [#8361](https://github.com/assistant-ui/assistant-ui/pull/8361) [`2356e80`](https://github.com/assistant-ui/assistant-ui/commit/2356e80a69a16ccb86ea6b78ca317a73e7533894) - fix(core): call `adapter.remove` once for a composer attachment whose removal is still pending. Removing it again does nothing, and `reset()` and `clearAttachments()` skip it. If that removal then fails, only the `removeAttachment()` caller sees the rejection ([@samdickson22](https://github.com/samdickson22))

- [#8971](https://github.com/assistant-ui/assistant-ui/pull/8971) [`194c0e2`](https://github.com/assistant-ui/assistant-ui/commit/194c0e2ceb703f6ca6d74d4e9868aea3e8235dcb) - chore: maintenance update with no changes to runtime behavior. ([@Kinfe123](https://github.com/Kinfe123))

- [#8972](https://github.com/assistant-ui/assistant-ui/pull/8972) [`fae89b1`](https://github.com/assistant-ui/assistant-ui/commit/fae89b10a6266afc195e94d502ef102d3fb69bce) - chore: maintenance update with no changes to runtime behavior. ([@Kinfe123](https://github.com/Kinfe123))

- [#8962](https://github.com/assistant-ui/assistant-ui/pull/8962) [`708bf2c`](https://github.com/assistant-ui/assistant-ui/commit/708bf2c026bdce17b4586f8e675c2a653cbab7dd) - preserve later thread switches when a replacement list load settles ([@rupic-app](https://github.com/apps/rupic-app))

- [#7910](https://github.com/assistant-ui/assistant-ui/pull/7910) [`4b44723`](https://github.com/assistant-ui/assistant-ui/commit/4b447235d0662bdfb44896c086dc7a06edd020c2) - Clear tool invocation state when restarting a failed stream pipeline. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9153](https://github.com/assistant-ui/assistant-ui/pull/9153) [`92e7ab1`](https://github.com/assistant-ui/assistant-ui/commit/92e7ab1d0a22e6a60eec8a742eec64b79107a8f6) - fix(core): keep a thread seeded with `initialMessages` local until its first send or run, so a remote thread list no longer creates an empty remote thread and requests its title on mount ([@okisdev](https://github.com/okisdev))

- [#8904](https://github.com/assistant-ui/assistant-ui/pull/8904) [`a1caaa8`](https://github.com/assistant-ui/assistant-ui/commit/a1caaa8e0675b37b543ab8201ceecae31100b868) - keep the stored order of sibling branches when a thread session loads a message stored before its parent ([@okisdev](https://github.com/okisdev))

- [#8305](https://github.com/assistant-ui/assistant-ui/pull/8305) [`7842639`](https://github.com/assistant-ui/assistant-ui/commit/78426392ef7d5b4bbced8958dabdccc2e617ef1b) - fix: follow generated suggestion adapter replacements without restarting inline adapters ([@Kinfe123](https://github.com/Kinfe123))

- [#9110](https://github.com/assistant-ui/assistant-ui/pull/9110) [`399621e`](https://github.com/assistant-ui/assistant-ui/commit/399621ec993a85cf41e07970895d7305740d6394) - fix(core): keep a new thread's automatic title in the store client's thread list when its body remounts during the first initialize ([@okisdev](https://github.com/okisdev))

- [#9109](https://github.com/assistant-ui/assistant-ui/pull/9109) [`79867bd`](https://github.com/assistant-ui/assistant-ui/commit/79867bdfe08cb4cf7af43167b806ad1f1a2f474b) - fix(core): reject item actions on a thread the store client's thread list no longer shows, matching useRemoteThreadListRuntime ([@okisdev](https://github.com/okisdev))

- [#8737](https://github.com/assistant-ui/assistant-ui/pull/8737) [`081a239`](https://github.com/assistant-ui/assistant-ui/commit/081a23960a018742e6b48a0742728518a49050a5) - fix: bound retained input in shared line and SSE decoders, with configurable line and event limits across streaming clients ([@Kinfe123](https://github.com/Kinfe123))

- [#8328](https://github.com/assistant-ui/assistant-ui/pull/8328) [`0967886`](https://github.com/assistant-ui/assistant-ui/commit/0967886430543d461bf34d0a226d7913229ddcef) - fix: stop a delete, archive, unarchive, rename or custom metadata update still running on the previous thread list adapter from changing the new adapter's thread with the same id ([@samdickson22](https://github.com/samdickson22))

- [#8076](https://github.com/assistant-ui/assistant-ui/pull/8076) [`e7534a2`](https://github.com/assistant-ui/assistant-ui/commit/e7534a21f8b1437790c9d17e07ffc4434cce7079) - fix: keep a thread created and deleted in this session deleted when a thread list response served before the deletion arrives afterwards ([@samdickson22](https://github.com/samdickson22))

- [#8101](https://github.com/assistant-ui/assistant-ui/pull/8101) [`361d590`](https://github.com/assistant-ui/assistant-ui/commit/361d5903914034edd4639490557bc00afd846250) - fix: keep a thread off the main slot when `detach`, `archive` or `delete` is called in the tick a switch to it lands, instead of stopping, archiving or deleting the thread the user is now in ([@samdickson22](https://github.com/samdickson22))

- [#8075](https://github.com/assistant-ui/assistant-ui/pull/8075) [`c04f09d`](https://github.com/assistant-ui/assistant-ui/commit/c04f09d7cd369464f648330f5e7c20883d0ab635) - fix: merge a deep-linked thread's fetched metadata as an optimistic update, so an archive or delete that fails afterwards rolls back, a thread that initialized or was archived or deleted while the fetch was in flight keeps its current state as long as its slot id still resolves, and one remote thread never gets two slots ([@samdickson22](https://github.com/samdickson22))

- [#8145](https://github.com/assistant-ui/assistant-ui/pull/8145) [`efb83eb`](https://github.com/assistant-ui/assistant-ui/commit/efb83eb7775770072ece4a3e72f6bf0760a994a0) - fix(core): stop `useRemoteThreadListRuntime` listing threads a reload no longer returns: they leave `threadItems` and list item actions reject them, as in the `RemoteThreadList` client, while a hidden thread whose runtime is still mounted stays readable through `getItemById` ([@samdickson22](https://github.com/samdickson22))

- [#8077](https://github.com/assistant-ui/assistant-ui/pull/8077) [`1cd8911`](https://github.com/assistant-ui/assistant-ui/commit/1cd8911f5d0ff647b04330d5d75f6b3c1ce70fc1) - fix: switch away from the main thread when an archive or delete aimed at its listed duplicate lands on it once `initialize()` merges the two, instead of leaving the runtime on a deleted or archived thread ([@samdickson22](https://github.com/samdickson22))

- [#8103](https://github.com/assistant-ui/assistant-ui/pull/8103) [`79e9a5a`](https://github.com/assistant-ui/assistant-ui/commit/79e9a5a91970117e7130300729b71296cead63df) - fix: start the main thread's runtime when a switch or `initialize()` selects a thread that was detached while it was in flight, instead of leaving the main thread with no runtime ([@samdickson22](https://github.com/samdickson22))

- [#8105](https://github.com/assistant-ui/assistant-ui/pull/8105) [`9aff121`](https://github.com/assistant-ui/assistant-ui/commit/9aff121ab1581f9213fdbb7cb87f97a2369d5e5c) - fix: open the controlled `threadId` once the thread list loads it when its first switch failed, instead of staying on a new thread while the prop names another ([@samdickson22](https://github.com/samdickson22))

- [#8263](https://github.com/assistant-ui/assistant-ui/pull/8263) [`01b5e06`](https://github.com/assistant-ui/assistant-ui/commit/01b5e0692ccfc20200a775dcab31fd5b8efb208e) - Keep in-memory thread list entries available across reloads. ([@rupic-app](https://github.com/apps/rupic-app))

- [#8934](https://github.com/assistant-ui/assistant-ui/pull/8934) [`06c3fef`](https://github.com/assistant-ui/assistant-ui/commit/06c3fef03d5c1cbcc5c175c7ef2b6e5752e927c5) - Keep local-storage thread deletion successful once metadata is removed even if history cleanup fails, preventing the client from restoring a thread whose later messages cannot be saved. Log cleanup failures and retry stale-history cleanup before reinitializing the same thread ID. ([@kr1shna-exe](https://github.com/kr1shna-exe))

- [#8950](https://github.com/assistant-ui/assistant-ui/pull/8950) [`41344cb`](https://github.com/assistant-ui/assistant-ui/commit/41344cba68efe187ec81c02006d50fc6bc833abb) - Expose `argsStatus` from `useToolArgsStatus` to distinguish incomplete argument objects from completed arguments while a tool is still running. ([@okisdev](https://github.com/okisdev))
  
  Mark settled AI SDK tool input as complete while execution continues. This also lets `propStatus` report received fields as complete, rather than streaming, once the input is final.
  
  Settled AI SDK `args` are shallow copies of `part.input` with enumerable completion metadata: the top-level object identity changes, while nested values retain their identity. Prototype-named JSON fields remain intact without changing safe parser policy.

- [#8256](https://github.com/assistant-ui/assistant-ui/pull/8256) [`cebaed5`](https://github.com/assistant-ui/assistant-ui/commit/cebaed504eee8dbddb1da185af15ebc05f772a0f) - fix: stop thread title generation from calling the adapter for a thread whose deletion already completed ([@samdickson22](https://github.com/samdickson22))

- [#8255](https://github.com/assistant-ui/assistant-ui/pull/8255) [`2a1a788`](https://github.com/assistant-ui/assistant-ui/commit/2a1a7888876a89b483732544da6cf235299183ad) - fix: keep a successful rename as the thread title when an overlapping later rename fails during title generation ([@samdickson22](https://github.com/samdickson22))

- [#8123](https://github.com/assistant-ui/assistant-ui/pull/8123) [`b9a5d38`](https://github.com/assistant-ui/assistant-ui/commit/b9a5d38e6e8b675e60b57a99f7095dafa48e8f5e) - fix(core): do not run a frontend tool whose turn is cancelled, reloaded or replaced in the same tick its run settles ([@samdickson22](https://github.com/samdickson22))

- [#7901](https://github.com/assistant-ui/assistant-ui/pull/7901) [`cb20f13`](https://github.com/assistant-ui/assistant-ui/commit/cb20f136ab7b4af55ac90ac86f09cca566a67b36) - fix: render MCP Apps through ToolUIDisplay on Parts, grouped, native, and ink ([@Kinfe123](https://github.com/Kinfe123))

- [#8129](https://github.com/assistant-ui/assistant-ui/pull/8129) [`1d550c0`](https://github.com/assistant-ui/assistant-ui/commit/1d550c0b1c396222890958eb005302fe28f6dadd) - fix(core): a message appended right before a `sendCommand` call reaches the assistant transport server ahead of that command when no client tool is executing ([@samdickson22](https://github.com/samdickson22))

- [#8132](https://github.com/assistant-ui/assistant-ui/pull/8132) [`9dfd037`](https://github.com/assistant-ui/assistant-ui/commit/9dfd03721d9643cb532d29fba69b3b24d8a464f0) - fix(core): `cancelRun()` ends an assistant transport run that failed while its `onError` callback is still pending, instead of leaving the run active until that callback settles, and reports the commands queued meanwhile to `onCancel` ([@samdickson22](https://github.com/samdickson22))

- [#8147](https://github.com/assistant-ui/assistant-ui/pull/8147) [`ef87d70`](https://github.com/assistant-ui/assistant-ui/commit/ef87d704fa7372c22eacb1e78fba9f742d5af8fe) - fix(core): `cancelRun()` ends a resumed assistant transport run whose replay is waiting for a render that has not committed (for example while the UI around the runtime is suspended), instead of leaving the run active until that render commits ([@samdickson22](https://github.com/samdickson22))

- [#8127](https://github.com/assistant-ui/assistant-ui/pull/8127) [`4f2ad45`](https://github.com/assistant-ui/assistant-ui/commit/4f2ad45fb5cc48cd4158f6041edf7967664a19c0) - fix(core): an assistant transport command sent right after `cancelRun()` is sent in a follow-up run instead of being reported to `onCancel`; `onCancel` reports only the work pending when the cancel happened, including for a run cancelled before it started or while its `onError` callback was running ([@samdickson22](https://github.com/samdickson22))

- [#8330](https://github.com/assistant-ui/assistant-ui/pull/8330) [`dc72a0e`](https://github.com/assistant-ui/assistant-ui/commit/dc72a0ea9d9bce0cfb694ce8addc2815408b1b7f) - fix(core): keep a file whose removal failed while it was still uploading in the composer when the send fails. A still-uploading file removed from the message being sent now stays in `composer.submission.attachments`, with its last status, until `adapter.remove` answers, instead of disappearing once the uploads settle. A file in the message being sent is removed at most once while its removal is pending: removing it again does nothing, and `reset()` skips it. If that removal then fails, only the `removeAttachment()` caller sees the rejection. A removal that has already failed is still retried ([@samdickson22](https://github.com/samdickson22))

- [#8124](https://github.com/assistant-ui/assistant-ui/pull/8124) [`2d37f82`](https://github.com/assistant-ui/assistant-ui/commit/2d37f82a1c7efaef5fef55e0897de9580fdf81e3) - fix(core): keep one live voice session when a thread subscriber or an external store's `onVoiceTranscript` reconnects voice mid-transition, and leave a user transcript or typed message from the replaced session out of the new one ([@samdickson22](https://github.com/samdickson22))

- [#9148](https://github.com/assistant-ui/assistant-ui/pull/9148) [`2bc6e49`](https://github.com/assistant-ui/assistant-ui/commit/2bc6e4927f494c8023daa782d979124990a65f66) - refactor(core): move the voice session lifecycle out of BaseThreadRuntimeCore into its own controller ([@okisdev](https://github.com/okisdev))

- [#8931](https://github.com/assistant-ui/assistant-ui/pull/8931) [`b257f49`](https://github.com/assistant-ui/assistant-ui/commit/b257f49e051a381031218325d9203c84b215e1ff) - fix: reset voice volume when a realtime session ends on its own ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`606bc2d`](https://github.com/assistant-ui/assistant-ui/commit/606bc2d5027ed16b1108bdee6d0908a34ff0d4cd), [`c5a635a`](https://github.com/assistant-ui/assistant-ui/commit/c5a635a92f5d8335888714e245b09641cbeae0bd), [`2252059`](https://github.com/assistant-ui/assistant-ui/commit/2252059cee96c0af37934c0e16867f2de56b327c), [`2abd1e0`](https://github.com/assistant-ui/assistant-ui/commit/2abd1e03ce2a328f16422e866b97d2ce395aa129), [`2ed2043`](https://github.com/assistant-ui/assistant-ui/commit/2ed20432b5b1a13a7a8671eddc86f4d8ebfd0f68), [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20), [`01ac83d`](https://github.com/assistant-ui/assistant-ui/commit/01ac83dff50e16959ebf16556db43464e7a82ea4), [`8c32dea`](https://github.com/assistant-ui/assistant-ui/commit/8c32deae521d9e518146a04fea3a03f8d0c7f349), [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5), [`ee517fb`](https://github.com/assistant-ui/assistant-ui/commit/ee517fbcef3e9b37f4653ef50825e519f4faee4c), [`081a239`](https://github.com/assistant-ui/assistant-ui/commit/081a23960a018742e6b48a0742728518a49050a5), [`542d871`](https://github.com/assistant-ui/assistant-ui/commit/542d8710c360676d6ba6d96bac5474386a46e6a2), [`e79cdd4`](https://github.com/assistant-ui/assistant-ui/commit/e79cdd4490ebd3909d5ce90ab08b156e05f9f722), [`41344cb`](https://github.com/assistant-ui/assistant-ui/commit/41344cba68efe187ec81c02006d50fc6bc833abb), [`e8620c1`](https://github.com/assistant-ui/assistant-ui/commit/e8620c1e8af8d8de20e9fa9919e64995559d9450), [`3b7b337`](https://github.com/assistant-ui/assistant-ui/commit/3b7b3379441cc883dbf15e6caa71adfdbd498472)]:
  - assistant-stream@0.3.49

## 0.3.24

### Patch Changes

- [#8260](https://github.com/assistant-ui/assistant-ui/pull/8260) [`c883dc0`](https://github.com/assistant-ui/assistant-ui/commit/c883dc0a7283e9c97e2887eb49178d5d8714c10b) - fix(core): release realtime voice listeners when a session ends on its own ([@rupic-app](https://github.com/apps/rupic-app))

- [#8796](https://github.com/assistant-ui/assistant-ui/pull/8796) [`fd444e4`](https://github.com/assistant-ui/assistant-ui/commit/fd444e4e94c4b49aba0ad734e0f8a0a3cde1bb22) - a tool approval can ask several questions at once, or let one question take several answers: `display: "questions"` with `approval.questions`, answered through `respondToApproval({ answers })` keyed by question id, validated before it reaches `onRespondToToolApproval` and recorded on `approval.answers`; the AI SDK converter reads `questions` and `answers` from the approval descriptor when a response handler is set, and the cloud format keeps them ([@okisdev](https://github.com/okisdev))

- [#8749](https://github.com/assistant-ui/assistant-ui/pull/8749) [`791d240`](https://github.com/assistant-ui/assistant-ui/commit/791d240209aa5e270a785260cab127b965f0500f) - name local runtime initial messages from React's useId during a server render, so a Next.js cacheComponents prerender no longer reads Math.random; the browser keeps random ids ([@okisdev](https://github.com/okisdev))

- [#8840](https://github.com/assistant-ui/assistant-ui/pull/8840) [`ed84b12`](https://github.com/assistant-ui/assistant-ui/commit/ed84b12cdb12cbe3c265ecf64def460f8f7fb6fe) - getSuggestionKeys moved to @assistant-ui/core/internal so React and Vue key suggestions the same way. ([@okisdev](https://github.com/okisdev))

- [#7099](https://github.com/assistant-ui/assistant-ui/pull/7099) [`2bc1edb`](https://github.com/assistant-ui/assistant-ui/commit/2bc1edb8c84c56d8dbe296c7161ca3dcb5a972b7) - fix: traverse deeply nested tool-call messages without overflowing the stack ([@Kinfe123](https://github.com/Kinfe123))

- [#7155](https://github.com/assistant-ui/assistant-ui/pull/7155) [`5484ca4`](https://github.com/assistant-ui/assistant-ui/commit/5484ca42d6bb6a0202997de98da61b59b4888975) - feat: support message-scoped converter metadata invalidation ([@Kinfe123](https://github.com/Kinfe123))

- [#8798](https://github.com/assistant-ui/assistant-ui/pull/8798) [`ec48da2`](https://github.com/assistant-ui/assistant-ui/commit/ec48da206fc4d9e7c991a06d91f7c224aa1e3089) - a thread can open on its latest page and load older messages on demand: the external store adapter takes `hasEarlier` and `onLoadEarlier`, the runtime surfaces them as `thread.hasEarlier`, `thread.isLoadingEarlier` and `aui.thread.loadEarlier()` with one load in flight at a time, `ThreadPrimitive.LoadEarlier` loads the next page, `ThreadPrimitive.Viewport` keeps the visible messages in place when it lands above them, and the React Native `ThreadPrimitive.MessagesFlatList` pages through the runtime when it gets no `history` prop ([@okisdev](https://github.com/okisdev))

- [#8110](https://github.com/assistant-ui/assistant-ui/pull/8110) [`46133cd`](https://github.com/assistant-ui/assistant-ui/commit/46133cdbc759c711b0d217a1aa70e65224c78386) - fix(core): keep the selected branch when a local run continues an existing answer ([@samdickson22](https://github.com/samdickson22))

- [#7622](https://github.com/assistant-ui/assistant-ui/pull/7622) [`3effee5`](https://github.com/assistant-ui/assistant-ui/commit/3effee567af36c5aaac45c4fb4373da3f2516811) - fix: disable message speech actions when no speech adapter is configured ([@Kinfe123](https://github.com/Kinfe123))

- [#8794](https://github.com/assistant-ui/assistant-ui/pull/8794) [`451a76c`](https://github.com/assistant-ui/assistant-ui/commit/451a76c08cd67311eed08102e923fa83f45c4f5e) - reasoning parts carry an optional `timing` with their start and end times, typed as the new `MessagePartTiming` that `ToolCallTiming` now aliases, so a host can show how long its agent thought; the assistant-stream accumulator stamps it while reasoning streams, joined reasoning parts and the cloud format keep it, and a `MessagePrimitive.GroupedParts` group reports the span of its timed parts as `timing` ([@okisdev](https://github.com/okisdev))

- [#7801](https://github.com/assistant-ui/assistant-ui/pull/7801) [`16439da`](https://github.com/assistant-ui/assistant-ui/commit/16439da6329f765f62e9977da5a3b105a7a3c0ac) - fix: preserve OpenCode interactions with prototype-named identifiers ([@Kinfe123](https://github.com/Kinfe123))

- [#8795](https://github.com/assistant-ui/assistant-ui/pull/8795) [`1f77d04`](https://github.com/assistant-ui/assistant-ui/commit/1f77d04435f71476172a6d1ffca871da1a0c933a) - the composer trigger popover primitives and their adapter, item, category and directive formatter types get stable names; the `Unstable_` names stay as deprecated aliases, and the trigger popover hooks stay unstable ([@okisdev](https://github.com/okisdev))

- [#8799](https://github.com/assistant-ui/assistant-ui/pull/8799) [`aecb5eb`](https://github.com/assistant-ui/assistant-ui/commit/aecb5eb749e915920682bdcffddc54668f911aab) - a long thread can be virtualized per part instead of per message: `createThreadRowsSelector` flattens the thread for `useAuiState` into stable rows (a user message, each top-level part group of an assistant message, a turn end) that keep their identity while tokens stream, and `ThreadPrimitive.Row` renders one row with only the scopes it needs; a turn-end row carries the turn's start time and, once the turn completes, the latest end its messages record, so a turn footer can show how long the agent worked ([@okisdev](https://github.com/okisdev))

- [#8755](https://github.com/assistant-ui/assistant-ui/pull/8755) [`77a98c1`](https://github.com/assistant-ui/assistant-ui/commit/77a98c1ff8943822b4d6dec84e927f3b85a37956) - a server rendered local runtime now names id-less initial messages and tool calls the same way while the browser hydrates, so data-message-id and selection quotes match the client's messages ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`64277e2`](https://github.com/assistant-ui/assistant-ui/commit/64277e2781ac0b65eb34b45bf0fad1f371e7b2d7), [`0284a07`](https://github.com/assistant-ui/assistant-ui/commit/0284a07bec29c6c8651ffb231ebda309368ef50b), [`451a76c`](https://github.com/assistant-ui/assistant-ui/commit/451a76c08cd67311eed08102e923fa83f45c4f5e)]:
  - assistant-stream@0.3.48

## 0.3.23

### Patch Changes

- [#8680](https://github.com/assistant-ui/assistant-ui/pull/8680) [`f7eae39`](https://github.com/assistant-ui/assistant-ui/commit/f7eae391102fb59f060ff6fdfe00064f7f75d71c) - keep pending history writes from restoring deleted messages without delaying deletion ([@okisdev](https://github.com/okisdev))

- [#8723](https://github.com/assistant-ui/assistant-ui/pull/8723) [`63233dc`](https://github.com/assistant-ui/assistant-ui/commit/63233dc0b7dc53950c1bd44b3ae7d329148f3afc) - report a history write that fails in the background through a thread historyWriteError event instead of dropping it silently ([@okisdev](https://github.com/okisdev))

- [#8724](https://github.com/assistant-ui/assistant-ui/pull/8724) [`241b5f1`](https://github.com/assistant-ui/assistant-ui/commit/241b5f19ffdad8c4f1b5904aaf7669ca51c2b98a) - name a remote thread list's first new thread from React's useId during a server render, so a Next.js cacheComponents prerender no longer reads Math.random; the browser keeps a random id ([@okisdev](https://github.com/okisdev))

- [#8684](https://github.com/assistant-ui/assistant-ui/pull/8684) [`5b65868`](https://github.com/assistant-ui/assistant-ui/commit/5b65868690ca9b20b1d7b98291f71668f3a2b8cd) - preserve message part state by host-supplied identity across renderers and store lookups, and carry part identity through cloud persistence; a part whose type changes at the same position now mounts fresh state. ([@okisdev](https://github.com/okisdev))

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#8702](https://github.com/assistant-ui/assistant-ui/pull/8702) [`351b8cd`](https://github.com/assistant-ui/assistant-ui/commit/351b8cd2fac54ea56f123404b2e7efa4a27f8bfd) - fix: the remaining runtime hooks keep their thread loads, runs, queued messages, subagent transcripts and event streams across a fast refresh or a StrictMode replay instead of tearing them down ([@okisdev](https://github.com/okisdev))

- [#8707](https://github.com/assistant-ui/assistant-ui/pull/8707) [`d33ad09`](https://github.com/assistant-ui/assistant-ui/commit/d33ad09c2c328252d94c111672356704a1515abc) - fix(core): resolve `aui.threads.getLoadThreadsPromise()`, `reload()` and `loadMore()` once `getState()` reports the result: the loaded list, or `loadError` when the initial load or `reload()` fails. A failed `loadMore()` request is logged and its promise still resolves. If the client can't commit within 100ms, as inside the `act()` that completes the load in a test or under a Suspense boundary that hides the client, the promises resolve anyway. In tests, await them outside that `act()` to read the loaded list. ([@bnb](https://github.com/bnb))

- [#8323](https://github.com/assistant-ui/assistant-ui/pull/8323) [`4290eac`](https://github.com/assistant-ui/assistant-ui/commit/4290eac87d98fd96ce0a16fd078c0f72b860f0d4) - fix(core): end the voice session on hang up even when committing the unfinished reply throws; a synchronous voice commit failure is reported like a rejected one ([@samdickson22](https://github.com/samdickson22))
- Updated dependencies [[`6b7df95`](https://github.com/assistant-ui/assistant-ui/commit/6b7df959b3429715b98a30374c9d1e6685c87cbd), [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9)]:
  - assistant-stream@0.3.47

## 0.3.22

### Patch Changes

- [#8416](https://github.com/assistant-ui/assistant-ui/pull/8416) [`f77dbea`](https://github.com/assistant-ui/assistant-ui/commit/f77dbeafd3b0dfb4aaf7c440ec35a0e46f39014d) - feat: `RuntimeCapabilities.answerToolCall` reports whether a thread can answer a waiting tool call by adding its result, resuming it, or responding to its approval. a readonly thread reports `false`, a local thread `true`, and an external store `true` once it sets `onAddToolResult`, `onResumeToolCall`, or `onRespondToToolApproval`, or runs tools itself through `unstable_enableToolInvocations`; the react-ink `ToolFallback` shows a pending approval's prompt without its Allow and Deny controls where it is `false` ([@okisdev](https://github.com/okisdev))

- [#8431](https://github.com/assistant-ui/assistant-ui/pull/8431) [`98f3dbd`](https://github.com/assistant-ui/assistant-ui/commit/98f3dbd5133e6679e96f65a1b1ee6268eecf8469) - fix: a history adapter without `update` now stores a paused run once a later turn cancels it, and importing a thread accepts a message listed before its parent, so a turn sent after a pause reloads instead of failing with `Parent message not found` ([@okisdev](https://github.com/okisdev))

- [#7933](https://github.com/assistant-ui/assistant-ui/pull/7933) [`7a41e54`](https://github.com/assistant-ui/assistant-ui/commit/7a41e5435d11bbe0d9e5b2e7c377e50091aa0a71) - fix(core): log a failed `ThreadRuntime.append` or `MessageRuntime.reload` with `console.error` instead of letting it surface as an unhandled rejection. Neither call returns its task, so the rejection never reached a caller; a host that sends these failures to an error tracker should catch them inside its own runtime callbacks. ([@metaslim](https://github.com/metaslim))

- [#8378](https://github.com/assistant-ui/assistant-ui/pull/8378) [`f054d07`](https://github.com/assistant-ui/assistant-ui/commit/f054d07e8ad26a5fdc339d61b946a813ec6400b4) - fix: cancel pending suggestions when their adapter is removed ([@Kinfe123](https://github.com/Kinfe123))

- [#8415](https://github.com/assistant-ui/assistant-ui/pull/8415) [`b1a3211`](https://github.com/assistant-ui/assistant-ui/commit/b1a32114e94dbe60decea1590b9f4acb011fc721) - fix: a message sent while a local run is paused ends the pause instead of stranding it: open approvals record `resolution: "cancelled"`, the paused message settles as cancelled, and a result added to it later no longer resumes the run and drops the turns after it; `toGenericMessages` closes out the calls of an earlier or settled message as not completed ([@okisdev](https://github.com/okisdev))

- [#8506](https://github.com/assistant-ui/assistant-ui/pull/8506) [`d7d3d2e`](https://github.com/assistant-ui/assistant-ui/commit/d7d3d2e2e2f76c5f3c64f113c450894d919c70d8) - fix: register the SDK that changes along with the cloud on the new cloud in `useCloudThreadListAdapter`. ([@okisdev](https://github.com/okisdev))

- [#8418](https://github.com/assistant-ui/assistant-ui/pull/8418) [`bb6122a`](https://github.com/assistant-ui/assistant-ui/commit/bb6122a3419f3161ba24139605b6058485d513e7) - feat: the cloud thread list's `create` receives the id of the thread being saved, so a runtime whose backend assigns its id on the first turn can wait for that turn, and `upsert: true` makes a retried create reuse the thread that already has the returned external id ([@okisdev](https://github.com/okisdev))

- [#8503](https://github.com/assistant-ui/assistant-ui/pull/8503) [`ac91c4c`](https://github.com/assistant-ui/assistant-ui/commit/ac91c4c9a81dfb9a8fee608cdab591ea2b61842d) - fix: the anonymous cloud client picks up `NEXT_PUBLIC_ASSISTANT_BASE_URL` in Next.js production builds made with Turbopack, where the browser fell back to an in-memory thread list ([@okisdev](https://github.com/okisdev))

- [#8153](https://github.com/assistant-ui/assistant-ui/pull/8153) [`c66cc10`](https://github.com/assistant-ui/assistant-ui/commit/c66cc1048a47433fd5277a8a40cc666cad25a5f6) - fix: keep an empty file part filename through cloud history, as image parts and attachments already do ([@samdickson22](https://github.com/samdickson22))

- [#8448](https://github.com/assistant-ui/assistant-ui/pull/8448) [`c978a22`](https://github.com/assistant-ui/assistant-ui/commit/c978a22899fe4bca2f8a899c967cc771c468d772) - fix: refresh original source messages when a converter reuses its output for new inputs. ([@Kinfe123](https://github.com/Kinfe123))

- [#8453](https://github.com/assistant-ui/assistant-ui/pull/8453) [`038cd9f`](https://github.com/assistant-ui/assistant-ui/commit/038cd9f82b418afe9e6d0080648738f78586fbca) - fix: extract base64 data from URLs that omit the media type, preserving explicit file-type hints and defaulting standalone parsing to text/plain. ([@Kinfe123](https://github.com/Kinfe123))

- [#8663](https://github.com/assistant-ui/assistant-ui/pull/8663) [`fa460c6`](https://github.com/assistant-ui/assistant-ui/commit/fa460c6b3f541b67b84057017cc5844822770d46) - fix: never resume a pause that a follow-up ended, even after the follow-up is deleted ([@okisdev](https://github.com/okisdev))

- [#8451](https://github.com/assistant-ui/assistant-ui/pull/8451) [`5df393f`](https://github.com/assistant-ui/assistant-ui/commit/5df393f0bbd84cd2a73731d60d2e973d991cbd27) - fix: derive joined assistant message status from its latest assistant segment. ([@Kinfe123](https://github.com/Kinfe123))

- [#8450](https://github.com/assistant-ui/assistant-ui/pull/8450) [`9eba158`](https://github.com/assistant-ui/assistant-ui/commit/9eba158fb89f90ea04f8d5ab50521b4995a57f9a) - fix: read a tool part's original messages when it contains a nested conversation. ([@Kinfe123](https://github.com/Kinfe123))

- [#8449](https://github.com/assistant-ui/assistant-ui/pull/8449) [`e72ac92`](https://github.com/assistant-ui/assistant-ui/commit/e72ac92e97194a40829406c64105b65a04425667) - fix: preserve a tool call's nested conversation when its result omits a replacement transcript. ([@Kinfe123](https://github.com/Kinfe123))

- [#8452](https://github.com/assistant-ui/assistant-ui/pull/8452) [`1e9493f`](https://github.com/assistant-ui/assistant-ui/commit/1e9493f6d2c09fe29f191a50aa51d82ec81dc925) - fix: reserve a queued run before notifying subscribers so reentrant enqueues preserve FIFO order. ([@Kinfe123](https://github.com/Kinfe123))

- [#8674](https://github.com/assistant-ui/assistant-ui/pull/8674) [`f6374de`](https://github.com/assistant-ui/assistant-ui/commit/f6374de43f48623bee033674c9b2082432110269) - fix: keep a turn a subscriber appends while a run or an append is still moving the head ([@okisdev](https://github.com/okisdev))

- [#8504](https://github.com/assistant-ui/assistant-ui/pull/8504) [`cf19d4b`](https://github.com/assistant-ui/assistant-ui/commit/cf19d4b5b752a5704e9602e528bcacbd475463dd) - fix: stop reloading a running thread from notifying store subscribers during render. ([@okisdev](https://github.com/okisdev))

- [#8506](https://github.com/assistant-ui/assistant-ui/pull/8506) [`d7d3d2e`](https://github.com/assistant-ui/assistant-ui/commit/d7d3d2e2e2f76c5f3c64f113c450894d919c70d8) - fix: keep a runtime host's threads, their in-flight runs, and its runtime object across a fast refresh. ([@okisdev](https://github.com/okisdev))

- [#8557](https://github.com/assistant-ui/assistant-ui/pull/8557) [`e79b815`](https://github.com/assistant-ui/assistant-ui/commit/e79b8157d6242c690f99be4ecd8bdd8a54dea7b9) - fix: store a message before a turn that follows it while its run is still open, store a completed message a tool result replaced, and load a history that holds a child without its parent ([@okisdev](https://github.com/okisdev))

- [#8387](https://github.com/assistant-ui/assistant-ui/pull/8387) [`1b49876`](https://github.com/assistant-ui/assistant-ui/commit/1b4987679015b542ccd20460a6d8b6b3f55841a8) - fix: keep copy feedback scoped to the message that was copied ([@Kinfe123](https://github.com/Kinfe123))

- [#8120](https://github.com/assistant-ui/assistant-ui/pull/8120) [`e971918`](https://github.com/assistant-ui/assistant-ui/commit/e97191896249681cf1dc599bb81f611e4ebc88cc) - fix(core): ignore an interactable setState for an id that is not registered, so a later load still restores its stored value ([@samdickson22](https://github.com/samdickson22))

- [#8302](https://github.com/assistant-ui/assistant-ui/pull/8302) [`73c7de7`](https://github.com/assistant-ui/assistant-ui/commit/73c7de74a56af8ec0acb4fa304019868b077b5b0) - fix: give each in-memory thread its own composer, and abandon a deleted thread's pending attachment send instead of dispatching it through that thread; an external-store core adopting a shared repository mid-run now reuses its live optimistic placeholder ([@Kinfe123](https://github.com/Kinfe123))

- [#8515](https://github.com/assistant-ui/assistant-ui/pull/8515) [`fda7946`](https://github.com/assistant-ui/assistant-ui/commit/fda79463beaaccbe26d220bab2f47a1a634de699) - fix: a thread its thread list discards for good now abandons an attachment send it was still preparing, instead of dispatching it after the thread is gone. ([@okisdev](https://github.com/okisdev))

- [#8481](https://github.com/assistant-ui/assistant-ui/pull/8481) [`a5208c1`](https://github.com/assistant-ui/assistant-ui/commit/a5208c148c6a005e510f4d5051467a56ce456981) - fix(core): keep the message queue draining when a subscriber cancels while a queued message is being dispatched ([@samdickson22](https://github.com/samdickson22))

- [#8379](https://github.com/assistant-ui/assistant-ui/pull/8379) [`2b6597a`](https://github.com/assistant-ui/assistant-ui/commit/2b6597aa15f5b43978a287f9bb5f90547eca7110) - fix: disconnect active voice sessions when their adapter is removed ([@Kinfe123](https://github.com/Kinfe123))

- [#8518](https://github.com/assistant-ui/assistant-ui/pull/8518) [`e73db99`](https://github.com/assistant-ui/assistant-ui/commit/e73db990bfb860f428da6b5979f07ef416ab3fd4) - fix: runtime hooks keep their clients, runs, streams, queued sends and pending history copies across a fast refresh or a StrictMode replay instead of rebuilding or tearing them down ([@okisdev](https://github.com/okisdev))

- [#8522](https://github.com/assistant-ui/assistant-ui/pull/8522) [`a4f6ce9`](https://github.com/assistant-ui/assistant-ui/commit/a4f6ce9a642aef81fbbc965b2c5051e4ab8e903f) - fix: a voice session ends and a pending attachment send is abandoned when the component calling a `useExternalStoreRuntime` that no thread list hosts unmounts, or when a remounted `AssistantRuntimeProvider` replaces a thread list's runtime ([@okisdev](https://github.com/okisdev))

- [#8589](https://github.com/assistant-ui/assistant-ui/pull/8589) [`fd28612`](https://github.com/assistant-ui/assistant-ui/commit/fd2861260f93695c75392764a15faaa2818e00bc) - fix: emit threadListItem.switchedTo and switchedAway from the tap thread lists ([@okisdev](https://github.com/okisdev))

- [#8491](https://github.com/assistant-ui/assistant-ui/pull/8491) [`9946dc1`](https://github.com/assistant-ui/assistant-ui/commit/9946dc1f2bc9b8baebccf5f172a31868c5aa20f9) - fix: preserve higher-priority model context settings when providers overlap ([@Kinfe123](https://github.com/Kinfe123))

- [#8536](https://github.com/assistant-ui/assistant-ui/pull/8536) [`3e33ac2`](https://github.com/assistant-ui/assistant-ui/commit/3e33ac2317ec86eed9251ce133cd9d6a38ec8c22) - fix: give assistant transport user messages a client id, so the settled message replaces the optimistic one and reaches the cloud copy ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`b1a3211`](https://github.com/assistant-ui/assistant-ui/commit/b1a32114e94dbe60decea1590b9f4acb011fc721), [`ce5b7ed`](https://github.com/assistant-ui/assistant-ui/commit/ce5b7ed5e07bd2a26c9e30e02455b9749c31ae53)]:
  - assistant-stream@0.3.46

## 0.3.21

### Patch Changes

- [#7637](https://github.com/assistant-ui/assistant-ui/pull/7637) [`b4f5153`](https://github.com/assistant-ui/assistant-ui/commit/b4f5153659c030c6660fac562e1d7d1a967d6dd1) - fix: useCloudRuntime sends the active Cloud thread id, including on the first run of a new thread, and pins the ui message stream protocol ([@rupic-app](https://github.com/apps/rupic-app))

- [#7826](https://github.com/assistant-ui/assistant-ui/pull/7826) [`aa83d87`](https://github.com/assistant-ui/assistant-ui/commit/aa83d87d860b9fa427256ca3b54367253572004b) - fix(core): the assistant transport runtime sends a new thread's remote id with its first request and keeps its default thread when the host re-renders; a resume never creates a thread, and a new thread whose first run is not an append still gets its title ([@rupic-app](https://github.com/apps/rupic-app))

- [#8032](https://github.com/assistant-ui/assistant-ui/pull/8032) [`d096801`](https://github.com/assistant-ui/assistant-ui/commit/d09680175b062b26c393aa274bf4068012b82a9c) - fix: type the assistant transport request body that `prepareSendCommandsRequest` receives; its fields are no longer `unknown` in `@assistant-ui/react`, and `threadId` is an optional `string`, absent when a resume has no remote id, instead of `string | null` ([@rupic-app](https://github.com/apps/rupic-app))

- [#7893](https://github.com/assistant-ui/assistant-ui/pull/7893) [`9b902fa`](https://github.com/assistant-ui/assistant-ui/commit/9b902faaa1984c55056aebdbdbdaee2b159d834e) - fix(core): keep a message appended during a local history load on the loaded branch ([@Kinfe123](https://github.com/Kinfe123))

- [#8342](https://github.com/assistant-ui/assistant-ui/pull/8342) [`aa0f338`](https://github.com/assistant-ui/assistant-ui/commit/aa0f33854f1d054ca747710d2144ba9e77c3182e) - feat: `useAssistantTransportRuntime` accepts `cloud`: Assistant Cloud backs the thread list and every request carries the cloud thread id; without `cloud`, `NEXT_PUBLIC_ASSISTANT_BASE_URL` selects Assistant Cloud, as it does for `useLocalRuntime`. `adapters.history`, which this runtime never read, is deprecated ([@okisdev](https://github.com/okisdev))

- [#8048](https://github.com/assistant-ui/assistant-ui/pull/8048) [`d8394bc`](https://github.com/assistant-ui/assistant-ui/commit/d8394bc4de01a1d65527a8328b74f07764938f05) - fix: stop an attachment send when the thread it belongs to is destroyed ([@okisdev](https://github.com/okisdev))
  
  an `ExternalThread` composer now aborts the send it is preparing when the client that owns the thread is destroyed, and never hands it to `onNew` or `onEdit` afterwards, whether or not the adapter honors the abort. hiding the thread, for example inside `<Activity>`, still lets the send finish and deliver the message. `SimpleImageAttachmentAdapter`, `SimpleTextAttachmentAdapter`, the AI SDK attachment adapter and `OpenCodeAttachmentAdapter` stop reading the file once the send's signal aborts.

- [#7903](https://github.com/assistant-ui/assistant-ui/pull/7903) [`63f3236`](https://github.com/assistant-ui/assistant-ui/commit/63f3236f01f75402883ccdb4053b7def37718111) - fix(core): keep image filename and text/image provider metadata through the aui/v0 encoder ([@Kinfe123](https://github.com/Kinfe123))

- [#8041](https://github.com/assistant-ui/assistant-ui/pull/8041) [`6b93933`](https://github.com/assistant-ui/assistant-ui/commit/6b9393385444771151ea71de02e31c50c4b35056) - fix: feedback submitted mid-run no longer strands the message, drops its history write, or keeps invoking the adapter. ([@rupic-app](https://github.com/apps/rupic-app))

- [#7735](https://github.com/assistant-ui/assistant-ui/pull/7735) [`eb034f6`](https://github.com/assistant-ui/assistant-ui/commit/eb034f6251d29430c0bc1a572f265bb4fadd991a) - fix: roll back subscriptions when connecting to their source fails ([@Kinfe123](https://github.com/Kinfe123))

- [#7738](https://github.com/assistant-ui/assistant-ui/pull/7738) [`5a8ff94`](https://github.com/assistant-ui/assistant-ui/commit/5a8ff94af10ddbcff518c339bcda70cb71a886fe) - fix: validate persisted assistant statuses and steps before loading history ([@Kinfe123](https://github.com/Kinfe123))

- [#7719](https://github.com/assistant-ui/assistant-ui/pull/7719) [`2e3fd9e`](https://github.com/assistant-ui/assistant-ui/commit/2e3fd9e58d3a1f0909dc87be3f1f515585630f37) - fix: keep app-scoped interactables isolated and persist edits made before adapter attachment ([@Kinfe123](https://github.com/Kinfe123))
  fix: preserve loaded and unmounted app entries in persistence adapter snapshots

- [#7822](https://github.com/assistant-ui/assistant-ui/pull/7822) [`9f286dc`](https://github.com/assistant-ui/assistant-ui/commit/9f286dcd7cb7fdcef8dbbbfde249247cfe0434c8) - fix: report cloud engagement events once per thread list instead of once per mounted thread, keep counting a run that ends while its thread is in the background, and let an engagement id resolver decline an event for a thread it does not know ([@okisdev](https://github.com/okisdev))

- [#8073](https://github.com/assistant-ui/assistant-ui/pull/8073) [`02043de`](https://github.com/assistant-ui/assistant-ui/commit/02043def3e48e5eac9597519807b98d4fe80dcf2) - fix: preserve file and attachment provider metadata in Cloud history ([@Kinfe123](https://github.com/Kinfe123))

- [#8056](https://github.com/assistant-ui/assistant-ui/pull/8056) [`9cb7aa4`](https://github.com/assistant-ui/assistant-ui/commit/9cb7aa44967a73ac78b523aa9442f794353ef5fa) - fix: keep a tool call's artifact and provider metadata in cloud history ([@okisdev](https://github.com/okisdev))
  
  the aui/v0 cloud encoder dropped both fields, so a thread reloaded from assistant-cloud lost them and a tool UI rendering its artifact came back empty.

- [#8339](https://github.com/assistant-ui/assistant-ui/pull/8339) [`967de5d`](https://github.com/assistant-ui/assistant-ui/commit/967de5db4ca0c876bff20bffb783167651357cdd) - feat: `CloudRendererHost` draws a stored conversation in the Assistant Cloud dashboard's As shown view with the app's own components; a read only thread now reports itself disabled, so its composer renders disabled, and ignores composer input instead of throwing ([@okisdev](https://github.com/okisdev))

- [#8088](https://github.com/assistant-ui/assistant-ui/pull/8088) [`a88fa97`](https://github.com/assistant-ui/assistant-ui/commit/a88fa97c9f135ee54cda6c26c2f6106e8ea8bb0a) - fix: warn about lossy tool results before Cloud persistence can discard their data ([@Kinfe123](https://github.com/Kinfe123))

- [#8074](https://github.com/assistant-ui/assistant-ui/pull/8074) [`96e11d9`](https://github.com/assistant-ui/assistant-ui/commit/96e11d9c025ae2d35e2b9d1a008e1b280ac06e70) - fix: use a binary MIME type for Cloud uploads with unknown file types ([@Kinfe123](https://github.com/Kinfe123))

- [#7675](https://github.com/assistant-ui/assistant-ui/pull/7675) [`3af3b61`](https://github.com/assistant-ui/assistant-ui/commit/3af3b61498da1dc14e7001c104721fb5d9d3aaad) - fix: attempt every runtime cleanup when an unsubscribe throws ([@Kinfe123](https://github.com/Kinfe123))

- [#8030](https://github.com/assistant-ui/assistant-ui/pull/8030) [`e8fac8d`](https://github.com/assistant-ui/assistant-ui/commit/e8fac8d7e2eef1b2eee8ccb98dd9d69d03619ae3) - feat: show a message with uploading attachments in the thread while it is being sent ([@okisdev](https://github.com/okisdev))
  
  `MessagePrimitive.Attachments` now hands its render function `Attachment` rather than `CompleteAttachment`, because the row of a message that is still being sent shows attachments that are still uploading. a render function that reads `attachment.content` should check `attachment.status.type === "complete"` first.

- [#8338](https://github.com/assistant-ui/assistant-ui/pull/8338) [`d403574`](https://github.com/assistant-ui/assistant-ui/commit/d403574c2eb2223ebad560f52130461482689e4a) - feat: LangGraph, LangChain, Google ADK and custom external store runtimes under a cloud thread list now store a copy of their settled messages in Assistant Cloud by default, keyed by their backend's message ids, so the dashboard shows the transcript and feedback can rate it; tool interactions recorded in their tool UIs are kept on the copy instead of throwing. a message the cloud refuses, such as one over the size limit, is skipped with a console warning and the later messages are still copied, while a thread it refuses as a whole (deleted, its end user past the plan cap, or refused twice before any message was accepted) stops being copied with one warning. `telemetry: { messages: false }` on the `AssistantCloud` client keeps the copy out, and tool interactions then throw as before. a stored user message counts its end user toward the project's monthly active users. ([@okisdev](https://github.com/okisdev))

- [#7934](https://github.com/assistant-ui/assistant-ui/pull/7934) [`f71c285`](https://github.com/assistant-ui/assistant-ui/commit/f71c285fd81cc0f4d030af38d79fab1578d70908) - fix(core): report isLast on the message client, not only on the thread list ([@Kinfe123](https://github.com/Kinfe123))

- [#7769](https://github.com/assistant-ui/assistant-ui/pull/7769) [`0ad784f`](https://github.com/assistant-ui/assistant-ui/commit/0ad784f859d7191c9d5a7e996efbb162c5d5f2b1) - fix: keep a tool call's pending approval or interrupt actionable when the call already carries a result, so a question raised by a tool that streamed output first (react-pi partial results) still renders its controls instead of reading as complete ([@okisdev](https://github.com/okisdev))

- [#7947](https://github.com/assistant-ui/assistant-ui/pull/7947) [`bbd01b5`](https://github.com/assistant-ui/assistant-ui/commit/bbd01b51457efc61791b1f040b9354d25090a825) - fix(core): spoken user turns no longer carry a `status`, which only assistant messages accept, so a host that stores a voice transcript and converts it back through `convertMessage` no longer throws ([@okisdev](https://github.com/okisdev))

- [#7760](https://github.com/assistant-ui/assistant-ui/pull/7760) [`84e0cf4`](https://github.com/assistant-ui/assistant-ui/commit/84e0cf4c9b7fc92a85d1360b37e2e20b73bed650) - fix: emit declarations from one TypeScript program so two builds of the same commit produce the same `.d.ts` ([@okisdev](https://github.com/okisdev))
  
  `aui-build` now emits the unbundled `.d.ts` output in one TypeScript pass over the whole package, so two builds of the same commit produce identical declarations; the per-module emit it replaced followed the bundler's load order and let union member order, alias visibility and import specifiers move between builds. Declarations import barrels as the source does and keep `import type`; the exported types are unchanged. A `/// <reference>` directive that must reach the published declarations now carries `preserve="true"` in the source.

- [#8122](https://github.com/assistant-ui/assistant-ui/pull/8122) [`fc3aa3e`](https://github.com/assistant-ui/assistant-ui/commit/fc3aa3e6d4b83c57abb447db6db50f52cb87455a) - fix(core): keep a dictation session that a composer subscriber starts while send cancels the previous one ([@samdickson22](https://github.com/samdickson22))

- [#8024](https://github.com/assistant-ui/assistant-ui/pull/8024) [`9eafe31`](https://github.com/assistant-ui/assistant-ui/commit/9eafe310e0855e83673aa88d2fba50bdf7f94015) - fix: bound Web Speech dictation shutdown when the browser never ends ([@Kinfe123](https://github.com/Kinfe123))

- [#8337](https://github.com/assistant-ui/assistant-ui/pull/8337) [`d97af06`](https://github.com/assistant-ui/assistant-ui/commit/d97af066cda89a3fe825b64f2397aa661be64b61) - fix(core): a message part type that the part renderer or `fromThreadMessageLike` does not handle is now a type error, and `ThreadMessageLike` content accepts every part of `ThreadAssistantMessagePart` and `ThreadUserMessagePart` ([@okisdev](https://github.com/okisdev))

- [#8098](https://github.com/assistant-ui/assistant-ui/pull/8098) [`e0b7805`](https://github.com/assistant-ui/assistant-ui/commit/e0b78057f06315054ff65638640257d8df4abed9) - fix(core): a message deleted through an external store's `onDelete` stays deleted when the host re-renders or the thread reloads before `onDelete` resolves, instead of coming back as a branch ([@samdickson22](https://github.com/samdickson22))

- [#8092](https://github.com/assistant-ui/assistant-ui/pull/8092) [`1c58865`](https://github.com/assistant-ui/assistant-ui/commit/1c5886522cd9fe5c3372d7b9d9ff2c2cb62b87cf) - fix(core): an external store runtime that switches threads through `adapters.threadList.threadId` builds the new thread from the current store, so the previous thread's messages no longer show up as a branch of the new one and a tool call in the new thread's history no longer executes on switch ([@samdickson22](https://github.com/samdickson22))

- [#8007](https://github.com/assistant-ui/assistant-ui/pull/8007) [`5496fce`](https://github.com/assistant-ui/assistant-ui/commit/5496fce3e461181bf422798bd824ac8fd338576d) - fix: prevent a cancelled edit from sending after an attachment upload finishes. ([@Kinfe123](https://github.com/Kinfe123))

- [#8008](https://github.com/assistant-ui/assistant-ui/pull/8008) [`f04c7f0`](https://github.com/assistant-ui/assistant-ui/commit/f04c7f0b5d7c0c39cd67f39f16724c0ef0044b5b) - fix: disconnect a thread's voice session when a thread switch or its thread list discards the runtime ([@Kinfe123](https://github.com/Kinfe123))

- [#7649](https://github.com/assistant-ui/assistant-ui/pull/7649) [`a4a2739`](https://github.com/assistant-ui/assistant-ui/commit/a4a273987baf5c52b13fb53f56353d306169b4e5) - fix(core): keep nested required fields in interactable update tool schemas, so the model sends a nested object whole instead of a partial one that the shallow merge would store as is ([@rupic-app](https://github.com/apps/rupic-app))

- [#7682](https://github.com/assistant-ui/assistant-ui/pull/7682) [`fdf5706`](https://github.com/assistant-ui/assistant-ui/commit/fdf57066a2fd7227aa552a9f985e76c8e639def0) - refactor: make the replay boundary stream clear its own replay state on read failures and cancellation, so the transition out of replay mode is balanced with the transition in ([@Kinfe123](https://github.com/Kinfe123))

- [#8006](https://github.com/assistant-ui/assistant-ui/pull/8006) [`443b0a5`](https://github.com/assistant-ui/assistant-ui/commit/443b0a5e7ceea8eaa26fe2530c02245e524b2d50) - fix: keep streaming and persist the final message when a tool result arrives mid-run. ([@Kinfe123](https://github.com/Kinfe123))

- [#8136](https://github.com/assistant-ui/assistant-ui/pull/8136) [`178e340`](https://github.com/assistant-ui/assistant-ui/commit/178e340840a4d7d7e0bd9b122ec2e0daf0c27386) - fix(core): `AssistantFrameProvider.dispose()` withdraws the frame's tools from the parent host ([@samdickson22](https://github.com/samdickson22))

- [#7992](https://github.com/assistant-ui/assistant-ui/pull/7992) [`1afdc46`](https://github.com/assistant-ui/assistant-ui/commit/1afdc46260be50556dd12e2668fd80ca0da796b6) - fix: render registered tool and data UIs when GroupedParts children return null ([@Kinfe123](https://github.com/Kinfe123))

- [#7674](https://github.com/assistant-ui/assistant-ui/pull/7674) [`dea2462`](https://github.com/assistant-ui/assistant-ui/commit/dea2462d97f79552d76c97cc8ad93753eccf2544) - fix: prevent late local-storage history writes from restoring deleted threads ([@Kinfe123](https://github.com/Kinfe123))

- [#7866](https://github.com/assistant-ui/assistant-ui/pull/7866) [`c45ae5a`](https://github.com/assistant-ui/assistant-ui/commit/c45ae5adc635522c993d6b3c79291a308784d3a1) - fix: keep a nested object's unwritten fields while an interactable update streams it ([@okisdev](https://github.com/okisdev))

- [#7757](https://github.com/assistant-ui/assistant-ui/pull/7757) [`7face86`](https://github.com/assistant-ui/assistant-ui/commit/7face86c16cf9f1c64548816cf6db8e5c463c1c1) - fix: keep messages stable across values events when UI lives in graph state ([@okisdev](https://github.com/okisdev))
  
  `useStreamRuntime` reconverted every root message and every nested subagent transcript on each `values` event when `stream.values.ui` (or the configured `uiStateKey`) held generative UI, even when its contents had not changed. The SDK rebuilds the `values` object from every snapshot and reconciles only the messages slot by id, so an unchanged UI list arrives as a new array of new entries on every superstep and every cached conversion missed. The runtime now recovers entry identity where the snapshot enters the merge: an entry structurally equal to the previous entry with its id keeps the previous object, and an unchanged list keeps the previous list, so the merged UI map, the converter and the subagent transcripts only change when the UI state does.
  
  `@assistant-ui/core/internal` exports `isJSONValueEqual`.

- [#7959](https://github.com/assistant-ui/assistant-ui/pull/7959) [`0a9ed7b`](https://github.com/assistant-ui/assistant-ui/commit/0a9ed7b0ede18e76be91c95e5c4c3e031f68181b) - fix(core): persist a tool result added after its message settled through the history adapter's `update`, and report a cloud run only from the write that first settles its message; Assistant Cloud still rejects rewriting a message that later turns follow ([@rupic-app](https://github.com/apps/rupic-app))

- [#7329](https://github.com/assistant-ui/assistant-ui/pull/7329) [`6407760`](https://github.com/assistant-ui/assistant-ui/commit/64077600dd62b8283d60487372bc192ca256405d) - fix: tear down late voice controls at most once while preserving cleanup after early cancellation and the original session end reason. ([@Kinfe123](https://github.com/Kinfe123))

- [#7868](https://github.com/assistant-ui/assistant-ui/pull/7868) [`4bed51f`](https://github.com/assistant-ui/assistant-ui/commit/4bed51fea1498b6d1f4e85c002c6614b74dd0d1c) - fix(core): refresh model context subscribers when the main thread runtime attaches ([@okisdev](https://github.com/okisdev))

- [#8130](https://github.com/assistant-ui/assistant-ui/pull/8130) [`819c065`](https://github.com/assistant-ui/assistant-ui/commit/819c065741531bbfe05fb4ddc42e33dee397ab53) - fix(core): leave the message repository unchanged when it rejects an update or a delete ([@samdickson22](https://github.com/samdickson22))

- [#8146](https://github.com/assistant-ui/assistant-ui/pull/8146) [`e9c1ccd`](https://github.com/assistant-ui/assistant-ui/commit/e9c1ccd095bf9219774527867a87b0a042f1052c) - docs(core): describe which optimistic messages eviction removes and when completed optimistic updates stop being replayed ([@samdickson22](https://github.com/samdickson22))

- [#7762](https://github.com/assistant-ui/assistant-ui/pull/7762) [`4928364`](https://github.com/assistant-ui/assistant-ui/commit/49283649b9119d8fe3acbc7bd2703d3473a98e9b) - fix: resolve component registries by own keys only, so a component, tool or data part name that only `Object.prototype` has (`toString`, `constructor`, `__proto__`) takes the `Fallback` or `GenerativeUIRenderError` path instead of rendering the inherited built-in ([@okisdev](https://github.com/okisdev))

- [#8300](https://github.com/assistant-ui/assistant-ui/pull/8300) [`5c5eb45`](https://github.com/assistant-ui/assistant-ui/commit/5c5eb45263914df248212de158b740d532085cca) - fix: persist settled feedback in histories that support message updates, including the bundled local storage adapter ([@Kinfe123](https://github.com/Kinfe123))

- [#7775](https://github.com/assistant-ui/assistant-ui/pull/7775) [`11f9648`](https://github.com/assistant-ui/assistant-ui/commit/11f96489de16f3485b81a833af7e6b3257a14689) - feat: mark interim tool output as `isPreliminary` so a tool that streams its result stays running until the final result lands, instead of reading as complete on the first chunk; react-pi flags live `partialResult` output and ai-sdk flags `preliminary` outputs, and the default tool fallback keeps the output a cancelled tool streamed before it was cut off ([@okisdev](https://github.com/okisdev))

- [#7852](https://github.com/assistant-ui/assistant-ui/pull/7852) [`c5b5d3a`](https://github.com/assistant-ui/assistant-ui/commit/c5b5d3af191c60b1acb134aea2ac33847d30c021) - fix(core): settle a tool call only on its final result in the tool tracker, aui/v0 persistence and `addToolResult` ([@rupic-app](https://github.com/apps/rupic-app))
  
  the external store tool tracker settled a call on its first interim result, so a `streamCall` reader resolved with that value and never saw the final one. the aui/v0 encoder dropped `isPreliminary`, so a thread saved while a tool was streaming reloaded with the interim value as its final result. the local runtime's `addToolResult` treated a call holding an interim result as already answered, so the final result neither resumed the run nor persisted the paused message.

- [#7390](https://github.com/assistant-ui/assistant-ui/pull/7390) [`7725cbd`](https://github.com/assistant-ui/assistant-ui/commit/7725cbd5f6da9c9f4d53105a60e839983b033778) - fix: preserve falsy error payloads such as `0`, `""` and `false` in external runtimes, while continuing to treat `null` as no error ([@Kinfe123](https://github.com/Kinfe123))

- [#7734](https://github.com/assistant-ui/assistant-ui/pull/7734) [`777df32`](https://github.com/assistant-ui/assistant-ui/commit/777df32e87179b4a7b993a823fca6ded8aa95e15) - fix: clean up dictation sessions when listener setup fails ([@Kinfe123](https://github.com/Kinfe123))

- [#8057](https://github.com/assistant-ui/assistant-ui/pull/8057) [`a486a13`](https://github.com/assistant-ui/assistant-ui/commit/a486a13994ebd113c1593a3930d83f4827bfb4e2) - fix: a readonly thread ignores mutations instead of throwing, so a stored conversation rendered through ReadonlyThreadProvider no longer breaks when a tool UI adds a result, answers an approval or submits feedback; reading external state still throws ([@okisdev](https://github.com/okisdev))

- [#7367](https://github.com/assistant-ui/assistant-ui/pull/7367) [`0ee58d8`](https://github.com/assistant-ui/assistant-ui/commit/0ee58d8c74bde9d1bf772a55370651eeccb37e56) - fix: reuse successful attachment uploads after a sibling fails in both runtime and ExternalThread composers, while preserving cleanup when the unsent draft is discarded. ([@Kinfe123](https://github.com/Kinfe123))

- [#7981](https://github.com/assistant-ui/assistant-ui/pull/7981) [`0252c69`](https://github.com/assistant-ui/assistant-ui/commit/0252c6966322f09eda17172bfcaab8c641529bcf) - feat: name the runtime state types `ThreadRuntimeState`, `MessageRuntimeState`, `ComposerRuntimeState`, `AttachmentRuntimeState` and `ThreadListItemRuntimeState` ([@okisdev](https://github.com/okisdev))
  
  these are the states `ThreadRuntime`, `MessageRuntime`, `ComposerRuntime`, `AttachmentRuntime` and `ThreadListItemRuntime` return from `getState()`, now exported by all three distributions; `@assistant-ui/react-native` and `@assistant-ui/react-ink` had no name for them. in `@assistant-ui/react`, `ThreadState`, `MessageState`, `ComposerState`, `AttachmentState` and `ThreadListItemState` still name these runtime states but are deprecated: from 0.16 they name the store states `useAuiState` reads, as they already do in `@assistant-ui/react-native` and `@assistant-ui/react-ink`. code that annotates a runtime's `getState()` result should move to the new names.

- [#7707](https://github.com/assistant-ui/assistant-ui/pull/7707) [`75bd488`](https://github.com/assistant-ui/assistant-ui/commit/75bd48844f69e61d2e8e09a20b3003cd75f6adc0) - fix: correct settled and failed tool-call arg conversion ([@balazsrozsenich-dakai](https://github.com/balazsrozsenich-dakai))
  
  Stop re-reporting a settled tool call's unchanged arguments each time it is reconverted (which could OOM the renderer on large args), skip re-serializing them while the call keeps the same input object, and preserve a schema-failed tool call's arguments from `rawInput` instead of converting the error snapshot to `{}`.

- [#8022](https://github.com/assistant-ui/assistant-ui/pull/8022) [`7260270`](https://github.com/assistant-ui/assistant-ui/commit/7260270c18ca41a3e59d4aafecdc5d2bf957e2d3) - fix: handle synchronous Web Speech synthesis terminal events ([@Kinfe123](https://github.com/Kinfe123))

- [#8126](https://github.com/assistant-ui/assistant-ui/pull/8126) [`0cfd31e`](https://github.com/assistant-ui/assistant-ui/commit/0cfd31e60af3deffa053eed8ec534da5889fdfe0) - fix(core): clear a tool call's status when a human-input request made from streamCall is resumed or aborted, so the runtime stops reporting it as running or waiting; an execute that keeps running after its request is aborted now shows as executing instead of waiting ([@samdickson22](https://github.com/samdickson22))

- [#7860](https://github.com/assistant-ui/assistant-ui/pull/7860) [`c2e125e`](https://github.com/assistant-ui/assistant-ui/commit/c2e125e4cfb381259c31aa71b067e1b514a82d81) - fix: suggestion chips with `send` follow the voice session's `canSendText` instead of the run state, so a chip clicked during a spoken reply sends its prompt into a connected session that takes typed text, and stays disabled while the session cannot ([@okisdev](https://github.com/okisdev))

- [#8134](https://github.com/assistant-ui/assistant-ui/pull/8134) [`662b607`](https://github.com/assistant-ui/assistant-ui/commit/662b60797f99af130501b4244f1454fcbd929924) - fix(core): log a failed controlled `threadId` switch in `useRemoteThreadListRuntime` instead of dropping it, as the `RemoteThreadList` client already does ([@samdickson22](https://github.com/samdickson22))

- [#8102](https://github.com/assistant-ui/assistant-ui/pull/8102) [`f270950`](https://github.com/assistant-ui/assistant-ui/commit/f270950697a3cd50af3525eb1ee5ea876960493d) - fix: reject archiving, deleting or detaching the thread the user is in when its first `initialize()` fails, instead of looping forever and freezing the tab ([@samdickson22](https://github.com/samdickson22))

- [#7887](https://github.com/assistant-ui/assistant-ui/pull/7887) [`84cdbb0`](https://github.com/assistant-ui/assistant-ui/commit/84cdbb06c8ceb5e70cd0f838c0bcf39b629194a6) - fix: key each rendered suggestion by its content instead of its array index, so removing or reordering a suggestion no longer displays a removed suggestion's component state against a surviving one ([@Kinfe123](https://github.com/Kinfe123))

- [#7618](https://github.com/assistant-ui/assistant-ui/pull/7618) [`92e991a`](https://github.com/assistant-ui/assistant-ui/commit/92e991a03d319112cf8670472c4bcaad990954fb) - fix: render numeric and nested-array generative UI children ([@Kinfe123](https://github.com/Kinfe123))
  
  `GenerativeUINode` now also accepts `number` and `readonly GenerativeUINode[]`. Code that narrows the union exhaustively needs cases for the new members; component `children` remains a `readonly GenerativeUINode[]`.

- [#7729](https://github.com/assistant-ui/assistant-ui/pull/7729) [`534e11f`](https://github.com/assistant-ui/assistant-ui/commit/534e11fa22102cd7c1c94ff6850742796cd37fa1) - fix: ignore malformed AssistantFrame messages ([@Kinfe123](https://github.com/Kinfe123))

- [#7835](https://github.com/assistant-ui/assistant-ui/pull/7835) [`9da3697`](https://github.com/assistant-ui/assistant-ui/commit/9da3697fcf98b60acdb347064e533e5cd438d7ec) - feat: let a tool approval question declare that it accepts a dismissal ([@okisdev](https://github.com/okisdev))
  
  `ToolCallMessagePart.approval` gains an optional request field, `dismissible`. a question (`display: "select"` or `"text"`) offers no refusal by default, because the kit never fabricates one the host did not ask for; a host that records a dismissal sets `dismissible: true` and the default tool fallback renders a Dismiss control that sends `{ approved: false }` with no answer attached. the fallback also submits a text answer as typed, an empty one included, instead of gating Send on visible text; a host that cannot record an empty answer rejects the response and the controls come back with its error.
  
  `@assistant-ui/react-pi` projects Pi `select`, `input` and `editor` requests as dismissible, since Pi resolves a cancelled request with `undefined` and the runtime already maps `approved: false` to that dismissal. `@assistant-ui/ai-sdk` reads `dismissible` from the `approvalDescriptor` like the other request fields.

- [#8065](https://github.com/assistant-ui/assistant-ui/pull/8065) [`2caacad`](https://github.com/assistant-ui/assistant-ui/commit/2caacadf195a30efe04aaff8b46679ad99e70e74) - feat: a tool UI can record what the user did on its tool call with `unstable_recordInteraction`, kept on the part as `unstable_interactions` and stored in cloud history; the answer to a human input request is recorded once the runtime accepts it, the local runtime persists records and keeps them out of model input, external stores receive them through `unstable_onRecordToolInteraction`, and readonly threads ignore them ([@okisdev](https://github.com/okisdev))

- [#7908](https://github.com/assistant-ui/assistant-ui/pull/7908) [`e525f14`](https://github.com/assistant-ui/assistant-ui/commit/e525f14b0bd7acbd1f3b4d268aa21d175afa9a94) - fix: carry a tool result's `modelContent` across the data-stream wire and aui/v0 persistence ([@Kinfe123](https://github.com/Kinfe123))
  
  The data-stream encoder dropped `modelContent` from the tool result frame and the aui/v0 cloud encoder dropped it from the stored tool-call part, so a tool that returned a large UI blob plus a short model summary sent the blob to the model, and a reloaded cloud thread disagreed with the localStorage boundary, which kept the field.

- [#8118](https://github.com/assistant-ui/assistant-ui/pull/8118) [`c171588`](https://github.com/assistant-ui/assistant-ui/commit/c171588840f8c8a566e1e92d790e3a0a90492b1e) - fix(core): cancelling an assistant transport run after its response body was fully received calls `onCancel` and clears the queued commands, instead of leaving them pending and sending them with the next run ([@samdickson22](https://github.com/samdickson22))

- [#8128](https://github.com/assistant-ui/assistant-ui/pull/8128) [`a5c9c5a`](https://github.com/assistant-ui/assistant-ui/commit/a5c9c5a2c7f8ed260708d619a39574b4c8a7387b) - fix(core): an assistant transport request no longer carries the `parentId` of a message that a cancel or a failed run discarded ([@samdickson22](https://github.com/samdickson22))

- [#7942](https://github.com/assistant-ui/assistant-ui/pull/7942) [`d9e4086`](https://github.com/assistant-ui/assistant-ui/commit/d9e40866d6fc5b652b7001febc7b1e73b2aee5c2) - fix: drop a voice transcript or typed turn whose thread runtime is replaced or unmounted before it commits. one held for a pending history load no longer waits forever, so a typed turn's `append` resolves, and a typed turn still sending is no longer written to the replaced runtime's history or handed to its `onVoiceTranscript` ([@okisdev](https://github.com/okisdev))

- [#7790](https://github.com/assistant-ui/assistant-ui/pull/7790) [`89c0f55`](https://github.com/assistant-ui/assistant-ui/commit/89c0f55488006f47555826f6e9832f793d8e04d4) - fix: hold a voice transcript or typed turn until a pending thread history load settles, so it is committed onto the loaded thread instead of a branch the import leaves behind. A thread switched before the load ends drops the waiting message rather than committing it under the wrong thread ([@spark-328](https://github.com/spark-328))

- [#7777](https://github.com/assistant-ui/assistant-ui/pull/7777) [`c51ba8f`](https://github.com/assistant-ui/assistant-ui/commit/c51ba8fb3014375ae62784084aaefe3ecc6d72fa) - feat(core): let typed text enter a connected voice session through `sendText` ([@okisdev](https://github.com/okisdev))
  
  a `RealtimeVoiceAdapter.Session` (and the `VoiceSessionControls` returned to `createVoiceSession`) can implement `sendText(text)`. while a running session takes typed text, `VoiceSessionState.canSendText` is true, the thread composer can send, and `thread.append` with a plain text user message hands the text to the session and commits it once as a typed turn (no `metadata.modality`) through the same path as a finalized transcript: the local runtime writes it to the repository and history, an external store receives it through `onVoiceTranscript`. the session must not echo the typed text through `onTranscript`. a session without `sendText` keeps rejecting typed sends as before. while a session is connected the send button and the Enter key follow `canSend` alone, so a reply being spoken no longer blocks them. the ai-sdk runtime keeps the message's own modality when it persists a voice session message, so a typed turn is no longer marked as spoken.

- [#8027](https://github.com/assistant-ui/assistant-ui/pull/8027) [`e6aa5df`](https://github.com/assistant-ui/assistant-ui/commit/e6aa5df95ba06d11c7184fd2eb339bca90ce36d6) - fix: wait for an attachment that is still uploading before sending it ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`9619b42`](https://github.com/assistant-ui/assistant-ui/commit/9619b4207b96cad96ec649856454db2a937aea79), [`dcd43fd`](https://github.com/assistant-ui/assistant-ui/commit/dcd43fd08ea0194425ed9148e7ae0ce64a1e67d5), [`e046327`](https://github.com/assistant-ui/assistant-ui/commit/e04632746cee8bc3fbc29b58cf23df4e12b12990), [`e525f14`](https://github.com/assistant-ui/assistant-ui/commit/e525f14b0bd7acbd1f3b4d268aa21d175afa9a94), [`4b069f9`](https://github.com/assistant-ui/assistant-ui/commit/4b069f90fbcb58953ebc7b9c4becca0bf4607842)]:
  - assistant-stream@0.3.45

## 0.3.20

### Patch Changes

- [#7530](https://github.com/assistant-ui/assistant-ui/pull/7530) [`43b587d`](https://github.com/assistant-ui/assistant-ui/commit/43b587d9bc15adf624437950c270e50b749602d0) - feat: voice transcripts persist into the useChat messages through onVoiceTranscript. the external message converter keeps a voice transcript as its own message instead of joining it into the neighbouring assistant message, and the history adapter stores a transcript as it lands instead of waiting for the next text run ([@okisdev](https://github.com/okisdev))

- [#7089](https://github.com/assistant-ui/assistant-ui/pull/7089) [`5428610`](https://github.com/assistant-ui/assistant-ui/commit/5428610760ed57e90577fddd459ca9f86adc397b) - fix: publish `cancelRun`'s message rollback as it happens, so rendering right after a cancel no longer throws "Entry not available in the store" ([@Kinfe123](https://github.com/Kinfe123))

- [#7700](https://github.com/assistant-ui/assistant-ui/pull/7700) [`ddb7201`](https://github.com/assistant-ui/assistant-ui/commit/ddb720192d22a7b97572318eb527e5e55d62c413) - fix: keep a cloud aui/v0 thread loadable when one stored row is malformed. an unreadable part, attachment or nested tool call message is dropped on its own, a row that does not hold a message at all is dropped together with the thread below it, and nesting is bounded so a deeply nested row cannot overflow the stack ([@okisdev](https://github.com/okisdev))

- [#7493](https://github.com/assistant-ui/assistant-ui/pull/7493) [`c046153`](https://github.com/assistant-ui/assistant-ui/commit/c046153b0cd5e0e6f9c3e894722b707efc559ffc) - fix(core): preserve tool result modelContent and stored artifact in addToolResult ([@Kinfe123](https://github.com/Kinfe123))
  
  `MessagePartRuntime.addToolResult` dropped a `ToolResponse`'s `modelContent`, so the model-facing content a client-side tool returned never reached the runtime — every runtime read through the public API lost it, while the external-store and assistant-transport paths already forwarded it. It now forwards `modelContent`. `LocalThreadRuntimeCore.addToolResult` also never stored `modelContent` and spread `artifact` unconditionally, so a later result that omitted the artifact overwrote a stored one with `undefined`. It now stores `modelContent` and only overrides `artifact`/`modelContent` when they are supplied.

- [#7544](https://github.com/assistant-ui/assistant-ui/pull/7544) [`4788b61`](https://github.com/assistant-ui/assistant-ui/commit/4788b61eb9f6e9b8481e3b85348a95ea8ad7c4ba) - fix: accept explicitly undefined optional metadata on user and system thread messages, so a `ThreadUserMessage` or `ThreadSystemMessage` value is assignable to `ThreadMessage` under `exactOptionalPropertyTypes` ([@okisdev](https://github.com/okisdev))

- [#7709](https://github.com/assistant-ui/assistant-ui/pull/7709) [`2caa1ce`](https://github.com/assistant-ui/assistant-ui/commit/2caa1cebe9ef7db666496e6d109813caee708ee4) - feat: message feedback accepts an optional comment and Assistant Cloud stores it ([@okisdev](https://github.com/okisdev))

- [#7684](https://github.com/assistant-ui/assistant-ui/pull/7684) [`bd77c46`](https://github.com/assistant-ui/assistant-ui/commit/bd77c46263d295d3fca6a57de37b44614189d689) - fix: quote and escape filenames in text attachment wrappers ([@Kinfe123](https://github.com/Kinfe123))

- [#7458](https://github.com/assistant-ui/assistant-ui/pull/7458) [`4e08ba6`](https://github.com/assistant-ui/assistant-ui/commit/4e08ba680a4adb66fb39043d93f46377be0f861a) - fix: Generative UI rendering no longer throws when a node's `children` is not an array; a string or node renders as the only child, and any other value is skipped with the malformed-node warning. ([@rupic-app](https://github.com/apps/rupic-app))

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7634](https://github.com/assistant-ui/assistant-ui/pull/7634) [`50d65c0`](https://github.com/assistant-ui/assistant-ui/commit/50d65c04a37255111206d038b9dfb34d3e0ba6e4) - fix: commit remote thread runtimes before the layout effects of `AssistantRuntimeProvider`'s children, so a layout effect there can update a thread on its first render. effects inside a `useRemoteThreadListRuntime` runtime hook now run before paint instead of after it. ([@okisdev](https://github.com/okisdev))

- [#7452](https://github.com/assistant-ui/assistant-ui/pull/7452) [`bc84250`](https://github.com/assistant-ui/assistant-ui/commit/bc842502b68a0dcc4c3728e6f6ea542e5a9bcbc5) - fix: preserve voice modality when loading local storage history ([@rupic-app](https://github.com/apps/rupic-app))

- [#7521](https://github.com/assistant-ui/assistant-ui/pull/7521) [`f513bc7`](https://github.com/assistant-ui/assistant-ui/commit/f513bc7cbdede455e81652004b8142c05e323353) - fix(core): keep the steer lane for implicit sends made during back-to-back queued runs ([@Kinfe123](https://github.com/Kinfe123))

- [#7635](https://github.com/assistant-ui/assistant-ui/pull/7635) [`b712ee8`](https://github.com/assistant-ui/assistant-ui/commit/b712ee83bde9a89fce2812968f951a5742d757b9) - fix: publish runtime hook changes from `useRemoteThreadListRuntime` in the layout phase, so a run that settles mid-commit reads the current callbacks. the hosted thread runtime now re-renders synchronously before paint when the hook changes, instead of in a later render. ([@okisdev](https://github.com/okisdev))

- [#7623](https://github.com/assistant-ui/assistant-ui/pull/7623) [`e02bf06`](https://github.com/assistant-ui/assistant-ui/commit/e02bf06e88c76e21ba3f303559d65269010c0269) - fix: preserve local message feedback when no feedback adapter is configured ([@Kinfe123](https://github.com/Kinfe123))

- [#7474](https://github.com/assistant-ui/assistant-ui/pull/7474) [`44248e0`](https://github.com/assistant-ui/assistant-ui/commit/44248e03036ffd89c3a278041f8715dbc3f1b587) - feat: voice transcripts persist as ordinary messages on the local runtime and reach external store hosts through onVoiceTranscript; a text send while a voice session is connected is rejected ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`562e495`](https://github.com/assistant-ui/assistant-ui/commit/562e495139605d5279e9bd39abc223ef52b79a94), [`99c9988`](https://github.com/assistant-ui/assistant-ui/commit/99c9988951b5c469b2706bc3c85116a65660836a), [`37a5a95`](https://github.com/assistant-ui/assistant-ui/commit/37a5a955d4d51a1b7013232a358e5e7461879d28), [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc), [`408d5f4`](https://github.com/assistant-ui/assistant-ui/commit/408d5f43a69baa9df723b395eaafba7a501f8884), [`70b633f`](https://github.com/assistant-ui/assistant-ui/commit/70b633f378deff6c693f2720ceb9cbb5b8677d8c)]:
  - assistant-stream@0.3.44

## 0.3.19

### Patch Changes

- [#7414](https://github.com/assistant-ui/assistant-ui/pull/7414) [`00cff0b`](https://github.com/assistant-ui/assistant-ui/commit/00cff0bc9c475e2acc6cb258b5f96c28eb3292a2) - feat: add an opt-in cache to `convertExternalMessages` so a source message that has not changed keeps its `ThreadMessage` object across calls (`createExternalMessageConversionCache`, exported as `unstable_createExternalMessageConversionCache` from react and react-native); react-langchain uses it for subagent transcripts, so a streamed token no longer rebuilds every message of the nested transcript ([@rupic-app](https://github.com/apps/rupic-app))

- [#7222](https://github.com/assistant-ui/assistant-ui/pull/7222) [`b821506`](https://github.com/assistant-ui/assistant-ui/commit/b82150660dcf2ca6902b3b987c34440a2ff0af46) - fix: isolate thread ID change callback errors from completed switches ([@Kinfe123](https://github.com/Kinfe123))

- [#7227](https://github.com/assistant-ui/assistant-ui/pull/7227) [`c41d93a`](https://github.com/assistant-ui/assistant-ui/commit/c41d93a84231a54256e0e1fe6f64951603a039d7) - fix: reconnect subjects after an upstream cleanup error ([@Kinfe123](https://github.com/Kinfe123))

- [#7067](https://github.com/assistant-ui/assistant-ui/pull/7067) [`4cc817d`](https://github.com/assistant-ui/assistant-ui/commit/4cc817d4cb0d49c1704352845731b82f8591b623) - fix: exclude cleared attachments from a message when its upload finishes ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7239](https://github.com/assistant-ui/assistant-ui/pull/7239) [`4e5fde6`](https://github.com/assistant-ui/assistant-ui/commit/4e5fde6c2d09909c5b286fee098c9950615a26d3) - fix: report the error, error code and first token time of a run persisted in the `ai-sdk/v6` format; the runtime hands the cloud history adapter the thread message it persisted, whose status and timing complete a report the stored message cannot carry. the failed message's status error is now the `AssistantError` shape (`{ code, message }`, the code being the AI SDK error's `code` or its name) instead of the message string, and `first_token_ms` reads `firstTokenTime` as the duration the runtime records instead of subtracting the stream start, which also repairs the `aui/v0` path ([@okisdev](https://github.com/okisdev))

- [#7234](https://github.com/assistant-ui/assistant-ui/pull/7234) [`e54bf9a`](https://github.com/assistant-ui/assistant-ui/commit/e54bf9aacd73a2431e3194aaced86dfdff67ed2d) - refactor: the cloud history adapter reports runs and engagement events through `assistant-cloud`'s reporters and reads AI SDK runs through `assistant-cloud/ai-sdk`; steps are now reported for a run with a single step as well, an error is reported once per run, a stored `ai-sdk/v6` run that produced tool calls without text reads completed instead of incomplete, and a run whose message carries a cancelled, length or content filter finish reports incomplete instead of completed ([@okisdev](https://github.com/okisdev))

- [#7310](https://github.com/assistant-ui/assistant-ui/pull/7310) [`3cd7700`](https://github.com/assistant-ui/assistant-ui/commit/3cd77005ede1d8e3a30345991e6567e28bd8e75f) - fix: preserve cloud message parts and track tool approvals ([@okisdev](https://github.com/okisdev))

- [#7330](https://github.com/assistant-ui/assistant-ui/pull/7330) [`5fb3235`](https://github.com/assistant-ui/assistant-ui/commit/5fb3235b68a96dc02695aeb28f7d5720ec893302) - fix: attempt every pending attachment removal during reset and clearAttachments even when an adapter throws synchronously. ([@Kinfe123](https://github.com/Kinfe123))

- [#7305](https://github.com/assistant-ui/assistant-ui/pull/7305) [`83ede73`](https://github.com/assistant-ui/assistant-ui/commit/83ede73e8d3f0eadcb3969fae62d41fb7f253f1b) - fix: preserve the complete interim dictation transcript and clear retracted browser results without duplicating finalized words. ([@Kinfe123](https://github.com/Kinfe123))

- [#7312](https://github.com/assistant-ui/assistant-ui/pull/7312) [`49ee689`](https://github.com/assistant-ui/assistant-ui/commit/49ee689f7ec5540aabc38f293090901f246978a9) - fix: disable the reload, edit and branch switching primitives when the runtime does not expose the capability, instead of throwing when they are pressed ([@okisdev](https://github.com/okisdev))

- [#7312](https://github.com/assistant-ui/assistant-ui/pull/7312) [`49ee689`](https://github.com/assistant-ui/assistant-ui/commit/49ee689f7ec5540aabc38f293090901f246978a9) - fix: keep restored resolved tool calls historical when snapshots change ([@okisdev](https://github.com/okisdev))

- [#7326](https://github.com/assistant-ui/assistant-ui/pull/7326) [`a8e0ff7`](https://github.com/assistant-ui/assistant-ui/commit/a8e0ff741611714aa56b9917439b4f603715723f) - fix: prevent ended speech handles from cancelling newer playback ([@Kinfe123](https://github.com/Kinfe123))

- [#7195](https://github.com/assistant-ui/assistant-ui/pull/7195) [`050d915`](https://github.com/assistant-ui/assistant-ui/commit/050d915daa2caf4d791f7254a8e42d31fc59e6da) - fix: preserve prototype-named fields in interactable updates and snapshots ([@Kinfe123](https://github.com/Kinfe123))

- [#7232](https://github.com/assistant-ui/assistant-ui/pull/7232) [`d49ff90`](https://github.com/assistant-ui/assistant-ui/commit/d49ff906869981c4d2f3f2443089bf0b2f4a3c42) - fix: refresh interactable schemas after configuration changes ([@Kinfe123](https://github.com/Kinfe123))

- [#7219](https://github.com/assistant-ui/assistant-ui/pull/7219) [`e7bdef5`](https://github.com/assistant-ui/assistant-ui/commit/e7bdef5df7201663f2d5c269d035ab3643cacde7) - fix: cancel cloud attachment uploads when the attachment is removed ([@Kinfe123](https://github.com/Kinfe123))

- [#7354](https://github.com/assistant-ui/assistant-ui/pull/7354) [`69cbf47`](https://github.com/assistant-ui/assistant-ui/commit/69cbf47bfa24d1d588cdb7461c42b2f9887075e3) - feat: expose per-status counts on grouped parts and route tool calls by name in groupPartByType ([@okisdev](https://github.com/okisdev))

- [#7444](https://github.com/assistant-ui/assistant-ui/pull/7444) [`be818db`](https://github.com/assistant-ui/assistant-ui/commit/be818db8e1cc97c3398948e5b4ae5ae8e70c672f) - fix: keep local storage threads loadable when a stored message holds a malformed part, attachment, or nested tool call message; the unreadable entry is dropped and the rest of the message and its descendants still load. ([@okisdev](https://github.com/okisdev))

- [#7356](https://github.com/assistant-ui/assistant-ui/pull/7356) [`ff1c692`](https://github.com/assistant-ui/assistant-ui/commit/ff1c692d67eda7e07878b2a8d7cc2bf1b3d90476) - feat: keep a message running while a tool call's nested conversation is still streaming, and report it on the nested thread ([@okisdev](https://github.com/okisdev))

- [#7154](https://github.com/assistant-ui/assistant-ui/pull/7154) [`b4b0081`](https://github.com/assistant-ui/assistant-ui/commit/b4b00813ef30a37c36df3fd8acf3be0a5cbd498c) - fix: avoid repeated scans while joining external message parts ([@Kinfe123](https://github.com/Kinfe123))

- [#7233](https://github.com/assistant-ui/assistant-ui/pull/7233) [`6b29e7d`](https://github.com/assistant-ui/assistant-ui/commit/6b29e7de829bef7e51297d3d66cd9e97175f3fc5) - fix: preserve data renderers whose names match object prototype properties ([@Kinfe123](https://github.com/Kinfe123))

- [#7188](https://github.com/assistant-ui/assistant-ui/pull/7188) [`ab97a41`](https://github.com/assistant-ui/assistant-ui/commit/ab97a410a4f67e097ddcb186e12fd4a637790876) - fix: restore and pause queued messages after synchronous dispatch failures ([@Kinfe123](https://github.com/Kinfe123))
  
  Failed work is retried before later sends. The next explicit send resumes draining; editing or removing an item does not resume a paused queue. Work already accepted by a driver is not restored, and a failed move returns its item to the original position.

- [#7184](https://github.com/assistant-ui/assistant-ui/pull/7184) [`8530b17`](https://github.com/assistant-ui/assistant-ui/commit/8530b17b8aee50413c5cbbe628832ad039a6d584) - fix: avoid leaking a frame host message listener when initialization fails ([@Kinfe123](https://github.com/Kinfe123))

- [#7236](https://github.com/assistant-ui/assistant-ui/pull/7236) [`063b9ec`](https://github.com/assistant-ui/assistant-ui/commit/063b9ec8c92098c51b6924d49b1a6c3cc80eec45) - feat: register the package as an integration on the `assistant-cloud` client so the cloud can tell which packages talk to a project ([@okisdev](https://github.com/okisdev))

- [#7185](https://github.com/assistant-ui/assistant-ui/pull/7185) [`2c22f5d`](https://github.com/assistant-ui/assistant-ui/commit/2c22f5d7fdeb45f10891a0ab2457d046ace668fa) - fix: settle pending frame tool calls when cancellation fails ([@Kinfe123](https://github.com/Kinfe123))

- [#7345](https://github.com/assistant-ui/assistant-ui/pull/7345) [`d7aa090`](https://github.com/assistant-ui/assistant-ui/commit/d7aa090819e7f36c04e9fe5ecdc60651b52c83a5) - fix: finalize cancelled iterators once, skip finalizing naturally exhausted sources, and release abort listeners when stream opening or reads settle. ([@Kinfe123](https://github.com/Kinfe123))

- [#7339](https://github.com/assistant-ui/assistant-ui/pull/7339) [`7af9101`](https://github.com/assistant-ui/assistant-ui/commit/7af910126ecf03c68a9870917363f264c3ac14fa) - fix: send data URL image attachments as inline ADK data and resolve wildcard image types ([@Kinfe123](https://github.com/Kinfe123))

- [#7324](https://github.com/assistant-ui/assistant-ui/pull/7324) [`63ae5b8`](https://github.com/assistant-ui/assistant-ui/commit/63ae5b8917898f7403bee81b439f2dc9c574976d) - fix: release completed local speech subscriptions and ignore callbacks from replaced utterances ([@Kinfe123](https://github.com/Kinfe123))

- [#7163](https://github.com/assistant-ui/assistant-ui/pull/7163) [`97bd4b3`](https://github.com/assistant-ui/assistant-ui/commit/97bd4b39fce83163354c9ec8d9d4fb2c9bd1aac7) - fix: preserve component state when stable message IDs move ([@Kinfe123](https://github.com/Kinfe123))

- [#7228](https://github.com/assistant-ui/assistant-ui/pull/7228) [`e63d2e4`](https://github.com/assistant-ui/assistant-ui/commit/e63d2e440239a8b9add59c74cfa2044567f0b362) - fix: finish realtime voice cleanup after adapter errors ([@Kinfe123](https://github.com/Kinfe123))

- [#7359](https://github.com/assistant-ui/assistant-ui/pull/7359) [`75b3bd3`](https://github.com/assistant-ui/assistant-ui/commit/75b3bd36e0d580a32d35e15a54ef2c42fb6ba61a) - feat: derive thread.tasks from tool calls that carry nested conversations, with a task scope ([@okisdev](https://github.com/okisdev))

- [#7229](https://github.com/assistant-ui/assistant-ui/pull/7229) [`06bdf1f`](https://github.com/assistant-ui/assistant-ui/commit/06bdf1f9e4d8796ff12b91379a4175625f3a75e8) - fix: finish dictation cleanup after adapter errors ([@Kinfe123](https://github.com/Kinfe123))

- [#7393](https://github.com/assistant-ui/assistant-ui/pull/7393) [`3cfddfd`](https://github.com/assistant-ui/assistant-ui/commit/3cfddfdc9282a87186a3a26b74558d6cf8cdc204) - fix: speak and feedback work on voice transcript messages, and edit fails with a clear error ([@okisdev](https://github.com/okisdev))

- [#7351](https://github.com/assistant-ui/assistant-ui/pull/7351) [`f6b7ba9`](https://github.com/assistant-ui/assistant-ui/commit/f6b7ba98cbd88154e5e7b8e51de5729d2b950c4e) - feat: mark voice transcript messages with metadata.modality ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`628df88`](https://github.com/assistant-ui/assistant-ui/commit/628df887b9cfc9e0381cf53139a32dd0e75bbc67), [`ed77e95`](https://github.com/assistant-ui/assistant-ui/commit/ed77e956811a161243e6c9faf13320846db30a8a), [`f6f52cd`](https://github.com/assistant-ui/assistant-ui/commit/f6f52cde1814bac7bca41c5da163bb50021921ff), [`790217b`](https://github.com/assistant-ui/assistant-ui/commit/790217b85d9130116ac1a06c46a7902a2552ed07), [`dacfcec`](https://github.com/assistant-ui/assistant-ui/commit/dacfcecf633340250e38f6055eeea3c9e01a978d), [`c0d6150`](https://github.com/assistant-ui/assistant-ui/commit/c0d615046cbbbdfee1a183428f51e9c547564a8c), [`275eeb9`](https://github.com/assistant-ui/assistant-ui/commit/275eeb91d0be1d43e98b7b48a53a9609e87419c4), [`e57c33f`](https://github.com/assistant-ui/assistant-ui/commit/e57c33f956b28d1c504ea6a1eadbc9e3092e4931), [`e533f6b`](https://github.com/assistant-ui/assistant-ui/commit/e533f6b2790d4f8ffcc75c256d3753c95f801a9e), [`28691a5`](https://github.com/assistant-ui/assistant-ui/commit/28691a5ef6f7f0a333fa910220f29b0b2a0fae8c)]:
  - assistant-stream@0.3.43

## 0.3.18

### Patch Changes

- [#6979](https://github.com/assistant-ui/assistant-ui/pull/6979) [`a360dda`](https://github.com/assistant-ui/assistant-ui/commit/a360ddaa0b3e5806a92172cfa58e0490b81e65e3) - fix: keep an explicit null parent when a thread appends a message ([@ephraimduncan](https://github.com/ephraimduncan))
  
  An explicit `parentId: null` selects a root branch instead of the current tail. This also applies to AG-UI steering and the tap `ExternalThread` client.
  
  For AG-UI, this includes a normalized `AppendMessage` with `parentId: null` passed to `steerAway` or `useAgUiSteerAway`. Such a message starts a root branch. To continue the current branch, omit `parentId` or pass `undefined`.
  
  On a nonempty `useExternalStoreRuntime` thread, an explicit null parent calls `onEdit` instead of `onNew`. Without `onEdit`, the runtime reports that it cannot edit messages. To append at the current tail, omit `parentId` or pass `undefined`.
  
  The tap `ExternalThread` client instead passes the null parent straight to `onNew`. Its `thread.append` has no `onEdit` route, so the host owns what a root append means there.

- [#6933](https://github.com/assistant-ui/assistant-ui/pull/6933) [`931b808`](https://github.com/assistant-ui/assistant-ui/commit/931b8084b56d02406076b15fdd87e48478218db8) - fix: abort superseded Google ADK streams even when interactive cancellation is disabled. ([@Kinfe123](https://github.com/Kinfe123))

- [#6974](https://github.com/assistant-ui/assistant-ui/pull/6974) [`57ce984`](https://github.com/assistant-ui/assistant-ui/commit/57ce984e029bfb131dd03bb03e4567837c520211) - fix: preserve selected remote thread runtimes when raced slots collapse ([@Kinfe123](https://github.com/Kinfe123))

- [#7090](https://github.com/assistant-ui/assistant-ui/pull/7090) [`0ab9b12`](https://github.com/assistant-ui/assistant-ui/commit/0ab9b120bc534edf1c08b1fea103798be941222c) - fix: notify every remote thread lifecycle subscriber ([@Kinfe123](https://github.com/Kinfe123))

- [#7183](https://github.com/assistant-ui/assistant-ui/pull/7183) [`93d1526`](https://github.com/assistant-ui/assistant-ui/commit/93d1526888085b49c67ef6610dcd772e333fd2fc) - fix: complete context provider cleanup when unsubscribe throws ([@Kinfe123](https://github.com/Kinfe123))

- [#7165](https://github.com/assistant-ui/assistant-ui/pull/7165) [`0b1c5a1`](https://github.com/assistant-ui/assistant-ui/commit/0b1c5a12c2caa8b25b02a8cd64323e730a8bc2df) - fix: release frame tool request resources when sending the request fails ([@Kinfe123](https://github.com/Kinfe123))

- [#6981](https://github.com/assistant-ui/assistant-ui/pull/6981) [`7f6e012`](https://github.com/assistant-ui/assistant-ui/commit/7f6e0128848410419fe610aa6b6dbfacdd00a1c7) - fix: keep discarded composer text out of dictation results after reset ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7115](https://github.com/assistant-ui/assistant-ui/pull/7115) [`4767a92`](https://github.com/assistant-ui/assistant-ui/commit/4767a923d818cc2a4a7b0e50ce12d2abbe83bccb) - feat: align the cloud SDK with Assistant Cloud 0.2 ([@okisdev](https://github.com/okisdev))
  
  <!-- caret-break: intended -->
  
  - run reports now carry `provider`, `outcome_type` (`aborted`, `disconnected`, `length`, `content_filter`), `error_code` and `error`, `message_id`, `first_token_ms`, `duration_ms`, a `finish_reason` per step from `useCloudChat` and `trace_id`, plus `environment`, `release` and `tags` from the `telemetry` config; one `createRunReport` builder in `assistant-cloud` assembles the body for the assistant-ui runtime and for `@assistant-ui/cloud-ai-sdk`, and `provider_type` and `metadata` stay on the wire for older self hosted clouds
  - `assistant-cloud/telemetry` (server side): `createAssistantCloudTraceExporter`, `createAssistantCloudSpanProcessor`, `assistantCloudTraceMetadata` and `withAssistantCloudTraceMetadata` send AI SDK GenAI spans to `POST /v1/traces` and hand the trace id to the browser, so a client report and its server spans merge into one run; the OpenTelemetry packages are optional peers of the subpath only
  - engagement events: sends, edits, stops, regenerates, copies, branch switches, suggestions, attachments, thread switches, speech, voice and shown errors are batched to `POST /v1/events` without any message content; `telemetry.events: false` opts out
  - `cloud.scores.create` for custom scores, and message feedback through `useCloudChat().feedback` next to the assistant-ui `FeedbackAdapter`
  - `cloud.files.generatePresignedDownloadUrl` and the object `key` on upload responses
  - `CloudAPIError.code` and `details`, including `plan_limit_reached` on a 402
  - `@assistant-ui/core` requires `assistant-cloud@^0.2.0`, and its store emits the composer, message and thread events the engagement reporter reads

- [#6815](https://github.com/assistant-ui/assistant-ui/pull/6815) [`c9e03ef`](https://github.com/assistant-ui/assistant-ui/commit/c9e03ef26ac03f8300b29d5a3a562284b72794f2) - feat: submit feedback for cloud-persisted thread messages ([@okisdev](https://github.com/okisdev))

- [#6987](https://github.com/assistant-ui/assistant-ui/pull/6987) [`b8c5e68`](https://github.com/assistant-ui/assistant-ui/commit/b8c5e68298a81ff6c9c99b504bc57479c5dd4f05) - fix: compare arrays with indexed loops so sparse-array holes cannot read as equal; a sparse suggestions list now compacts to a dense one before it reaches the per-suggestion lookup ([@Kinfe123](https://github.com/Kinfe123))

- [#7062](https://github.com/assistant-ui/assistant-ui/pull/7062) [`571cd7c`](https://github.com/assistant-ui/assistant-ui/commit/571cd7c673130d896692f15257037a777711df44) - fix: complete assistant voice messages when the first transcript is final ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7010](https://github.com/assistant-ui/assistant-ui/pull/7010) [`a19db37`](https://github.com/assistant-ui/assistant-ui/commit/a19db37dd2f973e7fc481ff6c5f86c7f4b889c72) - fix: keep the selected head aligned when relinking a message ([@rupic-app](https://github.com/apps/rupic-app))

- [#6895](https://github.com/assistant-ui/assistant-ui/pull/6895) [`18c12e6`](https://github.com/assistant-ui/assistant-ui/commit/18c12e6050f23890a16fdefd808c9f42cfdca7d1) - fix: use the original file to select the adapter for attachment removal when contentType is absent ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6911](https://github.com/assistant-ui/assistant-ui/pull/6911) [`0d09f05`](https://github.com/assistant-ui/assistant-ui/commit/0d09f051c7745c27fb5e572fb7543d9689bd9ab1) - Handle prototype-named tool and remote thread keys safely. ([@rupic-app](https://github.com/apps/rupic-app))

- [#7145](https://github.com/assistant-ui/assistant-ui/pull/7145) [`ddb7503`](https://github.com/assistant-ui/assistant-ui/commit/ddb7503755496e1eba7511a257b72a25f83e09d7) - fix: speed up large interactable array updates with indexed ID matching ([@Kinfe123](https://github.com/Kinfe123))

- [#6875](https://github.com/assistant-ui/assistant-ui/pull/6875) [`73b24d5`](https://github.com/assistant-ui/assistant-ui/commit/73b24d54ee6d753682508c8e7d8911e82ddde797) - fix: keep separate tool calls when their IDs are absent ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6880](https://github.com/assistant-ui/assistant-ui/pull/6880) [`2c1e65e`](https://github.com/assistant-ui/assistant-ui/commit/2c1e65eb61c8eada5431b168782ab69de0e71e36) - fix: match attachment extensions against the complete filename suffix, so `.tar.gz` accepts `backup.tar.gz` and `.png` rejects extensionless `png`. ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6980](https://github.com/assistant-ui/assistant-ui/pull/6980) [`d4fbb2a`](https://github.com/assistant-ui/assistant-ui/commit/d4fbb2ac71b67d635fdd8dc9eb801b9d3bfe0446) - fix: export parent messages before their children ([@ephraimduncan](https://github.com/ephraimduncan))
  
  a thread whose message was reparented (`addOrUpdateMessage` with a new parent) exported in map insertion order, so a parent could be emitted after its own child. importing that export threw `Parent message not found`, and consumers that resolve each item's parent as they walk the exported array (`exportExternalState`, the external-store `messageRepository` prop) attached messages to the wrong parent. the export now walks the tree in pre-order, which also emits siblings in branch order, so branch positions survive a round-trip.

- [#6978](https://github.com/assistant-ui/assistant-ui/pull/6978) [`a9efcfa`](https://github.com/assistant-ui/assistant-ui/commit/a9efcfacf386976f7d4ef0da37708de1f7d0d4e0) - fix: keep the selected nested branch when an ancestor is selected again ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7027](https://github.com/assistant-ui/assistant-ui/pull/7027) [`6c85699`](https://github.com/assistant-ui/assistant-ui/commit/6c85699526007e2febe3add80515af16ae84111f) - fix(core): cancel a thread's in-flight request when its runtime is torn down ([@okisdev](https://github.com/okisdev))
  
  each thread the remote thread list hosts now owns a destroy signal that aborts when its runtime is stopped or restarted, and `useChatRuntime` stops the chat on it. deleting or detaching a thread, replacing the thread list with one that drops it, or restarting its runtime now cancels the request that thread had in flight instead of leaving it streaming into a runtime nothing reads. hiding a thread under `<Activity mode="hidden">` is a soft unmount and keeps streaming.

- [#6930](https://github.com/assistant-ui/assistant-ui/pull/6930) [`4802e15`](https://github.com/assistant-ui/assistant-ui/commit/4802e150970e3f9234b47521d16a0d45881d034d) - fix: keep the initialization task on a new thread promoted to regular ([@rupic-app](https://github.com/apps/rupic-app))

- [#6920](https://github.com/assistant-ui/assistant-ui/pull/6920) [`071a879`](https://github.com/assistant-ui/assistant-ui/commit/071a879e9b03d28e092dfa35623dcbbc4ff107e3) - fix: preserve attachment removal errors in the tap composer ([@rupic-app](https://github.com/apps/rupic-app))

- [#7122](https://github.com/assistant-ui/assistant-ui/pull/7122) [`0529e2d`](https://github.com/assistant-ui/assistant-ui/commit/0529e2d53ddacca05ab722705529a0999119a6a8) - fix: report AssistantFrame tool results that cannot cross the frame boundary ([@Kinfe123](https://github.com/Kinfe123))

- [#7029](https://github.com/assistant-ui/assistant-ui/pull/7029) [`d777777`](https://github.com/assistant-ui/assistant-ui/commit/d77777776fc33ac01154c025733bfb4288c9c920) - fix: keep the existing thread title when title generation produces no text, and stop a streaming generation from briefly blanking it ([@rupic-app](https://github.com/apps/rupic-app))

- [#6824](https://github.com/assistant-ui/assistant-ui/pull/6824) [`5630967`](https://github.com/assistant-ui/assistant-ui/commit/563096726c1e97553699fb2bebb818bcf3d506de) - fix: preserve a manual thread rename that lands while automatic title generation is in flight. the rename is reasserted through the adapter once the generated run has persisted its own title, so the typed title survives on the server as well as in the list. ([@rupic-app](https://github.com/apps/rupic-app))

- [#7033](https://github.com/assistant-ui/assistant-ui/pull/7033) [`40f0978`](https://github.com/assistant-ui/assistant-ui/commit/40f0978744647043bac9089d63ab4a777d29d5ec) - fix(store): cancel in-flight work when the React host that owns it unmounts ([@okisdev](https://github.com/okisdev))
  
  a React-hosted client now carries a permanent teardown signal, so unmounting an `AuiProvider`, a `useAui(config)` host, or a `useRemoteThreadListRuntime` host cancels the requests it owned instead of leaving them streaming into a deleted tree. a hidden `<Activity>`, a Strict Mode replay, and a re-suspended boundary are soft and keep streaming.

- [#7002](https://github.com/assistant-ui/assistant-ui/pull/7002) [`ce22d18`](https://github.com/assistant-ui/assistant-ui/commit/ce22d18d89ba54b4b9e7b3e615a4ef86c61aca71) - fix: keep ancestor branch pointers current after relinking a message ([@rupic-app](https://github.com/apps/rupic-app))

- [#6982](https://github.com/assistant-ui/assistant-ui/pull/6982) [`9a882be`](https://github.com/assistant-ui/assistant-ui/commit/9a882be66285ff1b718911e2fb344e1475647d60) - fix: return the requested thread's metadata from getById when another thread is selected ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6928](https://github.com/assistant-ui/assistant-ui/pull/6928) [`73a1e76`](https://github.com/assistant-ui/assistant-ui/commit/73a1e76ec248a213c35071262d4de8a12684aaab) - fix: isolate external-store thread records from prototype-named ids ([@rupic-app](https://github.com/apps/rupic-app))

- [#6931](https://github.com/assistant-ui/assistant-ui/pull/6931) [`5febc06`](https://github.com/assistant-ui/assistant-ui/commit/5febc06a6af98ed4aa48eea8f7737d890bd35015) - refactor: adjust state during render where an effect only mirrored a prop ([@okisdev](https://github.com/okisdev))
  
  The composer trigger's keyboard and navigation resources, and the devtools panel and thread tab, reset their state during render instead of scheduling a second pass from an effect, so a prop change settles in one render. Effects that genuinely synchronize with an external system (a clock, a subscription catch-up, an async load, a registry write undone on unmount) keep their `setState`.

- [#7187](https://github.com/assistant-ui/assistant-ui/pull/7187) [`7ea4669`](https://github.com/assistant-ui/assistant-ui/commit/7ea4669741aa8e4c016588add137e28e3a7657b7) - fix: stop frame provider broadcasts after disposal ([@Kinfe123](https://github.com/Kinfe123))

- [#6964](https://github.com/assistant-ui/assistant-ui/pull/6964) [`a05828f`](https://github.com/assistant-ui/assistant-ui/commit/a05828f67001b3d7feceb2b94dab00b45d84ed0d) - fix: resolve run telemetry model IDs from per-step response metadata ([@okisdev](https://github.com/okisdev))

- [#6842](https://github.com/assistant-ui/assistant-ui/pull/6842) [`ef584ea`](https://github.com/assistant-ui/assistant-ui/commit/ef584ea623c851ba8a38e76b0a8929893a7d83f0) - fix(core): keep the thread list and report the error when a load fails. failed loads previously looked like an empty thread list; thread list state now exposes `loadError`, clears it when a later load starts, and in browsers retries a failed load once when the window comes back online or the document becomes visible again. React Native has neither event, so it keeps recovering through `reload()`. ([@okisdev](https://github.com/okisdev))

- [#6958](https://github.com/assistant-ui/assistant-ui/pull/6958) [`84b6ae2`](https://github.com/assistant-ui/assistant-ui/commit/84b6ae235e4726d252f9d6b21eedfb3290980480) - fix: Notify thread-list subscribers when only the loading state changes. ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6864](https://github.com/assistant-ui/assistant-ui/pull/6864) [`6f0d7af`](https://github.com/assistant-ui/assistant-ui/commit/6f0d7afb1dee5fe756c4c25d4829e901fd52e81f) - fix: defer remote thread deletion cleanup until persistence succeeds ([@Kinfe123](https://github.com/Kinfe123))

- [#7084](https://github.com/assistant-ui/assistant-ui/pull/7084) [`441168d`](https://github.com/assistant-ui/assistant-ui/commit/441168dd1a76b1c68e6b895d7951ed8183270ace) - fix: keep explicit title generations ordered after in-flight renames ([@Kinfe123](https://github.com/Kinfe123))

- [#7024](https://github.com/assistant-ui/assistant-ui/pull/7024) [`f756047`](https://github.com/assistant-ui/assistant-ui/commit/f7560475d9f9ec17d72684b5c5ff10b3f7cb0193) - fix: keep the server on the title that wins the ordering race ([@okisdev](https://github.com/okisdev))
  
  an automatic title generation persists its title server-side through its own run, so an explicit generation that superseded it locally could still be overwritten once the older run finished. the losing run now waits for the winner to persist its title and writes that title back, and a rename that outranks the winning generation is reasserted the same way.

- [#7157](https://github.com/assistant-ui/assistant-ui/pull/7157) [`306bed1`](https://github.com/assistant-ui/assistant-ui/commit/306bed1725efd8bfbbedfce45cb07bb98c0c2a03) - fix: preserve prototype-named tool UI registrations and argument statuses ([@Kinfe123](https://github.com/Kinfe123))

- [#6915](https://github.com/assistant-ui/assistant-ui/pull/6915) [`1f80dd0`](https://github.com/assistant-ui/assistant-ui/commit/1f80dd02fd40172d92d9f6de6f08ebeafa8a30a3) - fix: skip adapter cleanup for complete edit attachments ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`3bcd6db`](https://github.com/assistant-ui/assistant-ui/commit/3bcd6dbacd4ac0d13c30cf82b974e98aaa514ad9), [`a16b990`](https://github.com/assistant-ui/assistant-ui/commit/a16b9908d0a4ee74573ee94228b4d87aa4f977f8), [`253c80d`](https://github.com/assistant-ui/assistant-ui/commit/253c80de81d07ee556978d99e342f8bc1b57cb0a), [`e6158c8`](https://github.com/assistant-ui/assistant-ui/commit/e6158c8af3306f9af4af2fea8987ded698d6393e), [`623d5ff`](https://github.com/assistant-ui/assistant-ui/commit/623d5ff90ef93a892152f8f1219b0560ea124d97), [`07eeb54`](https://github.com/assistant-ui/assistant-ui/commit/07eeb54de16fed4b7a1afc7de0b2aa264c51a299), [`12c5447`](https://github.com/assistant-ui/assistant-ui/commit/12c54477a18b0ebd2b9cf397da1a1427704ea0c9), [`9b9d5e9`](https://github.com/assistant-ui/assistant-ui/commit/9b9d5e936395ce878464c9c50a75e8344aaeb067), [`afac9e0`](https://github.com/assistant-ui/assistant-ui/commit/afac9e02911f05684309087b4e2d9e0ee9b2bc1f), [`4cdcabb`](https://github.com/assistant-ui/assistant-ui/commit/4cdcabb1a914b48af214da59896fe3c716465321), [`23d2865`](https://github.com/assistant-ui/assistant-ui/commit/23d286573f68875ade98b2fd01ed3e36c0d629f4), [`b505555`](https://github.com/assistant-ui/assistant-ui/commit/b505555a7a8c98e09bdcb718dd74aaa48eb57bee), [`01fdd4b`](https://github.com/assistant-ui/assistant-ui/commit/01fdd4b204f4c3d2c151f7a0ac356706de5b923b), [`59a8251`](https://github.com/assistant-ui/assistant-ui/commit/59a825190f80f6036984650bc36c5aa260e7e332)]:
  - assistant-stream@0.3.42

## 0.3.17

### Patch Changes

- [#6723](https://github.com/assistant-ui/assistant-ui/pull/6723) [`8cc962e`](https://github.com/assistant-ui/assistant-ui/commit/8cc962e4bb33a5d144535373deb8792edd7f6921) - feat: let a tool approval request describe itself and report its outcome ([@okisdev](https://github.com/okisdev))
  
  an approval carries `prompt`, `display`, and `allowFreeform`, so a renderer can tell a question from a permission gate without reading provider metadata, and `ToolApprovalResponse` gains a `text` answer that resolves the request as answered rather than approved. `respondToToolApproval` now returns a promise that rejects when the runtime could not record the response, instead of the external-store runtime logging the rejection away, so a refused response leaves the request retryable.

- [#6539](https://github.com/assistant-ui/assistant-ui/pull/6539) [`2a31285`](https://github.com/assistant-ui/assistant-ui/commit/2a3128570eb52efc30d47c5aa1d7b16fd5e84cff) - fix: avoid duplicate external-store runtime publications ([@rupic-app](https://github.com/apps/rupic-app))

- [#6685](https://github.com/assistant-ui/assistant-ui/pull/6685) [`205acf5`](https://github.com/assistant-ui/assistant-ui/commit/205acf51e026f13a3e9b1755c2cda9a20677f72c) - refactor: walk the nested tool-call tree through one shared traversal ([@okisdev](https://github.com/okisdev))

- [#6678](https://github.com/assistant-ui/assistant-ui/pull/6678) [`740a573`](https://github.com/assistant-ui/assistant-ui/commit/740a5739c2da1363a43b5bde74dbefec1970b060) - fix: never execute a frontend tool on a tool call ADK resolves itself; a client-executed tool must be registered as a `LongRunningFunctionTool` on the agent ([@okisdev](https://github.com/okisdev))

- [#6498](https://github.com/assistant-ui/assistant-ui/pull/6498) [`65d449b`](https://github.com/assistant-ui/assistant-ui/commit/65d449bf225e190f308de00f85196420b72dc6d4) - feat: background thread bodies and a plain cloud adapter factory ([@okisdev](https://github.com/okisdev))
  
  RemoteThreadList gains a backgroundThreads mode that keeps every visited thread mounted: runs continue across switches, per-item isRunning is live, per-thread history and adapters mount once per body, and a freshly initialized thread generates its title. createCloudThreadListAdapter builds the assistant-cloud adapter without a hook call site so non-React hosts can construct it in plain code.

- [#6671](https://github.com/assistant-ui/assistant-ui/pull/6671) [`79283c5`](https://github.com/assistant-ui/assistant-ui/commit/79283c5ab5462d5a15d4f3ef6a079104ec74b605) - fix: report lifecycle events from background thread runtimes ([@rupic-app](https://github.com/apps/rupic-app))

- [#6645](https://github.com/assistant-ui/assistant-ui/pull/6645) [`9ec29e1`](https://github.com/assistant-ui/assistant-ui/commit/9ec29e1708564dcb9ad308f5d565ec2bef7cf6c6) - fix: report run start and end for threads a remote thread list keeps alive in the background ([@Kinfe123](https://github.com/Kinfe123))

- [#6702](https://github.com/assistant-ui/assistant-ui/pull/6702) [`14fc938`](https://github.com/assistant-ui/assistant-ui/commit/14fc93895e3e0c67f84b2722fa2b1180b0341cb3) - fix: cancel AssistantFrame tool calls when their provider is removed ([@Kinfe123](https://github.com/Kinfe123))

- [#6562](https://github.com/assistant-ui/assistant-ui/pull/6562) [`3f7af8b`](https://github.com/assistant-ui/assistant-ui/commit/3f7af8b2df9c62fee5e2cf0cc3871753dbb2814b) - fix: preserve composer queue item component identity after removals ([@Kinfe123](https://github.com/Kinfe123))

- [#6597](https://github.com/assistant-ui/assistant-ui/pull/6597) [`5511057`](https://github.com/assistant-ui/assistant-ui/commit/55110570389771b4b362d3ba502da8e329f4de70) - fix: preserve thread list item state when preceding threads are removed ([@Kinfe123](https://github.com/Kinfe123))

- [#6580](https://github.com/assistant-ui/assistant-ui/pull/6580) [`dc2cab3`](https://github.com/assistant-ui/assistant-ui/commit/dc2cab3aecc0466c6c2274974e42b3196e0763bc) - chore: stop hand-rolling the cloud adapter provider that the hosts synthesize ([@okisdev](https://github.com/okisdev))

- [#6587](https://github.com/assistant-ui/assistant-ui/pull/6587) [`d75944b`](https://github.com/assistant-ui/assistant-ui/commit/d75944b44ffb60cf853f3abdcb8620628fd35dbb) - fix: keep Cloud thread adapter options scoped to committed renders ([@Kinfe123](https://github.com/Kinfe123))

- [#6547](https://github.com/assistant-ui/assistant-ui/pull/6547) [`6bd1570`](https://github.com/assistant-ui/assistant-ui/commit/6bd157073f12006e5f8cdcb41d10735f6d93d6a7) - fix: drop zustand from core ([@okisdev](https://github.com/okisdev))
  
  core declared zustand as an optional peer while importing `create` and `useShallow` unconditionally. pnpm keys a package instance on its resolved peers, so two dependency branches landing on different zustand patches (5.0.14 under one, 5.0.15 under the other) produced two physical copies of core. React context is per copy, so a `RuntimeAdapterProvider` rendered by one copy was invisible to a runtime hook imported from the other: `unstable_Provider` supplied a `history` adapter, `useAISDKRuntime` read `undefined`, `withFormat()` never fired, and every thread loaded with no messages and no error.
  
  core no longer uses zustand at all, so the peer is gone rather than reclassified. the four internal stores now use `WritableSubscribable`, a mutable cell built on the existing `BaseSubscribable` and read through `useSubscribable`. the two `useShallow` call sites wrapped selectors passed to `useAuiState`, aui's own store, so they now use `useShallowSelector` from `@assistant-ui/store/internal`, which memoizes a selector against the `shallowEqual` that already lived there.
  
  `WritableSubscribable` reports a server snapshot and `useSubscribable` forwards one when the subscribable offers it, so the components reading these stores render under SSR the way the zustand hook did. Subscribables without one, including every existing runtime client, keep their current behaviour.
  
  `@assistant-ui/react-native` and `@assistant-ui/react-ink` declared zustand only to satisfy core's optional peer and never imported it, so they no longer declare it. `@assistant-ui/react` and `@assistant-ui/ui` keep theirs because they import it directly, and `@assistant-ui/react` additionally exposes `StoreApi` through `ReadonlyStore` in its published types.

- [#6758](https://github.com/assistant-ui/assistant-ui/pull/6758) [`60ae973`](https://github.com/assistant-ui/assistant-ui/commit/60ae973db6c53941f54bb09e02b898f607366e31) - fix: keep model context callbacks scoped to committed React renders ([@Kinfe123](https://github.com/Kinfe123))

- [#6719](https://github.com/assistant-ui/assistant-ui/pull/6719) [`0fb5390`](https://github.com/assistant-ui/assistant-ui/commit/0fb53906fd4cc35458502c34f699a114f5c887c4) - fix: never run a frontend tool on a call the provider is about to answer or gate ([@okisdev](https://github.com/okisdev))
  
  a tool call whose name matched a registered tool closed its args stream, and therefore executed, as soon as `argsText` parsed. providers that answer or gate a call do so one or more snapshots later, so in that window a frontend `execute` fired on a call the provider was about to take: the AG-UI interrupt protocol carries the outcome only on `RUN_FINISHED`, so the gate landed on a call the client had already run.
  
  closing the args stream now waits until the provider can no longer speak about the call. `unstable_isClientToolCall` decides that per call: a call the adapter reports as client-owned closes as soon as its arguments parse, and a call whose ownership is unknown closes when the run ends. `@assistant-ui/react-google-adk` supplies the predicate and keeps its previous timing; every other runtime defers a frontend tool to the end of the run. `streamCall` still fires once and still streams partial arguments as they arrive, so rendering is unchanged, but a tool that pairs `streamCall` with `execute` (interactables) now commits its authoritative merge when the run settles.

- [#6580](https://github.com/assistant-ui/assistant-ui/pull/6580) [`dc2cab3`](https://github.com/assistant-ui/assistant-ui/commit/dc2cab3aecc0466c6c2274974e42b3196e0763bc) - chore: remove an internal re-export shim and a duplicated type guard ([@okisdev](https://github.com/okisdev))

- [#6761](https://github.com/assistant-ui/assistant-ui/pull/6761) [`1fa3e09`](https://github.com/assistant-ui/assistant-ui/commit/1fa3e099eeab5c19e414da25fcae1b213da3ff10) - fix: report a stopped AI SDK run as cancelled instead of complete ([@Kinfe123](https://github.com/Kinfe123))

- [#6606](https://github.com/assistant-ui/assistant-ui/pull/6606) [`0f17ba5`](https://github.com/assistant-ui/assistant-ui/commit/0f17ba5bb0c048d5b639205900bd590db5b8824b) - refactor: generate composer attachment IDs with the shared ID utility ([@Kinfe123](https://github.com/Kinfe123))

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6764](https://github.com/assistant-ui/assistant-ui/pull/6764) [`0c5c574`](https://github.com/assistant-ui/assistant-ui/commit/0c5c574993328635aac8a3b954141c451f0b127a) - fix: keep a frontend tool's pending `human()` interrupt when execution starts ([@samdickson22](https://github.com/samdickson22))
  
  a tool whose `execute` awaits `human()` before any other await had its `interrupt` status overwritten by the `executing` status the execution-start callback writes, so the approval prompt never rendered and the run never settled.

- [#6728](https://github.com/assistant-ui/assistant-ui/pull/6728) [`ddaac94`](https://github.com/assistant-ui/assistant-ui/commit/ddaac94844317d901e4a655461c5bd928bdf8e06) - fix: isolate errors from initialize listeners replayed after thread startup ([@Kinfe123](https://github.com/Kinfe123))

- [#6781](https://github.com/assistant-ui/assistant-ui/pull/6781) [`0c68179`](https://github.com/assistant-ui/assistant-ui/commit/0c68179227da4d64d73db9c6c36cd674ccaf59e6) - fix: isolate model context update listener errors ([@rupic-app](https://github.com/apps/rupic-app))

- [#6601](https://github.com/assistant-ui/assistant-ui/pull/6601) [`250f69c`](https://github.com/assistant-ui/assistant-ui/commit/250f69ce608cf32c4930f01e49208e70e8ff9274) - fix: preserve attachment component state when message attachments are removed or reordered ([@Kinfe123](https://github.com/Kinfe123))

- [#6567](https://github.com/assistant-ui/assistant-ui/pull/6567) [`c22a3dc`](https://github.com/assistant-ui/assistant-ui/commit/c22a3dc69e51fc719ea54595b595b892303599c5) - feat: resolve toolkit renderText through a framework-neutral seam ([@okisdev](https://github.com/okisdev))

- [#6561](https://github.com/assistant-ui/assistant-ui/pull/6561) [`aca6e30`](https://github.com/assistant-ui/assistant-ui/commit/aca6e30876f675cfd44066dca410db6191e8251e) - fix: preserve composer attachment component identity after removals ([@Kinfe123](https://github.com/Kinfe123))

- [#6711](https://github.com/assistant-ui/assistant-ui/pull/6711) [`6fdfc23`](https://github.com/assistant-ui/assistant-ui/commit/6fdfc2352390a5e227e488ddd5ef3ab348fc1fda) - fix: keep remote thread runtime hooks scoped to committed renders ([@Kinfe123](https://github.com/Kinfe123))

- [#6380](https://github.com/assistant-ui/assistant-ui/pull/6380) [`136bbf5`](https://github.com/assistant-ui/assistant-ui/commit/136bbf5800904dd2c51a878afa55e9fa40b1dc32) - fix: clear the thread list loading state when a reload or adapter change supersedes the request ([@Kinfe123](https://github.com/Kinfe123))

- [#6518](https://github.com/assistant-ui/assistant-ui/pull/6518) [`69d8e1b`](https://github.com/assistant-ui/assistant-ui/commit/69d8e1bab2d5d6e6c4c6f4434c9f055db0f59aa8) - fix: keep remote thread actions scoped to the committed adapter ([@Kinfe123](https://github.com/Kinfe123))

- [#6494](https://github.com/assistant-ui/assistant-ui/pull/6494) [`dabe8f2`](https://github.com/assistant-ui/assistant-ui/commit/dabe8f21f5cea21fa7fdd1b9c1987e0ac7367c07) - feat: adopt an externally owned message repository instance per adapter swap ([@okisdev](https://github.com/okisdev))

- [#6657](https://github.com/assistant-ui/assistant-ui/pull/6657) [`8d128af`](https://github.com/assistant-ui/assistant-ui/commit/8d128afd6919e7ffe84dba365e29da44592e26a4) - fix: prevent deleted threads from becoming the active thread ([@Kinfe123](https://github.com/Kinfe123))

- [#6586](https://github.com/assistant-ui/assistant-ui/pull/6586) [`9f08bdc`](https://github.com/assistant-ui/assistant-ui/commit/9f08bdc9c1208951cc71e60bd762b12bdb588e4b) - chore: share one shallow-equal across the runtime internals ([@okisdev](https://github.com/okisdev))

- [#6760](https://github.com/assistant-ui/assistant-ui/pull/6760) [`47a46db`](https://github.com/assistant-ui/assistant-ui/commit/47a46db1753aeb836bc1f1d0879eb84d5829eaf9) - fix: keep the remote main thread facade scoped to committed selections ([@Kinfe123](https://github.com/Kinfe123))

- [#6688](https://github.com/assistant-ui/assistant-ui/pull/6688) [`8135d16`](https://github.com/assistant-ui/assistant-ui/commit/8135d16dfb871e807d94a427e958d2b957b19f1e) - fix: peer ranges on the packages this workspace releases now track the release train ([@okisdev](https://github.com/okisdev))
  
  changesets rewrites a peer range only when the new version falls outside it, so the hand-written floors had drifted below the code they describe. core declared `@assistant-ui/store: ^0.3.0` while importing `@assistant-ui/store/internal`, a subpath store did not export until 0.3.10, and react-lexical declared `*`. these peers are now `workspace:^`, which publishes as the version released alongside them.

- [#6669](https://github.com/assistant-ui/assistant-ui/pull/6669) [`07fed43`](https://github.com/assistant-ui/assistant-ui/commit/07fed430ca6b1c07782abd36f5c7f91a7bf5256c) - fix: keep one thread slot per remote id and clear every alias on delete ([@okisdev](https://github.com/okisdev))

- [#6495](https://github.com/assistant-ui/assistant-ui/pull/6495) [`fa9c0dc`](https://github.com/assistant-ui/assistant-ui/commit/fa9c0dc8e88724f3d01251e002c3f4bb4c252f4a) - fix: keep the optimistic assistant placeholder id stable within a run ([@okisdev](https://github.com/okisdev))

- [#6450](https://github.com/assistant-ui/assistant-ui/pull/6450) [`4ca7de9`](https://github.com/assistant-ui/assistant-ui/commit/4ca7de95c90f1ce1bba45fd5e635baac2441e53a) - fix: publish assistant transport callbacks before descendant layout effects ([@Kinfe123](https://github.com/Kinfe123))

- [#6348](https://github.com/assistant-ui/assistant-ui/pull/6348) [`49e727b`](https://github.com/assistant-ui/assistant-ui/commit/49e727b440c3c395ec7c4e9530a5b460b03b8f33) - fix: keep suggestion state stable across equal configurations ([@rupic-app](https://github.com/apps/rupic-app))

- [#6701](https://github.com/assistant-ui/assistant-ui/pull/6701) [`d56a66a`](https://github.com/assistant-ui/assistant-ui/commit/d56a66a6d325d6e64abbc405dae204b4ee1dfc1e) - fix: report cached and reasoning tokens from the AI SDK v7 token details ([@okisdev](https://github.com/okisdev))

- [#6489](https://github.com/assistant-ui/assistant-ui/pull/6489) [`96a2df8`](https://github.com/assistant-ui/assistant-ui/commit/96a2df8ba189796dc1cc14a3ab66160625b1e072) - refactor: share the message error and thread-list load-more predicates across bindings ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`46fad14`](https://github.com/assistant-ui/assistant-ui/commit/46fad145974a890cd18f7fc2df54e9d0bf36b0fb), [`f0d0aa2`](https://github.com/assistant-ui/assistant-ui/commit/f0d0aa2f87b9d881f7003bf6132bbb519509b36b), [`5bdd416`](https://github.com/assistant-ui/assistant-ui/commit/5bdd416af4379a2cc86c12292e06a6e3ce5fcdb9), [`e53299b`](https://github.com/assistant-ui/assistant-ui/commit/e53299be07fd69bd5d64a2f50bd3561d85dc47cc)]:
  - assistant-stream@0.3.41

## 0.3.16

### Patch Changes

- [#6224](https://github.com/assistant-ui/assistant-ui/pull/6224) [`c70c911`](https://github.com/assistant-ui/assistant-ui/commit/c70c911d9537e6f3e87da44768e3363d65e6a19d) - docs: name `@assistant-ui/ai-sdk` in JSDoc examples ([@okisdev](https://github.com/okisdev))
  
  the import examples on `injectQuoteContext`, `unstable_injectInteractableContext`, and the interactable and message JSDoc pointed at `@assistant-ui/react-ai-sdk`. they now name the framework-neutral package, which is where these live; the old package re-exports it, so both imports resolve.

- [#6360](https://github.com/assistant-ui/assistant-ui/pull/6360) [`e0fa1e6`](https://github.com/assistant-ui/assistant-ui/commit/e0fa1e63d068c142ab3154eeddf6bbdb203ba463) - fix: roll back AssistantFrame providers on registration, release, and disposal failures ([@Kinfe123](https://github.com/Kinfe123))

- [#6346](https://github.com/assistant-ui/assistant-ui/pull/6346) [`b2f148e`](https://github.com/assistant-ui/assistant-ui/commit/b2f148ef81681745eeeb931a56f3c54719cb50e4) - refactor: share the attachment add cancellation machinery between the composer core and the store client. ([@okisdev](https://github.com/okisdev))

- [#6365](https://github.com/assistant-ui/assistant-ui/pull/6365) [`9dabbce`](https://github.com/assistant-ui/assistant-ui/commit/9dabbce426e284886e617f3178a7f50a2fbcbb94) - refactor: notify every thread runtime subscriber before rethrowing a subscriber error. ([@okisdev](https://github.com/okisdev))

- [#6262](https://github.com/assistant-ui/assistant-ui/pull/6262) [`5a3e9f7`](https://github.com/assistant-ui/assistant-ui/commit/5a3e9f7c26c85af640a806fa8174508cbf3fb031) - refactor: move the run report tool call shape and its serialization into assistant-cloud ([@okisdev](https://github.com/okisdev))

- [#6297](https://github.com/assistant-ui/assistant-ui/pull/6297) [`43d52ad`](https://github.com/assistant-ui/assistant-ui/commit/43d52adfc7fb1b94d854454f36fedc40cb16e246) - fix: keep prepended id-less messages in the external message converter ([@Kinfe123](https://github.com/Kinfe123))

- [#6268](https://github.com/assistant-ui/assistant-ui/pull/6268) [`cdfc34d`](https://github.com/assistant-ui/assistant-ui/commit/cdfc34d57e86422666a12f4410e05bbe1c48dbdc) - fix: tag static ai-sdk/v6 tool calls as frontend in cloud run telemetry ([@okisdev](https://github.com/okisdev))

- [#6222](https://github.com/assistant-ui/assistant-ui/pull/6222) [`4000eed`](https://github.com/assistant-ui/assistant-ui/commit/4000eed17a9bb97d854a44eb61d9d5b72634e66c) - fix: cancelling an edit session cancels its in-flight attachment adds and removes its non-complete attachments through the attachment adapter ([@Kinfe123](https://github.com/Kinfe123))

- [#6329](https://github.com/assistant-ui/assistant-ui/pull/6329) [`8217a6e`](https://github.com/assistant-ui/assistant-ui/commit/8217a6e7105b682871211e5c93b1965f25198624) - refactor: derive executing-tool running state inside the external-store runtime; adapters now pass raw provider isRunning. ([@okisdev](https://github.com/okisdev))
  the assistant transport runtime enables tool invocations too, so it now keeps the thread running while a client tool executes instead of reporting idle.

- [#6369](https://github.com/assistant-ui/assistant-ui/pull/6369) [`3fcf338`](https://github.com/assistant-ui/assistant-ui/commit/3fcf3383ec002b4e43e27bd96f0b9a4148d7e6cd) - refactor: collapse the external message converter's duplicate derivation chains into one pure module. ([@okisdev](https://github.com/okisdev))

- [#6324](https://github.com/assistant-ui/assistant-ui/pull/6324) [`4802d23`](https://github.com/assistant-ui/assistant-ui/commit/4802d238dd7411589a0ce40102c1c7e90fe53fc0) - fix: derive requires-action for pending and interrupted tool calls in the external-store convertMessage path; messages with unresolved tool calls now report requires-action instead of complete ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6174](https://github.com/assistant-ui/assistant-ui/pull/6174) [`c3fd2b3`](https://github.com/assistant-ui/assistant-ui/commit/c3fd2b30443ac58019c6c22693c46e18deed18b4) - fix: evict deleted external-store messages so no phantom branch survives. the setMessages path evicts immediately; the onDelete path evicts at the confirming host snapshot ([@Kinfe123](https://github.com/Kinfe123))

- [#6271](https://github.com/assistant-ui/assistant-ui/pull/6271) [`231d148`](https://github.com/assistant-ui/assistant-ui/commit/231d14896f3a2b2bb65d7844e65eca17f9151399) - fix: keep prepended history when convertMessage returns no id ([@okisdev](https://github.com/okisdev))

- [#6439](https://github.com/assistant-ui/assistant-ui/pull/6439) [`7e03b66`](https://github.com/assistant-ui/assistant-ui/commit/7e03b669d08b4cadaf4b381a4d1e57c2fc22d139) - refactor: share the file part source resolution branch ([@okisdev](https://github.com/okisdev))

- [#6236](https://github.com/assistant-ui/assistant-ui/pull/6236) [`1263c1f`](https://github.com/assistant-ui/assistant-ui/commit/1263c1fb8870ff1ba0a1c0e0ec3f3ea53a4c53da) - fix: report frame tool failures whose error message is empty ([@Kinfe123](https://github.com/Kinfe123))

- [#6458](https://github.com/assistant-ui/assistant-ui/pull/6458) [`465a7a6`](https://github.com/assistant-ui/assistant-ui/commit/465a7a68c9870e440040e70e9fe2cd062413de8e) - fix: default assistant frame messaging to the current origin ([@Kinfe123](https://github.com/Kinfe123))

- [#6197](https://github.com/assistant-ui/assistant-ui/pull/6197) [`5355528`](https://github.com/assistant-ui/assistant-ui/commit/5355528559bb575e11bbfbf6cac80203196cedaf) - fix: preserve incomplete tool-call part statuses ([@Gujiassh](https://github.com/Gujiassh))

- [#6199](https://github.com/assistant-ui/assistant-ui/pull/6199) [`e97f7c6`](https://github.com/assistant-ui/assistant-ui/commit/e97f7c61365ef0f73686c7b596751802f1a1ddd2) - fix: resolve InMemoryThreadList index selectors within the archived/regular subset ([@Kinfe123](https://github.com/Kinfe123))

- [#6345](https://github.com/assistant-ui/assistant-ui/pull/6345) [`a6d2da5`](https://github.com/assistant-ui/assistant-ui/commit/a6d2da5a0c021fbcd46ac3b56d5e4086edda1f64) - refactor: share the interactable persistence scheduler between the tap client and the legacy surface. ([@okisdev](https://github.com/okisdev))
  a save that settles after its interactable unregistered no longer recreates the removed persistence-status entry.

- [#6328](https://github.com/assistant-ui/assistant-ui/pull/6328) [`6b797ca`](https://github.com/assistant-ui/assistant-ui/commit/6b797ca09fd63ac988dc7a2e60117ca2fe231f97) - refactor: share the runtime lifecycle callback invoker from core internal. ([@okisdev](https://github.com/okisdev))
  callback errors continue to be reported and swallowed through the shared invoker.

- [#6257](https://github.com/assistant-ui/assistant-ui/pull/6257) [`bea47ed`](https://github.com/assistant-ui/assistant-ui/commit/bea47edbf19aa0258506ade5d73e9096e510b858) - fix: type MCP app metadata in ThreadMessageLike tool calls ([@rupic-app](https://github.com/apps/rupic-app))

- [#6325](https://github.com/assistant-ui/assistant-ui/pull/6325) [`546dae8`](https://github.com/assistant-ui/assistant-ui/commit/546dae8c474463a0c228696e16d250bb9a3578ae) - fix: derive requires-action for pending and interrupted tool calls when importing messages into the repository, and resume local runs after approving an imported pending approval ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6430](https://github.com/assistant-ui/assistant-ui/pull/6430) [`a06be56`](https://github.com/assistant-ui/assistant-ui/commit/a06be56bfe75f869bb44f1d92949e35516f64686) - refactor: share the message repository session layer between a2a and ag-ui ([@okisdev](https://github.com/okisdev))

- [#6237](https://github.com/assistant-ui/assistant-ui/pull/6237) [`96d4ddf`](https://github.com/assistant-ui/assistant-ui/commit/96d4ddf53398e2e952f3bc365539f2d6f6fd85e4) - fix: preserve generated thread titles across overlapping optimistic updates ([@dawNotPoi](https://github.com/dawNotPoi))

- [#6333](https://github.com/assistant-ui/assistant-ui/pull/6333) [`c8db434`](https://github.com/assistant-ui/assistant-ui/commit/c8db4344d5b597cec7484defc9224a65e41e38d8) - refactor: move queue item state ownership into the runtime layer. ([@okisdev](https://github.com/okisdev))

- [#6293](https://github.com/assistant-ui/assistant-ui/pull/6293) [`bc55058`](https://github.com/assistant-ui/assistant-ui/commit/bc550585b16f1ae0379fb45dd01bd90ce7faf0eb) - docs: `ToolApprovalOption.kind` no longer says the default kit skips custom `_`-prefixed kinds; the kit renders them and answers with an explicit `approved` value alongside the `optionId` ([@samdickson22](https://github.com/samdickson22))

- [#6344](https://github.com/assistant-ui/assistant-ui/pull/6344) [`0221348`](https://github.com/assistant-ui/assistant-ui/commit/0221348df3770f590b34ef45e2c175e8de385e16) - refactor: back ModelContextRegistry's provider handling with CompositeContextProvider. ([@okisdev](https://github.com/okisdev))

- [#6203](https://github.com/assistant-ui/assistant-ui/pull/6203) [`c415384`](https://github.com/assistant-ui/assistant-ui/commit/c415384e392426384c857f1ca00c69128075bf57) - fix: keep threads initialized during a list() flight in the thread list when the stale response lands ([@Kinfe123](https://github.com/Kinfe123))

- [#6347](https://github.com/assistant-ui/assistant-ui/pull/6347) [`5bba723`](https://github.com/assistant-ui/assistant-ui/commit/5bba723caa79600c1c568d0deb937fca8acb0b54) - refactor: share the remote thread list empty state and local thread seeding. ([@okisdev](https://github.com/okisdev))

- [#6246](https://github.com/assistant-ui/assistant-ui/pull/6246) [`0188899`](https://github.com/assistant-ui/assistant-ui/commit/018889996bbc9aefcfc503e12159dfe76f793b40) - fix: preserve streamed RemoteThreadList titles across optimistic replays ([@rupic-app](https://github.com/apps/rupic-app))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6409](https://github.com/assistant-ui/assistant-ui/pull/6409) [`027f5e2`](https://github.com/assistant-ui/assistant-ui/commit/027f5e20e927b49fac5644283bd622a9725cf346) - refactor: share the pending tool-call scan, abortable thread load, and cloud create fallback via core. ([@okisdev](https://github.com/okisdev))

- [#6227](https://github.com/assistant-ui/assistant-ui/pull/6227) [`ebabca4`](https://github.com/assistant-ui/assistant-ui/commit/ebabca49de57630a2040af0ed59c058da95483d7) - fix: reject archived index selectors on SingleThreadList instead of resolving the regular thread ([@Kinfe123](https://github.com/Kinfe123))

- [#6332](https://github.com/assistant-ui/assistant-ui/pull/6332) [`fc7f72f`](https://github.com/assistant-ui/assistant-ui/commit/fc7f72f0f846848e8c88eaba2131d4ef0005feab) - fix: refresh static suggestions when their configuration changes ([@Kinfe123](https://github.com/Kinfe123))

- [#6282](https://github.com/assistant-ui/assistant-ui/pull/6282) [`0064d1e`](https://github.com/assistant-ui/assistant-ui/commit/0064d1e859171e271c11cec07f4dcde7d0d023bc) - fix: never execute a frontend tool on a tool call that carries a provider approval ([@ShobhitPatra](https://github.com/ShobhitPatra))
- Updated dependencies [[`8626c1f`](https://github.com/assistant-ui/assistant-ui/commit/8626c1ffe1c6d56ec75073e795aa9fbf7493c3ed), [`531f61a`](https://github.com/assistant-ui/assistant-ui/commit/531f61a4d2f5fcee16821a6401d9d11394bf8339), [`dfaa94f`](https://github.com/assistant-ui/assistant-ui/commit/dfaa94fca3ecdd8b0b0ab202f08dafd03c1e2ed5), [`a4bc54a`](https://github.com/assistant-ui/assistant-ui/commit/a4bc54afa976423b6310a2d5be350df0f3b41e42), [`fd471e9`](https://github.com/assistant-ui/assistant-ui/commit/fd471e94babf7b6580e06bbea2b7a8cdd4882869), [`ac7ec15`](https://github.com/assistant-ui/assistant-ui/commit/ac7ec15e118a9279dd60521b839ecc38983675c5), [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d), [`f96e22f`](https://github.com/assistant-ui/assistant-ui/commit/f96e22ffa8c85cbfc4a878db4f371c510070066d), [`bfc8bef`](https://github.com/assistant-ui/assistant-ui/commit/bfc8bef9f1ee6cb4cb25f83488a0e4ce1a393ff3), [`2cd5cbc`](https://github.com/assistant-ui/assistant-ui/commit/2cd5cbcf78c586b7557421b00e9c996c62bd7f43), [`105af3e`](https://github.com/assistant-ui/assistant-ui/commit/105af3eaea2093df271d9c44642e1c04d5f5cf7c), [`4c3194a`](https://github.com/assistant-ui/assistant-ui/commit/4c3194aca4470753a2a37e244cb5e3fb27cbc76b)]:
  - assistant-stream@0.3.40

## 0.3.15

### Patch Changes

- [#6100](https://github.com/assistant-ui/assistant-ui/pull/6100) [`fa30915`](https://github.com/assistant-ui/assistant-ui/commit/fa309156e033dc085c0d3b8fb97c27c81a3d2c6e) - fix: propagate AssistantFrame tool cancellation across the frame boundary ([@Kinfe123](https://github.com/Kinfe123))

- [#5823](https://github.com/assistant-ui/assistant-ui/pull/5823) [`b355aef`](https://github.com/assistant-ui/assistant-ui/commit/b355aefbe2403025562f0e08494a57450bfdc049) - fix: prevent AssistantFrameProvider from ignoring a later explicit targetOrigin ([@Kinfe123](https://github.com/Kinfe123))

- [#6136](https://github.com/assistant-ui/assistant-ui/pull/6136) [`f7bd2d9`](https://github.com/assistant-ui/assistant-ui/commit/f7bd2d9392e1e71750012fa87649002e8c9d1dab) - fix: keep DevTools updates flowing when a subscriber throws ([@Kinfe123](https://github.com/Kinfe123))

- [#6107](https://github.com/assistant-ui/assistant-ui/pull/6107) [`4947ef4`](https://github.com/assistant-ui/assistant-ui/commit/4947ef4f9b0956bd4ca21c457b3cc7e79a2fc9e0) - fix: preserve falsy assistant transport artifacts ([@Kinfe123](https://github.com/Kinfe123))

- [#5809](https://github.com/assistant-ui/assistant-ui/pull/5809) [`332f736`](https://github.com/assistant-ui/assistant-ui/commit/332f736e64bfa26f76cd60318279697ddbc0b36d) - fix: load archived threads in the cloud thread list adapter ([@SnowingFox](https://github.com/SnowingFox))

- [#6112](https://github.com/assistant-ui/assistant-ui/pull/6112) [`ef9254d`](https://github.com/assistant-ui/assistant-ui/commit/ef9254d5b2174fb4b58b4e954a8a0d60910a484c) - fix: contain a synchronously throwing clipboard writer in useActionBarCopy ([@samdickson22](https://github.com/samdickson22))

- [#6156](https://github.com/assistant-ui/assistant-ui/pull/6156) [`9c65b51`](https://github.com/assistant-ui/assistant-ui/commit/9c65b511bc7cdc7d6699c128cac4650cae728043) - deprecate leftover Primitive.If and Empty wrappers on react-native and react-ink, and point them at AuiIf ([@okisdev](https://github.com/okisdev))
  
  ThreadIf now reads `thread.isEmpty` instead of `messages.length === 0`, matching the loading-aware field already used by ThreadEmpty and AuiIf. First-party examples and docs samples that still called the leftover wrappers now use `AuiIf` directly.

- [#6106](https://github.com/assistant-ui/assistant-ui/pull/6106) [`5845ba7`](https://github.com/assistant-ui/assistant-ui/commit/5845ba7c5690af776701683fbd2d04e9ca0eaaff) - fix: `ExternalThread` no longer reports an empty thread while it is loading ([@samdickson22](https://github.com/samdickson22))
  
  `ExternalThread` computed `thread.isEmpty` as `messages.length === 0`, omitting
  the `isLoading` term that `thread-runtime-client.ts` already applies. A thread
  with `isLoading: true` and no messages yet reported `isEmpty: true`, so
  `<ThreadPrimitive.Empty>`, `useThreadIsEmpty()`, and `AuiIf` on
  `s.thread.isEmpty` rendered their empty state underneath the loading indicator.
  The `ThreadState` type already documents the intended contract: a thread is
  empty when it has no messages and is not loading.
  
  Both producers now define `isEmpty` identically. Consumers that pass
  `isLoading` to `ExternalThread` and render empty-state UI will see that UI stay
  hidden until loading finishes. `useExternalStoreRuntime` is unaffected — it
  already carried the `isLoading` term.

- [#6125](https://github.com/assistant-ui/assistant-ui/pull/6125) [`1b30bfd`](https://github.com/assistant-ui/assistant-ui/commit/1b30bfdabadfe3613b7c98296de3d6665122136b) - refactor: collapse the two inert thread cores onto a shared base ([@okisdev](https://github.com/okisdev))

- [#6159](https://github.com/assistant-ui/assistant-ui/pull/6159) [`365e763`](https://github.com/assistant-ui/assistant-ui/commit/365e763928ff38d2de518efa2a7c44249afbbf83) - fix: avoid ancestor scans when importing new messages ([@rupic-app](https://github.com/apps/rupic-app))

- [#6135](https://github.com/assistant-ui/assistant-ui/pull/6135) [`d19921d`](https://github.com/assistant-ui/assistant-ui/commit/d19921d3739efb53dcbbb1ae04ffd18a94dca080) - fix: prevent cancelled external-store runs from resyncing after teardown ([@Kinfe123](https://github.com/Kinfe123))

- [#6080](https://github.com/assistant-ui/assistant-ui/pull/6080) [`996aa57`](https://github.com/assistant-ui/assistant-ui/commit/996aa5723cf8d7db00cc72da08713226d90ec0e1) - fix: reset remote thread selection and cached records when the thread-list adapter is replaced ([@okisdev](https://github.com/okisdev))

- [#6177](https://github.com/assistant-ui/assistant-ui/pull/6177) [`21d6e87`](https://github.com/assistant-ui/assistant-ui/commit/21d6e87dc2834af11babb93c004f7d4f3a4f9568) - fix: notify thread subscribers when a remote thread core is republished ([@Yonom](https://github.com/Yonom))

- [#6092](https://github.com/assistant-ui/assistant-ui/pull/6092) [`cd247e5`](https://github.com/assistant-ui/assistant-ui/commit/cd247e557b4876c49feb9b79c4f5149cc2271dad) - fix: traverse long message branches without recursive stack growth ([@Kinfe123](https://github.com/Kinfe123))

- [#6142](https://github.com/assistant-ui/assistant-ui/pull/6142) [`1bf263b`](https://github.com/assistant-ui/assistant-ui/commit/1bf263ba208668ead7f6c0786ca0c3064e31c3ab) - fix: settle aborted and superseded local runs without continuing them, while keeping approval pauses answerable after cancel ([@Kinfe123](https://github.com/Kinfe123))

- [#6124](https://github.com/assistant-ui/assistant-ui/pull/6124) [`06b04a7`](https://github.com/assistant-ui/assistant-ui/commit/06b04a7976d10fac3af40ae9ca59b52385ef2ae2) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6081](https://github.com/assistant-ui/assistant-ui/pull/6081) [`a614b5e`](https://github.com/assistant-ui/assistant-ui/commit/a614b5e44df5f59d82b63b60132a41c89f82e185) - Disconnect immediately when createVoiceSession receives an already-aborted signal. ([@Gujiassh](https://github.com/Gujiassh))

- [#6087](https://github.com/assistant-ui/assistant-ui/pull/6087) [`07b51db`](https://github.com/assistant-ui/assistant-ui/commit/07b51dbbc749c94023fa25df99bb7f64dc211ff1) - Mark voice sessions cancelled when aborted or explicitly disconnected. ([@rupic-app](https://github.com/apps/rupic-app))

- [#6168](https://github.com/assistant-ui/assistant-ui/pull/6168) [`92e52bd`](https://github.com/assistant-ui/assistant-ui/commit/92e52bd2c99ee8cacd242bf723f617df64e42e2a) - fix: align tool-call status reasons with message status ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`19e52c4`](https://github.com/assistant-ui/assistant-ui/commit/19e52c4012a6a8c32e514134af9ce4eee1146864)]:
  - assistant-stream@0.3.39

## 0.3.14

### Patch Changes

- [#6068](https://github.com/assistant-ui/assistant-ui/pull/6068) [`ac0c836`](https://github.com/assistant-ui/assistant-ui/commit/ac0c8364a0f25555f693e4354d07c411e65f5489) - fix: stabilize `unstable_useAdapters` results on both adapter faces and warn on an unkeyed history factory. the React host's synthesized provider now absorbs a fresh but shallow-equal adapters bag the same way the `RemoteThreadList` store entry does, reusing the store's `useShallowStable` primitive through its internal entry, and the store entry warns in development when a history adapter arrives while the thread factory is unkeyed, since switching threads would silently keep the first thread's history. ([@okisdev](https://github.com/okisdev))

- [#6071](https://github.com/assistant-ui/assistant-ui/pull/6071) [`c3fd447`](https://github.com/assistant-ui/assistant-ui/commit/c3fd447f23cbaa36381b2f62058b420bd54cc148) - feat: host assistant-cloud thread lists on AISDKThreads via RemoteThreadList ([@okisdev](https://github.com/okisdev))
  
  AISDKThreads({ cloud }) uses RemoteThreadList and remounts each thread like useChatRuntime. Cloud history withFormat resolves persistence per call so one adapter can serve many threads. useExternalHistory waits for threadListItem.remoteId instead of latching on the first empty paint.

- [#5872](https://github.com/assistant-ui/assistant-ui/pull/5872) [`f9529bf`](https://github.com/assistant-ui/assistant-ui/commit/f9529bfdea5018505ef393fe46e93809a0012032) - feat: move useAssistantTransportRuntime into core/react ([@okisdev](https://github.com/okisdev))

- [#5872](https://github.com/assistant-ui/assistant-ui/pull/5872) [`f9529bf`](https://github.com/assistant-ui/assistant-ui/commit/f9529bfdea5018505ef393fe46e93809a0012032) - fix: persist data message parts in aui/v0 cloud history ([@okisdev](https://github.com/okisdev))

- [#5983](https://github.com/assistant-ui/assistant-ui/pull/5983) [`05b94bd`](https://github.com/assistant-ui/assistant-ui/commit/05b94bd5ec879fbf87165385028000eb01e47396) - fix: handle failed LocalRuntime user-message history writes without abandoning the run ([@Kinfe123](https://github.com/Kinfe123))

- [#6030](https://github.com/assistant-ui/assistant-ui/pull/6030) [`cef671d`](https://github.com/assistant-ui/assistant-ui/commit/cef671d63d173bd30fcef268b1539f1a64cf5f39) - fix: report automatic thread title generation failures ([@Kinfe123](https://github.com/Kinfe123))

- [#6053](https://github.com/assistant-ui/assistant-ui/pull/6053) [`ef7f70d`](https://github.com/assistant-ui/assistant-ui/commit/ef7f70d4fc05195d6386f8e2d072d3deaef1e56a) - fix: report attachment removal failures without leaking unhandled rejections ([@Kinfe123](https://github.com/Kinfe123))

- [#5376](https://github.com/assistant-ui/assistant-ui/pull/5376) [`39db2ff`](https://github.com/assistant-ui/assistant-ui/commit/39db2ff60c6392267d88bbc42d63aa32dd9be0fe) - fix: isolate WebSpeech dictation listener errors and report async listener rejections from speech synthesis and voice sessions ([@Kinfe123](https://github.com/Kinfe123))

- [#5619](https://github.com/assistant-ui/assistant-ui/pull/5619) [`a2a753b`](https://github.com/assistant-ui/assistant-ui/commit/a2a753b71cf8e2c531a8006060eb9931a44824d8) - fix: handle rejected external-store callbacks ([@Kinfe123](https://github.com/Kinfe123))

- [#6076](https://github.com/assistant-ui/assistant-ui/pull/6076) [`bec0753`](https://github.com/assistant-ui/assistant-ui/commit/bec075348dbdcd377c38074dd179d2751463ba35) - fix: persist cloud history against the departing thread after a switch ([@rupic-app](https://github.com/apps/rupic-app))

- [#6005](https://github.com/assistant-ui/assistant-ui/pull/6005) [`4326079`](https://github.com/assistant-ui/assistant-ui/commit/4326079bfca7cdaac75497958be39e132343b26c) - feat: move useCloudThreadListRuntime into core/react and drop the unused react copy of the aui/v0 codec ([@okisdev](https://github.com/okisdev))

- [#6023](https://github.com/assistant-ui/assistant-ui/pull/6023) [`3d68b16`](https://github.com/assistant-ui/assistant-ui/commit/3d68b168e23bb0fd63853b41368d46f8199a3874) - fix: derive thread composer canCancel from an in-flight run ([@okisdev](https://github.com/okisdev))

- [#5890](https://github.com/assistant-ui/assistant-ui/pull/5890) [`98795aa`](https://github.com/assistant-ui/assistant-ui/commit/98795aa266f724d512b973d791ce08fe4c21c2c5) - fix: snapshot composer role and run configuration before uploading attachments ([@Kinfe123](https://github.com/Kinfe123))

- [#5959](https://github.com/assistant-ui/assistant-ui/pull/5959) [`9d920cc`](https://github.com/assistant-ui/assistant-ui/commit/9d920cc89c25459e602ee0c3037b5f84fd626e01) - feat: expose InMemoryThreadList and its transform scopes from the store entry, with an onDelete callback and a fresh thread after deleting the last one ([@okisdev](https://github.com/okisdev))

- [#5913](https://github.com/assistant-ui/assistant-ui/pull/5913) [`1b9c33d`](https://github.com/assistant-ui/assistant-ui/commit/1b9c33d114ab1589f0592fabda58ca63265265c6) - feat: shared disabled predicates for the primitive layer on @assistant-ui/core/store/internal. the composer, action bar, branch picker, and suggestion disabled selectors previously lived as verbatim copies in each binding's hooks; they are now named exports (composerSendDisabled and friends) consumed by the react hooks and the vue and svelte bridges alike, so disabled semantics cannot drift between frameworks. ([@okisdev](https://github.com/okisdev))

- [#5932](https://github.com/assistant-ui/assistant-ui/pull/5932) [`d68918e`](https://github.com/assistant-ui/assistant-ui/commit/d68918ee5c862ca6a261a01ea0b961e7b2b66af2) - feat: export `runtimeAdapterTransformScopes` from the store entry, so adapter packages can attach `RuntimeAdapter`'s scope defaults to their own config entries. ([@okisdev](https://github.com/okisdev))

- [#5897](https://github.com/assistant-ui/assistant-ui/pull/5897) [`74dca03`](https://github.com/assistant-ui/assistant-ui/commit/74dca0330e907428ec11b85fb1a33306368ddae7) - fix: route ThreadRuntime/ThreadListRuntime subscribe through the memoizing state binding, and give LazyMemoizeSubject the same identity guard ShallowMemoizeSubject has, so getState serves a stable identity between notifications. Note: ThreadRuntime.subscribe now only notifies when the shallow-compared ThreadState changed — composer edits no longer wake thread subscribers; observe them via `runtime.composer.subscribe`, matching every other runtime class. ([@Yonom](https://github.com/Yonom))

- [#6040](https://github.com/assistant-ui/assistant-ui/pull/6040) [`87bf950`](https://github.com/assistant-ui/assistant-ui/commit/87bf95093f6b3f38406b5317545ce697e4979e6d) - fix: generate the thread title as soon as the thread exists. the automatic title generation for a new thread fires when initialization resolves, concurrent with the first run, instead of at the first runEnd, so the sidebar stops showing "New Chat" for the whole first response and a thread abandoned mid-run no longer stays untitled forever. the title request carries the messages present at that moment, typically just the user message. ([@okisdev](https://github.com/okisdev))

- [#5937](https://github.com/assistant-ui/assistant-ui/pull/5937) [`5a01343`](https://github.com/assistant-ui/assistant-ui/commit/5a01343f87ba3282004a08ef014dc3d51f3ce3cf) - fix: avoid trailing spaces when appending empty suggestions ([@rupic-app](https://github.com/apps/rupic-app))

- [#5929](https://github.com/assistant-ui/assistant-ui/pull/5929) [`0f6e9e9`](https://github.com/assistant-ui/assistant-ui/commit/0f6e9e9b56c648249781cef7689f4587209948d0) - chore: replace stale example model ids with gpt-5.6-luna ([@okisdev](https://github.com/okisdev))

- [#6034](https://github.com/assistant-ui/assistant-ui/pull/6034) [`b80a6be`](https://github.com/assistant-ui/assistant-ui/commit/b80a6be3db5b5558792e5e0e267db45c133d248e) - fix: paint the first message of a new thread before initialization resolves. the local core inserts and notifies before awaiting the initialization barrier, rolling the optimistic message back and rejecting with `MessageNotSentError` when the barrier fails, and the external-store core no longer holds `onNew` on it. behavior change for custom external-store adapters under a remote thread list: `onNew` and `onEdit` can now run before the thread record exists, so a dispatch that needs the remote identity must `await threadListItem.initialize()` itself (the ai-sdk transport and langgraph already do, `useStreamRuntime` now does). appends that used to be silently dropped when the thread was stopped, unmounted, or switched away during the initialization wait now dispatch immediately instead; the invalidation guard still covers the tool-abort window. the queue path keeps the pre-enqueue barrier. ([@okisdev](https://github.com/okisdev))

- [#5892](https://github.com/assistant-ui/assistant-ui/pull/5892) [`01580e3`](https://github.com/assistant-ui/assistant-ui/commit/01580e3b8b660542743d63ed79dd02026bb649e4) - fix: retain the message part children props in published declarations ([@charlesverge](https://github.com/charlesverge))

- [#6035](https://github.com/assistant-ui/assistant-ui/pull/6035) [`e8c53e9`](https://github.com/assistant-ui/assistant-ui/commit/e8c53e9ce2b687e0342cbb9158191300827f75e9) - fix: switch away when remote thread unarchive fails ([@rupic-app](https://github.com/apps/rupic-app))

- [#6044](https://github.com/assistant-ui/assistant-ui/pull/6044) [`53ae80f`](https://github.com/assistant-ui/assistant-ui/commit/53ae80f67f7cd82f5af1751f1d73ade437ba7136) - fix: preserve archived thread state when unarchive fallback reseeds ([@rupic-app](https://github.com/apps/rupic-app))

- [#5298](https://github.com/assistant-ui/assistant-ui/pull/5298) [`5f4dee5`](https://github.com/assistant-ui/assistant-ui/commit/5f4dee5e233c2918b61719ef1b91397bad856762) - fix: refresh Cloud attachment uploads when the Cloud client changes ([@Kinfe123](https://github.com/Kinfe123))

- [#5405](https://github.com/assistant-ui/assistant-ui/pull/5405) [`2da61a3`](https://github.com/assistant-ui/assistant-ui/commit/2da61a3be3e8e3f61a4d9310b1845325c44d8ac7) - fix: handle rejected dictation shutdowns ([@Kinfe123](https://github.com/Kinfe123))

- [#5837](https://github.com/assistant-ui/assistant-ui/pull/5837) [`0131fc7`](https://github.com/assistant-ui/assistant-ui/commit/0131fc741624dad2a0c2a60b4a29eb106e0511aa) - fix: migrate interactables update-tool UIs across tools scope replacements and install pending ones once the scope appears ([@okisdev](https://github.com/okisdev))

- [#5593](https://github.com/assistant-ui/assistant-ui/pull/5593) [`a934d03`](https://github.com/assistant-ui/assistant-ui/commit/a934d03a14fb5e2afa6a7647b82a0018d4a66b1d) - fix: preserve metadata from every joined assistant message ([@serhiizghama](https://github.com/serhiizghama))
  
  When consecutive assistant/tool outputs are joined into one message, only the first output's metadata was kept — annotations, data, steps, custom, timing, and feedback on any later assistant message (e.g. the final answer after a tool call) were silently dropped.
  
  `unstable_annotations`, `unstable_data`, and `steps` now accumulate across every joined output, and `custom` merges with later keys overwriting earlier ones for the same key. `unstable_state`, `timing`, and `submittedFeedback` are scalar and take the last joined output's value (last-wins) — the joined message's `id`/`createdAt`/`status` are unaffected and still come from the first output.

- [#5864](https://github.com/assistant-ui/assistant-ui/pull/5864) [`b6d7b2b`](https://github.com/assistant-ui/assistant-ui/commit/b6d7b2b1c553433784a5e52ac411c9c544d8d0c1) - fix: wait for remote thread initialization before external-store appends ([@rupic-app](https://github.com/apps/rupic-app))

- [#6026](https://github.com/assistant-ui/assistant-ui/pull/6026) [`bc337af`](https://github.com/assistant-ui/assistant-ui/commit/bc337af975bb69c0127a7b42ae48790ab8e3440b) - fix: resynchronize lazy memoized state when connecting ([@rupic-app](https://github.com/apps/rupic-app))

- [#5910](https://github.com/assistant-ui/assistant-ui/pull/5910) [`dc6eb2f`](https://github.com/assistant-ui/assistant-ui/commit/dc6eb2f9098e1fd9de112b44a5dfd46d3bcea249) - style: apply oxfmt 0.63 formatting ([@okisdev](https://github.com/okisdev))

- [#5874](https://github.com/assistant-ui/assistant-ui/pull/5874) [`ce57458`](https://github.com/assistant-ui/assistant-ui/commit/ce574588a32f806ebf37e9c2c4457569b1269348) - fix: discard pending appends when their thread runtime is replaced ([@rupic-app](https://github.com/apps/rupic-app))

- [#5880](https://github.com/assistant-ui/assistant-ui/pull/5880) [`ab7ead9`](https://github.com/assistant-ui/assistant-ui/commit/ab7ead9dae979daafd5fb423d4e636cb41b8ed26) - fix: gate queued external-store appends on thread initialization ([@okisdev](https://github.com/okisdev))

- [#5859](https://github.com/assistant-ui/assistant-ui/pull/5859) [`067ef52`](https://github.com/assistant-ui/assistant-ui/commit/067ef528f725fb77a892049bd8d6bbc5422baaa4) - fix: ignore suggestions generated by superseded local runtime runs ([@Kinfe123](https://github.com/Kinfe123))

- [#5971](https://github.com/assistant-ui/assistant-ui/pull/5971) [`e5bf0ef`](https://github.com/assistant-ui/assistant-ui/commit/e5bf0ef9739be0579bb4fb4bb175dc0cdd3143fc) - fix: keep duplicate model context registrations independent ([@rupic-app](https://github.com/apps/rupic-app))

- [#5927](https://github.com/assistant-ui/assistant-ui/pull/5927) [`a2ab997`](https://github.com/assistant-ui/assistant-ui/commit/a2ab997dc645923fa8ebbca5e8e050d467a69cf4) - fix: isolate overlapping tool executions that reuse a toolCallId ([@rupic-app](https://github.com/apps/rupic-app))

- [#6050](https://github.com/assistant-ui/assistant-ui/pull/6050) [`fc9dd90`](https://github.com/assistant-ui/assistant-ui/commit/fc9dd90e25db8635a42e8961f4e371ce09457523) - fix: notify every external thread-list subscriber when one listener throws ([@Kinfe123](https://github.com/Kinfe123))

- [#5572](https://github.com/assistant-ui/assistant-ui/pull/5572) [`0e2a230`](https://github.com/assistant-ui/assistant-ui/commit/0e2a23073b3b62ebd2e614858cd910c75886977c) - fix: flush queued interactable writes through the outgoing persistence adapter, one full-state save at a time ([@Kinfe123](https://github.com/Kinfe123))

- [#5464](https://github.com/assistant-ui/assistant-ui/pull/5464) [`d800f8b`](https://github.com/assistant-ui/assistant-ui/commit/d800f8bbee28f5fe3693f2ec2c8682f4dad2ae62) - fix: notify every model context subscriber before rethrowing, and roll back a provider registration when its subscribe throws ([@Kinfe123](https://github.com/Kinfe123))

- [#6037](https://github.com/assistant-ui/assistant-ui/pull/6037) [`f5b39d4`](https://github.com/assistant-ui/assistant-ui/commit/f5b39d415b447d881bf269d08577d31a9646b0fd) - feat: add `RemoteThreadListAdapter.unstable_useAdapters` so the `RemoteThreadList` store entry can load per-thread history without rendering `unstable_Provider` ([@okisdev](https://github.com/okisdev))

- [#6020](https://github.com/assistant-ui/assistant-ui/pull/6020) [`26f40c1`](https://github.com/assistant-ui/assistant-ui/commit/26f40c1304b5b4dcd081303bd69a5ec95a37334e) - feat: add a `RemoteThreadList` store entry so any `AssistantClient` host can run a remote thread list from a `RemoteThreadListAdapter` and a `thread` factory ([@okisdev](https://github.com/okisdev))

- [#5871](https://github.com/assistant-ui/assistant-ui/pull/5871) [`f618ab6`](https://github.com/assistant-ui/assistant-ui/commit/f618ab692eed3662a60a15d474c1c16715edb012) - fix: retry remote thread initialization after a rejected append ([@rupic-app](https://github.com/apps/rupic-app))

- [#5834](https://github.com/assistant-ui/assistant-ui/pull/5834) [`d80e988`](https://github.com/assistant-ui/assistant-ui/commit/d80e9882c4ec0a7662df28546ddd92cc1f0b1fcd) - fix: model-context registrations follow the committed scope across structural replacements. The new `useAssistantScopeEffect(scope, effect, deps)` re-runs a registration when the scope's bound client is replaced (cleaning up against the old one first) while ignoring value updates, and the toolkit, runtime-adapter, interactables, and MCP registration sites now use it instead of registering once against a stable client ref. ([@okisdev](https://github.com/okisdev))

- [#5922](https://github.com/assistant-ui/assistant-ui/pull/5922) [`7f944be`](https://github.com/assistant-ui/assistant-ui/commit/7f944be666ab4f59d35e68c721bfb93ca7551522) - feat: add `unstable_notifySessionReset` so adapters with a resettable backing session can clear session-scoped tool-invocation state without run-cancel side effects; the eve reset now uses it instead of composing `cancelRun` with a hand-rolled session filter ([@okisdev](https://github.com/okisdev))

- [#5435](https://github.com/assistant-ui/assistant-ui/pull/5435) [`f37f595`](https://github.com/assistant-ui/assistant-ui/commit/f37f5952171240eb04c1fe3395d4c9afe4b5ccc8) - fix: isolate message queue subscriber errors ([@Kinfe123](https://github.com/Kinfe123))

- [#6058](https://github.com/assistant-ui/assistant-ui/pull/6058) [`837ef1b`](https://github.com/assistant-ui/assistant-ui/commit/837ef1b21fead90a2a4176f209dbb01ed6ccae62) - fix: render system messages safely when editing components are omitted ([@rupic-app](https://github.com/apps/rupic-app))

- [#6014](https://github.com/assistant-ui/assistant-ui/pull/6014) [`7748e15`](https://github.com/assistant-ui/assistant-ui/commit/7748e15acf9d7d16701296e9ef89e1757ec346b3) - feat: host remote thread runtimeHooks as keyed tap resources on the list hook. `useRemoteThreadListRuntime` mounts one `useResources` host after each thread's `unstable_Provider`, so the first `runtimeHook` call already sees Provider adapters. AdapterSink only publishes those adapters. `@assistant-ui/store/client` exports `useConfiguredAui` and `useAssistantContextProvider` so that host can extend and provide a client the same way `AuiProvider` does in React. ([@okisdev](https://github.com/okisdev))

- [#6013](https://github.com/assistant-ui/assistant-ui/pull/6013) [`72705c3`](https://github.com/assistant-ui/assistant-ui/commit/72705c39b3241a5a61919baeee3996ddbfe4cf48) - fix: resync a memoized thread snapshot when a subscriber connects, and load local history if the adapter arrives after the first load ([@okisdev](https://github.com/okisdev))

- [#5914](https://github.com/assistant-ui/assistant-ui/pull/5914) [`0d2e23f`](https://github.com/assistant-ui/assistant-ui/commit/0d2e23f5597c2500da03ac417bfee1defd2d808e) - feat: new `threads.selectionChanged` event carrying `threadId` and `previousThreadId`; deprecate `threadListItem.switchedTo`/`switchedAway` in its favor. Un-deprecate the semantically meaningful events (`thread.runStart`, `thread.runEnd`, `thread.initialize`, `composer.send`, `composer.attachmentAdd`). ([@Yonom](https://github.com/Yonom))
  
  The new event fires in situations where the deprecated pair did not, so the selection-driven defaults (`scrollToBottomOnThreadSwitch`, `unstable_focusOnThreadSwitched`) now engage there too: `InMemoryThreadList` emits on selection changes (it previously emitted no switch events at all), `switchToNewThread()` emits for the newly created thread, and runtimes that resolve a deep-linked `threadId`/`initialThreadId` after mount (`useRemoteThreadListRuntime`) emit when the deep link resolves, with the initial placeholder thread as `previousThreadId`.

- [#6052](https://github.com/assistant-ui/assistant-ui/pull/6052) [`4446d45`](https://github.com/assistant-ui/assistant-ui/commit/4446d458e8fc904b66f306749d4e389cb1c46e60) - fix: notify every interactable model-context subscriber when one throws ([@Kinfe123](https://github.com/Kinfe123))

- [#6059](https://github.com/assistant-ui/assistant-ui/pull/6059) [`bfe47b6`](https://github.com/assistant-ui/assistant-ui/commit/bfe47b699ca1ed7e6c222ad1fc5a33b21ec8a4af) - fix: notify every memoized subject subscriber when one throws ([@Kinfe123](https://github.com/Kinfe123))

- [#5860](https://github.com/assistant-ui/assistant-ui/pull/5860) [`ceb8c16`](https://github.com/assistant-ui/assistant-ui/commit/ceb8c166fe233fa8235b3ab4cece8f636c77a164) - fix: handle thread list action failures without unhandled rejections ([@Kinfe123](https://github.com/Kinfe123))

- [#5631](https://github.com/assistant-ui/assistant-ui/pull/5631) [`7ea9de1`](https://github.com/assistant-ui/assistant-ui/commit/7ea9de1204687585297c62981183015cac0baa99) - feat: runtime suggestions can carry a display title and label ([@samdickson22](https://github.com/samdickson22))
  
  `ThreadSuggestion` gains optional `title` and `label`, so an adapter can show a
  short pill while still sending the full `prompt`. `useThreadSuggestions` now
  passes them through instead of hardcoding `title: prompt`, falling back to
  `title ?? prompt` and `label ?? ""` so prompt-only suggestions render exactly as
  before. `SuggestionConfig` is unchanged; the change is additive.

- [#5519](https://github.com/assistant-ui/assistant-ui/pull/5519) [`51886b2`](https://github.com/assistant-ui/assistant-ui/commit/51886b2ce2e023708c3a07b3241f09181e57b418) - fix: clean up disconnected voice sessions ([@Kinfe123](https://github.com/Kinfe123))

- [#5968](https://github.com/assistant-ui/assistant-ui/pull/5968) [`3053195`](https://github.com/assistant-ui/assistant-ui/commit/3053195d8b62b1338335cb5b424f15cd5dda7c83) - fix: isolate voice volume subscriber failures ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`0e91e27`](https://github.com/assistant-ui/assistant-ui/commit/0e91e277ebe218e891d1c318a18eec230ee4f981), [`c5bc8ed`](https://github.com/assistant-ui/assistant-ui/commit/c5bc8ed0c78e8fb66a6c21c596765caeccef3aec), [`f0d1d48`](https://github.com/assistant-ui/assistant-ui/commit/f0d1d48842b61c8f781771375e3893d189321c2d), [`ab7f49f`](https://github.com/assistant-ui/assistant-ui/commit/ab7f49fcb91b8a9d96408426da3259c99f619649), [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e), [`a2ab997`](https://github.com/assistant-ui/assistant-ui/commit/a2ab997dc645923fa8ebbca5e8e050d467a69cf4), [`e8997d9`](https://github.com/assistant-ui/assistant-ui/commit/e8997d922d15d0de0d20558ce0735fa3e844f27f), [`44e574f`](https://github.com/assistant-ui/assistant-ui/commit/44e574f8c17dd5603933ec74821eecd08e94e371), [`14c3b5a`](https://github.com/assistant-ui/assistant-ui/commit/14c3b5a25afe2b2f37760dfe8003818b2e4f72d3)]:
  - assistant-stream@0.3.38

## 0.3.13

### Patch Changes

- [#5766](https://github.com/assistant-ui/assistant-ui/pull/5766) [`a90db30`](https://github.com/assistant-ui/assistant-ui/commit/a90db30dbf1c73eb2ba8cc587cf157b1a04ce541) - fix: prevent pending ExternalThread attachment additions from restoring cleared drafts ([@Kinfe123](https://github.com/Kinfe123))

- [#5799](https://github.com/assistant-ui/assistant-ui/pull/5799) [`cfb5fab`](https://github.com/assistant-ui/assistant-ui/commit/cfb5fab251784ce20722ec9371fd66137a9727f8) - fix: make a cancelled run move its trailing user message instead of dropping it. the message now leaves the thread only when the composer actually accepts it, so cancelling while a draft is already being written keeps the message in the thread rather than deleting it and handing it back nowhere, and what comes back carries the attachments and quote instead of the text alone. a message carrying content the composer has no home for, such as an image or file part, is left in the thread untouched. adapters keep the existing `setMessages` guard: without it the runtime cannot see its own removal survive, so an adapter that removes the cancelled message itself owns handing it back. ([@okisdev](https://github.com/okisdev))

- [#5826](https://github.com/assistant-ui/assistant-ui/pull/5826) [`65e03a6`](https://github.com/assistant-ui/assistant-ui/commit/65e03a697366c62cc5295c28ae528634baaf2901) - fix: reconcile cancelRun's deferred resync with store updates that land before it flushes, instead of stamping a pre-cancel snapshot over them ([@okisdev](https://github.com/okisdev))

- [#5789](https://github.com/assistant-ui/assistant-ui/pull/5789) [`d3fece3`](https://github.com/assistant-ui/assistant-ui/commit/d3fece3b17487edbbeeedb903f0e8075f82b2dd7) - feat: give the composer its draft back when a send never reached the backend. a runtime that rejects `onNew` with the new `MessageNotSentError` restores the text, quote, and attachments the composer cleared at dispatch time, as long as nothing has claimed the composer since. that guard and that outcome are the ones `cancelRun` already applies to a trailing user message, so whichever fires first keeps the composer, and of several drafts queued behind one turn only the most recent is still restorable. an edit composer closes at dispatch, so a rejected edit is not restored. ([@okisdev](https://github.com/okisdev))

- [#5780](https://github.com/assistant-ui/assistant-ui/pull/5780) [`1e98bcf`](https://github.com/assistant-ui/assistant-ui/commit/1e98bcf3f406385f3c924521b73300c12898fea6) - fix: gate interactable state snapshots at dispatch instead of at enqueue. a message sent while a run is in flight waits in a queue lane but carried the snapshot taken when the user sent it, so a run that landed its own `update_{name}` in the meantime was folded over by a stale `user-edit` version: a full snapshot replaced the model's edit outright, and a partial one merged the older diff on top of it, producing a state that never existed. every send path now stamps exactly once, when the message is dispatched rather than when it is queued. `LocalThreadRuntimeCore` stamps in `_runAppend`, the point both the direct send and the queue flush pass through, and `ExternalThreadQueueAdapter` gained an optional `__internal_setDispatchTransform` that `createMessageQueue` implements and `ExternalStoreThreadRuntimeCore` installs, so a queued message is re-gated against the thread tail it actually lands on. an adapter that does not implement the transform is stamped at enqueue as before. ([@okisdev](https://github.com/okisdev))

- [#5800](https://github.com/assistant-ui/assistant-ui/pull/5800) [`82cbc15`](https://github.com/assistant-ui/assistant-ui/commit/82cbc1560b069ba1dd7e9b068585f5c647629b36) - fix: pause an external store's message queue when the user cancels. cancelling left the queue running, so the aborted run's settle dispatched the next pending message at the moment the user pressed Stop; the pending items now survive and the next send drains them, matching what the local runtime does under `unstable_queueClearOnCancel: false` and the behaviour that flag becomes once it is removed. ([@okisdev](https://github.com/okisdev))

- [#5808](https://github.com/assistant-ui/assistant-ui/pull/5808) [`e28a62d`](https://github.com/assistant-ui/assistant-ui/commit/e28a62d84439e93a32b64f166196cef2cb02e5db) - fix: hide external thread cancellation when no handler is configured ([@Kinfe123](https://github.com/Kinfe123))

- [#5805](https://github.com/assistant-ui/assistant-ui/pull/5805) [`48af3c5`](https://github.com/assistant-ui/assistant-ui/commit/48af3c5c4198b9f3fe015e77580922b2e4733e7a) - feat: accept `providerMetadata` on image and file message parts, the channel text, reasoning and source parts already carry. A runtime adapter reads its own namespace off it, so a part can carry provider-specific data (an upload id, a document handle) without a field per provider. ([@okisdev](https://github.com/okisdev))

- [#5767](https://github.com/assistant-ui/assistant-ui/pull/5767) [`22fa20f`](https://github.com/assistant-ui/assistant-ui/commit/22fa20ffd1f0d192c417b12d4512dcffeab5161b) - fix: preserve ExternalThread composer state while attachments are prepared for send ([@Kinfe123](https://github.com/Kinfe123))

- [#5777](https://github.com/assistant-ui/assistant-ui/pull/5777) [`417efee`](https://github.com/assistant-ui/assistant-ui/commit/417efee92b48f3fac057d65200f85d4df8657fa0) - fix: stamp interactable state snapshots on every send, not just composer sends. the gate ran in the thread and edit composer cores, so a send that skipped the composer carried `metadata.custom = {}`: a `Suggestions` entry with `send` goes through `thread.append()`, as does user code calling `assistant.thread.append(...)`. the model then saw an `update_{name}` tool whose required `id` is documented as coming from a state snapshot, found no snapshot in the conversation, and could not call the tool at all. gating now runs in `BaseThreadRuntimeCore.enrichAppendMetadata`, applied by both thread runtime cores on append, deriving the branch prefix from the message's `parentId` so the previous composer behavior is reproduced exactly (the thread tail for an ordinary send, the edited message's parent for an edit). the `remove` operation's item id description in generated array-update schemas no longer reuses the instance-addressing wording that told the model each removable list item was an interactable instance. ([@okisdev](https://github.com/okisdev))

- [#5798](https://github.com/assistant-ui/assistant-ui/pull/5798) [`1e1d52b`](https://github.com/assistant-ui/assistant-ui/commit/1e1d52bd2f08b8712764792a9d95b608cb365b64) - fix: keep trailing user messages out of the composer when an external store cannot persist deletions ([@SR0725](https://github.com/SR0725))

- [#5828](https://github.com/assistant-ui/assistant-ui/pull/5828) [`685a069`](https://github.com/assistant-ui/assistant-ui/commit/685a06939edb9478d68258cab632f389c2742a05) - feat: wire `threads.reloadMainThread()` through the tap `ExternalThread` path via a new `onRefetchThread` callback, with the `refetchThread` capability derived from its presence ([@okisdev](https://github.com/okisdev))

- [#5769](https://github.com/assistant-ui/assistant-ui/pull/5769) [`f59d24b`](https://github.com/assistant-ui/assistant-ui/commit/f59d24b3ee7036c94bce7bc0a38f018574f50a69) - fix: deliver `threadListItem.switchedTo` to default-scope listeners ([#5699](https://github.com/assistant-ui/assistant-ui/issues/5699)). the thread list item client now emits the switch from its own observed selection transition, after the flush that rebinds the derived scopes, instead of relaying the runtime's synchronous notification. scoped listeners now resolve their scope against the host's current client at delivery time, so a listener subscribed before a structural swap follows the scope's present binding; the notification manager re-reads the listener set at flush time per the documented live-set semantics. listeners that need a pinned instance subscribe on an id-scoped client instead. ([@okisdev](https://github.com/okisdev))

- [#5757](https://github.com/assistant-ui/assistant-ui/pull/5757) [`092585b`](https://github.com/assistant-ui/assistant-ui/commit/092585b6859eeca4d2947cbe858019f5a9d9e101) - fix: derive the suggestions scope from the thread so runtime-provided suggestions render through `ThreadPrimitive.Suggestions` ([#5529](https://github.com/assistant-ui/assistant-ui/issues/5529)) ([@okisdev](https://github.com/okisdev))

## 0.3.12

### Patch Changes

- [#5745](https://github.com/assistant-ui/assistant-ui/pull/5745) [`1df4327`](https://github.com/assistant-ui/assistant-ui/commit/1df4327dc915103bb1b64e01ee8d888c08de9f59) - refactor: move ExternalThread, SingleThreadList, and the Assistant augmentation namespace into @assistant-ui/core ([@Yonom](https://github.com/Yonom))

## 0.3.11

### Patch Changes

- [#5742](https://github.com/assistant-ui/assistant-ui/pull/5742) [`f551562`](https://github.com/assistant-ui/assistant-ui/commit/f551562162f43b2bbeb2bb46d39b68243ca1d35a) - fix: name the offending input when an external message converter returns an invalid message ([@Yonom](https://github.com/Yonom))

- [#5733](https://github.com/assistant-ui/assistant-ui/pull/5733) [`dc7b77d`](https://github.com/assistant-ui/assistant-ui/commit/dc7b77dca65ad8d0384e8aec268a4141dc8bd0da) - Republish: 0.3.10 was left staged on npm by a failed publish and cannot be re-pushed. ([@Yonom](https://github.com/Yonom))

- [#5718](https://github.com/assistant-ui/assistant-ui/pull/5718) [`d1b7097`](https://github.com/assistant-ui/assistant-ui/commit/d1b7097ca86e84698fcfaabd1b310e30612dd32c) - fix: expose additional Cloud thread pages through the thread list runtime ([@Kinfe123](https://github.com/Kinfe123))

- Updated dependencies [[`0ae51a8`](https://github.com/assistant-ui/assistant-ui/commit/0ae51a8e8c4c49c4b8810b9c64845eeeded8b9bc), [`e319574`](https://github.com/assistant-ui/assistant-ui/commit/e319574df10df2dbf2d57fc2bcf7cb92d3c6a2e6)]:
  - assistant-stream@0.3.37

## 0.3.10

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#5726](https://github.com/assistant-ui/assistant-ui/pull/5726) [`ab57969`](https://github.com/assistant-ui/assistant-ui/commit/ab5796932c97bc5bade19022e2ac8762949d2967) - chore: reformat with oxfmt 0.62 ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8)]:
  - assistant-stream@0.3.36

## 0.3.9

### Patch Changes

- [#5720](https://github.com/assistant-ui/assistant-ui/pull/5720) [`ab9e765`](https://github.com/assistant-ui/assistant-ui/commit/ab9e765a2d70e30572c4a72c26526df490334b1e) - fix: route sourceId-carrying edit sends to onEdit instead of the queue adapter, and fail fast on beginEdit without an edit handler ([@Yonom](https://github.com/Yonom))

## 0.3.8

### Patch Changes

- [#5717](https://github.com/assistant-ui/assistant-ui/pull/5717) [`99d09c8`](https://github.com/assistant-ui/assistant-ui/commit/99d09c828c04bfca35d091e73f29c6d6643dfb01) - Edit composer send always emits: an unchanged edit re-sends the message on a new branch instead of silently closing the composer. ([@Yonom](https://github.com/Yonom))

- [#5639](https://github.com/assistant-ui/assistant-ui/pull/5639) [`79253f2`](https://github.com/assistant-ui/assistant-ui/commit/79253f2a5e0a637c8907ba30859f308ff6dcd1c4) - feat: preserve app-authored reasoning summaries on message parts ([@rupic-app](https://github.com/apps/rupic-app))

- Updated dependencies [[`456b056`](https://github.com/assistant-ui/assistant-ui/commit/456b056b2859994bf49ed5cc4cf031f0601e2174), [`a88751d`](https://github.com/assistant-ui/assistant-ui/commit/a88751d71edfd2516f266ce8889081749fba4e5a), [`79253f2`](https://github.com/assistant-ui/assistant-ui/commit/79253f2a5e0a637c8907ba30859f308ff6dcd1c4)]:
  - assistant-stream@0.3.35

## 0.3.7

### Patch Changes

- [#5668](https://github.com/assistant-ui/assistant-ui/pull/5668) [`bd4c0ad`](https://github.com/assistant-ui/assistant-ui/commit/bd4c0ad3d41a65d0a2caea921f82c6502011615a) - feat: expose RuntimeAdapter from the framework-neutral store entry so runtimes mount into createAssistantClient without React ([@okisdev](https://github.com/okisdev))

- [#5675](https://github.com/assistant-ui/assistant-ui/pull/5675) [`4aa1b1d`](https://github.com/assistant-ui/assistant-ui/commit/4aa1b1d1b9368f4812b55a33d6f09bb3dcd71949) - feat: expose framework-neutral seams on the ./store entry (useExternalMessageConverter, convertExternalMessages, useStreamingTiming, createRuntimeExtrasBrand, defineToolkit, defineMcpToolkit) and add unstable_createRuntimeExtrasFromBrand so bindings can share one runtime extras brand across packages ([@okisdev](https://github.com/okisdev))

## 0.3.6

### Patch Changes

- [#5430](https://github.com/assistant-ui/assistant-ui/pull/5430) [`dcacd9b`](https://github.com/assistant-ui/assistant-ui/commit/dcacd9bc45117f9beca698006fd67616d2c1ca61) - feat: AuiProvider extends/config grammar. `config={AuiConfig({...})}` alone creates a top-level root client; nested providers must pass `extends` — a client to extend, or `null` to isolate (dev-enforced). An empty config creates a client extending the `extends` client; `ref` exposes the resulting client. The `config` prop only accepts configs built with `AuiConfig(...)` (branded type). AssistantRuntimeProvider gains an optional `config` prop whose scopes are provided alongside the runtime scope. The `useAui({...})` extension overload and the AuiProvider `value` prop are deprecated; `value={client}` now exposes a client extending the given one (same scopes, new identity) rather than the exact instance. `useAui({})` with an empty scope object now mounts a rooted host (so the scope set can grow across renders) instead of a passthrough derived-only client. `useAuiState` state enumeration (`Object.keys`/spread) now includes scopes inherited from parent clients, matching `in`-operator behavior. Clients derived from a hand-built parent (a plain object with `subscribe`/`on`) forward scoped `on(...)` listeners to the parent's `on` instead of throwing for scopes the parent does not expose. ([@Yonom](https://github.com/Yonom))

- [#5569](https://github.com/assistant-ui/assistant-ui/pull/5569) [`d8a59ad`](https://github.com/assistant-ui/assistant-ui/commit/d8a59ad5d75f220e76e689d4191855c244ddc20a) - fix: preserve falsy tool results ([@Kinfe123](https://github.com/Kinfe123))

- [#5653](https://github.com/assistant-ui/assistant-ui/pull/5653) [`e70da91`](https://github.com/assistant-ui/assistant-ui/commit/e70da91866a5ac880472fbcf23039909270f7623) - fix: drop the react type dependency from the core default entry and pin the framework neutral boundary with a contract test ([@okisdev](https://github.com/okisdev))

- [#5484](https://github.com/assistant-ui/assistant-ui/pull/5484) [`aac3a8c`](https://github.com/assistant-ui/assistant-ui/commit/aac3a8cb8824472f694226a4c53829a0a693072e) - fix: accept all valid image data URLs in sanitizeImageContent instead of a hardcoded format list ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5650](https://github.com/assistant-ui/assistant-ui/pull/5650) [`34cec64`](https://github.com/assistant-ui/assistant-ui/commit/34cec64fcfbdef0e101d731f5518e9075d989e2f) - feat: two-lane, placement-aware message queue with steer-by-default mid-run sends ([@Yonom](https://github.com/Yonom))

  `ExternalThreadQueueAdapter` is reshaped: `enqueue(message, { steer })` splits into
  `enqueue(message)` / `steer(message)`, `steer(queueItemId)` becomes
  `move(queueItemId, { lane: "steer", insertAfter: null })`, `clear(reason)` is dropped
  (queue clear policy is now host-owned), and `steerItems` / `move` / `edit` and
  `QueueItemState.parts` are required.

- Updated dependencies [[`d52928d`](https://github.com/assistant-ui/assistant-ui/commit/d52928db2c83a3ba6f25bf8c6b21934571dd4622)]:
  - assistant-stream@0.3.34

## 0.3.5

### Patch Changes

- [#5552](https://github.com/assistant-ui/assistant-ui/pull/5552) [`7f7f8a2`](https://github.com/assistant-ui/assistant-ui/commit/7f7f8a24f87bd7eb745675fa2644a5cca2f69372) - fix: handle stopped initial thread runtime starts ([@Kinfe123](https://github.com/Kinfe123))

- Updated dependencies [[`78943a3`](https://github.com/assistant-ui/assistant-ui/commit/78943a37b1006bfbee42596f838850cd96ab4566)]:
  - assistant-stream@0.3.33

## 0.3.4

### Patch Changes

- [#5233](https://github.com/assistant-ui/assistant-ui/pull/5233) [`b19c2f5`](https://github.com/assistant-ui/assistant-ui/commit/b19c2f5efd37e1203502c76d92e0554b63020952) - fix: prevent canceled attachment uploads from reappearing and settle failed removals as attachment errors ([@Kinfe123](https://github.com/Kinfe123))

- [#5447](https://github.com/assistant-ui/assistant-ui/pull/5447) [`8c99934`](https://github.com/assistant-ui/assistant-ui/commit/8c99934ca7fe9a8ffea0aa972e3579ff74e18553) - docs: deprecate Unstable_AudioMessagePart in favour of file parts ([@okisdev](https://github.com/okisdev))

  Audio belongs on a `file` part with an `audio/*` mime type. `file` is a member of both the user and assistant unions and carries a filename, neither of which the audio part can express. The payload form a `file` part needs is still adapter specific; the message primitive docs enumerate it. The audio part and the `Unstable_Audio` slot stay honored everywhere they are accepted and will not gain fields.

- [#5439](https://github.com/assistant-ui/assistant-ui/pull/5439) [`ece5a54`](https://github.com/assistant-ui/assistant-ui/commit/ece5a5422e8b45429e1681b7a845d68be2879834) - feat: sourceType opt-in on file message parts so attachment adapters can send url/id file references ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5445](https://github.com/assistant-ui/assistant-ui/pull/5445) [`2fdff87`](https://github.com/assistant-ui/assistant-ui/commit/2fdff878211979b1f24d746bf2f16d8b6254102d) - feat: honor sourceType "url" in a2a, ag-ui, and adk file converters ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5542](https://github.com/assistant-ui/assistant-ui/pull/5542) [`55b2824`](https://github.com/assistant-ui/assistant-ui/commit/55b282476bf3075beff391978a72a13968b6418a) - feat: expose `threadListItem.isRunning` so a thread list row can show its own run ([@okisdev](https://github.com/okisdev))

  a thread list row had no supported way to tell whether its thread was running: `thread.isRunning` describes the open thread, and the item state carried no run state at all, so a run continuing on a thread the user had switched away from was invisible.

  `threadListItem.isRunning` now reports it, and stays true for a background run. runtimes that keep background threads alive answer it through the new optional `ThreadListRuntimeCore.unstable_isThreadRunning`; the rest report the open thread's run state, which they already track.

  `InMemoryThreadList` also renames threads for real instead of dropping the new title.

- [#5459](https://github.com/assistant-ui/assistant-ui/pull/5459) [`22b05a4`](https://github.com/assistant-ui/assistant-ui/commit/22b05a43ec921a6dd7015692a77a746656a61f5f) - fix: wrap a file part payload that is not a parsable url ([@okisdev](https://github.com/okisdev))

  `getPromptParts` put `FileMessagePart.data` straight into the OpenCode file part's `url`. OpenCode forwards that into an AI SDK file part (`sst/opencode`, `session/message-v2.ts`), whose `url` reaches an unguarded `new URL()`, so a payload that is raw base64 rather than a data URL or an http source failed there. A non-parsable payload is now wrapped in a `data:<mime>;base64,` envelope; data URLs and http sources are forwarded untouched, and a `sourceType: "id"` reference is left alone so it fails loudly instead of shipping a corrupt payload.

  The predicate behind that decision moves to `isParsableUrl` in `@assistant-ui/core/internal`, next to the `httpUrlPattern` and `parseDataUrl` it belongs with, and react-ai-sdk now imports it instead of keeping its own copy. No behavior change there.

- [#5522](https://github.com/assistant-ui/assistant-ui/pull/5522) [`f913c21`](https://github.com/assistant-ui/assistant-ui/commit/f913c2142708d8cd1f4ac63bd801e5b6defcb74e) - feat: add the in-place refetch contract behind `threads.reloadMainThread()`. A runtime opts in with `unstable_refetchThread` on `ThreadRuntimeCore`, which an external store supplies through the new `ExternalStoreAdapter.onRefetchThread` (unrelated to `onReload`, which re-generates an assistant message) and which surfaces as `RuntimeCapabilities.refetchThread`, reporting which mechanism a call would take rather than whether it does anything. Runtimes that opt in keep their runtime identity, so composer drafts survive and messages stay rendered while the refetch runs; the rest fall back to remounting the runtime hook. Core does not stop a run in progress before calling the capability: doing that means `cancelRun`, whose contract is that the user abandoned a send, so it returns the trailing user message to the composer. An implementation owns whatever coordination a concurrent run needs. ([@taoche](https://github.com/taoche))

  The remount fallback needs the binder's React key to carry a generation, which changes it from `threadId` to `${threadId}:${generation}` for every `useRemoteThreadListRuntime` consumer rather than only for callers of the new method. One existing behaviour changes with it: a `stopThreadRuntime` followed by `startThreadRuntime` for the same id inside a single React commit used to reuse the mounted binder and now remounts it, so that binder no longer carries state from before the stop.

  No adapter registers the capability yet, so every runtime takes the remount fallback for now. `react-langgraph` adoption is [#5531](https://github.com/assistant-ui/assistant-ui/issues/5531) and `react-google-adk` is [#5528](https://github.com/assistant-ui/assistant-ui/issues/5528).

- [#5537](https://github.com/assistant-ui/assistant-ui/pull/5537) [`c868710`](https://github.com/assistant-ui/assistant-ui/commit/c8687104b0407f424d55dd0a369d692fe7a4c708) - fix: keep a settled tool call distinguishable from an unfinished one, so a tool returning false, 0, "" or null no longer loses its result on the cloud round trip and no longer reads as never completed ([@okisdev](https://github.com/okisdev))

- [#5479](https://github.com/assistant-ui/assistant-ui/pull/5479) [`011e275`](https://github.com/assistant-ui/assistant-ui/commit/011e275c4df5cd85942b5fd545a74d9c7cf549a6) - fix: read an image's media type from its leading bytes in both adapters ([@okisdev](https://github.com/okisdev))

  `detectImageMediaType` and `dataUrlMediaType` join `parseDataUrl` and `isParsableUrl` in `@assistant-ui/core/internal`. An `ImageMessagePart` carries no media type, so an adapter that must declare one on the wire now reads it from the payload rather than assuming a format. It never throws, whatever a caller put on the part.

  react-ai-sdk and react-opencode run the same ladder rung for rung: the attachment's `contentType`, then a data URL's declared type when that is itself an image type (read whether or not the payload is base64, so an SVG data URL keeps its type), then the leading bytes, then `image/png`. Previously react-opencode had no byte rung at all, and react-ai-sdk's was skipped for any `data:` payload, so a JPEG inside a generic `application/octet-stream` envelope resolved to png on both.

  Resolving the label alone was not enough, because a data URL's own media type wins over the declared one downstream. Both adapters now rebuild the envelope when it disagrees with the resolved type and forward it untouched when it agrees. That applies to file parts too, where a `mimeType: "application/pdf"` part carrying an `application/octet-stream` envelope was announced as pdf and delivered as octet-stream. File parts also gain the same three rungs, so an empty `mimeType` falls to the envelope and then to `application/octet-stream` rather than producing a malformed `data:;base64,` url; `vercelAttachmentAdapter` emits exactly that shape for a file the OS cannot type.

- [#5485](https://github.com/assistant-ui/assistant-ui/pull/5485) [`da32fe0`](https://github.com/assistant-ui/assistant-ui/commit/da32fe0b2f51c8a340935c5f4d2e31e747d39460) - refactor: share the media type ladder and wire url between adapters ([@okisdev](https://github.com/okisdev))

  `resolveImageMediaType`, `resolveFileMediaType` and `toMediaWireUrl` join the data URL helpers in `@assistant-ui/core/internal`. react-ai-sdk and react-opencode had arrived at identical ladders and an identical wire url builder by construction rather than by sharing code, and they had already drifted apart twice while getting there. Both now call the shared functions and keep only their own part-shape plumbing.

  No behavior change: both adapters' existing suites pass untouched.

- [#5522](https://github.com/assistant-ui/assistant-ui/pull/5522) [`f913c21`](https://github.com/assistant-ui/assistant-ui/commit/f913c2142708d8cd1f4ac63bd801e5b6defcb74e) - feat: add `threads.reloadMainThread()` to refetch the open thread's remote state in place ([@taoche](https://github.com/taoche))

- [#5417](https://github.com/assistant-ui/assistant-ui/pull/5417) [`5bb2573`](https://github.com/assistant-ui/assistant-ui/commit/5bb25733674396d496046b7c5443366171d0e8cf) - fix: suggestion trigger with `send` no longer overwrites the composer draft while a run is in progress; on runtimes without queue support it now renders disabled mid-run, matching `ComposerPrimitive.Send` ([@ephraimduncan](https://github.com/ephraimduncan))

- Updated dependencies [[`01140bd`](https://github.com/assistant-ui/assistant-ui/commit/01140bde14fbfa89af9bdd080bbf79b3a509b524), [`4c313cf`](https://github.com/assistant-ui/assistant-ui/commit/4c313cfabe9802a7e59362c323ec926a24d089d4), [`c868710`](https://github.com/assistant-ui/assistant-ui/commit/c8687104b0407f424d55dd0a369d692fe7a4c708), [`5ececc1`](https://github.com/assistant-ui/assistant-ui/commit/5ececc1df536e098f8ee252addd2e62be7d61a7a)]:
  - assistant-stream@0.3.32

## 0.3.3

### Patch Changes

- [#5419](https://github.com/assistant-ui/assistant-ui/pull/5419) [`aa74b0d`](https://github.com/assistant-ui/assistant-ui/commit/aa74b0d7c5e334385fabbe48ed79e90b36f63029) - fix: enumerate the attachment content fields the aui/v0 encoder persists so per-part status stays out of the stored shape ([@okisdev](https://github.com/okisdev))

- [#5403](https://github.com/assistant-ui/assistant-ui/pull/5403) [`6e5c450`](https://github.com/assistant-ui/assistant-ui/commit/6e5c450d71242acda30b41c8601b7edb6ed5c701) - feat: honour a supplied per-part status while the message is running ([@okisdev](https://github.com/okisdev))

- [#5404](https://github.com/assistant-ui/assistant-ui/pull/5404) [`59ec21b`](https://github.com/assistant-ui/assistant-ui/commit/59ec21b5f610aaf7c0082508b3a6cbf950ffc1db) - fix: keep copied feedback visible for the full duration after repeated copies ([@Kinfe123](https://github.com/Kinfe123))

- [#5410](https://github.com/assistant-ui/assistant-ui/pull/5410) [`4fd698b`](https://github.com/assistant-ui/assistant-ui/commit/4fd698ba5a3b23ea57b667a02c6f784147f5c42d) - fix: keep grouped and detached part statuses in sync ([@okisdev](https://github.com/okisdev))

## 0.3.2

### Patch Changes

- [#5367](https://github.com/assistant-ui/assistant-ui/pull/5367) [`ecd7c87`](https://github.com/assistant-ui/assistant-ui/commit/ecd7c879cace69d6371b3f673c52a80669377fc0) - feat: AuiProvider accepts value={null} as an isolation boundary; useAui runs a fixed hook count per overload and deprecates the explicit-parent config ([@Yonom](https://github.com/Yonom))

- [#5230](https://github.com/assistant-ui/assistant-ui/pull/5230) [`3ae058c`](https://github.com/assistant-ui/assistant-ui/commit/3ae058c5d275e2444701da70a6513528439ecb3e) - fix: suppress `onThreadIdChange` callbacks for prop-driven thread switches ([@Kinfe123](https://github.com/Kinfe123))

- [#5329](https://github.com/assistant-ui/assistant-ui/pull/5329) [`f30b54c`](https://github.com/assistant-ui/assistant-ui/commit/f30b54c9856d50a18f738c4d485c02bcd039151c) - refactor: move createRuntimeExtras to the @assistant-ui/core/react entry and drop the internal re-export ([@okisdev](https://github.com/okisdev))

- [#5318](https://github.com/assistant-ui/assistant-ui/pull/5318) [`ee87dd9`](https://github.com/assistant-ui/assistant-ui/commit/ee87dd9fef1389165bbfe0019be2a6995b2cfb24) - fix: accept case-insensitive `data:` URL schemes and normalize parsed mime types to lowercase ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5220](https://github.com/assistant-ui/assistant-ui/pull/5220) [`e41734c`](https://github.com/assistant-ui/assistant-ui/commit/e41734c102a192ab772703899d7980bb5c055d07) - fix: parse zero-byte base64 payloads in parseDataUrl ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5369](https://github.com/assistant-ui/assistant-ui/pull/5369) [`8643393`](https://github.com/assistant-ui/assistant-ui/commit/8643393490ebe1aa86661f705bb9ac907bfb4eac) - refactor: make Thread client importExternalState required ([@Yonom](https://github.com/Yonom))

- [#5312](https://github.com/assistant-ui/assistant-ui/pull/5312) [`2eca438`](https://github.com/assistant-ui/assistant-ui/commit/2eca4386778618f555258855ee6612eb44d89bb2) - refactor: import `useEffectEvent` from React directly for latest-client reads and drop the `use-effect-event` ponyfill dependency ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`936c52c`](https://github.com/assistant-ui/assistant-ui/commit/936c52c4301b89242572d9890c870050f63cbe93), [`ee87dd9`](https://github.com/assistant-ui/assistant-ui/commit/ee87dd9fef1389165bbfe0019be2a6995b2cfb24)]:
  - assistant-stream@0.3.31

## 0.3.1

### Patch Changes

- [#5304](https://github.com/assistant-ui/assistant-ui/pull/5304) [`1bbaa46`](https://github.com/assistant-ui/assistant-ui/commit/1bbaa467b209986be5dff004be7bc83b27424e2c) - refactor: internal selectors read optional scopes via `s.optional.part` instead of guarding on `aui.part.source` ([@Yonom](https://github.com/Yonom))

- [#5295](https://github.com/assistant-ui/assistant-ui/pull/5295) [`9aac054`](https://github.com/assistant-ui/assistant-ui/commit/9aac05421576813847c4bb0a9d9e864727725800) - fix: keep replacement runs cancellable after superseded runs settle ([@Kinfe123](https://github.com/Kinfe123))

- Updated dependencies [[`a8cd1c9`](https://github.com/assistant-ui/assistant-ui/commit/a8cd1c9ff95bae0921cbd7f7930c05be6d6192a0)]:
  - assistant-stream@0.3.30

## 0.3.0

### Minor Changes

- [#5275](https://github.com/assistant-ui/assistant-ui/pull/5275) [`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321) - feat: property API for aui — nullary scope accessors are now properties (`aui.thread.getState()` instead of `aui.thread().getState()`); calling them still works but is deprecated. Accessors keep `source`/`query`/`name` selection metadata as properties; these are reserved names for scope methods. An unavailable scope's accessor no longer throws at selection time: `aui.thread` always succeeds and is always truthy, `.source` is null, and any other property read (or a call) throws — check availability via `aui.thread.source != null`. Accessor identity is binding-keyed: stable across renders without structural change, new on structural change — memoization keyed on an accessor now invalidates exactly when its binding changes. ([@Yonom](https://github.com/Yonom))

- [#5281](https://github.com/assistant-ui/assistant-ui/pull/5281) [`2f5d0d4`](https://github.com/assistant-ui/assistant-ui/commit/2f5d0d441caf6a152bf4eef13566a2f9a161541c) - feat: drop APIs deprecated in v0.12/v0.14 — the legacy context hooks (`useAssistantRuntime`, `useThreadRuntime`, `useThread`, `useMessageRuntime`, `useMessage`, `useComposerRuntime`, `useComposer`, `useMessagePartRuntime`, `useMessagePart`, `useAttachmentRuntime`, `useAttachment`, `useThreadListItemRuntime`, `useThreadListItem`, `useThreadList`, `useEditComposer` and their attachment variants; use `useAui` / `useAuiState`), the component-only `ToolsState.tools` map (use `toolUIs`), and the `"mcp-app"` group key in `groupPartByType` (use `"standalone-tool-call"`). See the [v0.15 migration guide](https://assistant-ui.com/docs/migrations/v0-15). ([@Yonom](https://github.com/Yonom))

### Patch Changes

- [#5282](https://github.com/assistant-ui/assistant-ui/pull/5282) [`ae5f831`](https://github.com/assistant-ui/assistant-ui/commit/ae5f83129b20edb38b7f9e7f92b6c60f3c8fe8d9) - feat: `getClientId(client)` returns an opaque, WeakMap-legal identity for a bound client — the same object regardless of accessor wrapping depth. The cloud message persistence cache is now keyed on it instead of the per-mount accessor proxy. Removes `unwrapClientAccessor` and `getBoundClient` (introduced and replaced pre-release, never published). ([@Yonom](https://github.com/Yonom))

- [#5279](https://github.com/assistant-ui/assistant-ui/pull/5279) [`a196711`](https://github.com/assistant-ui/assistant-ui/commit/a1967113d52c6e5751af7ae4109c13b6a322fe23) - fix: cloud history adapter resolves the aui client at call time instead of capturing the client from the first render ([@Yonom](https://github.com/Yonom))

- [#5270](https://github.com/assistant-ui/assistant-ui/pull/5270) [`dcc41bb`](https://github.com/assistant-ui/assistant-ui/commit/dcc41bb50948f64744a052b22720f0f8dffa510e) - feat: render-bound immutable aui instances — derived scopes resolve to client instances during render and are frozen into the returned client; structural swaps produce a new client through React while value updates never change client identity. Removes the PartByIndexProvider lastPartRef guards and the useClientLookup stale-index clamp. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`9a7e776`](https://github.com/assistant-ui/assistant-ui/commit/9a7e77603d59b5e091ee922e2e087f0101679321), [`ae5f831`](https://github.com/assistant-ui/assistant-ui/commit/ae5f83129b20edb38b7f9e7f92b6c60f3c8fe8d9), [`f78e579`](https://github.com/assistant-ui/assistant-ui/commit/f78e5794d8d9d2f1c815485cb39a56f1072ed795), [`dcc41bb`](https://github.com/assistant-ui/assistant-ui/commit/dcc41bb50948f64744a052b22720f0f8dffa510e)]:
  - @assistant-ui/store@0.3.0
  - assistant-stream@0.3.29

## 0.2.23

### Patch Changes

- [#5202](https://github.com/assistant-ui/assistant-ui/pull/5202) [`6225d6a`](https://github.com/assistant-ui/assistant-ui/commit/6225d6a6e1bc1be99983e19441e62d0bbd849ac5) - fix: abort pending AssistantFrame tool calls when their run is cancelled ([@Kinfe123](https://github.com/Kinfe123))

- [#5262](https://github.com/assistant-ui/assistant-ui/pull/5262) [`801781c`](https://github.com/assistant-ui/assistant-ui/commit/801781c18b8097e0cd968f1421a43beaf41fdf24) - Restore the MessageRepository duplicate-id throw (it detects internal corruption); duplicate ids in an external-store messages array are now deduped at ingestion with a warning, keeping the last occurrence. ([@Yonom](https://github.com/Yonom))

- [#5250](https://github.com/assistant-ui/assistant-ui/pull/5250) [`d4bdf2c`](https://github.com/assistant-ui/assistant-ui/commit/d4bdf2c50f741912c1c165bd65441ff91bc632dc) - Warn instead of throw on recoverable inconsistencies: duplicate same-priority tool registrations merge with the latest registration taking precedence, duplicate message ids skip linking, stale client lookup indices are clamped, and null tool names in tool result messages are tolerated. ([@Yonom](https://github.com/Yonom))

- [#5208](https://github.com/assistant-ui/assistant-ui/pull/5208) [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a) - Adopt `erasableSyntaxOnly`; public enums are now `as const` objects. ([@Yonom](https://github.com/Yonom))

- [#5256](https://github.com/assistant-ui/assistant-ui/pull/5256) [`cee74f1`](https://github.com/assistant-ui/assistant-ui/commit/cee74f1302299f0cf662ee7ad83ea552a1a3ac2d) - fix: ExternalThread validates the adapter accept string on every addAttachment entry point ([@Yonom](https://github.com/Yonom))

- [#5237](https://github.com/assistant-ui/assistant-ui/pull/5237) [`cf839ff`](https://github.com/assistant-ui/assistant-ui/commit/cf839ff72efe8852072a1323b902e540f0a1d9d2) - feat: ExternalThread props for assistant-transport (isLoading, state, extras, onResume, onAddToolResult, onLoadExternalState, onResumeToolCall, attachmentAdapter; importExternalState); export ToolInvocationTracker from core internal; composer parentId, draft-restore, and part-status fixes ([@Yonom](https://github.com/Yonom))

- [#5116](https://github.com/assistant-ui/assistant-ui/pull/5116) [`396ea1f`](https://github.com/assistant-ui/assistant-ui/commit/396ea1fda2cbee9a254daba7531a50d5ac62b961) - fix(core): persist LocalRuntime runs paused for tool approval ([@serhiizghama](https://github.com/serhiizghama))

- [#5231](https://github.com/assistant-ui/assistant-ui/pull/5231) [`e1f27d8`](https://github.com/assistant-ui/assistant-ui/commit/e1f27d8ca87443569aede02ceba0ca99e1a9e4a3) - fix(core): preserve thread-list position when switchToThread's on-demand fetch settles after a concurrent list() ([@rupic-app](https://github.com/apps/rupic-app))

- [#5224](https://github.com/assistant-ui/assistant-ui/pull/5224) [`3e8f59e`](https://github.com/assistant-ui/assistant-ui/commit/3e8f59e1e0732f473cb190c9fcc423503ca4d32d) - fix: avoid reloading Cloud thread lists on unchanged runtime rerenders ([@Kinfe123](https://github.com/Kinfe123))

- [#5263](https://github.com/assistant-ui/assistant-ui/pull/5263) [`06f5266`](https://github.com/assistant-ui/assistant-ui/commit/06f5266bf8d7d347020c113c089b199b182a0099) - Same-priority duplicate tool registrations throw again. The `Tool` type gains an optional `overwrite` flag (discouraged escape hatch) that lets a later registration silently replace a same-priority tool of the same name; the flag is stripped from the merged output. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`f9c1b0f`](https://github.com/assistant-ui/assistant-ui/commit/f9c1b0fec5ac4cae09c1c9da77f901c0799140ad), [`235c17e`](https://github.com/assistant-ui/assistant-ui/commit/235c17e22acae8a643c583905f3bf90955651794), [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a), [`06f5266`](https://github.com/assistant-ui/assistant-ui/commit/06f5266bf8d7d347020c113c089b199b182a0099), [`d319637`](https://github.com/assistant-ui/assistant-ui/commit/d319637df1297b7aa589a77ff268467270a85386)]:
  - assistant-stream@0.3.28

## 0.2.22

### Patch Changes

- [#5089](https://github.com/assistant-ui/assistant-ui/pull/5089) [`908ec91`](https://github.com/assistant-ui/assistant-ui/commit/908ec91a15b247b629fbcee6fd8b7af620af6632) - fix: avoid reporting copy success without a clipboard handler ([@Kinfe123](https://github.com/Kinfe123))

- [#5126](https://github.com/assistant-ui/assistant-ui/pull/5126) [`0d0834d`](https://github.com/assistant-ui/assistant-ui/commit/0d0834d77967eb3f68198c48597a3bb9c6f474cb) - fix: refresh Cloud history persistence when the Cloud client changes ([@Kinfe123](https://github.com/Kinfe123))

- [#5163](https://github.com/assistant-ui/assistant-ui/pull/5163) [`3355098`](https://github.com/assistant-ui/assistant-ui/commit/33550987bbed0ffaa424218e4d415cb8a4191f72) - fix: restrict AssistantFrame provider messages to the parent window ([@Kinfe123](https://github.com/Kinfe123))

- [#5066](https://github.com/assistant-ui/assistant-ui/pull/5066) [`79034bb`](https://github.com/assistant-ui/assistant-ui/commit/79034bbfe8da82c3739969bf7b4cc744910d203a) - fix: settle thread runtime starts when stopped before mounting ([@Kinfe123](https://github.com/Kinfe123))

- [#5137](https://github.com/assistant-ui/assistant-ui/pull/5137) [`7207b19`](https://github.com/assistant-ui/assistant-ui/commit/7207b19041c4ceed31acc1b28d39836f99d4eae6) - fix: isolate speech synthesis listener failures ([@Kinfe123](https://github.com/Kinfe123))

- [#5090](https://github.com/assistant-ui/assistant-ui/pull/5090) [`b17d392`](https://github.com/assistant-ui/assistant-ui/commit/b17d3929d785cb418615d18b739fb9e3b7b53728) - fix: mark a cancelled local runtime run incomplete when the adapter returns without throwing ([@VihaanAgarwal](https://github.com/VihaanAgarwal))

- [#5091](https://github.com/assistant-ui/assistant-ui/pull/5091) [`20643e2`](https://github.com/assistant-ui/assistant-ui/commit/20643e299a3d9eeb73d73dca72d4b70220f4dc0b) - fix nested message runtime path references ([@Kinfe123](https://github.com/Kinfe123))

- [#5028](https://github.com/assistant-ui/assistant-ui/pull/5028) [`afacb10`](https://github.com/assistant-ui/assistant-ui/commit/afacb1081447b899e6e84df969ec1ac9b6d8609f) - test: verify compiler-sensitive hooks against the built package ([@Kinfe123](https://github.com/Kinfe123))

- [#5088](https://github.com/assistant-ui/assistant-ui/pull/5088) [`af6c945`](https://github.com/assistant-ui/assistant-ui/commit/af6c9450f0242c4eee3d9e03f82f20efe8c9a89b) - fix: preserve falsy runtime state values ([@Kinfe123](https://github.com/Kinfe123))

- [#5132](https://github.com/assistant-ui/assistant-ui/pull/5132) [`33924df`](https://github.com/assistant-ui/assistant-ui/commit/33924df40ad3463f4e589617876d2496f48936ec) - fix: stop auto-submitting a parse-error tool result when divergent argsText closes without a backend result ([@rupic-app](https://github.com/apps/rupic-app))

- [#5067](https://github.com/assistant-ui/assistant-ui/pull/5067) [`19cfdcd`](https://github.com/assistant-ui/assistant-ui/commit/19cfdcdfdc6778a3ed3f607f694787fe1ef54612) - fix: detect removed keys in shallow memoized state ([@Kinfe123](https://github.com/Kinfe123))

- [#5057](https://github.com/assistant-ui/assistant-ui/pull/5057) [`044def8`](https://github.com/assistant-ui/assistant-ui/commit/044def8b0c6173dbed5a888993c55933d6a81177) - fix: preserve the latest thread selection when switches finish out of order ([@Kinfe123](https://github.com/Kinfe123))

- [#5097](https://github.com/assistant-ui/assistant-ui/pull/5097) [`039b75f`](https://github.com/assistant-ui/assistant-ui/commit/039b75f91f189a8cb391bb6ea75c87cddefaaebb) - fix: support attachments without relying on a global File constructor ([@Kinfe123](https://github.com/Kinfe123))

- [#5112](https://github.com/assistant-ui/assistant-ui/pull/5112) [`fc6b4ad`](https://github.com/assistant-ui/assistant-ui/commit/fc6b4ad0c77d195bb69148536e52759d13df2a99) - fix: keep composer attachments visible while their upload is in flight ([@serhiizghama](https://github.com/serhiizghama))

- [#4847](https://github.com/assistant-ui/assistant-ui/pull/4847) [`121ee83`](https://github.com/assistant-ui/assistant-ui/commit/121ee830d7d26a7db0a8007c0394ffa86c7d56d9) - fix: preserve concurrent local thread metadata and history writes ([@Kinfe123](https://github.com/Kinfe123))

- [#4958](https://github.com/assistant-ui/assistant-ui/pull/4958) [`2b2587a`](https://github.com/assistant-ui/assistant-ui/commit/2b2587ac09bfe09d552915300b8dcf5b5bb7107d) - fix: preserve optimistic updates in invocation order ([@Kinfe123](https://github.com/Kinfe123))

- [#4981](https://github.com/assistant-ui/assistant-ui/pull/4981) [`ca80153`](https://github.com/assistant-ui/assistant-ui/commit/ca801537e02bbab09532d0f505992778d282dddb) - fix: handle failed composer append tasks ([@Kinfe123](https://github.com/Kinfe123))

- [#5081](https://github.com/assistant-ui/assistant-ui/pull/5081) [`e4ce1a2`](https://github.com/assistant-ui/assistant-ui/commit/e4ce1a2a59faaa117cd8bd819a7c2a5c3bc9c6a6) - fix: reject pending AssistantFrame tool calls when the host is disposed ([@Kinfe123](https://github.com/Kinfe123))

- [#5117](https://github.com/assistant-ui/assistant-ui/pull/5117) [`f2f5e83`](https://github.com/assistant-ui/assistant-ui/commit/f2f5e8361fa5cee5c67ede5b5dac239416aa32ac) - fix: handle failed local history loads ([@Kinfe123](https://github.com/Kinfe123))

- [#5177](https://github.com/assistant-ui/assistant-ui/pull/5177) [`ec8ee6a`](https://github.com/assistant-ui/assistant-ui/commit/ec8ee6a84975632c2ec28f20e7d9cb8a16573495) - fix: isolate public runtime event subscribers ([@Gujiassh](https://github.com/Gujiassh))

- [#5107](https://github.com/assistant-ui/assistant-ui/pull/5107) [`666aaab`](https://github.com/assistant-ui/assistant-ui/commit/666aaab6ac3a64ec0f58c3ae958186a9880d8764) - fix: prioritize backend tool results over stale argument parse errors ([@Solaris-star](https://github.com/Solaris-star))

- [#5078](https://github.com/assistant-ui/assistant-ui/pull/5078) [`c1b1750`](https://github.com/assistant-ui/assistant-ui/commit/c1b175040e49ecb82b43d2713536aef7a1f2300e) - fix: isolate realtime voice session listener errors ([@Kinfe123](https://github.com/Kinfe123))

- [#5113](https://github.com/assistant-ui/assistant-ui/pull/5113) [`f263c9e`](https://github.com/assistant-ui/assistant-ui/commit/f263c9e827f3ed96f6773b3d8d14f573e53ee941) - fix: apply pending mute state after voice session setup ([@Kinfe123](https://github.com/Kinfe123))

- [#5034](https://github.com/assistant-ui/assistant-ui/pull/5034) [`475fca3`](https://github.com/assistant-ui/assistant-ui/commit/475fca35d81a2f30909566e2b3703f5fbce76869) - fix: allow omitting externalId in RemoteThreadInitializeResponse ([@darreleng](https://github.com/darreleng))

- [#5039](https://github.com/assistant-ui/assistant-ui/pull/5039) [`8faad07`](https://github.com/assistant-ui/assistant-ui/commit/8faad07801875f2877635380179a18a7fd4f3193) - refactor: share parseDataUrl and httpUrlPattern from core internal ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5127](https://github.com/assistant-ui/assistant-ui/pull/5127) [`61518b9`](https://github.com/assistant-ui/assistant-ui/commit/61518b99c11c49f439fc9411187b1cb148777b79) - fix: keep derived part scopes stable while removed parts unmount ([@Kinfe123](https://github.com/Kinfe123))

- [#5120](https://github.com/assistant-ui/assistant-ui/pull/5120) [`1eb7275`](https://github.com/assistant-ui/assistant-ui/commit/1eb72757257d1919b2c198c8700deb79ff280253) - fix: generate Cloud attachment IDs without requiring Web Crypto ([@Kinfe123](https://github.com/Kinfe123))

- [#5171](https://github.com/assistant-ui/assistant-ui/pull/5171) [`c47bdf4`](https://github.com/assistant-ui/assistant-ui/commit/c47bdf475381d2b79abed6201157984afa1e22c4) - fix: isolate composer runtime event listener errors ([@rupic-app](https://github.com/apps/rupic-app))

- [#5144](https://github.com/assistant-ui/assistant-ui/pull/5144) [`de54334`](https://github.com/assistant-ui/assistant-ui/commit/de54334ab8416be1a5ec9ebcebc58258bb80cbd5) - fix: isolate thread runtime event listener errors ([@Kinfe123](https://github.com/Kinfe123))

- [#5122](https://github.com/assistant-ui/assistant-ui/pull/5122) [`2f69f68`](https://github.com/assistant-ui/assistant-ui/commit/2f69f682d2490c945acb378cdf33052e69d40790) - fix: preserve metadata.isOptimistic on user messages in fromThreadMessageLike ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5079](https://github.com/assistant-ui/assistant-ui/pull/5079) [`390e417`](https://github.com/assistant-ui/assistant-ui/commit/390e4177ca47f7ece839613ad0f076add9313328) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`8630186`](https://github.com/assistant-ui/assistant-ui/commit/8630186c86f651bd5e3db9901de14b3feff073ec), [`446a118`](https://github.com/assistant-ui/assistant-ui/commit/446a1187d38f3ca8ce12b1f0ac739400cb32d63e), [`a081656`](https://github.com/assistant-ui/assistant-ui/commit/a0816568bcb0632a67f6e09dc0c90e76cc2b50cc), [`25a5be0`](https://github.com/assistant-ui/assistant-ui/commit/25a5be0c8b7101a382ee7fc31102bdf4fb7ad114), [`47562fd`](https://github.com/assistant-ui/assistant-ui/commit/47562fd231b35fe41c61b437ff66021f9cf0e554), [`5e4dd9f`](https://github.com/assistant-ui/assistant-ui/commit/5e4dd9fd00161fd79df60821d2b9af0cd7ebcefd), [`5da0d93`](https://github.com/assistant-ui/assistant-ui/commit/5da0d93808089b9fca35667ab442dff196de46b8), [`85d4976`](https://github.com/assistant-ui/assistant-ui/commit/85d49764ca3585fc553257dafa00a47830727e36), [`5135400`](https://github.com/assistant-ui/assistant-ui/commit/5135400d054297889312b9ae03fe803443ee2fae), [`9a343db`](https://github.com/assistant-ui/assistant-ui/commit/9a343db871ceab7e574bfcec9ab22af0ddaf1841), [`666aaab`](https://github.com/assistant-ui/assistant-ui/commit/666aaab6ac3a64ec0f58c3ae958186a9880d8764), [`ba948d8`](https://github.com/assistant-ui/assistant-ui/commit/ba948d8192b8c4bf12cbe60ece4d0f2d11506aa6), [`44aac58`](https://github.com/assistant-ui/assistant-ui/commit/44aac5834cff3a4f985b3b0aefe31c8b7951732f), [`9402648`](https://github.com/assistant-ui/assistant-ui/commit/94026488709d1fcc4ed446f39e2dcb78f9eb1daf), [`4651ea5`](https://github.com/assistant-ui/assistant-ui/commit/4651ea5b003bcd56d82e0bb3de16f918d6722906), [`2bc6798`](https://github.com/assistant-ui/assistant-ui/commit/2bc6798346378fd6c1f8b7e8423fda162d7f3a27)]:
  - assistant-stream@0.3.27

## 0.2.21

### Patch Changes

- [#4728](https://github.com/assistant-ui/assistant-ui/pull/4728) [`2aca5e0`](https://github.com/assistant-ui/assistant-ui/commit/2aca5e09337b5b867562e6280b8cc6d49763e845) - feat: surface the upload failure reason on failed attachment status ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4961](https://github.com/assistant-ui/assistant-ui/pull/4961) [`908af6d`](https://github.com/assistant-ui/assistant-ui/commit/908af6d6104b355c3097fcf77367bed1bf5541b8) - fix(core): accept application/json text attachments and parameterized MIME types ([@Kinfe123](https://github.com/Kinfe123))

- [#4722](https://github.com/assistant-ui/assistant-ui/pull/4722) [`1b46551`](https://github.com/assistant-ui/assistant-ui/commit/1b465515f38be1d7d4e844ab5d95c90537745d15) - fix(core): log the swallowed CloudFileAttachmentAdapter upload error instead of discarding it ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4714](https://github.com/assistant-ui/assistant-ui/pull/4714) [`7865f67`](https://github.com/assistant-ui/assistant-ui/commit/7865f6730d0a98e43bc27d5a0482bc43f2678de5) - fix(core): CloudFileAttachmentAdapter now fails uploads that return an HTTP error status instead of attaching a dead link ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4754](https://github.com/assistant-ui/assistant-ui/pull/4754) [`438ecd3`](https://github.com/assistant-ui/assistant-ui/commit/438ecd350d5f14e5c5d329d6f4c0689b491c0845) - fix: preserve user attachments in Cloud history ([@Kinfe123](https://github.com/Kinfe123))

- [#4715](https://github.com/assistant-ui/assistant-ui/pull/4715) [`5a34e8c`](https://github.com/assistant-ui/assistant-ui/commit/5a34e8c2721b02e7a115d085bc09a447e0d3caa9) - fix: restore composer text and attachments when an attachment upload fails during send ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4971](https://github.com/assistant-ui/assistant-ui/pull/4971) [`5dbbac4`](https://github.com/assistant-ui/assistant-ui/commit/5dbbac4f49b6269c1017f11c9bf6da2909fa6c96) - refactor: host the shared JSON type guards in @assistant-ui/core/internal ([@okisdev](https://github.com/okisdev))

- [#4704](https://github.com/assistant-ui/assistant-ui/pull/4704) [`d3bd0ed`](https://github.com/assistant-ui/assistant-ui/commit/d3bd0ede457f50043ff59f8987f59b16c675ef01) - fix: re-convert cached messages when the converter callback or metadata changes, and re-parent children of skipped optimistic messages in repository export ([@samdickson22](https://github.com/samdickson22))

- [#4842](https://github.com/assistant-ui/assistant-ui/pull/4842) [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d) - feat: AssistantError taxonomy with severity and display metadata propagated through run error status. behavior note: local runtime run failures now store a structured AssistantError object in message status.error instead of a plain string; useMessageError keeps returning a human-readable string for both shapes, and code reading status.error directly should use isAssistantError or toAssistantError ([@okisdev](https://github.com/okisdev))

- [#4833](https://github.com/assistant-ui/assistant-ui/pull/4833) [`8282269`](https://github.com/assistant-ui/assistant-ui/commit/8282269f0864bc43c999cd209fbbee035ee53641) - feat: createSuggestionAdapter factory and AbortSignal forwarding for suggestion generation ([@okisdev](https://github.com/okisdev))

- [#4662](https://github.com/assistant-ui/assistant-ui/pull/4662) [`03ffe44`](https://github.com/assistant-ui/assistant-ui/commit/03ffe44808f4898a2862e608db7258682cf12383) - feat: infer tool argument types from Standard Schema parameters ([@Kinfe123](https://github.com/Kinfe123))

- [#4954](https://github.com/assistant-ui/assistant-ui/pull/4954) [`77c7b26`](https://github.com/assistant-ui/assistant-ui/commit/77c7b269795c7aad03ce83e7e574425c3e0f26c8) - fix: stop isJSONArray from consuming the array index as recursion depth ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4969](https://github.com/assistant-ui/assistant-ui/pull/4969) [`026a7ae`](https://github.com/assistant-ui/assistant-ui/commit/026a7aeabc8134d3ecb26127225ebf0070267261) - fix: resume the local runtime when a human tool returns a falsy result ([@serhiizghama](https://github.com/serhiizghama))

- [#4741](https://github.com/assistant-ui/assistant-ui/pull/4741) [`160b0af`](https://github.com/assistant-ui/assistant-ui/commit/160b0afa773b13a5e0f462cf05b7661baa1627f5) - fix: ignore malformed local thread storage ([@Kinfe123](https://github.com/Kinfe123))

- [#4675](https://github.com/assistant-ui/assistant-ui/pull/4675) [`c814c9c`](https://github.com/assistant-ui/assistant-ui/commit/c814c9cf562a66ab3864ca0472d667902ebc131b) - feat: support prefixed MCP toolkit tool names ([@Kinfe123](https://github.com/Kinfe123))

- [#4665](https://github.com/assistant-ui/assistant-ui/pull/4665) [`6be3b67`](https://github.com/assistant-ui/assistant-ui/commit/6be3b6781b3ddd178208bc9de15326ab35d496d4) - feat: support disabled MCP toolkit entries ([@Kinfe123](https://github.com/Kinfe123))

- [#4667](https://github.com/assistant-ui/assistant-ui/pull/4667) [`c590a21`](https://github.com/assistant-ui/assistant-ui/commit/c590a21a63405f5a52a6d372e003afca06cf4a1e) - feat: support disabled MCP toolkit tools ([@Kinfe123](https://github.com/Kinfe123))

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4898](https://github.com/assistant-ui/assistant-ui/pull/4898) [`a84cf6d`](https://github.com/assistant-ui/assistant-ui/commit/a84cf6ddc37ba7a7ea7244eb73e5d40a00ea5e24) - feat: plumb an optional serverId through MCP Apps metadata and host calls for multi-MCP routing ([@okisdev](https://github.com/okisdev))

- [#4806](https://github.com/assistant-ui/assistant-ui/pull/4806) [`9f99c46`](https://github.com/assistant-ui/assistant-ui/commit/9f99c46ca1ca724081466f97c7e17eda316e8fb3) - feat: preserve providerMetadata on text, reasoning, and tool-call message parts ([@DLOVRIC2](https://github.com/DLOVRIC2))

  The AI SDK message converter already kept `providerMetadata` on source parts but
  dropped it on text, reasoning, and tool-call parts (where the AI SDK surfaces it
  as `callProviderMetadata`). Provider- or app-scoped metadata such as agent
  attribution now survives the conversion to assistant-ui messages.

- [#4650](https://github.com/assistant-ui/assistant-ui/pull/4650) [`e3aba86`](https://github.com/assistant-ui/assistant-ui/commit/e3aba86b7a788261d25921e4a58cebbe7a59fb44) - fix: make the default attachment adapter work without FileReader (Node, react-ink, SSR) by sharing a single getFileDataURL from @assistant-ui/core/internal, whose base64 fallback chunks large inputs and works on runtimes without Buffer ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4901](https://github.com/assistant-ui/assistant-ui/pull/4901) [`25f9eb2`](https://github.com/assistant-ui/assistant-ui/commit/25f9eb2caacade2e5522f92e3221ee8173da0608) - refactor: host the streaming-stable tool-args stringifier in @assistant-ui/core/internal ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4887](https://github.com/assistant-ui/assistant-ui/pull/4887) [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4744](https://github.com/assistant-ui/assistant-ui/pull/4744) [`ef81c86`](https://github.com/assistant-ui/assistant-ui/commit/ef81c869a3292175a32f0d924e911564a07d439b) - fix: include thread ids in thread list runtime errors ([@Kinfe123](https://github.com/Kinfe123))

- [#4943](https://github.com/assistant-ui/assistant-ui/pull/4943) [`5ade3a5`](https://github.com/assistant-ui/assistant-ui/commit/5ade3a500498b59a4449f46d443ced8a1e3136be) - fix: keep tool-args key-order caches independent for keys containing dots or brackets ([@okisdev](https://github.com/okisdev))

- [#4956](https://github.com/assistant-ui/assistant-ui/pull/4956) [`1f284ac`](https://github.com/assistant-ui/assistant-ui/commit/1f284ac2f4e20b0daebfdb6829a44ba0a56033b3) - fix: generate unique IDs for built-in file attachments ([@Kinfe123](https://github.com/Kinfe123))

- [#4957](https://github.com/assistant-ui/assistant-ui/pull/4957) [`65ba32a`](https://github.com/assistant-ui/assistant-ui/commit/65ba32a956661804203450cfb9a2b0285450da9d) - fix: complete unsupported title generation streams ([@Kinfe123](https://github.com/Kinfe123))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`43b8ce8`](https://github.com/assistant-ui/assistant-ui/commit/43b8ce862520e1f53d837407c5fcd7106c9ffd7c), [`1e926b6`](https://github.com/assistant-ui/assistant-ui/commit/1e926b68a8f61d5d099a53c89ad25b168872b853), [`d6c7571`](https://github.com/assistant-ui/assistant-ui/commit/d6c757149df4cc66aa3261a3bd3beb041cac6c49), [`4d7a447`](https://github.com/assistant-ui/assistant-ui/commit/4d7a4479b2dd673e3f5a356c4dd763f3aa72053d), [`ca751f4`](https://github.com/assistant-ui/assistant-ui/commit/ca751f41905a82e9b1622d100af62b8b31314a5c), [`38bf104`](https://github.com/assistant-ui/assistant-ui/commit/38bf1045406da7eff1b9c5847e4e7db96d327c2c), [`19b2a00`](https://github.com/assistant-ui/assistant-ui/commit/19b2a00add7f1900bc3fed579759400fc241747c), [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98), [`c2d2271`](https://github.com/assistant-ui/assistant-ui/commit/c2d2271b9709c235da18036a0edd5283ce279916), [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d), [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a), [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac)]:
  - assistant-stream@0.3.26

## 0.2.20

### Patch Changes

- [#4653](https://github.com/assistant-ui/assistant-ui/pull/4653) [`523e0b5`](https://github.com/assistant-ui/assistant-ui/commit/523e0b563a71a656f050473c42c414b26c2d5ab4) - fix: skip malformed generative UI component nodes ([@Kinfe123](https://github.com/Kinfe123))

- Updated dependencies [[`f833bc1`](https://github.com/assistant-ui/assistant-ui/commit/f833bc118b49641f3f6e0ab22bcfc63bf0a04408)]:
  - assistant-stream@0.3.25

## 0.2.19

### Patch Changes

- [#4497](https://github.com/assistant-ui/assistant-ui/pull/4497) [`ddc40b7`](https://github.com/assistant-ui/assistant-ui/commit/ddc40b7791563057749ecf1121e15d19574479ff) - fix: tolerate reasoning and image content blocks that omit their declared fields ([@okisdev](https://github.com/okisdev))

- [#4466](https://github.com/assistant-ui/assistant-ui/pull/4466) [`ea52de0`](https://github.com/assistant-ui/assistant-ui/commit/ea52de06368853b7af7ac6755b157ec5305a8494) - refactor: add an internal createRuntimeExtras helper shared by external-store adapter authors ([@okisdev](https://github.com/okisdev))

- [#4548](https://github.com/assistant-ui/assistant-ui/pull/4548) [`29c6fdb`](https://github.com/assistant-ui/assistant-ui/commit/29c6fdbc8ede04fb2647b0a47184003ee3c2f090) - feat(core): add shared client-side streaming timing primitive (`useStreamingTiming` + pure `stepStreamingTiming`) ([@okisdev](https://github.com/okisdev))

- [#4543](https://github.com/assistant-ui/assistant-ui/pull/4543) [`d0987a3`](https://github.com/assistant-ui/assistant-ui/commit/d0987a32540880e5058ee529fd52a3efb4298706) - external-store: add `unstable_onBranchChange` adapter callback that fires on explicit `switchToBranch`, emitting the canonical (persisted) head and visible message ids, deduped by head ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#4310](https://github.com/assistant-ui/assistant-ui/pull/4310) [`0c51b90`](https://github.com/assistant-ui/assistant-ui/commit/0c51b905d22418b93532636b1028c080ecc819e0) - feat: add `unstable_` interactables API; restore and deprecate the previous interactables API ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

  The redesigned interactables API is now available as an additive `unstable_*` surface for building editable, in-message UI while preserving the existing stable API for compatibility.

  - `unstable_useInteractable(name, config)` registers an interactable and returns its state plus methods in one hook.
  - Each unstable interactable name gets one stable `update_{name}` tool. When multiple instances share a name, the tool targets an instance by `id`.
  - Thread-scoped interactables rendered inside message parts expose `version`, including the state for that message, whether it is the latest tool-driven version, and `restore()`.
  - Added `unstable_interactableTool(...)` for defining a creating tool and its in-message render UI together.
  - Added `unstable_useInteractableVersions(id, name)` for version history UIs.
  - Persistence adapters can now provide `load()` and be passed directly to `unstable_Interactables({ persistence })`.

  The previous `useAssistantInteractable` / `useInteractableState` / `Interactables` API remains available unchanged and is marked deprecated. Existing apps do not need to migrate immediately.

  Migration notes for the unstable API:

  ```diff
  - const id = useAssistantInteractable("taskBoard", config);
  - const [state, { setState }] = useInteractableState(id, initialState);
  + const [state, { id, setState }] = unstable_useInteractable("taskBoard", config);
  ```

  - Use `unstable_interactables: unstable_Interactables()` when registering the unstable scope.
  - `unstable_useInteractableState(id)` is intended for secondary readers and returns `undefined` until the owner registers.
  - The unstable API uses per-name update tools (`update_{name}`) with an `id` parameter instead of legacy per-instance tools (`update_{name}_{id}`).
  - A top-level `id` field in `stateSchema` is reserved for instance addressing. Rename domain state fields to `itemId`, `recordId`, etc. if the model should edit them.
  - Model selection should be represented as ordinary state in the unstable API; the legacy `selected` registration prop and `setSelected` method remain available on the deprecated stable API.

- [#4482](https://github.com/assistant-ui/assistant-ui/pull/4482) [`3a8f685`](https://github.com/assistant-ui/assistant-ui/commit/3a8f685e23a3e7ad76ac41e3ce6fff05714e04d3) - feat: add `onThreadIdChange` to the remote thread list runtime so `threadId` can be used as a managed/controlled value (e.g. synced to a URL). Only the settled remote ID is emitted; the transient optimistic local ID is never surfaced. ([@Yonom](https://github.com/Yonom))

- [#4567](https://github.com/assistant-ui/assistant-ui/pull/4567) [`ec6adf4`](https://github.com/assistant-ui/assistant-ui/commit/ec6adf4adc91fe12c7de47fc93adcc347ece8245) - fix: make PartPrimitive.Messages props a discriminated union so rendering with neither components nor children is a compile error ([@ephraimduncan](https://github.com/ephraimduncan))

- [#4542](https://github.com/assistant-ui/assistant-ui/pull/4542) [`4acd4c0`](https://github.com/assistant-ui/assistant-ui/commit/4acd4c0f608da1c62bf23a666bc0fec870a27dca) - add unstable id-keyed thread message rendering APIs for virtualized and custom message lists. `unstable_useThreadMessageIds()` returns the thread's message ids (stable array identity across content-only updates), and `ThreadPrimitive.Unstable_MessageById` renders a single message by id with the same component surface as `MessageByIndex`. A missing or removed id renders `null` instead of throwing. ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- Updated dependencies [[`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff)]:
  - assistant-stream@0.3.24

## 0.2.18

### Patch Changes

- [#4426](https://github.com/assistant-ui/assistant-ui/pull/4426) [`68dfbaa`](https://github.com/assistant-ui/assistant-ui/commit/68dfbaa348fba7ccec251c63d0c5cc8765e42a64) - chore: mark `generateId` and `fromThreadMessageLike` as experimental ([@okisdev](https://github.com/okisdev))

  these two utilities became public in [#4414](https://github.com/assistant-ui/assistant-ui/issues/4414). they now carry an `@deprecated` JSDoc noting the API is experimental and may change without notice, matching how the other unstable public utilities (e.g. `bindExternalStoreMessage`) are flagged. the distribution packages (`@assistant-ui/react`, `@assistant-ui/react-native`, `@assistant-ui/react-ink`) re-export them, so the annotation lands in their published types too.

- [#4420](https://github.com/assistant-ui/assistant-ui/pull/4420) [`fe24ad6`](https://github.com/assistant-ui/assistant-ui/commit/fe24ad645e292cc77d9bdda6b0c18ccd8be23096) - feat(react-ag-ui): apply external state from `ThreadHistoryAdapter.load()` ([@dkachur1](https://github.com/dkachur1))

  `onSwitchToThread` already applies returned `state` via `loadExternalState`, but the history `load()` path did not, so state restored on a fresh page load was dropped. `ThreadHistoryAdapter.load()` may now return an optional `state`, and `AgUiThreadRuntimeCore` applies it — making both load paths symmetric.

## 0.2.17

### Patch Changes

- [#4414](https://github.com/assistant-ui/assistant-ui/pull/4414) [`344f737`](https://github.com/assistant-ui/assistant-ui/commit/344f7370511f7238db17e1982f2a43a10829604c) - feat: export `fromThreadMessageLike` and `generateId` from the public API ([@okisdev](https://github.com/okisdev))

  these two utilities were only reachable via `@assistant-ui/core/internal`, so materializing a `ThreadMessageLike` into a `ThreadMessage`, or generating an id for a hand-built message, meant reaching into internals (the first-party ag-ui and a2a runtimes already did). they are now exported from `@assistant-ui/core`, `@assistant-ui/react`, `@assistant-ui/react-native`, and `@assistant-ui/react-ink`. also removes the now-redundant duplicate listing of both from the unstable `INTERNAL` namespace (the one in-repo consumer, the with-ffmpeg example, now uses the public export).

- [#4415](https://github.com/assistant-ui/assistant-ui/pull/4415) [`a2e21ee`](https://github.com/assistant-ui/assistant-ui/commit/a2e21ee797761907db9b7e4559da2a41afd00fc9) - perf: sync the external-store `messageRepository` incrementally instead of clear()+import() ([@okisdev](https://github.com/okisdev))

  when an `ExternalStoreAdapter` drives the thread via `messageRepository`, each update tore the whole repository down (`clear()`) and rebuilt it from scratch (`import()`). it now diffs against the current repository (add or update incoming messages, delete the ones no longer present), so unchanged messages keep their existing per-message repository state instead of being recreated, and short-circuits when only `isRunning` flips on an unchanged repository reference. behavior is unchanged; this removes the teardown/rebuild churn on high-frequency streaming that previously pushed consumers to subclass the runtime core.

## 0.2.16

### Patch Changes

- [#4393](https://github.com/assistant-ui/assistant-ui/pull/4393) [`434bba5`](https://github.com/assistant-ui/assistant-ui/commit/434bba5f7c59ab7cf6f1c78a8898fd4d3addb12d) - fix: resolve typecheck regressions ([@Yonom](https://github.com/Yonom))

- [#4392](https://github.com/assistant-ui/assistant-ui/pull/4392) [`4cc7eaa`](https://github.com/assistant-ui/assistant-ui/commit/4cc7eaac61d68ae970b998465bb7e5c722cc9dda) - chore: update peer and dependency ranges for @assistant-ui/tap 0.9 ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`434bba5`](https://github.com/assistant-ui/assistant-ui/commit/434bba5f7c59ab7cf6f1c78a8898fd4d3addb12d)]:
  - assistant-stream@0.3.23

## 0.2.15

### Patch Changes

- [#4367](https://github.com/assistant-ui/assistant-ui/pull/4367) [`c207bcd`](https://github.com/assistant-ui/assistant-ui/commit/c207bcda24468c1ae6e5adb61054a3682d3ff1d8) - feat: add reasoningEffort to LanguageModelConfig ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#4385](https://github.com/assistant-ui/assistant-ui/pull/4385) [`ae59baf`](https://github.com/assistant-ui/assistant-ui/commit/ae59baf3bb9b1779f403d378aca19bb3d83781ff) - feat: precompile packages with React Compiler ([@Yonom](https://github.com/Yonom))
  - aui-build runs React Compiler over packages that depend on tap and remaps `react/compiler-runtime` to the tap shim subpath, so compiled hooks and components work both in React components and inside tap resource renders
  - `@assistant-ui/tap/react-shim` exports `useMemoCache` (tap inside a resource render, `React.__COMPILER_RUNTIME.c` otherwise, with a React 18 polyfill); new `@assistant-ui/tap/react-shim/compiler-runtime` subpath mirrors `react/compiler-runtime`'s `c` export
  - tap implements `useSyncExternalStore` and a no-op `useDebugValue`; `useSubscribable` now builds on `useSyncExternalStore` so its store reads stay visible to the compiler
  - `AssistantProviderBase` opts out via `"use no memo"` because the runtime receives options through an effect inside a re-rendered child element

- [#4378](https://github.com/assistant-ui/assistant-ui/pull/4378) [`4583ca7`](https://github.com/assistant-ui/assistant-ui/commit/4583ca7477c834ef0906e7268005b469c7300cbe) - feat: approval options vocabulary on tool approvals. `ToolCallMessagePart.approval` gains request-supplied `options` (machine-readable kinds allow-once / allow-always / reject-once / reject-always, open to `_`-prefixed custom kinds), a recorded `optionId`, and a terminal `resolution` ("cancelled" | "expired") for non-decision outcomes. `respondToApproval` additionally accepts `{ optionId }`, resolved in core against the option's kind; custom kinds require an explicit `approved`. `ExternalThread` gains an `onRespondToToolApproval` callback. The kit approval bar renders supplied options with an opt-in confirmation step showing the grants an option would persist. Persistence stays host-owned. ([@okisdev](https://github.com/okisdev))

- [#4379](https://github.com/assistant-ui/assistant-ui/pull/4379) [`94cc028`](https://github.com/assistant-ui/assistant-ui/commit/94cc02875b4e813e1af7020709511bb5f61e6067) - feat: per-tool-call timing and stall detection. `ToolCallMessagePart` gains a `timing` field (`{ startedAt, completedAt? }` in epoch ms), auto-populated by the assistant-stream accumulator at part start and result, and accepted on `ThreadMessageLike` for external-store hosts. New `useToolCallElapsed()` hook returns the call's elapsed milliseconds, ticking once per second while running; `unstable_useMessageStallDetection({ thresholdMs })` reports mid-run output stalls by watching a message content fingerprint. The kit `ToolFallback` trigger renders the duration when timing is present. ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`94cc028`](https://github.com/assistant-ui/assistant-ui/commit/94cc02875b4e813e1af7020709511bb5f61e6067)]:
  - assistant-stream@0.3.22

## 0.2.14

### Patch Changes

- [#4340](https://github.com/assistant-ui/assistant-ui/pull/4340) [`ab8e5bc`](https://github.com/assistant-ui/assistant-ui/commit/ab8e5bc8650b1e39c8f01ab6c0efb80aa8baf723) - fix: exclude reasoning parts from copied message text ([@serhiizghama](https://github.com/serhiizghama))

  `getCopyText` filtered parts with `"text" in part`, which also matched `reasoning` parts (they carry a `text` field), leaking the model's chain-of-thought into the clipboard. Both copy paths now delegate to the canonical `getThreadMessageText`, so copy returns only `type: "text"` content — consistent with the rest of the runtime.

- [#4359](https://github.com/assistant-ui/assistant-ui/pull/4359) [`59d252f`](https://github.com/assistant-ui/assistant-ui/commit/59d252fa09c1511acd7e31c9d8178514c5a5cb77) - feat: branch switching for the ExternalThread client ([@okisdev](https://github.com/okisdev))

  `ExternalThread` accepts an optional `branches` adapter (`ExternalThreadBranchAdapter` in `@assistant-ui/core`, re-exported from `@assistant-ui/react`): `getBranches(messageId)` returns ordered sibling branch ids and `switchToBranch(branchId)` makes a sibling visible by swapping the `messages` array. messages with more than one sibling get real `branchNumber`/`branchCount`, which is what shows the branch picker; `capabilities.switchToBranch` is set for parity with the legacy external store. without the adapter, behavior is unchanged.

- [#4347](https://github.com/assistant-ui/assistant-ui/pull/4347) [`feecac3`](https://github.com/assistant-ui/assistant-ui/commit/feecac38c6ba0f8f30ec356376d1d6b19188e08f) - feat: support tool approvals on the local runtime ([@okisdev](https://github.com/okisdev))

  `LocalRuntime.respondToToolApproval` previously threw "Local runtime does not support tool approvals". the local runtime now implements the approval gate natively, treating the `ChatModelAdapter` as the server side of the protocol: the adapter emits `approval: { id }` on a tool call part and ends the run with `requires-action`. a pending approval pauses the run (previously `shouldContinue` ignored approvals, so an unlisted tool call carrying one re-invoked the adapter in a loop). denying records the decision and synthesizes an error result (`{ error: reason || "Tool approval denied" }` with `isError: true`, matching the AI SDK v6 denial shape); approving records the decision and resumes the run once every gate on the message is decided, with the decisions readable via `unstable_getMessage()`. tool calls carrying an approval are exempt from the `unstable_humanToolNames` result requirement, and a gated call that receives a result via `addToolResult` counts as resolved, so neither combination deadlocks.

  resumed runs (from `respondToToolApproval` and `addToolResult` alike) now go through the same run loop as `startRun`: they continue multi-step turns instead of stalling after one roundtrip, emit `runStart`/`runEnd` events, mark the message queue busy so a concurrent send no longer aborts the in-flight roundtrip, and regenerate suggestions on completion. `addToolResult` also notifies subscribers when it records a result without resuming. `resumeToolCall` still throws, now with an error that points at the supported alternatives, and the `unstable_humanToolNames` JSDoc no longer describes the pause as an approval ([#4339](https://github.com/assistant-ui/assistant-ui/issues/4339)).

- [#4325](https://github.com/assistant-ui/assistant-ui/pull/4325) [`5a4f20e`](https://github.com/assistant-ui/assistant-ui/commit/5a4f20e75dcd93aeb70a4a5582a0a5a1f870b4f2) - chore: update @assistant-ui/tap dependency ranges to ^0.7.0 ([@Yonom](https://github.com/Yonom))

- [#4328](https://github.com/assistant-ui/assistant-ui/pull/4328) [`f10b8ae`](https://github.com/assistant-ui/assistant-ui/commit/f10b8ae6659ed8df8b0c25b5bb2bb8cfa7d7a718) - feat: expose `lastMessageAt` on thread list items, populated from the cloud thread list adapter ([@okisdev](https://github.com/okisdev))

- [#4351](https://github.com/assistant-ui/assistant-ui/pull/4351) [`1fb5862`](https://github.com/assistant-ui/assistant-ui/commit/1fb586241534064fa48e3498f422bdaa7f382139) - fix: stable identity for grouped message parts across reorders ([@okisdev](https://github.com/okisdev))

  tool groups (and chain-of-thought groups) in `MessagePrimitive.Parts` and group nodes in `MessagePrimitive.GroupedParts` are now keyed by the id of their first part (`toolCallId`) instead of their positional index, and tool parts inside a group are keyed by their own id. when a message's parts array re-orders between live streaming and the settled shape, group and part React identity now survives the re-slice, so collapse/open state no longer resets. groups whose first part has no id keep their structural key, and duplicate ids fall back to structural keys, so keys stay unique.

## 0.2.13

### Patch Changes

- [#4315](https://github.com/assistant-ui/assistant-ui/pull/4315) [`60ef0e9`](https://github.com/assistant-ui/assistant-ui/commit/60ef0e9ed26ceab722468332ff93c4751cc631fb) - feat: add runtime support for deleting messages ([@Yonom](https://github.com/Yonom))

- [#4318](https://github.com/assistant-ui/assistant-ui/pull/4318) [`1b6a0d6`](https://github.com/assistant-ui/assistant-ui/commit/1b6a0d6ae40b343b233c8c12ab119b13c43cb69b) - feat(tap): resources carry all hook arguments; elements are `{ hook, args }` ([@Yonom](https://github.com/Yonom))

  A `ResourceElement` is now `{ hook, args }` (was `{ type, props }`): the underlying hook plus the full tuple of arguments to call it with. This lets a resource take multiple positional arguments, exactly like a hook, and makes hosting just `hook(...args)`:

  ```ts
  const usePair = (a: number, b: string) => ({ a, b });
  const Pair = resource(usePair);
  const element = Pair(1, "hi"); // { hook: usePair, args: [1, "hi"] }
  ```

  The single-object case is unchanged ergonomically (`Counter({ initialValue: 0 })` still works; its `args` is just `[{ initialValue: 0 }]`), so existing resources and call sites are unaffected. `resource()`'s overloads collapse into one variadic signature, and the `fnSymbol` / `callResourceFn` indirection is gone (the element holds the hook directly; `renderResourceFiber` calls `fiber.hook(...args)`).

  Breaking (internal/advanced):
  - The second type parameter of `Resource` / `ResourceElement` / `ContravariantResource` now means the argument tuple `A extends readonly unknown[]` rather than a single payload `P`. Explicit two-arg annotations must wrap the payload in a tuple (e.g. `ResourceElement<R, [Props]>`).
  - A resource's identity is now its hook. Reading `element.props` becomes `element.args[0]`; reading `element.type` becomes `element.hook`. `attachTransformScopes` is now keyed by (and called with) the hook rather than the factory.
  - `useResource(element, deps)`'s second arg is unchanged in behavior (renamed `argsDeps`).

- [#4318](https://github.com/assistant-ui/assistant-ui/pull/4318) [`1b6a0d6`](https://github.com/assistant-ui/assistant-ui/commit/1b6a0d6ae40b343b233c8c12ab119b13c43cb69b) - refactor: adopt the extracted-hook convention for resources ([@Yonom](https://github.com/Yonom))

  A resource body is a hook, so resources are now authored as a `use`-prefixed hook
  wrapped with `resource()`:

  ```ts
  const useCounter = () => { ... };
  const Counter = resource(useCounter);
  ```

  `resource()` turns a hook into a Resource; `useResource(Counter(props))` turns it
  back into a hook call. Extracting the body to a `use`-prefixed hook lets React's
  stock rules-of-hooks and exhaustive-deps lint resource bodies directly. No
  public API or runtime behavior changes.

## 0.2.12

### Patch Changes

- Updated dependencies:
  - @assistant-ui/tap@0.6.1

## 0.2.11

### Patch Changes

- [#4271](https://github.com/assistant-ui/assistant-ui/pull/4271) [`2a84174`](https://github.com/assistant-ui/assistant-ui/commit/2a8417422996920c4a58be80eddc1c1740158518) - feat: expose `joinStrategy` on `useAISDKRuntime` / `useChatRuntime` ([@okisdev](https://github.com/okisdev))

  the new AI SDK runtime always merged consecutive `role: "assistant"` UIMessages into a single rendered turn, with no supported way to opt out (the converter accepts `joinStrategy` but the runtime never forwarded it, and `AISDKMessageConverter` is not exported). this follows up on [#1633](https://github.com/assistant-ui/assistant-ui/issues/1633), where the same knob shipped on the legacy `useVercelUseChatRuntime` as `unstable_joinStrategy`. pass `joinStrategy: "none"` to keep proactive or history loaded consecutive assistant messages as separate turns.

  core now exports a shared `JoinStrategy` type so the `"concat-content" | "none"` union has a single source of truth across the converter and the runtimes.

- [#4255](https://github.com/assistant-ui/assistant-ui/pull/4255) [`a0a0769`](https://github.com/assistant-ui/assistant-ui/commit/a0a076915dafdb7152c9fde75b40cfddebcb2676) - feat: check the generative compiler version against the core package compatibility range ([@Yonom](https://github.com/Yonom))

- [#4260](https://github.com/assistant-ui/assistant-ui/pull/4260) [`19c5b5f`](https://github.com/assistant-ui/assistant-ui/commit/19c5b5f3b1616a82ddfa928325c5e02c5786e867) - fix: make defineToolkit usable for plain runtime toolkits ([@Yonom](https://github.com/Yonom))

- [#4246](https://github.com/assistant-ui/assistant-ui/pull/4246) [`dbdfb15`](https://github.com/assistant-ui/assistant-ui/commit/dbdfb15e8b609d3886c71fedb25a9d8345e5fc3c) - feat: message queuing for external-store, langgraph, and local runtimes ([@okisdev](https://github.com/okisdev))

  the composer can now stay usable while a run is in progress: a message sent during a run is held in `composer.queue` (rendered via `ComposerPrimitive.Queue` / `QueueItemPrimitive.*`) and processed once the run settles. external-store adapters opt in by providing a `queue` adapter (typically built with the new `createMessageQueue` helper); `useLangGraphRuntime` and `useLocalRuntime` opt in via `unstable_enableMessageQueue`. `ExternalThreadQueueAdapter` now lives in `@assistant-ui/core` (still re-exported from `@assistant-ui/react`).

- [#4249](https://github.com/assistant-ui/assistant-ui/pull/4249) [`ca191dc`](https://github.com/assistant-ui/assistant-ui/commit/ca191dc63f4a63c7d3f98566e9febd7d7f857aec) - feat: add externalTool for render-only generative toolkit entries ([@Yonom](https://github.com/Yonom))

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4256](https://github.com/assistant-ui/assistant-ui/pull/4256) [`44ff4bf`](https://github.com/assistant-ui/assistant-ui/commit/44ff4bf5765ec2675454362a00214cd9de5cfb60) - feat: rename hitlTool to humanTool while keeping deprecated compatibility aliases ([@Yonom](https://github.com/Yonom))

- [#4245](https://github.com/assistant-ui/assistant-ui/pull/4245) [`26a365b`](https://github.com/assistant-ui/assistant-ui/commit/26a365bb2b5bf840e21cd0caf1870627fb57c045) - fix: make `SimpleTextAttachmentAdapter` and `SimpleImageAttachmentAdapter` work without `FileReader`. they read files via the browser only `FileReader`, so sending an attachment in a non browser runtime (e.g. `@assistant-ui/react-ink` in a terminal) threw `ReferenceError: FileReader is not defined`. the adapters now feature detect: they keep using `FileReader` when it exists (browser, and React Native whose Blob polyfill provides it) and fall back to `file.text()` / `file.arrayBuffer()` in Node. output is byte identical across all three environments, so `@assistant-ui/react`, `@assistant-ui/react-native`, and `@assistant-ui/react-ink` all keep re-exporting the same core implementation. ([@ShobhitPatra](https://github.com/ShobhitPatra))

- Updated dependencies [[`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc)]:
  - assistant-stream@0.3.21

## 0.2.10

### Patch Changes

- [#4234](https://github.com/assistant-ui/assistant-ui/pull/4234) [`4145caa`](https://github.com/assistant-ui/assistant-ui/commit/4145caaa23452f38c71366b55c03f8ec4da3fd54) - fix: infer `defineToolkit` streamCall argument readers from Standard Schema parameters ([@Yonom](https://github.com/Yonom))

- [#4212](https://github.com/assistant-ui/assistant-ui/pull/4212) [`5fe118d`](https://github.com/assistant-ui/assistant-ui/commit/5fe118d6e61fd661859ee0d6b5ef10a370992a84) - feat: add MCP server support to generative toolkits ([@Yonom](https://github.com/Yonom))

- [#4213](https://github.com/assistant-ui/assistant-ui/pull/4213) [`dcd5897`](https://github.com/assistant-ui/assistant-ui/commit/dcd5897f6dd6ca6bfe6978c3c03371e070965eab) - feat: add provider-executed tool support to generative toolkits ([@Yonom](https://github.com/Yonom))

- [#4208](https://github.com/assistant-ui/assistant-ui/pull/4208) [`0558db2`](https://github.com/assistant-ui/assistant-ui/commit/0558db28952fcd1c05a2ea3f15020cf50ca52489) - feat: add `updateCustom` to thread list runtimes, adapters, and clients ([@okisdev](https://github.com/okisdev))

- [#4214](https://github.com/assistant-ui/assistant-ui/pull/4214) [`69540af`](https://github.com/assistant-ui/assistant-ui/commit/69540af906f4301af0fd453b0ab425fd62703a46) - feat: add renderText helpers for tool call status text ([@Yonom](https://github.com/Yonom))

- [#4199](https://github.com/assistant-ui/assistant-ui/pull/4199) [`d9b3119`](https://github.com/assistant-ui/assistant-ui/commit/d9b311977759818fcdcea6037c938e7070276f47) - feat: a `defineToolkit` entry may now be an already-formed `ToolDefinition` (carrying its own `type`), not only an inline definition whose `type` the compiler infers. This is what lets a factory like `new JSONGenerativeUI({ library }).present()` be used directly as a tool. ([@Yonom](https://github.com/Yonom))

  Renames the authoring types to match `defineToolkit`: `ToolkitDeclaration` → `ToolkitDefinition`, and adds `ToolkitDefinitionEntry` (the union of an inline tool definition and a pre-formed `ToolDefinition`). The per-tool inline type is now an internal `ToolkitDefinitionInput` and is no longer exported.

- [#4236](https://github.com/assistant-ui/assistant-ui/pull/4236) [`ae54c55`](https://github.com/assistant-ui/assistant-ui/commit/ae54c55c8c8b0f9e9ef455ced1498f37d998c6cb) - feat: add `stubTool()` and experimental `useAuiToolOverrides()` for locally executed generative toolkit tools ([@Yonom](https://github.com/Yonom))

- [#4235](https://github.com/assistant-ui/assistant-ui/pull/4235) [`7640b31`](https://github.com/assistant-ui/assistant-ui/commit/7640b319f704414bd5eb197f34e11ae0b2324a1d) - Deprecate component tool registration APIs in favor of toolkit registrations. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`cba2b42`](https://github.com/assistant-ui/assistant-ui/commit/cba2b42c26083e730ae07194186ab4473f9f4cf3), [`58f80e0`](https://github.com/assistant-ui/assistant-ui/commit/58f80e09b51a9d025403f8692c3f41adc6d403e0), [`78ff336`](https://github.com/assistant-ui/assistant-ui/commit/78ff336028ce125608a4b716a93a2519ad6d9eab), [`5fe118d`](https://github.com/assistant-ui/assistant-ui/commit/5fe118d6e61fd661859ee0d6b5ef10a370992a84), [`dcd5897`](https://github.com/assistant-ui/assistant-ui/commit/dcd5897f6dd6ca6bfe6978c3c03371e070965eab), [`ae54c55`](https://github.com/assistant-ui/assistant-ui/commit/ae54c55c8c8b0f9e9ef455ced1498f37d998c6cb)]:
  - assistant-stream@0.3.20
  - assistant-cloud@0.1.31
  - @assistant-ui/store@0.2.13
  - @assistant-ui/tap@0.5.14

## 0.2.9

### Patch Changes

- [#4176](https://github.com/assistant-ui/assistant-ui/pull/4176) [`27ae936`](https://github.com/assistant-ui/assistant-ui/commit/27ae936dec6dc5d05d21fd892af0a8e1db61928e) - feat: add the `ToolkitDeclaration` / `ToolkitDeclarationDefinition` types for authoring a toolkit permissively (a backend tool may declare `description`/`parameters`/`execute`); the canonical `Toolkit` keeps those fields erased. Author with `defineToolkit()` from `@assistant-ui/react`, which the `"use generative"` compiler strips per build. ([@Yonom](https://github.com/Yonom))

- [#4176](https://github.com/assistant-ui/assistant-ui/pull/4176) [`27ae936`](https://github.com/assistant-ui/assistant-ui/commit/27ae936dec6dc5d05d21fd892af0a8e1db61928e) - feat: move the `defineToolkit` and `hitl` use-generative markers from `@assistant-ui/next` into `@assistant-ui/core/react`, so they ship once from every distribution (`@assistant-ui/react`, `@assistant-ui/react-native`, `@assistant-ui/react-ink`) and stay portable across build targets. Import them from `@assistant-ui/react` instead of `@assistant-ui/next`; they remain no-op markers stripped at build time by a `"use generative"` compiler. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`27ae936`](https://github.com/assistant-ui/assistant-ui/commit/27ae936dec6dc5d05d21fd892af0a8e1db61928e)]:
  - assistant-stream@0.3.19

## 0.2.8

### Patch Changes

- [#4172](https://github.com/assistant-ui/assistant-ui/pull/4172) [`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92) - feat: add the `ToolkitDeclaration` / `ToolkitDeclarationDefinition` types for authoring a toolkit permissively (a backend tool may declare `description`/`parameters`/`execute`); the canonical `Toolkit` keeps those fields erased. Author with `defineToolkit()` from `@assistant-ui/next`, which the `"use generative"` compiler strips per build. ([@Yonom](https://github.com/Yonom))

- [#4151](https://github.com/assistant-ui/assistant-ui/pull/4151) [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3) - chore: drop stale `biome-ignore` pragmas now that the repo lints with oxlint ([@okisdev](https://github.com/okisdev))

- [#4136](https://github.com/assistant-ui/assistant-ui/pull/4136) [`4429aa3`](https://github.com/assistant-ui/assistant-ui/commit/4429aa32f6bd4fd50a7a8ddbad1e19f6ccad192b) - centralize thread-level shared options forwarding across runtime wrapper hooks. follow-up to [#4135](https://github.com/assistant-ui/assistant-ui/issues/4135). ([@okisdev](https://github.com/okisdev))

  new public exports from `@assistant-ui/core` (re-exported from `@assistant-ui/react`):
  - `ExternalStoreSharedOptions`, a typed `Pick` over `ExternalStoreAdapter` covering the four thread-level optional fields every wrapper forwards: `isDisabled`, `isSendDisabled`, `unstable_capabilities`, `suggestions`.
  - `pickExternalStoreSharedOptions(options)`, plucks those four fields from a wider options object. the body uses `satisfies Required<...>` so adding a key to the type without copying it in the function is a compile error rather than a silent missing-field bug.
  - `useExternalStoreSharedOptions(options)` (from `@assistant-ui/core/react`), a memoized variant for wrappers that wrap their store in `useMemo`. lets the wrapper list a single stable `shared` reference as a dep instead of enumerating the four fields. same `satisfies` guard internally so the destructure stays in sync with the type.

  internal: every runtime wrapper hook (`useChatRuntime`, `useAISDKRuntime`, `useLangGraphRuntime`, `useA2ARuntime`, `useAgUiRuntime`, `useAdkRuntime`, `useStreamRuntime`, `useOpenCodeRuntime`) now uses these helpers instead of inlining the conditional spreads added in [#4135](https://github.com/assistant-ui/assistant-ui/issues/4135). each wrapper sheds 20 to 40 lines of duplicated declarations and conditional spreads; future additions to the shared option set propagate through a single edit in `pickExternalStoreSharedOptions` instead of touching every wrapper. no user-facing behavior change.

- [#4160](https://github.com/assistant-ui/assistant-ui/pull/4160) [`e76611f`](https://github.com/assistant-ui/assistant-ui/commit/e76611fcb80a39d7b6071d82bcfaf1bb7345110b) - feat: add `indicator` support to `MessagePrimitive.GroupedParts`. ([@Yonom](https://github.com/Yonom))

  Restores loading-state handling that was dropped from the grouped renderer. `GroupedParts` now emits a synthetic `{ part: { type: "indicator" } }` render call you handle with `case "indicator"` in your `switch (part.type)` — render a "thinking…" dot or any loading affordance.
  - The indicator is only ever emitted while the message is **running**, so its presence alone means "render loading UI here" — there's no `status` to branch on.
  - New `indicator` prop restricts which running states qualify: `"never"`, `"empty"` (no parts yet), `"no-text"` (default — last part isn't `text`/`reasoning`, e.g. the model ended on a tool call), or `"always"` (any running state).

- [#4161](https://github.com/assistant-ui/assistant-ui/pull/4161) [`76f7d16`](https://github.com/assistant-ui/assistant-ui/commit/76f7d161c2d802b72e07a12f67595f94c9ad7e4d) - perf: memoize the `RuntimeAdapterProvider` context value so adapter consumers no longer re-render on every parent render when `adapters` is stable. ([@Yonom](https://github.com/Yonom))

- [#4162](https://github.com/assistant-ui/assistant-ui/pull/4162) [`eef724e`](https://github.com/assistant-ui/assistant-ui/commit/eef724efe4a9075337577c626d7ea7aead45cfbe) - fix: drop phantom sibling messages when an external store swaps an optimistic message id mid-run ([#4037](https://github.com/assistant-ui/assistant-ui/issues/4037)). ([@Yonom](https://github.com/Yonom))

  Messages can now be flagged `metadata.isOptimistic`. Optimistic messages are treated as ephemeral: they only ever live on the current head branch (the repository evicts off-branch optimistic messages whenever the head moves) and they are never written to persisted state (`export()` omits them). The AI SDK v6 adapter flags the streaming assistant message as optimistic, so when its client-generated id is replaced by a server-provided one mid-run, the stale placeholder no longer lingers as a phantom branch (e.g. `BranchPicker` showing `2/2` on a turn the user never branched). Unlike the reverted blanket id-diff ([#4040](https://github.com/assistant-ui/assistant-ui/issues/4040)), only explicitly-optimistic messages are affected, so legitimate `onEdit` / `onReload` / `switchToBranch` branches are preserved.

- [#4175](https://github.com/assistant-ui/assistant-ui/pull/4175) [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4167](https://github.com/assistant-ui/assistant-ui/pull/4167) [`fcb6baf`](https://github.com/assistant-ui/assistant-ui/commit/fcb6baf161a9ee7dda65191e0b42de12b368724d) - feat: add a `display` presentation hint to tools and a `"standalone-tool-call"` key to `groupPartByType`. ([@Yonom](https://github.com/Yonom))

  Tool UIs fall into three buckets: prompting the user (human-in-the-loop), informing the user (generative UI), and traces of what the model is doing (routine frontend/backend tool calls). The first two should be surfaced on their own; the last belongs folded into the chain-of-thought trace. The new `display` field on a tool lets you place a tool in the right bucket without overloading `type`:

  ```ts
  const toolkit = {
    ask_user: { type: "human", render: AskUI }, // standalone (forced — can't opt out)
    search_web: { type: "frontend", render: SearchUI }, // inline trace (default)
    checkout: {
      type: "frontend",
      render: CheckoutUI,
      display: "standalone", // opt in
    },
  } satisfies Toolkit;
  ```

  - `display?: "standalone" | "inline"` is a client-only presentation hint (it never reaches the model). Defaults to `"inline"`.
  - `human` tools are always `"standalone"` and cannot opt out (the type only allows `"standalone"`). MCP-app tool calls and the built-in generative-UI tool are standalone too. Every other tool defaults to inline and opts in explicitly.
  - `groupPartByType` gains a synthetic `"standalone-tool-call"` key that matches all of the above. `MessagePrimitive.GroupedParts` passes the live tool-UI registry to the `groupBy` function as a second `context` argument (`{ toolUIs }`), and the helper reads it to resolve the registry-driven cases; MCP-app calls are detected from the part alone.
  - The `"mcp-app"` key on `groupPartByType` is **deprecated** in favor of `"standalone-tool-call"` (a superset). It still works for back-compat.

  The shadcn `thread.tsx` template is updated to use `"standalone-tool-call": []` in place of `"mcp-app": []`.

- Updated dependencies [[`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92), [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3), [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba), [`fcb6baf`](https://github.com/assistant-ui/assistant-ui/commit/fcb6baf161a9ee7dda65191e0b42de12b368724d), [`c4d3eea`](https://github.com/assistant-ui/assistant-ui/commit/c4d3eeac6907a2fc15718f3c710d73d24eaeb652), [`331f2f7`](https://github.com/assistant-ui/assistant-ui/commit/331f2f7f432285fd0cdc14e0862b550e5d15769e)]:
  - assistant-stream@0.3.18
  - @assistant-ui/store@0.2.13
  - @assistant-ui/tap@0.5.14
  - assistant-cloud@0.1.30

## 0.2.7

### Patch Changes

- [#4121](https://github.com/assistant-ui/assistant-ui/pull/4121) [`7395092`](https://github.com/assistant-ui/assistant-ui/commit/73950929dbebadb275e3bdee23331f65f2635a33) - feat: detect and diagnose duplicate `@assistant-ui/core` installs ([@Yonom](https://github.com/Yonom))
  - In dev mode (`NODE_ENV !== "production"`), `@assistant-ui/core` now emits a single `console.warn` when it detects a second copy of itself loaded into the same JavaScript runtime. Mismatched transitive versions are a common source of subtle bugs (lost tool registrations, broken context lookups, failed `instanceof` checks — see issue [#4101](https://github.com/assistant-ui/assistant-ui/issues/4101)). The warning points users at `npx assistant-ui doctor`.
  - New `assistant-ui doctor` CLI command. It walks `node_modules` recursively (including nested copies), surfaces every duplicate version of any `@assistant-ui/*`, `assistant-stream` or `assistant-cloud` package, queries the npm registry for the latest versions and reports outdated installs. Use `--no-network` to skip the registry check.

- [#4118](https://github.com/assistant-ui/assistant-ui/pull/4118) [`a6e0653`](https://github.com/assistant-ui/assistant-ui/commit/a6e0653bad29fb93627646a77c3383000c57ee33) - feat(core): build a client-side tool-invocations pipeline directly into `useExternalStoreRuntime`. Tool-call parts in messages now fire `streamCall` / `execute` automatically for any external-store runtime that opts in. Opt in per-adapter via `unstable_enableToolInvocations: true` (off by default — most external-store runtimes either run tools server-side or already wire their own client-side dispatch path; double-firing is the risk). The `_store.isLoading` flag signals when initial history is loaded: snapshots observed while `isLoading === true` are treated as historical (no fire), matching the contract that callers like `importExternalState` already rely on. Six in-tree runtimes (`useAssistantTransportRuntime`, `useAISDKRuntime`, `useLangGraphRuntime`, `useStreamRuntime`, `useAgUiRuntime`, `useAdkRuntime`) are migrated to the embedded tracker; the standalone `useToolInvocations` React hook is removed. Adds `ExternalStoreAdapter.setToolStatuses` so adapters can mirror the tracker's per-tool-call status into local React state for converter metadata. Auto-aborts in-flight tool calls on new turns (`append()` with `startRun`, `startRun()`) so a tool that finishes after the user moves on can no longer feed a stale result into the next turn. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`cabfc71`](https://github.com/assistant-ui/assistant-ui/commit/cabfc715e99f23a55dc1276a6028792d7ecad822)]:
  - @assistant-ui/tap@0.5.13
  - @assistant-ui/store@0.2.12

## 0.2.6

### Patch Changes

- [#4120](https://github.com/assistant-ui/assistant-ui/pull/4120) [`372d4f0`](https://github.com/assistant-ui/assistant-ui/commit/372d4f0c538a766fd9a849fef74e413dde86d74a) - feat: simplify `MessagePrimitive.GroupedParts` API and add `groupPartByType` helper. ([@Yonom](https://github.com/Yonom))
  - New `groupPartByType({ ... })` helper builds a `groupBy` from a `part.type → group-key path` lookup. The map keys are typed against `PartState["type"]` (autocomplete + typo rejection), missing keys leave the part ungrouped, and the returned function carries an internal memo fingerprint so the tree survives unrelated re-renders even when reconstructed inline.
  - Special map key `"mcp-app"` matches tool-call parts that point at an assistant-ui MCP app resource (`ui://...`). It takes precedence over the `"tool-call"` entry for those parts, so MCP apps can be routed separately (e.g. rendered outside a chain-of-thought wrapper).
  - `groupBy` signature simplified from `(part, index, parts) => string | string[] | null | undefined` to `(part) => readonly \`group-${string}\`[] | null`. The 2nd/3rd args were unused in practice. Arrays are required (no bare-string shorthand); `null`is accepted as an alias for`[]` to soften the migration.
  - Internal memoization now uses the helper's memo fingerprint when present, otherwise rebuilds the tree per render (O(n), cheap). The previous "pass a stable reference" advice is dropped — inline `groupBy` is fine.
  - Docs and examples updated to lead with `groupPartByType`. The `getMcpAppFromToolPart` branch in `packages/ui` switches to `"mcp-app": []` via the helper.

- [#4107](https://github.com/assistant-ui/assistant-ui/pull/4107) [`32ae846`](https://github.com/assistant-ui/assistant-ui/commit/32ae846a91b61eccd01330693868a48f2f3bb0c4) - feat: surface AI SDK v6 tool approvals as a first-class `respondToApproval` prop on tool components. tool-call parts in the `approval-requested` state now carry `part.approval = { id, isAutomatic? }`; tool components call `respondToApproval({ approved, reason? })` to ack the gate without threading `chatHelpers` through application context. also fixes a transient `requires-action` flicker for the `approval-responded` state and tightens the external-message converter so interrupt vs pending tool calls are distinguished by an actual `interrupt`/`approval` field rather than by `result === undefined`. ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`d4f1db4`](https://github.com/assistant-ui/assistant-ui/commit/d4f1db428b1a1fe5c122150e1e366a377e9adb5f)]:
  - assistant-stream@0.3.17

## 0.2.5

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

- [#3651](https://github.com/assistant-ui/assistant-ui/pull/3651) [`6a0ecb2`](https://github.com/assistant-ui/assistant-ui/commit/6a0ecb2e49f24c5f066052018db5a9f1411dcc59) - feat(react-ink): add file storage adapter ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4072](https://github.com/assistant-ui/assistant-ui/pull/4072) [`e4634a5`](https://github.com/assistant-ui/assistant-ui/commit/e4634a59b7a926d158e929d559326f243efe438b) - fix(core): replay the latched `initialize` thread event to late subscribers. `ensureInitialized` emits `initialize` once during construction, so a runtime seeded with non-empty `messages` (e.g. `useChatRuntime({ messages })` under `useRemoteThreadListRuntime`) fired it before the title binder's effect subscribed, and the `runEnd` → `generateTitle` wiring was never installed. `unstable_on("initialize", ...)` now schedules a one-off replay (on a microtask, re-checking the subscription) when the thread has already initialized, mirroring a BehaviorSubject, so late subscribers (the title binder, and `ThreadViewport`'s `thread.initialize` top-anchor reset) no longer miss it. ([@okisdev](https://github.com/okisdev))

- [#3867](https://github.com/assistant-ui/assistant-ui/pull/3867) [`325de4c`](https://github.com/assistant-ui/assistant-ui/commit/325de4c73b348d4c20dafa4a2ac6d436c69dbf28) - relax `thread-message-like` image validation to accept `https://` and `blob:` URLs (and `svg+xml` data URIs) alongside base64 `data:` URIs, so assistant-authored images served from a URL render. ([@samdickson22](https://github.com/samdickson22))

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4099](https://github.com/assistant-ui/assistant-ui/pull/4099) [`f2ec01c`](https://github.com/assistant-ui/assistant-ui/commit/f2ec01ce0f01317a8444b779d88f9b6a26d691c5) - feat(core, react): opt-out of auto-unarchive when switching threads ([@adityamohta](https://github.com/adityamohta))

  `switchToThread` (and `ThreadListItemRuntime.switchTo`) now accept an optional `{ unarchive?: boolean }` argument. The default remains `true`, preserving the existing behavior of auto-unarchiving an archived thread when it becomes the main thread. Pass `unarchive: false` to keep the thread archived after switching — useful when the UI lets users preview an archived conversation without restoring it.

  ```ts
  // existing behavior — archived thread becomes regular
  await threadList.switchToThread(threadId);

  // new — keep status as archived
  await threadList.switchToThread(threadId, { unarchive: false });

  // same option on the item runtime
  await threadListItem.switchTo({ unarchive: false });
  ```

- Updated dependencies [[`13a12c4`](https://github.com/assistant-ui/assistant-ui/commit/13a12c46c94f7e5e62af02692cf3479fff48bd02), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154), [`1e21076`](https://github.com/assistant-ui/assistant-ui/commit/1e2107648bc281f1673f4ad053fd019b28a602d0)]:
  - assistant-stream@0.3.16
  - assistant-cloud@0.1.29
  - @assistant-ui/store@0.2.12
  - @assistant-ui/tap@0.5.12

## 0.2.4

### Patch Changes

- [#4077](https://github.com/assistant-ui/assistant-ui/pull/4077) [`221d320`](https://github.com/assistant-ui/assistant-ui/commit/221d320cee987a4cd464c9cbae152d918197499e) - fix(core|MessageParts,GroupedParts): key part fibers by absolute part index ([@Yonom](https://github.com/Yonom))

  Inside `MessagePrimitive.GroupedParts` and the auto-grouped
  `toolGroup` / `reasoningGroup` ranges of `MessagePrimitive.Parts`,
  leaf fibers were keyed by their **structural position** in the
  group tree rather than by the underlying part's absolute index.
  When the parts list reshaped (e.g., a thread switch with a
  different group layout), React reused the same fiber at a given
  structural slot but with a different `index` prop, keeping the
  prior tap subscription alive against an index that may now point
  at a different part or be out of range — surfacing as
  `tapClientLookup: Index N out of bounds` or
  `MessagePartText can only be used inside text or reasoning message
parts`. Keying by part index instead causes React to unmount the
  fiber when the part underneath actually changes.

## 0.2.3

### Patch Changes

- [#4023](https://github.com/assistant-ui/assistant-ui/pull/4023) [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33) - docs: add JSDoc for core runtime and assistant tool APIs ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

- [#3513](https://github.com/assistant-ui/assistant-ui/pull/3513) [`8b6fc88`](https://github.com/assistant-ui/assistant-ui/commit/8b6fc8836871e62efc2fd8c131c6783e12c5fc47) - fix: guard `navigator.clipboard` availability and swallow write rejections in `ActionBarPrimitive.Copy`. Previously, copy clicks in SSR, non-HTTPS contexts, or older browsers without the Clipboard API threw a `ReferenceError`, and permission-denied rejections surfaced as unhandled promise rejections. The web copyToClipboard implementation in `@assistant-ui/react` now early-rejects when the API is unavailable, and `useActionBarCopy` in `@assistant-ui/core` silently absorbs the rejection so the rest of the UI is unaffected. ([@JustAnOkapi](https://github.com/JustAnOkapi))

- [#4057](https://github.com/assistant-ui/assistant-ui/pull/4057) [`179895f`](https://github.com/assistant-ui/assistant-ui/commit/179895fdcb56edee2e8d9efb4b38cd3859eeecdd) - fix(core): fire `streamCall` for already-resolved tool calls observed after the initial snapshot, and promote in-progress tool calls from the initial snapshot once they change. Previously the runtime silently skipped `streamCall` whenever a tool-call part arrived already-resolved (history reload, thread switch, mid-run resume, PTC sub-call surfacing), forcing fragile render-effect fallbacks. `execute` stays suppressed for these cases so side effects don't double-run. ([@Yonom](https://github.com/Yonom))

  Also collapses the per-tool-call ref soup inside `useToolInvocations` into a single discriminated `ToolCallEntry` map keyed by logical tool-call id, with execution-lifecycle bookkeeping tracked separately by physical stream id. Removes `ignoredToolIds`, `lastToolStates`, `toolCallIdAliasesRef` identity entries, the parallel `restoredSignaturesRef`/`preResolvedToolCallIdsRef`/`startedExecutionToolCallIdsRef` sets, and the early-return that suppressed `streamCall` for already-resolved tool calls. `reset()` semantics are unchanged; integrators that already call `reset()` on history reload don't need to change.

- [#3958](https://github.com/assistant-ui/assistant-ui/pull/3958) [`7a8bf26`](https://github.com/assistant-ui/assistant-ui/commit/7a8bf26eda76f5f8490f96b3ff9dce1ccd072917) - refactor: hoist `MessagePartPrimitiveInProgress` to `@assistant-ui/core/react` so `@assistant-ui/react`, `@assistant-ui/react-ink`, and other distributions can share the same implementation. `@assistant-ui/react`'s `MessagePartPrimitive.InProgress` is unchanged for callers; it now re-exports from core. ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#3636](https://github.com/assistant-ui/assistant-ui/pull/3636) [`3b2bbce`](https://github.com/assistant-ui/assistant-ui/commit/3b2bbce1589b44a13b8b7a570c19bf35a2266fbd) - feat(core): expose modelName and toolNames in ModelContextState ([@ShobhitPatra](https://github.com/ShobhitPatra))

- Updated dependencies [[`845c7c1`](https://github.com/assistant-ui/assistant-ui/commit/845c7c12fecbb448da7f1135c33163b653a50710), [`db721df`](https://github.com/assistant-ui/assistant-ui/commit/db721df32434296ac14eab27030628107975b71c), [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33), [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33)]:
  - assistant-cloud@0.1.28
  - @assistant-ui/store@0.2.11
  - assistant-stream@0.3.15
  - @assistant-ui/tap@0.5.11

## 0.2.2

### Patch Changes

- [#4024](https://github.com/assistant-ui/assistant-ui/pull/4024) [`19d4d94`](https://github.com/assistant-ui/assistant-ui/commit/19d4d9412234628ae850b4b04da594201022a398) - feat: add native MCP Apps renderer — `McpAppRenderer` composes into `Tools` to render MCP UI resources inline in chat over a JSON-RPC postMessage bridge on `SafeContentFrame`. Adds an `mcp` field to `ToolCallMessagePart` and forwards `callProviderMetadata.mcp.app` through the AI SDK message converter. ([@Yonom](https://github.com/Yonom))

## 0.2.1

### Patch Changes

- [#3984](https://github.com/assistant-ui/assistant-ui/pull/3984) [`35d0146`](https://github.com/assistant-ui/assistant-ui/commit/35d014628a69b0003799666895c2552b46ac7198) - feat(composer): expose `canSend` state and `isSendDisabled` adapter input ([@okisdev](https://github.com/okisdev))

  `ComposerState.canSend` (read-only) is now derivable via `useAuiState((s) => s.composer.canSend)` and `<AuiIf condition={(s) => s.composer.canSend}/>`. it reflects whether the composer is in a state where send is permitted; cross-thread gating (`isRunning`, `capabilities.queue`) continues to be layered on top by `useComposerSend`.

  `ExternalStoreAdapter.isSendDisabled` is a new optional input alongside `isDisabled`. when `true`, the thread composer's input remains usable but `send()` becomes a no-op and `canSend` is `false`. use this to gate sending on external React state (e.g. while tool config is loading) without disabling the input itself. edit composers (saving in-progress message edits) intentionally ignore this flag, since it is a thread-scoped gate.

  `BaseComposerRuntimeCore.send()` now early-returns when `!canSend`, so the `Cmd/Ctrl+Shift+Enter` steer hotkey, form-`requestSubmit()`, and direct `aui.composer().send()` calls are all gated by the same flag. the same gating is wired through the tap-based `ExternalThread` client via a new `isSendDisabled` prop on `ExternalThreadProps`.

- [#4008](https://github.com/assistant-ui/assistant-ui/pull/4008) [`fa4510a`](https://github.com/assistant-ui/assistant-ui/commit/fa4510a3f3a23e0458ce8f3a397c352e3b0cde07) - feat: support multi-modal tool results via `toModelOutput` ([@okisdev](https://github.com/okisdev))

  frontend tools can now project their execution output into multi-modal model content (text + image / pdf / arbitrary file parts), aligning with the AI SDK v6 `toModelOutput` callback. previously, tool results were always serialized as a single JSON value, so a "read pdf" style tool had no way to send the PDF back to a multi-modal model.
  - `assistant-stream` exports a new `ToolModelContentPart` type (`{ type: "text", text } | { type: "file", data, mediaType, filename? }`) and a `ToolModelOutputFunction<TArgs, TResult>` callback type. `Tool.toModelOutput` is wired through `unstable_runPendingTools` and `ToolExecutionStream`, attaching the resulting `modelContent` to the `tool-call` part on the assistant message.
  - `@assistant-ui/core` re-exports `ToolModelContentPart` and adds an optional `modelContent?: readonly ToolModelContentPart[]` field on `ToolCallMessagePart`. existing tools and renderers are unchanged.
  - `@assistant-ui/react-ai-sdk`'s `frontendTools(...)` helper now also registers a `toModelOutput` on each forwarded tool. it transparently unwraps an envelope that `useAISDKRuntime` writes when a frontend-executed tool produced `modelContent`, turning it into AI SDK's `{ type: "content", value: [...] }` output. plain (non-envelope) outputs fall back to the existing `{ type: "text" | "json", value }` shape, so behavior for tools without `toModelOutput` is unchanged.

  route handlers that adopt `toModelOutput` also need to pass `tools` to `convertToModelMessages` (this is the [AI SDK's documented pattern](https://ai-sdk.dev/docs/reference/ai-sdk-ui/convert-to-model-messages#multi-modal-tool-responses)):

  ```ts
  const aiSDKTools = { ...frontendTools(tools ?? {}) };
  streamText({
    messages: await convertToModelMessages(messages, { tools: aiSDKTools }),
    tools: aiSDKTools,
  });
  ```

  templates and existing examples are unchanged. they keep the simpler `convertToModelMessages(messages)` form because none of the tools they ship with use `toModelOutput`. the new tools guide page documents how to opt in.

  **reserved key.** when a frontend tool defines `toModelOutput`, its result is persisted in the AI SDK chat as `{ __aui_modelContent: ToolModelContentPart[], value: <your result> }`. tools must not return objects whose top-level key is literally `__aui_modelContent`, or `convertMessage` will misread the result. the prefix is namespaced for this reason.

  **read/write compatibility for persisted threads.** the envelope is recognized by `@assistant-ui/react-ai-sdk` from this version onward. if you persist UI messages and read them from multiple environments, upgrade every reader before any writer starts producing `toModelOutput`; otherwise older readers will treat the envelope object as the `result` and break the affected tool `render` functions.

- [#3972](https://github.com/assistant-ui/assistant-ui/pull/3972) [`c9dd16c`](https://github.com/assistant-ui/assistant-ui/commit/c9dd16c4b1edc52f6a2529a9a07ebb7964aee9a1) - fix: `useExternalStoreRuntime` no longer crashes with "Entry not available in the store" when the adapter sets `threadId` to a value that isn't present in `threads`/`archivedThreads`. The runtime now synthesizes a regular thread item for `mainThreadId`, so thin adapters (e.g. `useAgUiRuntime`) that only expose `threadId` resolve correctly on first render and after switching threads. Closes [#3971](https://github.com/assistant-ui/assistant-ui/issues/3971). ([@okisdev](https://github.com/okisdev))

- [#3674](https://github.com/assistant-ui/assistant-ui/pull/3674) [`dea8bc7`](https://github.com/assistant-ui/assistant-ui/commit/dea8bc7e122ad6ff53e48e6b0ffc6fcc2abaadd3) - fix(core): guard MessagePrimitive.Attachments against missing user message attachments ([@cewinharhar](https://github.com/cewinharhar))

- [#3634](https://github.com/assistant-ui/assistant-ui/pull/3634) [`9c3d24d`](https://github.com/assistant-ui/assistant-ui/commit/9c3d24d8a358bcf5f683f85473b82524ea018930) - Support AI SDK `source-document` parts by preserving them as assistant-ui ([@sicko7947](https://github.com/sicko7947))
  document source message parts across conversion and cloud serialization,
  including the legacy React cloud encoder.
- Updated dependencies [[`9ecda1d`](https://github.com/assistant-ui/assistant-ui/commit/9ecda1dfdd96f2c638e7b51cc951319ccacd06c9), [`fa4510a`](https://github.com/assistant-ui/assistant-ui/commit/fa4510a3f3a23e0458ce8f3a397c352e3b0cde07)]:
  - assistant-stream@0.3.14

## 0.2.0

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

## 0.1.18

### Patch Changes

- [#3953](https://github.com/assistant-ui/assistant-ui/pull/3953) [`7098bab`](https://github.com/assistant-ui/assistant-ui/commit/7098bab4c67fbd507c3fad746ef130daa01b3fd6) - Add cursor-based pagination to the thread list. `RemoteThreadListAdapter.list()` accepts an optional `{ after }` cursor and may return `nextCursor` on the response. The runtime exposes `loadMore()`, `hasMore`, and `isLoadingMore` through both the legacy `ThreadListRuntime` API and the tap-only `aui.threads()` path; `ThreadListRuntimeCore.loadMore?()`, `hasMore?`, and `isLoadingMore?` are optional, so non-paginating cores (local, external-store, single-thread, in-memory) remain conformant. ([@okisdev](https://github.com/okisdev))

  `@assistant-ui/react` ships a matching `ThreadListPrimitive.LoadMore` button built on `createActionButton`, plus a `useThreadListLoadMore` primitive hook. Consumers wanting an `IntersectionObserver` sentinel can read `s.threads.hasMore` / `isLoadingMore` from `useAuiState` and call `aui.threads().loadMore()` directly.

  In-flight `loadMore()` calls dedup via a single promise. The existing `_loadGeneration` counter drops stale append callbacks when a `reload()` interleaves a `loadMore()`. The loadMore reducer captures the active adapter so a mid-flight adapter swap cannot leak a stale page. Empty-string `nextCursor` is normalised to `undefined`. `reload()` pre-clears the cursor so consumers reading `hasMore` directly during a reload do not observe a stale value.

  Adapter rejections are surfaced via `console.error` in both the initial-load and `loadMore` paths, matching the pattern in `RemoteThreadListHookInstanceManager` and `useToolInvocations`.

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94), [`5fdf17e`](https://github.com/assistant-ui/assistant-ui/commit/5fdf17e019c91b000c6f4cf9e3e56c89d764a435)]:
  - assistant-stream@0.3.13
  - @assistant-ui/store@0.2.10
  - @assistant-ui/tap@0.5.11
  - assistant-cloud@0.1.27

## 0.1.17

### Patch Changes

- [#3916](https://github.com/assistant-ui/assistant-ui/pull/3916) [`0bbf5dd`](https://github.com/assistant-ui/assistant-ui/commit/0bbf5dd7357c0993958a2e8e55eb60705eca3207) - chore: drop `./*` wildcard export and surface internal attachment status types ([@Yonom](https://github.com/Yonom))

  The `./*` wildcard in `exports` was exposing the entire dist tree as importable subpaths, which inadvertently leaked internal modules (e.g. `@assistant-ui/core/tests/*`, `@assistant-ui/core/types/*`) as public API. Removing it.

  Two attachment status types that were previously only reachable through the wildcard (`PendingAttachmentStatus`, `CompleteAttachmentStatus`) are now re-exported from the package root so that consumers' inferred types remain portable.

- [#3917](https://github.com/assistant-ui/assistant-ui/pull/3917) [`98f165c`](https://github.com/assistant-ui/assistant-ui/commit/98f165ca83c4df9b9133eb4ce4fdf8c7a06886bb) - feat: enrich `composer.attachmentAddError` event with typed payload ([@okisdev](https://github.com/okisdev))

  The event now carries `{ reason, message, attachmentId?, error? }` so subscribers can branch on the failure mode (`no-adapter` / `not-accepted` / `adapter-error`). The bridge no longer relies on a `findLast` heuristic to recover the failed attachment id.

  Several state-derivable events are now annotated `@deprecated` because they duplicate state observation: `composer.send`, `composer.attachmentAdd`, `thread.runStart`, `thread.runEnd`, `thread.initialize`, `threadListItem.switchedTo`, `threadListItem.switchedAway`. They continue to fire for backward compatibility; new code should observe state via `useAuiState` instead.

- [#3914](https://github.com/assistant-ui/assistant-ui/pull/3914) [`62ec5bd`](https://github.com/assistant-ui/assistant-ui/commit/62ec5bd3368fb69ea7bcde275858e0ea8fa1d59b) - fix: add typesVersions to support moduleResolution: node ([@shashank-100](https://github.com/shashank-100))

  Users with `moduleResolution: node` in their tsconfig were seeing `Property 'message' does not exist on type 'AssistantState'` because the `exports` map sub-paths (e.g. `@assistant-ui/core/react`) are ignored by legacy node module resolution. Adding `typesVersions` makes TypeScript resolve sub-path types correctly under all moduleResolution modes.

- [#3853](https://github.com/assistant-ui/assistant-ui/pull/3853) [`6a919c1`](https://github.com/assistant-ui/assistant-ui/commit/6a919c1fa21113080f46dd0e08142c939dad3ea4) - feat: add `<MessagePrimitive.GroupedParts>` for hierarchical adjacent grouping of message parts ([@Yonom](https://github.com/Yonom))

  Introduces a new primitive that coalesces adjacent parts into groups via a user-supplied `groupBy(part) → "group-…" | readonly "group-…"[] | null`. Adjacent parts sharing a key-path prefix coalesce up to that prefix; ungrouped parts render as direct leaves.

  The render function takes `{ part, children }` and dispatches on a single `switch (part.type)`. `"group-…"` cases wrap `children` (the recursively-rendered subtree); real part types (`"text"`, `"tool-call"`, `"reasoning"`, …) render the part directly with the same `EnrichedPartState` enrichments (`toolUI`, `addResult`, `resume`, `dataRendererUI`) that `<MessagePrimitive.Parts>` provides.

  `GroupPart` is intentionally minimal: `{ type, status, indices }`. The render function is invoked once per group node and once per individual leaf part, so users never have to nest a `<MessagePrimitive.Parts>` call.

  The `groupBy` return type is constrained to `` `group-${string}` `` so the unified switch can never collide with a real part type. The component infers a literal `TKey` per call site, so `part.type` narrows to the exact union of group keys plus part types.

  For leaf parts, `children` is a sentinel that throws if rendered — accidental fall-through like `default: return children;` errors loudly instead of silently rendering nothing. Returning `null` from a leaf case is fine.

  Deprecates the legacy `components.ToolGroup`, `components.ReasoningGroup`, and `components.ChainOfThought` props on `<Parts>`, and `<MessagePrimitive.Unstable_PartsGrouped>` for adjacent grouping — all still work for backwards compatibility.

## 0.1.16

### Patch Changes

- [#3895](https://github.com/assistant-ui/assistant-ui/pull/3895) [`549037a`](https://github.com/assistant-ui/assistant-ui/commit/549037ac77aed8736823cfb82baf9645e3364adf) - fix(core): emit attachmentAddError when no adapter is configured or file type is rejected ([@okisdev](https://github.com/okisdev))

- [#3896](https://github.com/assistant-ui/assistant-ui/pull/3896) [`976aec5`](https://github.com/assistant-ui/assistant-ui/commit/976aec566330bee3c607cfb356f3358eefe28ac1) - fix(core): respect `adapter.accept` when adding external `CreateAttachment` ([@okisdev](https://github.com/okisdev))

  `composer.addAttachment` previously bypassed the configured `AttachmentAdapter` for `CreateAttachment` descriptors, including the `adapter.accept` content-type check. It now validates the descriptor's `contentType` (or filename extension) against `adapter.accept` when an adapter is configured, throwing and emitting `composer.attachmentAddError` on mismatch. Without an adapter, external attachments are still added as-is, preserving the existing "no adapter required" guarantee for external sources.

- [#3716](https://github.com/assistant-ui/assistant-ui/pull/3716) [`25b97d5`](https://github.com/assistant-ui/assistant-ui/commit/25b97d5c62fb038471b06eaa784ad4b7e23ef533) - fix(core): show loading state for empty parts children API ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#3891](https://github.com/assistant-ui/assistant-ui/pull/3891) [`2008fc9`](https://github.com/assistant-ui/assistant-ui/commit/2008fc9af3d6fe05604d6b08275c2e9cec099bd9) - fix(core): hoist remote thread runtime binder out of `unstable_Provider` ([@okisdev](https://github.com/okisdev))

  `RemoteThreadListAdapter.unstable_Provider` is now allowed to render any subtree it likes; the runtime binding (composer state, `__internal_setGetInitializePromise`, `runEnd → generateTitle` listener) executes outside it. This fixes `EMPTY_THREAD_ERROR` when the Provider defers `children` (e.g. behind a history-loading state) and avoids the history-switch regression seen when only the binder, but not the init listeners, were hoisted. Adds a dev-mode warning when the Provider does not render `children` within ~100ms.

- [#3889](https://github.com/assistant-ui/assistant-ui/pull/3889) [`88fcd35`](https://github.com/assistant-ui/assistant-ui/commit/88fcd352ecffd12f124abe988cc5499f784f81d6) - feat: add `custom` slot to `RemoteThreadMetadata` and `ThreadListItemState` ([@okisdev](https://github.com/okisdev))

  allows adapter authors to carry arbitrary backend session data through `list()` / `fetch()` and surface it on the thread list item state. matches the existing `custom: Record<string, unknown>` convention used on `ThreadMessage`, `RunConfig`, and `ChatModelRunResult`. consumers can intersect a typed shape at their own boundary, e.g. `RemoteThreadMetadata & { custom: { workspaceId: string } }`.

- Updated dependencies [[`005f83f`](https://github.com/assistant-ui/assistant-ui/commit/005f83f3ebfb94b3a9d7c34bc7d2a71bbaf63a9e)]:
  - @assistant-ui/store@0.2.9
  - @assistant-ui/tap@0.5.10

## 0.1.15

### Patch Changes

- [#3857](https://github.com/assistant-ui/assistant-ui/pull/3857) [`c7a274e`](https://github.com/assistant-ui/assistant-ui/commit/c7a274e968f8e081ded4c29cc37986392f04130e) - fix(core): edit composer no longer re-injects original file parts when user message attachments are modified. Non-text content parts on user messages are lifted into `_attachments` so attachment removals take effect and files aren't duplicated on resend; non-user messages keep the existing content pass-through. ([@okisdev](https://github.com/okisdev))

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#3796](https://github.com/assistant-ui/assistant-ui/pull/3796) [`ca8f526`](https://github.com/assistant-ui/assistant-ui/commit/ca8f526944968036d47849a7659353765072a836) - feat(react-langgraph): add uiComponents option for static and dynamic data renderers ([@ShobhitPatra](https://github.com/ShobhitPatra))

  Add `uiComponents` option to `useLangGraphRuntime` for registering static data renderers by name and a `fallback` renderer for dynamic loading (e.g. LangSmith's `LoadExternalComponent`), directly from the runtime hook.

  Core `DataRenderers` scope also gains a `fallbacks` stack (plus `setFallbackDataUI` method) that the adapter registers into; resolution is `renderers[name][0]` → `fallbacks[0]` → inline `Fallback`.

- [#3873](https://github.com/assistant-ui/assistant-ui/pull/3873) [`c56f98f`](https://github.com/assistant-ui/assistant-ui/commit/c56f98f5759e710281fc57b343b41af102914f1a) - feat(core): add `reload()` method on `ThreadListRuntime` and `aui.threads()` that re-invokes the remote adapter's `list()` and refreshes the thread list. Use this after asynchronous auth (e.g. OIDC, better-auth) completes to recover from an initial load that ran before the authenticated user was available. A generation counter ensures a mid-flight response from a superseded load cannot overwrite a newer reload's state. ([@okisdev](https://github.com/okisdev))

- [#3855](https://github.com/assistant-ui/assistant-ui/pull/3855) [`974d15e`](https://github.com/assistant-ui/assistant-ui/commit/974d15e34675cc5a611f0297904f5cb2c1b3da8c) - fix: `useExternalStoreRuntime` now correctly initializes `mainThreadId`, `threadIds`, and `archivedThreadIds` from the adapter on first render. Previously they stayed at `DEFAULT_THREAD_ID` until the user switched threads, so `isMain` was `false` on initial load. Closes [#2577](https://github.com/assistant-ui/assistant-ui/issues/2577). ([@okisdev](https://github.com/okisdev))

- [#3859](https://github.com/assistant-ui/assistant-ui/pull/3859) [`4b19d42`](https://github.com/assistant-ui/assistant-ui/commit/4b19d42970cb98cee6ea69e2c26dc22763091568) - fix(core): `switchToThread` could duplicate a thread or leave it in both `threadIds` and `archivedThreadIds` when it raced with `list()`. Both arrays are now filtered before the status-keyed append, matching the `updateStatusReducer` pattern. ([@bilaltahseen](https://github.com/bilaltahseen))

- [#3858](https://github.com/assistant-ui/assistant-ui/pull/3858) [`da0f598`](https://github.com/assistant-ui/assistant-ui/commit/da0f59818085c7b97d157da1260c5e20873c32c1) - fix: `useAISDKRuntime` now throws when the supplied `ThreadHistoryAdapter` omits `withFormat`, instead of silently dropping all history load/append/update calls. The optional-call chain `historyAdapter.withFormat?.(…).load()` previously short-circuited to `undefined`. The `withFormat`-wrapped adapter is now memoized, and the persist effect short-circuits when no adapter is supplied (avoiding a redundant thread subscription). `ThreadHistoryAdapter.withFormat` gains a JSDoc note clarifying that it is required on the AI SDK path. ([@okisdev](https://github.com/okisdev))

- [#3831](https://github.com/assistant-ui/assistant-ui/pull/3831) [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063) - chore: remove decorative separator comments across packages ([@okisdev](https://github.com/okisdev))

- [#3872](https://github.com/assistant-ui/assistant-ui/pull/3872) [`20f8404`](https://github.com/assistant-ui/assistant-ui/commit/20f8404b70098e4b7cbc8df5bbb47985ac81b52c) - feat(core): let runtimes provide an explicit `isRunning` that overrides the last-message-status heuristic. `ExternalStoreAdapter.isRunning` now flows through to `thread.isRunning` directly, so applications can keep the thread in a running state even after the last assistant message has completed (e.g. while non-message stream chunks like suggestions, step-finish, or metadata updates are still arriving). When a runtime does not provide `isRunning`, the previous last-message-based behavior is preserved. ([@okisdev](https://github.com/okisdev))

- [#3834](https://github.com/assistant-ui/assistant-ui/pull/3834) [`17958c9`](https://github.com/assistant-ui/assistant-ui/commit/17958c9234ccc42394260125df54d897c06a47fd) - refactor: unify mention/slash under behavior sub-primitives; delete Mention/SlashCommand aliases and the `execute` field on `Unstable_TriggerItem`; split TriggerPopoverResource; rename react-lexical `MentionNode`/`MentionPlugin`/`MentionChipProvider`/`mentionChip` prop to `DirectiveNode`/`DirectivePlugin`/`DirectiveChipProvider`/`directiveChip`; fix IME/Unicode/copy-paste/undo bugs. Breaking (`Unstable_` APIs): replace `onSelect={{type:"insertDirective",formatter}}` with `<Unstable_TriggerPopover.Directive formatter={...}>`; replace `onSelect={{type:"action",handler}}` with `<Unstable_TriggerPopover.Action onExecute={...}>`. Rename `unstable_useToolMentionAdapter` → `unstable_useMentionAdapter` with new `items`/`categories`/`includeModelContextTools` options. `unstable_useSlashCommandAdapter` now returns `{ adapter, action }` — `execute` stays in the hook closure instead of on the item. Rename CSS class `aui-mention-chip` → `aui-directive-chip` and attributes `data-mention-*` → `data-directive-*`. ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6), [`055dda5`](https://github.com/assistant-ui/assistant-ui/commit/055dda54b68031d0c9c760bf89a7c1036dd2174d), [`d53ff4f`](https://github.com/assistant-ui/assistant-ui/commit/d53ff4f3f8b7d7220c1cb274c4fda335598fb063)]:
  - assistant-stream@0.3.12
  - assistant-cloud@0.1.27
  - @assistant-ui/store@0.2.8
  - @assistant-ui/tap@0.5.9

## 0.1.14

### Patch Changes

- f20b9ca: feat: add ExportedMessageRepository.fromBranchableArray() for constructing branching message trees from ThreadMessageLike messages
- c988db8: chore: update dependencies
- Updated dependencies [c988db8]
  - assistant-stream@0.3.11
  - assistant-cloud@0.1.26
  - @assistant-ui/store@0.2.7
  - @assistant-ui/tap@0.5.8

## 0.1.13

### Patch Changes

- 42bc640: feat: support edit lineage and startRun in EditComposer send flow
  - Add `SendOptions` with `startRun` flag to `composer.send()`
  - Expose `parentId` and `sourceId` on `EditComposerState`
  - Add `EditComposerRuntimeCore` interface extending `ComposerRuntimeCore`
  - Bypass text-unchanged guard when `startRun` is explicitly set
  - `ComposerSendOptions` extends `SendOptions` for consistent layering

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

- Updated dependencies [376bb00]
  - assistant-cloud@0.1.25
  - @assistant-ui/tap@0.5.7
  - @assistant-ui/store@0.2.6

## 0.1.12

### Patch Changes

- 19b1024: fix(core): move initialThreadId/threadId handling from constructor to \_\_internal_load to prevent SSR crash

## 0.1.11

### Patch Changes

- de29641: fix(core): start RemoteThreadList isLoading as true
- a8bf84b: feat(core): expose `getLoadThreadsPromise()` on `ThreadListRuntime` public API
- 5fd5c3d: feat(core): add reactive `threadId` option to `useRemoteThreadListRuntime` for URL-based routing
- ec50e8a: fix(core): prevent resolved history tool calls from re-executing
- Updated dependencies [2c5cd97]
  - assistant-stream@0.3.10

## 0.1.10

### Patch Changes

- 6554892: feat: add useAssistantContext for dynamic context injection

  Register a callback-based context provider that injects computed text into the system prompt at evaluation time, ensuring the prompt always reflects current application state.

- 9103282: fix: resolve biome lint warnings (optional chaining, unused suppressions)
- 876f75d: feat: add interactable state persistence

  Add persistence API to interactables with exportState/importState, debounced setPersistenceAdapter, per-id isPending/error tracking, flush() for immediate sync, and auto-flush on component unregister.

- bdce66f: chore: update dependencies
- 4abb898: refactor: align interactables with codebase conventions
  - Rename `useInteractable` to `useAssistantInteractable` (registration only, returns id)
  - Add `useInteractableState` hook for reading/writing interactable state
  - Remove `makeInteractable` and related types
  - Rename `UseInteractableConfig` to `AssistantInteractableProps`
  - Extract `buildInteractableModelContext` from `Interactables` resource
  - Add `with-interactables` example to CLI

- 209ae81: chore: remove aui-source export condition from package.json exports
- af70d7f: feat: add useToolArgsStatus hook for per-prop streaming status

  Add a convenience hook that derives per-property streaming completion status from tool call args using structural partial JSON analysis.

- Updated dependencies [dffb6b4]
- Updated dependencies [9103282]
- Updated dependencies [bdce66f]
- Updated dependencies [209ae81]
- Updated dependencies [2dd0c9f]
  - assistant-stream@0.3.9
  - assistant-cloud@0.1.24
  - @assistant-ui/store@0.2.6
  - @assistant-ui/tap@0.5.6

## 0.1.9

### Patch Changes

- 781f28d: feat: accept all file types and validate against adapter's accept constraint
- 3227e71: feat: add interactables with partial updates, multi-instance, and selection
  - `useInteractable(name, config)` hook and `makeInteractable` factory for registering AI-controllable UI
  - `Interactables()` scope resource with auto-generated update tools and system prompt injection
  - Partial updates — auto-generated tools use partial schemas so AI only sends changed fields
  - Multi-instance support — same name with different IDs get separate `update_{name}_{id}` tools
  - Selection — `setSelected(true)` marks an interactable as focused, surfaced as `(SELECTED)` in system prompt

- 0f55ce8: fix(core): hide phantom empty bubble when user message has no text content
- 83a15f7: feat(core): stream interactable state updates as tool args arrive
- 52403c3: chore: update dependencies
- ffa3a0f: feat(core): add attachmentAddError composer event
- Updated dependencies [3227e71]
- Updated dependencies [52403c3]
  - assistant-stream@0.3.8
  - assistant-cloud@0.1.23
  - @assistant-ui/store@0.2.5
  - @assistant-ui/tap@0.5.5

## 0.1.8

### Patch Changes

- 1406aed: fix(core): prevent stale list() response from undoing concurrent delete/archive/unarchive in OptimisticState
- 9480f30: fix(core): stop thread runtime on delete to prevent store crash
- 28a987a: feat: SingleThreadList resource
  refactor: attachTransformScopes should mutate the scopes instead of cloning it
- 736344c: chore: update dependencies
- ff3be2a: Add @-mention system with cursor-aware trigger detection, keyboard navigation, search, and Lexical rich editor support
- 70b19f3: feat: add native queue and steer support
  - Add `queue` adapter to `ExternalThreadProps` for runtimes that support message queuing
  - Add `QueueItemPrimitive.Text`, `.Steer`, `.Remove` primitives for rendering queue items
  - Add `ComposerPrimitive.Queue` for rendering the queue list within the composer
  - Add `ComposerSendOptions` with `steer` flag to `composer.send()`
  - Add `capabilities.queue` to `RuntimeCapabilities`
  - `ComposerPrimitive.Send` stays enabled during runs when queue is supported
  - Cmd/Ctrl+Shift+Enter hotkey sends with `steer: true` (interrupt current run)
  - Add `queueItem` scope to `ScopeRegistry`
  - Add `queue` field to `ComposerState` and `queueItem()` method to `ComposerMethods`

- Updated dependencies [28a987a]
- Updated dependencies [736344c]
- Updated dependencies [c71cb58]
  - @assistant-ui/store@0.2.4
  - assistant-stream@0.3.7
  - @assistant-ui/tap@0.5.4

## 0.1.7

### Patch Changes

- 7ecc497: feat: children API for primitives with part.toolUI, part.dataRendererUI, and MessagePrimitive.Quote

## 0.1.6

### Patch Changes

- 1ed9867: feat: move resumeRun to stable
- 427ffaa: refactor: drop all barrel files
- 349f3c7: chore: update deps
- 02614aa: feat: add multi-agent support
  - `ReadonlyThreadProvider` and `MessagePartPrimitive.Messages` for rendering sub-agent messages
  - `assistant-stream`: add `messages` field to `tool-result` chunks, `ToolResponseLike`, and `ToolCallPart` types, enabling sub-agent messages to flow through the streaming protocol

- 6cc4122: refactor: use primitive hooks
- 642bcda: Add `quote.tsx` registry components and `injectQuoteContext` helper
- Updated dependencies [427ffaa]
- Updated dependencies [349f3c7]
- Updated dependencies [02614aa]
  - assistant-stream@0.3.6
  - assistant-cloud@0.1.22
  - @assistant-ui/store@0.2.3
  - @assistant-ui/tap@0.5.3

## 0.1.5

### Patch Changes

- 990e41d: refactor: code sharing between the multiple platforms

## 0.1.4

### Patch Changes

- f032ea5: fix: restore `typeof process` runtime guard in useCloudThreadListAdapter
- Updated dependencies [2828b67]
  - assistant-stream@0.3.5

## 0.1.3

### Patch Changes

- 5ae74fe: fix: prevent double-submit when ComposerPrimitive.Send child has type="submit"
- 8ed9d6f: Refactor React Native component API: move shared runtime logic (remote thread list, external store, cloud adapters, message converter, tool invocations) into @assistant-ui/core for reuse across React and React Native
- 01bee2b: Remove zod dependency by using assistant-stream's toJSONSchema utility for schema serialization in AssistantFrameProvider

## 0.1.2

### Patch Changes

- 03714af: fix: DataRenderers not in scope

## 0.1.1

### Patch Changes

- a638f05: refactor(core): depend on @assistant-ui/store, register chat scopes via module augmentation
- 28f39fe: Support custom content types via `data-*` prefix in ThreadMessageLike (auto-converted to DataMessagePart), widen `BaseAttachment.type` to accept custom strings, make `contentType` optional
- 36ef3a2: chore: update dependencies
- 6692226: feat: support external source attachments in composer

  `addAttachment()` now accepts either a `File` or a `CreateAttachment` descriptor, allowing users to add attachments from external sources (URLs, API data, CMS references) without creating dummy `File` objects or requiring an `AttachmentAdapter`.

- c31c0fa: Extract shared React code (model-context, client, types, providers, RuntimeAdapter) into `@assistant-ui/core/react` sub-path so both `@assistant-ui/react` and `@assistant-ui/react-native` re-export from one source.
- fc98475: feat(core): move `@assistant-ui/tap` to peerDependencies to fix npm deduplication
- 374f83a: fix(core): stabilize object references in ExternalStoreThreadRuntimeCore to prevent infinite re-render loop
- 1672be8: feat: bindExternalStoreMessage
- 14769af: refactor: move RuntimeAdapter base logic to @assistant-ui/core; re-export missing core APIs from distribution packages
- Updated dependencies [36ef3a2]
- Updated dependencies [fc98475]
- Updated dependencies [a638f05]
  - assistant-stream@0.3.4
  - @assistant-ui/store@0.2.1
  - @assistant-ui/tap@0.5.1

## 0.1.0

### Minor Changes

- 60bbe53: feat(core): ready for release

### Patch Changes

- 546c053: feat(core): extract subscribable, utils, and model-context; add public/internal API split
- a7039e3: feat(core): extract remote-thread-list and assistant-transport utilities to @assistant-ui/core
- 16c10fd: feat(core): extract runtime and adapters to @assistant-ui/core
- 40a67b6: feat(core): add message, attachment, and utility type definitions
- b181803: feat(core): introduce @assistant-ui/core package

  Extract framework-agnostic core from @assistant-ui/react. Replace React ComponentType references with framework-agnostic types and decouple AssistantToolProps/AssistantInstructionsConfig from React hook files.

- 4d7f712: feat(core): move runtime-to-client bridge to core/store for framework reuse
- ecc29ec: feat(core): move scope types and client implementations to @assistant-ui/core/store
- 6e97999: feat(core): move store tap infrastructure to @assistant-ui/core/store
- Updated dependencies [b65428e]
- Updated dependencies [b65428e]
- Updated dependencies [b65428e]
- Updated dependencies [6bd6419]
- Updated dependencies [b65428e]
- Updated dependencies [61b54e9]
- Updated dependencies [b65428e]
- Updated dependencies [93910bd]
- Updated dependencies [b65428e]
  - @assistant-ui/tap@0.5.0
  - assistant-stream@0.3.3
