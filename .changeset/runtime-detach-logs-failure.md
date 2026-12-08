---
"@assistant-ui/core": patch
---

`ThreadListItemRuntime.detach()` logs a failure to the console, as the store's thread list actions do, instead of leaving an unhandled promise rejection. This covers detaching the new thread on a thread list adapter with `unstable_Provider`, which refuses it, and a failed switch away from the main thread on any thread list.
