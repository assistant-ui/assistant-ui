---
"assistant-stream": patch
---

AI SDK v7 `reset-step` chunks are now handled: the reset step's text, reasoning and tool call parts are discarded from the message, pending tool calls are dropped, and late results are suppressed, while the content and tool results of earlier steps are kept. Already-started tool executions may continue, but their results do not re-enter the stream.
