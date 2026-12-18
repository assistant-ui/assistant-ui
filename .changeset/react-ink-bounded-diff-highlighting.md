---
"@assistant-ui/react-ink": patch
---

`DiffView` stays responsive when a patch or a file pair has almost nothing in common: a replaced line with too many differing words is drawn as changed in full rather than word by word, and an `oldFile`/`newFile` comparison that needs more than 200 ms is drawn as one full replacement.
