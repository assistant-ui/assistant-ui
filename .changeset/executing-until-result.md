---
"@assistant-ui/core": patch
---

A client tool call stays `executing` until its result has been delivered, so a host that holds work while a call executes (the AG-UI message queue) no longer releases it between the end of `execute` and the result.
