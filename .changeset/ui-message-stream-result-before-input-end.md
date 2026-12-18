---
"assistant-stream": patch
---

A UI message stream tool call whose result comes with it, such as a `tool-input-error` or an output held back until the input is available, no longer runs its frontend `execute` while no step is open.
