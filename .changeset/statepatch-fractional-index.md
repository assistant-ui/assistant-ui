---
"unist-util-statepatch": patch
---

fix: `applyStatepatch` rejects a fractional or `NaN` list index in a `replace` or `remove` path instead of truncating it, so a malformed operation can no longer remove the wrong item or write a `"0.5"` property onto the list.
