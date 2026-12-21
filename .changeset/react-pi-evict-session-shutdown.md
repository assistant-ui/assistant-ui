---
"@assistant-ui/react-pi": patch
---

Emit `session_shutdown` before disposing an evicted Pi thread and wait for shutdown to finish before reopening, deleting, reading, or disposing the supervisor.
