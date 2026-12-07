---
"@assistant-ui/core": patch
---

The React scoped providers no longer throw through to the nearest error
boundary when a list briefly shrinks under them.

`MessageByIdProvider`, `MessageByIndexProvider`, `PartByIndexProvider` and the
two attachment providers used to resolve their entry directly. A collection
shrink — a streaming placeholder swapping for its persisted row, an attachment
being removed, `parts` rebuilt mid-stream — leaves the scope pointing at an
entry that no longer exists until the owning list re-renders, so the lookup
threw from inside the store notification and surfaced as a blank subtree.

A stale resolution now serves the last valid entry for that window instead. If
the entry is genuinely gone afterwards, behaviour is unchanged: the next
resolution throws, and the misuse is logged once.
