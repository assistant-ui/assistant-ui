---
"assistant-stream": patch
---

Parsing a long number in streamed tool arguments now takes time linear in its length instead of quadratic, so a tool call carrying a very long number no longer freezes the page. While a number longer than 1,024 characters is still streaming, its partial value may lag behind the digits received so far; the value is exact as soon as the number ends.
