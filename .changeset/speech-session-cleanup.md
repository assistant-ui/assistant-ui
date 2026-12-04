---
"@assistant-ui/core": patch
---

Cancel the utterance when a speech adapter's `subscribe` throws on store runtimes, as class runtimes already did, so playback never continues without a stop handle. A `speak` started from inside an adapter's `speak` now replaces the outer utterance instead of being overwritten by it, on both runtimes.
