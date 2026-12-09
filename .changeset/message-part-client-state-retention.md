---
"@assistant-ui/core": patch
---

fix(core): release initial runtime-client state across renders in `MessagePartClient`, `AttachmentRuntimeClient`, `ThreadListItemClient`, and `MessageClient` by moving value getters and part lookup to module scope so memoized closures do not retain the first render's V8 context
