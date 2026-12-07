---
"@assistant-ui/core": patch
---

On a remote thread list whose adapter sets `unstable_Provider`, the thread list now tells its subscribers whenever a thread's runtime mounts, stops or fails to mount, as the default path already did. State derived from a thread's runtime, such as a thread list item's `isOpen`, no longer stays stale until the next list change.
