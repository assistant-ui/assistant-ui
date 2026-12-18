---
"assistant-stream": patch
---

The assistant message accumulator computes message timing once when the message ends and once more when the stream closes if chunks arrived in between, rather than for every chunk after the end, so a stream that sends its finish or error before its content no longer rescans all parts on each chunk.
