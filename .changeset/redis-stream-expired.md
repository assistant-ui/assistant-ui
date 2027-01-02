---
"assistant-stream": patch
---

Raise `Stream expired` when a Redis resumable stream's metadata disappears from TTL while a reader is still consuming it. Explicit `delete()` still ends active readers cleanly.
