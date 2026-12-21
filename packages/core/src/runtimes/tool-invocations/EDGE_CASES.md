# `ToolInvocationTracker` — known state-transition edge cases

This document captures the non-trivial state transitions the tracker may
observe via `setState(snapshot)` and what the current behavior is.

## Hard contract

> **`streamCall` (and `execute`) fires exactly once per logical
> `toolCallId`.** No matter how the host's snapshot mutates after that
> first observation — args regress, args change after first completion,
> result is replaced, result is cleared, key order shuffles — the tracker
> never invokes the host's tool callback a second time.
>
> `reset()` starts a new execution boundary, and so does the single
> pipeline restart after a stream failure (F.4). A reused `toolCallId` in
> the next boundary gets a new execution identity and may fire once there.
>
> There is one relaxation, and it applies to `streamCall` alone. When the
> snapshot replaces a call's args before the call has been handed to
> `execute`, the call is begun again with the replaced args at handover
> (A.2): `streamCall` fires a second time, `execute` still fires once.

This guarantees host-side side effects (the typical reason `streamCall` /
`execute` exists at all) can't double-run. The cost: post-completion
mutations are not surfaced to the host through the tool callback.
Consumers that need to observe them will opt into the planned
`reader.events()` API.

The tracker also never throws. Every public method that observes runtime
state (`setState`, `reset`, `abort`, `resume`) wraps its work in
try/catch and logs to `console.error`. The tracker is built into the hot
message-processing path; a malformed snapshot must never crash the host
runtime.

## A. Tool changes shape after first observation

### A.1. Args grow (normal streaming case)
Each snapshot's `argsText` is a longer prefix of the previous. The
tracker appends the delta into the active controller's `argsText`
stream. No re-fire.

### A.2. Args regress mid-stream (snapshot regression)
A later snapshot's `argsText` is shorter than what we already streamed,
or otherwise *not* a prefix of it. Under the exactly-once contract, the
tracker does **not** restart the stream. The controller keeps whatever
prefix already streamed. The regression is logged in non-prod. The
host's view diverges from the snapshot until `reader.events()` ships.

Subsequent snapshots that *are* prefixes of the new (regressed) snapshot
also won't be appended, because `entry.argsText` still points at the
pre-regression value used for delta calculation.

The args stream closes only when the controller's *streamed* content
(`entry.argsText`) is complete, not when a later snapshot is. A divergent
snapshot can be complete while the controller still holds an incomplete
stale prefix; closing on the snapshot would parse that stale prefix and
auto-submit a bogus parse-error result (resuming the host graph and
abandoning a pending interrupt). Gating the close on the streamed content
leaves the stream open until the prefix itself completes, so no stale
parse runs and no error result is fabricated from divergent args.

Nor does the stream close on a streamed prefix that is complete but that the
snapshot has replaced, except when a result arrived or `execute` is skipped.
Closing is what hands the streamed args to `execute`, and those are args the
snapshot no longer shows: for example the args a held call (A.9) was proposed
with, after a reviewer edited them and before the graph released the call.

Instead, a replaced call is begun again at handover, and that holds whether
the stale prefix was complete or incomplete. `execute` receives nothing while
the args stream is open, so the guarantee against double side effects is
independent of what was streamed. When the snapshot's args are complete and
the call would be handed over (A.10), the tracker opens a new part under the
same `toolCallId`, feeds it the snapshot's args, and never closes the old
part, so nothing executes from the old one. `streamCall` fires for the new
part and `execute` runs once, with the args the snapshot shows. If the old
part's `streamCall` left a `human()` request pending, that request is
rejected as in A.4. A call that has a result, or whose `execute` is skipped
(A.8, A.9, A.11), is not begun again.

### A.3. Args complete then equivalent-JSON key reorder
Both old and new `argsText` parse to equivalent JSON values (e.g. keys
reordered by the backend). The tracker updates its tracked `argsText`
silently. No re-fire.

