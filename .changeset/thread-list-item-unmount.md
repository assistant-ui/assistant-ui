---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
---

Adds `unmount()` as the name for `detach()` on thread list items: `ThreadListItemRuntime.unmount()`, `aui.threadListItem().unmount()` and `aui.threads.item(...).unmount()`. It stops the thread's runtime and keeps it listed. `detach()` still works and is deprecated.

`useLocalRuntime` and `useExternalStoreRuntime` keep only their main thread mounted and cannot unmount it: there `unmount()` throws on the local runtime and does nothing on the external store runtime, as `detach()` did. A custom `ThreadListRuntimeCore` keeps implementing `detach(threadId)`, which `unmount()` calls.
