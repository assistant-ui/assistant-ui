---
"@assistant-ui/react-ink-markdown": patch
---

`MarkdownText` falls back to showing a message's source text when markdansi throws while rendering it, for example on a reply made of deeply nested block quotes, rather than taking down the Ink app.
