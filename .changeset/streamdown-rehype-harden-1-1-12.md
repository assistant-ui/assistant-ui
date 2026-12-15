---
"@assistant-ui/react-streamdown": patch
---

Require rehype-harden 1.1.12, whose hardening drops `name` on image, link and form tags and blocks in-page links with control characters; ids stay prefixed and in-page links keep working.