### A.4. Args complete then change to non-equivalent value
The tracker does **not** restart the stream and does **not** invoke
`streamCall` a second time. Logs the divergence in non-prod. The host's
existing `streamCall` keeps its original args view.

The tracked `argsText` advances to the new value, so a snapshot that
re-observes the same change logs once rather than on every rebuild. This
is safe only because the stream is already closed; A.2 must keep the
pre-regression value, since it still drives delta calculation. It also
means a demoted entry (F.4) carries the changed text, so a pipeline
restart no longer promotes it and re-fires `streamCall` for a change the
host's original args view already excluded.

A pending `human()` request on the call is rejected with an error. The
execution still holds the original args, so an answer given while the UI
shows the new ones would authorize args the user did not see.

### A.5. First resolution (a final `result` becomes defined)
The tracker calls `setResponse` on the active controller and closes it.
The backend result is emitted before the args stream closes, so a stale
args parse failure cannot replace it. `reader.response.get()` resolves.
If the tool also had a frontend `execute`, the executor is short-circuited
via the entry's per-execution skip marker. Single fire.

### A.6. Previously-resolved tool's `result` is replaced
Silently ignored. A restored entry with a result remains historical even when a live snapshot reserializes its `argsText` or replaces its result. For active entries, `entry.hasResult` short-circuits both the re-`setResponse` path and the downstream result-chunk handler. The host sees only the first result.

### A.7. Previously-resolved tool loses its `result` (back to undefined)
Silently ignored. The entry stays in the resolved phase internally.

### A.8. Tool call carries a provider `approval`
The entry is marked `skipExecute`, exactly like a call observed with
a `result`, whether the gate is present when the call is first observed
or lands on an already-active entry. A gate belongs to the provider:
`approved === true` means the provider is producing the result, `false`
means it records the denial, so the frontend `execute` never fires for
that `toolCallId` once the gate is present. `streamCall` still fires
once and the backend result flows through A.5 when it lands.

If the gate lands after the args stream has closed but before an
in-flight `execute` resolves, the execute runs to completion (its side
effects happen) but its result chunk is dropped: `onResult` never fires,
and the `executing` status, plus any `human()` interrupt the execution
parked, stays up until the promise settles. Only a gate that lands after
the result chunk has already been emitted is fully too late.

A call the adapter reports as client-owned reaches that window while the
run is still open; a call whose ownership is unknown reaches it when the
run settles before the gate arrives (A.10). Either way the client was
meant to run it, so nothing but the gate's arrival says otherwise and the
gate is late by construction.

### A.9. Adapter reports the tool call as provider-owned
An initial `true` ownership answer marks the call client-owned and is retained. An initial `false` answer on a running snapshot (`isRunning: true`) marks the entry `skipExecute`, exactly like a call observed with a `result`. That provider-owned decision is permanent. A later snapshot cannot revoke retained ownership and drop the result of an execution already in flight. `streamCall` still fires once, as under A.8; only the wrapped `execute` and its result chunk are withheld for a provider-owned call.

An initial `undefined` defers ownership. A `false` answer on a settled snapshot (`isRunning: false`) also defers ownership, whether read when the entry is created or on a later check. It keeps `ownershipDeferred` set and the args stream open, without setting `skipExecute` or warning. The predicate is asked again on every later settled snapshot until `undefined` clears the deferral and allows normal client execution, or `true` clears the deferral and marks the call `clientOwned`. A call that already has a result only clears the deferral, without asking the predicate again or executing locally. These checks precede execution and cannot revoke ownership an execution already relies on.

Outside production, a call classified as provider-owned when first observed on a running snapshot whose name resolves to a tool with an `execute` logs a `console.warn`. The provider answers that call, so the registered `execute` would never run and the skip is otherwise silent. A call held by a settled-time `false` answer does not warn, because the provider may release it after resume.

