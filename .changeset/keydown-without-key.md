---
"@assistant-ui/generative-ui": patch
---

The Vue text controls no longer throw on a keydown event that carries no key, which Chrome fires when autofill picks a saved value.
