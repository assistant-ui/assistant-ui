---
"assistant-cloud": patch
---

When a newer run takes over a thread, the older run's reply is kept as a branch beside the newer one instead of being dropped. The older run stops its heartbeats, still stores its reply with its lease, and never ends or opens a run. This needs Assistant Cloud with superseded replies kept; an older server still refuses the write, and the reply is dropped as before.
