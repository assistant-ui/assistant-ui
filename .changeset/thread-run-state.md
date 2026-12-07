---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/react-native": patch
"@assistant-ui/react-ink": patch
---

Adds `s.thread.runState`, where the reply to the thread's last message stands: `"in-progress"` while this tab runs it or another tab or session drives it, `"interrupted"` once a run another tab or session drove stopped before it stored anything, and undefined otherwise. `ThreadRuntime.getState()` carries the same `runState`. Assistant Cloud reports runs in other tabs and sessions, also before their reply is stored, and keeps that state per runtime, so two providers showing one thread do not share it. `s.thread.isRunning` is unchanged and still says whether this tab can stop the run.

`s.message.runState` is deprecated in favour of `s.thread.runState`, which reads `"interrupted"` where it reads `"stale"`. It keeps its values until it is removed in the next minor release.

<!-- caret-break: intended -->
