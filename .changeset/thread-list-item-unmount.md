---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
---

Adds `unmount()` as the name for `detach()` on thread list items: `ThreadListItemRuntime.unmount()`, `aui.threadListItem().unmount()` and `aui.threads.item(...).unmount()`. It stops the thread's runtime and keeps it listed. `detach()` still works and is deprecated.

On a thread list that mounts several threads (`useLocalRuntime`, `useRemoteThreadListRuntime`, `RemoteThreadList`, and `AISDKThreads` with `cloud`), unmounting the main thread first switches to a new thread, and the new thread stays mounted. A thread list that keeps only its main thread mounted (`useExternalStoreRuntime`, a single thread such as `AISDKChat`, and `AISDKThreads` without `cloud`) does nothing here, as `detach()` did. `ThreadListItemRuntime.unmount()` returns a promise, like `archive()` and `delete()`, and the store's `unmount()` and `detach()` report a failure like theirs instead of leaving it unhandled. A custom `ThreadListRuntimeCore` keeps implementing `detach(threadId)`, which `unmount()` calls.
