---
"assistant-stream": patch
---

Writing many parts in one tick no longer costs time and memory proportional to the square of their number. Each part-start took its own hold on every part that still had chunks queued, so a single update carrying a few thousand tool calls stalled the stream for seconds and could run out of memory; a part-start now holds only the parts that wrote since the previous one. Each part keeps the order of its own chunks, and every chunk keeps its place relative to part-starts and message-level boundaries.
