---
"assistant-stream": patch
---

Tool call arguments held back by the snapshot budget are published when the arguments end, the part finishes or a reader's stream closes, so the last arguments reported are always complete.
