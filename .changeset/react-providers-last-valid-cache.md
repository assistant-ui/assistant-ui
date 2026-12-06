---
"@assistant-ui/core": patch
---

React providers now absorb brief out-of-range scope resolutions instead of throwing through to the nearest error boundary.

`MessageByIdProvider`, `MessageByIndexProvider`, `PartByIndexProvider` and both attachment providers called `aui.thread.message({ ... })` / `aui.message.part({ index })` / `aui[...].attachment({ index })` directly. A collection shrink — a streaming placeholder swapping for its persisted row, an attachment being removed, `parts` rebuilt mid-stream — leaves the scope pointing at an entry that no longer exists until the owning list re-renders, so the lookup threw from inside the store notification and reached the consumer's error boundary as a blank subtree.

The Vue, Solid and Svelte primitives already guard this with `createLastValidCache` + `createStaleReporter`; the React providers now use the same helper. A stale resolution serves the last valid entry for the window, and the expiry is generation-guarded so a resolution that recovers voids it.

Genuine misuse behaves exactly as before: if the scope is still out of range once the render flush settles, the cache is dropped, `createStaleReporter` logs once, and the next resolution throws — the same failure a never-valid id or index produces immediately.
