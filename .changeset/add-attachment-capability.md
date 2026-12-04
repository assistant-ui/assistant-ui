---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/solid": patch
"@assistant-ui/vue": patch
---

disable `AddAttachment` when the runtime reports no attachment support. `ExternalThread` reports attachment support with or without an adapter because its composer accepts raw files.
