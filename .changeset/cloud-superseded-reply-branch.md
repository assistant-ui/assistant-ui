---
"assistant-cloud": patch
"@assistant-ui/core": patch
---

When a newer run takes over an Assistant Cloud thread, the older run's reply is kept as a branch beside the newer one instead of being dropped. The older run stops its heartbeats, still stores its reply with its lease, and never ends or opens a run. While a run is in progress, a cloud thread now opens on that run's reply, or on the message it answers until the reply is stored, so the newer run stays current. Keeping the reply needs an Assistant Cloud server that keeps superseded replies; an older server still refuses the write, and the reply is dropped as before.
