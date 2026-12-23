---
"assistant-cloud": patch
---

fix: drop non-finite or negative token counts, step timestamps, and total step counts from run reports instead of sending values the runs endpoint rejects.
