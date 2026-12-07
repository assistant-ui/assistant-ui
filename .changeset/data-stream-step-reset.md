---
"assistant-stream": patch
---

The data stream format carries `step-reset` as the data frame `2:[{"type":"aui-step-reset"}]`, so a retried step replaces the failed one, including a retry that reuses a tool call id; decoders that predate it read the frame as ordinary data.
