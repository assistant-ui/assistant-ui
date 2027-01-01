---
"@assistant-ui/trajectory": patch
---

fix(trajectory): a run's transcript shows where its context was compacted and what error it hit

A T3 Code retry that got through no longer counts as an error, and a T3 Code compaction isn't reported as done while it still runs.
