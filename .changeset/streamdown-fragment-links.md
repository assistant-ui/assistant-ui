---
"@assistant-ui/react-streamdown": patch
---

fix: with link safety on (the default), footnote references and other `#` links move to their target in the message instead of opening the external-link dialog and a new tab. Other links keep the dialog.
