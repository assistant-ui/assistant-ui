---
"assistant-cloud": patch
---

`CloudMessagePersistence` keeps run leases on the thread. A message appended as running opens the thread's lease with `threads.runs.open`, then stores itself as the lease holder, instead of creating the row with `open_run`. The new `beginRun` opens the lease without storing a row, and the reply's first write stores it, so a run that dies before writing leaves no message. The newest run wins: a run whose lease a newer one ended stops writing. Needs Assistant Cloud v0.2.12 or newer. On an older server, opening a run rejects with an error that names v0.2.12. The assistant-ui Cloud runtime still works there: messages send, replies stream and finished replies are saved. Run leases, the in-progress status other tabs and devices see, and saves during a run stop, and the runtime logs a console warning for each run, until the server is upgraded to v0.2.12.
