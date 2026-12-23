---
"@assistant-ui/react-langgraph": patch
---

fix(react-langgraph): report the merged message for streamed tuples with generated ids and clear metadata when a message is removed. keep earlier messages’ metadata across tuple and update-only turns, clear it on complete history loads and reuse unchanged snapshots between chunks.
