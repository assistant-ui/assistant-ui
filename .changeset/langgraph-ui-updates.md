---
"@assistant-ui/react-langchain": patch
"@assistant-ui/react-langgraph": patch
---

fix(react-langgraph): keep valid UI intact when malformed updates reuse its id and forward the rejected payloads to `onCustomEvent`. empty batches and batches containing any invalid entry follow the same path, with a warning when no handler is installed. the LangChain converter exports the shared validators, ordered reducer and `UIUpdate` type.
