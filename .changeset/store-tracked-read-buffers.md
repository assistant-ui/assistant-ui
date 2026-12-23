---
"@assistant-ui/store": patch
---

`useAuiState` selectors that rerun after a store update now cost less: each tracked read collects into fresh arrays instead of truncating a shared buffer.
