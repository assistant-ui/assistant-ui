---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

React, Vue and Svelte share an action bar copy session in core, so an overlapping copy that finishes after a newer copy has succeeded no longer extends feedback in any of the three bindings. Vue now also catches a clipboard writer that throws synchronously, as React and Svelte already did.
