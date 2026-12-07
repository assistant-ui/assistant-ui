---
"@assistant-ui/core": patch
---

On a remote thread list whose adapter sets `unstable_Provider`, the thread list now tells its subscribers whenever a thread's runtime mounts, stops or fails to mount, as the default path already did. Before, detaching a thread stopped its runtime without telling them, so state they derive from a thread's runtime stayed stale until the next list change.
