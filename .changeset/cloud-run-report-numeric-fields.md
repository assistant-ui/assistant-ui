---
"assistant-cloud": patch
---

fix: omit non-finite or negative token counts from run reports, clamp negative step timestamps and total step counts to zero, and omit non-finite ones, instead of sending values the runs endpoint rejects.
