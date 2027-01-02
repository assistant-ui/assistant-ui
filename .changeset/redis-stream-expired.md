---
"assistant-stream": patch
---

Raise `Stream expired` when a Redis resumable stream's metadata disappears from TTL while a reader is still consuming it. Explicit `delete()` still ends active readers cleanly.

Custom Redis adapters must supply the new required `deletedKey` and `ttlSec` fields when constructing `RedisDeleteOptions`. On a successful metadata match, `deleteIfUnchanged` must atomically set `deletedKey` to `"1"` for `ttlSec` seconds alongside the deletion so readers can distinguish deletion from expiry.
