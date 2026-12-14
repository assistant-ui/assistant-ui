---
"assistant-stream": patch
---

`SSEEventDecoder.flush()` no longer returns an empty event on a later call after it rejected the trailing line for exceeding `maxEventLength`.
