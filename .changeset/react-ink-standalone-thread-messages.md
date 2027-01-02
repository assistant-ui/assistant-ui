---
"@assistant-ui/react-ink": patch
---

Read `s.optional.threads?.mainThreadId` in `ThreadPrimitive.Messages` so it renders inside standalone threads such as `ReadonlyThreadProvider` without a `threads` scope.
