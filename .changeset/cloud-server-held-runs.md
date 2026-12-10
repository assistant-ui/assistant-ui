---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"assistant-cloud": patch
---

Cloud thread lists take `unstable_serverRuns` for a backend that holds the run leases and stores the replies, such as a durable AG-UI server: the tab opens no lease and stores no reply, a thread opened mid-run loads with `unstable_resume` in place of its stored partial reply, and a thread whose lease is fresh reads as `isRunning` in the list also when it is not open. A settled reply is stored only when the backend did not settle it, under `replyId(message)`, so it is one row whoever writes it. A run reads as stale after two and a half of the heartbeat intervals the server reports, so one missed beat no longer shows a reply as interrupted. `CloudThread` has the thread's `run` when the server reports it, `CloudThreadRun` has `heartbeat_interval_ms`, and `RemoteThreadListAdapter` takes `unstable_runningThreads`. The backend-held lease needs Assistant Cloud v0.2.12 or newer, and the running state in the list v0.2.13 or newer.
