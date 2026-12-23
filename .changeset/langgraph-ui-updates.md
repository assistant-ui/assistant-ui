---
"@assistant-ui/react-langchain": patch
"@assistant-ui/react-langgraph": patch
---

fix(react-langgraph): keep valid UI intact when malformed updates reuse its id and forward the rejected payloads to `onCustomEvent`. share UI updates and tool approval handling with the LangChain adapter.
