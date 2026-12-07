---
"@assistant-ui/react-devtools": patch
---

DevTools shows a listed thread that is not mounted as not loaded again, where it showed it as loading forever. A thread without a runtime resolves to the empty thread, and DevTools now leaves it out of the thread snapshots.
