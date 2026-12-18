---
"assistant-stream": patch
---

The message accumulator and `unstable_runPendingTools` only put a tool result's `messages` on the tool call part when it is a list of messages with content parts. Any other value is left off while the result is kept, and the accumulator warns once. Before, a result frame with a malformed `messages` threw in the thread store and unmounted the app.
