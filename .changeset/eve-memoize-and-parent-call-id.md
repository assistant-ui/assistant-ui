---
"@assistant-ui/eve": patch
---

Memoize unchanged Eve messages with `ThreadMessageConverter` during streaming updates and preserve `parentCallId` as `parentId` on nested tool-call parts.
