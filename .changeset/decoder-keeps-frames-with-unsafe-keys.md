---
"assistant-stream": patch
---

Stream decoders strip a `__proto__` or `constructor.prototype` key out of a frame and deliver the rest, where they used to discard the frame. JSON embedded in a tool-call approval, a tool result or a state update can no longer make that frame vanish, which let a gated frontend tool run without the user being asked.

The decoders also fail the stream on a frame whose JSON nests more than 512 containers deep, instead of storing a value that later overflows the stack when the thread is serialized.
