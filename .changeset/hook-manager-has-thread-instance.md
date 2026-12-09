---
"@assistant-ui/core": patch
---

Internal: `RemoteThreadListHookInstanceManager.__internal_hasThreadRuntime` is now `__internal_hasThreadInstance`, since it reports that a hook instance exists, not that its runtime does. No public API changes.
