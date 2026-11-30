---
"assistant-stream": patch
---

handle AI SDK v7 `reset-step` by discarding the failed step's parts and queued tool calls. earlier steps keep their content and pending tool results. tools already running may finish, and the stream ignores late results, argument deltas, and approvals for discarded calls. the data stream format does not carry the reset yet, so data stream clients still see both attempts.
