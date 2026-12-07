---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
---

Adds `unmount()` as the name for `detach()` on thread list items: `ThreadListItemRuntime.unmount()`, `aui.threadListItem().unmount()` and `aui.threads.item(...).unmount()`. It stops the thread's runtime and keeps it listed. `detach()` still works and is deprecated.

A custom `ThreadListRuntimeCore` can implement `unmount(threadId)`; the runtime calls it when present and falls back to `detach(threadId)` otherwise, so existing thread lists keep working. `detach` stays on the interface, deprecated.
