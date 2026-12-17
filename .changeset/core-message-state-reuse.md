---
"@assistant-ui/core": patch
---

Reuse a message's runtime state object while the message is unchanged, and derive a message's tool-call status in one pass over its parts, so a streaming token no longer rebuilds and rescans every mounted message.
