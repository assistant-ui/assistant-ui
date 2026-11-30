---
"assistant-stream": patch
---

handle AI SDK v7 `reset-step` by discarding the failed step's parts and queued tool calls. earlier steps keep their content and pending tool results. tools already running may finish, and the stream ignores results from their discarded executions. data stream responses carry resets in an `aui-step-reset` frame that requires an updated decoder.
