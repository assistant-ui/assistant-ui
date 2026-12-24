---
"@assistant-ui/react": minor
---

`ThreadState`, `MessageState`, `ComposerState`, `AttachmentState` and `ThreadListItemState` now describe store selections on the web, matching React Native and Ink. `ThreadRuntimeState` and the other explicit `*RuntimeState` types have described runtime snapshots since 0.15.22.

keep the short names for store selections. for values read from runtime objects, use the explicit runtime types. the deprecated `ThreadRuntimeState.threadId`, `ThreadRuntimeState.metadata` and `s.message.runState` remain available in 0.16. see the [migration guide](https://www.assistant-ui.com/docs/migrations/v0-16) for examples and a checklist.

<!-- caret-break: intended -->
