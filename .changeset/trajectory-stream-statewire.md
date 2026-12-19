---
"@assistant-ui/trajectory": patch
---

fix: `/stream` no longer imports `statewire`, an optional peer, so it loads without it; `writeStatepatch` moves to `@assistant-ui/trajectory/stream/statewire`

<!-- caret-break: intended -->
