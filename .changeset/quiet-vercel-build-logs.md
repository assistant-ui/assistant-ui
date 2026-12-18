---
"@assistant-ui/x-buildutils": patch
---

chore: `aui-build` leaves out tsdown's per-file size report on Vercel and rolldown's `MODULE_LEVEL_DIRECTIVE` warning for unbundled builds, which keep each file's `"use client"` as written. Together they were about two thirds of every Vercel build's log lines.
