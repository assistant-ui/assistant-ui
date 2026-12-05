---
"@assistant-ui/store": minor
---

Add `StaleLookupError` (with a stable `code` of `LOOKUP_INDEX_OUT_OF_BOUNDS` or `LOOKUP_KEY_NOT_FOUND`) and the `isStaleLookupError()` predicate, so callers can recognise the two recoverable `useClientLookup` races instead of pattern-matching the message text. Existing messages are unchanged and `StaleLookupError` extends `Error`, so no current consumer breaks.
