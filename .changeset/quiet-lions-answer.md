---
"@assistant-ui/ai-sdk": patch
---

fix: a tool result added after its run ended is saved to history right away when the adapter implements `update`, so a reload no longer shows the call as unanswered
