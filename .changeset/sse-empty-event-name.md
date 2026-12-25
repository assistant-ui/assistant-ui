---
"assistant-stream": patch
---

`SSEEventDecoder` leaves the event name out when an event field is empty, the same as a frame with no event field
