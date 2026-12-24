---
"@assistant-ui/core": minor
"@assistant-ui/react-native": minor
"@assistant-ui/react-ink": minor
"@assistant-ui/react": minor
---

read the selected thread's ID and metadata from `runtime.threads.mainItem.getState()` or a specific thread's item from `runtime.threads.getItemById(id).getState()`. `ThreadRuntimeState` no longer includes `threadId` or `metadata`. `threadId` on events and `metadata` on messages are unchanged.

<!-- caret-break: intended -->
