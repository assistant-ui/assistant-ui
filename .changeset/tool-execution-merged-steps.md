---
"assistant-stream": patch
---

A frontend tool call is no longer run while the step that streamed it is still open just because another step merged into the same stream finished first, so an approval or backend result arriving later in its own step still stops it. Held calls now run when the last open step finishes, or when the stream ends.
