---
"@assistant-ui/ai-sdk": patch
---

When the user stops a run after a backend tool call's arguments were complete, the next message no longer reports that call as cancelled. The model reads that the user stopped the run and that the call may or may not have run.
