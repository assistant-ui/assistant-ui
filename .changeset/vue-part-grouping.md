---
"@assistant-ui/core": patch
"@assistant-ui/vue": patch
---

Vue `MessagePrimitive.Parts` groups consecutive tool calls and reasoning like React, through `components.ToolGroup`, `components.ReasoningGroup` and `components.ChainOfThought`, using the same grouping from core.
