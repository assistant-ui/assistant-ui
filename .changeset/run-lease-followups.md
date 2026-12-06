---
"assistant-cloud": patch
"@assistant-ui/core": patch
---

Assistant Cloud run leases: re-reads of a thread run one at a time, so an older read can no longer replace a newer one. A lease stops heartbeating when its reply's final write fails (a retry still stores the reply and ends it), and it ends when its reply is deleted, also before the reply's first write. A store that lands after `reset()` no longer closes a newer run that reuses the message id, and `beginRun` warns when a message id cannot be an external id (1 to 255 characters) and so gets no lease.
