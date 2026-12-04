---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

React, Vue and Svelte action bar copy feedback runs on one shared session in core. Vue now also catches a clipboard writer that throws synchronously, as React and Svelte already did.
