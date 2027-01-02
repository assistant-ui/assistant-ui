# assistant-stream

## 0.3.68

### Patch Changes

- [#12106](https://github.com/assistant-ui/assistant-ui/pull/12106) [`bc5f735`](https://github.com/assistant-ui/assistant-ui/commit/bc5f73527f825ce9e877f9c4246597108e469ad9) - feat: `assistant-stream/resumable/redis` accepts `redis` 6 beside 5, so npm installs the two together ([@Yonom](https://github.com/Yonom))

## 0.3.67

### Patch Changes

- [#12042](https://github.com/assistant-ui/assistant-ui/pull/12042) [`32b1bad`](https://github.com/assistant-ui/assistant-ui/commit/32b1badbf644fda0f267c254a7702a1fa63853c2) - fix(assistant-stream): a warning or info error no longer blocks the final message status, so a frontend tool call after one can continue the run ([@jimmyallinai](https://github.com/jimmyallinai))

## 0.3.66

### Patch Changes

- [#11962](https://github.com/assistant-ui/assistant-ui/pull/11962) [`d121e49`](https://github.com/assistant-ui/assistant-ui/commit/d121e49ad2bbd976701b459e5dd3a8139e6bc7be) - fix: a backend tool result that arrives after its tool call ended no longer fails the stream ([@greglum](https://github.com/greglum))

- [#11695](https://github.com/assistant-ui/assistant-ui/pull/11695) [`09a14d6`](https://github.com/assistant-ui/assistant-ui/commit/09a14d63714ec0e1a993c066c28a18bafa62783c) - clarify how `SSEEventDecoder` distinguishes an empty event name from a missing field and how to dispatch both as `message` ([@chrikrah](https://github.com/chrikrah))

- [#11818](https://github.com/assistant-ui/assistant-ui/pull/11818) [`ad65368`](https://github.com/assistant-ui/assistant-ui/commit/ad6536816f73950c3094eb2092d8f4bb0cb4c25e) - keep Unicode characters intact at the preview limit in decoder warnings and errors. ([@okisdev](https://github.com/okisdev))

- [#11892](https://github.com/assistant-ui/assistant-ui/pull/11892) [`69618b5`](https://github.com/assistant-ui/assistant-ui/commit/69618b5d1bec655df351fded8a7e063a212d596c) - keep a retried tool call and its result after a step reset when the stream omits the message ID. ([@okisdev](https://github.com/okisdev))

## 0.3.65

### Patch Changes

- [#11622](https://github.com/assistant-ui/assistant-ui/pull/11622) [`cf47ac2`](https://github.com/assistant-ui/assistant-ui/commit/cf47ac2b34a249328a3d6155489d742babb1ef04) - simplify stream controller creation and remove unused internal path and part helpers. ([@okisdev](https://github.com/okisdev))

- [#11555](https://github.com/assistant-ui/assistant-ui/pull/11555) [`cff4991`](https://github.com/assistant-ui/assistant-ui/commit/cff499122e187a2b90d567fb423e284d1de544f5) - fix: reject streamed state updates that would nest objects and arrays more than 512 levels deep, counting both the path and the value. ([@okisdev](https://github.com/okisdev))

- [#11607](https://github.com/assistant-ui/assistant-ui/pull/11607) [`4d52d9e`](https://github.com/assistant-ui/assistant-ui/commit/4d52d9e7011d46a13ec3e3f44776b35bb5f401ed) - refactor(assistant-stream): share completion, cancellation and error handling across tool argument streams. ([@okisdev](https://github.com/okisdev))

## 0.3.64

### Patch Changes

- [#11545](https://github.com/assistant-ui/assistant-ui/pull/11545) [`86d94a1`](https://github.com/assistant-ui/assistant-ui/commit/86d94a1281386959939421642243f1e18247cec3) - reject streamed tool arguments nested beyond 512 objects and arrays before parsing or executing them. a failed tool call reports its error without interrupting other client tools. ([@okisdev](https://github.com/okisdev))

## 0.3.63

### Patch Changes

- [#11487](https://github.com/assistant-ui/assistant-ui/pull/11487) [`e31f9e5`](https://github.com/assistant-ui/assistant-ui/commit/e31f9e548d997c16db2b77e219c9670a9cbf2268) - fix(assistant-stream): message-level chunks keep their write order ([@Yonom](https://github.com/Yonom))
  
  Message-level chunks such as `update-state`, `data` and `annotations` now wait for the part chunks written before them, so a decoded stream comes out in the same order however its bytes are split and whichever runtime runs it.

## 0.3.62

### Patch Changes

- [#11424](https://github.com/assistant-ui/assistant-ui/pull/11424) [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550) - The assistant message accumulator computes message timing once when the message ends and once more when the stream closes if chunks arrived in between, rather than for every chunk after the end, so a stream that sends its finish or error before its content no longer rescans all parts on each chunk. ([@Yonom](https://github.com/Yonom))

- [#11436](https://github.com/assistant-ui/assistant-ui/pull/11436) [`741bec0`](https://github.com/assistant-ui/assistant-ui/commit/741bec0f3e66c1a1e9475e3f27a0976f27e4fa8f) - AI SDK adapter input handling: ([@Yonom](https://github.com/Yonom))
  
  - A tool call whose input is a string or an array carries it as JSON in `argsText` and under `args.value` instead of `{}`, so an approval shows the input the call runs with. A streaming call with no input yet starts with an empty `argsText`.
  - `AISDKToolkit` and `generativeTools` validate a server-executed tool's arguments against its Standard Schema `parameters`, including callable ones (ArkType); rejected input is reported as invalid instead of running. JSON Schema `parameters` are not validated.
  - A tool result carrying an `__aui_modelContent` key is only treated as model content when it is a list of text and file parts beside the result's own `value`; backend results always go through `toModelOutput`, and browser results are stored wrapped.
  - Message metadata with non-list `unstable_annotations`, `unstable_data` or `steps` no longer crashes conversion; the field is left out.

- [#11421](https://github.com/assistant-ui/assistant-ui/pull/11421) [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e) - Tool arguments and WebMCP tool arguments are now validated when the Standard Schema is a function, as ArkType and Effect schemas are, and such a schema is converted to JSON Schema for the model and WebMCP. It was treated as plain JSON Schema, so values it rejects reached `execute` and the function itself was sent as the parameter schema. ([@Yonom](https://github.com/Yonom))

- [#11420](https://github.com/assistant-ui/assistant-ui/pull/11420) [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447) - Stream decoders strip a `__proto__` or `constructor.prototype` key out of a frame and deliver the rest, where they used to discard the frame. JSON embedded in a tool-call approval, a tool result or a state update can no longer make that frame vanish, which let a gated frontend tool run without the user being asked. ([@Yonom](https://github.com/Yonom))
  
  The decoders also fail the stream on a frame whose JSON nests more than 512 containers deep, instead of storing a value that later overflows the stack when the thread is serialized.

- [#11421](https://github.com/assistant-ui/assistant-ui/pull/11421) [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e) - Frontend tool calls that are waiting for their step to end are no longer run when the response fails or is aborted, so a call is not executed without approval when the provider errors before it can send the approval request. ([@Yonom](https://github.com/Yonom))

- [#11424](https://github.com/assistant-ui/assistant-ui/pull/11424) [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550) - Gorp state operations are refused unless their path is an array of strings or numbers, so an `update-state` chunk or object stream carrying an array-like path such as `{"length":1e9}` fails that operation instead of running the process out of memory. ([@Yonom](https://github.com/Yonom))

- [#11424](https://github.com/assistant-ui/assistant-ui/pull/11424) [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550) - Parsing a long number in streamed tool arguments now takes time linear in its length instead of quadratic, so a tool call carrying a very long number no longer freezes the page. While a number longer than 1,024 characters is still streaming, its partial value may lag behind the digits received so far; the value is exact as soon as the number ends. ([@Yonom](https://github.com/Yonom))

- [#11424](https://github.com/assistant-ui/assistant-ui/pull/11424) [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550) - Writing many parts in one tick no longer costs time and memory proportional to the square of their number. Each part-start took its own hold on every part that still had chunks queued, so a single update carrying a few thousand tool calls stalled the stream for seconds and could run out of memory; a part-start now holds only the parts that wrote since the previous one. Each part keeps the order of its own chunks, and every chunk keeps its place relative to part-starts and message-level boundaries. ([@Yonom](https://github.com/Yonom))

- [#11440](https://github.com/assistant-ui/assistant-ui/pull/11440) [`618c837`](https://github.com/assistant-ui/assistant-ui/commit/618c837eee251575f995a18fbdca7585ec60b708) - Tool call arguments held back by the snapshot budget are published when the arguments end, the part finishes or a reader's stream closes, so the last arguments reported are always complete. ([@Yonom](https://github.com/Yonom))

- [#11424](https://github.com/assistant-ui/assistant-ui/pull/11424) [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550) - Streaming a large tool call no longer copies all of its arguments on every delta. The incremental argument parser builds and copies the argument tree only when it publishes a snapshot, and a large tree publishes a new snapshot once the text has grown in proportion to the tree's size, so `args` of a large, incomplete call can trail `argsText` until the arguments complete. ([@Yonom](https://github.com/Yonom))

- [#11424](https://github.com/assistant-ui/assistant-ui/pull/11424) [`7721e7c`](https://github.com/assistant-ui/assistant-ui/commit/7721e7c27f5a65c923c87a8c312699fdbb21e550) - Tool call arguments are still parsed incrementally after an approval, result, args-finish or part-finish chunk lands between two argument deltas, instead of the following delta parsing the whole argument text from the start again. ([@Yonom](https://github.com/Yonom))

- [#11421](https://github.com/assistant-ui/assistant-ui/pull/11421) [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e) - A frontend tool call is no longer run while the step that streamed it is still open just because another step merged into the same stream finished first, so an approval or backend result arriving later in its own step still stops it. Held calls now run when the last open step finishes, or when the stream ends. ([@Yonom](https://github.com/Yonom))

- [#11420](https://github.com/assistant-ui/assistant-ui/pull/11420) [`a2ecb45`](https://github.com/assistant-ui/assistant-ui/commit/a2ecb45d24c71c09dc6253e1ca9a4795435ea447) - The message accumulator and `unstable_runPendingTools` only put a tool result's `messages` on the tool call part when it is a list of messages with content parts. Any other value is left off while the result is kept, and the accumulator warns once. Before, a result frame with a malformed `messages` threw in the thread store and unmounted the app. ([@Yonom](https://github.com/Yonom))

- [#11421](https://github.com/assistant-ui/assistant-ui/pull/11421) [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e) - A UI message stream tool call whose result comes with it, such as a `tool-input-error` or an output held back until the input is available, no longer runs its frontend `execute` while no step is open. ([@Yonom](https://github.com/Yonom))

- [#11421](https://github.com/assistant-ui/assistant-ui/pull/11421) [`5f1d6a2`](https://github.com/assistant-ui/assistant-ui/commit/5f1d6a28f8f50213b83fbb2dbb5f07614f94210e) - when a UI message stream ends while a tool call's input is still open (`tool-input-available` never arrived), the decoder no longer presents that input as a finished call. the call stays visible and is closed with an error result, so a frontend tool of the same name is not executed with arguments the server never completed, validated or put up for approval. ([@Yonom](https://github.com/Yonom))

## 0.3.61

### Patch Changes

- [#11363](https://github.com/assistant-ui/assistant-ui/pull/11363) [`9488a5b`](https://github.com/assistant-ui/assistant-ui/commit/9488a5b4127725fb89e969e2a5bbbc174e40f4b5) - Keep accumulated assistant messages out of V8's dictionary mode, which makes each streamed chunk cheaper to accumulate. ([@bnb](https://github.com/bnb))

- [#11351](https://github.com/assistant-ui/assistant-ui/pull/11351) [`86812fc`](https://github.com/assistant-ui/assistant-ui/commit/86812fc511cbde5b20e421eb973e4c8691bc478a) - Add an optional `readBatchSize` to the Redis resumable stream stores. When set to a positive safe integer, replay reads pass it as `XRANGE ... COUNT` on both the node-redis and ioredis adapters, bounding each page while the reader continues to advance its cursor; omitting it keeps the existing unbounded read. ([@lhy-dcf](https://github.com/lhy-dcf))

- [#11157](https://github.com/assistant-ui/assistant-ui/pull/11157) [`1063384`](https://github.com/assistant-ui/assistant-ui/commit/1063384d52dbe1970d84205a07c7e3d5545df81d) - `SSEEventDecoder.flush()` no longer returns an empty event on a later call after it rejected the trailing line for exceeding `maxEventLength`. ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.60

### Patch Changes

- [#11124](https://github.com/assistant-ui/assistant-ui/pull/11124) [`a991d26`](https://github.com/assistant-ui/assistant-ui/commit/a991d26da9eb76d5e0aa3447dc91ea478fc46937) - The assistant message accumulator is split into part, tool call, step and metadata modules behind the same exports. ([@okisdev](https://github.com/okisdev))

- [#10969](https://github.com/assistant-ui/assistant-ui/pull/10969) [`d100669`](https://github.com/assistant-ui/assistant-ui/commit/d1006697e3dcea18a4757fa08923f99558a426ce) - handle AI SDK v7 `reset-step` by discarding the failed step's parts and queued tool calls. earlier steps keep their content and pending tool results. tools already running may finish, and the stream ignores late results, argument deltas, and approvals for discarded calls. the data stream format does not carry the reset yet, so data stream clients still see both attempts. ([@pratik340](https://github.com/pratik340))

- [#11166](https://github.com/assistant-ui/assistant-ui/pull/11166) [`a7dbb80`](https://github.com/assistant-ui/assistant-ui/commit/a7dbb800ca9b676325161196627cdb9317f16746) - The data stream format carries `step-reset` as the data frame `2:[{"type":"aui-step-reset"}]`, so a retried step replaces the failed one, including a retry that reuses a tool call id; decoders that predate it read the frame as ordinary data. ([@okisdev](https://github.com/okisdev))

- [#11117](https://github.com/assistant-ui/assistant-ui/pull/11117) [`ad3398f`](https://github.com/assistant-ui/assistant-ui/commit/ad3398f172d3e4ac7ca683c6d5b78c112c0729af) - The data stream encoder, decoder and value rules live in separate modules behind the same `DataStream` exports. ([@okisdev](https://github.com/okisdev))

- [#11149](https://github.com/assistant-ui/assistant-ui/pull/11149) [`4e44e77`](https://github.com/assistant-ui/assistant-ui/commit/4e44e77052573415c6887f6e208893aa0a5dea17) - A client tool call stays `executing` until its enqueued result chunk has been delivered, while dropped executions (such as `step-reset`, `Promise<undefined>`, or a closed stream) clear immediately so hosts holding work on executing calls neither release early nor stall. ([@ali1rathore](https://github.com/ali1rathore))

- [#11101](https://github.com/assistant-ui/assistant-ui/pull/11101) [`b2c76f7`](https://github.com/assistant-ui/assistant-ui/commit/b2c76f70eb60751adc528564da219ddfa05c20ba) - MCP connections in the browser and in AI SDK tools share one connect-and-list deadline. A `connectionTimeout` above 2,147,483,647 ms now waits the full time instead of firing almost at once, and a connection that rejects after its deadline no longer surfaces an unhandled rejection. Pi event subscriptions use core's run leases for stale event checks. ([@okisdev](https://github.com/okisdev))

- [#11233](https://github.com/assistant-ui/assistant-ui/pull/11233) [`355ddda`](https://github.com/assistant-ui/assistant-ui/commit/355ddda88168c73bf230d600cfd9f05a7e00d289) - Reject top-level arrays in `parsePartialJsonObject` and align live `fromThreadMessageLike` conversion with stored-history part validation. ([@rupic-app](https://github.com/apps/rupic-app))

- [#11086](https://github.com/assistant-ui/assistant-ui/pull/11086) [`8dae77b`](https://github.com/assistant-ui/assistant-ui/commit/8dae77b53ae97acebf9110b6c492a9b131ab7faa) - A2A and Google ADK read server-sent event streams through one shared reader in assistant-stream, and A2A, Google ADK and Pi share its event stream content type check. ([@okisdev](https://github.com/okisdev))

- [#11078](https://github.com/assistant-ui/assistant-ui/pull/11078) [`4dffb96`](https://github.com/assistant-ui/assistant-ui/commit/4dffb962dbd5c4f79cfb8f6c110d5d8da41a281c) - Remove the commented-out `SpanContainerMerger` and `SpanContainerSplitter` draft from the shipped `merge.ts` source. ([@okisdev](https://github.com/okisdev))

## 0.3.59

### Patch Changes

- [#10578](https://github.com/assistant-ui/assistant-ui/pull/10578) [`9906ce6`](https://github.com/assistant-ui/assistant-ui/commit/9906ce658c309e57b138c5232f2fb1b09cdb55f8) - Honor `disabled: true` when a frontend tool is called. Until now `disabled` only kept the tool's schema from the model. A call that names a disabled tool now gets the error result `Tool "<name>" is disabled.` and `execute` and `streamCall` do not run, including for tools that only define `streamCall`. Frame tools behave the same way. Set `disabled: false` to run the tool again. ([@Yonom](https://github.com/Yonom))

- [#10592](https://github.com/assistant-ui/assistant-ui/pull/10592) [`709a0cc`](https://github.com/assistant-ui/assistant-ui/commit/709a0cc74b14b6196b9e9466ecac58b502ae70e5) - Decoding a stream with many open parts is faster. Merging part streams used to touch every open part on each read and on each new part; it now tracks only the parts that have chunks waiting. Each part keeps its own chunk order and its place after earlier part-starts; chunks from different parts that are ready in the same tick may interleave differently. Updating a part in the message accumulator also makes one copy of the parts array instead of three. ([@Yonom](https://github.com/Yonom))

- [#10700](https://github.com/assistant-ui/assistant-ui/pull/10700) [`297420f`](https://github.com/assistant-ui/assistant-ui/commit/297420f1dcaf28965762dd4ceb3e2ae6799d352d) - The parser backend guide recommends Streamfold 0.1.19, the first release with the iterator cleanup and diagnostic fixes its assistant-ui integration relies on. ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.58

### Patch Changes

- [#10597](https://github.com/assistant-ui/assistant-ui/pull/10597) [`f1a812d`](https://github.com/assistant-ui/assistant-ui/commit/f1a812d2d1a6c824ea397d798a9b158f750b7804) - never run a frontend tool's `execute` for a tool call the backend owns. Tool-call parts gain `providerExecuted`: the tool invocation tracker, `ToolExecutionStream` and `unstable_runPendingTools` skip a call that carries it, even when the run ends before the backend's result arrives. UI message streams set it for provider-executed calls, the data stream format carries it from `addToolCallPart({ providerExecuted: true })` to the client, and `@assistant-ui/ai-sdk` sets it from the AI SDK part's `providerExecuted`. A dynamic tool call is marked only when its part carries `providerExecuted: true`, so otherwise it stays client-runnable as it is in the AI SDK. `@assistant-ui/react-langchain` holds a call while the graph is paused on an interrupt, and `@assistant-ui/eve` never hands a call to a frontend tool. ([@Yonom](https://github.com/Yonom))

- [#10574](https://github.com/assistant-ui/assistant-ui/pull/10574) [`7250300`](https://github.com/assistant-ui/assistant-ui/commit/7250300f918ab54bf53d92ef07de3e56ae81ac2e) - assistant-stream: `UIMessageStreamDecoder` forwards a data part's wire `id` to `onData` when the chunk carries one, so an in-place update of a data part is distinguishable from a second part with the same payload. A chunk without an `id` keeps the previous callback shape. ([@egg119](https://github.com/egg119))
  
  react-data-stream: `useDataStreamRuntime({ onData })` receives that optional `id`.

## 0.3.57

### Patch Changes

- [#10359](https://github.com/assistant-ui/assistant-ui/pull/10359) [`8e3da5f`](https://github.com/assistant-ui/assistant-ui/commit/8e3da5fbafd9cc61b52f47cd367c7908958bbfb2) - route UI message stream approval responses without copying every registered approval per response. ([@Kinfe123](https://github.com/Kinfe123))

- [#10395](https://github.com/assistant-ui/assistant-ui/pull/10395) [`27d4bb8`](https://github.com/assistant-ui/assistant-ui/commit/27d4bb82926072f80b72169548fdebf47f96e357) - Stop scanning SSE input at the done marker so an oversized suffix in the same chunk cannot reject an otherwise complete stream. Preserve line and event limits before the marker. ([@Elon-Jiang](https://github.com/Elon-Jiang))

- [#10139](https://github.com/assistant-ui/assistant-ui/pull/10139) [`f0c5845`](https://github.com/assistant-ui/assistant-ui/commit/f0c584556f637203386830e8648e5a5231ca8340) - feat: expose generic JSON parser backend registration with shared registration, isolated snapshots, and native fallback. ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.56

### Patch Changes

- [#10308](https://github.com/assistant-ui/assistant-ui/pull/10308) [`932c1c2`](https://github.com/assistant-ui/assistant-ui/commit/932c1c23995181185b4053bb6fd90b020184df12) - Drop an unreachable branch from stream merging. Behavior is unchanged. ([@Karthik-beta](https://github.com/Karthik-beta))

- [#10212](https://github.com/assistant-ui/assistant-ui/pull/10212) [`7129a47`](https://github.com/assistant-ui/assistant-ui/commit/7129a47e00a0177d6dec9a62f16e1a33c2d99c9d) - Preserve part order when earlier stream chunks are already written. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10302](https://github.com/assistant-ui/assistant-ui/pull/10302) [`8a8d32e`](https://github.com/assistant-ui/assistant-ui/commit/8a8d32e544dfed8988fb845b13f71ea099792ae1) - fix: allow cancelling a UI message stream after its done marker has queued pending tool arguments, without an unhandled cancellation error. ([@Kinfe123](https://github.com/Kinfe123))

- [#10167](https://github.com/assistant-ui/assistant-ui/pull/10167) [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c) - an approved AI SDK tool call now shows the result the server streams after the approval. `UIMessageStreamDecoder` passes on a `tool-output-available` or `tool-output-error` for a call an earlier response opened, and a `LocalRuntime` resume that yields a tool call the message holds without a result fills in that call instead of appending a second one. ([@bnb](https://github.com/bnb))
  
  when a continuation replaces a preliminary result, its model-facing content is replaced too, so later turns use the final result instead of stale progress text.

- [#10316](https://github.com/assistant-ui/assistant-ui/pull/10316) [`4e5de95`](https://github.com/assistant-ui/assistant-ui/commit/4e5de95d58b17b50ee55dba239c4628e148c2c4c) - Clear a tool call part's stale `artifact` and `messages` when a later result omits them. ([@lhy-dcf](https://github.com/lhy-dcf))

- [#10294](https://github.com/assistant-ui/assistant-ui/pull/10294) [`805176a`](https://github.com/assistant-ui/assistant-ui/commit/805176a223f9494fb607522fc9e344f63d78db35) - run a frontend tool streamed inside a step when that step finishes, and never for a call the provider gates with an approval, so a frontend tool sharing a server tool's name no longer runs before the approval is answered. `unstable_runPendingTools` skips calls that carry an approval. ([@okisdev](https://github.com/okisdev))

- [#10200](https://github.com/assistant-ui/assistant-ui/pull/10200) [`d13fa6c`](https://github.com/assistant-ui/assistant-ui/commit/d13fa6cba63829f5290a01d0e12169f66fafdf9e) - Keep merged part paths aligned with emitted part-start order. ([@rupic-app](https://github.com/apps/rupic-app))

- [#10253](https://github.com/assistant-ui/assistant-ui/pull/10253) [`aa85f00`](https://github.com/assistant-ui/assistant-ui/commit/aa85f00fae9b1db460bf2329ad188bfe152a58ed) - Avoid redundant empty chunks when streaming tool argument text whose decoded value has not changed. ([@Kinfe123](https://github.com/Kinfe123))

- [#10273](https://github.com/assistant-ui/assistant-ui/pull/10273) [`d389c28`](https://github.com/assistant-ui/assistant-ui/commit/d389c28fc6fab8d5e4d940e925d3973b5811282c) - Remove redundant path remapping when merging assistant streams while preserving chunk order. ([@Johnx-w](https://github.com/Johnx-w))

- [#10167](https://github.com/assistant-ui/assistant-ui/pull/10167) [`8c1a048`](https://github.com/assistant-ui/assistant-ui/commit/8c1a048d478f2c7944193d05bd777cd83c5a330c) - `UIMessageStreamDecoder` decodes the AI SDK's tool approval chunks: a `tool-approval-request` puts `approval` on its tool call, keeping the server's fields (`signature` among them) verbatim, and an automatic denial settles the call. The decoder also opens the first step of a UI message stream once instead of twice, so a run that needs a second roundtrip (a frontend tool result or an approval decision) is no longer stopped by `maxSteps`. `DataStreamEncoder` and `DataStreamDecoder` carry an approval set with `setApproval` in a new `aui-tool-call-approval` frame. `useCloudRuntime` sends a denied call without the error result `LocalRuntime` records for it, so a server using the AI SDK's tool approval answers it with an execution-denied result. `useDataStreamRuntime` sends the decision back in the AI SDK's own message layout: a `tool-approval-request` part after the gated call, a `tool-approval-response` part in the tool message, and an execution-denied result for a denied call. ([@bnb](https://github.com/bnb))

- [#10318](https://github.com/assistant-ui/assistant-ui/pull/10318) [`fc2572a`](https://github.com/assistant-ui/assistant-ui/commit/fc2572a90898259c3e3726e3fab1a3d61baeabc4) - Stop reporting an error thrown after a synchronous tool execution or stream `execute` succeeds as a failure of that execution; it now propagates to the caller, as it already did for asynchronous ones. ([@lhy-dcf](https://github.com/lhy-dcf))

- [#10312](https://github.com/assistant-ui/assistant-ui/pull/10312) [`4cbd354`](https://github.com/assistant-ui/assistant-ui/commit/4cbd354ad8e8eb9166af18c9d7e1cad9ee3c1b3f) - `UIMessageStreamDecoder` now decodes AI SDK `source-document` chunks into document source parts, so `useDataStreamRuntime` shows the documents a response cites (title, media type, filename) instead of dropping them. `appendSource` and the accumulator accept document sources too, and a document source without a media type gets `application/octet-stream`. `SourcePart.url` is only present when `sourceType` is `"url"`, so code that reads `.url` as a string needs to check `sourceType` first. ([@clean99](https://github.com/clean99))

## 0.3.55

### Patch Changes

- [#10107](https://github.com/assistant-ui/assistant-ui/pull/10107) [`86040b7`](https://github.com/assistant-ui/assistant-ui/commit/86040b77b3a6c0929ac9ac6505d3012e8a9435e1) - fix: discard stale model content when a later tool response omits it so the model receives the latest result ([@Kinfe123](https://github.com/Kinfe123))

- [#10106](https://github.com/assistant-ui/assistant-ui/pull/10106) [`b8baa3d`](https://github.com/assistant-ui/assistant-ui/commit/b8baa3d7cefca13fbe30f57562c45ee541ac8852) - fix: keep pending tool results attached to their original calls when tool call IDs are reused ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.54

### Patch Changes

- [#9869](https://github.com/assistant-ui/assistant-ui/pull/9869) [`0a6d4cb`](https://github.com/assistant-ui/assistant-ui/commit/0a6d4cb49bd7749e7e708448708e325c88752531) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.53

### Patch Changes

- [#9799](https://github.com/assistant-ui/assistant-ui/pull/9799) [`6966821`](https://github.com/assistant-ui/assistant-ui/commit/69668210c9476323380067307284509f707b507a) - fix: release Redis producer lease bookkeeping when finalization finds an expired or superseded stream, preserving newer leases and legacy ownership fences. ([@Kinfe123](https://github.com/Kinfe123))

- [#9794](https://github.com/assistant-ui/assistant-ui/pull/9794) [`e99250f`](https://github.com/assistant-ui/assistant-ui/commit/e99250fb58a4d31431e27dd5c6820ca3a813034a) - fix: prevent idle resumable stream readers from repeatedly waking and emitting timer overflow warnings when retention exceeds the platform timer limit. ([@Kinfe123](https://github.com/Kinfe123))

- [#9850](https://github.com/assistant-ui/assistant-ui/pull/9850) [`54e2e9b`](https://github.com/assistant-ui/assistant-ui/commit/54e2e9b9611f32b669e5e874a515671175645307) - fix: preserve provider metadata on text and reasoning parts decoded from UI message streams. ([@rupic-app](https://github.com/apps/rupic-app))

- [#9822](https://github.com/assistant-ui/assistant-ui/pull/9822) [`be30245`](https://github.com/assistant-ui/assistant-ui/commit/be302451ba4243f14d612fe7530c63dfe9275f6d) - fix: preserve text and reasoning block identity when decoding interleaved UI message streams. ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.52

### Patch Changes

- [#9699](https://github.com/assistant-ui/assistant-ui/pull/9699) [`e09563a`](https://github.com/assistant-ui/assistant-ui/commit/e09563a7fb7877b496478342d143c1c2820ee69e) - Preserve legacy MP3 and WAV audio parts as files when converting messages and attachments for data-stream requests. ([@Kinfe123](https://github.com/Kinfe123))

- [#9697](https://github.com/assistant-ui/assistant-ui/pull/9697) [`b88d62d`](https://github.com/assistant-ui/assistant-ui/commit/b88d62d6d944efff99134508696ef51c922dc2ff) - Preserve explicit model content on settled tool results and send its text and media in data-stream requests. ([@Kinfe123](https://github.com/Kinfe123))

- [#9713](https://github.com/assistant-ui/assistant-ui/pull/9713) [`01225b9`](https://github.com/assistant-ui/assistant-ui/commit/01225b99661556557ca4d79f2d9c43c5db3588e5) - fix: preserve incomplete status for server-aborted UI-message responses and discard buffered unfinished tool input. ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.51

### Patch Changes

- [#9493](https://github.com/assistant-ui/assistant-ui/pull/9493) [`05462a5`](https://github.com/assistant-ui/assistant-ui/commit/05462a5b9d10955f4520619f192e2378a81bfcb5) - fix: publish resumable producer errors without waiting for source cancellation. ([@Kinfe123](https://github.com/Kinfe123))

- [#9283](https://github.com/assistant-ui/assistant-ui/pull/9283) [`7bff761`](https://github.com/assistant-ui/assistant-ui/commit/7bff761a8d2837f05ce41ca54ef8c471af03be6c) - consume only one leading UTF-8 BOM when decoding SSE streams, so a second BOM does not turn an unknown field into event data. ([@Mucheen](https://github.com/Mucheen))

## 0.3.50

### Patch Changes

- [#9307](https://github.com/assistant-ui/assistant-ui/pull/9307) [`8b49f28`](https://github.com/assistant-ui/assistant-ui/commit/8b49f28640bcb97f10f3e5db6334e1bac4906c43) - fix(assistant-stream): emit `step-finish`, `message-finish` and error chunks after the part chunks written before them, so the data stream keeps a tool call's args ([@okisdev](https://github.com/okisdev))

## 0.3.49

### Patch Changes

- [#8942](https://github.com/assistant-ui/assistant-ui/pull/8942) [`606bc2d`](https://github.com/assistant-ui/assistant-ui/commit/606bc2d5027ed16b1108bdee6d0908a34ff0d4cd) - fix: cancel polyfilled stream iterators before their first read and forward the cancellation reason. ([@okisdev](https://github.com/okisdev))
  
  The fallback now acquires the reader when `[Symbol.asyncIterator]()` is called, so `stream.locked` becomes `true` before the first `next()`, matching native stream iteration.

- [#7876](https://github.com/assistant-ui/assistant-ui/pull/7876) [`c5a635a`](https://github.com/assistant-ui/assistant-ui/commit/c5a635a92f5d8335888714e245b09641cbeae0bd) - fix(assistant-stream): keep the args of a complete tool call frame that follows a tool call start ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#7526](https://github.com/assistant-ui/assistant-ui/pull/7526) [`2252059`](https://github.com/assistant-ui/assistant-ui/commit/2252059cee96c0af37934c0e16867f2de56b327c) - preserve error `code` and `severity` on the data stream wire. an error that sets either now emits an object frame such as `3:{"error":"rate limited","code":"rate_limit"}` that clients older than this release cannot read, so upgrade clients before servers that set them; an error without metadata stays a bare `3:"message"` string, and the decoder reads both shapes. ([@wahajahmed010](https://github.com/wahajahmed010))

- [#7246](https://github.com/assistant-ui/assistant-ui/pull/7246) [`2abd1e0`](https://github.com/assistant-ui/assistant-ui/commit/2abd1e03ce2a328f16422e866b97d2ce395aa129) - fix: reject malformed data-stream frame values at the parse boundary instead of crashing or coercing. Frames such as `e:null` or `0:123` that previously passed through now throw in strict mode and are dropped with a log in `strict: false`. ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#7987](https://github.com/assistant-ui/assistant-ui/pull/7987) [`2ed2043`](https://github.com/assistant-ui/assistant-ui/commit/2ed20432b5b1a13a7a8671eddc86f4d8ebfd0f68) - fix: carry a tool result's `messages` across the data-stream wire ([@ShobhitPatra](https://github.com/ShobhitPatra))
  
  The data-stream encoder dropped the nested `messages` a tool call produced from the tool result frame and the decoder never read it, so a server tool that returned a sub-agent transcript through `createAssistantStreamResponse` showed a plain tool call on a `DataStreamDecoder` client while UIMessageStream, AssistantTransport and aui/v0 carried it.

- [#9082](https://github.com/assistant-ui/assistant-ui/pull/9082) [`ae487aa`](https://github.com/assistant-ui/assistant-ui/commit/ae487aa5c66951faa60ef4f32b3e36e2c0a2ef20) - feat: mark every experimental API `@deprecated Experimental since <date>`, so editors strike it through as experimental rather than scheduled for removal; `@typescript-eslint/no-deprecated` reports these APIs too ([@okisdev](https://github.com/okisdev))

- [#7136](https://github.com/assistant-ui/assistant-ui/pull/7136) [`01ac83d`](https://github.com/assistant-ui/assistant-ui/commit/01ac83dff50e16959ebf16556db43464e7a82ea4) - feat: add `assistant-stream/ai-sdk` with `frontendTools` ([@samdickson22](https://github.com/samdickson22))
  
  `frontendTools` and its model-content helpers now live in `assistant-stream`, so a backend that only converts uploaded tool schemas can import them from `assistant-stream/ai-sdk` with just `assistant-stream` and `ai` installed. `ai` is an optional peer of `assistant-stream` on `^6.0.0 || ^7.0.0`; `frontendTools` emits the tagged `file` tool-result part on `ai@7` and the `file-data` part on `ai@6`. `@assistant-ui/ai-sdk` keeps exporting `frontendTools` and `FrontendTools` unchanged.

- [#8932](https://github.com/assistant-ui/assistant-ui/pull/8932) [`8c32dea`](https://github.com/assistant-ui/assistant-ui/commit/8c32deae521d9e518146a04fea3a03f8d0c7f349) - fix: deliver tool-call finish chunks in the order the tool calls close ([@Kinfe123](https://github.com/Kinfe123))

- [#8833](https://github.com/assistant-ui/assistant-ui/pull/8833) [`0a3ca24`](https://github.com/assistant-ui/assistant-ui/commit/0a3ca2482e72e4d1c35805222df44e81ba6b55c5) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#8853](https://github.com/assistant-ui/assistant-ui/pull/8853) [`ee517fb`](https://github.com/assistant-ui/assistant-ui/commit/ee517fbcef3e9b37f4653ef50825e519f4faee4c) - Share resumable partial-JSON parsing across stream runtimes. ([@Kinfe123](https://github.com/Kinfe123))

- [#8737](https://github.com/assistant-ui/assistant-ui/pull/8737) [`081a239`](https://github.com/assistant-ui/assistant-ui/commit/081a23960a018742e6b48a0742728518a49050a5) - fix: bound retained input in shared line and SSE decoders, with configurable line and event limits across streaming clients ([@Kinfe123](https://github.com/Kinfe123))

- [#8291](https://github.com/assistant-ui/assistant-ui/pull/8291) [`542d871`](https://github.com/assistant-ui/assistant-ui/commit/542d8710c360676d6ba6d96bac5474386a46e6a2) - fix: a createAssistantStream callback that throws now ends its own open parts instead of leaving the response hanging. Text and reasoning parts get their part-finish; tool calls whose args were still streaming are cut off without a part-finish or args-finish chunk. Background writes to parts ended by the failure are ignored; writes after an explicit close retain strict-mode errors. Merged streams keep delivering their output until their producers finish. Already completed args and the legacy data-stream encoder's fatal-error handling are unchanged. ([@samdickson22](https://github.com/samdickson22))

- [#8306](https://github.com/assistant-ui/assistant-ui/pull/8306) [`e79cdd4`](https://github.com/assistant-ui/assistant-ui/commit/e79cdd4490ebd3909d5ce90ab08b156e05f9f722) - fix: report asynchronous streamCall errors without blocking streamed arguments or waiting for callbacks that outlive the assistant stream ([@Kinfe123](https://github.com/Kinfe123))

- [#8950](https://github.com/assistant-ui/assistant-ui/pull/8950) [`41344cb`](https://github.com/assistant-ui/assistant-ui/commit/41344cba68efe187ec81c02006d50fc6bc833abb) - Expose `argsStatus` from `useToolArgsStatus` to distinguish incomplete argument objects from completed arguments while a tool is still running. ([@okisdev](https://github.com/okisdev))
  
  Mark settled AI SDK tool input as complete while execution continues. This also lets `propStatus` report received fields as complete, rather than streaming, once the input is final.
  
  Settled AI SDK `args` are shallow copies of `part.input` with enumerable completion metadata: the top-level object identity changes, while nested values retain their identity. Prototype-named JSON fields remain intact without changing safe parser policy.

- [#8292](https://github.com/assistant-ui/assistant-ui/pull/8292) [`e8620c1`](https://github.com/assistant-ui/assistant-ui/commit/e8620c1e8af8d8de20e9fa9919e64995559d9450) - fix: a tool call's streamed args now reach the stream before its result, so `addToolCallPart({ args, response })` keeps its args over the data stream instead of arriving as `{}` ([@samdickson22](https://github.com/samdickson22))

- [#9139](https://github.com/assistant-ui/assistant-ui/pull/9139) [`3b7b337`](https://github.com/assistant-ui/assistant-ui/commit/3b7b3379441cc883dbf15e6caa71adfdbd498472) - refactor(assistant-stream): share one option type between tool execution and its result stream ([@okisdev](https://github.com/okisdev))

## 0.3.48

### Patch Changes

- [#7340](https://github.com/assistant-ui/assistant-ui/pull/7340) [`64277e2`](https://github.com/assistant-ui/assistant-ui/commit/64277e2781ac0b65eb34b45bf0fad1f371e7b2d7) - fix: preserve assistant-generated files in subsequent model history ([@Kinfe123](https://github.com/Kinfe123))

- [#8080](https://github.com/assistant-ui/assistant-ui/pull/8080) [`0284a07`](https://github.com/assistant-ui/assistant-ui/commit/0284a07bec29c6c8651ffb231ebda309368ef50b) - fix: use attachment media types when converting images for models ([@Kinfe123](https://github.com/Kinfe123))

- [#8794](https://github.com/assistant-ui/assistant-ui/pull/8794) [`451a76c`](https://github.com/assistant-ui/assistant-ui/commit/451a76c08cd67311eed08102e923fa83f45c4f5e) - reasoning parts carry an optional `timing` with their start and end times, typed as the new `MessagePartTiming` that `ToolCallTiming` now aliases, so a host can show how long its agent thought; the assistant-stream accumulator stamps it while reasoning streams, joined reasoning parts and the cloud format keep it, and a `MessagePrimitive.GroupedParts` group reports the span of its timed parts as `timing` ([@okisdev](https://github.com/okisdev))

## 0.3.47

### Patch Changes

- [#8140](https://github.com/assistant-ui/assistant-ui/pull/8140) [`6b7df95`](https://github.com/assistant-ui/assistant-ui/commit/6b7df959b3429715b98a30374c9d1e6685c87cbd) - fix: `toGenericMessages` no longer throws on a message without `content`, an attachment without `content`, or a null part or attachment; it skips what is missing and converts the rest of the conversation. ([@samdickson22](https://github.com/samdickson22))

- [#8507](https://github.com/assistant-ui/assistant-ui/pull/8507) [`098c140`](https://github.com/assistant-ui/assistant-ui/commit/098c140228e1412519e5d2dad1019e2c98a04ab9) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.46

### Patch Changes

- [#8415](https://github.com/assistant-ui/assistant-ui/pull/8415) [`b1a3211`](https://github.com/assistant-ui/assistant-ui/commit/b1a32114e94dbe60decea1590b9f4acb011fc721) - fix: a message sent while a local run is paused ends the pause instead of stranding it: open approvals record `resolution: "cancelled"`, the paused message settles as cancelled, and a result added to it later no longer resumes the run and drops the turns after it; `toGenericMessages` closes out the calls of an earlier or settled message as not completed ([@okisdev](https://github.com/okisdev))

- [#8597](https://github.com/assistant-ui/assistant-ui/pull/8597) [`ce5b7ed`](https://github.com/assistant-ui/assistant-ui/commit/ce5b7ed5e07bd2a26c9e30e02455b9749c31ae53) - fix: remove runtime import cycles from development bundles ([@rupic-app](https://github.com/apps/rupic-app))

## 0.3.45

### Patch Changes

- [#7439](https://github.com/assistant-ui/assistant-ui/pull/7439) [`9619b42`](https://github.com/assistant-ui/assistant-ui/commit/9619b4207b96cad96ec649856454db2a937aea79) - fix: `createResumableStreamContext` no longer reports `onFinalize` for a producer whose finalize was fenced out by a newer acquisition of the same stream. `ResumableStreamStore.finalize` now resolves `false` when it finalized nothing (the bundled in-memory and Redis stores return it; a custom store that resolves without a value is still taken to have finalized), the context skips the hook on `false`, and a producer whose `"done"` finalize did not apply is reported through `onError` with a `ResumableStreamError("missing")`. ([@rupic-app](https://github.com/apps/rupic-app))

- [#7788](https://github.com/assistant-ui/assistant-ui/pull/7788) [`dcd43fd`](https://github.com/assistant-ui/assistant-ui/commit/dcd43fd08ea0194425ed9148e7ae0ce64a1e67d5) - fix: surface preliminary tool outputs instead of dropping them ([@rupic-app](https://github.com/apps/rupic-app))
  
  the ui message stream decoder now emits every `tool-output-available` chunk marked `preliminary` as an interim `result` with `isPreliminary: true`, the tool call stays open until its final output, and the accumulator keeps the call running with the interim value. the data stream protocol carries the same marker on `a:` lines, so a server on this version streaming interim results to a client on an older `assistant-stream` settles that client's tool call on the first interim value; keep both sides on the same version.

- [#7907](https://github.com/assistant-ui/assistant-ui/pull/7907) [`e046327`](https://github.com/assistant-ui/assistant-ui/commit/e04632746cee8bc3fbc29b58cf23df4e12b12990) - fix(assistant-stream): reject tool argument waiters when the args stream fails ([@Kinfe123](https://github.com/Kinfe123))

- [#7908](https://github.com/assistant-ui/assistant-ui/pull/7908) [`e525f14`](https://github.com/assistant-ui/assistant-ui/commit/e525f14b0bd7acbd1f3b4d268aa21d175afa9a94) - fix: carry a tool result's `modelContent` across the data-stream wire and aui/v0 persistence ([@Kinfe123](https://github.com/Kinfe123))
  
  The data-stream encoder dropped `modelContent` from the tool result frame and the aui/v0 cloud encoder dropped it from the stored tool-call part, so a tool that returned a large UI blob plus a short model summary sent the blob to the model, and a reloaded cloud thread disagreed with the localStorage boundary, which kept the field.

- [#7068](https://github.com/assistant-ui/assistant-ui/pull/7068) [`4b069f9`](https://github.com/assistant-ui/assistant-ui/commit/4b069f90fbcb58953ebc7b9c4becca0bf4607842) - fix: Use successful Standard Schema output for tool execution and model output. Keep the original arguments for validation errors and stored tool calls. ([@ephraimduncan](https://github.com/ephraimduncan))

## 0.3.44

### Patch Changes

- [#7368](https://github.com/assistant-ui/assistant-ui/pull/7368) [`562e495`](https://github.com/assistant-ui/assistant-ui/commit/562e495139605d5279e9bd39abc223ef52b79a94) - fix: cancel merged assistant streams when a transform is cancelled or errors, including child streams waiting for their next chunk. ([@Kinfe123](https://github.com/Kinfe123))

- [#7525](https://github.com/assistant-ui/assistant-ui/pull/7525) [`99c9988`](https://github.com/assistant-ui/assistant-ui/commit/99c9988951b5c469b2706bc3c85116a65660836a) - fix(assistant-stream): keep streaming tool-call arguments across a non-terminal error on the data stream ([@Kinfe123](https://github.com/Kinfe123))

- [#7101](https://github.com/assistant-ui/assistant-ui/pull/7101) [`37a5a95`](https://github.com/assistant-ui/assistant-ui/commit/37a5a955d4d51a1b7013232a358e5e7461879d28) - fix: normalize configurable JSON Schema converters to draft-07 ([@rupic-app](https://github.com/apps/rupic-app))
  
  `toJSONSchema` asked only one of its conversion paths for a dialect, so the same tool definition emitted draft-07 or draft-2020-12 depending on the schema library. object-level `toJSONSchema()` methods are now asked for draft-07 as well, and the Standard JSON Schema converter, which declares `StandardJSONSchemaV1.Options` as its input and so agreed to the term, is rejected instead of cast when it answers in another dialect. the `~standard.toJSONSchema` hook is gone: it is not part of the Standard Schema spec, no library implements it, and it preempted the spec's `~standard.jsonSchema` converter. an unconvertible schema now names its own library in the error instead of telling every user to upgrade Zod.
  
  nothing else is held to the target. duck-typed `toJSONSchema()` methods, `toJSON()` results and plain JSON Schema objects pass through in whatever dialect they carry, so forwarding a remote tool's `inputSchema` verbatim keeps working.

- [#7370](https://github.com/assistant-ui/assistant-ui/pull/7370) [`b7f9a96`](https://github.com/assistant-ui/assistant-ui/commit/b7f9a960dda7c7548ac1ebdf3bae368fe28bcbfc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#7591](https://github.com/assistant-ui/assistant-ui/pull/7591) [`408d5f4`](https://github.com/assistant-ui/assistant-ui/commit/408d5f43a69baa9df723b395eaafba7a501f8884) - fix: keep package imports external in `aui-build` output without resolving them, and fail the build when anything from `node_modules` would be bundled. `assistant-stream` and `@assistant-ui/react-generative-ui` now depend on `@types/json-schema` instead of shipping a copy of it under `dist/node_modules`. ([@okisdev](https://github.com/okisdev))

- [#7546](https://github.com/assistant-ui/assistant-ui/pull/7546) [`70b633f`](https://github.com/assistant-ui/assistant-ui/commit/70b633f378deff6c693f2720ceb9cbb5b8677d8c) - fix: name the Zod helper when a Zod schema has no JSON Schema converter ([@okisdev](https://github.com/okisdev))
  
  a `zod/mini` schema carries no `~standard.jsonSchema` converter and no schema-level `toJSONSchema`, so it reaches the unconvertible-schema error. that error now names `z.toJSONSchema(schema)` instead of pointing at "that library's Standard JSON Schema helper", which a Zod user had to go and find.

## 0.3.43

### Patch Changes

- [#7220](https://github.com/assistant-ui/assistant-ui/pull/7220) [`628df88`](https://github.com/assistant-ui/assistant-ui/commit/628df887b9cfc9e0381cf53139a32dd0e75bbc67) - fix: a producer whose stream expired no longer writes into or finalizes the stream a later `run` starts under the same id. `createResumableStreamContext` now passes a lease from the new optional `ResumableStreamStore.acquireLease` to `append` and `finalize`; the bundled in-memory and Redis stores implement it, and custom stores opt in by implementing it. ([@samdickson22](https://github.com/samdickson22))

- [#7262](https://github.com/assistant-ui/assistant-ui/pull/7262) [`ed77e95`](https://github.com/assistant-ui/assistant-ui/commit/ed77e956811a161243e6c9faf13320846db30a8a) - fix: avoid repeatedly scanning unfinished SSE lines when events arrive in small chunks ([@Kinfe123](https://github.com/Kinfe123))

- [#7198](https://github.com/assistant-ui/assistant-ui/pull/7198) [`f6f52cd`](https://github.com/assistant-ui/assistant-ui/commit/f6f52cde1814bac7bca41c5da163bb50021921ff) - fix: a stale Redis append or delete no longer changes a stream that was reacquired between the store's metadata read and its write. the node-redis and ioredis adapters now run append, finalize, and delete as scripts through `EVALSHA`, so the Redis endpoint must allow `EVALSHA` as well as `EVAL`. a custom `RedisLikeClient` gets the same protection by implementing the optional `appendIfUnchanged` and `deleteIfUnchanged`. ([@Kinfe123](https://github.com/Kinfe123))

- [#7143](https://github.com/assistant-ui/assistant-ui/pull/7143) [`790217b`](https://github.com/assistant-ui/assistant-ui/commit/790217b85d9130116ac1a06c46a7902a2552ed07) - fix: batch raw AssistantStream enqueue calls ([@Kinfe123](https://github.com/Kinfe123))

- [#7344](https://github.com/assistant-ui/assistant-ui/pull/7344) [`dacfcec`](https://github.com/assistant-ui/assistant-ui/commit/dacfcecf633340250e38f6055eeea3c9e01a978d) - fix: skip in-memory resumable stream expiry sweeps until an expiry can be due, avoiding full-store scans on every chunk while preserving TTL and reader wakeups. ([@Kinfe123](https://github.com/Kinfe123))

- [#7241](https://github.com/assistant-ui/assistant-ui/pull/7241) [`c0d6150`](https://github.com/assistant-ui/assistant-ui/commit/c0d615046cbbbdfee1a183428f51e9c547564a8c) - fix: strict `TextStreamController.append()` drops deltas instead of throwing after the consumer cancels the stream ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#7242](https://github.com/assistant-ui/assistant-ui/pull/7242) [`275eeb9`](https://github.com/assistant-ui/assistant-ui/commit/275eeb91d0be1d43e98b7b48a53a9609e87419c4) - fix: the tool-call `argsText` controller honors the `strict` flag passed to `createAssistantStreamController` ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#7327](https://github.com/assistant-ui/assistant-ui/pull/7327) [`e57c33f`](https://github.com/assistant-ui/assistant-ui/commit/e57c33f956b28d1c504ea6a1eadbc9e3092e4931) - fix: avoid rescanning emitted tool argument array entries on each streaming update ([@Kinfe123](https://github.com/Kinfe123))

- [#7056](https://github.com/assistant-ui/assistant-ui/pull/7056) [`e533f6b`](https://github.com/assistant-ui/assistant-ui/commit/e533f6b2790d4f8ffcc75c256d3753c95f801a9e) - fix: mark tool arguments complete when their text stream ends ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7325](https://github.com/assistant-ui/assistant-ui/pull/7325) [`28691a5`](https://github.com/assistant-ui/assistant-ui/commit/28691a5ef6f7f0a333fa910220f29b0b2a0fae8c) - fix: return only own JSON properties when reading tool argument fields ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.42

### Patch Changes

- [#7058](https://github.com/assistant-ui/assistant-ui/pull/7058) [`3bcd6db`](https://github.com/assistant-ui/assistant-ui/commit/3bcd6dbacd4ac0d13c30cf82b974e98aaa514ad9) - fix: prevent tool execution after cancellation during asynchronous schema validation ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7061](https://github.com/assistant-ui/assistant-ui/pull/7061) [`a16b990`](https://github.com/assistant-ui/assistant-ui/commit/a16b9908d0a4ee74573ee94228b4d87aa4f977f8) - fix: use final message usage for token counts when the stream reports a positive output total ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7106](https://github.com/assistant-ui/assistant-ui/pull/7106) [`253c80d`](https://github.com/assistant-ui/assistant-ui/commit/253c80de81d07ee556978d99e342f8bc1b57cb0a) - fix(assistant-stream): settle cancellation during asynchronous tool validation ([@Kinfe123](https://github.com/Kinfe123))

- [#7107](https://github.com/assistant-ui/assistant-ui/pull/7107) [`e6158c8`](https://github.com/assistant-ui/assistant-ui/commit/e6158c8af3306f9af4af2fea8987ded698d6393e) - fix(assistant-stream): preserve prototype-named tool call IDs ([@Kinfe123](https://github.com/Kinfe123))

- [#7158](https://github.com/assistant-ui/assistant-ui/pull/7158) [`623d5ff`](https://github.com/assistant-ui/assistant-ui/commit/623d5ff90ef93a892152f8f1219b0560ea124d97) - fix: apply deeply nested GORP paths without overflowing the stack ([@Kinfe123](https://github.com/Kinfe123))

- [#7142](https://github.com/assistant-ui/assistant-ui/pull/7142) [`07eeb54`](https://github.com/assistant-ui/assistant-ui/commit/07eeb54de16fed4b7a1afc7de0b2aa264c51a299) - perf: skip partial tool argument parsing without active readers ([@Kinfe123](https://github.com/Kinfe123))

- [#7059](https://github.com/assistant-ui/assistant-ui/pull/7059) [`12c5447`](https://github.com/assistant-ui/assistant-ui/commit/12c54477a18b0ebd2b9cf397da1a1427704ea0c9) - fix: remove nested required constraints from partial schemas without properties ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7065](https://github.com/assistant-ui/assistant-ui/pull/7065) [`9b9d5e9`](https://github.com/assistant-ui/assistant-ui/commit/9b9d5e936395ce878464c9c50a75e8344aaeb067) - fix: keep provider messages in backend tool responses and completed pending tool calls ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6881](https://github.com/assistant-ui/assistant-ui/pull/6881) [`afac9e0`](https://github.com/assistant-ui/assistant-ui/commit/afac9e02911f05684309087b4e2d9e0ee9b2bc1f) - fix: complete aborted in-memory stream reads without throwing a stored error after the last buffered chunk. ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6877](https://github.com/assistant-ui/assistant-ui/pull/6877) [`4cdcabb`](https://github.com/assistant-ui/assistant-ui/commit/4cdcabb1a914b48af214da59896fe3c716465321) - fix: Keep stored replay bytes separate from producer and consumer buffers. ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6954](https://github.com/assistant-ui/assistant-ui/pull/6954) [`23d2865`](https://github.com/assistant-ui/assistant-ui/commit/23d286573f68875ade98b2fd01ed3e36c0d629f4) - fix: keep the first SSE event when a text stream starts with a byte-order mark ([@ephraimduncan](https://github.com/ephraimduncan))

- [#7060](https://github.com/assistant-ui/assistant-ui/pull/7060) [`b505555`](https://github.com/assistant-ui/assistant-ui/commit/b505555a7a8c98e09bdcb718dd74aaa48eb57bee) - fix: supply the draft-07 target to Standard JSON Schema converters so tool parameter conversion does not throw on missing options ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6868](https://github.com/assistant-ui/assistant-ui/pull/6868) [`01fdd4b`](https://github.com/assistant-ui/assistant-ui/commit/01fdd4b204f4c3d2c151f7a0ac356706de5b923b) - fix: keep positive exponents incomplete until all argument digits arrive ([@ephraimduncan](https://github.com/ephraimduncan))

- [#6952](https://github.com/assistant-ui/assistant-ui/pull/6952) [`59a8251`](https://github.com/assistant-ui/assistant-ui/commit/59a825190f80f6036984650bc36c5aa260e7e332) - fix: keep the JSON quotes on a successful tool input that is a plain string, so a tool with a string input schema executes instead of failing with a parameter parsing error ([@ephraimduncan](https://github.com/ephraimduncan))

## 0.3.41

### Patch Changes

- [#6737](https://github.com/assistant-ui/assistant-ui/pull/6737) [`46fad14`](https://github.com/assistant-ui/assistant-ui/commit/46fad145974a890cd18f7fc2df54e9d0bf36b0fb) - fix: prevent stale Redis producers from finalizing replacement streams ([@Kinfe123](https://github.com/Kinfe123))
  
  `RedisLikeClient` now requires a `finalizeIfUnchanged` method; no public API accepts a `RedisLikeClient`, so this only affects code that typed a value against the interface directly.

- [#6656](https://github.com/assistant-ui/assistant-ui/pull/6656) [`f0d0aa2`](https://github.com/assistant-ui/assistant-ui/commit/f0d0aa2f87b9d881f7003bf6132bbb519509b36b) - fix: await cross-realm and thenable tool validation results ([@rupic-app](https://github.com/apps/rupic-app))

- [#6589](https://github.com/assistant-ui/assistant-ui/pull/6589) [`5bdd416`](https://github.com/assistant-ui/assistant-ui/commit/5bdd416af4379a2cc86c12292e06a6e3ce5fcdb9) - fix: preserve valid files with empty payload or MIME values ([@Kinfe123](https://github.com/Kinfe123))

- [#6794](https://github.com/assistant-ui/assistant-ui/pull/6794) [`e53299b`](https://github.com/assistant-ui/assistant-ui/commit/e53299be07fd69bd5d64a2f50bd3561d85dc47cc) - refactor: drop the redis client members the resumable store never calls ([@okisdev](https://github.com/okisdev))
  
  `RedisLikeClient` no longer declares `set`, `expire`, `exists` or `xAdd`, `PipelineCommand` no longer has a `"set"` variant, and `NodeRedisLike` no longer requires `expire`, `exists`, `xAdd` or the non-NX `set` overload; no public API accepts a `RedisLikeClient`, so this only affects code that typed a value against the interface directly.

## 0.3.40

### Patch Changes

- [#6235](https://github.com/assistant-ui/assistant-ui/pull/6235) [`8626c1f`](https://github.com/assistant-ui/assistant-ui/commit/8626c1ffe1c6d56ec75073e795aa9fbf7493c3ed) - fix: encode file parts on the data stream ([@Kinfe123](https://github.com/Kinfe123))

- [#6249](https://github.com/assistant-ui/assistant-ui/pull/6249) [`531f61a`](https://github.com/assistant-ui/assistant-ui/commit/531f61a4d2f5fcee16821a6401d9d11394bf8339) - fix: reject non-canonical gorp array indices ([@Kinfe123](https://github.com/Kinfe123))

- [#6243](https://github.com/assistant-ui/assistant-ui/pull/6243) [`dfaa94f`](https://github.com/assistant-ui/assistant-ui/commit/dfaa94fca3ecdd8b0b0ab202f08dafd03c1e2ed5) - fix: make merge stream seal idempotent ([@Kinfe123](https://github.com/Kinfe123))

- [#6394](https://github.com/assistant-ui/assistant-ui/pull/6394) [`a4bc54a`](https://github.com/assistant-ui/assistant-ui/commit/a4bc54afa976423b6310a2d5be350df0f3b41e42) - refactor: build accumulated assistant messages through one part-append helper ([@samdickson22](https://github.com/samdickson22))

- [#6355](https://github.com/assistant-ui/assistant-ui/pull/6355) [`fd471e9`](https://github.com/assistant-ui/assistant-ui/commit/fd471e94babf7b6580e06bbea2b7a8cdd4882869) - fix: keep partial tool args parseable while a `\uXXXX` escape is still streaming ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6319](https://github.com/assistant-ui/assistant-ui/pull/6319) [`ac7ec15`](https://github.com/assistant-ui/assistant-ui/commit/ac7ec15e118a9279dd60521b839ecc38983675c5) - fix: unstable_runPendingTools no longer re-executes tool calls that already have a result ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6305](https://github.com/assistant-ui/assistant-ui/pull/6305) [`e96d3de`](https://github.com/assistant-ui/assistant-ui/commit/e96d3dea9370159e04f82bf4eb39d6b1b1c4d21d) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

- [#6417](https://github.com/assistant-ui/assistant-ui/pull/6417) [`f96e22f`](https://github.com/assistant-ui/assistant-ui/commit/f96e22ffa8c85cbfc4a878db4f371c510070066d) - refactor: split the ui message stream chunk normalizer out of the decoder ([@okisdev](https://github.com/okisdev))

- [#6414](https://github.com/assistant-ui/assistant-ui/pull/6414) [`bfc8bef`](https://github.com/assistant-ui/assistant-ui/commit/bfc8bef9f1ee6cb4cb25f83488a0e4ce1a393ff3) - refactor: share the sse pipeline, stream factory, and closed-stream drop scaffolding. ([@okisdev](https://github.com/okisdev))

- [#6316](https://github.com/assistant-ui/assistant-ui/pull/6316) [`2cd5cbc`](https://github.com/assistant-ui/assistant-ui/commit/2cd5cbcf78c586b7557421b00e9c996c62bd7f43) - fix: TextStreamController.close() no longer throws after the consumer cancels ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#6242](https://github.com/assistant-ui/assistant-ui/pull/6242) [`105af3e`](https://github.com/assistant-ui/assistant-ui/commit/105af3eaea2093df271d9c44642e1c04d5f5cf7c) - fix: guard tool-call stream writes after consumer cancellation ([@Kinfe123](https://github.com/Kinfe123))

- [#6368](https://github.com/assistant-ui/assistant-ui/pull/6368) [`4c3194a`](https://github.com/assistant-ui/assistant-ui/commit/4c3194aca4470753a2a37e244cb5e3fb27cbc76b) - refactor: share the decoder tool-call controller registry between data-stream and ui-message-stream. ([@okisdev](https://github.com/okisdev))

## 0.3.39

### Patch Changes

- [#6155](https://github.com/assistant-ui/assistant-ui/pull/6155) [`19e52c4`](https://github.com/assistant-ui/assistant-ui/commit/19e52c4012a6a8c32e514134af9ce4eee1146864) - fix: decode AI SDK v6 tool-input/tool-output chunks in UIMessageStreamDecoder ([@okisdev](https://github.com/okisdev))

## 0.3.38

### Patch Changes

- [#5938](https://github.com/assistant-ui/assistant-ui/pull/5938) [`0e91e27`](https://github.com/assistant-ui/assistant-ui/commit/0e91e277ebe218e891d1c318a18eec230ee4f981) - fix: cancel invalid Gorp stream responses ([@rupic-app](https://github.com/apps/rupic-app))

- [#5974](https://github.com/assistant-ui/assistant-ui/pull/5974) [`c5bc8ed`](https://github.com/assistant-ui/assistant-ui/commit/c5bc8ed0c78e8fb66a6c21c596765caeccef3aec) - fix: release merged stream child readers after completion and cancellation ([@Kinfe123](https://github.com/Kinfe123))

- [#5703](https://github.com/assistant-ui/assistant-ui/pull/5703) [`f0d1d48`](https://github.com/assistant-ui/assistant-ui/commit/f0d1d48842b61c8f781771375e3893d189321c2d) - fix: await merged stream cleanup during cancellation ([@Kinfe123](https://github.com/Kinfe123))

- [#5524](https://github.com/assistant-ui/assistant-ui/pull/5524) [`ab7f49f`](https://github.com/assistant-ui/assistant-ui/commit/ab7f49fcb91b8a9d96408426da3259c99f619649) - fix: keep partial tool-call args parseable when a negative number is cut before its digits ([@VihaanAgarwal](https://github.com/VihaanAgarwal))
  
  `fixJson` treated the `-` that opens an array element as a complete value, so a stream cut at `{"a":[-` repaired to `{"a":[-]}`. That is not valid JSON, `parsePartialJsonObject` fell into its catch and returned `undefined`, and callers that fall back to `{}` dropped every field streamed so far until the next delta landed.
  
  The `INSIDE_ARRAY_START` default branch advanced `lastValidIndex` before delegating to `processValueStart`, which deliberately leaves it alone for `-` because a lone minus carries no value yet. Every other value-start site already lets `processValueStart` own that index, which is why `{"a":-` and `{"a":[1,-` truncated correctly and only the first element of an array did not.

- [#5774](https://github.com/assistant-ui/assistant-ui/pull/5774) [`61d29f4`](https://github.com/assistant-ui/assistant-ui/commit/61d29f4157b525d3e36ac721d1fcef7d1baf987e) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#5927](https://github.com/assistant-ui/assistant-ui/pull/5927) [`a2ab997`](https://github.com/assistant-ui/assistant-ui/commit/a2ab997dc645923fa8ebbca5e8e050d467a69cf4) - fix: isolate overlapping tool executions that reuse a toolCallId ([@rupic-app](https://github.com/apps/rupic-app))

- [#5427](https://github.com/assistant-ui/assistant-ui/pull/5427) [`e8997d9`](https://github.com/assistant-ui/assistant-ui/commit/e8997d922d15d0de0d20558ce0735fa3e844f27f) - fix: cancel and release assistant message stream readers when iteration ends ([@Kinfe123](https://github.com/Kinfe123))

- [#5975](https://github.com/assistant-ui/assistant-ui/pull/5975) [`44e574f`](https://github.com/assistant-ui/assistant-ui/commit/44e574f8c17dd5603933ec74821eecd08e94e371) - fix: release resumable producer readers after stream failures ([@Kinfe123](https://github.com/Kinfe123))

- [#5515](https://github.com/assistant-ui/assistant-ui/pull/5515) [`14c3b5a`](https://github.com/assistant-ui/assistant-ui/commit/14c3b5a25afe2b2f37760dfe8003818b2e4f72d3) - fix: prevent stale data from leaking into reacquired Redis streams ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.37

### Patch Changes

- [#5729](https://github.com/assistant-ui/assistant-ui/pull/5729) [`0ae51a8`](https://github.com/assistant-ui/assistant-ui/commit/0ae51a8e8c4c49c4b8810b9c64845eeeded8b9bc) - feat: support ioredis 6 alongside 5 in the resumable stream store ([@okisdev](https://github.com/okisdev))

- [#5734](https://github.com/assistant-ui/assistant-ui/pull/5734) [`e319574`](https://github.com/assistant-ui/assistant-ui/commit/e319574df10df2dbf2d57fc2bcf7cb92d3c6a2e6) - fix: isolate tool execution lifecycle callback errors from stream settlement ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.36

### Patch Changes

- [#5723](https://github.com/assistant-ui/assistant-ui/pull/5723) [`94dc3e5`](https://github.com/assistant-ui/assistant-ui/commit/94dc3e509fa2b4fae1a14c88ec34b910c8d95af8) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.3.35

### Patch Changes

- [#5534](https://github.com/assistant-ui/assistant-ui/pull/5534) [`456b056`](https://github.com/assistant-ui/assistant-ui/commit/456b056b2859994bf49ed5cc4cf031f0601e2174) - fix: preserve streamed tool arguments when other content is interleaved ([@Kinfe123](https://github.com/Kinfe123))

- [#5700](https://github.com/assistant-ui/assistant-ui/pull/5700) [`a88751d`](https://github.com/assistant-ui/assistant-ui/commit/a88751d71edfd2516f266ce8889081749fba4e5a) - fix: carry a reasoning summary on the data stream. a reasoning part opened with `unstable_summary` previously lost it on that wire, and a summary-only part produced no frames at all, so it never reached the client. the encoder now emits a reasoning part-start frame when there is a summary to carry; a stream that does not use the field is unchanged, and one that does requires a decoder that understands the frame. ([@okisdev](https://github.com/okisdev))

- [#5639](https://github.com/assistant-ui/assistant-ui/pull/5639) [`79253f2`](https://github.com/assistant-ui/assistant-ui/commit/79253f2a5e0a637c8907ba30859f308ff6dcd1c4) - feat: preserve app-authored reasoning summaries on message parts ([@rupic-app](https://github.com/apps/rupic-app))

## 0.3.34

### Patch Changes

- [#5609](https://github.com/assistant-ui/assistant-ui/pull/5609) [`d52928d`](https://github.com/assistant-ui/assistant-ui/commit/d52928db2c83a3ba6f25bf8c6b21934571dd4622) - fix: await resumable reader cleanup during cancellation ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.33

### Patch Changes

- [#5565](https://github.com/assistant-ui/assistant-ui/pull/5565) [`78943a3`](https://github.com/assistant-ui/assistant-ui/commit/78943a37b1006bfbee42596f838850cd96ab4566) - feat: add opt-in `strict: false` mode that reconciles malformed stream input instead of throwing (decoders, state accumulator); assistant-transport resume runs always decode leniently ([@Yonom](https://github.com/Yonom))

## 0.3.32

### Patch Changes

- [#5521](https://github.com/assistant-ui/assistant-ui/pull/5521) [`01140bd`](https://github.com/assistant-ui/assistant-ui/commit/01140bde14fbfa89af9bdd080bbf79b3a509b524) - fix: prevent pending frontend tool output from enqueuing after stream cancellation ([@Kinfe123](https://github.com/Kinfe123))

- [#5463](https://github.com/assistant-ui/assistant-ui/pull/5463) [`4c313cf`](https://github.com/assistant-ui/assistant-ui/commit/4c313cfabe9802a7e59362c323ec926a24d089d4) - fix: carry a file part's filename through to the model message ([@okisdev](https://github.com/okisdev))

  `GenericFilePart` had no `filename` field, so a `FileMessagePart` or `ImageMessagePart` carrying one arrived at the provider anonymous even though `LanguageModelV2FilePart` accepts a filename. The field is now declared and forwarded by both `toGenericMessages` and the react-data-stream converter, and omitted entirely when the source part has none.

- [#5537](https://github.com/assistant-ui/assistant-ui/pull/5537) [`c868710`](https://github.com/assistant-ui/assistant-ui/commit/c8687104b0407f424d55dd0a369d692fe7a4c708) - fix: keep a settled tool call distinguishable from an unfinished one, so a tool returning false, 0, "" or null no longer loses its result on the cloud round trip and no longer reads as never completed ([@okisdev](https://github.com/okisdev))

- [#5535](https://github.com/assistant-ui/assistant-ui/pull/5535) [`5ececc1`](https://github.com/assistant-ui/assistant-ui/commit/5ececc1df536e098f8ee252addd2e62be7d61a7a) - fix: synthesize a result for tool calls that have none, so a thread holding a cancelled or abandoned tool call no longer breaks every later run ([@okisdev](https://github.com/okisdev))

## 0.3.31

### Patch Changes

- [#5296](https://github.com/assistant-ui/assistant-ui/pull/5296) [`936c52c`](https://github.com/assistant-ui/assistant-ui/commit/936c52c4301b89242572d9890c870050f63cbe93) - fix: DataStreamDecoder drops tool-call args deltas for an already-closed args stream instead of crashing mid-decode when a text delta interleaves between a tool call's begin and its args ([@Solaris-star](https://github.com/Solaris-star))

- [#5318](https://github.com/assistant-ui/assistant-ui/pull/5318) [`ee87dd9`](https://github.com/assistant-ui/assistant-ui/commit/ee87dd9fef1389165bbfe0019be2a6995b2cfb24) - fix: accept case-insensitive `data:` URL schemes and normalize parsed mime types to lowercase ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.3.30

### Patch Changes

- [#5284](https://github.com/assistant-ui/assistant-ui/pull/5284) [`a8cd1c9`](https://github.com/assistant-ui/assistant-ui/commit/a8cd1c9ff95bae0921cbd7f7930c05be6d6192a0) - fix: addToolCallPart({response}) settles the tool-call part so the stream closes ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.3.29

### Patch Changes

- [#5278](https://github.com/assistant-ui/assistant-ui/pull/5278) [`f78e579`](https://github.com/assistant-ui/assistant-ui/commit/f78e5794d8d9d2f1c815485cb39a56f1072ed795) - fix: PlainTextEncoder emits assistant text only. Reasoning and tool-call argument deltas no longer leak into the output, non-text chunks (result, annotations, data, update-state, tool-call-args-text-finish) are skipped instead of throwing mid-stream, and the incorrect x-vercel-ai-data-stream header is removed from the response headers. ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.3.28

### Patch Changes

- [#5236](https://github.com/assistant-ui/assistant-ui/pull/5236) [`f9c1b0f`](https://github.com/assistant-ui/assistant-ui/commit/f9c1b0fec5ac4cae09c1c9da77f901c0799140ad) - fix: DataStreamChunkDecoder skips blank framing lines and drops colon-less lines with a warning instead of throwing ([@Yonom](https://github.com/Yonom))

- [#5206](https://github.com/assistant-ui/assistant-ui/pull/5206) [`235c17e`](https://github.com/assistant-ui/assistant-ui/commit/235c17e22acae8a643c583905f3bf90955651794) - fix: parse SSEDecoder and data-stream chunk frames with secure-json-parse, matching the transport and UIMessageStream decoders; a malformed or prototype-pollution frame is now dropped with a warning and the stream continues instead of erroring the whole stream ([@rupic-app](https://github.com/apps/rupic-app))

- [#5208](https://github.com/assistant-ui/assistant-ui/pull/5208) [`a0ddc86`](https://github.com/assistant-ui/assistant-ui/commit/a0ddc862b0c506bd791238ebf800868e4836820a) - Adopt `erasableSyntaxOnly`; public enums are now `as const` objects. ([@Yonom](https://github.com/Yonom))

- [#5263](https://github.com/assistant-ui/assistant-ui/pull/5263) [`06f5266`](https://github.com/assistant-ui/assistant-ui/commit/06f5266bf8d7d347020c113c089b199b182a0099) - Same-priority duplicate tool registrations throw again. The `Tool` type gains an optional `overwrite` flag (discouraged escape hatch) that lets a later registration silently replace a same-priority tool of the same name; the flag is stripped from the merged output. ([@Yonom](https://github.com/Yonom))

- [#5200](https://github.com/assistant-ui/assistant-ui/pull/5200) [`d319637`](https://github.com/assistant-ui/assistant-ui/commit/d319637df1297b7aa589a77ff268467270a85386) - fix: parse UIMessageStream frames with secure-json-parse, matching the transport decoder ([@ShobhitPatra](https://github.com/ShobhitPatra))

## 0.3.27

### Patch Changes

- [#5176](https://github.com/assistant-ui/assistant-ui/pull/5176) [`8630186`](https://github.com/assistant-ui/assistant-ui/commit/8630186c86f651bd5e3db9901de14b3feff073ec) - fix: dedupe accumulator drop warnings per instance and drop class ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5106](https://github.com/assistant-ui/assistant-ui/pull/5106) [`446a118`](https://github.com/assistant-ui/assistant-ui/commit/446a1187d38f3ca8ce12b1f0ac739400cb32d63e) - fix: isolate resumable stream observability hook errors ([@Kinfe123](https://github.com/Kinfe123))

- [#5045](https://github.com/assistant-ui/assistant-ui/pull/5045) [`a081656`](https://github.com/assistant-ui/assistant-ui/commit/a0816568bcb0632a67f6e09dc0c90e76cc2b50cc) - fix: prevent assistant stream task settlement from escaping as unhandled rejections ([@Kinfe123](https://github.com/Kinfe123))

- [#5044](https://github.com/assistant-ui/assistant-ui/pull/5044) [`25a5be0`](https://github.com/assistant-ui/assistant-ui/commit/25a5be0c8b7101a382ee7fc31102bdf4fb7ad114) - fix: avoid applying initial gorp stream operations twice ([@Kinfe123](https://github.com/Kinfe123))

  The first decoded chunk now represents its authoritative snapshot as a
  synthetic root `set`; later chunks preserve their incremental operations.
  The deprecated object stream aliases share the same encoder and fix.

- [#5141](https://github.com/assistant-ui/assistant-ui/pull/5141) [`47562fd`](https://github.com/assistant-ui/assistant-ui/commit/47562fd231b35fe41c61b437ff66021f9cf0e554) - fix: clean up abort listeners after frontend tool execution settles ([@Kinfe123](https://github.com/Kinfe123))

- [#5063](https://github.com/assistant-ui/assistant-ui/pull/5063) [`5e4dd9f`](https://github.com/assistant-ui/assistant-ui/commit/5e4dd9fd00161fd79df60821d2b9af0cd7ebcefd) - feat: add GorpStreamDeltaTracker, migrating gorp's delta-tracking (change frames, isChangedAt, getChangedKeys) into GorpStream ([@Yonom](https://github.com/Yonom))

- [#5142](https://github.com/assistant-ui/assistant-ui/pull/5142) [`5da0d93`](https://github.com/assistant-ui/assistant-ui/commit/5da0d93808089b9fca35667ab442dff196de46b8) - fix: guard gorp accumulator path navigation against inherited keys and prototype-polluting path segments ([@Yonom](https://github.com/Yonom))

- [#5064](https://github.com/assistant-ui/assistant-ui/pull/5064) [`85d4976`](https://github.com/assistant-ui/assistant-ui/commit/85d49764ca3585fc553257dafa00a47830727e36) - refactor: consolidate on a single wire protocol name (assistant-transport). Remove the unpublished gorp-shaped exports, expose diff tracking as AssistantTransportDeltaTracker and the state operation type as AssistantTransportStateOperation, and keep the published ObjectStream aliases working as deprecated delegates. ([@Yonom](https://github.com/Yonom))

- [#5061](https://github.com/assistant-ui/assistant-ui/pull/5061) [`5135400`](https://github.com/assistant-ui/assistant-ui/commit/5135400d054297889312b9ae03fe803443ee2fae) - feat: rename ObjectStream to GorpStream (old names remain as deprecated aliases) ([@Yonom](https://github.com/Yonom))

- [#4988](https://github.com/assistant-ui/assistant-ui/pull/4988) [`9a343db`](https://github.com/assistant-ui/assistant-ui/commit/9a343db871ceab7e574bfcec9ab22af0ddaf1841) - fix: guard object stream settlement after cancellation ([@Kinfe123](https://github.com/Kinfe123))

- [#5107](https://github.com/assistant-ui/assistant-ui/pull/5107) [`666aaab`](https://github.com/assistant-ui/assistant-ui/commit/666aaab6ac3a64ec0f58c3ae958186a9880d8764) - fix: prioritize backend tool results over stale argument parse errors ([@Solaris-star](https://github.com/Solaris-star))

- [#5129](https://github.com/assistant-ui/assistant-ui/pull/5129) [`ba948d8`](https://github.com/assistant-ui/assistant-ui/commit/ba948d8192b8c4bf12cbe60ece4d0f2d11506aa6) - fix: cancel polyfilled async iterators when consumers stop early ([@Kinfe123](https://github.com/Kinfe123))

- [#5152](https://github.com/assistant-ui/assistant-ui/pull/5152) [`44aac58`](https://github.com/assistant-ui/assistant-ui/commit/44aac5834cff3a4f985b3b0aefe31c8b7951732f) - fix: validate assistant-transport chunk shape at the decode boundary and bounds-check accumulator part paths ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5172](https://github.com/assistant-ui/assistant-ui/pull/5172) [`9402648`](https://github.com/assistant-ui/assistant-ui/commit/94026488709d1fcc4ed446f39e2dcb78f9eb1daf) - fix: validate per-type required fields at the assistant-transport decode boundary and drop malformed chunks in the accumulator instead of aborting the response; an unsupported part-start now inserts an empty reasoning placeholder to keep later part indices aligned ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5155](https://github.com/assistant-ui/assistant-ui/pull/5155) [`4651ea5`](https://github.com/assistant-ui/assistant-ui/commit/4651ea5b003bcd56d82e0bb3de16f918d6722906) - fix: drop malformed UIMessageStream frames at the decode boundary and fix tool-result closing the active args stream ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#5174](https://github.com/assistant-ui/assistant-ui/pull/5174) [`2bc6798`](https://github.com/assistant-ui/assistant-ui/commit/2bc6798346378fd6c1f8b7e8423fda162d7f3a27) - fix: only record firstTokenTime when a text-delta actually mutates a part ([@rupic-app](https://github.com/apps/rupic-app))

## 0.3.26

### Patch Changes

- [#4883](https://github.com/assistant-ui/assistant-ui/pull/4883) [`43b8ce8`](https://github.com/assistant-ui/assistant-ui/commit/43b8ce862520e1f53d837407c5fcd7106c9ffd7c) - fix: accept parameterized event-stream content types ([@Kinfe123](https://github.com/Kinfe123))

- [#4949](https://github.com/assistant-ui/assistant-ui/pull/4949) [`1e926b6`](https://github.com/assistant-ui/assistant-ui/commit/1e926b68a8f61d5d099a53c89ad25b168872b853) - refactor: back the internal SSE pipelines with the shared SSEEventDecoder ([@okisdev](https://github.com/okisdev))

- [#4880](https://github.com/assistant-ui/assistant-ui/pull/4880) [`d6c7571`](https://github.com/assistant-ui/assistant-ui/commit/d6c757149df4cc66aa3261a3bd3beb041cac6c49) - feat: export a spec-complete SSE event decoder from assistant-stream/utils ([@okisdev](https://github.com/okisdev))

- [#4876](https://github.com/assistant-ui/assistant-ui/pull/4876) [`4d7a447`](https://github.com/assistant-ui/assistant-ui/commit/4d7a4479b2dd673e3f5a356c4dd763f3aa72053d) - fix: parse all standard SSE line endings ([@Kinfe123](https://github.com/Kinfe123))

- [#4875](https://github.com/assistant-ui/assistant-ui/pull/4875) [`ca751f4`](https://github.com/assistant-ui/assistant-ui/commit/ca751f41905a82e9b1622d100af62b8b31314a5c) - fix: discard unterminated SSE frames ([@Kinfe123](https://github.com/Kinfe123))

- [#4755](https://github.com/assistant-ui/assistant-ui/pull/4755) [`38bf104`](https://github.com/assistant-ui/assistant-ui/commit/38bf1045406da7eff1b9c5847e4e7db96d327c2c) - feat: detect data stream protocol from response headers ([@Kinfe123](https://github.com/Kinfe123))

- [#4854](https://github.com/assistant-ui/assistant-ui/pull/4854) [`19b2a00`](https://github.com/assistant-ui/assistant-ui/commit/19b2a00add7f1900bc3fed579759400fc241747c) - fix: accept the AI SDK v5+ `delta` text chunks, `source-url`, flat `file`, and bare lifecycle chunks in UIMessageStreamDecoder ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4746](https://github.com/assistant-ui/assistant-ui/pull/4746) [`0686f4e`](https://github.com/assistant-ui/assistant-ui/commit/0686f4e6b8ee5f6e17c968997ef11622ef8f9c98) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4955](https://github.com/assistant-ui/assistant-ui/pull/4955) [`c2d2271`](https://github.com/assistant-ui/assistant-ui/commit/c2d2271b9709c235da18036a0edd5283ce279916) - refactor: remove the dead is-json copy ([@ShobhitPatra](https://github.com/ShobhitPatra))

- [#4842](https://github.com/assistant-ui/assistant-ui/pull/4842) [`84e8ddf`](https://github.com/assistant-ui/assistant-ui/commit/84e8ddf548d808d74d84b6be5a8ed28642baad3d) - feat: optional code and severity metadata on error chunks ([@okisdev](https://github.com/okisdev))

- [#4887](https://github.com/assistant-ui/assistant-ui/pull/4887) [`d03e5cf`](https://github.com/assistant-ui/assistant-ui/commit/d03e5cf0e6efada832503fedc565a1fb8f14676a) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

- [#4815](https://github.com/assistant-ui/assistant-ui/pull/4815) [`5325f09`](https://github.com/assistant-ui/assistant-ui/commit/5325f0985768b750b050cf07f592fdfed34eccac) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.3.25

### Patch Changes

- [#4687](https://github.com/assistant-ui/assistant-ui/pull/4687) [`f833bc1`](https://github.com/assistant-ui/assistant-ui/commit/f833bc118b49641f3f6e0ab22bcfc63bf0a04408) - feat: support server-side MCP connection timeouts ([@Kinfe123](https://github.com/Kinfe123))

## 0.3.24

### Patch Changes

- [#4517](https://github.com/assistant-ui/assistant-ui/pull/4517) [`cefcf27`](https://github.com/assistant-ui/assistant-ui/commit/cefcf27b4b53ceafef18e469644d51797c11c8ff) - chore: update dependencies ([@okisdev](https://github.com/okisdev))

## 0.3.23

### Patch Changes

- [#4393](https://github.com/assistant-ui/assistant-ui/pull/4393) [`434bba5`](https://github.com/assistant-ui/assistant-ui/commit/434bba5f7c59ab7cf6f1c78a8898fd4d3addb12d) - fix: resolve typecheck regressions ([@Yonom](https://github.com/Yonom))

## 0.3.22

### Patch Changes

- [#4379](https://github.com/assistant-ui/assistant-ui/pull/4379) [`94cc028`](https://github.com/assistant-ui/assistant-ui/commit/94cc02875b4e813e1af7020709511bb5f61e6067) - feat: per-tool-call timing and stall detection. `ToolCallMessagePart` gains a `timing` field (`{ startedAt, completedAt? }` in epoch ms), auto-populated by the assistant-stream accumulator at part start and result, and accepted on `ThreadMessageLike` for external-store hosts. New `useToolCallElapsed()` hook returns the call's elapsed milliseconds, ticking once per second while running; `unstable_useMessageStallDetection({ thresholdMs })` reports mid-run output stalls by watching a message content fingerprint. The kit `ToolFallback` trigger renders the duration when timing is present. ([@okisdev](https://github.com/okisdev))

## 0.3.21

### Patch Changes

- [#4306](https://github.com/assistant-ui/assistant-ui/pull/4306) [`15878d8`](https://github.com/assistant-ui/assistant-ui/commit/15878d8114edbbb82c2a467cf811478e5f4e08bc) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.20

### Patch Changes

- [#4163](https://github.com/assistant-ui/assistant-ui/pull/4163) [`cba2b42`](https://github.com/assistant-ui/assistant-ui/commit/cba2b42c26083e730ae07194186ab4473f9f4cf3) - fix(assistant-stream): resolve `argsReader.get()` to `undefined` once args close ([@Yonom](https://github.com/Yonom))

  Awaiting an optional arg that the model never produced (`reader.args.get("optional")`) previously hung forever, because the args stream was never closed and pending handles were never settled. The reader now closes when args streaming finishes, resolving outstanding `get()` calls to `undefined` for absent fields and closing open `streamValues`/`streamText`/`forEach` streams.

- [#4226](https://github.com/assistant-ui/assistant-ui/pull/4226) [`58f80e0`](https://github.com/assistant-ui/assistant-ui/commit/58f80e09b51a9d025403f8692c3f41adc6d403e0) - fix: avoid uploading backend-default schemas for use-generative frontend and human tools ([@Yonom](https://github.com/Yonom))

- [#4212](https://github.com/assistant-ui/assistant-ui/pull/4212) [`5fe118d`](https://github.com/assistant-ui/assistant-ui/commit/5fe118d6e61fd661859ee0d6b5ef10a370992a84) - feat: add MCP server support to generative toolkits ([@Yonom](https://github.com/Yonom))

- [#4213](https://github.com/assistant-ui/assistant-ui/pull/4213) [`dcd5897`](https://github.com/assistant-ui/assistant-ui/commit/dcd5897f6dd6ca6bfe6978c3c03371e070965eab) - feat: add provider-executed tool support to generative toolkits ([@Yonom](https://github.com/Yonom))

- [#4236](https://github.com/assistant-ui/assistant-ui/pull/4236) [`ae54c55`](https://github.com/assistant-ui/assistant-ui/commit/ae54c55c8c8b0f9e9ef455ced1498f37d998c6cb) - feat: add `stubTool()` and experimental `useAuiToolOverrides()` for locally executed generative toolkit tools ([@Yonom](https://github.com/Yonom))

## 0.3.19

### Patch Changes

- [#4176](https://github.com/assistant-ui/assistant-ui/pull/4176) [`27ae936`](https://github.com/assistant-ui/assistant-ui/commit/27ae936dec6dc5d05d21fd892af0a8e1db61928e) - feat: add the `ToolkitDeclaration` / `ToolkitDeclarationDefinition` types for authoring a toolkit permissively (a backend tool may declare `description`/`parameters`/`execute`); the canonical `Toolkit` keeps those fields erased. Author with `defineToolkit()` from `@assistant-ui/react`, which the `"use generative"` compiler strips per build. ([@Yonom](https://github.com/Yonom))

## 0.3.18

### Patch Changes

- [#4172](https://github.com/assistant-ui/assistant-ui/pull/4172) [`1315789`](https://github.com/assistant-ui/assistant-ui/commit/13157895e4d69ad4266d6ab278edfc2e3ea1de92) - feat: add the `ToolkitDeclaration` / `ToolkitDeclarationDefinition` types for authoring a toolkit permissively (a backend tool may declare `description`/`parameters`/`execute`); the canonical `Toolkit` keeps those fields erased. Author with `defineToolkit()` from `@assistant-ui/next`, which the `"use generative"` compiler strips per build. ([@Yonom](https://github.com/Yonom))

- [#4151](https://github.com/assistant-ui/assistant-ui/pull/4151) [`299d448`](https://github.com/assistant-ui/assistant-ui/commit/299d4488c8a5bbec0679680866f5975055fe71b3) - chore: drop stale `biome-ignore` pragmas now that the repo lints with oxlint ([@okisdev](https://github.com/okisdev))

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

## 0.3.17

### Patch Changes

- [#4116](https://github.com/assistant-ui/assistant-ui/pull/4116) [`d4f1db4`](https://github.com/assistant-ui/assistant-ui/commit/d4f1db428b1a1fe5c122150e1e366a377e9adb5f) - fix: preserve parentId on streamed text and reasoning parts ([@ShobhitPatra](https://github.com/ShobhitPatra))

  `AssistantStreamController` dropped `parentId` for text/reasoning parts written through a `withParentId(...)` controller: `addTextPart`/`addReasoningPart` never attached it, and `appendText`/`appendReasoning` reused the open append part across a `parentId` change. This silently merged parts and broke the `AuiTextDelta`/`AuiReasoningDelta` data-stream round trip (including the decoder's own `withParentId(...).appendText(...)` path).

## 0.3.16

### Patch Changes

- [#4096](https://github.com/assistant-ui/assistant-ui/pull/4096) [`13a12c4`](https://github.com/assistant-ui/assistant-ui/commit/13a12c46c94f7e5e62af02692cf3479fff48bd02) - docs(assistant-stream): fix README usage example and clarify wire-format pairing ([@okisdev](https://github.com/okisdev))

  the README Usage snippet was calling `controller.appendText()` with no arguments and treating the return value as a writer, but `AssistantStreamController.appendText` has signature `(textDelta: string): void`. copy-pasting the old snippet threw `TypeError: Cannot read properties of undefined (reading 'append')` at the first `text.append(...)` call. switched the example to the actual API.

  also added a short note that `createAssistantStreamResponse` returns a standard Web `Response` (drops into Next.js / Hono / Bun / Deno / Cloudflare Workers; Express and Fastify need a small adapter), and that the emitted bytes are the data stream wire format. on the frontend pair it with `useDataStreamRuntime({ api, protocol: "data-stream" })`; the default `protocol: "ui-message-stream"` expects AI SDK v6's SSE-based UI message stream format and will throw `Stream ended abruptly without receiving [DONE] marker` against this output.

- [#4085](https://github.com/assistant-ui/assistant-ui/pull/4085) [`01244a5`](https://github.com/assistant-ui/assistant-ui/commit/01244a56026ee92bd4e49cb985136f9eb6d45154) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.15

### Patch Changes

- [#4023](https://github.com/assistant-ui/assistant-ui/pull/4023) [`94548fa`](https://github.com/assistant-ui/assistant-ui/commit/94548fa8d587962d8ab0338a9609a9ff21240c33) - docs: add JSDoc for assistant stream tool definitions ([@AVGVSTVS96](https://github.com/AVGVSTVS96))

## 0.3.14

### Patch Changes

- [#3979](https://github.com/assistant-ui/assistant-ui/pull/3979) [`9ecda1d`](https://github.com/assistant-ui/assistant-ui/commit/9ecda1dfdd96f2c638e7b51cc951319ccacd06c9) - feat(assistant-stream): add resumable stream primitives ([@okisdev](https://github.com/okisdev))

  new `assistant-stream/resumable` entrypoint for persisting an in-flight `AssistantStream` and replaying it after a disconnect or reload.

  `createResumableStreamContext({ store, ttlMs?, waitUntil?, onAcquire?, onAppend?, onFinalize?, onError? })` returns `{ run, resume, requireResume, status, delete }`.

  `createResumableAssistantStreamResponse` and `createResumeAssistantStreamResponse` bridge `AssistantStreamController` callbacks to any `AssistantStreamEncoder`.

  `createInMemoryResumableStreamStore` covers dev and tests; Redis adapters live at `assistant-stream/resumable/redis` and `assistant-stream/resumable/ioredis` (peer deps), with pipelined appends and binary chunk values.

  typed errors via `ResumableStreamError` with codes `"missing" | "exists" | "finalized" | "invalid-id"`.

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

## 0.3.13

### Patch Changes

- [#3962](https://github.com/assistant-ui/assistant-ui/pull/3962) [`b090acb`](https://github.com/assistant-ui/assistant-ui/commit/b090acb98f6bf3579aab4efedddaff83a0b54c94) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.12

### Patch Changes

- [#3876](https://github.com/assistant-ui/assistant-ui/pull/3876) [`ce865bc`](https://github.com/assistant-ui/assistant-ui/commit/ce865bc46af996d53f89e18068139d4d38546ca6) - chore: update dependencies ([@Yonom](https://github.com/Yonom))

## 0.3.11

### Patch Changes

- c988db8: chore: update dependencies

## 0.3.10

### Patch Changes

- 2c5cd97: fix(assistant-stream): handle CRLF line endings in LineDecoderStream

## 0.3.9

### Patch Changes

- dffb6b4: feat: add data part type to streaming pipeline

  Add DataPart as a new streamable content part type, enabling AI to send structured named data that renders via makeAssistantDataUI. Includes appendData() controller method and DataStream serialization support.

- 9103282: fix: resolve biome lint warnings (optional chaining, unused suppressions)
- bdce66f: chore: update dependencies
- 209ae81: chore: remove aui-source export condition from package.json exports

## 0.3.8

### Patch Changes

- 3227e71: feat: add `toPartialJSONSchema` utility for making JSON Schema properties optional
- 52403c3: chore: update dependencies

## 0.3.7

### Patch Changes

- 736344c: chore: update dependencies

## 0.3.6

### Patch Changes

- 427ffaa: refactor: drop all barrel files
- 349f3c7: chore: update deps
- 02614aa: feat: add multi-agent support
  - `ReadonlyThreadProvider` and `MessagePartPrimitive.Messages` for rendering sub-agent messages
  - `assistant-stream`: add `messages` field to `tool-result` chunks, `ToolResponseLike`, and `ToolCallPart` types, enabling sub-agent messages to flow through the streaming protocol

## 0.3.5

### Patch Changes

- 2828b67: fix(assistant-stream): throw a clear error when a Standard Schema (e.g. Zod v3) cannot be converted to JSON Schema, instead of silently passing through invalid data. Also add support for `~standard.jsonSchema.input()` conversion path.

## 0.3.4

### Patch Changes

- 36ef3a2: chore: update dependencies

## 0.3.3

### Patch Changes

- 61b54e9: Add message timing metadata: `AssistantMessageTiming` type, automatic timing tracking in `AssistantMessageAccumulator`, `MessageTiming` type, `useMessageTiming()` hook, and client-side streaming timing for AI SDK runtime.
- 93910bd: Rename .tsx files to .ts where no JSX syntax is used

## 0.3.2

### Patch Changes

- a088518: chore: update dependencies

## 0.3.1

### Patch Changes

- d45b893: chore: update dependencies

## 0.3.0

### Minor Changes

- acbaf07: feat: add framework-agnostic `toToolsJSONSchema` and `toGenericMessages` utilities to `assistant-stream`

## 0.2.48

### Patch Changes

- 605d825: chore: update dependencies

## 0.2.47

### Patch Changes

- 3719567: chore: update deps

## 0.2.46

### Patch Changes

- 57bd207: chore: update dependencies
- cce009d: chore: use tsc for building packages

## 0.2.45

### Patch Changes

- e8ea57b: chore: update deps

## 0.2.44

### Patch Changes

- 89aec17: feat: AI SDK frontend tool execution cancellation support
  fix: AI SDK isRunning status when running frontend tools

## 0.2.43

### Patch Changes

- 01c31fe: chore: update dependencies

## 0.2.42

### Patch Changes

- ec662cd: chore: update dependencies

## 0.2.41

### Patch Changes

- 2c33091: chore: update deps

## 0.2.40

### Patch Changes

- ef58020: feat(assistant-stream): parallel tool calling

## 0.2.39

### Patch Changes

- 2fc7e99: chore: update deps

## 0.2.38

### Patch Changes

- 2fc5c3d: feat: AssistantTransport wire format

## 0.2.37

### Patch Changes

- 953db24: chore: update deps

## 0.2.36

### Patch Changes

- chore: update deps

## 0.2.35

### Patch Changes

- 7c5943b: fix: detect duplicate tool calls in data stream

## 0.2.34

### Patch Changes

- e6a46e4: chore: update deps

## 0.2.33

### Patch Changes

- 3caad00: refactor: rename interrupt -> human for tool input handling

## 0.2.32

### Patch Changes

- e81784b: feat: Tool Call interrupt() resume() API

## 0.2.31

### Patch Changes

- c0f5003: fix(stream): always use async to flush controller appends

## 0.2.30

### Patch Changes

- 8812f86: chore: update deps

## 0.2.29

### Patch Changes

- d19ebab: feat(assistant-transport): surface stream errors to caller

## 0.2.28

### Patch Changes

- feat: throttle only on stream resume

## 0.2.27

### Patch Changes

- fix: make accumulator throttling smoother

## 0.2.26

### Patch Changes

- 0f21c70: feat: throttle AssistantMessageAccumulator emits

## 0.2.25

### Patch Changes

- 2e7a10f: feat: createInitialMessage unstable_state support
  feat: export AssistantMetaTransformStream

## 0.2.24

### Patch Changes

- cf26771: feat: export AssistantTransformStream API

## 0.2.23

### Patch Changes

- 12e0a77: chore: update deps

## 0.2.22

### Patch Changes

- 0f063e0: chore: update dependencies

## 0.2.21

### Patch Changes

- fix: race condition in RunController when using parentIds

## 0.2.20

### Patch Changes

- f23fdb6: feat: add parent ID grouping for message parts

## 0.2.19

### Patch Changes

- 20a4649: fix: preserve message error statuses, avoid being overwritten by finish chunks
- 9793e64: fix: if tool calls have no argsText, assume empty object instead of crashing

## 0.2.18

### Patch Changes

- 65b3ff1: chore: update deps

## 0.2.17

### Patch Changes

- 644abb8: chore: update deps

## 0.2.16

### Patch Changes

- de00319: fix: add assistant-stream/utils subpath import workaround

## 0.2.15

### Patch Changes

- 51b8493: feat: add missing exports

## 0.2.14

### Patch Changes

- 52e18bc: feat: ToolResponseLike

## 0.2.13

### Patch Changes

- fix: Last is not a partial call attempt 3

## 0.2.12

### Patch Changes

- fix: add another workaround for Last is not a partial call

## 0.2.11

### Patch Changes

- fix: Last is not a partial call error

## 0.2.10

### Patch Changes

- chore: update deps

## 0.2.9

### Patch Changes

- fix: PlainTextEncoder should ignore part-start/finish

## 0.2.8

### Patch Changes

- fix: close argsTextController when setResponse is called

## 0.2.7

### Patch Changes

- 5cb9598: feat(assistant-stream): ObjectStream

## 0.2.6

### Patch Changes

- 0809c9f: feat: add missing exports from 'assistant-stream'

## 0.2.5

### Patch Changes

- c4c60cf: fix: server-side tool results should be forwarded to StreamCallController
- 73a6ff1: feat: Tool.type

## 0.2.4

### Patch Changes

- 98a680e: chore: update deps

## 0.2.3

### Patch Changes

- 30ae924: fix: disabled tools should still execute if invoked

## 0.2.2

### Patch Changes

- fix: ESM without bundler compat

## 0.2.1

### Patch Changes

- fix: correctly include Typescript declarations

## 0.2.0

### Patch Changes

- 557c3f7: build: drop CJS builds

## 0.1.8

### Patch Changes

- fix: types in ESM

## 0.1.7

### Patch Changes

- 51104f0: feat: ship declarationMaps

## 0.1.6

### Patch Changes

- feat: export AssistantStreamController

## 0.1.5

### Patch Changes

- 2e4a7c1: fix: correctly forward tool result from data stream

## 0.1.4

### Patch Changes

- 62c2af7: feat: tool.streamCall API
- b9c731a: chore: update dependencies

## 0.1.3

### Patch Changes

- c0c9422: feat: useToolArgsFieldStatus

## 0.1.2

### Patch Changes

- chore: update deps

## 0.1.1

### Patch Changes

- fix: throw error when LineDecoderStream ends with incomplete line instead of emitting it

## 0.1.0

### Patch Changes

- 1f65c94: fix: ToolResponse instanceof check via named symbol
- 8df35f6: feat: fix duplicate tool calls appearing from ai-sdk
- 476cbfb: fix: make text-delta support reasoning part type

## 0.0.32

### Patch Changes

- 545a17c: fix: do not crash on tool call with empty argsText

## 0.0.31

### Patch Changes

- 93c3eb4: fix: drop ToolResponseBrand

## 0.0.30

### Patch Changes

- a22bc7a: refactor: merge setResult and setArtifact to setResponse
- 39aecd7: chore: update dependencies

## 0.0.29

### Patch Changes

- feat: expose assitant-stream ToolResponse API

## 0.0.28

### Patch Changes

- 40579cd: feat: ToolResponse support

## 0.0.27

### Patch Changes

- fix: assistant-stream appendText must only append to the very last part

## 0.0.26

### Patch Changes

- c4d7b29: feat: tool call artifacts

## 0.0.25

### Patch Changes

- fix: frontend tool call enqueue bug

## 0.0.24

### Patch Changes

- chore: bump assistant-stream

## 0.0.23

### Patch Changes

- 439ae67: fix: properly emit tool-call args-text finish

## 0.0.22

### Patch Changes

- b07603d: feat: assistant-stream rewrite

## 0.0.21

### Patch Changes

- fix: pin nanoid version for CJS compat

## 0.0.20

### Patch Changes

- 7f7ab5e: refactor: assitant-stream API

## 0.0.19

### Patch Changes

- 72e66db: chore: update dependencies

## 0.0.18

### Patch Changes

- b44a7ad: feat: error message part
- 22272e6: chore: update dependencies

## 0.0.17

### Patch Changes

- 70ccbe6: feat: AssistantMessageStream

## 0.0.16

### Patch Changes

- 345f3d5: chore: update dependencies

## 0.0.15

### Patch Changes

- 4c2bf58: chore: update dependencies

## 0.0.14

### Patch Changes

- 982a6a2: chore: update dependencies

## 0.0.13

### Patch Changes

- ec3b8cc: chore: update dependencies

## 0.0.12

### Patch Changes

- ignore unsupported data stream parts

## 0.0.11

### Patch Changes

- 4c54273: chore: update dependencies

## 0.0.10

### Patch Changes

- interop with module resolution node

## 0.0.8

### Patch Changes

- 2112ce8: chore: update dependencies

## 0.0.7

### Patch Changes

- 933b8c0: chore: update deps

## 0.0.6

### Patch Changes

- c59d8b5: chore: update dependencies

## 0.0.5

### Patch Changes

- 1ada091: chore: update deps

## 0.0.4

### Patch Changes

- ff5b86c: chore: update deps

## 0.0.3

### Patch Changes

- d2375cd: build: disable bundling in UI package releases

## 0.0.1

### Patch Changes

- fb32e61: chore: update deps

## 0.0.0

### Patch Changes

- fb46305: chore: update dependencies
