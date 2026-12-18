---
"assistant-stream": patch
---

Streaming a large tool call no longer copies all of its arguments on every delta. The incremental argument parser builds and copies the argument tree only when it publishes a snapshot, and a large tree publishes a new snapshot once the text has grown in proportion to the tree's size, so `args` of a large, incomplete call can trail `argsText` until the arguments complete.
