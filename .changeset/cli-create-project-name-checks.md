---
"assistant-ui": patch
---

`assistant-ui create` rejects a project name with surrounding whitespace at the prompt, and reports an existing destination it cannot read as `Cannot access <dir>` instead of throwing.
