---
"@assistant-ui/core": patch
---

While a speech adapter is still creating an utterance, the latest speak or stop issued from inside it is held and applied once the adapter returns, so no utterance keeps playing without a stop handle.
