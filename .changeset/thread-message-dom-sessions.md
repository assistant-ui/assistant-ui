---
"@assistant-ui/core": patch
"@assistant-ui/store": patch
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

Escape in a nested thread now stops speech only in the innermost thread, as Vue already did. React, Vue and Svelte share the thread Escape, message hover and viewport footer measurement helpers.
