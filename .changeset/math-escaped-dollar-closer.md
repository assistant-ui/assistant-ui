---
"@assistant-ui/markdown": patch
---

fix(markdown): an escaped `$$` no longer closes display math, matching the existing `\)`/`\]` and single-`$` escape handling
