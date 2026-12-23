---
"@assistant-ui/core": patch
---

fix(core): avoid serializing invalid data in Cloud warnings. messages and attachments now share an aui/v0 encoder for their common parts.
