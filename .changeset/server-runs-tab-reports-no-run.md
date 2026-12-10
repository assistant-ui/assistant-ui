---
"@assistant-ui/core": patch
---

With `unstable_serverRuns`, the Cloud history no longer reports a run for a reply it stores itself: the durable server reports every run it holds, so each run is reported once.
