---
"assistant-stream": patch
---

Gorp state operations are refused unless their path is an array of strings or numbers, so an `update-state` chunk or object stream carrying an array-like path such as `{"length":1e9}` fails that operation instead of running the process out of memory.
