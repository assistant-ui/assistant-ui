---
"@assistant-ui/core": patch
---

A speak or stop issued while a speech adapter is still creating an utterance now waits for it and wins, so no utterance keeps playing without a stop handle.
