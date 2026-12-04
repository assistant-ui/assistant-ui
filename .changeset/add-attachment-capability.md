---
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

`ComposerPrimitive.AddAttachment` (React) and `ComposerPrimitiveAddAttachment` (Vue) are now disabled when the runtime has no attachment adapter (`s.thread.capabilities.attachments` is `false`), matching the attachment dropzone and paste. Before, the button opened the file picker and the chosen file was then rejected with `Attachments are not supported`, so nothing appeared.
