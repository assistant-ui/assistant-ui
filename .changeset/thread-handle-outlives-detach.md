---
"@assistant-ui/core": patch
---

With a remote thread list adapter that sets `unstable_Provider`, a thread runtime from `threads.getById(id)` no longer throws once its thread is detached. Detaching stops the thread's runtime and keeps it in the list, so while anything was still subscribed to it, every later change to the list, such as a run starting on another thread, threw `Runtime for thread "…" not found while getting its runtime.` from inside that change. The Assistant Cloud run tracker holds such a subscription until its effect cleans up. The runtime now keeps the thread it had, as it already does when its thread leaves the list. Thread list cores gain `findThreadRuntimeCore(id)`, which returns undefined where `getThreadRuntimeCore(id)` throws.
