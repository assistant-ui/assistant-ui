---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

disable the web `AddAttachment` file picker when the runtime reports no attachment support. `ExternalThread` reports attachment support with or without an adapter because its composer accepts raw files. React Native and Ink `AddAttachment` stay enabled without an adapter, since they hand the composer a finished attachment.
