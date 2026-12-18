---
"@assistant-ui/react-pi": patch
---

The Pi thread state bounds its live tool execution buffer. A stream that names a new `toolCallId` in every tool event no longer makes each event copy an ever growing record and freeze the page; `toolExecutions` holds at most the 128 most recent tool calls between snapshots.
