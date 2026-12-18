---
"@assistant-ui/core": patch
---

Assistant frames: a tool a frame publishes under a name the page already uses is not registered (the page's tool stays unchanged and a warning is logged), and `AssistantFrameProvider` validates tool call arguments against the tool's Standard Schema before `execute`, like page tools.
