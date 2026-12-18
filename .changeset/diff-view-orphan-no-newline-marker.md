---
"@assistant-ui/react-ink": patch
---

`DiffView` renders its empty state rather than throwing during render when a patch puts a `\ No newline at end of file` marker directly after a hunk header.
