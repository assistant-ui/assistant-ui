---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

React and Vue share the composer file picker and attachment drop handling from core. The picker now always removes its hidden input on change or cancel and checks for a thread switch before adding each file.
