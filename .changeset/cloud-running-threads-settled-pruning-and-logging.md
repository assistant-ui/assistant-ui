---
"@assistant-ui/core": patch
---

With `unstable_serverRuns`, the cloud running-threads store now prunes expired `settledAt` suppression entries once they age past the polling window and logs warnings via `console.warn` when thread-list or non-404 off-page thread reads fail.
