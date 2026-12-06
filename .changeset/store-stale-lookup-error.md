---
"@assistant-ui/store": patch
"@assistant-ui/core": patch
---

Add `StaleLookupError` (with a stable `code` of `LOOKUP_INDEX_OUT_OF_BOUNDS` or `LOOKUP_KEY_NOT_FOUND`) and the `isStaleLookupError()` predicate, so callers can recognise the recoverable lookup races instead of pattern-matching the message text.

The class extends `Error` and keeps every existing message verbatim, so `catch` blocks and message-based matching keep working. The one observable difference is `error.name`, which now reads `StaleLookupError` rather than `Error`; code that branches on `name` should switch to `isStaleLookupError()`.

Both `@assistant-ui/store` and the framework-neutral `@assistant-ui/store/client` entry export the new symbols, and `useAttachmentLookup`'s missing-attachment-id branch now throws the same class with `LOOKUP_KEY_NOT_FOUND` instead of a plain `Error`, so the predicate covers the adjacent lookup path too.
