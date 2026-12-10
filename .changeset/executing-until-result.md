---
"assistant-stream": patch
"@assistant-ui/core": patch
---

A client tool call stays `executing` until its enqueued result chunk has been delivered, while dropped executions (such as `step-reset`, `Promise<undefined>`, or a closed stream) clear immediately so hosts holding work on executing calls neither release early nor stall.
