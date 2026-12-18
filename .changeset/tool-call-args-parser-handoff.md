---
"assistant-stream": patch
---

Tool call arguments are still parsed incrementally after an approval, result, args-finish or part-finish chunk lands between two argument deltas, instead of the following delta parsing the whole argument text from the start again.
