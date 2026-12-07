---
"@assistant-ui/core": patch
---

A local append waiting on initialization keeps sending under its new parent when that parent is deleted, instead of being dropped while it stays on screen.
