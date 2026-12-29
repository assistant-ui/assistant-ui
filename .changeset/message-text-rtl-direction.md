---
"@assistant-ui/react": patch
"@assistant-ui/react-markdown": patch
---

fix: rendered message text and markdown prose blocks default to `dir="auto"`, so RTL replies take their base direction from their first strong character instead of an inherited LTR base; explicit caller `dir` and caller markdown components still win.
