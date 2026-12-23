---
"@assistant-ui/trajectory": patch
---

fix(trajectory): update calls in a streamed transcript when a later task notification or skill message adds to them, with `createTranscriptSource` (`/tree`). `foldLines` (`/convert`) reads a growing log and replays it on rewinds, and finishing a trajectory takes one pass over its steps.
