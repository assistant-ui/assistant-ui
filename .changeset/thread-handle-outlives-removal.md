---
"@assistant-ui/core": patch
---

A thread runtime from `threads.getById(id)` no longer throws once its thread leaves the list. While anything was still subscribed to it, every later change to the list, such as a run starting or ending on another thread, threw `Thread "…" not found while getting its runtime.` from inside that change and crashed the page. The Assistant Cloud run tracker holds such a subscription for each thread until its effect cleans up. The runtime now keeps the thread it had, as `threads.getItemById(id)` already does.
