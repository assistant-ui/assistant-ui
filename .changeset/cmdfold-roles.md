---
"cmdfold": minor
---

<!-- caret-break: intended -->

feat!: `fold(command)` returns a `Folded`: the laid-out `text`, each command's lines and role (`"read"`, `"edit"` or `"neutral"`, read in context: a `cd` a write depends on is not a read), the structure lines of a loop, `if` or group that only reads, and the command's `parts` (plumbing, and code in another language: inline code such as `python3 -c`, and a heredoc body a program reads as code). Migration: replace `fold(command)` with `fold(command).text`.
