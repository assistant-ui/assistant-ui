---
"@assistant-ui/core": patch
---

Release initial render state in `MessagePartClient`, `AttachmentRuntimeClient`, `ThreadListItemClient`, and `MessageClient` across subsequent renders so prior message and tool-output snapshots are not kept in memory while mounted.
