---
"assistant-stream": patch
---

fix(assistant-stream): message-level chunks keep their write order

Message-level chunks such as `update-state`, `data` and `annotations` now wait for the part chunks written before them, so a decoded stream comes out in the same order however its bytes are split and whichever runtime runs it.
