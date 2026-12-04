---
"assistant-cloud": patch
---

Move run lease acquisition, serialized writes, heartbeats and cleanup out of `CloudMessagePersistence` into an internal lease manager.