The predicate is also what licenses running a frontend tool before the provider's run ends, so an adapter that supplies it keeps the overlap between a client tool's work and the run tail (A.10).

A part marked `providerExecuted` sets `skipExecute` on every snapshot that carries it, whatever the predicate answers, so the frontend `execute` never runs for it, even when the run ends before a result arrives. The mark does not change ownership: a predicate `true` answer still marks the call `clientOwned`, so its args stream closes once they parse, and an unanswered call still waits for the run to settle (A.10). As with a provider-owned answer, `streamCall` still fires.

### A.10. Args complete while the provider's run is still open
Closing the args stream hands the call to the client executor, so it may
only happen once the provider can no longer speak about that call. A
provider may still answer the call (A.5) or gate it (A.8) one or more
snapshots after its arguments complete, and a protocol can carry the
outcome no earlier: AG-UI projects an interrupt only from `RUN_FINISHED`.
The run ending is the only universal signal, so a call whose ownership is unknown closes when the snapshot's `isRunning` goes false and the settled ownership check releases it (A.9), unless the run ended in an error (A.13). A deferred call held by a `false` answer keeps its args stream open across settled snapshots until the predicate releases it or a result arrives.

`ExternalStoreThreadRuntimeCore` feeds the tracker `store.isRunning || _hasExecutingTools(store)`, so that condition also covers a client tool mid-`execute`. The `executing` status outlives `execute`: when the stream enqueues a result chunk, `_onExecutionEnd` leaves the status up and `_handleResultChunk` clears it once the chunk is handled; when the stream drops the result (e.g. `step-reset`, `Promise<undefined>`, or a closed stream), `_onExecutionEnd` clears the status immediately. A host that holds work on that condition, such as a message queue, therefore holds it until the result is in. A pipeline that dies clears every status still waiting on a chunk, and an execution that ends on a dead pipeline clears at `_onExecutionEnd`. An unknown-ownership sibling waits while a client-owned call is executing. An execution parked on `human()` reports `interrupt` rather than `executing`, which `_hasExecutingTools` does not count.

