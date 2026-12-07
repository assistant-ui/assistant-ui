---
"@assistant-ui/react-devtools": patch
"@assistant-ui/react": patch
---

DevTools shows a listed thread that is not open as not loaded again, where it showed it as loading forever. A thread without a runtime resolves to the empty thread, and DevTools now leaves it out of the thread snapshots. `INTERNAL.EMPTY_THREAD_CORE` is exported from `@assistant-ui/react` for this.
