---
"assistant-stream": patch
---

fix: reject streamed state updates that would nest objects and arrays more than 512 levels deep, counting both the path and the value.
