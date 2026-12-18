---
"@assistant-ui/react-markdown": patch
---

`MarkdownTextPrimitive` shows markdown nested deeper than 100 levels as its source text, so a message made of a few thousand `>` or list markers no longer overflows the stack while rendering and takes the whole chat down with it.
