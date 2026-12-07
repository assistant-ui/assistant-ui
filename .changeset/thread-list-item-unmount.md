---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
---

Adds `unmount()` as the name for `detach()` on thread list items: `ThreadListItemRuntime.unmount()`, `aui.threadListItem().unmount()` and `aui.threads.item(...).unmount()`. It stops the thread's runtime and keeps it listed. `detach()` still works and is deprecated.

Under `useLocalRuntime` and `useRemoteThreadListRuntime`, unmounting the main thread first switches to a new thread, and the new thread itself cannot be unmounted. `useExternalStoreRuntime` keeps only its main thread mounted, so `unmount()` does nothing there, as `detach()` did. A custom `ThreadListRuntimeCore` keeps implementing `detach(threadId)`, which `unmount()` calls.
