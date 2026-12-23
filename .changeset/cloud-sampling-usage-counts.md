---
"assistant-cloud": patch
---

fix: omit non-finite, negative or over-maximum sampling usage counts and fall back to legacy count names instead of recording values the runs endpoint rejects.
