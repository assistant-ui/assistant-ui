---
"@assistant-ui/react-pi": patch
---

Add a node-only helper to evict an idle persisted Pi thread so the next live operation can reopen it with refreshed resources without deleting its conversation history.
