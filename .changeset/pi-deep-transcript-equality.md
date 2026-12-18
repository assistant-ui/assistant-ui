---
"@assistant-ui/react-pi": patch
---

Comparing a re-projected Pi message with its previous projection no longer overflows the call stack when tool arguments, tool result details or custom message details are nested thousands of levels deep, both while a tool call streams and when a stored thread loads again. A message whose values are nested more than 100 levels deep is published as changed instead of being compared further.
