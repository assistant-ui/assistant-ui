---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"assistant-cloud": patch
---

Cloud thread lists take `unstable_serverRuns` for a backend that holds the run leases and stores the replies, such as a durable AG-UI server: the tab opens no lease and stores no reply, a thread opened mid-run loads with `unstable_resume` in place of its stored partial reply, and a thread whose lease is fresh reads as `isRunning` in the list also when it is not open. `CloudThread` has the thread's `run` when the server reports it, and `RemoteThreadListAdapter` takes `unstable_runningThreads`.
