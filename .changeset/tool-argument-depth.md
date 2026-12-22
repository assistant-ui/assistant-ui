---
"assistant-stream": patch
"@assistant-ui/core": patch
---

reject streamed tool arguments nested beyond 512 objects and arrays before parsing or executing them. a failed tool call reports its error without interrupting other client tools.
