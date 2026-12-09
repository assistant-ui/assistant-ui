---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/react-devtools": patch
---

Adds `isMounted` to the thread list item state (`s.threads.threadItems`, `s.threadListItem` and `ThreadListItemRuntime.getState()`): whether the thread list keeps the thread mounted, so its messages are in memory and it can run. The main thread is mounted once its runtime starts, and so is every thread a thread list keeps mounted in the background; a new `threads.getById(id)` handle for a listed thread that is not mounted resolves to the empty thread until you switch to it. DevTools reads `isMounted` to leave unmounted threads out of its thread snapshots; next to an `@assistant-ui/react` that predates the field, it reads every listed thread as before.

<!-- caret-break: intended -->
