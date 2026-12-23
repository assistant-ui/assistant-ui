---
"@assistant-ui/core": patch
---

Release initial render state in `ComposerClient`'s `queueItem` accessor across subsequent renders so prior queued-message snapshots are not kept in memory while the composer is mounted.
