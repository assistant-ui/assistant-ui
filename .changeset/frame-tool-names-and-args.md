---
"@assistant-ui/core": patch
---

Assistant frames: a frame tool whose name the page already uses, or that another frame tool also claims, is not registered (the page's tool stays unchanged and a warning is logged), and `AssistantFrameProvider` validates tool call arguments against the tool's Standard Schema before `execute`, like page tools.
