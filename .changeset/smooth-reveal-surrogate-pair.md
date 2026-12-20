---
"@assistant-ui/react": patch
---

Keep the smooth text reveal from stopping between the two code units of a surrogate pair, which rendered a lone surrogate (shown as U+FFFD) for a frame before the rest of the character arrived.
