---
"generative-frame": patch
---

Widget diagnostics no longer shorten messages by half a surrogate pair: a cut at the code-unit cap that lands inside an emoji backs up one unit, dropping the pair it cannot fit instead of writing a lone surrogate.
