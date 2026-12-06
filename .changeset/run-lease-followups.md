---
"assistant-cloud": patch
"@assistant-ui/core": patch
---

Assistant Cloud run leases: when two re-reads of a thread overlap, only the newest is shown, and refreshing resolves once it is. A lease stops heartbeating when its reply's final write fails (a retry still stores the reply and ends it), and it ends when its reply is deleted, also before the reply's first write. A store that lands after `reset()` no longer closes a newer run that reuses the message id, and `beginRun` warns when a message id is too long (over 255 characters) to get a lease.
