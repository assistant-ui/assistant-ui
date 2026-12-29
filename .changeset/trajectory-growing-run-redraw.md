---
"@assistant-ui/trajectory": patch
---

perf(trajectory): a step arriving in a growing run no longer redraws every earlier call, about 10 times faster at 2,000 steps
