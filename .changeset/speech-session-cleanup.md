---
"@assistant-ui/core": patch
---

Cancel the utterance when a speech adapter's `subscribe` throws on store runtimes, as class runtimes already did, so playback never continues without a stop handle. A `speak` started from inside an adapter's `speak` is now ignored on both runtimes, so the outer utterance stays tracked instead of one of them playing with no stop handle.
