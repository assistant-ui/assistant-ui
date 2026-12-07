---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/react-devtools": patch
---

Adds `isOpen` to the thread list item state (`s.threads.threadItems`, `s.threadListItem` and `ThreadListItemRuntime.getState()`): whether the thread has a runtime. The main thread is open once it mounts, and so is every thread a thread list keeps mounted in the background; a listed thread that is not open resolves to the empty thread until you switch to it. DevTools reads `isOpen` to leave threads that are not open out of its thread snapshots.

<!-- caret-break: intended -->
