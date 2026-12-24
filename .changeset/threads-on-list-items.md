---
"@assistant-ui/core": patch
---

read event IDs from the bound thread list item while keeping `ThreadRuntimeState.threadId` and `metadata` available. `ThreadClient` accepts an optional `threadListItem` and still supports the runtime-only call.
