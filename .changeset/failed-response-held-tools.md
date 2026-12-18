---
"assistant-stream": patch
---

Frontend tool calls that are waiting for their step to end are no longer run when the response fails or is aborted, so a call is not executed without approval when the provider errors before it can send the approval request.
