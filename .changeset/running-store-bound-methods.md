---
"@assistant-ui/core": patch
---

A `RemoteThreadListRunningStore` kept as a class instance no longer breaks the thread list: `unstable_runningThreads` is subscribed and read through the store object instead of through detached method references, so a store whose methods use `this` reports its running threads instead of throwing inside `useSyncExternalStore`.
