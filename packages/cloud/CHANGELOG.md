# assistant-cloud

## 0.3.5

### Patch Changes

- [#11723](https://github.com/assistant-ui/assistant-ui/pull/11723) [`b050149`](https://github.com/assistant-ui/assistant-ui/commit/b0501499882d4032325837e85860872451d3f55b) - treat blank model IDs as missing in run and sampling telemetry. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11711](https://github.com/assistant-ui/assistant-ui/pull/11711) [`8e8aedc`](https://github.com/assistant-ui/assistant-ui/commit/8e8aedc2aa40462ed8af2b0b721b70d07315df52) - skip empty model IDs when falling back to custom or step metadata and omit empty model IDs from run reports. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11910](https://github.com/assistant-ui/assistant-ui/pull/11910) [`2aa4262`](https://github.com/assistant-ui/assistant-ui/commit/2aa4262994edf0cffe0d8653419361ceafb90494) - fix(cloud): omit `undefined` query parameter values in `AssistantCloudAPI.makeRawRequest` ([@nawazish2](https://github.com/nawazish2))

- [#11599](https://github.com/assistant-ui/assistant-ui/pull/11599) [`3ca87b4`](https://github.com/assistant-ui/assistant-ui/commit/3ca87b4bacc90d45f69a1a1550aced7999d0ae9e) - omit invalid token counts from runs, steps and stored sampling calls. use valid legacy or step counts when the reported totals are incomplete. clamp negative tool and step timestamps, sampling durations and total step counts to zero and omit nonfinite values. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11719](https://github.com/assistant-ui/assistant-ui/pull/11719) [`027cf59`](https://github.com/assistant-ui/assistant-ui/commit/027cf59049f6efb857f1b8bd4852e4b3289a85f3) - use the first nonempty model hint in MCP sampling telemetry when the response has no model ID. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11602](https://github.com/assistant-ui/assistant-ui/pull/11602) [`1f0e77c`](https://github.com/assistant-ui/assistant-ui/commit/1f0e77cee28dec0a8427fa05724a76b249c05e44) - fix: omit non-finite, negative or over-maximum sampling usage counts and fall back to legacy count names instead of recording values the runs endpoint rejects. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11795](https://github.com/assistant-ui/assistant-ui/pull/11795) [`70cf765`](https://github.com/assistant-ui/assistant-ui/commit/70cf7655e22dc9c4ac96a091a058c1cb02cf93ad) - keep emoji intact at the length limit in message conversion errors and run lease warnings. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`d121e49`](https://github.com/assistant-ui/assistant-ui/commit/d121e49ad2bbd976701b459e5dd3a8139e6bc7be), [`09a14d6`](https://github.com/assistant-ui/assistant-ui/commit/09a14d63714ec0e1a993c066c28a18bafa62783c), [`ad65368`](https://github.com/assistant-ui/assistant-ui/commit/ad6536816f73950c3094eb2092d8f4bb0cb4c25e), [`69618b5`](https://github.com/assistant-ui/assistant-ui/commit/69618b5d1bec655df351fded8a7e063a212d596c)]:
  - assistant-stream@0.3.66

## 0.3.4

### Patch Changes

- [#11604](https://github.com/assistant-ui/assistant-ui/pull/11604) [`70fab1f`](https://github.com/assistant-ui/assistant-ui/commit/70fab1f1fa367ba79b9db48cc9ca08a7b4fb0273) - fix(core): keep a single Cloud poll on the selected branch when an earlier read finishes after a switch. formatted history reloads can check that the branch is still current before importing it. ([@okisdev](https://github.com/okisdev))

- [#11579](https://github.com/assistant-ui/assistant-ui/pull/11579) [`0d6283c`](https://github.com/assistant-ui/assistant-ui/commit/0d6283c3d3f4726d96b722f94ec40c65064ce287) - fix: keep clamped run telemetry text and failed-run messages from splitting a surrogate pair. ([@egg119](https://github.com/egg119))
- Updated dependencies [[`cf47ac2`](https://github.com/assistant-ui/assistant-ui/commit/cf47ac2b34a249328a3d6155489d742babb1ef04), [`cff4991`](https://github.com/assistant-ui/assistant-ui/commit/cff499122e187a2b90d567fb423e284d1de544f5), [`4d52d9e`](https://github.com/assistant-ui/assistant-ui/commit/4d52d9e7011d46a13ec3e3f44776b35bb5f401ed)]:
  - assistant-stream@0.3.65

## 0.3.3

### Patch Changes

- [#11299](https://github.com/assistant-ui/assistant-ui/pull/11299) [`e8bea9c`](https://github.com/assistant-ui/assistant-ui/commit/e8bea9c6ce779c98f02de1c19d505400b6de8088) - A listed thread run whose `heartbeat_interval_ms` is present but malformed (not a positive finite number) now fails decoding with a `CloudResponseError`, like the other run fields, instead of silently dropping the interval and falling back to the default stale window. Runs from servers that do not report the interval still decode without it. ([@jimmyallinai](https://github.com/jimmyallinai))

- [#11316](https://github.com/assistant-ui/assistant-ui/pull/11316) [`4c7bd6a`](https://github.com/assistant-ui/assistant-ui/commit/4c7bd6aa0211580c7dc979aa81fdd7d772587e46) - A running message is now judged stale by its own reported heartbeat interval, falling back to the last recorded interval only when the run carries none. ([@jimmyallinai](https://github.com/jimmyallinai))
- Updated dependencies [[`9488a5b`](https://github.com/assistant-ui/assistant-ui/commit/9488a5b4127725fb89e969e2a5bbbc174e40f4b5), [`86812fc`](https://github.com/assistant-ui/assistant-ui/commit/86812fc511cbde5b20e421eb973e4c8691bc478a), [`1063384`](https://github.com/assistant-ui/assistant-ui/commit/1063384d52dbe1970d84205a07c7e3d5545df81d)]:
  - assistant-stream@0.3.61

## 0.3.2

### Patch Changes

- [#11175](https://github.com/assistant-ui/assistant-ui/pull/11175) [`183e0e7`](https://github.com/assistant-ui/assistant-ui/commit/183e0e7d89ba0466367e9bc91226f79c74996a99) - When a newer run takes over an Assistant Cloud thread, the older run's reply is kept as a branch beside the newer one instead of being dropped. The older run stops its heartbeats, still stores its reply with its lease, and never ends or opens a run. While a run is in progress, a cloud thread now opens on that run's reply, or on the message it answers until the reply is stored, so the newer run stays current. Keeping the reply needs Assistant Cloud v0.2.14 or newer; an older server still refuses the write, and the reply is dropped as before. ([@Yonom](https://github.com/Yonom))

## 0.3.1

### Patch Changes

- [#11251](https://github.com/assistant-ui/assistant-ui/pull/11251) [`a993453`](https://github.com/assistant-ui/assistant-ui/commit/a993453d5e0b7863521851e1b56d14c25aa3114d) - Cloud thread lists take `unstable_serverRuns` for a backend that holds the run leases and stores the replies, such as a durable AG-UI server: the tab opens no lease and stores no reply, a thread opened mid-run loads with `unstable_resume` in place of its stored partial reply, and a thread whose lease is fresh reads as `isRunning` in the list also when it is not open. A settled reply is stored only when the backend did not settle it, under `replyId(message)`, so it is one row whoever writes it. A run reads as stale after two and a half of the heartbeat intervals the server reports, so one missed beat no longer shows a reply as interrupted. `CloudThread` has the thread's `run` when the server reports it, `CloudThreadRun` has `heartbeat_interval_ms`, and `RemoteThreadListAdapter` takes `unstable_runningThreads`. The backend-held lease needs Assistant Cloud v0.2.12 or newer, and the running state in the list v0.2.13 or newer. ([@Yonom](https://github.com/Yonom))

## 0.3.0

### Minor Changes

- [#10822](https://github.com/assistant-ui/assistant-ui/pull/10822) [`2795c89`](https://github.com/assistant-ui/assistant-ui/commit/2795c8952ea97a5fbb374e34f34ef8edaea4b313) - `CloudMessagePersistence` keeps run leases on the thread. A message appended as running opens the thread's lease with `threads.runs.open`, then stores itself as the lease holder, instead of creating the row with `open_run`. The new `beginRun` opens the lease without storing a row, and the reply's first write stores it, so a run that dies before writing leaves no message. The newest run wins: a run whose lease a newer one ended stops writing. Needs Assistant Cloud v0.2.12 or newer. On an older server, opening a run rejects with an error that names v0.2.12. Released as 0.3.0. Earlier assistant-ui releases accept assistant-cloud 0.2.x from 0.2.13 on, so an app whose lockfile pins one of them keeps the 0.2 behavior; a fresh install of `@assistant-ui/react` ^0.15 resolves this release and assistant-cloud 0.3.0. ([@Yonom](https://github.com/Yonom))
  
  <!-- caret-break: intended -->

### Patch Changes

- [#11252](https://github.com/assistant-ui/assistant-ui/pull/11252) [`b69b22e`](https://github.com/assistant-ui/assistant-ui/commit/b69b22e4558429fedae2f97acf41ae83213d506f) - `assistant-cloud` exports `listThreadMessagePages(cloud.threads.messages, threadId, format?)`, the paging loop behind `threads.messages.listPages`, which needs only the client's `list`. Assistant Cloud branch copies in `@assistant-ui/core` page with it, so an `AssistantCloud` from `assistant-cloud` 0.2.x still copies branches. ([@Yonom](https://github.com/Yonom))
  
  `instanceof CloudAPIError` matches a `CloudAPIError` thrown by any copy of `assistant-cloud`, by its `name` and numeric `status`, so the runtime treats an error from an app's own `assistant-cloud` 0.2.x client as the cloud error it is: a refused branch copy is skipped, and a rate-limited run report can be sent again.

- [#11227](https://github.com/assistant-ui/assistant-ui/pull/11227) [`7996b78`](https://github.com/assistant-ui/assistant-ui/commit/7996b782b6e67aecd786416b9fcd0d82ad749751) - `CloudMessagePersistence` saves a reply while Assistant Cloud rolls out v0.2.12. An older pod refuses every write under a run lease opened on a v0.2.12 pod with `lease_mismatch`, until a v0.2.12 pod has taken one of the run's writes. Such a write is stored without the lease when a heartbeat shows the lease still running, and the run keeps its lease. A run that a newer run has already replaced still stores nothing. ([@Yonom](https://github.com/Yonom))

- [#11092](https://github.com/assistant-ui/assistant-ui/pull/11092) [`e4bf52f`](https://github.com/assistant-ui/assistant-ui/commit/e4bf52f2fca93fd92ee4c1790908129f228d18d0) - Add `threads.messages.listPages` to page through a thread's messages. Message persistence and Assistant Cloud branch copies page with the same loop, `listThreadMessagePages`. `assistant-ui agent` installs the agent skills that document it. ([@okisdev](https://github.com/okisdev))

- [#11111](https://github.com/assistant-ui/assistant-ui/pull/11111) [`cf1a5a5`](https://github.com/assistant-ui/assistant-ui/commit/cf1a5a5626baaa5d2468ccbe2f57ba2a94c49088) - Move run lease acquisition, serialized writes, heartbeats and cleanup out of `CloudMessagePersistence` into an internal lease manager. ([@okisdev](https://github.com/okisdev))

- [#10820](https://github.com/assistant-ui/assistant-ui/pull/10820) [`08bcc02`](https://github.com/assistant-ui/assistant-ui/commit/08bcc02665047c7ecd2a793e1296211cd563299a) - Adds `threads.runs.open`, which opens a thread's run lease, optionally under the message it answers (Assistant Cloud v0.2.12 or newer). Message lists carry the thread's running lease as `run` (`null` when it has none), and `CloudMessagePersistence.threadRunOf` returns it as the latest load read it. Nothing calls `threads.runs.open` yet. ([@Yonom](https://github.com/Yonom))

- [#11053](https://github.com/assistant-ui/assistant-ui/pull/11053) [`c058a2d`](https://github.com/assistant-ui/assistant-ui/commit/c058a2d270eb1de13d7cf87361101fae9997be96) - chore: format sources with oxfmt 0.81 ([@okisdev](https://github.com/okisdev))

- [#11162](https://github.com/assistant-ui/assistant-ui/pull/11162) [`d74944a`](https://github.com/assistant-ui/assistant-ui/commit/d74944a521694360c1e7109959be33283cf1ccab) - Assistant Cloud run leases: re-reads of a thread run one at a time, so an older read can no longer replace a newer one. A lease stops heartbeating when its reply's final write fails (a retry still stores the reply and ends it), and it ends when its reply is deleted, also before the reply's first write. A store that lands after `reset()` no longer closes a newer run that reuses the message id, and `beginRun` warns when a message id cannot be an external id (1 to 255 characters) and so gets no lease. ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`a991d26`](https://github.com/assistant-ui/assistant-ui/commit/a991d26da9eb76d5e0aa3447dc91ea478fc46937), [`d100669`](https://github.com/assistant-ui/assistant-ui/commit/d1006697e3dcea18a4757fa08923f99558a426ce), [`a7dbb80`](https://github.com/assistant-ui/assistant-ui/commit/a7dbb800ca9b676325161196627cdb9317f16746), [`ad3398f`](https://github.com/assistant-ui/assistant-ui/commit/ad3398f172d3e4ac7ca683c6d5b78c112c0729af), [`4e44e77`](https://github.com/assistant-ui/assistant-ui/commit/4e44e77052573415c6887f6e208893aa0a5dea17), [`b2c76f7`](https://github.com/assistant-ui/assistant-ui/commit/b2c76f70eb60751adc528564da219ddfa05c20ba), [`355ddda`](https://github.com/assistant-ui/assistant-ui/commit/355ddda88168c73bf230d600cfd9f05a7e00d289), [`8dae77b`](https://github.com/assistant-ui/assistant-ui/commit/8dae77b53ae97acebf9110b6c492a9b131ab7faa), [`4dffb96`](https://github.com/assistant-ui/assistant-ui/commit/4dffb962dbd5c4f79cfb8f6c110d5d8da41a281c)]:
  - assistant-stream@0.3.60

## 0.2.13

### Patch Changes

- [#10601](https://github.com/assistant-ui/assistant-ui/pull/10601) [`11afc02`](https://github.com/assistant-ui/assistant-ui/commit/11afc0276e87cc0834342d6fdeeaaf0595fccdbe) - fix(cloud): loading a thread follows `has_more` from the message list, so a page that ends before its limit no longer ends the thread early ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`f1a812d`](https://github.com/assistant-ui/assistant-ui/commit/f1a812d2d1a6c824ea397d798a9b158f750b7804), [`7250300`](https://github.com/assistant-ui/assistant-ui/commit/7250300f918ab54bf53d92ef07de3e56ae81ac2e)]:
  - assistant-stream@0.3.58

## 0.2.12

### Patch Changes

- [#10525](https://github.com/assistant-ui/assistant-ui/pull/10525) [`11f1d88`](https://github.com/assistant-ui/assistant-ui/commit/11f1d88dad34eefcd60d20a28238e9e3bb0f9814) - Keep the settled answer in Assistant Cloud history when the early store of a running reply fails while the run settles. The settled write now creates the row with its own content when that store failed, and writes over the row when it succeeded without a run lease. ([@Yonom](https://github.com/Yonom))

## 0.2.11

### Patch Changes

- [#10423](https://github.com/assistant-ui/assistant-ui/pull/10423) [`f70872a`](https://github.com/assistant-ui/assistant-ui/commit/f70872a43574d311322c0b5071b4581e0a71bdff) - add run leases to thread messages: `open_run` on message create opens a lease that belongs to that message and runs until its holder ends it, `threads.runs` records heartbeats (`heartbeat`) and ends a run (`end`, with an optional `done`, `cancelled` or `error` reason), `lease_id` on create and update writes as its holder, and listed messages carry their `run` (`running` or `ended`, with the server-measured `last_heartbeat_ms_ago`); `CloudMessagePersistence` opens a run for a message appended as running, heartbeats on the server's interval (also while the page is in the background), ends it after the final write, stops writing a message whose lease was ended elsewhere or refused, and reads a listed run with `runStateOf` as in progress or, after `staleAfter` (default 30 seconds) without a heartbeat, stale; `createFormattedPersistence` passes a run phase through on append and update, so run leases work for any message format ([@Yonom](https://github.com/Yonom))

- [#10407](https://github.com/assistant-ui/assistant-ui/pull/10407) [`f9e57a5`](https://github.com/assistant-ui/assistant-ui/commit/f9e57a56cd6d4dc1a6eed6788565016d7cffffaa) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`8e3da5f`](https://github.com/assistant-ui/assistant-ui/commit/8e3da5fbafd9cc61b52f47cd367c7908958bbfb2), [`27d4bb8`](https://github.com/assistant-ui/assistant-ui/commit/27d4bb82926072f80b72169548fdebf47f96e357), [`f0c5845`](https://github.com/assistant-ui/assistant-ui/commit/f0c584556f637203386830e8648e5a5231ca8340)]:
  - assistant-stream@0.3.57

## 0.2.10

### Patch Changes

- [#10225](https://github.com/assistant-ui/assistant-ui/pull/10225) [`0188f05`](https://github.com/assistant-ui/assistant-ui/commit/0188f0597a0ff7e0d65a63472efc98197dd46736) - Create a message's failed parent again before the message, so a reply to a message whose create failed keeps its place in the thread; a reply whose parent still cannot be created is stored as a root. Message creates now send the local message id as `external_id`, so a repeated create cannot store the same message twice. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`932c1c2`](https://github.com/assistant-ui/assistant-ui/commit/932c1c23995181185b4053bb6fd90b020184df12), [`7129a47`](https://github.com/assistant-ui/assistant-ui/commit/7129a47e00a0177d6dec9a62f16e1a33c2d99c9d), [`8a8d32e`](https://github.com/assistant-ui/assistant-ui/commit/8a8d32e544dfed8988fb845b13f71ea099792ae1), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`4e5de95`](https://github.com/assistant-ui/assistant-ui/commit/4e5de95d58b17b50ee55dba239c4628e148c2c4c), [`805176a`](https://github.com/assistant-ui/assistant-ui/commit/805176a223f9494fb607522fc9e344f63d78db35), [`d13fa6c`](https://github.com/assistant-ui/assistant-ui/commit/d13fa6cba63829f5290a01d0e12169f66fafdf9e), [`aa85f00`](https://github.com/assistant-ui/assistant-ui/commit/aa85f00fae9b1db460bf2329ad188bfe152a58ed), [`d389c28`](https://github.com/assistant-ui/assistant-ui/commit/d389c28fc6fab8d5e4d940e925d3973b5811282c), [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c), [`fc2572a`](https://github.com/assistant-ui/assistant-ui/commit/fc2572a90898259c3e3726e3fab1a3d61baeabc4), [`4cbd354`](https://github.com/assistant-ui/assistant-ui/commit/4cbd354ad8e8eb9166af18c9d7e1cad9ee3c1b3f)]:
  - assistant-stream@0.3.56

## 0.2.9

### Patch Changes

- [#10134](https://github.com/assistant-ui/assistant-ui/pull/10134) [`9ae7c5c`](https://github.com/assistant-ui/assistant-ui/commit/9ae7c5c6e78e1ad63eeedb6621945eee0f2651c9) - fix: keep pending message deletions on the cloud client where they started ([@Kinfe123](https://github.com/Kinfe123))

- [#10023](https://github.com/assistant-ui/assistant-ui/pull/10023) [`24b84e5`](https://github.com/assistant-ui/assistant-ui/commit/24b84e51911a539b20c9f7000f64c09e6c9f253e) - delete stored cloud messages, and remove a prompt a stop moved back into the composer from any history adapter that implements `delete` ([@okisdev](https://github.com/okisdev))

- [#10052](https://github.com/assistant-ui/assistant-ui/pull/10052) [`86eb7d4`](https://github.com/assistant-ui/assistant-ui/commit/86eb7d42c396d948e0b591eb37fee94f2a6791f5) - link cloud run reports to the user message that started the turn ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`86040b7`](https://github.com/assistant-ui/assistant-ui/commit/86040b77b3a6c0929ac9ac6505d3012e8a9435e1), [`b8baa3d`](https://github.com/assistant-ui/assistant-ui/commit/b8baa3d7cefca13fbe30f57562c45ee541ac8852)]:
  - assistant-stream@0.3.55

## 0.2.8

### Patch Changes

- [#10018](https://github.com/assistant-ui/assistant-ui/pull/10018) [`e553142`](https://github.com/assistant-ui/assistant-ui/commit/e55314209965381f6f9621418340425ff55a643f) - report failed and stopped turns with an outcome: an HTTP failure becomes `rate_limited`, `validation_failed`, or `server_error` with its status as `error_code`, a run stopped before its first token reports `aborted`, and a run that ends without output reports `incomplete` ([@okisdev](https://github.com/okisdev))

- [#10022](https://github.com/assistant-ui/assistant-ui/pull/10022) [`770a07f`](https://github.com/assistant-ui/assistant-ui/commit/770a07f355641e8dbf7f75a9d3427b457258d188) - report a completed turn whose thread history failed to store as a `persistence_error` run ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531)]:
  - assistant-stream@0.3.54

## 0.2.7

### Patch Changes

- [#9175](https://github.com/assistant-ui/assistant-ui/pull/9175) [`2c10bb1`](https://github.com/assistant-ui/assistant-ui/commit/2c10bb151811c48dd023377577eb4a107deac649) - fix(cloud): reject stale run streaming auth headers ([@rupic-app](https://github.com/apps/rupic-app))

## 0.2.6

### Patch Changes

- [#8519](https://github.com/assistant-ui/assistant-ui/pull/8519) [`a32e7a8`](https://github.com/assistant-ui/assistant-ui/commit/a32e7a8d41a3f089e76a0daea1c3942c8d3436a5) - fix: add explicit browser authentication invalidation for session changes ([@Kinfe123](https://github.com/Kinfe123))

- [#9119](https://github.com/assistant-ui/assistant-ui/pull/9119) [`7886e77`](https://github.com/assistant-ui/assistant-ui/commit/7886e7773c08cf2ab25f910a5204989e9a742de3) - fix(cloud): normalize trailing slashes in the base URL the same way for auth requests and trace export ([@okisdev](https://github.com/okisdev))

- [#9160](https://github.com/assistant-ui/assistant-ui/pull/9160) [`34fa2b6`](https://github.com/assistant-ui/assistant-ui/commit/34fa2b6bd34637b2c9e0c5d5c5c2c1abeee2652c) - refactor(cloud): build request and run streaming headers in one place ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`606bc2d`](https://github.com/assistant-ui/assistant-ui/commit/606bc2d5027ed16b1108bdee6d0908a34ff0d4cd), [`c5a635a`](https://github.com/assistant-ui/assistant-ui/commit/c5a635a92f5d8335888714e245b09641cbeae0bd), [`2252059`](https://github.com/assistant-ui/assistant-ui/commit/2252059cee96c0af37934c0e16867f2de56b327c), [`2abd1e0`](https://github.com/assistant-ui/assistant-ui/commit/2abd1e03ce2a328f16422e866b97d2ce395aa129), [`2ed2043`](https://github.com/assistant-ui/assistant-ui/commit/2ed20432b5b1a13a7a8671eddc86f4d8ebfd0f68), [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20), [`01ac83d`](https://github.com/assistant-ui/assistant-ui/commit/01ac83dff50e16959ebf16556db43464e7a82ea4), [`8c32dea`](https://github.com/assistant-ui/assistant-ui/commit/8c32deae521d9e518146a04fea3a03f8d0c7f349), [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5), [`ee517fb`](https://github.com/assistant-ui/assistant-ui/commit/ee517fbcef3e9b37f4653ef50825e519f4faee4c), [`081a239`](https://github.com/assistant-ui/assistant-ui/commit/081a23960a018742e6b48a0742728518a49050a5), [`542d871`](https://github.com/assistant-ui/assistant-ui/commit/542d8710c360676d6ba6d96bac5474386a46e6a2), [`e79cdd4`](https://github.com/assistant-ui/assistant-ui/commit/e79cdd4490ebd3909d5ce90ab08b156e05f9f722), [`41344cb`](https://github.com/assistant-ui/assistant-ui/commit/41344cba68efe187ec81c02006d50fc6bc833abb), [`e8620c1`](https://github.com/assistant-ui/assistant-ui/commit/e8620c1e8af8d8de20e9fa9919e64995559d9450), [`3b7b337`](https://github.com/assistant-ui/assistant-ui/commit/3b7b3379441cc883dbf15e6caa71adfdbd498472)]:
  - assistant-stream@0.3.49

## 0.2.5

### Patch Changes

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))
- Updated dependencies [[`6b7df95`](https://github.com/assistant-ui/assistant-ui/commit/6b7df959b3429715b98a30374c9d1e6685c87cbd), [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9)]:
  - assistant-stream@0.3.47

## 0.2.4

### Patch Changes

- [#8406](https://github.com/assistant-ui/assistant-ui/pull/8406) [`cec9fd4`](https://github.com/assistant-ui/assistant-ui/commit/cec9fd4bf1d17aeff969f5ff57e4c5b34ea3ea61) - fix: mark `files.pdfToImages` deprecated, since Assistant Cloud has no `/v1/files/pdf-to-images` route and every call answers 404 ([@okisdev](https://github.com/okisdev))

- [#8405](https://github.com/assistant-ui/assistant-ui/pull/8405) [`f0a0488`](https://github.com/assistant-ui/assistant-ui/commit/f0a0488b859f946c75aea6a11b601ea0d57db6a9) - fix: `threads.create` accepts `upsert`, so a server can create or find the thread for an `external_id` without a cast ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`b1a3211`](https://github.com/assistant-ui/assistant-ui/commit/b1a32114e94dbe60decea1590b9f4acb011fc721), [`ce5b7ed`](https://github.com/assistant-ui/assistant-ui/commit/ce5b7ed5e07bd2a26c9e30e02455b9749c31ae53)]:
  - assistant-stream@0.3.46

## 0.2.3

### Patch Changes

- [#7637](https://github.com/assistant-ui/assistant-ui/pull/7637) [`b4f5153`](https://github.com/assistant-ui/assistant-ui/commit/b4f5153659c030c6660fac562e1d7d1a967d6dd1) - fix: useCloudRuntime sends the active Cloud thread id, including on the first run of a new thread, and pins the ui message stream protocol ([@rupic-app](https://github.com/apps/rupic-app))

- [#7822](https://github.com/assistant-ui/assistant-ui/pull/7822) [`9f286dc`](https://github.com/assistant-ui/assistant-ui/commit/9f286dcd7cb7fdcef8dbbbfde249247cfe0434c8) - fix: report cloud engagement events once per thread list instead of once per mounted thread, keep counting a run that ends while its thread is in the background, and let an engagement id resolver decline an event for a thread it does not know ([@okisdev](https://github.com/okisdev))

- [#8023](https://github.com/assistant-ui/assistant-ui/pull/8023) [`920422c`](https://github.com/assistant-ui/assistant-ui/commit/920422c2d4325e8c19e1d1db9d7ff652ac09ea21) - fix: retry transient engagement event delivery failures ([@Kinfe123](https://github.com/Kinfe123))

- [#7898](https://github.com/assistant-ui/assistant-ui/pull/7898) [`40ba7f0`](https://github.com/assistant-ui/assistant-ui/commit/40ba7f073d2fa2e38da1fac40682c57db30d84dd) - fix(cloud): summarize base64 blocks inside an MCP `CallToolResult` instead of shipping them raw ([@Kinfe123](https://github.com/Kinfe123))

- [#7643](https://github.com/assistant-ui/assistant-ui/pull/7643) [`b649669`](https://github.com/assistant-ui/assistant-ui/commit/b6496690edd3754842ab23b5f2f7b3396652495f) - fix: expose caller-supplied cost, attributes, and root span fields on run reports ([@Young7117](https://github.com/Young7117))

- [#7823](https://github.com/assistant-ui/assistant-ui/pull/7823) [`0ce62a8`](https://github.com/assistant-ui/assistant-ui/commit/0ce62a880fb07726b5e787fd59377bfa8dc9d66b) - fix: accept a step input and every run outcome type on run reports ([@okisdev](https://github.com/okisdev))

- [#7889](https://github.com/assistant-ui/assistant-ui/pull/7889) [`5d33fca`](https://github.com/assistant-ui/assistant-ui/commit/5d33fca404099d0cc8cbab098e36011629b0c2aa) - fix(cloud): measure a send's idle time from a stopped run instead of the last completed one ([@Kinfe123](https://github.com/Kinfe123))

- [#8026](https://github.com/assistant-ui/assistant-ui/pull/8026) [`92d16d7`](https://github.com/assistant-ui/assistant-ui/commit/92d16d77a684cff61e6812c0803ea698a8db8b2f) - fix: stop pending engagement event retries when telemetry is disabled ([@Kinfe123](https://github.com/Kinfe123))

- [#8338](https://github.com/assistant-ui/assistant-ui/pull/8338) [`d403574`](https://github.com/assistant-ui/assistant-ui/commit/d403574c2eb2223ebad560f52130461482689e4a) - feat: LangGraph, LangChain, Google ADK and custom external store runtimes under a cloud thread list now store a copy of their settled messages in Assistant Cloud by default, keyed by their backend's message ids, so the dashboard shows the transcript and feedback can rate it; tool interactions recorded in their tool UIs are kept on the copy instead of throwing. a message the cloud refuses, such as one over the size limit, is skipped with a console warning and the later messages are still copied, while a thread it refuses as a whole (deleted, its end user past the plan cap, or refused twice before any message was accepted) stops being copied with one warning. `telemetry: { messages: false }` on the `AssistantCloud` client keeps the copy out, and tool interactions then throw as before. a stored user message counts its end user toward the project's monthly active users. ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`9619b42`](https://github.com/assistant-ui/assistant-ui/commit/9619b4207b96cad96ec649856454db2a937aea79), [`dcd43fd`](https://github.com/assistant-ui/assistant-ui/commit/dcd43fd08ea0194425ed9148e7ae0ce64a1e67d5), [`e046327`](https://github.com/assistant-ui/assistant-ui/commit/e04632746cee8bc3fbc29b58cf23df4e12b12990), [`e525f14`](https://github.com/assistant-ui/assistant-ui/commit/e525f14b0bd7acbd1f3b4d268aa21d175afa9a94), [`4b069f9`](https://github.com/assistant-ui/assistant-ui/commit/4b069f90fbcb58953ebc7b9c4becca0bf4607842)]:
  - assistant-stream@0.3.45

## 0.2.2

### Patch Changes

- [#7120](https://github.com/assistant-ui/assistant-ui/pull/7120) [`69c3d0f`](https://github.com/assistant-ui/assistant-ui/commit/69c3d0f171e5bb61fd3d45db093cf69ba224eb5e) - docs: enable the AI SDK OpenTelemetry integration in the README telemetry recipe, so a route that follows it emits spans ([@rupic-app](https://github.com/apps/rupic-app))

- [#7709](https://github.com/assistant-ui/assistant-ui/pull/7709) [`2caa1ce`](https://github.com/assistant-ui/assistant-ui/commit/2caa1cebe9ef7db666496e6d109813caee708ee4) - feat: message feedback accepts an optional comment and Assistant Cloud stores it ([@okisdev](https://github.com/okisdev))

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7694](https://github.com/assistant-ui/assistant-ui/pull/7694) [`5c55222`](https://github.com/assistant-ui/assistant-ui/commit/5c5522271e67eade40482a555c836b9bf7301429) - fix: reject non-finite numeric event properties before serialization ([@Kinfe123](https://github.com/Kinfe123))

- [#7373](https://github.com/assistant-ui/assistant-ui/pull/7373) [`479d6a3`](https://github.com/assistant-ui/assistant-ui/commit/479d6a3a363bcf9362421e44a834865c0c152808) - fix: allow keyed run reports to retry after rate limiting ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`562e495`](https://github.com/assistant-ui/assistant-ui/commit/562e495139605d5279e9bd39abc223ef52b79a94), [`99c9988`](https://github.com/assistant-ui/assistant-ui/commit/99c9988951b5c469b2706bc3c85116a65660836a), [`37a5a95`](https://github.com/assistant-ui/assistant-ui/commit/37a5a955d4d51a1b7013232a358e5e7461879d28), [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc), [`408d5f4`](https://github.com/assistant-ui/assistant-ui/commit/408d5f43a69baa9df723b395eaafba7a501f8884), [`70b633f`](https://github.com/assistant-ui/assistant-ui/commit/70b633f378deff6c693f2720ceb9cbb5b8677d8c)]:
  - assistant-stream@0.3.44

## 0.2.1

### Patch Changes

- [#7199](https://github.com/assistant-ui/assistant-ui/pull/7199) [`79c2219`](https://github.com/assistant-ui/assistant-ui/commit/79c221977f9c2fe9da4374bd45132ed28d02cae4) - fix: avoid caching malformed rotated JWTs ([@Kinfe123](https://github.com/Kinfe123))

- [#7391](https://github.com/assistant-ui/assistant-ui/pull/7391) [`f0bbcec`](https://github.com/assistant-ui/assistant-ui/commit/f0bbcecdee210c5d73ca4ec39ce31abd5c139cf3) - fix(cloud): ignore whitespace-only generated thread titles ([@Kinfe123](https://github.com/Kinfe123))

- [#7264](https://github.com/assistant-ui/assistant-ui/pull/7264) [`4619335`](https://github.com/assistant-ui/assistant-ui/commit/46193357fb581d8440c40b6e2fbf3e79560d6870) - docs: clarify that run telemetry can include assistant output and tool data ([@Kinfe123](https://github.com/Kinfe123))

- [#7234](https://github.com/assistant-ui/assistant-ui/pull/7234) [`e54bf9a`](https://github.com/assistant-ui/assistant-ui/commit/e54bf9aacd73a2431e3194aaced86dfdff67ed2d) - feat: add `CloudRunReporter`, `CloudEngagementReporter`, `RunMessageTelemetry` and the `assistant-cloud/ai-sdk` entry (`aiSDKV6FormatAdapter`, `extractAISDKRunTelemetry`), which lists `ai` as an optional peer and needs no runtime from it ([@okisdev](https://github.com/okisdev))

- [#7256](https://github.com/assistant-ui/assistant-ui/pull/7256) [`c083236`](https://github.com/assistant-ui/assistant-ui/commit/c083236df07705cae1109e4342c08f6c8bcd7c3b) - fix: prevent pending history loads from restoring message mappings after reset. ([@Kinfe123](https://github.com/Kinfe123))

- [#7310](https://github.com/assistant-ui/assistant-ui/pull/7310) [`3cd7700`](https://github.com/assistant-ui/assistant-ui/commit/3cd77005ede1d8e3a30345991e6567e28bd8e75f) - fix: preserve cloud message parts and track tool approvals ([@okisdev](https://github.com/okisdev))

- [#7244](https://github.com/assistant-ui/assistant-ui/pull/7244) [`617bbf9`](https://github.com/assistant-ui/assistant-ui/commit/617bbf9277dac2bda46e3cf526c54dd64cbccc79) - docs: rewrite the jsdoc of CloudMessagePersistence and createFormattedPersistence so the generated package reference reads without the retired hook ([@okisdev](https://github.com/okisdev))

- [#7343](https://github.com/assistant-ui/assistant-ui/pull/7343) [`37bd676`](https://github.com/assistant-ui/assistant-ui/commit/37bd6763d2e2a1799f8f52ae62afc9bf026f6984) - fix: preserve successful MCP sampling responses when metrics callbacks throw or reject. Report callback errors without delaying the response or masking model failures. ([@Kinfe123](https://github.com/Kinfe123))

- [#7269](https://github.com/assistant-ui/assistant-ui/pull/7269) [`de6d6b7`](https://github.com/assistant-ui/assistant-ui/commit/de6d6b7667ca5c778409fc9a81b8d2b6ca07ca48) - fix: stop sending queued engagement events after telemetry is disabled ([@Kinfe123](https://github.com/Kinfe123))

- [#7236](https://github.com/assistant-ui/assistant-ui/pull/7236) [`063b9ec`](https://github.com/assistant-ui/assistant-ui/commit/063b9ec8c92098c51b6924d49b1a6c3cc80eec45) - feat: send the `Aui-Sdk` header on every request, naming the client version and the integrations registered through `registerSdk` ([@okisdev](https://github.com/okisdev))

- [#7288](https://github.com/assistant-ui/assistant-ui/pull/7288) [`f03be0c`](https://github.com/assistant-ui/assistant-ui/commit/f03be0ced78dc2b60b7c698919592005a0ce7532) - fix: keep an append's remote ID in `CloudMessagePersistence` when a history load returns the same message ID ([@rupic-app](https://github.com/apps/rupic-app))
- Updated dependencies [[`628df88`](https://github.com/assistant-ui/assistant-ui/commit/628df887b9cfc9e0381cf53139a32dd0e75bbc67), [`ed77e95`](https://github.com/assistant-ui/assistant-ui/commit/ed77e956811a161243e6c9faf13320846db30a8a), [`f6f52cd`](https://github.com/assistant-ui/assistant-ui/commit/f6f52cde1814bac7bca41c5da163bb50021921ff), [`790217b`](https://github.com/assistant-ui/assistant-ui/commit/790217b85d9130116ac1a06c46a7902a2552ed07), [`dacfcec`](https://github.com/assistant-ui/assistant-ui/commit/dacfcecf633340250e38f6055eeea3c9e01a978d), [`c0d6150`](https://github.com/assistant-ui/assistant-ui/commit/c0d615046cbbbdfee1a183428f51e9c547564a8c), [`275eeb9`](https://github.com/assistant-ui/assistant-ui/commit/275eeb91d0be1d43e98b7b48a53a9609e87419c4), [`e57c33f`](https://github.com/assistant-ui/assistant-ui/commit/e57c33f956b28d1c504ea6a1eadbc9e3092e4931), [`e533f6b`](https://github.com/assistant-ui/assistant-ui/commit/e533f6b2790d4f8ffcc75c256d3753c95f801a9e), [`28691a5`](https://github.com/assistant-ui/assistant-ui/commit/28691a5ef6f7f0a333fa910220f29b0b2a0fae8c)]:
  - assistant-stream@0.3.43

## 0.2.0

### Minor Changes

- [#7115](https://github.com/assistant-ui/assistant-ui/pull/7115) [`4767a92`](https://github.com/assistant-ui/assistant-ui/commit/4767a923d818cc2a4a7b0e50ce12d2abbe83bccb) - feat: align the cloud SDK with Assistant Cloud 0.2 ([@okisdev](https://github.com/okisdev))
  
  <!-- caret-break: intended -->
  
  - run reports now carry `provider`, `outcome_type` (`aborted`, `disconnected`, `length`, `content_filter`), `error_code` and `error`, `message_id`, `first_token_ms`, `duration_ms`, a `finish_reason` per step from `useCloudChat` and `trace_id`, plus `environment`, `release` and `tags` from the `telemetry` config; one `createRunReport` builder in `assistant-cloud` assembles the body for the assistant-ui runtime and for `@assistant-ui/cloud-ai-sdk`, and `provider_type` and `metadata` stay on the wire for older self hosted clouds
  - `assistant-cloud/telemetry` (server side): `createAssistantCloudTraceExporter`, `createAssistantCloudSpanProcessor`, `assistantCloudTraceMetadata` and `withAssistantCloudTraceMetadata` send AI SDK GenAI spans to `POST /v1/traces` and hand the trace id to the browser, so a client report and its server spans merge into one run; the OpenTelemetry packages are optional peers of the subpath only
  - engagement events: sends, edits, stops, regenerates, copies, branch switches, suggestions, attachments, thread switches, speech, voice and shown errors are batched to `POST /v1/events` without any message content; `telemetry.events: false` opts out
  - `cloud.scores.create` for custom scores, and message feedback through `useCloudChat().feedback` next to the assistant-ui `FeedbackAdapter`
  - `cloud.files.generatePresignedDownloadUrl` and the object `key` on upload responses
  - `CloudAPIError.code` and `details`, including `plan_limit_reached` on a 402
  - `@assistant-ui/core` requires `assistant-cloud@^0.2.0`, and its store emits the composer, message and thread events the engagement reporter reads

### Patch Changes

- [#6815](https://github.com/assistant-ui/assistant-ui/pull/6815) [`c9e03ef`](https://github.com/assistant-ui/assistant-ui/commit/c9e03ef26ac03f8300b29d5a3a562284b72794f2) - feat: submit feedback for cloud-persisted thread messages ([@okisdev](https://github.com/okisdev))

- [#6963](https://github.com/assistant-ui/assistant-ui/pull/6963) [`71cc3ff`](https://github.com/assistant-ui/assistant-ui/commit/71cc3ffa294d9fe6026a23c478e8983fe5048dd0) - fix: page the cloud thread message list so threads longer than 200 messages reload in full ([@okisdev](https://github.com/okisdev))

- [#6843](https://github.com/assistant-ui/assistant-ui/pull/6843) [`24a288e`](https://github.com/assistant-ui/assistant-ui/commit/24a288eeafb263dc6a91bec263aecf551852de0e) - feat(cloud): claim anonymous threads into a signed-in workspace by exposing the browser's anonymous refresh token and moving its threads into an authenticated Assistant Cloud workspace after sign-in. ([@okisdev](https://github.com/okisdev))

- [#6993](https://github.com/assistant-ui/assistant-ui/pull/6993) [`91689ab`](https://github.com/assistant-ui/assistant-ui/commit/91689ab92fa8ccaecff463c6fdc3e6a666bf93e5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#6973](https://github.com/assistant-ui/assistant-ui/pull/6973) [`27a3442`](https://github.com/assistant-ui/assistant-ui/commit/27a34422a5f580acc01a2a52e297c617b4633b24) - fix: support message IDs that match object prototype properties ([@Kinfe123](https://github.com/Kinfe123))

- [#6964](https://github.com/assistant-ui/assistant-ui/pull/6964) [`a05828f`](https://github.com/assistant-ui/assistant-ui/commit/a05828f67001b3d7feceb2b94dab00b45d84ed0d) - fix: resolve run telemetry model IDs from per-step response metadata ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`3bcd6db`](https://github.com/assistant-ui/assistant-ui/commit/3bcd6dbacd4ac0d13c30cf82b974e98aaa514ad9), [`a16b990`](https://github.com/assistant-ui/assistant-ui/commit/a16b9908d0a4ee74573ee94228b4d87aa4f977f8), [`253c80d`](https://github.com/assistant-ui/assistant-ui/commit/253c80de81d07ee556978d99e342f8bc1b57cb0a), [`e6158c8`](https://github.com/assistant-ui/assistant-ui/commit/e6158c8af3306f9af4af2fea8987ded698d6393e), [`623d5ff`](https://github.com/assistant-ui/assistant-ui/commit/623d5ff90ef93a892152f8f1219b0560ea124d97), [`07eeb54`](https://github.com/assistant-ui/assistant-ui/commit/07eeb54de16fed4b7a1afc7de0b2aa264c51a299), [`12c5447`](https://github.com/assistant-ui/assistant-ui/commit/12c54477a18b0ebd2b9cf397da1a1427704ea0c9), [`9b9d5e9`](https://github.com/assistant-ui/assistant-ui/commit/9b9d5e936395ce878464c9c50a75e8344aaeb067), [`afac9e0`](https://github.com/assistant-ui/assistant-ui/commit/afac9e02911f05684309087b4e2d9e0ee9b2bc1f), [`4cdcabb`](https://github.com/assistant-ui/assistant-ui/commit/4cdcabb1a914b48af214da59896fe3c716465321), [`23d2865`](https://github.com/assistant-ui/assistant-ui/commit/23d286573f68875ade98b2fd01ed3e36c0d629f4), [`b505555`](https://github.com/assistant-ui/assistant-ui/commit/b505555a7a8c98e09bdcb718dd74aaa48eb57bee), [`01fdd4b`](https://github.com/assistant-ui/assistant-ui/commit/01fdd4b204f4c3d2c151f7a0ac356706de5b923b), [`59a8251`](https://github.com/assistant-ui/assistant-ui/commit/59a825190f80f6036984650bc36c5aa260e7e332)]:
  - assistant-stream@0.3.42

## 0.1.43

### Patch Changes

- [#6472](https://github.com/assistant-ui/assistant-ui/pull/6472) [`99fd86e`](https://github.com/assistant-ui/assistant-ui/commit/99fd86ec6d8a94e7723ed738a086620bd9c5a38b) - fix: coordinate anonymous authentication across Cloud client instances ([@Kinfe123](https://github.com/Kinfe123))

- [#6487](https://github.com/assistant-ui/assistant-ui/pull/6487) [`7f7bd54`](https://github.com/assistant-ui/assistant-ui/commit/7f7bd54a2b707d2d1e9bc663f7cd8862dcfca50e) - fix: coordinate anonymous authentication across browser tabs ([@rupic-app](https://github.com/apps/rupic-app))

- [#6626](https://github.com/assistant-ui/assistant-ui/pull/6626) [`5972a5e`](https://github.com/assistant-ui/assistant-ui/commit/5972a5ea8e9c4bf188196f2aacd019b78639575e) - fix: deduplicate concurrent message appends while parent persistence is pending ([@Kinfe123](https://github.com/Kinfe123))

- [#6528](https://github.com/assistant-ui/assistant-ui/pull/6528) [`152a35d`](https://github.com/assistant-ui/assistant-ui/commit/152a35daae0e80b5307865e59af683c4ae720794) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6502](https://github.com/assistant-ui/assistant-ui/pull/6502) [`d9eae73`](https://github.com/assistant-ui/assistant-ui/commit/d9eae7321e61b93486d57aa8e172d043bfb1d8c6) - fix: abort Cloud authentication token requests after their deadline ([@Kinfe123](https://github.com/Kinfe123))

- [#6701](https://github.com/assistant-ui/assistant-ui/pull/6701) [`d56a66a`](https://github.com/assistant-ui/assistant-ui/commit/d56a66a6d325d6e64abbc405dae204b4ee1dfc1e) - fix: report cached and reasoning tokens from the AI SDK v7 token details ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`46fad14`](https://github.com/assistant-ui/assistant-ui/commit/46fad145974a890cd18f7fc2df54e9d0bf36b0fb), [`f0d0aa2`](https://github.com/assistant-ui/assistant-ui/commit/f0d0aa2f87b9d881f7003bf6132bbb519509b36b), [`5bdd416`](https://github.com/assistant-ui/assistant-ui/commit/5bdd416af4379a2cc86c12292e06a6e3ce5fcdb9), [`e53299b`](https://github.com/assistant-ui/assistant-ui/commit/e53299be07fd69bd5d64a2f50bd3561d85dc47cc)]:
  - assistant-stream@0.3.41

## 0.1.42

### Patch Changes

- [#6255](https://github.com/assistant-ui/assistant-ui/pull/6255) [`0f0ebb6`](https://github.com/assistant-ui/assistant-ui/commit/0f0ebb6eb56a15d4976336839d2d74780e3bad4c) - fix: surface the response text when a JSON error body has no message ([@Kinfe123](https://github.com/Kinfe123))

- [#6262](https://github.com/assistant-ui/assistant-ui/pull/6262) [`5a3e9f7`](https://github.com/assistant-ui/assistant-ui/commit/5a3e9f7c26c85af640a806fa8174508cbf3fb031) - refactor: move the run report tool call shape and its serialization into assistant-cloud ([@okisdev](https://github.com/okisdev))

- [#6254](https://github.com/assistant-ui/assistant-ui/pull/6254) [`d24bcb2`](https://github.com/assistant-ui/assistant-ui/commit/d24bcb27a92701f614b10fd113941591d609ab1f) - fix: keep telemetry enabled when config carries an undefined enabled ([@Kinfe123](https://github.com/Kinfe123))

- [#6340](https://github.com/assistant-ui/assistant-ui/pull/6340) [`7adf047`](https://github.com/assistant-ui/assistant-ui/commit/7adf047d12e56d1e8faab67364b99fa0f3f38e39) - refactor: provide thread title generation from assistant-cloud; cloud-ai-sdk keeps only the format-specific half. ([@okisdev](https://github.com/okisdev))

- [#6264](https://github.com/assistant-ui/assistant-ui/pull/6264) [`1743d19`](https://github.com/assistant-ui/assistant-ui/commit/1743d1996e87421bba7f559f47673d695d3ecf30) - fix: clamp pre-serialized run telemetry arguments ([@rupic-app](https://github.com/apps/rupic-app))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))
- Updated dependencies [[`8626c1f`](https://github.com/assistant-ui/assistant-ui/commit/8626c1ffe1c6d56ec75073e795aa9fbf7493c3ed), [`531f61a`](https://github.com/assistant-ui/assistant-ui/commit/531f61a4d2f5fcee16821a6401d9d11394bf8339), [`dfaa94f`](https://github.com/assistant-ui/assistant-ui/commit/dfaa94fca3ecdd8b0b0ab202f08dafd03c1e2ed5), [`a4bc54a`](https://github.com/assistant-ui/assistant-ui/commit/a4bc54afa976423b6310a2d5be350df0f3b41e42), [`fd471e9`](https://github.com/assistant-ui/assistant-ui/commit/fd471e94babf7b6580e06bbea2b7a8cdd4882869), [`ac7ec15`](https://github.com/assistant-ui/assistant-ui/commit/ac7ec15e118a9279dd60521b839ecc38983675c5), [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d), [`f96e22f`](https://github.com/assistant-ui/assistant-ui/commit/f96e22ffa8c85cbfc4a878db4f371c510070066d), [`bfc8bef`](https://github.com/assistant-ui/assistant-ui/commit/bfc8bef9f1ee6cb4cb25f83488a0e4ce1a393ff3), [`2cd5cbc`](https://github.com/assistant-ui/assistant-ui/commit/2cd5cbcf78c586b7557421b00e9c996c62bd7f43), [`105af3e`](https://github.com/assistant-ui/assistant-ui/commit/105af3eaea2093df271d9c44642e1c04d5f5cf7c), [`4c3194a`](https://github.com/assistant-ui/assistant-ui/commit/4c3194aca4470753a2a37e244cb5e3fb27cbc76b)]:
  - assistant-stream@0.3.40

## 0.1.41

### Patch Changes

- [#5953](https://github.com/assistant-ui/assistant-ui/pull/5953) [`bd01e8b`](https://github.com/assistant-ui/assistant-ui/commit/bd01e8bd38493565727644326997e1dd0c817d90) - fix: scope anonymous refresh tokens by Cloud backend ([@Kinfe123](https://github.com/Kinfe123))

- [#5984](https://github.com/assistant-ui/assistant-ui/pull/5984) [`4a2a76f`](https://github.com/assistant-ui/assistant-ui/commit/4a2a76f8ef3a9bb4d61e84e834bf22868c54b200) - fix: validate file API responses before returning them to consumers ([@Kinfe123](https://github.com/Kinfe123))

- [#5941](https://github.com/assistant-ui/assistant-ui/pull/5941) [`04e967c`](https://github.com/assistant-ui/assistant-ui/commit/04e967cb32eaea5c265533d3616845639dfcf3a2) - fix: preserve anonymous identities when token refresh fails transiently ([@Kinfe123](https://github.com/Kinfe123))

- [#5997](https://github.com/assistant-ui/assistant-ui/pull/5997) [`d79b87d`](https://github.com/assistant-ui/assistant-ui/commit/d79b87df08d4a7684831e1fa4a2ba8acea3938ff) - fix: validate auth token responses ([@rupic-app](https://github.com/apps/rupic-app))

- [#5954](https://github.com/assistant-ui/assistant-ui/pull/5954) [`645c56b`](https://github.com/assistant-ui/assistant-ui/commit/645c56bedafc493c022b782724e44872f9b6e4a9) - fix: validate Cloud run stream response bodies and content types ([@Kinfe123](https://github.com/Kinfe123))

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#5738](https://github.com/assistant-ui/assistant-ui/pull/5738) [`72a6272`](https://github.com/assistant-ui/assistant-ui/commit/72a6272434a1e5964047c7158c49db37295e5f4e) - fix: validate thread, message, and run IDs returned by Cloud mutations ([@Kinfe123](https://github.com/Kinfe123))
- Updated dependencies [[`0e91e27`](https://github.com/assistant-ui/assistant-ui/commit/0e91e277ebe218e891d1c318a18eec230ee4f981), [`c5bc8ed`](https://github.com/assistant-ui/assistant-ui/commit/c5bc8ed0c78e8fb66a6c21c596765caeccef3aec), [`f0d1d48`](https://github.com/assistant-ui/assistant-ui/commit/f0d1d48842b61c8f781771375e3893d189321c2d), [`ab7f49f`](https://github.com/assistant-ui/assistant-ui/commit/ab7f49fcb91b8a9d96408426da3259c99f619649), [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e), [`a2ab997`](https://github.com/assistant-ui/assistant-ui/commit/a2ab997dc645923fa8ebbca5e8e050d467a69cf4), [`e8997d9`](https://github.com/assistant-ui/assistant-ui/commit/e8997d922d15d0de0d20558ce0735fa3e844f27f), [`44e574f`](https://github.com/assistant-ui/assistant-ui/commit/44e574f8c17dd5603933ec74821eecd08e94e371), [`14c3b5a`](https://github.com/assistant-ui/assistant-ui/commit/14c3b5a25afe2b2f37760dfe8003818b2e4f72d3)]:
  - assistant-stream@0.3.38

## 0.1.40

### Patch Changes

- [#5715](https://github.com/assistant-ui/assistant-ui/pull/5715) [`8bba3aa`](https://github.com/assistant-ui/assistant-ui/commit/8bba3aaadcae042b4750436e6aa62bbba4815dde) - fix: include archived Cloud threads when requested and preserve archive filters ([@Kinfe123](https://github.com/Kinfe123))

## 0.1.39

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8)]:
  - assistant-stream@0.3.36

## 0.1.38

### Patch Changes

- [#5555](https://github.com/assistant-ui/assistant-ui/pull/5555) [`6c062f1`](https://github.com/assistant-ui/assistant-ui/commit/6c062f1b2a7c362fa7eb1b4fecc59c748588cb1a) - fix: validate successful anonymous authentication responses before use ([@Kinfe123](https://github.com/Kinfe123))

  Malformed successful responses now throw a `CloudResponseError` instead of persisting invalid refresh-token data or failing during JWT parsing.

- Updated dependencies [[`78943a3`](https://github.com/assistant-ui/assistant-ui/commit/78943a37b1006bfbee42596f838850cd96ab4566)]:
  - assistant-stream@0.3.33

## 0.1.37

### Patch Changes

- [#5208](https://github.com/assistant-ui/assistant-ui/pull/5208) [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a) - Adopt `erasableSyntaxOnly`; public enums are now `as const` objects. ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`f9c1b0f`](https://github.com/assistant-ui/assistant-ui/commit/f9c1b0fec5ac4cae09c1c9da77f901c0799140ad), [`235c17e`](https://github.com/assistant-ui/assistant-ui/commit/235c17e22acae8a643c583905f3bf90955651794), [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a), [`06f5266`](https://github.com/assistant-ui/assistant-ui/commit/06f5266bf8d7d347020c113c089b199b182a0099), [`d319637`](https://github.com/assistant-ui/assistant-ui/commit/d319637df1297b7aa589a77ff268467270a85386)]:
  - assistant-stream@0.3.28

## 0.1.36

### Patch Changes

- [#5126](https://github.com/assistant-ui/assistant-ui/pull/5126) [`0d0834d`](https://github.com/assistant-ui/assistant-ui/commit/0d0834d77967eb3f68198c48597a3bb9c6f474cb) - fix: refresh Cloud history persistence when the Cloud client changes ([@Kinfe123](https://github.com/Kinfe123))

- [#5157](https://github.com/assistant-ui/assistant-ui/pull/5157) [`3f90440`](https://github.com/assistant-ui/assistant-ui/commit/3f90440a45d8b7bc11745a1d3cf242d4f40934ed) - fix: deduplicate concurrent Cloud authentication requests ([@Kinfe123](https://github.com/Kinfe123))

- [#4846](https://github.com/assistant-ui/assistant-ui/pull/4846) [`ccebbf9`](https://github.com/assistant-ui/assistant-ui/commit/ccebbf9317c04e1f93dd6141544e8811b42a0154) - fix: normalize Cloud base URLs across authentication modes ([@Kinfe123](https://github.com/Kinfe123))

- [#4773](https://github.com/assistant-ui/assistant-ui/pull/4773) [`85d7c25`](https://github.com/assistant-ui/assistant-ui/commit/85d7c251a9846422f693dcd9ac7c727ed22e6d09) - feat: add cloud.projects.threads.list() and cloud.projects.threads.messages.list() for project-wide thread and message export ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5017](https://github.com/assistant-ui/assistant-ui/pull/5017) [`23a9925`](https://github.com/assistant-ui/assistant-ui/commit/23a9925415b92e9138e6f5e07755b89a0f17468f) - fix: thread and message responses are now decoded to match their published types ([@Kinfe123](https://github.com/Kinfe123))

  - timestamps are real `Date` objects (previously raw strings at runtime)
  - `threads.get()` returns the thread (previously the raw `{ thread }` envelope)
  - malformed responses now throw instead of passing through

- [#5058](https://github.com/assistant-ui/assistant-ui/pull/5058) [`7fde141`](https://github.com/assistant-ui/assistant-ui/commit/7fde141c094d122034804f9b9e19b4f17fb516ba) - fix(assistant-cloud): warn when an update targets a message without a remote id ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`8630186`](https://github.com/assistant-ui/assistant-ui/commit/8630186c86f651bd5e3db9901de14b3feff073ec), [`446a118`](https://github.com/assistant-ui/assistant-ui/commit/446a1187d38f3ca8ce12b1f0ac739400cb32d63e), [`a081656`](https://github.com/assistant-ui/assistant-ui/commit/a0816568bcb0632a67f6e09dc0c90e76cc2b50cc), [`25a5be0`](https://github.com/assistant-ui/assistant-ui/commit/25a5be0c8b7101a382ee7fc31102bdf4fb7ad114), [`47562fd`](https://github.com/assistant-ui/assistant-ui/commit/47562fd231b35fe41c61b437ff66021f9cf0e554), [`5e4dd9f`](https://github.com/assistant-ui/assistant-ui/commit/5e4dd9fd00161fd79df60821d2b9af0cd7ebcefd), [`5da0d93`](https://github.com/assistant-ui/assistant-ui/commit/5da0d93808089b9fca35667ab442dff196de46b8), [`85d4976`](https://github.com/assistant-ui/assistant-ui/commit/85d49764ca3585fc553257dafa00a47830727e36), [`5135400`](https://github.com/assistant-ui/assistant-ui/commit/5135400d054297889312b9ae03fe803443ee2fae), [`9a343db`](https://github.com/assistant-ui/assistant-ui/commit/9a343db871ceab7e574bfcec9ab22af0ddaf1841), [`666aaab`](https://github.com/assistant-ui/assistant-ui/commit/666aaab6ac3a64ec0f58c3ae958186a9880d8764), [`ba948d8`](https://github.com/assistant-ui/assistant-ui/commit/ba948d8192b8c4bf12cbe60ece4d0f2d11506aa6), [`44aac58`](https://github.com/assistant-ui/assistant-ui/commit/44aac5834cff3a4f985b3b0aefe31c8b7951732f), [`9402648`](https://github.com/assistant-ui/assistant-ui/commit/94026488709d1fcc4ed446f39e2dcb78f9eb1daf), [`4651ea5`](https://github.com/assistant-ui/assistant-ui/commit/4651ea5b003bcd56d82e0bb3de16f918d6722906), [`2bc6798`](https://github.com/assistant-ui/assistant-ui/commit/2bc6798346378fd6c1f8b7e8423fda162d7f3a27)]:
  - assistant-stream@0.3.27

## 0.1.35

### Patch Changes

- [#4732](https://github.com/assistant-ui/assistant-ui/pull/4732) [`0ea628f`](https://github.com/assistant-ui/assistant-ui/commit/0ea628fedba37d2e95195e250c60129d43af213c) - feat: expose CloudAPIError with the HTTP status on failed requests ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4870](https://github.com/assistant-ui/assistant-ui/pull/4870) [`7cf5acc`](https://github.com/assistant-ui/assistant-ui/commit/7cf5acc8ae31bc01102d170b854aaaf7c260eff9) - fix: guard localStorage access in anonymous auth strategy ([@okisdev](https://github.com/okisdev))

- [#4811](https://github.com/assistant-ui/assistant-ui/pull/4811) [`7a85307`](https://github.com/assistant-ui/assistant-ui/commit/7a85307390287a341618ac58b8967395df38a56b) - fix: handle empty successful Cloud API responses ([@Kinfe123](https://github.com/Kinfe123))

- [#4807](https://github.com/assistant-ui/assistant-ui/pull/4807) [`e4da8c5`](https://github.com/assistant-ui/assistant-ui/commit/e4da8c57e259e7276570ff05ea605e59321b1a3f) - fix: await auth headers when initializing Assistant Cloud auth ([@Kinfe123](https://github.com/Kinfe123))

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`43b8ce8`](https://github.com/assistant-ui/assistant-ui/commit/43b8ce862520e1f53d837407c5fcd7106c9ffd7c), [`1e926b6`](https://github.com/assistant-ui/assistant-ui/commit/1e926b68a8f61d5d099a53c89ad25b168872b853), [`d6c7571`](https://github.com/assistant-ui/assistant-ui/commit/d6c757149df4cc66aa3261a3bd3beb041cac6c49), [`4d7a447`](https://github.com/assistant-ui/assistant-ui/commit/4d7a4479b2dd673e3f5a356c4dd763f3aa72053d), [`ca751f4`](https://github.com/assistant-ui/assistant-ui/commit/ca751f41905a82e9b1622d100af62b8b31314a5c), [`38bf104`](https://github.com/assistant-ui/assistant-ui/commit/38bf1045406da7eff1b9c5847e4e7db96d327c2c), [`19b2a00`](https://github.com/assistant-ui/assistant-ui/commit/19b2a00add7f1900bc3fed579759400fc241747c), [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98), [`c2d2271`](https://github.com/assistant-ui/assistant-ui/commit/c2d2271b9709c235da18036a0edd5283ce279916), [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d), [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a), [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac)]:
  - assistant-stream@0.3.26

## 0.1.34

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff)]:
  - assistant-stream@0.3.24

## 0.1.33

### Patch Changes

- [#4390](https://github.com/assistant-ui/assistant-ui/pull/4390) [`bb38d08`](https://github.com/assistant-ui/assistant-ui/commit/bb38d085b04b59f68c8cf16b23c2211454384668) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`434bba5`](https://github.com/assistant-ui/assistant-ui/commit/434bba5f7c59ab7cf6f1c78a8898fd4d3addb12d)]:
  - assistant-stream@0.3.23

## 0.1.32

### Patch Changes

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc)]:
  - assistant-stream@0.3.21

## 0.1.31

### Patch Changes

- [#4198](https://github.com/assistant-ui/assistant-ui/pull/4198) [`78ff336`](https://github.com/assistant-ui/assistant-ui/commit/78ff336028ce125608a4b716a93a2519ad6d9eab) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`cba2b42`](https://github.com/assistant-ui/assistant-ui/commit/cba2b42c26083e730ae07194186ab4473f9f4cf3), [`58f80e0`](https://github.com/assistant-ui/assistant-ui/commit/58f80e09b51a9d025403f8692c3f41adc6d403e0), [`5fe118d`](https://github.com/assistant-ui/assistant-ui/commit/5fe118d6e61fd661859ee0d6b5ef10a370992a84), [`dcd5897`](https://github.com/assistant-ui/assistant-ui/commit/dcd5897f6dd6ca6bfe6978c3c03371e070965eab), [`ae54c55`](https://github.com/assistant-ui/assistant-ui/commit/ae54c55c8c8b0f9e9ef455ced1498f37d998c6cb)]:
  - assistant-stream@0.3.20

## 0.1.30

### Patch Changes

- [#4128](https://github.com/assistant-ui/assistant-ui/pull/4128) [`331f2f7`](https://github.com/assistant-ui/assistant-ui/commit/331f2f7f432285fd0cdc14e0862b550e5d15769e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92), [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3), [`2dec3ae`](https://github.com/assistant-ui/assistant-ui/commit/2dec3aeba0431178f4ca26e470b304f5a89390ba), [`fcb6baf`](https://github.com/assistant-ui/assistant-ui/commit/fcb6baf161a9ee7dda65191e0b42de12b368724d), [`c4d3eea`](https://github.com/assistant-ui/assistant-ui/commit/c4d3eeac6907a2fc15718f3c710d73d24eaeb652)]:
  - assistant-stream@0.3.18

## 0.1.29

### Patch Changes

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`13a12c4`](https://github.com/assistant-ui/assistant-ui/commit/13a12c46c94f7e5e62af02692cf3479fff48bd02), [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154)]:
  - assistant-stream@0.3.16

## 0.1.28

### Patch Changes

- [#4041](https://github.com/assistant-ui/assistant-ui/pull/4041) [`845c7c1`](https://github.com/assistant-ui/assistant-ui/commit/845c7c12fecbb448da7f1135c33163b653a50710) - feat(cloud): allow custom `baseUrl` with API key auth. Previously the apiKey config branch hard-coded `https://backend.assistant-api.com`; you can now pass `baseUrl` to point an apiKey-authenticated `AssistantCloud` at a self-hosted or staging backend. ([@okisdev](https://github.com/okisdev))

- Updated dependencies [[`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33)]:
  - assistant-stream@0.3.15

## 0.1.27

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- Updated dependencies [[`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6)]:
  - assistant-stream@0.3.12

## 0.1.26

### Patch Changes

- c988db8: chore: update dependencies
- Updated dependencies [c988db8]
  - assistant-stream@0.3.11

## 0.1.25

### Patch Changes

- 376bb00: chore: update dependencies

## 0.1.24

### Patch Changes

- bdce66f: chore: update dependencies
- 209ae81: chore: remove aui-source export condition from package.json exports
- Updated dependencies [dffb6b4]
- Updated dependencies [9103282]
- Updated dependencies [bdce66f]
- Updated dependencies [209ae81]
  - assistant-stream@0.3.9

## 0.1.23

### Patch Changes

- 52403c3: chore: update dependencies
- Updated dependencies [3227e71]
- Updated dependencies [52403c3]
  - assistant-stream@0.3.8

## 0.1.22

### Patch Changes

- 349f3c7: chore: update deps
- Updated dependencies [427ffaa]
- Updated dependencies [349f3c7]
- Updated dependencies [02614aa]
  - assistant-stream@0.3.6

## 0.1.21

### Patch Changes

- a845911: chore: update dependencies

## 0.1.20

### Patch Changes

- 17cf9a8: feat(telemetry): add reasoning/cached token usage across cloud reporting paths

## 0.1.19

### Patch Changes

- 36ef3a2: chore: update dependencies
- Updated dependencies [36ef3a2]
  - assistant-stream@0.3.4

## 0.1.18

### Patch Changes

- d08a488: Preserve CloudAPIError instances from AssistantCloudAPI error responses.
- 5e304ea: feat: client-side run telemetry reporting with `beforeReport` hook
- af5b085: feat(assistant-cloud): support MCP tool observability
- a247fc9: feat(assistant-cloud): allow save complete multi-step message
- 93910bd: Rename .tsx files to .ts where no JSX syntax is used
- 58a8472: feat: Add standalone AI SDK hooks for cloud persistence without assistant-ui

  New `@assistant-ui/cloud-ai-sdk` package with `useCloudChat` and `useThreads` hooks. Wraps AI SDK's `useChat` with automatic message persistence, thread management, and auto-title generation.

- Updated dependencies [61b54e9]
- Updated dependencies [93910bd]
  - assistant-stream@0.3.3

## 0.1.17

### Patch Changes

- a088518: chore: update dependencies
- Updated dependencies [a088518]
  - assistant-stream@0.3.2

## 0.1.16

### Patch Changes

- d45b893: chore: update dependencies
- Updated dependencies [d45b893]
  - assistant-stream@0.3.1

## 0.1.15

### Patch Changes

- Updated dependencies [acbaf07]
  - assistant-stream@0.3.0

## 0.1.14

### Patch Changes

- 605d825: chore: update dependencies
- Updated dependencies [605d825]
  - assistant-stream@0.2.48

## 0.1.13

### Patch Changes

- 3719567: chore: update deps
- Updated dependencies [3719567]
  - assistant-stream@0.2.47

## 0.1.12

### Patch Changes

- 57bd207: chore: update dependencies
- cce009d: chore: use tsc for building packages
- Updated dependencies [57bd207]
- Updated dependencies [cce009d]
  - assistant-stream@0.2.46

## 0.1.11

### Patch Changes

- e8ea57b: chore: update deps
- Updated dependencies [e8ea57b]
  - assistant-stream@0.2.45

## 0.1.10

### Patch Changes

- 01c31fe: chore: update dependencies
- Updated dependencies [01c31fe]
  - assistant-stream@0.2.43

## 0.1.9

### Patch Changes

- ec662cd: chore: update dependencies
- Updated dependencies [ec662cd]
  - assistant-stream@0.2.42

## 0.1.8

### Patch Changes

- 2c33091: chore: update deps
- Updated dependencies [2c33091]
  - assistant-stream@0.2.41

## 0.1.7

### Patch Changes

- 4e3877e: feat: Add thread fetching capability to remote thread list adapter
  - Add `fetch` method to `RemoteThreadListAdapter` interface
  - Implement `fetch` in cloud adapter to retrieve individual threads
  - Enhance `switchToThread` to automatically fetch and load threads not present in the current list
  - Add `get` method to `AssistantCloudThreads` for individual thread retrieval

## 0.1.6

### Patch Changes

- 2fc7e99: chore: update deps
- Updated dependencies [2fc7e99]
  - assistant-stream@0.2.39

## 0.1.5

### Patch Changes

- 953db24: chore: update deps
- Updated dependencies [953db24]
  - assistant-stream@0.2.37

## 0.1.4

### Patch Changes

- chore: update deps
- Updated dependencies
  - assistant-stream@0.2.36

## 0.1.3

### Patch Changes

- e6a46e4: chore: update deps
- Updated dependencies [e6a46e4]
  - assistant-stream@0.2.34

## 0.1.2

### Patch Changes

- 8812f86: chore: update deps
- Updated dependencies [8812f86]
  - assistant-stream@0.2.30

## 0.1.1

### Patch Changes

- 12e0a77: chore: update deps
- Updated dependencies [12e0a77]
  - assistant-stream@0.2.23

## 0.1.0

### Minor Changes

- 179f8b7: Add format parameter support to assistant-cloud client library
  - Add optional `format` query parameter to `AssistantCloudThreadMessages.list()` method
  - Update cloud history adapter to pass format parameter when loading messages
  - Enables backend-level message format conversion when supported by the cloud backend

## 0.0.4

### Patch Changes

- 0f063e0: chore: update dependencies
- Updated dependencies [0f063e0]
  - assistant-stream@0.2.22

## 0.0.3

### Patch Changes

- 65b3ff1: chore: update deps
- Updated dependencies [65b3ff1]
  - assistant-stream@0.2.18

## 0.0.2

### Patch Changes

- 644abb8: chore: update deps
- Updated dependencies [644abb8]
  - assistant-stream@0.2.17
