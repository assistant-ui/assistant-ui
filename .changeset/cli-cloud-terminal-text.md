---
"assistant-ui": patch
"setup-agent": patch
---

`assistant-ui cloud` removes terminal control characters from the text Assistant Cloud sends before printing it (command output, links, organization and project names, the sign-in code and account, and the server's messages for refused commands and setup), so an escape sequence in a project name can no longer write the clipboard or rewrite the terminal.
