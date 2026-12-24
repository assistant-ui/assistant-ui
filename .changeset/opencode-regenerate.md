---
"@assistant-ui/react-opencode": patch
---

regenerating a reply reverts the turn and sends its message again, so OpenCode answers. It used to undo the turn's file changes and stop there.
