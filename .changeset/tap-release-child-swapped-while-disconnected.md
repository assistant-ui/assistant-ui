---
"@assistant-ui/tap": patch
---

A resource that swaps the child it hosts through `useResource` while disconnected, such as under a hidden `<Activity>`, now releases the replaced child when it reconnects, so the child's insertion effects are cleaned up.
