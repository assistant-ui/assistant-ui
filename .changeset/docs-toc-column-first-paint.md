---
"@assistant-ui/docs-theme": patch
---

fix: reserve the table-of-contents column from the first paint so the article does not shift when the TOC is parsed. `DocsPageShell` reserves the column whenever `toc` is set, so pass `toc` only when the page has headings to list.
