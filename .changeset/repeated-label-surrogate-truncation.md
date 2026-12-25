---
"@assistant-ui/generative-ui": patch
---

Repeated chart and table labels shortened to 100 code units no longer cut a surrogate pair in half; the label drops the pair it cannot fit instead of leaving a lone surrogate.
