---
"assistant-stream": patch
---

Add an optional `readBatchSize` to the Redis resumable stream stores. When set to a positive safe integer, replay reads pass it as `XRANGE ... COUNT` on both the node-redis and ioredis adapters, bounding each page while the reader continues to advance its cursor; omitting it keeps the existing unbounded read.
