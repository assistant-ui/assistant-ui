---
"@assistant-ui/ai-sdk": patch
---

When a run fails after a backend tool call's arguments were complete, the next message no longer reports that call as cancelled by the user. The model reads that the call may or may not have run, and the call stays interrupted in the UI instead of turning failed.
