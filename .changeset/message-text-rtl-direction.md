---
"@assistant-ui/react": patch
"@assistant-ui/react-markdown": patch
"assistant-ui": patch
---

fix: rendered message text, markdown prose blocks and inline code default to automatic direction, so RTL replies take their base direction from their first strong character instead of an inherited LTR base; explicit caller `dir` and caller markdown components still win.
