---
"@assistant-ui/generative-ui": patch
---

The Vue DatePicker no longer throws on a keydown event that carries no key, which Chrome fires when autofill picks a saved value.
