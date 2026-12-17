---
"@assistant-ui/react-markdown": patch
---

Speed up the `preprocess` helpers on streamed text: `escapeCurrencyDollars` copies unchanged runs in one slice instead of one character at a time, and the block scanner no longer reads index -1 of an empty array.
