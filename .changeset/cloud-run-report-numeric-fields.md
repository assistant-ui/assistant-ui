---
"assistant-cloud": patch
---

omit invalid token counts from runs, steps and stored sampling calls. use valid legacy or step counts when the reported totals are incomplete. clamp negative step timestamps and total step counts to zero and omit nonfinite values.
