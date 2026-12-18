---
"assistant-stream": patch
---

when a UI message stream ends while a tool call's input is still open (`tool-input-available` never arrived), the decoder no longer presents that input as a finished call. the call stays visible and is closed with an error result, so a frontend tool of the same name is not executed with arguments the server never completed, validated or put up for approval.
