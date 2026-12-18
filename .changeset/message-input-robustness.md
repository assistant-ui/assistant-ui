---
"@assistant-ui/core": patch
---

Messages from hosts, backends and storage no longer crash rendering when a field has an unexpected shape:

- A message status with an unknown `type`, a non-string message id, or a non-object entry in an external message list falls back or is skipped.
- A tool result whose `toolName` differs from its call is joined by `toolCallId` and keeps the call's name.
- A stored tool call with an unreadable `approval` is dropped instead of shown ungated, and malformed `mcp` metadata is removed.
- Malformed interactable snapshot entries in message metadata are skipped.
- `stableStringifyToolArgs` keys nested values by short ids, so long keys no longer slow it quadratically.
