---
"assistant-stream": patch
"@assistant-ui/react-a2a": patch
"@assistant-ui/react-google-adk": patch
"@assistant-ui/react-pi": patch
---

A2A and Google ADK read server-sent event streams through one shared reader in assistant-stream, and A2A, Google ADK and Pi share its event stream content type check.
