---
"@assistant-ui/react-pi": patch
---

Add a node-only helper to evict an idle persisted Pi thread so the next live operation can reopen it with refreshed resources without deleting its conversation history. The supervisor's `model` option now applies only to new sessions, as documented: a reopened thread keeps its persisted model.