That holds even when `execute` opens with `await human()`. The stream
fires `onExecutionStart` only after `execute` returns, because until then
it cannot tell a frontend tool from one without an `execute`, so by the
time the callback runs the body has already parked its resolver and set
`interrupt`. `_onExecutionStart` still registers the execution for
`_onExecutionEnd` but leaves the status alone when this execution's own
request is pending. The check is keyed on the request's execution id,
not on the status map: a pipeline restart (F.4) clears `_executing` and
abandoned execution statuses while preserving pending human-input statuses.
A stale `interrupt` must not stop the fresh execution from reporting
`executing` (#6763).

A call the adapter reports as client-owned (A.9) closes as soon as its
arguments parse, because the adapter has already said the provider will
not answer it. Ownership says who answers a call, not whether it is
gated, so a gate on such a call is still late and A.8 governs it
(#6677).

### A.11. The turn is discarded before a call's `execute` starts
`abort({ discardPending: true })` records each active entry with no result whose `execute` has not started in `_discardedToolCallIds`, then marks it `skipExecute` and `discarded`. The `discarded` marker prevents a `streamCall` that has not started from firing; `skipExecute` prevents `execute`. A call whose `execute` already started keeps its result.

The abort signal alone does not cover these. A call waiting on the run to settle (A.10) has not reached the executor, so there is nothing to signal, and `abort()` installs a fresh `AbortController` before the settled snapshot arrives; without the record, cancelling a run would start the call it was meant to stop. The same holds for a call whose args closed in the tick the turn was discarded: the executor calls `execute` only after `abort()` has installed the fresh controller.

For a call the tracker has not observed yet, `ExternalStoreThreadRuntimeCore` attributes calls to the cancelled turn's assistant message and supplies their ids in each snapshot's `discardedToolCallIds`. The tracker decides at first sight: a named call starts with both `discarded` and `skipExecute`, even if that first snapshot already carries its final result. A later snapshot cannot change the entry's decision. This keeps a late cancelled call suppressed while an unmarked call in the replacement turn can run.

`discardPending` is the caller's claim that the turn is over, not that it is being interrupted, so only the three callers that end it pass it: a new turn starting, a reload, and `cancelRun`. `deleteMessage` does not: its `setMessages` fallback aborts while the provider run continues, and discarding there would strand that run's remaining calls result-less, while its `onDelete` path never aborts at all. `reset()` clears entries and recorded ids before aborting because it opens a new execution boundary.

The tracker remembers a discarded unresolved id across entry rebuilds because a later snapshot does not carry the entry's discard marker. It forgets the id when a live snapshot carries a final result, bounding the set to open calls; an existing entry still retains its decision. A call that is discarded, answered, and then loses its result (A.7) across a pipeline restart remains governed by A.7 rather than keeping every answered id for the tracker's lifetime.

Host-provided run ids close the gap for a cancelled message that arrives after a replacement starts under the same parent: `activeRunId` identifies the cancelled run at Stop, and assistant `metadata.runId` attributes its late calls even after the parent rule closes. Run ids only add discards; every other assistant message still uses the message and parent rules. This also covers a run id first published after Stop and a message already in the cancelled scope. Starting a replacement closes the parent rule, so its calls remain active unless they carry a cancelled run id. The parent-order limit still applies when a late message arrives after a newer user message.

### A.12. An interim result (`isPreliminary`)
A result flagged `isPreliminary` marks the entry `skipExecute` like any backend result and reaches the active controller as a preliminary response, which keeps the part open. `entry.hasResult` stays false, so each later snapshot hands the controller its current interim value, while the skip marker keeps the frontend `execute` from running and drops the echo of each value at the result-chunk handler, so `onResult` never fires for it. `reader.response.get()` resolves only when the final result lands, which is A.5 for that call.

A restored or demoted (F.4) entry holding an interim result counts as unresolved, so C.3 promotes it only when its final result lands or its `argsText` changes.

### A.13. The run ends in an error before a call is answered
A call with neither a result nor an approval in a run that ends in an error was cut off before the provider answered it (A.5) or gated it (A.8), so the settled snapshot that follows is not the signal A.10 waits for. The tracker learns how a run ended from message status. A call whose ownership is unknown keeps its args stream open while the message holding it has status `incomplete` / `error`. A nested call is held too while any message its child run hangs from has that status, because cutting off a parent run cuts off its child runs with it. `streamCall` has fired as usual; `execute` does not.

The hold is stored on the entry and outlives the status that set it. The host clearing the error, the message being replaced, or another turn running and ending releases nothing, since none of them says anything new about the call. The hold is cleared only by a running snapshot in which the call's message, or a message it hangs from, is `running` again. A run that resumes the response and then ends on its own terms therefore hands the call over under A.10, and a gate or a result it delivers is honored. A new turn, a reload or `cancelRun` discards the call (A.11). An entry dropped by a pipeline restart (F.4) is held again only while the status is still present.

The status can arrive one snapshot after the settled snapshot that closed the args stream: a React legacy root commits the AI SDK's `status` and `error` separately. A call caught in that window whose `execute` has not started is marked `skipExecute`, like a call discarded in the tick its run settles (A.11). Its stream is already closed, so a resumed run cannot hand it over again. A failure that lands after `execute` started is too late, as a late gate is (A.8).

A call the adapter reports as client-owned (A.9) is unaffected, because it was handed over when its arguments parsed. A result the provider recorded before the error still flows through A.5.

Calls are held only if the runtime projects a failed run as `incomplete` / `error` on the message; the tracker has no other view of how a run ended.

## B. Tool call disappears from snapshot

### B.1. Tool call removed entirely (rollback, branch switch)
The tracker does not auto-clean entries that disappear from the
snapshot. The entry persists in `_entries` until the next `reset()`.

Auto-cleanup is intentionally avoided: if the same `toolCallId` ever
reappears in a later snapshot, treating it as new would re-fire
`streamCall`, violating the exactly-once contract. The cost is a bounded
memory accumulation across the tracker's lifetime; `reset()` clears it.

## C. Initial snapshot vs. live snapshot

### C.1. Tool call present in the initial snapshot
While `_pendingRestore === true` (either by construction, or because
`snapshot.isLoading === true`), tool calls are recorded as restored
entries with no controller. `streamCall` / `execute` do not fire.

### C.2. Restored entry observed in a live snapshot, unchanged
Silently kept as restored. Recursion into `content.messages` still
happens so any nested live tool calls are processed.

### C.3. Restored entry observed in a live snapshot, signature changed
A restored entry with a final result remains historical regardless of later `argsText` or result changes. An unresolved restored entry, with no result or only an interim one (A.12), is promoted only when a final result lands or its `argsText` changes. Complete `argsText` values that parse to equivalent JSON are unchanged. Promotion deletes the restored entry and starts a new active entry via `_startActiveEntry`. `streamCall` fires once, its first and only fire for this `toolCallId`.

### C.4. `isLoading` transitions `true → false` while messages are stable
The next `setState` call sees `isLoading === false` and processes
messages as live. Snapshots observed while `isLoading` was true seeded
restored entries. The first live snapshot promotes any whose signature
changed.

### C.5. `isLoading` transitions `false → true` mid-session
Treated as a return to the historical-loading window. Subsequent
snapshots are recorded as restored. Tool calls observed live before the
transition keep their active controllers — the tracker does not unwind
them.

### C.6. Host is handed messages from outside the live session
`ExternalStoreThreadRuntimeCore.import()`, `reset(initialMessages)` and
`switchToBranch()` pass the host messages that it sends back in an ordinary
live snapshot. Before the hand-over, `restore(messages)` names the tool
calls in them. The snapshot that first shows a named call is C.1 for that
call alone: it is recorded as restored, and `streamCall` / `execute` do not
fire. The entry is built from the part the snapshot carries, not from the
one handed over, so a host that serializes `argsText` again on the way does
not look like a change (C.3). A call with an active entry is not named, so a
running call that is handed over keeps running. A branch is named at the
moment the user switches to it: C.1 and `import()` cover the head only, and
a loaded or imported branch shows its calls for the first time on the
switch. `reset()` drops the names that no snapshot has shown.

### C.7. Restored history repeats a `toolCallId`
Nothing makes the ids of stored messages unique: a restore snapshot can
hold several parts with the same `toolCallId` and different `argsText`.
A single restored entry stands for all of them. It records the
`argsText` of every part the snapshot shows under the id, and it counts
as having a result as soon as one of those parts has a final one. A live
part is unchanged (C.2) when its `argsText` matches any recorded one, so
a part is never promoted merely for differing from a sibling, whichever
of them a later snapshot still shows. The entry is promoted (C.3) only
by an `argsText` that none of the restored parts had, or by a final
result landing on an id that had none. Each restore snapshot records the
id anew.

## D. Nested tool calls (PTC sub-tools via `content.messages`)

### D.1. Parent tool's nested messages are observed
The tracker recurses via `_processMessages(content.messages)`. Nested
tool calls go through the same restore / live / promotion logic as
top-level ones, all under the same exactly-once contract.

### D.2. Nested tool's parent gets a new `result`
Handled like A.5 for the parent; the recursion into `content.messages`
still runs in the same pass, so nested tool calls also get processed.

### D.3. Nested tool's `content.messages` itself changes
Identity is by `toolCallId`, not index. A different `toolCallId` at
the same nested position is a fresh tool call. Same id with different
shape goes through A.1–A.4.

## E. Malformed snapshot

### E.1. `message` is null/undefined or `message.content` is not an array
Skipped silently. The rest of the snapshot still processes.

### E.2. `content` item is null or not a tool-call part
Skipped silently. Other parts in the same `message.content` still process.

### E.3. Different `messages` reference, identical contents
The tracker re-walks the array on every non-identity snapshot. The
reference-equality fast path in `setState` rarely fires for class
consumers (external-store rebuilds the array on every adapter update).

### E.4. `setState` throws inside `_processMessages`
The top-level try/catch in `setState` swallows the error and logs.
`_lastSnapshot` and `_isRunning` mutations are deferred until *after*
successful processing, so a transient failure does not corrupt the
tracker's view of "what we last observed". The next snapshot retries.

## F. Concurrency and lifecycle

### F.1. `reset()` called while `execute()` invocations are in flight
`abort()` is invoked, in-flight executions reject with
`Tool execution aborted`. Once they settle, the cleanup logic removes their
execution identities from `_executing`. The settled-resolver promises fire so
the abort promise resolves.

### F.2. `setState` called during `reset()`'s in-flight abort
The new snapshot is processed against an empty `_entries`. Tool calls
in it are seeded as restored (because `reset()` re-armed
`_pendingRestore`). Eventual cancellation `result` chunks for the aborted
executions are dropped when their execution identity no longer matches the
current entry.

### F.3. `resume(toolCallId, payload)` for an unknown id
Silently no-ops. (The pre-class hook *threw*; the tracker softens this
to match the never-throw guarantee.)

### F.4. Assistant-stream pipeline itself errors
The `.pipeTo(...).catch(...)` handler logs and flips `_pipelineDead`.
The next `setState` call recreates the pipeline once per tracker
lifetime: existing active entries are *demoted to restored* (so the
rebuilt pipeline does not re-fire `streamCall` for them) and the
snapshot is processed against the fresh pipeline. An active entry that
neither closed its args stream nor holds a result is dropped instead of
demoted: a restored entry is promoted only when its signature changes,
and a call waiting on the run to settle (A.10) already holds its final
args, so demoting it would strand it unexecuted.

Restart clears abandoned execution statuses and releases pending `abort()`
waiters before processing the replacement snapshot. Pending human-input
requests retain their `interrupt` status and can still be resumed or aborted.
The outgoing abort signal is cancelled only when no human-input request is
pending, because every tool in that run shares the signal. With a pending
request, the tracker retains the outgoing controller so a later `abort()` or
`reset()` cancels its signal as well as the replacement pipeline's signal.
Resuming a request leaves its signal live so the tool can continue. Sibling
executions share that signal; restart drops their statuses and ignores their
late completions, and a later abort still reaches them.

Restarting a dropped entry re-fires `streamCall`, which the restart path already
does for any demoted entry whose signature later changes. A change that
already happened after completion (A.4) is not such a change: the demoted
entry carries the changed text, so the restart does not promote it. The rebuilt
pipeline holds no part for the call, so nothing can reach the executor
without adding one; a restart is an execution boundary in the same sense
`reset()` is. Repeated failures
keep the tracker dead with a visible error to avoid restart loops.

### F.5. Reset followed by same-id reuse
The assistant-stream pipeline assigns each streamed tool part an opaque
execution identity. Human-input callbacks, lifecycle callbacks, result chunks,
and pending execution cleanup are accepted only when that identity is still
current for the `toolCallId`. A late callback from before `reset()` is therefore
dropped even when the next session reuses the id.

## Known limitations

### Host callback throws
`onResult` and `onStatusesChange` are invoked through wrappers that
catch and log. The tracker continues to function; the host's bad
callback is isolated.

### Args-stream divergence after A.2 / A.4
Documented in the corresponding sections. The host's `streamCall` may
operate on stale args; `execute`, by contrast, starts with the args the
snapshot shows at handover. The `reader.events()` follow-up gives consumers
a way to observe and react to these post-completion transitions.
