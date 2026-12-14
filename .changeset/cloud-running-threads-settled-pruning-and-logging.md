---
"@assistant-ui/core": patch
---

With `unstable_serverRuns`, the cloud running-threads store now prunes expired `settledAt` suppression entries once they age past the polling window and logs a warning once per thread-list poll failure streak and for non-404 off-page thread reads via `console.warn`.
