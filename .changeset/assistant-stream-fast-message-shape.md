---
"assistant-stream": patch
---

Keep accumulated assistant messages out of V8's dictionary mode, which makes each streamed chunk cheaper to accumulate.
