---
"@assistant-ui/react-langgraph": patch
"@assistant-ui/react-langchain": patch
---

Give messages that are not streaming and have no queued tool reply the shared empty converter key, and find the streaming message for timing from the end of the thread, so a streamed token no longer rescans every message in the thread.
